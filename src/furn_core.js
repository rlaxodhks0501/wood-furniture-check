// furn_core.js — 목재 가구 골조 해석 (정면도 2차원 골조, 행렬강성법)
// 단위: 길이 mm, 힘 N, 응력·탄성계수 MPa(N/mm²), 질량 kg
// 같은 HTML 안의 sim_core.js(SPECIES, propsOf, hankinson)를 같이 씀
"use strict";

// ── 재료 ─────────────────────────────────────────────────────────
//  원목·집성목: 수종별 값(sim_core.js SPECIES) + 압축강도·비중
//   국산 3종: 임업연구원(1994) 「한국산 주요목재의 성질과 용도」(김동우 외 2014 목재공학 42(1) 표 2 인용)
//   수입재: USDA Wood Handbook(2010) 표 5-3a (함수율 12%)
//  판재: 18 mm 안팎 규격·제조사 값
//   파티클보드(PB) P2: EN 312 P2 >13~20 mm 요구값 (Swiss Krono·Pfleiderer 자료표) 휨강도 11, 탄성계수 1,600
//   MDF: EN 622-5 일반용 >12~19 mm (Kronospan·Kastamonu 자료표) 휨강도 20, 탄성계수 2,200
//   자작나무 합판: Handbook of Finnish Plywood 값 (PERI·Doka 자료표) 겉판 결 방향 Em 10,048, fm 40.2
//  장기 계수: Eurocode 5 (EN 1995-1-1) 표 3.1 k_mod, 표 3.2 k_def (Swedish Wood, Design of timber structures Vol.2)
const WOOD_EXTRA = {   // fc0: 결 방향 압축강도(MPa), rho: 기건 밀도(kg/m³)
  pine_kr:  { fc0: 42.1, rho: 470 }, larch_kr: { fc0: 52.1, rho: 610 }, kpine_kr: { fc0: 41.7, rho: 450 },
  dfir:     { fc0: 49.9, rho: 540 }, whiteoak: { fc0: 51.3, rho: 760 }, walnut:   { fc0: 52.3, rho: 620 },
  ash:      { fc0: 51.1, rho: 670 }, rubber:   { fc0: 51.0, rho: 650 },   // 고무나무: CIRAD Tropix(2024) 압축강도·비중 0.65(12%)
};
const KMOD_INST = 1.10;
const FMAT = {
  solid:   { name: "원목·집성목", short: "원목", E: null, fm: null, fc: null, rho: null,
             kdef: { 1: 0.6, 2: 0.8, 3: 2.0 }, kmodP: { 1: 0.60, 2: 0.60, 3: 0.50 },
             src: "수종별 값 · 장기 계수 Eurocode 5 (제재목·집성재)" },
  plywood: { name: "자작나무 합판", short: "합판", E: 10048, fm: 40.2, fc: 40.2, rho: 700,
             kdef: { 1: 0.8, 2: 1.0, 3: null }, kmodP: { 1: 0.60, 2: 0.60, 3: null },
             src: "Handbook of Finnish Plywood 18 mm 겉판 결 방향 (PERI·Doka 자료표) · 압축강도는 휨강도로 가정" },
  mdf:     { name: "MDF", short: "MDF", E: 2200, fm: 20, fc: 20, rho: 720,
             kdef: { 1: 2.25, 2: 3.0, 3: null }, kmodP: { 1: 0.20, 2: null, 3: null },
             src: "EN 622-5 일반용 >12~19 mm (제조사 자료표) · 습한 곳은 Eurocode 5에서 장기하중 사용 불가" },
  pb:      { name: "파티클보드(PB)", short: "PB", E: 1600, fm: 11, fc: 11, rho: 650,
             kdef: { 1: 2.25, 2: 3.0, 3: null }, kmodP: { 1: 0.30, 2: 0.20, 3: null },
             src: "EN 312 P2 >13~20 mm 요구값 (제조사 자료표) · 습한 곳 값은 방습형(P5) 기준" },
};
const SERVICE = { 1: "실내 냉난방", 2: "습도 변화 큰 실내", 3: "실외·비 맞음" };
const N_DEF_F = 240, EL_F = 0.6;
const G = 9.81;

