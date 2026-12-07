// furn_ui.js — 가구 검토 화면 (furn_core.js 엔진 사용). 판재 상세 화면(ui9)과 이름이 겹치지 않게 즉시 실행 함수로 감쌈
(() => {
  "use strict";
  const q = id => document.getElementById(id);
  const f1 = (x, d = 0) => Number(x).toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
  const KG_PER_M = 40;   // 책 꽉 채움: 선반 1 m당 약 40 kg (양장본 25~30 lb/ft)

  // 기본값: 국내에서 흔한 규격과 평소 올려 두는 무게 (꽉 채운 경우는 '책 꽉 채우기' 버튼으로)
  const PRESETS = {
    // 5단 책장 800×300×1800, 선반마다 책 반쯤(약 15 kg)
    bookcase: { type: "bookcase", mat: "pb", species: "rubber", theta: 5, sc: 1, H: 1800, W: 800, D: 300, t: 18, n: 6, baseH: 60,
                divider: false, joint: "pin", back: true, loads: [15, 15, 15, 15, 15, 0].map(kg => ({ kg, type: "uniform" })),
                stack: { kg: 0, h: 400, mode: "ends" } },
    // 4단 렌지대 600×420×1100: 아래 칸 잡동사니, 전자레인지(약 11 kg), 밥솥(약 6 kg), 위 커피포트 등
    range:    { type: "bookcase", mat: "pb", species: "rubber", theta: 5, sc: 2, H: 1100, W: 600, D: 420, t: 18, n: 4, baseH: 40,
                divider: false, joint: "pin", back: true,
                loads: [{ kg: 6, type: "uniform" }, { kg: 11, type: "point", x: 0.5 }, { kg: 6, type: "point", x: 0.5 }, { kg: 3, type: "uniform" }],
                stack: { kg: 0, h: 300, mode: "center" } },
    // 거실장 1500×400×450, 위에 55인치 TV(받침 포함 약 17 kg), 안쪽 셋톱박스·게임기
    tv:       { type: "bookcase", mat: "pb", species: "whiteoak", theta: 5, sc: 1, H: 450, W: 1500, D: 400, t: 18, n: 2, baseH: 60,
                divider: true, joint: "pin", back: true, loads: [{ kg: 8, type: "uniform" }, { kg: 0, type: "uniform" }],
                stack: { kg: 17, h: 720, mode: "center" } },
    // 4인 식탁 1200×800×730, 상판 위 그릇·음식 약 20 kg
    table:    { type: "table", mat: "solid", species: "rubber", theta: 5, sc: 1, L: 1200, TH: 730, TD: 800, tTop: 24,
                leg: { shape: "square", a: 60 }, inset: 100, apron: { on: true, h: 80, t: 20 }, loadKg: 20, point: { kg: 0, x: 0.5 } },
  };
  const clone = o => JSON.parse(JSON.stringify(o));
  let S = clone(PRESETS.bookcase), preset = "bookcase", selKey = null, last = null;

  // ── 초기화 ──
  for (const g of ["국산", "수입재"]) {
    const og = document.createElement("optgroup"); og.label = g;
    for (const s of SPECIES.filter(x => x.group === g)) { const o = document.createElement("option"); o.value = s.id; o.textContent = s.name; og.appendChild(o); }
    q("fSpecies").appendChild(og);
  }
  for (const t of STD_T) {
    const b = document.createElement("button"); b.type = "button"; b.textContent = t; b.dataset.t = t;
    b.addEventListener("click", () => { if (S.type === "table") S.tTop = t; else S.t = t; render(); });
    q("fTChips").appendChild(b);
  }

  function writeInputs() {
    q("fMat").value = S.mat; q("fSpecies").value = S.species; q("fTheta").value = S.theta; q("fEnv").value = S.sc;
    const book = S.type === "bookcase";
    q("fDimsBook").hidden = !book; q("fLoadsBook").hidden = !book; q("fStackStep").hidden = !book;
    q("fDimsTable").hidden = book; q("fLoadsTable").hidden = book;
    q("fEnvNo").textContent = book ? 6 : 5;
    if (book) {
      q("fH").value = S.H; q("fW").value = S.W; q("fD").value = S.D; q("fN").value = S.n; q("fBase").value = S.baseH;
      q("fDiv").checked = S.divider; q("fJoint").value = S.joint; q("fBack").checked = S.back;
      q("fSkg").value = S.stack.kg; q("fSh").value = S.stack.h; q("fSmode").value = S.stack.mode;
      buildLoadRows();
    } else {
      q("fTL").value = S.L; q("fTH").value = S.TH; q("fTD").value = S.TD; q("fLegShape").value = S.leg.shape; q("fLegA").value = S.leg.a;
      q("fInset").value = S.inset; q("fApron").checked = S.apron.on; q("fApH").value = S.apron.h; q("fApT").value = S.apron.t;
      q("fTLoad").value = S.loadKg; q("fTPkg").value = S.point.kg; q("fTPx").value = Math.round(S.point.x * 100);
    }
  }
  const num = (id, lo, hi, d) => { const v = parseFloat(q(id).value); return Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d; };
  function readInputs() {
    S.mat = q("fMat").value; S.species = q("fSpecies").value; S.theta = +q("fTheta").value; S.sc = +q("fEnv").value;
    if (S.type === "bookcase") {
      S.H = num("fH", 200, 2600, S.H); S.W = num("fW", 200, 2400, S.W); S.D = num("fD", 100, 800, S.D);
      S.n = Math.round(num("fN", 2, 10, S.n)); S.baseH = num("fBase", 0, 300, S.baseH);
      S.divider = q("fDiv").checked; S.joint = q("fJoint").value; S.back = q("fBack").checked;
      S.stack = { kg: num("fSkg", 0, 300, 0), h: num("fSh", 0, 2000, 0), mode: q("fSmode").value };
      while (S.loads.length < S.n) S.loads.splice(S.loads.length - 1, 0, { kg: 0, type: "uniform" });
      while (S.loads.length > S.n) S.loads.splice(S.loads.length - 2, 1);
      q("fLoadRows").querySelectorAll("tr").forEach(tr => {
        const i = +tr.dataset.i; if (!S.loads[i]) return;
        S.loads[i].kg = Math.max(0, parseFloat(tr.querySelector("input").value) || 0);
        S.loads[i].type = tr.querySelector("select").value; S.loads[i].x = 0.5;
      });
    } else {
      S.L = num("fTL", 300, 3000, S.L); S.TH = num("fTH", 300, 1200, S.TH); S.TD = num("fTD", 300, 1500, S.TD);
      S.leg = { shape: q("fLegShape").value, a: num("fLegA", 15, 150, S.leg.a) }; S.inset = num("fInset", 20, 600, S.inset);
      S.apron = { on: q("fApron").checked, h: num("fApH", 30, 200, S.apron.h), t: num("fApT", 10, 60, S.apron.t) };
      S.loadKg = num("fTLoad", 0, 500, 0); S.point = { kg: num("fTPkg", 0, 300, 0), x: num("fTPx", 0, 100, 50) / 100 };
    }
  }
  function boardName(i, n) { return i === 0 ? "바닥판" : i === n - 1 ? "상판" : `${i}번 선반`; }
  function buildLoadRows() {
    const n = S.n, rows = [];
    for (let i = n - 1; i >= 0; i--) {
      const ld = S.loads[i] || { kg: 0, type: "uniform" };
      rows.push(`<tr data-i="${i}"><td>${boardName(i, n)}</td><td><input type="number" min="0" max="300" step="1" value="${ld.kg}"></td>` +
        `<td><select><option value="uniform"${ld.type === "uniform" ? " selected" : ""}>고르게 (책)</option>` +
        `<option value="point"${ld.type === "point" ? " selected" : ""}>가운데 한 점</option></select></td></tr>`);
    }
    q("fLoadRows").innerHTML = rows.join("");
  }

  // ── 계산 ──
  const opts = () => S.type === "bookcase"
    ? { mat: S.mat, species: S.species, theta: S.theta, sc: S.sc, H: S.H, W: S.W, D: S.D, t: S.t, n: S.n, baseH: S.baseH,
        divider: S.divider, joint: S.joint, loads: S.loads, stack: S.stack }
    : { mat: S.mat, species: S.species, theta: S.theta, sc: S.sc, L: S.L, H: S.TH, D: S.TD, tTop: S.tTop, t: S.tTop,
        leg: S.leg, inset: S.inset, apron: S.apron, loadKg: S.loadKg, point: S.point };
  const build = o => S.type === "bookcase" ? buildBookcase(o) : buildTable(o);
  const cls = r => r > 1 ? "bad" : r > 0.6 ? "warn" : "ok";
  const color = r => r > 1 ? "#c62828" : r > 0.6 ? "#f2b134" : "#2e7d32";

  function render() {
    readInputs();
    q("fThetaV").textContent = `${S.theta}°`;
    q("fWoodRow").hidden = S.mat !== "solid";
    const T = S.type === "table" ? S.tTop : S.t;
    q("fTLabel").textContent = S.type === "table" ? "상판 두께" : "판재 두께 (모든 판)"; q("fTV").textContent = `${T} mm`;
    q("fTChips").querySelectorAll("button").forEach(b => b.classList.toggle("on", +b.dataset.t === T));
    q("fApronRow").hidden = S.type !== "table" || !S.apron.on;
    const m = FMAT[S.mat];
    q("fMatSrc").textContent = S.mat === "solid"
      ? `${SPECIES.find(s => s.id === S.species).sci} · 출처: ${SPECIES.find(s => s.id === S.species).src} · 장기 계수 Eurocode 5`
      : `탄성계수 ${f1(m.E)} · 휨강도 ${f1(m.fm, 1)} N/mm² · ${m.src}`;
    let model, res;
    try { model = build(opts()); res = checkModel(model); }
    catch (e) { q("fVerdict").className = "fv-verdict bad"; q("fVerdict").innerHTML = `<b class="h">계산할 수 없어요</b>${e.message}`; return; }
    last = { model, res };
    const tip = S.type === "bookcase" ? tipBookcase(model, S.stack.kg > 0 ? S.stack.h : 0) : tipTable(model);
    const tipEmpty = S.type === "bookcase" ? tipBookcase(buildBookcase({ ...opts(), loads: S.loads.map(l => ({ ...l, kg: 0 })) }), S.stack.kg > 0 ? S.stack.h : 0) : null;
    const worst = res.worst, fails = res.rows.filter(r => r.ratio > 1);
    // 추천: 규격 두께, 칸막이
    let recT = null, divHelps = false;
    if (fails.length) {
      recT = recommendT(build, opts());
      if (S.type === "bookcase" && !S.divider) {
        try { divHelps = checkModel(buildBookcase({ ...opts(), divider: true })).rows.every(r => r.ratio <= 1); } catch (e) { /* */ }
      }
    }
    renderVerdict(model, res, fails, recT, divHelps, tip);
    renderKpis(model, res, tip, tipEmpty, recT, fails);
    drawSvg(model, res);
    renderRows(res);
    renderTip(model, tip, tipEmpty);
    q("fSrcAll").textContent = `재료 출처: ${Object.values(FMAT).map(x => `${x.name} — ${x.src}`).join(" / ")}`;
  }

  function renderVerdict(model, res, fails, recT, divHelps, tip) {
    const v = q("fVerdict"), w = res.worst, env = SERVICE[S.sc];
    const extras = [];
    if (S.type === "bookcase" && S.joint === "pin" && !S.back) extras.push("뒤판이 없고 선반을 핀에만 얹으면 옆으로 밀 때 버티는 힘이 거의 없어요. 뒤판이나 고정 선반이 필요해요.");
    if (S.type === "bookcase" && tip.Htop >= 1000) extras.push(S.stack.kg > 0 && S.H < 1000 ? "위에 얹은 것까지 높이가 1 m를 넘어요. 얹은 물건이나 가구를 벽에 고정하는 걸 권장해요." : "키가 큰 가구라 벽에 고정하는 걸 권장해요 (아래 넘어짐 검토).");
    if (S.type === "table" && tip.tipKg < 80) extras.push(`상판 끝에 약 ${f1(tip.tipKg)} kg 이상 올라가면 넘어져요. 사람이 걸터앉으면 위험해요.`);
    const fixes = [];
    if (recT && recT !== (S.type === "table" ? S.tTop : S.t)) fixes.push(`판재를 ${recT} mm로`);
    if (divHelps) fixes.push("가운데 칸막이 추가");
    if (!recT && fails.length) fixes.push("받침을 늘리거나 더 단단한 재료로");
    let cl, head, sub;
    if (!model.ph.allowed) {
      cl = "bad"; head = `✕ ${FMAT[S.mat].name}는 '${env}'에서 오래 하중을 받는 데 쓸 수 없어요`;
      sub = "Eurocode 5는 이 재료를 이 환경의 장기 하중에 쓰지 않도록 해요. 아래 숫자는 가장 가까운 값으로 계산한 참고값이에요.";
    } else if (!fails.length) {
      cl = "ok"; head = "✓ 10년 써도 기준 안쪽이에요";
      sub = `가장 여유가 적은 곳: ${w.label} — ${w.worst.name}이 기준의 ${f1(w.ratio * 100)}%`;
    } else {
      const strength = fails.some(r => r.worst.name !== "처짐(10년)");
      cl = strength ? "bad" : "warn";
      head = strength ? `✕ ${w.label}: ${w.worst.name}이 기준을 넘어요` : `△ ${w.label}: 10년 안에 눈에 띄게 처져요`;
      sub = `기준의 ${f1(w.ratio * 100)}% (기준을 넘는 부재 ${fails.length}개)${strength ? "" : " · 부러지진 않아요"}` +
            (fixes.length ? ` → ${fixes.join(" 또는 ")}` : "");
    }
    v.className = "fv-verdict " + cl;
    v.innerHTML = `<b class="h">${head}</b>${sub}${extras.map(e => `<br>· ${e}`).join("")}`;
  }

  function renderKpis(model, res, tip, tipEmpty, recT, fails) {
    const w = res.worst, T = S.type === "table" ? S.tTop : S.t;
    const k = [
      ["총무게 (짐 포함)", `${f1(tip.kg, 1)} kg`, S.type === "bookcase" ? `빈 가구 ${f1(tipEmpty.kg, 1)} kg` : `${FMAT[S.mat].short} · ${T} mm`],
      ["가장 약한 곳", `${f1(w.ratio * 100)}%`, `${w.label} · ${w.worst.name}`],
      ["추천 판재 두께", fails.length ? (recT ? `${recT} mm` : "45 mm로도 부족") : `${T} mm면 충분`, fails.length ? "시중 규격 중 기준을 만족하는 가장 얇은 것" : "지금 두께"],
      S.type === "bookcase"
        ? ["넘어뜨리는 힘 (빈 상태)", `${f1(tipEmpty.Fpull / 9.81, 1)} kgf`, "맨 위를 앞으로 당길 때"]
        : ["넘어지는 끝 하중", tip.tipKg === Infinity ? "돌출부 없음" : `${f1(tip.tipKg)} kg`, "상판 끝 한 점"],
    ];
    q("fKpis").innerHTML = k.map(([a, b, c]) => `<div class="fv-kpi"><div class="k">${a}</div><div class="v">${b}</div><div class="s">${c}</div></div>`).join("");
  }

  let showAll = false;
  function renderRows(res) {
    const all = res.rows, rows = showAll ? all : all.slice(0, 6);
    if (!showAll && selKey && !rows.some(r => r.key === selKey)) { const r = all.find(r => r.key === selKey); if (r) rows.push(r); }
    q("fMore").hidden = all.length <= 6;
    q("fMore").textContent = showAll ? "여유 많은 부재 접기" : `나머지 ${all.length - rows.length}개 부재 보기 (모두 여유 있음)`;
    if (!showAll && all.slice(rows.length).some(r => r.ratio > 0.6)) q("fMore").textContent = `나머지 ${all.length - rows.length}개 부재 보기`;
    q("fRows").innerHTML = rows.map(r => `<tr data-k="${r.key}"${r.key === selKey ? ' class="on"' : ""}><td>${r.label}</td><td>${r.worst.name}</td>` +
      `<td class="pct ${cls(r.ratio)}">${f1(r.ratio * 100)}%</td></tr>`).join("");
    showDetail(all.find(r => r.key === selKey));
  }
  function showDetail(r) {
    const d = q("fDetail");
    if (!r) { d.hidden = true; return; }
    d.hidden = false;
    const isH = r.mem.orient === "h", canPlate = isH && S.mat === "solid" && r.group !== "apron";
    d.innerHTML = `<b>${r.label}</b> · 길이 ${f1(r.len)} mm · ${isH ? "가로 부재" : "세로 부재"} · 축력 ${f1(r.N)} N · 최대 모멘트 ${f1(r.M / 1000, 1)} N·m<br>` +
      r.checks.map(c => `${c.name}: ${f1(c.val, c.unit === "N" ? 0 : 2)} / 기준 ${f1(c.lim, c.unit === "N" ? 0 : 2)} ${c.unit} → <b class="${cls(c.ratio)}">${f1(c.ratio * 100)}%</b>`).join("<br>") +
      (isH ? `<br><button type="button" id="fToPlate"${canPlate ? "" : " disabled"}>이 판재만 '선반 판재 상세'에서 보기</button>${canPlate ? "" : " <small>(원목일 때만)</small>"}` : "");
    const b = q("fToPlate"); if (b && canPlate) b.addEventListener("click", () => toPlate(r));
  }
  q("fMore").addEventListener("click", () => { showAll = !showAll; render(); });
  q("fRows").addEventListener("click", e => { const tr = e.target.closest("tr[data-k]"); if (!tr) return; selKey = tr.dataset.k; render(); });

  function renderTip(model, tip, tipEmpty) {
    let html;
    if (S.type === "bookcase") {
      const e = tipEmpty, full = tip;
      html = `<div class="fv-tip">` +
        `<div class="fv-kpi"><div class="k">앞으로 당겨 넘어뜨리는 힘 (맨 위)</div><div class="v">${f1(e.Fpull / 9.81, 1)} → ${f1(full.Fpull / 9.81, 1)} kgf</div><div class="s">빈 상태 → 짐 넣은 상태</div></div>` +
        `<div class="fv-kpi"><div class="k">옆으로 흔들릴 때 넘어지는 가속도</div><div class="v">${f1(full.aTip, 2)} g</div><div class="s">무게중심 높이 ${f1(full.ycg)} mm (짐 포함)</div></div>` +
        `<div class="fv-kpi"><div class="k">높이 ÷ 깊이</div><div class="v">${f1(full.HD, 1)}</div><div class="s">${S.stack.kg > 0 ? "위에 얹은 것 포함 높이 " + f1(full.Htop) + " mm" : "높을수록 잘 넘어짐"}</div></div></div>`;
      const msgs = [];
      msgs.push(`빈 가구는 맨 위를 약 <b>${f1(e.Fpull / 9.81, 1)} kgf</b>로 앞으로 당기면 넘어가요. 물건을 넣으면 무거워져 ${f1(full.Fpull / 9.81, 1)} kgf로 늘어요.`);
      if (S.stack.kg > 0) msgs.push(`위에 ${f1(S.stack.kg)} kg을 얹어 무게중심이 높아졌어요. 흔들림에는 더 약해져요.`);
      if (full.Htop >= 1000 || full.HD >= 3) msgs.push("키가 크거나 깊이에 비해 높아서, 넘어짐 방지 장치로 벽에 고정하는 게 좋아요.");
      html += `<p class="fv-tipmsg">${msgs.join(" ")}</p><p class="fv-hint">힘 = 무게 × (깊이/2) ÷ 높이, 가속도 = (깊이/2) ÷ 무게중심 높이 · 바닥이 평평하고 미끄러지지 않는다고 봤어요. 넘어짐 판정 기준은 정해진 규격이 아니라 참고값이에요.</p>`;
    } else {
      html = `<div class="fv-tip">` +
        `<div class="fv-kpi"><div class="k">상판 끝에 올려 넘어지는 무게</div><div class="v">${tip.tipKg === Infinity ? "돌출부 없음" : f1(tip.tipKg) + " kg"}</div><div class="s">돌출부 맨 끝 한 점</div></div>` +
        `<div class="fv-kpi"><div class="k">탁자 무게 (올린 물건 포함)</div><div class="v">${f1(tip.kg, 1)} kg</div><div class="s">걸터앉는 사람 제외</div></div>` +
        `<div class="fv-kpi"><div class="k">돌출 길이</div><div class="v">${f1(S.inset)} mm</div><div class="s">다리 중심 ~ 상판 끝</div></div></div>` +
        `<p class="fv-tipmsg">${tip.tipKg < 80 ? "⚠ 사람(약 80 kg)이 상판 끝에 걸터앉으면 넘어질 수 있어요. 다리를 바깥쪽으로 옮기거나 돌출을 줄이세요." : "사람이 상판 끝에 걸터앉아도 넘어지지 않는 수준이에요."}</p>`;
    }
    q("fTip").innerHTML = html;
  }

  // ── 정면도 그리기 ──
  function drawSvg(model, res) {
    const svg = q("fSvg"), u = res.sol.u, ns = model.nodes;
    const byKey = Object.fromEntries(res.rows.map(r => [r.key, r]));
    let maxu = 0; ns.forEach((_, i) => { maxu = Math.max(maxu, Math.abs(u[3 * i]), Math.abs(u[3 * i + 1])); });
    const g = model.geom, book = model.kind === "bookcase";
    const Wd = book ? g.W : g.L, Hd = book ? g.H + (S.stack.kg > 0 ? S.stack.h : 0) : g.H;
    const ex = maxu > 0 ? Math.min(50, Math.max(1, Math.round(0.035 * Math.max(Wd, Hd) / maxu))) : 1;
    const pad = 0.08 * Math.max(Wd, Hd), X = x => x, Y = y => Hd - y;
    const P = i => [X(ns[i].x + u[3 * i] * ex), Y(ns[i].y + u[3 * i + 1] * ex)];
    let s = `<rect x="${-pad}" y="${Hd}" width="${Wd + 2 * pad}" height="${pad * 0.25}" fill="#eceff1"/>`;
    // 부재별 두께
    const thick = r => book ? g.t : r.group === "leg" ? g.a : r.group === "apron" ? g.apron.h : g.tt;
    // 올린 물건
    if (book) {
      const n = S.n;
      g.ys.forEach((y, i) => {
        const ld = S.loads[i]; if (!ld || ld.kg <= 0) return;
        const gap = i < n - 1 ? g.ys[i + 1] - y - g.t : 300;
        const spans = S.divider ? [[g.xL, g.xM, `shelf${i}_0`], [g.xM, g.xR, `shelf${i}_1`]] : [[g.xL, g.xR, `shelf${i}_0`]];
        for (const [xa, xb, key] of spans) {
          const mem = model.members[key]; if (!mem) continue;
          const yAt = x => { const ids = mem.nodes; for (let k = 0; k < ids.length - 1; k++) { const a = ns[ids[k]], b = ns[ids[k + 1]]; if (x >= a.x - 1e-6 && x <= b.x + 1e-6) { const t = (x - a.x) / (b.x - a.x || 1); return y + (u[3 * ids[k] + 1] * (1 - t) + u[3 * ids[k + 1] + 1] * t) * ex; } } return y; };
          if (ld.type === "uniform") {
            const bh = Math.min(gap * 0.78, 240), nb = Math.max(4, Math.round((xb - xa - g.t) / 28));
            for (let k = 0; k < nb; k++) {
              const x0 = xa + g.t / 2 + 3 + (xb - xa - g.t - 6) * k / nb, bw = (xb - xa - g.t - 6) / nb - 2, yb = yAt(x0 + bw / 2) + g.t / 2;
              const hh = bh * (0.78 + 0.22 * ((k * 37) % 10) / 10);
              s += `<rect x="${X(x0)}" y="${Y(yb + hh)}" width="${bw}" height="${hh}" fill="${["#c5b49a", "#a1887f", "#bcaaa4", "#8d6e63"][k % 4]}" opacity="0.55"/>`;
            }
          } else {
            const xc = xa + (xb - xa) * (ld.x ?? 0.5), bw = Math.min((xb - xa) * 0.62, 480), bh = Math.min(gap * 0.75, 300), yb = yAt(xc) + g.t / 2;
            s += `<rect x="${X(xc - bw / 2)}" y="${Y(yb + bh)}" width="${bw}" height="${bh}" rx="10" fill="#90a4ae" opacity="0.75"/>` +
                 `<text x="${X(xc)}" y="${Y(yb + bh / 2)}" text-anchor="middle" dominant-baseline="middle" font-size="${0.03 * Math.max(Wd, Hd)}" fill="#fff">${f1(S.divider ? ld.kg / 2 : ld.kg)} kg</text>`;
          }
        }
      });
      if (S.stack.kg > 0) {
        const yT = g.H, sh = Math.max(S.stack.h, 60);
        const [x0, x1] = S.stack.mode === "ends" ? [0, g.W] : S.stack.mode === "uniform" ? [g.W * 0.15, g.W * 0.85] : [g.W * 0.32, g.W * 0.68];
        s += `<rect x="${X(x0)}" y="${Y(yT + sh)}" width="${x1 - x0}" height="${sh}" rx="8" fill="#cfd8dc" stroke="#90a4ae" stroke-dasharray="8 6"/>` +
             `<text x="${X((x0 + x1) / 2)}" y="${Y(yT + sh / 2)}" text-anchor="middle" dominant-baseline="middle" font-size="${0.03 * Math.max(Wd, Hd)}" fill="#455a64">위에 얹은 것 ${f1(S.stack.kg)} kg</text>`;
      }
    } else {
      if (S.loadKg > 0) {
        const n = 9;
        const ah = 0.018 * Math.max(Wd, Hd);
        for (let k = 0; k < n; k++) { const x = g.L * (k + 0.5) / n; s += `<path d="M${X(x)} ${Y(g.H + 120)} V${Y(g.H + 10 + ah)}" stroke="#1565c0" stroke-width="${ah / 4}"/><path d="M${X(x) - ah / 2} ${Y(g.H + 10 + ah)} L${X(x) + ah / 2} ${Y(g.H + 10 + ah)} L${X(x)} ${Y(g.H + 10)} z" fill="#1565c0"/>`; }
        s += `<text x="${X(g.L / 2)}" y="${Y(g.H + 150)}" text-anchor="middle" font-size="${0.03 * Math.max(Wd, Hd)}" fill="#1565c0">상판 위 ${f1(S.loadKg)} kg (고르게)</text>`;
      }
      if (S.point.kg > 0) {
        const x = S.point.x * g.L;
        const ah = 0.03 * Math.max(Wd, Hd);
        s += `<path d="M${X(x)} ${Y(g.H + 260)} V${Y(g.H + 10 + ah)}" stroke="#c62828" stroke-width="${ah / 3}"/><path d="M${X(x) - ah / 2} ${Y(g.H + 10 + ah)} L${X(x) + ah / 2} ${Y(g.H + 10 + ah)} L${X(x)} ${Y(g.H + 10)} z" fill="#c62828"/>` +
             `<text x="${X(x)}" y="${Y(g.H + 290)}" text-anchor="middle" font-size="${0.03 * Math.max(Wd, Hd)}" fill="#c62828">${f1(S.point.kg)} kg</text>`;
      }
    }
    // 부재
    for (const key in model.members) {
      const mem = model.members[key], r = byKey[key]; if (!r) continue;
      const pts = mem.nodes.map(P).map(p => p.join(",")).join(" ");
      s += `<polyline class="mem${key === selKey ? " sel" : ""}" data-k="${key}" points="${pts}" fill="none" stroke="${color(r.ratio)}" stroke-width="${thick(r)}" stroke-linecap="butt" stroke-linejoin="round"><title>${r.label}: ${r.worst.name} ${f1(r.ratio * 100)}%</title></polyline>`;
    }
    // 치수
    const fs = 0.028 * Math.max(Wd, Hd);
    s += `<text x="${X(Wd / 2)}" y="${Y(-pad * 0.55)}" text-anchor="middle" font-size="${fs}" fill="#6b6f7b">${book ? "폭" : "길이"} ${f1(Wd)} mm</text>`;
    s += `<text x="${X(-pad * 0.35)}" y="${Y((book ? g.H : g.H) / 2)}" text-anchor="middle" font-size="${fs}" fill="#6b6f7b" transform="rotate(-90 ${X(-pad * 0.35)} ${Y((book ? g.H : g.H) / 2)})">높이 ${f1(book ? g.H : g.H)} mm</text>`;
    const defs = `<defs><marker id="ar" markerWidth="6" markerHeight="6" refX="3" refY="5" orient="auto"><path d="M0,0 L6,0 L3,6 z" fill="#1565c0"/></marker><marker id="ar2" markerWidth="5" markerHeight="5" refX="2.5" refY="4" orient="auto"><path d="M0,0 L5,0 L2.5,5 z" fill="#c62828"/></marker></defs>`;
    const top = book ? 0 : -330;
    svg.setAttribute("viewBox", `${-pad} ${top - pad * 0.4} ${Wd + 2 * pad} ${Hd + pad * 1.4 - top}`);
    svg.innerHTML = defs + s;
    q("fDrawNote").textContent = (book && S.divider && S.stack.kg > 0 && S.stack.mode === "center" ? "가운데가 칸막이 바로 위라서, 얹은 무게는 상판 전체에 고르게 나눠 계산했어요 · " : "") + `처짐은 하중 직후 값을 ${ex}배 과장해서 그렸어요 · 부재를 누르면 자세한 값이 나와요 · 색은 10년 기준 대비 비율`;
  }
  q("fSvg").addEventListener("click", e => { const p = e.target.closest(".mem"); if (!p) return; selKey = p.dataset.k; render(); });

  // ── 선반 판재 상세로 넘기기 (원목 가로 부재) ──
  function toPlate(r) {
    const set = (id, v, ev) => { const el = document.getElementById(id); if (!el) return; el.value = v; el.dispatchEvent(new Event(ev, { bubbles: true })); };
    const book = S.type === "bookcase", ns = last.model.nodes, mem = r.mem;
    const xa = ns[mem.nodes[0]].x, xb = ns[mem.nodes[mem.nodes.length - 1]].x, span = xb - xa;
    // 이 판재에 실제로 걸리는 하중을 모음: 고른 하중(kg)과 한 점 하중들 [{x(0~1), kg}]
    let uni = 0; const pts = []; const notes = [];
    if (book) {
      const ld = S.loads[mem.level] || { kg: 0, type: "uniform" }, half = S.divider ? 0.5 : 1;
      if (ld.kg > 0) {
        if (ld.type === "point") pts.push({ x: ld.x ?? 0.5, kg: ld.kg * half, what: "올린 물건" });
        else uni += ld.kg * half;
        notes.push(`이 판에 올린 ${f1(ld.kg * half, 1)} kg (${ld.type === "point" ? "가운데 한 점" : "고르게"})`);
      }
      const st = S.stack;
      if (mem.level === S.n - 1 && st.kg > 0) {
        if (st.mode === "ends") notes.push(`위에 얹은 ${f1(st.kg)} kg은 양쪽 옆판으로 바로 내려가서 이 판에는 안 걸려요`);
        else if (st.mode === "center" && !S.divider) { pts.unshift({ x: 0.5, kg: st.kg, what: "위에 얹은 것" }); notes.push(`위에 얹은 ${f1(st.kg)} kg (가운데 한 점)`); }
        else { uni += st.kg * half; notes.push(`위에 얹은 ${f1(st.kg * half, 1)} kg (고르게${S.divider && st.mode === "center" ? ", 칸막이 위라서 나눠 계산" : ""})`); }
      }
    } else {
      const k = S.loadKg * span / S.L;
      if (k > 0) { uni += k; notes.push(`상판 위 ${f1(S.loadKg)} kg 중 이 부분 몫 ${f1(k, 1)} kg (고르게)`); }
      const xp = S.point.x * S.L;
      if (S.point.kg > 0 && xp >= xa - 1e-6 && xp <= xb + 1e-6) {
        pts.unshift({ x: Math.min(1, Math.max(0, (xp - xa) / (span || 1))), kg: S.point.kg, what: "무거운 물건" });
        notes.push(`한 곳에 ${f1(S.point.kg)} kg`);
      }
    }
    const sup = mem.cant ? "외팔보" : (book && S.joint === "fixed" ? "양단 고정보" : "단순보");
    set("support", sup, "change");          // 이때 경간·하중 위치가 기본값으로 바뀌므로 먼저 설정
    set("species", S.species, "change");
    set("env", String(S.sc), "change");
    set("theta", S.theta, "input");
    set("h", Math.min(60, Math.max(10, book ? S.t : S.tTop)), "input");
    set("b", book ? S.D : S.TD, "input");
    set("L", Math.round(span), "input");
    // 외팔보(식탁 돌출부)는 다리 쪽이 고정단이 되도록 위치를 뒤집음 (판재 상세의 외팔보는 왼쪽이 고정)
    const flip = mem.cant === "L";
    pts.forEach(p => { if (flip) p.x = 1 - p.x; });
    extraObjects.length = 0;
    if (!pts.length) {
      set("load", "uniform", "change");
      set("kg", Math.round(Math.min(300, uni)), "input");
    } else {
      // 한 점 하중이 있으면 '한 곳에' 모드로: 첫 물건 = 첫 점 하중, 고른 하중은 10조각으로 나눠 물건 2~ 로 넣음
      set("load", "point", "change");
      const p0 = pts[0];
      set("px", Math.round(p0.x * 100), "input"); set("py", 50, "input");
      set("kg", Math.round(Math.min(300, p0.kg)), "input");
      for (const p of pts.slice(1)) extraObjects.push({ x: p.x, y: 0.5, kg: p.kg });
      const nU = uni > 0 ? Math.min(10, 11 - extraObjects.length) : 0;
      for (let k = 0; k < nU; k++) extraObjects.push({ x: (k + 0.5) / nU, y: 0.5, kg: uni / nU });
      if (uni > 0) notes.push("고른 하중은 판재 상세에서 같은 간격의 작은 물건 " + nU + "개로 나눠 넣었어요");
    }
    renderObjects(); schedule();
    let box = document.getElementById("fromFurn");
    if (!box) {
      box = document.createElement("p"); box.id = "fromFurn"; box.className = "fromfurn";
      const sp = document.getElementById("simulationPanel"); sp.insertBefore(box, sp.firstChild);
    }
    box.hidden = false;
    box.innerHTML = `<b>가구 검토에서 넘어온 판재: ${r.label}</b> · 길이 ${f1(span)} mm · ${sup}<br>하중: ${notes.length ? notes.join(" · ") : "없음 (자중만)"}` +
      `<br><small>판재 상세는 이 판재 한 장만 따로 떼어 계산해서, 옆판·칸막이와 이어진 효과는 빠져요. 그래서 가구 탭 숫자와 조금 다를 수 있어요.</small>`;
    showTab("plate");
  }

  // ── 탭 ──
  function showTab(which) {
    const plate = which === "plate";
    q("tabFurn").classList.toggle("on", !plate); q("tabPlate").classList.toggle("on", plate);
    q("tabFurn").setAttribute("aria-selected", !plate); q("tabPlate").setAttribute("aria-selected", plate);
    q("furnView").hidden = plate;
    q("plateView").classList.toggle("offscreen", !plate);
    if (plate) window.dispatchEvent(new Event("resize"));
    window.scrollTo(0, 0);
  }
  q("tabFurn").addEventListener("click", () => showTab("furn"));
  q("tabPlate").addEventListener("click", () => showTab("plate"));

  // ── 이벤트 ──
  q("fvPresets").addEventListener("click", e => {
    const b = e.target.closest("button[data-p]"); if (!b) return;
    preset = b.dataset.p; S = clone(PRESETS[preset]); selKey = null;
    q("fvPresets").querySelectorAll("button").forEach(x => x.classList.toggle("on", x === b));
    writeInputs(); render();
  });
  let pend = false;
  const sched = () => { if (pend) return; pend = true; requestAnimationFrame(() => { pend = false; render(); }); };
  q("furnView").querySelector(".fv-side").addEventListener("input", e => { if (e.target.id === "fN") { readInputs(); buildLoadRows(); } sched(); });
  q("furnView").querySelector(".fv-side").addEventListener("change", e => { if (e.target.id === "fN") { readInputs(); buildLoadRows(); } sched(); });
  q("fFill").addEventListener("click", () => {
    readInputs();
    const clear = S.W - 2 * S.t - (S.divider ? S.t : 0);
    S.loads.forEach((l, i) => { l.type = "uniform"; l.kg = i === S.n - 1 ? 0 : Math.round(KG_PER_M * clear / 1000); });
    buildLoadRows(); render();
  });
  q("fEmpty").addEventListener("click", () => { readInputs(); S.loads.forEach(l => l.kg = 0); buildLoadRows(); render(); });

  writeInputs(); render();
})();
