/* 포털의 "보관성적조회" PDF에서 과목과 성적을 읽는다. PDF는 이 브라우저 안에서만 읽고 어디로도 보내지 않는다.
   read: PDF → 글자와 위치, rows: 글자 → 과목 줄, merge: 과목 줄을 지금 계획에 합치기. calc 는 makeCalc(OFFER) 의 결과 */
function makeGradePdf(calc) {
  /* PDF를 읽는 라이브러리(Mozilla pdf.js)는 파일을 고를 때만 받고, 내용이 바뀌지 않았는지 해시로 확인한다 */
  const LIB = "https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/legacy/build/";
  const FILES = [["pdf.min.mjs", "ROxvARAn7nd5E4a2bBSHal/CniC/BDPAfGcm//chK3I="], ["pdf.worker.min.mjs", "vYiAUXiibHKduMAQeltjDLkA7AcPTYx1KaPkVTCv1B0="]];
  let lib = null;
  function loadLib() {
    lib = lib || (async () => {
      const [main, worker] = await Promise.all(FILES.map(async ([name, hash]) => {
        const r = await fetch(LIB + name, { integrity: "sha256-" + hash });
        if (!r.ok) throw new Error(name);
        return URL.createObjectURL(new Blob([await r.text()], { type: "text/javascript" }));
      }));
      const pdfjs = await import(main);
      pdfjs.GlobalWorkerOptions.workerSrc = worker;
      return pdfjs;
    })().catch((e) => { lib = null; throw Object.assign(new Error("lib"), { code: "lib", cause: e }); });
    return lib;
  }

  /** 쪽마다 [{s:글자, x:왼쪽, w:너비, y:위에서부터의 거리}] */
  async function read(buffer) {
    const pdfjs = await loadLib();
    const task = pdfjs.getDocument({ data: new Uint8Array(buffer), isEvalSupported: false, disableFontFace: true });
    try {
      const doc = await task.promise, pages = [];
      for (let p = 1; p <= Math.min(doc.numPages, 20); p++) {
        const page = await doc.getPage(p), top = page.view[3];
        const text = await page.getTextContent();
        pages.push(text.items.filter((i) => i.str && i.str.trim()).map((i) => ({ s: i.str, x: i.transform[4], w: i.width, y: top - i.transform[5] })));
      }
      return pages;
    } finally { task.destroy(); }
  }

  const squash = (s) => String(s || "").replace(/\s/g, "");
  const HEAD = { year: "년도", season: "학기", kind: "이수구분", code: "교과목-분반", name: "과목", credit: "학점", grade: "등급", point: "평점", note: "비고" };
  const season = (s) => (/^1/.test(s) ? "1" : /^2/.test(s) ? "2" : /여름|하계/.test(s) ? "S" : /겨울|동계/.test(s) ? "W" : "");
  const kind = (s) => (/전공기초/.test(s) ? "k1" : /전공필수/.test(s) ? "k2" : /^전공/.test(s) ? "k3" : "k4");
  const SHORT = { A: "A0", B: "B0", C: "C0", D: "D0" };
  const ROW = 13; // 줄 높이(약 25pt)의 절반. 이보다 멀면 표 밖의 글자다

  /** 글꼴이 바뀌는 곳에서 "교과목-" 과 "분반" 처럼 나뉜 조각을 잇는다. 칸 사이는 이보다 넓다 */
  function glue(items) {
    const out = [];
    for (const i of items.slice().sort((a, b) => (Math.abs(a.y - b.y) > 1 ? a.y - b.y : a.x - b.x))) {
      const p = out[out.length - 1];
      if (p && Math.abs(p.y - i.y) <= 1 && i.x - (p.x + p.w) <= 2) { p.s += i.s; p.w = i.x + i.w - p.x; }
      else out.push({ ...i });
    }
    return out;
  }

  /** { rows:[{n,c,k,t,g}], bad:[읽지 못한 줄의 과목명] }. 보관성적조회 표가 아니면 null */
  function rows(pages) {
    let head = null;
    const out = [], bad = [];
    for (const items of pages.map(glue)) {
      const found = {};
      for (const [key, label] of Object.entries(HEAD)) found[key] = items.find((i) => squash(i.s) === label);
      let from = -1;
      if (Object.values(found).every(Boolean)) { head = found; from = found.year.y; } // 제목 줄이 없는 쪽은 앞 쪽의 것을 쓴다
      if (!head) continue;
      const mid = (i) => i.x + i.w / 2, codeEnd = head.code.x + head.code.w, creditAt = mid(head.credit);
      const column = (i) => {
        if (i.x > codeEnd && mid(i) < creditAt - 15) return "name"; // 과목명은 칸이 넓고 왼쪽에 붙어 있다
        return Object.keys(HEAD).filter((k) => k !== "name").reduce((a, k) => (Math.abs(mid(head[k]) - mid(i)) < Math.abs(mid(head[a]) - mid(i)) ? k : a), "year");
      };
      const body = items.filter((i) => i.y > from + 5).map((i) => ({ ...i, col: column(i) }));
      const lines = body.filter((i) => i.col === "year" && /^(19|20)\d\d$/.test(squash(i.s))).map((i) => ({ y: i.y, cells: [] }));
      for (const i of body) {
        const line = lines.reduce((a, l) => (!a || Math.abs(l.y - i.y) < Math.abs(a.y - i.y) ? l : a), null);
        if (line && Math.abs(line.y - i.y) <= ROW) line.cells.push(i);
        else if (i.col === "code" && /^\d{5}-\d+$/.test(squash(i.s))) bad.push("이름을 읽지 못한 과목");
      }
      for (const line of lines) {
        const cell = (key) => line.cells.filter((i) => i.col === key).sort((a, b) => (Math.abs(a.y - b.y) > 3 ? a.y - b.y : a.x - b.x))
          .reduce((a, i) => ({ s: a.s + (a.s && Math.abs(i.y - a.y) > 3 && /[a-z]$/i.test(a.s) ? " " : "") + i.s, y: i.y }), { s: "", y: 0 }).s.trim();
        const raw = cell("name").replace(/\s+/g, " ").slice(0, 40), known = calc.reqByName(raw) || null, offer = calc.offInfo(raw);
        const n = known ? known.n : offer ? offer[0] : raw;
        const t = squash(cell("year")).slice(2) + "-" + season(squash(cell("season"))), c = Number(cell("credit"));
        const mark = squash(cell("grade")).toUpperCase(), g = SHORT[mark] || mark, point = cell("point");
        const ok = n && calc.TERMS.some((x) => x.id === t) && Number.isInteger(c) && c >= 1 && c <= 30
          && (!g || calc.GR[g] !== undefined) && !/포기|삭제|취소|무효/.test(cell("note"))
          && !(point && calc.GR[g] != null && Number(point) !== calc.GR[g]); // 등급과 평점이 서로 맞는지도 본다
        if (ok) out.push({ n, c, k: kind(squash(cell("kind"))), t, g });
        else bad.push(n || "이름을 읽지 못한 과목");
      }
    }
    return head ? { rows: out, bad } : null;
  }

  /** 성적표의 과목을 지금 계획에 합친 새 목록. 성적표에 없는 과목은 그대로 둔다.
      같은 학기의 같은 과목 → 성적만 고침, 아직 성적이 없는 같은 과목 → 그 학기로 옮김, 나머지(재수강 포함) → 새로 추가 */
  function merge(items, list) {
    const next = items.map((i) => ({ ...i })), used = new Set(), rest = [];
    const same = (i, r) => !used.has(i) && calc.norm(calc.full(i).n) === calc.norm(r.n);
    const put = (i, r) => { used.add(i); i.t = r.t; if (r.g) i.g = r.g; if (!calc.reqInfo(i.id)) { i.c = r.c; i.k = r.k; } };
    for (const r of list) {
      const hit = next.find((i) => same(i, r) && i.t === r.t);
      if (hit) put(hit, r); else rest.push(r);
    }
    for (const r of rest) {
      const plan = next.find((i) => same(i, r) && (!i.g || !i.t));
      if (plan) { put(plan, r); continue; }
      const req = calc.reqByName(r.n), ids = new Set(next.map((i) => i.id));
      let id = req && !ids.has(req.id) ? req.id : "", no = 0;
      while (!id || ids.has(id)) id = "g" + r.t + "-" + ++no;
      const it = { id, n: r.n, c: r.c, k: req ? req.k : r.k, t: r.t, g: r.g };
      used.add(it); next.push(it);
    }
    return next;
  }

  return { read, rows, merge };
}