// 재료 성질: 가로 부재(선반·상판)는 결 각도 θ 반영, 세로 부재는 결이 곧다고 봄
function matProps(mat, speciesId, theta, sc, horizontal) {
  const m = FMAT[mat];
  let E, fm, fc, rho;
  if (mat === "solid") {
    const p = propsOf(speciesId), x = WOOD_EXTRA[speciesId] || WOOD_EXTRA.pine_kr;
    const th = horizontal ? theta : 0;
    E = hankinson(p.E0, p.E90, th); fm = hankinson(p.f0, p.f90, th); fc = x.fc0; rho = x.rho;
  } else { E = m.E; fm = m.fm; fc = m.fc; rho = m.rho; }
  const kdef = m.kdef[sc], kmodP = m.kmodP[sc];
  const allowed = kdef != null && kmodP != null;
  return { E, fm, fc, rho, kdef: kdef ?? m.kdef[2] ?? m.kdef[1], kmodP: kmodP ?? m.kmodP[2] ?? m.kmodP[1] ?? 0.2,
           allowed, name: m.name };
}

// ── 2차원 골조 해석 (절점 3자유도: x, y, 회전) ───────────────────
// nodes: [{x, y}], els: [{i, j, E, A, I, relI, relJ, w (국부 수직 등분포, 아래로 +, N/mm), member}]
// sup: {node: [ux, uy, rz] (true = 고정)}, P: 절점하중 [{node, fx, fy, mz}] (y 아래로 + 아님: 위쪽 +)
function solveFrame(nodes, els, sup, P) {
  const n = nodes.length * 3, K = Array.from({ length: n }, () => new Float64Array(n)), F = new Float64Array(n);
  const info = [];
  for (const e of els) {
    const a = nodes[e.i], b = nodes[e.j], dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy), c = dx / L, s = dy / L;
    const EA = e.E * e.A / L, EI = e.E * e.I;
    let k = [
      [EA, 0, 0, -EA, 0, 0],
      [0, 12 * EI / L ** 3, 6 * EI / L ** 2, 0, -12 * EI / L ** 3, 6 * EI / L ** 2],
      [0, 6 * EI / L ** 2, 4 * EI / L, 0, -6 * EI / L ** 2, 2 * EI / L],
      [-EA, 0, 0, EA, 0, 0],
      [0, -12 * EI / L ** 3, -6 * EI / L ** 2, 0, 12 * EI / L ** 3, -6 * EI / L ** 2],
      [0, 6 * EI / L ** 2, 2 * EI / L, 0, -6 * EI / L ** 2, 4 * EI / L],
    ];
    // 국부 고정단력 (국부 y 방향 등분포 q: 국부 +y 방향으로 작용하는 하중 = -w)
    const q = -(e.w || 0);
    let fef = [0, q * L / 2, q * L * L / 12, 0, q * L / 2, -q * L * L / 12];
    // 끝 회전 풀림(핀): 정적 응축
    const rel = []; if (e.relI) rel.push(2); if (e.relJ) rel.push(5);
    for (const r of rel) {
      const krr = k[r][r];
      if (Math.abs(krr) < 1e-12) continue;
      const kr = k[r].slice(), fr = fef[r];
      for (let p = 0; p < 6; p++) for (let qq = 0; qq < 6; qq++) k[p][qq] -= kr[p] * kr[qq] / krr;
      for (let p = 0; p < 6; p++) fef[p] -= kr[p] * fr / krr;
      fef[r] = 0;
    }
    const T = [[c, s, 0, 0, 0, 0], [-s, c, 0, 0, 0, 0], [0, 0, 1, 0, 0, 0], [0, 0, 0, c, s, 0], [0, 0, 0, -s, c, 0], [0, 0, 0, 0, 0, 1]];
    const kg = Array.from({ length: 6 }, () => new Float64Array(6));
    for (let p = 0; p < 6; p++) for (let qq = 0; qq < 6; qq++) {
      let v = 0; for (let r1 = 0; r1 < 6; r1++) for (let r2 = 0; r2 < 6; r2++) v += T[r1][p] * k[r1][r2] * T[r2][qq];
      kg[p][qq] = v;
    }
    const fg = new Float64Array(6);
    for (let p = 0; p < 6; p++) { let v = 0; for (let r1 = 0; r1 < 6; r1++) v += T[r1][p] * fef[r1]; fg[p] = v; }
    const dof = [3 * e.i, 3 * e.i + 1, 3 * e.i + 2, 3 * e.j, 3 * e.j + 1, 3 * e.j + 2];
    for (let p = 0; p < 6; p++) { F[dof[p]] += fg[p]; for (let qq = 0; qq < 6; qq++) K[dof[p]][dof[qq]] += kg[p][qq]; }
    info.push({ e, L, c, s, k, fef, T, dof });
  }
  for (const p of P) { F[3 * p.node] += p.fx || 0; F[3 * p.node + 1] += p.fy || 0; F[3 * p.node + 2] += p.mz || 0; }
  // 회전 강성이 없는 절점(모든 부재가 핀)에 아주 작은 스프링
  let kmax = 0; for (let i = 0; i < n; i++) kmax = Math.max(kmax, K[i][i]);
  for (let i = 2; i < n; i += 3) if (K[i][i] < kmax * 1e-12) K[i][i] += kmax * 1e-9;
  const fixed = new Uint8Array(n);
  for (const [node, f] of Object.entries(sup)) f.forEach((v, d) => { if (v) fixed[3 * node + d] = 1; });
  const free = []; for (let i = 0; i < n; i++) if (!fixed[i]) free.push(i);
  const m = free.length, A = free.map(i => { const row = new Float64Array(m + 1); free.forEach((j, c) => row[c] = K[i][j]); row[m] = F[i]; return row; });
  for (let col = 0; col < m; col++) {
    let piv = col; for (let r = col + 1; r < m; r++) if (Math.abs(A[r][col]) > Math.abs(A[piv][col])) piv = r;
    if (Math.abs(A[piv][col]) < kmax * 1e-14) throw Error("구조가 불안정해요 (받침·연결 조건 확인)");
    [A[col], A[piv]] = [A[piv], A[col]];
    for (let r = col + 1; r < m; r++) { const f = A[r][col] / A[col][col]; if (f) for (let c = col; c <= m; c++) A[r][c] -= f * A[col][c]; }
  }
  const z = new Float64Array(m);
  for (let r = m - 1; r >= 0; r--) { let v = A[r][m]; for (let c = r + 1; c < m; c++) v -= A[r][c] * z[c]; z[r] = v / A[r][r]; }
  const u = new Float64Array(n); free.forEach((i, c) => u[i] = z[c]);
  const R = new Float64Array(n);   // 반력
  for (let i = 0; i < n; i++) if (fixed[i]) { let v = -F[i]; for (let j = 0; j < n; j++) v += K[i][j] * u[j]; R[i] = v; }
  // 부재 끝 힘 (국부): f = k·u_local − fef
  for (const it of info) {
    const ug = it.dof.map(d => u[d]), ul = new Float64Array(6);
    for (let p = 0; p < 6; p++) { let v = 0; for (let r = 0; r < 6; r++) v += it.T[p][r] * ug[r]; ul[p] = v; }
    const f = new Float64Array(6);
    for (let p = 0; p < 6; p++) { let v = -it.fef[p]; for (let r = 0; r < 6; r++) v += it.k[p][r] * ul[r]; f[p] = v; }
    it.f = f; it.ul = ul;
  }
  return { u, R, info };
}

