/* 졸업요건 계산. 화면과 떼어 놓아 tests/calc.test.html 에서 따로 시험한다.
   과목 하나: {id, n:이름, c:학점, k:구분, t:학기(빈 글이면 보관함), g:성적(빈 글이면 계획)} */
function makeCalc(OFFER) {
  const REQ = [
    ["b1", "경영학원론", 3, "k1"], ["b2", "경제학원론", 3, "k1"], ["b3", "회계학원론", 3, "k1"],
    ["b4", "경영통계학", 3, "k1"], ["b5", "Debate in Business", 2, "k1"],
    ["r1", "재무관리", 3, "k2"], ["r2", "조직행동론", 3, "k2"], ["r3", "마케팅", 3, "k2"],
    ["r4", "경영정보시스템", 3, "k2"], ["r5", "관리회계", 3, "k2"], ["r6", "중급재무회계1", 3, "k2"],
    ["r7", "경영과학", 3, "k2"], ["r8", "경영전략", 3, "k2"],
  ].map(([id, n, c, k]) => ({ id, n, c, k, fixed: 1 }));
  const TERMS = [25, 26, 27, 28, 29].flatMap((y) => [
    { id: y + "-1", n: y + "-1", s: 0 }, { id: y + "-S", n: y + " 여름", s: 1 },
    { id: y + "-2", n: y + "-2", s: 0 }, { id: y + "-W", n: y + " 겨울", s: 1 },
  ]);
  const GR = { "A+": 4.5, A0: 4, "B+": 3.5, B0: 3, "C+": 2.5, C0: 2, "D+": 1.5, D0: 1, F: 0, P: null };
  const NEED = { basic: 14, required: 24, major: 45, total: 66, gpa: 2 };
  /* 학점으로 셀 수 없어 이용자가 직접 켜는 요건. 2026학년도 경영학부 학사 안내자료 43쪽 */
  const PASS = [{ id: "exam", n: "졸업시험" }];

  const norm = (s) => String(s || "").toLowerCase().replace(/\(캡스톤디자인\)/g, "")
    .replace(/[ⅰⅠ]/g, "1").replace(/[ⅱⅡ]/g, "2").replace(/\bii\b/g, "2").replace(/[\s()·:]/g, "");
  const offers = new Map(OFFER.map((o) => [norm(o[0]), o]));
  const offInfo = (name) => offers.get(norm(name)) || null;
  const reqInfo = (id) => REQ.find((r) => r.id === id);
  const reqByName = (name) => REQ.find((r) => norm(r.n) === norm(name));
  const full = (it) => { const r = reqInfo(it.id); return r ? { ...it, n: r.n, c: r.c, k: r.k, fixed: 1 } : it; };
  const at = (term) => TERMS.findIndex((x) => x.id === term);

  /** 1학기에만 열리면 1, 2학기에만 열리면 2, 아니면 0 */
  const only = (o) => (o ? (o[3].length && !o[4].length ? 1 : !o[3].length && o[4].length ? 2 : 0) : 0);
  const senior = (o) => !!o && o[5] === "4학년만 수강 가능";
  /** 다닌 정규학기들. 편입한 해가 사람마다 다르므로, 과목이 담긴 가장 이른 학기부터 센다.
      그 학기가 계절학기이면 바로 다음 정규학기부터다. 휴학(leave)한 학기는 빼고, 담긴 과목이 없으면 빈 목록이다 */
  function attended(items, leave) {
    const first = TERMS.findIndex((t) => items.some((i) => i.t === t.id));
    return first < 0 ? [] : TERMS.filter((t, no) => !t.s && no >= first && !leave.includes(t.id)).map((t) => t.id);
  }
  /** 4학년이 시작되는 학기의 순서: 다닌 정규학기 중 세 번째 */
  function seniorFrom(items, leave) {
    const third = attended(items, leave)[2];
    return third ? at(third) : TERMS.length;
  }
  /** 정규학기 칸에 적을 학년. 3학년 1학기로 편입해 네 학기를 다니고, 그 뒤에도 과목이 있으면 추가 학기다 */
  function yearLabel(term, items, leave = []) {
    const n = attended(items, leave).indexOf(term);
    if (n < 0) return "";
    return n < 4 ? `${3 + (n >> 1)}학년 ${1 + (n % 2)}학기` : items.some((i) => i.t === term) ? "추가 학기" : "";
  }
  /** 휴학으로 쓸 수 있는 학기만 남긴다. 계절학기는 빼고, 성적이 있으면 다닌 학기이므로 뺀다 */
  const cleanLeave = (leave, items) => TERMS.filter((t) => !t.s && leave.includes(t.id)
    && !items.some((i) => i.t === t.id && i.g)).map((t) => t.id);

  /** 그 학기에 들을 수 없는 이유. 문제없으면 빈 글 */
  function conflict(o, term, items, leave = []) {
    if (leave.includes(term)) return "휴학한 학기";
    const w = only(o), sem = /-[12]$/.test(term || "") ? +term.slice(-1) : 0;
    if (w && sem && sem !== w) return w + "학기에만 열려요";
    if (senior(o) && at(term) >= 0 && at(term) < seniorFrom(items, leave)) return "4학년만 가능해요";
    return "";
  }

  const cleanPass = (pass) => PASS.map((p) => p.id).filter((id) => Array.isArray(pass) && pass.includes(id));

  /** 평점. 성적이 없는 과목과 P는 뺀다. 계산할 과목이 없으면 null.
      포털과 같이 소수 셋째 자리에서 버린다. 소수 오차로 0.01이 깎이지 않게 나누기 전에 100을 곱한다 */
  function gpa(list) {
    let points = 0, credits = 0;
    for (const i of list) {
      const v = GR[i.g];
      if (i.g && v !== null) { points += v * i.c; credits += i.c; }
    }
    return credits ? Math.floor(points * 100 / credits) / 100 : null;
  }

  /** 재수강 성적 비교용 순서. P는 평점이 없지만 이수한 것이므로 F보다 높게 본다 */
  const rank = (g) => (g === "P" ? 0.5 : GR[g]);

  /** 어떤 과목을 학점에 넣을지 정한다.
      - 이름을 아는 과목은 여러 번 넣어도 한 번만 센다. 이름을 모르는 과목(직접 적은 교양 등)은 각각 센다.
      - 성적이 여러 개면 가장 높은 성적만 쓰고, 같으면 먼저 받은 성적을 쓴다(재수강. 2026-1 수강 및 학사 안내 14항).
      - 아직 안 들은 과목은 들을 수 없는 학기에 있으면 세지 않는다. 이미 성적이 있으면 실제로 들은 것이므로 센다.
      결과: done 이수, plan 계획, graded 평점에 넣을 과목, out 빠진 과목 id → 이유 */
  function judge(items, leave = []) {
    const done = [], plan = [], graded = [], out = new Map(), groups = new Map();
    for (const i of items.map(full).filter((x) => x.t)) {
      const key = offInfo(i.n) || reqByName(i.n) ? "n:" + norm(i.n) : "i:" + i.id;
      groups.set(key, [...(groups.get(key) || []), i]);
    }
    for (const same of groups.values()) {
      same.sort((a, b) => at(a.t) - at(b.t));
      const withGrade = same.filter((i) => i.g);
      const best = withGrade.reduce((a, i) => (!a || rank(i.g) > rank(a.g) ? i : a), null);
      for (const i of withGrade) if (i !== best) out.set(i.id, "재수강 낮은 성적");
      if (best) graded.push(best);
      let counted = !!best && best.g !== "F";
      if (counted) done.push(best);
      for (const i of same.filter((x) => !x.g)) {
        const why = conflict(offInfo(i.n), i.t, items, leave);
        if (why) out.set(i.id, why);
        else if (counted) out.set(i.id, "중복 과목");
        else { counted = true; plan.push(i); }
      }
    }
    return { done, plan, graded, out };
  }

  /** 한 학기에 신청할 수 있는 학점을 넘으면 알릴 말. 문제없으면 빈 글.
      19학점을 넘게 신청할 수 있는 사람도 있으므로(평점 4.00 이상, 이월) 막지 않고 알리기만 한다.
      모두 성적이 있으면 이미 들은 학기이므로 알리지 않는다. */
  function overLimit(term, list) {
    const t = TERMS[at(term)], sum = list.reduce((a, i) => a + i.c, 0);
    if (!t || list.every((i) => i.g)) return "";
    return t.s ? (sum > 6 ? "계절학기 최대 6학점을 넘었어요" : "") : sum > 19 ? "기본 19학점을 넘었어요" : "";
  }

  /** 요건 하나의 상태: done 이미 채움, plan 계획대로 들으면 채움, short 부족 */
  function progress(result, filter, need) {
    const sum = (list) => list.filter(filter).reduce((a, i) => a + i.c, 0);
    const done = sum(result.done), plan = sum(result.plan);
    return { done, plan, need, left: Math.max(0, need - done - plan), state: done >= need ? "done" : done + plan >= need ? "plan" : "short" };
  }
  function requirements(result) {
    return {
      basic: progress(result, (i) => i.k === "k1", NEED.basic),
      required: progress(result, (i) => i.k === "k2", NEED.required),
      major: progress(result, (i) => i.k === "k2" || i.k === "k3", NEED.major),
      total: progress(result, () => true, NEED.total),
    };
  }

  /** 아직 갖추지 못한 졸업요건의 이름. 계획은 빼고 성적이 나온 것만 본다. 모두 갖추면 빈 목록 */
  function missing(result, pass = []) {
    const q = requirements(result), g = gpa(result.graded);
    return [["전공기초", q.basic.state === "done"], ["전공필수", q.required.state === "done"], ["전공", q.major.state === "done"],
      ["총학점", q.total.state === "done"], ["평점 2.0 이상", g !== null && g >= NEED.gpa], ...PASS.map((p) => [p.n, pass.includes(p.id)])]
      .filter((x) => !x[1]).map((x) => x[0]);
  }

  return { PASS, cleanPass, missing, REQ, TERMS, GR, norm, offInfo, reqInfo, reqByName, full, only, senior, yearLabel, cleanLeave, conflict, gpa, judge, overLimit, requirements };
}
