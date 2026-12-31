"""강의시간표 엑셀 여러 학기분을 합쳐 사이트용 과목 데이터(offer.js)를 만든다.

사용법:
    python scripts/build_offer.py <엑셀 폴더> [-o docs/offer.js]

엑셀 파일 이름은 "26년 1학기 강의시간표.xlsx" 형식이어야 한다.
교수 이름·강의실 같은 정보는 결과에 넣지 않는다.
"""
import argparse
import json
import re
import sys
from pathlib import Path

DEPARTMENT = "경영학전공"
KINDS = {"전기": "k1", "전필": "k2", "전공": "k3"}  # 전공기초, 전공필수, 전공선택
COLUMNS = ["개설학과", "이수구분", "과목명", "학점-시간", "폐강", "비고"]
FILE_RE = re.compile(r"^(\d{2})년 ([12])학기 강의시간표\.xlsx$")
LANG_RE = re.compile(r"\((영어A강의|중국어강의)\)")


def text(value):
    return "" if value is None else str(value).strip()


def read_xlsx(path):
    """엑셀 첫 시트를 {열 이름: 값} 목록으로 읽는다."""
    import openpyxl

    book = openpyxl.load_workbook(path, read_only=True, data_only=True)
    try:
        sheet = book.worksheets[0]
        sheet.reset_dimensions()
        rows = sheet.iter_rows(values_only=True)
        header = [text(c) for c in next(rows, ())]
        missing = [c for c in COLUMNS if c not in header]
        if missing:
            raise ValueError(f"{Path(path).name}: 열이 없습니다: {', '.join(missing)}")
        return [dict(zip(header, map(text, row))) for row in rows]
    finally:
        book.close()


def keep(row):
    """경영학전공의 전공과목 중 실제로 열린, 편입생이 들을 수 있는 강좌만 남긴다."""
    if row["개설학과"] != DEPARTMENT or row["이수구분"] not in KINDS:
        return False
    if row["폐강"] == "Y":
        return False
    return "중국어강의" not in row["과목명"] and not re.search("중국인|중국어", row["비고"])


def display_name(raw):
    name = re.sub(r"\s+", " ", LANG_RE.sub("", raw)).strip()
    if name.replace(" ", "").startswith("중급재무회계"):
        name = name.replace("(1)", "(Ⅰ)").replace("(2)", "(Ⅱ)")
    return name


def restriction(notes):
    """비고에 적힌 학년 제한을 짧은 문구로 바꾼다."""
    joined = " / ".join(notes)
    if "2,3,4학년" in joined.replace(" ", ""):
        return "2~4학년 수강 가능"
    if "3,4학년" in joined.replace(" ", ""):
        return "3~4학년 수강 가능"
    if re.search(r"4학년(생)?\s?외", joined):
        return "4학년만 수강 가능"
    if "1학년 수강 불가" in joined:
        return "1학년 수강 불가"
    return ""


def aggregate(terms):
    """{("26", "1"): [행, ...]} → [[과목명, 구분, 학점, 1학기 연도, 2학기 연도, 제한, 영어만 열린 학기], ...]"""
    courses = {}
    for (year, sem), rows in sorted(terms.items()):
        for row in filter(keep, rows):
            name = display_name(row["과목명"])
            english = "영어A강의" in row["과목명"]
            c = courses.setdefault(
                name.replace(" ", ""),
                {"name": name, "ko_name": not english, "kind": "", "credit": 0,
                 "years": {"1": set(), "2": set()}, "korean": {}, "notes": {}},
            )
            if not english and not c["ko_name"]:
                c["name"], c["ko_name"] = name, True
            # 이수구분·학점이 바뀌었다면 가장 최근 학기를 따른다.
            c["kind"] = KINDS[row["이수구분"]]
            c["credit"] = float(row["학점-시간"].split("-")[0])
            c["years"][sem].add(year)
            term = f"{year}-{sem}"
            c["korean"][term] = c["korean"].get(term, False) or not english
            note = row["비고"]
            if "학년" in note and not re.search("신입생|편입생반|학번", note):
                c["notes"].setdefault(term, set()).add(note)

    out = []
    for c in courses.values():
        credit = int(c["credit"]) if c["credit"].is_integer() else c["credit"]
        out.append([
            c["name"], c["kind"], credit,
            sorted(c["years"]["1"]), sorted(c["years"]["2"]),
            # 제한은 해마다 바뀌므로, 제한이 적힌 가장 최근 학기만 본다.
            restriction(sorted(c["notes"][max(c["notes"])])) if c["notes"] else "",
            sorted(t for t, has_korean in c["korean"].items() if not has_korean),
        ])
    return sorted(out, key=lambda o: (o[1], o[0]))


def to_js(courses, terms):
    labels = ", ".join(f"{y}-{s}" for y, s in sorted(terms))
    lines = [json.dumps(c, ensure_ascii=False).replace("<", "\\u003c") for c in courses]
    return (
        "// scripts/build_offer.py 가 만든 파일입니다. 직접 고치지 마세요.\n"
        f"// 대상 학기: {labels}\n"
        "// [과목명, 구분, 학점, 1학기 개설 연도, 2학기 개설 연도, 수강 제한, 영어강의만 열린 학기]\n"
        "const OFFER=[\n" + ",\n".join(lines) + "\n];\n"
    )


def main(argv=None):
    ap = argparse.ArgumentParser(description="강의시간표 엑셀 → offer.js")
    ap.add_argument("folder", type=Path)
    ap.add_argument("-o", "--output", type=Path,
                    default=Path(__file__).resolve().parent.parent / "docs" / "offer.js")
    args = ap.parse_args(argv)

    terms = {}
    for path in sorted(args.folder.glob("*.xlsx")):
        m = FILE_RE.match(path.name)
        if m:
            terms[m.groups()] = read_xlsx(path)
    if not terms:
        sys.exit(f"{args.folder} 에서 'NN년 N학기 강의시간표.xlsx' 파일을 찾지 못했습니다.")

    courses = aggregate(terms)
    if not courses:
        sys.exit("조건에 맞는 과목이 없습니다. 엑셀 형식이 바뀌었는지 확인하세요.")
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(to_js(courses, terms), encoding="utf-8", newline="\n")

    first = sum(1 for c in courses if c[3] and not c[4])
    second = sum(1 for c in courses if c[4] and not c[3])
    print(f"{len(terms)}개 학기, {len(courses)}과목 → {args.output}")
    print(f"1학기만 {first} · 2학기만 {second} · 둘 다 {len(courses) - first - second}")


if __name__ == "__main__":
    main()