// 부재(여러 요소의 묶음)별 결과: 축력, 최대 모멘트, 받침선 기준 처짐
function memberResults(model, sol) {
  const out = {};
  for (const it of sol.info) {
    const key = it.e.member; if (!key) continue;
    const r = out[key] || (out[key] = { key, N: 0, Mmax: 0, els: [], pts: [] });
    const f = it.f, L = it.L, w = it.e.w || 0;
    r.N = Math.max(r.N, f[0]);                      // 압축 + (i 끝에서 부재를 j 쪽으로 미는 힘)
    // 요소 안 모멘트: M(x) = -f[2] + f[1]·x + (w)·x²/2 의 부호 정리 (국부 y 위로 +, 하중 아래로 w)
    for (let k = 0; k <= 4; k++) {
      const x = L * k / 4, M = -f[2] + f[1] * x - w * x * x / 2;
      r.Mmax = Math.max(r.Mmax, Math.abs(M));
    }
    r.els.push(it);
  }
  for (const key in out) {
    const r = out[key], mem = model.members[key];
    // 처짐: 부재 절점의 수직 변위 − 양 끝(받침) 변위를 잇는 직선
    const ns = mem.nodes, ys = ns.map(i => sol.u[3 * i + 1]), xs = ns.map(i => model.nodes[i].x);
    if (mem.orient === "h") {
      const xa = xs[0], xb = xs[xs.length - 1];
      let d = 0;
      if (mem.cant === "L" || mem.cant === "R") {       // 돌출부: 받침 쪽 끝 기준 + 회전
        const ia = mem.cant === "L" ? ns.length - 1 : 0, x0 = xs[ia], y0 = ys[ia], rz = sol.u[3 * ns[ia] + 2];
        ns.forEach((_, q) => { d = Math.max(d, Math.abs(ys[q] - y0 - rz * (xs[q] - x0))); });
      } else {
        ns.forEach((_, q) => { const lin = ys[0] + (ys[ys.length - 1] - ys[0]) * (xs[q] - xa) / (xb - xa || 1); d = Math.max(d, Math.abs(ys[q] - lin)); });
      }
      r.defl = d;
    } else r.defl = 0;
  }
  return out;
}

