"""실행: python -m unittest discover tests"""
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "scripts"))
from build_offer import aggregate, to_js  # noqa: E402


def row(name, **kw):
    base = {"개설학과": "경영학전공", "이수구분": "전공", "과목명": name,
            "학점-시간": "3-3", "폐강": "N", "비고": ""}
    return {**base, **kw}


class AggregateTest(unittest.TestCase):
    def test_terms_are_split_by_semester(self):
        got = aggregate({("25", "1"): [row("원가회계")], ("26", "1"): [row("원가회계")],
                         ("26", "2"): [row("세무회계")]})
        by = {c[0]: c for c in got}
        self.assertEqual(by["원가회계"][3:5], [["25", "26"], []])
        self.assertEqual(by["세무회계"][3:5], [[], ["26"]])

    def test_rows_that_do_not_count_are_dropped(self):
        got = aggregate({("26", "1"): [
            row("폐강과목", 폐강="Y"), row("타과과목", 개설학과="응용통계학과"),
            row("CAU세미나(1)", 이수구분="자선"), row("마케팅(중국어강의)"),
            row("재무관리", 비고="중국인 유학생 전용")]})
        self.assertEqual(got, [])

    def test_english_section_is_merged_into_korean_course(self):
        got = aggregate({("26", "1"): [row("투자론(영어A강의)"), row("투자론")],
                         ("26", "2"): [row("투자론 (영어A강의)")]})
        self.assertEqual(len(got), 1)
        self.assertEqual(got[0][0], "투자론")
        self.assertEqual(got[0][6], ["26-2"])

    def test_number_style_is_unified(self):
        got = aggregate({("25", "1"): [row("중급재무회계(1)")], ("26", "1"): [row("중급재무회계(Ⅰ)")]})
        self.assertEqual([c[0] for c in got], ["중급재무회계(Ⅰ)"])

    def test_restrictions(self):
        def r(note):
            return aggregate({("26", "1"): [row("A", 비고=note)]})[0][5]
        self.assertEqual(r("경영학부 4학년 및 다전공 4학년 외 수강불가"), "4학년만 수강 가능")
        self.assertEqual(r("경영학부 자자, 다전공 4학년생외 수강불가"), "4학년만 수강 가능")
        self.assertEqual(r("2,3,4학년 수강 가능, 4학년 외 문의"), "2~4학년 수강 가능")
        self.assertEqual(r("1학년 수강 불가"), "1학년 수강 불가")
        self.assertEqual(r("신입생 1학년 전용"), "")

    def test_latest_restriction_wins(self):
        got = aggregate({("25", "2"): [row("경영학세미나", 비고="4학년 외 수강불가")],
                         ("26", "2"): [row("경영학세미나", 비고="경영학부 3, 4학년 수강 가능")]})
        self.assertEqual(got[0][5], "3~4학년 수강 가능")

    def test_output_cannot_close_script_tag(self):
        js = to_js(aggregate({("26", "1"): [row("</script>")]}), {("26", "1"): []})
        self.assertNotIn("</script>", js)


if __name__ == "__main__":
    unittest.main()
