/* 계획을 엑셀에서 열리는 CSV 로 내려받고 다시 불러온다. calc 는 makeCalc(OFFER) 의 결과 */
function makePlanFile(calc, KINDS) {
  const HEAD = ["학기", "과목명", "구분", "학점", "성적"];
  const SEASON = { 1: "1학기", S: "여름학기", 2: "2학기", W: "겨울학기" };
  // "26-1" 이라고 쓰면 엑셀이 날짜로 바꿔 버리므로 "2026년 1학기" 로 쓴다.
  const termName = (id) => (id ? `20${id.slice(0, 2)}년 ${SEASON[id.slice(3)]}` : "미정");
  const squash = (s) => String(s || "").replace(/\s/g, "");
  const termId = new Map([["", ""], ["미정", ""], ...calc.TERMS.map((t) => [squash(termName(t.id)), t.id])]);
  const kindId = new Map(Object.entries(KINDS).map(([id, name]) => [squash(name), id]));

  // = + - @ 로 시작하는 이름은 엑셀이 수식으로 실행하지 않도록 앞에 ' 를 붙인다.
  const safe = (s) => (/^[=+\-@\t]/.test(s) ? "'" + s : s);
  const unsafe = (s) => s.replace(/^'(?=[=+\-@\t])/, "");
  const cell = (s) => (/[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);

  // 휴학한 학기는 과목명과 구분에 모두 "휴학" 이라고 적은 줄로 남긴다.
  const LEAVE = "휴학";
  // 졸업시험처럼 직접 켠 요건은 구분에 "졸업요건", 성적에 "통과" 라고 적은 줄로 남긴다.
  const PASSED = "졸업요건";

  function toCsv(items, leave = [], pass = []) {
    const order = (i) => (i.t ? calc.TERMS.findIndex((t) => t.id === i.t) : 99);
    const rows = items.map(calc.full).concat(leave.map((t) => ({ t, off: 1 }))).sort((a, b) => order(a) - order(b))
      .map((i) => (i.off ? [termName(i.t), LEAVE, LEAVE, "", ""] : [termName(i.t), safe(i.n), KINDS[i.k], String(i.c), i.g]))
      .concat(calc.PASS.filter((p) => pass.includes(p.id)).map((p) => ["", p.n, PASSED, "", "통과"]));
    return "\ufeff" + [HEAD, ...rows].map((r) => r.map(cell).join(",")).join("\r\n") + "\r\n";
  }

  function parse(text) {
    const rows = [[""]];
    let quoted = false;
    for (let p = 0; p < text.length; p++) {
      const ch = text[p], row = rows[rows.length - 1];
      if (quoted) {
        if (ch !== '"') row[row.length - 1] += ch;
        else if (text[p + 1] === '"') { row[row.length - 1] += '"'; p++; }
        else quoted = false;
      } else if (ch === '"') quoted = true;
      else if (ch === ",") row.push("");
      else if (ch === "\n") rows.push([""]);
      else if (ch !== "\r") row[row.length - 1] += ch;
    }
    return rows.filter((r) => r.some((c) => c.trim()));
  }

  /** { items, leave, pass, bad } 를 돌려준다. bad 는 읽지 못해 뺀 줄 수. 이 사이트의 파일이 아니면 null */
  function fromCsv(text) {
    const [head, ...rows] = parse(text.replace(/^\ufeff/, ""));
    const col = HEAD.map((h) => (head || []).findIndex((c) => c.trim() === h));
    if (col.includes(-1)) return null;
    const items = [], leave = [], pass = [], used = new Set();
    let bad = 0;
    rows.forEach((r, no) => {
      const [term, name, kind, credit, grade] = col.map((c) => (r[c] || "").trim());
      const t = termId.get(squash(term));
      if (squash(kind) === LEAVE) { if (/-[12]$/.test(t || "")) leave.push(t); else bad++; return; }
      if (squash(kind) === PASSED) { const p = calc.PASS.find((x) => x.n === name); if (p && grade === "통과") pass.push(p.id); else bad++; return; }
      const n = unsafe(name).slice(0, 40), k = kindId.get(squash(kind)), c = Number(credit);
      if (t === undefined || !n || !k || !(Number.isInteger(c) && c >= 1 && c <= 30) || (grade && calc.GR[grade] === undefined)) { bad++; return; }
      const req = calc.reqByName(n), id = req && !used.has(req.id) ? req.id : "f" + no;
      used.add(id);
      items.push({ id, n, c, k, t, g: grade });
    });
    return { items, leave, pass, bad };
  }

  /** 엑셀에서 다시 저장하면 한글 윈도우 방식(EUC-KR)으로 바뀌기도 하므로 둘 다 읽는다. */
  function decode(buffer) {
    try { return new TextDecoder("utf-8", { fatal: true }).decode(buffer); }
    catch (e) { return new TextDecoder("euc-kr").decode(buffer); }
  }

  return { toCsv, fromCsv, decode };
}