// ── 가구 모델 만들기 ───────────────────────────────────────────
// 공통 입력 o: { mat, species, theta, sc }
function addChain(model, key, x0, y0, x1, y1, nseg, props, opts = {}) {
  // x0..x1 사이 절점(끝점 포함, 중간 하중점 포함)을 만들고 요소로 잇기
  const pts = [];
  for (let k = 0; k <= nseg; k++) pts.push(k / nseg);
  for (const p of opts.extraPts || []) if (p > 1e-6 && p < 1 - 1e-6) pts.push(p);
  pts.sort((a, b) => a - b);
  const uniq = pts.filter((p, i) => i === 0 || p - pts[i - 1] > 1e-6);
  const ids = uniq.map(t => {
    const x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t;
    if (t === 0 && opts.nodeA != null) return opts.nodeA;
    if (t === 1 && opts.nodeB != null) return opts.nodeB;
    return nodeAt(model, x, y);
  });
  for (let k = 0; k < ids.length - 1; k++) {
    model.els.push({ i: ids[k], j: ids[k + 1], E: props.E, A: props.A, I: props.I, w: opts.w || 0, member: key,
                     relI: k === 0 && opts.relA, relJ: k === ids.length - 2 && opts.relB });
  }
  model.members[key] = { key, nodes: ids, orient: Math.abs(y1 - y0) < 1e-9 ? "h" : "v", len: Math.hypot(x1 - x0, y1 - y0),
                         ...opts.meta };
  return ids;
}
function nodeAt(model, x, y) {
  const f = model.nodes.findIndex(n => Math.abs(n.x - x) < 1e-6 && Math.abs(n.y - y) < 1e-6);
  if (f >= 0) return f;
  model.nodes.push({ x, y }); return model.nodes.length - 1;
}

// 책장·수납장 (정면도): 옆판 2장 + 가로판 n장 (맨 아래 바닥판 ~ 맨 위 상판) + 가운데 칸막이(선택)
// 하중 loads[i] = {kg, type: "uniform"|"point", x (0~1, 한 칸 안 위치)}  — i = 0이 바닥판
// stack = {kg, mode: "ends"|"uniform"|"center", h}  위에 얹은 것
function buildBookcase(o) {
  const t = o.t, W = o.W, H = o.H, D = o.D, n = Math.max(2, o.n | 0);
  const model = { nodes: [], els: [], members: {}, loads: [], kind: "bookcase", o };
  const ph = matProps(o.mat, o.species, o.theta, o.sc, true), pv = matProps(o.mat, o.species, o.theta, o.sc, false);
  model.ph = ph; model.pv = pv;
  const secH = { E: ph.E, A: D * t, I: D * t ** 3 / 12 }, secV = { E: pv.E, A: D * t, I: D * t ** 3 / 12 };
  const swH = ph.rho * 1e-9 * G * D * t, swV = pv.rho * 1e-9 * G * D * t;   // 자중 N/mm
  const xL = t / 2, xR = W - t / 2, xM = W / 2;
  const y0 = (o.baseH || 0) + t / 2, yT = H - t / 2;
  const ys = Array.from({ length: n }, (_, i) => y0 + (yT - y0) * i / (n - 1));
  // 옆판 (바닥 0 ~ 각 높이에서 끊어 절점 공유)
  const sideLevels = [0, ...ys];
  for (const [side, x] of [["L", xL], ["R", xR]]) {
    for (let k = 0; k < sideLevels.length - 1; k++) {
      const a = nodeAt(model, x, sideLevels[k]), b = nodeAt(model, x, sideLevels[k + 1]);
      addChain(model, `side${side}${k}`, x, sideLevels[k], x, sideLevels[k + 1], 1, secV,
               { nodeA: a, nodeB: b, meta: { label: `${side === "L" ? "왼쪽" : "오른쪽"} 옆판 ${k === 0 ? "아래" : k + "칸"}`, group: "side", part: "옆판" } });
    }
  }
  if (o.divider) addChain(model, "divBase", xM, 0, xM, ys[0], 1, secV,      // 칸막이 아래 받침(바닥까지)
    { meta: { label: "칸막이 아래 받침", group: "div", part: "칸막이" } });
  if (o.divider) for (let k = 0; k < n - 1; k++) {
    addChain(model, `div${k}`, xM, ys[k], xM, ys[k + 1], 1, secV,
             { meta: { label: `칸막이 ${k + 1}칸`, group: "div", part: "칸막이" } });
  }
  const pin = o.joint !== "fixed";
  const spans = o.divider ? [[xL, xM, "왼"], [xM, xR, "오른"]] : [[xL, xR, ""]];
  ys.forEach((y, i) => {
    const ld = (o.loads && o.loads[i]) || { kg: 0, type: "uniform" };
    const lbl = i === 0 ? "바닥판" : i === n - 1 ? "상판" : `${i}번 선반`;
    spans.forEach(([xa, xb, sideTxt], si) => {
      const span = xb - xa;
      let kg = ld.kg || 0; if (o.divider) kg /= 2;     // 칸막이가 있으면 양쪽 칸에 나눠 올림
      const extra = [];
      let w = swH;
      if (ld.type === "point" && kg > 0) extra.push(Math.min(0.98, Math.max(0.02, ld.x ?? 0.5)));
      else w += kg * G / span;
      // 칸막이가 있으면 바닥판·상판은 칸막이 아래위로 이어진 한 장, 가운데 선반은 칸마다 따로(칸막이에 끼움)
      const through = o.divider && (i === 0 || i === n - 1);
      const relA = si === 1 && through ? false : pin, relB = si === 0 && through ? false : pin;
      const ids = addChain(model, `shelf${i}_${si}`, xa, y, xb, y, 10, secH,
        { w, relA, relB, extraPts: extra,
          meta: { label: `${lbl}${sideTxt ? ` (${sideTxt}쪽)` : ""}`, group: "shelf", part: lbl, level: i, kg } });
      if (ld.type === "point" && kg > 0) {
        const xp = xa + span * extra[0], nid = ids.find(id => Math.abs(model.nodes[id].x - xp) < 1e-6);
        model.loads.push({ node: nid, fy: -kg * G });
      }
    });
  });
  // 칸막이 자중 + 옆판 자중 (절점하중으로 나눔)
  for (const key in model.members) {
    const m = model.members[key];
    if (m.orient === "v") { const half = swV * m.len / 2; model.loads.push({ node: m.nodes[0], fy: -half }, { node: m.nodes[m.nodes.length - 1], fy: -half }); }
  }
  // 위에 얹은 것
  const st = o.stack || {};
  if (st.kg > 0) {
    const topKeys = Object.keys(model.members).filter(k => k.startsWith(`shelf${n - 1}_`));
    if (st.mode === "ends") {
      model.loads.push({ node: nodeAt(model, xL, yT), fy: -st.kg * G / 2 }, { node: nodeAt(model, xR, yT), fy: -st.kg * G / 2 });
    } else if (st.mode === "center" && !o.divider) {
      const m = model.members[topKeys[0]], mid = m.nodes.find(id => Math.abs(model.nodes[id].x - W / 2) < 1e-6);
      model.loads.push({ node: mid, fy: -st.kg * G });
    } else {
      for (const k of topKeys) { const len = model.members[k].len; model.els.filter(e => e.member === k).forEach(e => e.w += st.kg * G / (xR - xL)); }
    }
  }
  model.sup = {};
  model.sup[nodeAt(model, xL, 0)] = [true, true, false];
  model.sup[nodeAt(model, xR, 0)] = [false, true, false];
  const topL = nodeAt(model, xL, yT);
  model.sup[topL] = [true, false, false];        // 뒤판·벽이 옆으로 쏠림을 잡는다고 봄
  if (o.divider) model.sup[nodeAt(model, xM, 0)] = [false, true, false];
  model.geom = { xL, xR, xM, ys, W, H, D, t };
  return model;
}

// 탁자·책상 (정면도): 상판 + 다리 2개(앞뒤 다리 한 쌍씩 합침) + 테두리 보(선택)
// o: {L, H, D, tTop, leg: {shape: "square"|"round", a}, inset, apron: {on, h, t}, loadKg (상판 고르게), point: {kg, x(0~1)}}
function buildTable(o) {
  const model = { nodes: [], els: [], members: {}, loads: [], kind: "table", o };
  const ph = matProps(o.mat, o.species, o.theta, o.sc, true), pv = matProps(o.mat, o.species, o.theta, o.sc, false);
  model.ph = ph; model.pv = pv;
  const L = o.L, H = o.H, D = o.D, tt = o.tTop, a = o.leg.a, inset = Math.min(Math.max(o.inset, a / 2), L / 2 - a);
  const legA = o.leg.shape === "round" ? Math.PI * a * a / 4 : a * a, legI = o.leg.shape === "round" ? Math.PI * a ** 4 / 64 : a ** 4 / 12;
  const secTop = { E: ph.E, A: D * tt, I: D * tt ** 3 / 12 };
  const secLeg = { E: pv.E, A: 2 * legA, I: 2 * legI };          // 앞뒤 다리 두 개
  const yTop = H - tt / 2, xa = inset, xb = L - inset;
  const ap = o.apron || {}, yAp = H - tt - (ap.h || 0) / 2, legTopY = ap.on ? yAp : yTop;
  const swTop = ph.rho * 1e-9 * G * D * tt, swLeg = pv.rho * 1e-9 * G * legA * 2;
  const pt = o.point || {};
  const ptX = pt.kg > 0 ? Math.min(L, Math.max(0, pt.x * L)) : null;
  const w = swTop + (o.loadKg || 0) * G / L;
  // 상판: 왼쪽 돌출 / 가운데 / 오른쪽 돌출
  const segs = [];
  if (xa > 1) segs.push(["topL", 0, xa, "상판 왼쪽 돌출부", "L"]);
  segs.push(["topM", xa, xb, "상판 (다리 사이)", null]);
  if (L - xb > 1) segs.push(["topR", xb, L, "상판 오른쪽 돌출부", "R"]);
  for (const [key, x0, x1, label, cant] of segs) {
    const extra = ptX != null && ptX > x0 && ptX < x1 ? [(ptX - x0) / (x1 - x0)] : [];
    addChain(model, key, x0, yTop, x1, yTop, cant ? 4 : 12, secTop,
             { w, extraPts: extra, meta: { label, group: "top", part: "상판", cant } });
  }
  if (ptX != null) model.loads.push({ node: nodeAt(model, ptX, yTop), fy: -pt.kg * G });
  // 다리
  for (const [key, x, label] of [["legL", xa, "왼쪽 다리 (앞뒤 2개)"], ["legR", xb, "오른쪽 다리 (앞뒤 2개)"]]) {
    addChain(model, key, x, 0, x, legTopY, 1, secLeg, { meta: { label, group: "leg", part: "다리", legA, legI, a, shape: o.leg.shape } });
    model.loads.push({ node: nodeAt(model, x, 0), fy: -swLeg * legTopY / 2 }, { node: nodeAt(model, x, legTopY), fy: -swLeg * legTopY / 2 });
  }
  if (ap.on) {
    const secAp = { E: ph.E, A: 2 * ap.t * ap.h, I: 2 * ap.t * ap.h ** 3 / 12 };
    const swAp = ph.rho * 1e-9 * G * 2 * ap.t * ap.h;
    const ids = addChain(model, "apron", xa, yAp, xb, yAp, 12, secAp, { w: swAp, meta: { label: "테두리 보 (앞뒤 2개)", group: "apron", part: "테두리" } });
    // 상판과 테두리를 짧은 세로 연결재로 이음 (상판이 테두리 위에 얹혀 같이 처짐)
    const topIds = model.members.topM.nodes;
    ids.forEach((id, q) => {
      const x = model.nodes[id].x, tid = topIds.find(z => Math.abs(model.nodes[z].x - x) < 1e-6);
      const atLeg = q === 0 || q === ids.length - 1;        // 다리 위치는 단단히, 나머지는 위아래로만 같이 움직이게
      if (tid != null) model.els.push({ i: id, j: tid, E: ph.E, A: 1e5, I: atLeg ? 1e9 : 1, relI: !atLeg, relJ: !atLeg, member: null });
    });
  } else {
    // 다리 위 끝 = 상판 절점 (단단히 연결)
  }
  model.sup = {};
  model.sup[nodeAt(model, xa, 0)] = [true, true, false];
  model.sup[nodeAt(model, xb, 0)] = [false, true, false];
  model.geom = { L, H, D, tt, xa, xb, yTop, yAp, legTopY, a, apron: ap, legShape: o.leg.shape };
  return model;
}

// ── 검토 ────────────────────────────────────────────────────────
// 판정 기준 (판재 상세와 같은 틀): 처짐 ≤ 길이/240 (돌출부 2×길이/240), 응력 ≤ 0.6 × 장기 강도
// 장기(10년 이상 계속 두는 하중): 처짐 × (1 + k_def), 강도 × k_mod(영구)/k_mod(순간)  — Eurocode 5 계수
function checkModel(model, years = 10) {
  const sol = solveFrame(model.nodes, model.els, model.sup, model.loads);
  const res = memberResults(model, sol);
  const longT = years > 0;
  const rows = [];
  for (const key in model.members) {
    const mem = model.members[key], r = res[key]; if (!r) continue;
    const isH = mem.orient === "h", p = isH ? model.ph : model.pv;
    const creep = longT ? 1 + p.kdef : 1, kf = longT ? p.kmodP / KMOD_INST : 1;
    const el0 = r.els[0].e, A = el0.A, I = el0.I;
    const depth = model.kind === "table" && mem.group === "leg" ? (mem.shape === "round" ? mem.a : mem.a) : (model.kind === "table" && mem.group === "apron" ? model.o.apron.h : (model.kind === "table" ? model.o.tTop : model.o.t));
    const S = I / (depth / 2);
    const sigma = r.Mmax / S, fm = p.fm * kf;
    const checks = [];
    checks.push({ name: "휨 응력", val: sigma, lim: EL_F * fm, unit: "MPa" });
    if (isH) {
      const allow = (mem.cant ? 2 : 1) * mem.len / N_DEF_F, d = r.defl * creep;
      checks.push({ name: longT ? "처짐(10년)" : "처짐", val: d, lim: allow, unit: "mm", d0: r.defl });
    } else {
      const N = r.N, fc = p.fc * kf, sc = N / A;
      checks.push({ name: "압축 응력", val: sc, lim: EL_F * fc, unit: "MPa" });
      const Elong = p.E / creep, Ncr = Math.PI ** 2 * Elong * I / (mem.len ** 2);
      checks.push({ name: "좌굴(꺾임)", val: N, lim: EL_F * Ncr, unit: "N" });
    }
    for (const c of checks) c.ratio = c.lim > 0 ? c.val / c.lim : 0;
    const worst = checks.reduce((a, b) => b.ratio > a.ratio ? b : a);
    rows.push({ key, label: mem.label, part: mem.part, group: mem.group, len: mem.len, N: r.N, M: r.Mmax, defl: r.defl,
                checks, worst, ratio: worst.ratio, mem });
  }
  rows.sort((a, b) => b.ratio - a.ratio);
  return { sol, rows, worst: rows[0], model };
}

// ── 무게와 무게중심, 넘어짐 ──────────────────────────────────────
function weightInfo(model) {
  // 자중: 요소 등분포(가로) + 세로 부재 절점하중, 내용물·얹은 것 포함 (모델의 하중 전체)
  let W = 0, My = 0, Mx = 0;
  for (const e of model.els) {
    if (!e.w) continue;
    const a = model.nodes[e.i], b = model.nodes[e.j], L = Math.hypot(b.x - a.x, b.y - a.y), f = e.w * L;
    W += f; My += f * (a.y + b.y) / 2; Mx += f * (a.x + b.x) / 2;
  }
  for (const p of model.loads) { const f = -(p.fy || 0), n = model.nodes[p.node]; W += f; My += f * n.y; Mx += f * n.x; }
  return { W, ycg: My / W, xcg: Mx / W };
}
function tipBookcase(model, stackH = 0) {
  const g = model.geom, wi = weightInfo(model);
  let ycg = wi.ycg;
  const st = model.o.stack || {};
  if (st.kg > 0 && stackH > 0) {   // 얹은 것의 무게중심은 상판 위 h/2 (하중은 상판 높이에 넣었으므로 보정)
    const f = st.kg * G; ycg = (wi.ycg * wi.W + f * (stackH / 2 + g.t / 2)) / wi.W;
  }
  const arm = g.D / 2, Htop = g.H + (st.kg > 0 ? stackH : 0);
  return { W: wi.W, kg: wi.W / G, ycg, Fpull: wi.W * arm / g.H, aTip: arm / ycg, HD: Htop / g.D, Htop };
}
function tipTable(model) {
  const g = model.geom, wi = { ...weightInfo(model) }, out = {};
  const pt = model.o.point || {};
  if (pt.kg > 0) {                     // 넘어짐은 시험 하중(걸터앉는 사람)을 뺀 무게로 봄
    const f = pt.kg * G, x = Math.min(g.L, Math.max(0, pt.x * g.L));
    wi.xcg = (wi.xcg * wi.W - f * x) / (wi.W - f); wi.W -= f;
  }
  // 상판 끝에 사람이 걸터앉을 때(돌출부 끝 한 점) 넘어가는 무게
  for (const side of ["L", "R"]) {
    const xEdge = side === "L" ? 0 : g.L, xLeg = side === "L" ? g.xa : g.xb, over = Math.abs(xLeg - xEdge);
    const arm = Math.abs(wi.xcg - xLeg);
    out[side] = over > 1 ? wi.W * arm / over / G : Infinity;
  }
  return { W: wi.W, kg: wi.W / G, xcg: wi.xcg, ycg: wi.ycg, tipKg: Math.min(out.L, out.R) };
}

// 모든 가로판 두께를 같이 바꿔 가며 10년 기준을 만족하는 시중 규격 두께 찾기
const STD_T = [12, 15, 18, 24, 30, 36, 45];
function recommendT(build, o) {
  for (const t of STD_T) {
    const m = build({ ...o, t, tTop: t });
    try { if (checkModel(m).rows.every(r => r.ratio <= 1)) return t; } catch (e) { /* 다음 두께 */ }
  }
  return null;
}

if (typeof module !== "undefined") module.exports = { FMAT, WOOD_EXTRA, SERVICE, matProps, solveFrame, memberResults, buildBookcase, buildTable, checkModel, weightInfo, tipBookcase, tipTable, recommendT, STD_T, nodeAt, addChain };
