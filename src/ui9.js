
"use strict";
const $ = id => document.getElementById(id);
const FONT = { family: "'Malgun Gothic','Apple SD Gothic Neo','Noto Sans KR',sans-serif", size: 13, color: "#262730" };
const CONFIG = { displaylogo: false, responsive: true, modeBarButtonsToRemove: ["toImage"],
                 displayModeBar: window.matchMedia("(max-width: 760px)").matches ? false : "hover" };
const DEFAULTS = { species: "pine_kr", support: "단순보", load: "point", px: 50, py: 50, mc: 12, env: "1", time: 0, theta: 5, kg: 20, h: 20, b: 250, L: 800, exag: 2, books: "" };
const DAY = 86400;
const TIME_STEPS = [["지금", 0], ["1일", DAY], ["1주", 7 * DAY], ["1개월", 30 * DAY], ["6개월", 182 * DAY],
                    ["1년", YEAR], ["3년", 3 * YEAR], ["10년", 10 * YEAR], ["20년", 20 * YEAR], ["50년", 50 * YEAR]];
function humanTime(s) {
  if (s <= 0) return "지금 바로";
  if (!isFinite(s) || s > 100 * YEAR) return "100년 넘게 버팀";
  if (s < 3600) return "1시간 안";
  if (s < DAY) return `약 ${Math.round(s / 3600)}시간`;
  if (s < 60 * DAY) return `약 ${Math.round(s / DAY)}일`;
  if (s < 2 * YEAR) return `약 ${Math.round(s / (30.4 * DAY))}개월`;
  return `약 ${Math.round(s / YEAR)}년`;
}
const SUPPORT_TEXT = {
  [CUSTOM]: { name: "자유 지지 (1차원 보 FEM)", short: "자유 지지", load: "지정 위치", L: 800 },
  "단순보": { name: "책장 선반(단순보)", short: "책장 선반", load: "선반 가운데", L: 800 },
  "양단 고정보": { name: "양쪽 끝 고정(양단 고정보)", short: "양쪽 끝 고정", load: "선반 가운데", L: 800 },
  "외팔보": { name: "벽걸이 선반(외팔보)", short: "벽걸이 선반", load: "선반 끝", L: 300 },
};
// 수종 목록 채우기 (국산 / 수입재)
for (const g of ["국산", "수입재"]) {
  const og = document.createElement("optgroup"); og.label = g;
  for (const s of SPECIES.filter(x => x.group === g)) {
    const o = document.createElement("option"); o.value = s.id; o.textContent = s.name; og.appendChild(o);
  }
  $("species").appendChild(og);
}
const fmt = (x, d = 0) => x.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });

function readNum(id, lo, hi, fallback) {
  const v = parseFloat($(id).value);
  return Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : fallback;
}

let customSupports=[{x:0,type:'simple'},{x:1,type:'simple'}];
function supportMm(x,L){return Number((x*L).toFixed(6));}
function drawSupports(L){$('supportplan').innerHTML=`<rect x="15" y="23" width="190" height="9" fill="#d0aa80" stroke="#9a7651"/>`+customSupports.map((s,i)=>{const x=15+190*s.x;return (s.type==='fixed'?`<rect x="${x-4}" y="13" width="8" height="36" fill="#5d4037"/>`:`<path d="M${x} 32 l-6 10 h12 Z" fill="#8d6e63"/>`)+`<text x="${x}" y="${53+(i%2)*12}" text-anchor="middle" font-size="9" fill="#444">${i+1}</text>`;}).join('')+`<text x="15" y="81" font-size="10">0</text><text x="205" y="81" text-anchor="end" font-size="10">${L} mm</text>`;
 customSupports.forEach((s,i)=>{const e=$('supportpos'+i), mm=$('supportmm'+i), slider=$('supportslider'+i);if(e)e.textContent=`${fmt(supportMm(s.x,L),2)} mm (${fmt(s.x*100,2)}%)`;if(mm){mm.max=L;if(document.activeElement!==mm)mm.value=supportMm(s.x,L);}if(slider)slider.value=s.x*100;});$('supporterror').textContent=supportError(customSupports);}
function renderSupportRows(){const L=readNum('L',100,3000,800);$('supportrows').innerHTML=customSupports.map((s,i)=>`<div style="margin:8px 0;padding:6px 0;border-bottom:1px solid #eee"><label>받침 ${i+1} <b id="supportpos${i}"></b></label><input id="supportslider${i}" aria-label="받침 ${i+1} 위치 슬라이더" type="range" min="0" max="100" step="any" value="${s.x*100}" data-i="${i}" data-kind="x"><div style="display:flex;align-items:center;gap:5px;margin:4px 0 7px"><label for="supportmm${i}" style="flex:0 0 auto;margin:0;font-size:12px">위치</label><input id="supportmm${i}" aria-label="받침 ${i+1} 위치 mm 직접 입력" type="number" inputmode="decimal" min="0" max="${L}" step="any" value="${supportMm(s.x,L)}" data-i="${i}" data-kind="mm" style="flex:1;min-width:0;width:0;padding:6px;font-size:13px"><span style="font-size:12px;color:#6b6f7b">mm</span></div><div style="display:flex;gap:4px"><select style="min-width:0;flex:1;width:auto;font-size:12px;padding:7px 3px" aria-label="받침 ${i+1} 방식" data-i="${i}" data-kind="type"><option value="simple" ${s.type==='simple'?'selected':''}>단순 지지</option><option value="fixed" ${s.type==='fixed'?'selected':''}>완전 고정</option></select><button style="flex:0 0 46px;width:46px;font-size:12px;padding:5px" type="button" data-remove="${i}" ${customSupports.length===1?'disabled':''} aria-label="받침 ${i+1} 삭제">삭제</button></div></div>`).join('');$('addsupport').disabled=customSupports.length>=5;drawSupports(L);}
$('supportrows').addEventListener('input',e=>{const i=+e.target.dataset.i,k=e.target.dataset.kind;if(k==='x'||k==='type'){customSupports[i][k]=k==='x'?Math.round(+e.target.value)/100:e.target.value;schedule();}});
function commitSupportMm(el){if(el.dataset.kind!=='mm')return;const i=+el.dataset.i,s=customSupports[i];if(!s)return;const L=readNum('L',100,3000,800),v=el.valueAsNumber;if(Number.isFinite(v))s.x=Math.max(0,Math.min(L,v))/L;el.value=supportMm(s.x,L);drawSupports(L);schedule();}
$('supportrows').addEventListener('change',e=>commitSupportMm(e.target));
$('supportrows').addEventListener('focusout',e=>{if(e.target.dataset.kind==='mm' && !Number.isFinite(e.target.valueAsNumber))e.target.value=supportMm(customSupports[+e.target.dataset.i].x,readNum('L',100,3000,800));});
$('supportrows').addEventListener('keydown',e=>{if(e.target.dataset.kind==='mm'&&e.key==='Enter'){e.preventDefault();commitSupportMm(e.target);e.target.blur();}});
$('supportrows').addEventListener('click',e=>{if(e.target.dataset.remove!=null&&customSupports.length>1){customSupports.splice(+e.target.dataset.remove,1);renderSupportRows();schedule();}});
$('addsupport').addEventListener('click',()=>{if(customSupports.length>=5)return;const occupied=customSupports.map(s=>s.x);let best=0,dist=-1;for(let i=0;i<=100;i++){const v=i/100,d=Math.min(...occupied.map(x=>Math.abs(x-v)));if(d>dist){dist=d;best=v;}}customSupports.push({x:best,type:'simple'});renderSupportRows();schedule();});

const MAX_KG=300, MAX_OBJECTS=12;
let extraObjects=[];
function pointObjects(){return [{x:+$('px').value/100,y:+$('py').value/100,kg:+$('kg').value},...extraObjects.map(o=>({...o}))];}
function totalKg(){return $('load').value==='uniform'?+$('kg').value:pointObjects().reduce((a,p)=>a+p.kg,0);}
function renderObjects(){
 $('extraObjects').innerHTML=extraObjects.map((o,i)=>`<div class="ctl" style="border-top:1px solid #ddd;padding-top:8px"><div style="display:flex;align-items:center;gap:6px"><b style="flex:1;font-size:13px">물건 ${i+2}</b><button type="button" data-removeobject="${i}" style="width:auto;padding:3px 7px;font-size:12px">삭제</button></div>${[['x','하중 X (길이 방향)',0,100],['y','하중 Y (폭 방향)',0,100],['kg','무게 (kg)',0,300]].map(([k,label,min,max])=>`<label for="obj${i}${k}" style="margin-top:7px">${label} <b id="objval${i}${k}"></b></label><input id="obj${i}${k}" type="range" min="${min}" max="${max}" step="1" value="${k==='kg'?o[k]:o[k]*100}" data-obj="${i}" data-key="${k}">`).join('')}</div>`).join('');
 $('addobject').disabled=extraObjects.length>=MAX_OBJECTS-1;
}
function syncObjects(L,b){
 const point=$('load').value==='point';$('pointControls').hidden=!point;$('extraObjects').hidden=!point;
 const extra=extraObjects.reduce((a,o)=>a+o.kg,0);$('kg').max=point?Math.max(0,MAX_KG-extra):MAX_KG;
 if(point&&+$('kg').value>MAX_KG-extra)$('kg').value=Math.max(0,MAX_KG-extra);
 const kg=totalKg();$('totalObjects').textContent=point?`전체 ${pointObjects().length}개 · 총 ${fmt(kg,1)} / ${MAX_KG} kg`:`전체 분포하중 ${fmt(kg,1)} / ${MAX_KG} kg`;
 extraObjects.forEach((o,i)=>{for(const k of ['x','y','kg']){const e=$('obj'+i+k),v=$('objval'+i+k);if(!e)continue;if(k==='kg')e.max=Math.max(0,MAX_KG-kg+o.kg);e.value=k==='kg'?o[k]:o[k]*100;v.textContent=k==='kg'?`${fmt(o.kg,1)} kg`:`${fmt(o[k]*(k==='x'?L:b))} mm`;}});
 $('extraMarkers').innerHTML=point?extraObjects.map((o,i)=>`<circle cx="${15+190*o.x}" cy="${12+68*o.y}" r="7" fill="#1565c0" opacity="${o.kg>0?1:.35}" stroke="white"/><text x="${15+190*o.x}" y="${15+68*o.y}" fill="white" text-anchor="middle" font-size="8">${i+2}</text>`).join(''):'';
}
$('addobject').addEventListener('click',()=>{if(extraObjects.length>=MAX_OBJECTS-1)return;extraObjects.push({x:Math.min(.9,.2+extraObjects.length*.1),y:.5,kg:Math.min(10,Math.max(0,MAX_KG-totalKg()))});renderObjects();schedule();});
$('extraObjects').addEventListener('input',e=>{const i=+e.target.dataset.obj,k=e.target.dataset.key,o=extraObjects[i];if(!o)return;o[k]=k==='kg'?Math.max(0,Math.min(MAX_KG-totalKg()+o.kg,+e.target.value)):+e.target.value/100;schedule();});
$('extraObjects').addEventListener('click',e=>{if(e.target.dataset.removeobject!=null){extraObjects.splice(+e.target.dataset.removeobject,1);renderObjects();schedule();}});
function currentEnv() {
  return {...ENVS[+$('env').value],mc:+$('mc').value,kdef:kdefFor(+$('mc').value),px:+$('px').value/100,py:+$('py').value/100,supports:customSupports.map(s=>({...s})),objects:$('load').value==='point'?pointObjects():[]};
}
function update() {
  if (comparing) return;
  const theta = +$("theta").value, h = +$("h").value, exag = +$("exag").value;
  const b = readNum("b", 10, 600, DEFAULTS.b), L = readNum("L", 100, 3000, DEFAULTS.L);
  syncObjects(L,b);const kg=totalKg();
  const sp = SPECIES.find(x => x.id === $("species").value) || SPECIES[0];
  const props = propsOf(sp.id), support = $("support").value, st = SUPPORT_TEXT[support];
  const envSel = currentEnv(), step = TIME_STEPS[+$("time").value];
  const load = $("load").value, uni = load === "uniform";
  const env = { t: step[1], ...envSel, load };
  const custom=support===CUSTOM, multi=multiMode(env), linearModel=custom||multi;
  $('customControls').hidden=!custom; $('lengthlabel').textContent=custom?'판재 전체 길이 L (mm)':'경간 L (mm)';
  drawSupports(L);let problem=custom?supportError(customSupports):'';
  if(linearModel&&!problem){try{beamFor(support,env);for(const k of Object.keys(SUPPORT_TEXT).filter(k=>k!==CUSTOM||custom))beamFor(k,env);}catch(e){problem=e.message;}}
  $('supporterror').textContent=problem;
  for(const id of ['cap','gov','timecap','loadwarn','reactionnote']) $(id).hidden=!!problem;
  for(const e of document.querySelectorAll('.metrics,.charts,.compare'))e.hidden=!!problem;
  if(problem){$('verdict').className='verdict warn';$('verdict').textContent='△ '+problem+' 계산을 중지했어요.';$('cardbtn').disabled=true;return;}
  const loadAt = uni ? "선반 전체에 고르게" : multi ? `${env.objects.length}개 물건` : `X ${fmt(env.px*L)} · Y ${fmt(env.py*b)} mm`;
  $("pointControls").hidden = uni;
  $("px_label").textContent = support === "외팔보" ? "하중 X (벽에서부터)" : "하중 X (길이 방향)";
  $("px_v").textContent = `${fmt(env.px*L)} mm`;
  $("py_v").textContent = `${fmt(env.py*b)} mm`;
  $("mc_v").textContent = `${env.mc}%`;
  $("loadmarker").setAttribute("cx",15+190*env.px);
  $("loadmarker").setAttribute("cy",12+68*env.py);$("firstMarkerText").setAttribute("x",15+190*env.px);$("firstMarkerText").setAttribute("y",15+68*env.py);
  $("time_v").textContent = step[0];
  $("srcnote").textContent = `${sp.sci} · E ${fmt(sp.E0)} MPa · 휨강도 ${fmt(sp.f0, 1)} MPa · 출처: ${sp.src} · 전단강도 ${fmt(sp.fv0, 1)} MPa (${sp.fvSrc || FV_SRC[sp.group]})`;
  $("kg_label").textContent = uni ? "전체 하중 (kg)" : "물건 1 무게 (kg)";
  $("cap").textContent = `${sp.name} · ${st.name} · ${uni ? "선반 전체에 고른 하중(책 여러 권)" : loadAt + "에 집중하중"} · 물성값 출처: ${sp.src} · 시간 효과: Eurocode 5 k_def·Madison 곡선 · 균열은 개념적 시각화`;
  $("theta_v").textContent = theta; $("kg_v").textContent = $("kg").value; $("h_v").textContent = h; $("exag_v").textContent = exag;
  const P = kg * 9.81;

  const el = $("fig3d");
  const aspect = el.clientWidth / Math.max(el.clientHeight - 44, 1);
  const eyeScale = Math.round(Math.max(1, 1.45 / aspect) * 10) / 10;   // 좁은 화면이면 조금 멀리서 보기
  const shelf = makeShelf(theta, P, b, h, L, exag, support, props, eyeScale, env);
  const r = shelf.r;
  const warn = $("loadwarn");
  warn.hidden = !(r.offcenter || r.noBend || r.uplift);
  warn.textContent = r.noBend ? "지지점 바로 위에서는 이 보 모델의 길이 방향 휨이 0입니다. 접촉·전단·지지부 파괴를 계산하지 않으므로 허용하중과 필요 두께를 산정할 수 없습니다." : `폭 방향 편심 하중 · 비틀림 전단 약 ${fmt(r.tauTor,2)} MPa / 전단강도 ${fmt(r.fv,1)} MPa (이용률 ${fmt(100*r.tauTor/r.fv,1)}%, 기준 ${Math.round(EL_RATIO*100)}%) · 휨 이용률 ${fmt(100*r.sigma/r.f,1)}% · 얇은 판 비틀림 근사(안전 쪽), 국부응력 미해석`;
  if(r.uplift)warn.textContent='단순 받침에 음의 반력이 발생합니다. 실제 받침이 들릴 수 있어 현재 결과는 지점이 유지된다는 가정의 참고값입니다.'+(r.offcenter?' 폭 방향 편심은 비틀림 근사로만 검토.':'');
  $('reactionnote').hidden=!linearModel;
  if(linearModel)$('reactionnote').textContent='지점 반력 (위쪽 +): '+r.fem.reactions.map(s=>`${fmt(s.x*L)}mm: ${fmt(s.r*P,1)} N`).join(' · ')+' / 처짐 비교 기준: 받침 사이 경간별 경간/240, 튀어나온 부분 2×길이/240'+(r.spanGov?` (판정 구간 ${fmt(r.spanGov.a*L)}–${fmt(r.spanGov.c*L)} mm, 허용 ${fmt(r.deltaAllow,2)} mm)`:'')+' (설계 규정 아님).';
  $("cardbtn").disabled = linearModel || r.eccentric || r.noBend;
  $("cardbtn").title = linearModel ? "자유 지지 또는 다중 하중은 안내 카드 출력을 제한합니다." : r.eccentric || r.noBend ? "편심 또는 지지점 직접 하중은 내하중 카드 산정 범위 밖입니다." : "판매 페이지 등에 붙일 수 있는 내하중 안내 그림을 만들어요";
  $("m_E").textContent = `${fmt(r.E)} MPa`;
  $("m_d").textContent = `${fmt(r.dMid, custom && r.dMid<1 ? 3 : 1)} / ${fmt(r.deltaAllow, 2)} mm`;
  $("m_s").textContent = `${fmt(r.sigma, 2)} / ${fmt(r.f, 2)} MPa`;
  $("m_P").innerHTML = `약 ${fmt(r.Pallow / 9.81, 1)} kg <span class="sub">(${fmt(r.Pallow)} N)</span>`;
  $("gov").textContent = `지배 조건: ${r.governing} · 최대 허용하중 약 ${fmt(r.Pallow / 9.81, 1)} kg · ` +
                         `파괴 하중(응력 = 휨강도) ${fmt(r.Pu)} N (약 ${fmt(r.Pu / 9.81)} kg)`;
  if(r.noBend) { $("m_P").textContent="산정 불가"; $("gov").textContent="길이 방향 휨 없음 · 다른 파괴 모드 미검토"; }
  else if(r.eccentric) { $("m_P").innerHTML += ' <span class="sub">(휨만)</span>'; $("gov").textContent += " · 편심 미검토"; }
  if(linearModel&&!r.noBend){$('m_P').insertAdjacentHTML('beforeend',' <span class="sub">(휨 모델)</span>');$('gov').textContent=$('gov').textContent.replace('최대 허용하중','휨 비교 기준 하중').replace('파괴 하중','휨강도 도달 하중');}
  const t50 = envSel.kdef > 0.5 ? T50 * Math.pow(0.5 / envSel.kdef, 4) : Infinity;   // 처짐 +50% 시점
  $("timecap").textContent = `${envSel.name}(함수율 약 ${envSel.mc}%) · 하중을 둔 시간 ${step[0]}: ` +
    `처짐 ×${r.creep.toFixed(2)}, 휨강도 ${Math.round(r.dol * 100)}% · 이 환경에서 처짐이 50% 늘어나는 때 ${humanTime(t50)} · ` +
    (r.noBend ? "지지부 안전성 산정 불가" : r.eccentric ? "편심 하중 수명 미검토" : `이 하중을 계속 두면 균열까지 ${humanTime(r.tFail)}`);
  if(linearModel)$('timecap').textContent=`${envSel.name} · 함수율 ${envSel.mc}% · ${step[0]}: 탄성 처짐 보정 ×${r.creep.toFixed(2)}, 휨강도 ${Math.round(r.dol*100)}% · 실제 파괴 시점 미예측`;
  $("crack").hidden = !shelf.cracked;
  $("crack").textContent = linearModel ? "모델 휨강도 도달 · 선형 탄성 해석 범위 밖 (실제 균열 예측 아님)" : support === "외팔보"
    ? "휨강도에 도달: 벽 쪽 윗면에서 결을 따라 균열 (개념적 시각화)"
    : topCrack(support, load, r.px) ? "휨강도에 도달: 받침 쪽 윗면에서 결을 따라 균열 (개념적 시각화)"
    : "휨강도에 도달: 최대 휨모멘트 위치의 아랫면에서 결을 따라 균열 (개념적 시각화) · 균열이 보이도록 아래에서 본 모습";
  $("capnote").hidden = !shelf.capped;
  $('femside').hidden=!linearModel;
  if(linearModel){const xs=linspace(0,L,151),sx=x=>20+400*x/L,sy=x=>55+sagAt(r,exag,x)*400/L;const path=xs.map((x,i)=>`${i?'L':'M'}${sx(x)} ${sy(x)}`).join(' ');$('femsideplot').setAttribute('viewBox',`0 ${Math.min(0,...xs.map(sy))-8} 440 ${Math.max(130,...xs.map(sy).map(v=>v+12))-Math.min(0,...xs.map(sy))+8}`);$('femsideplot').innerHTML=`<path d="M20 55H420" stroke="#aaa" stroke-dasharray="4 3"/><path d="${path}" stroke="#a77a4e" stroke-width="5" fill="none"/>`+r.fem.supports.map(s=>s.type==='fixed'?`<rect x="${sx(s.x*L)-4}" y="41" width="8" height="28" fill="#5d4037"/>`:`<path d="M${sx(s.x*L)} 58 l-8 12 h16 Z" fill="#888"/>`).join('')+`<text x="20" y="96" fill="#6b6f7b" font-size="11">최대 변위 ${fmt(r.dMid,3)} mm (절댓값) · 그림 ×${exag}${shelf.capped?' (상한 적용)':''}</text>`;}
  shelf.layout.font = FONT;
  Plotly.react("fig3d", shelf.data, shelf.layout, CONFIG);

  const map = makeSizeMap(Math.max(P, 1), theta, h, b, L, support, props, env);
  map.layout.font = FONT;
  if(r.noBend) {
    Plotly.react("figmap", [], {...map.layout,annotations:[{xref:"paper",yref:"paper",x:0.5,y:0.5,text:"지지점 직접 하중: 휨 지도 적용 불가",showarrow:false}],xaxis:{visible:false},yaxis:{visible:false}}, CONFIG);
  } else Plotly.react("figmap", map.data, map.layout, CONFIG);
  // 지금 두께로 쓸 수 있는 기간 (하중을 계속 둘 때 처짐·강도 기준을 지키는 기간)
  const envBase = { ...envSel, load };
  const u = usableLife(theta, P, b, h, L, support, props, envBase);
  const r10 = analyze(theta, P, b, h, L, support, props, { t: 10 * YEAR, ...envSel, load });
  const lifeText = linearModel ? (r.uplift||r.eccentric||r.noBend ? "적합성 미판정" : u.life>=50*YEAR ? "50년 가정 휨 기준 충족" : u.life>=10*YEAR ? "10년 가정 휨 기준 충족" : u.life>=YEAR ? "1년 가정 휨 기준 충족" : "1년 가정 휨 기준 미달") : u.life < DAY ? overText(u, r) : lifeBucket(u.life);
  const lifeDetail = r.sigma >= r.finst ? "" : ` · 10년 뒤 처짐 약 ${fmt(r10.dMid, custom && r10.dMid<1 ? 3 : 1)} mm / 허용 ${fmt(r10.deltaAllow, 2)} mm`;
  renderVerdict(theta, kg, P, b, h, L, support, props, envSel, load, u, r);
  const period = step[1] > 0 ? `${step[0]} 동안 ` : "당장 ";
  const req = [["지금", 0], ["1년", YEAR], ["10년", 10 * YEAR], ["50년", 50 * YEAR]]
    .map(([lb, ts]) => `${lb} ${fmt(requiredH(theta, Math.max(P, 1), b, L, support, props, { t: ts, ...envSel, load }))}`)
    .join(" · ");
  if(r.noBend) $("mapcap").textContent="지지점 직접 하중: 휨 기준 필요 두께 산정 불가. 치수 지도는 적용되지 않습니다."; else if (kg === 0) $("mapcap").textContent = "하중이 0 kg이라 두께 제한이 없어요."; else
  $("mapcap").innerHTML = `이 각도에서 ${kg} kg을 ${period}버티려면 두께 약 <b>${fmt(map.s.hNeed)} mm</b> ` +
    `(결 0°였다면 약 ${fmt(map.s.hNeed0)} mm)<br>지금 두께 ${h} mm: <b>${lifeText}</b>${lifeDetail}` +
    `<br><span class="reqline">오래 쓰려면 필요한 두께 (${envSel.name}): ${req} mm</span>`;
  if(r.eccentric && !r.noBend) $("mapcap").insertAdjacentHTML("beforeend", "<br><b>폭 방향 편심 미반영: 길이 방향 휨 기준 참고값</b>");
  if(linearModel){$('mapcap').insertAdjacentHTML('beforeend','<br><b>FEM: 선형 탄성 휨의 비교값. 다중 하중의 허용하중은 현재 각 물건의 무게 비율·위치를 고정한 전체 하중 기준. 자중·전단·접합부·비틀림 미해석. 안내 카드 출력 제한.</b>');if(r.uplift)$('mapcap').insertAdjacentHTML('beforeend','<br><b>받침 들림 가능: 실제 지지 조건 재검토 필요.</b>');}
  renderCompare(theta, kg, P, b, h, L, sp, support, envSel, env);
}

// 같은 조건에서 수종별·받치는 방식별 비교 표
// 지금 바로 기준을 넘을 때: 처짐만 넘으면 '처짐 기준 초과'(부러지진 않음), 강도 쪽이면 더 강하게
function overText(u, r) {
  if (r.sigma >= r.finst) return "휨강도를 넘어 균열";
  if (u.by === "강도") return "탄성 한계를 넘음 · 오래 두면 갈라질 수 있음";
  return "이미 처짐 기준(L/240) 초과 · 부러지진 않지만 눈에 띄게 처짐";
}
// 사용 가능 기간은 가정(크리프 곡선)에 민감해서 구간으로 묶어 보여줌
function lifeBucket(life) {
  if (life >= 50 * YEAR) return "50년 넘게 사용 가능";
  if (life >= 10 * YEAR) return "10~50년 사용 가능";
  if (life >= YEAR) return "1~10년 사용 권고";
  return "1년 안에 처짐 기준 초과 (잠깐 쓰는 용도만)";
}
function lifeCell(u, r) {
  if (u.life >= 50 * YEAR) return '<td class="good">50년 넘게</td>';
  if (u.life >= 10 * YEAR) return '<td class="good">10~50년</td>';
  if (u.life >= YEAR) return '<td>1~10년</td>';
  if (u.life >= DAY) return '<td class="warn">1년 미만</td>';
  return r.sigma >= r.finst ? '<td class="bad">균열</td>'
    : u.by === "강도" ? '<td class="bad">강도 기준 초과</td>' : '<td class="warn">처짐 기준 초과</td>';
}

// ── 한 줄 판정: 10년 쓰는 것을 기준으로, 시중 규격 두께로 추천 ──
const STD_H = [12, 15, 18, 24, 30, 36, 45];
const TARGET = 10 * YEAR;
function maxSpan(theta, P, b, h, L, support, props, envBase) {   // 10년 버티는 가장 긴 경간(mm)
  if (usableLife(theta, P, b, h, 100, support, props, envBase).life < TARGET) return 0;
  let lo = 100, hi = Math.max(L, 100);
  if (usableLife(theta, P, b, h, hi, support, props, envBase).life >= TARGET) return hi;
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    if (usableLife(theta, P, b, h, mid, support, props, envBase).life >= TARGET) lo = mid; else hi = mid;
  }
  return lo;
}
function renderVerdict(theta, kg, P, b, h, L, support, props, envSel, load, u, r) {
  const v = $("verdict");
  if(r.uplift){v.className='verdict warn';v.textContent='△ 받침 들림 가능 · 실제 지지 조건 재검토 필요. 아래는 모든 받침이 유지된다는 가정의 휨 비교값입니다.';return;}
  if (r.noBend && kg>0) { v.className="verdict warn"; v.textContent="△ 지지점 직접 하중 · 이 모델로 적합 여부를 판단할 수 없어요."; return; }
  if (r.eccentric && kg>0) { v.className="verdict warn"; v.textContent="△ 폭 방향 편심 하중 · 길이 방향 휨은 계산했지만 비틀림·국부응력을 검토하지 않아 적합 여부는 확정할 수 없어요."; return; }
  if (kg === 0) { v.className = "verdict none"; v.innerHTML = "하중을 넣으면 이 판재를 써도 되는지 판정해 드려요."; return; }
  const envBase = { ...envSel, load };
  const e10 = { t: TARGET, ...envSel, load };
  const need = requiredH(theta, P, b, L, support, props, e10);
  const std = STD_H.find(x => x >= need - 0.05);
  const needStraight = requiredH(Math.min(theta, 5), P, b, L, support, props, e10);
  const spanCm = Math.floor(maxSpan(theta, P, b, h, L, support, props, envBase) / 10);
  const spanTip = support===CUSTOM ? "받침 배치 변경 후 다시 비교하세요." : spanCm >= 10 ? `받침 간격을 ${spanCm} cm 이하로 줄이는 방법도 있어요.` : "받침을 더 촘촘히 두거나 가운데 받침을 추가하세요.";
  let cls, head, sub;
  if (r.sigma >= r.finst) {
    cls = "bad"; head = "✕ 지금 하중에서 부러져요";
    sub = `${std ? `10년 쓰려면 ${std} mm 판재가 필요해요.` : "45 mm 판재로도 부족해요."} ${spanTip}`;
  } else if (u.life >= TARGET) {
    cls = "ok"; head = `✓ 이 판재로 충분해요 (${u.life >= 50 * YEAR ? "50년 넘게" : "10년 넘게"} 써도 기준 안쪽)`;
    const thinner = STD_H.filter(x => x < h && x >= need - 0.05)[0];
    sub = thinner ? `10년 기준으로는 ${thinner} mm 판재까지 줄일 수 있어요 (필요 두께 약 ${fmt(need)} mm).` : `10년 기준 필요 두께 약 ${fmt(need)} mm`;
  } else if (theta > 10 && h >= needStraight - 0.05) {
    cls = "warn"; head = "△ 결이 기울어서 부족해요";
    sub = `결이 곧은(5° 이내) 판재로 바꾸면 지금 ${h} mm로 10년 넘게 쓸 수 있어요. 이 판재를 그대로 쓰려면 ${std ? std + " mm 판재" : "45 mm보다 두꺼운 판재"}가 필요해요.`;
  } else if (std) {
    cls = "warn"; head = `△ 두께가 부족해요 → ${std} mm 판재를 쓰세요`;
    sub = `10년 기준 필요 두께 약 ${fmt(need)} mm · ${spanTip}`;
  } else {
    cls = "bad"; head = "✕ 시중 판재(45 mm까지)로는 부족해요";
    sub = `10년 기준 필요 두께 약 ${fmt(need)} mm · ${spanTip}`;
  }
  if(r.fem){head=u.life>=TARGET?"✓ 모델의 10년 휨 비교 기준 충족":"△ 모델의 10년 휨 비교 기준 미달";sub=`10년 가정 필요 두께 약 ${fmt(need,1)} mm · ${std?"규격 후보 "+std+" mm · ":""}실제 접합·전단·지지부 안전성 미검토`;cls=u.life>=TARGET?"ok":"warn";}
  v.className = "verdict " + cls;
  v.innerHTML = `<b class="head">${head}</b><br><span class="sub2">${sub}</span>`;
}

// ── 내하중 안내 카드 (판매 페이지용 그림) ──
function maxLoadFor(theta, b, h, L, support, props, envBase, target) {   // target 기간 버티는 최대 하중(N)
  let lo = 0, hi = analyze(theta, 1, b, h, L, support, props, { t: 0, ...envBase }).Pu;
  for (let i = 0; i < 50; i++) {
    const mid = (lo + hi) / 2;
    if (usableLife(theta, mid, b, h, L, support, props, envBase).life >= target) lo = mid; else hi = mid;
  }
  return lo;
}
function makeCard() {
  const theta = +$("theta").value, h = +$("h").value;
  const b = readNum("b", 10, 600, DEFAULTS.b), L = readNum("L", 100, 3000, DEFAULTS.L);
  const sp = SPECIES.find(x => x.id === $("species").value) || SPECIES[0], props = propsOf(sp.id);
  const support = $("support").value, envSel = currentEnv(), load = $("load").value;
  const envBase = { ...envSel, load };
  if(support===CUSTOM||multiMode(envBase))return;
  if(load === "point" && (envSel.py !== 0.5 || pointFactors(envSel.px,support).cM === 0)) return;
  const P10 = maxLoadFor(theta, b, h, L, support, props, envBase, TARGET);
  const P50 = maxLoadFor(theta, b, h, L, support, props, envBase, 50 * YEAR);
  const Pnow = analyze(theta, 1, b, h, L, support, props, { t: 0, ...envSel, load }).Pallow;
  const W = 1000, H = 620, cv = document.createElement("canvas"); cv.width = W * 2; cv.height = H * 2;
  const g = cv.getContext("2d"); g.scale(2, 2);
  const F = s => `${s}px 'Malgun Gothic','Apple SD Gothic Neo','Noto Sans KR',sans-serif`;
  g.fillStyle = "#fffdf8"; g.fillRect(0, 0, W, H);
  g.fillStyle = "#8d6e63"; g.fillRect(0, 0, W, 10);
  g.fillStyle = "#262730"; g.font = "bold " + F(30); g.fillText("원목 선반 내하중 안내", 40, 62);
  g.fillStyle = "#6b6f7b"; g.font = F(15);
  g.fillText(`${sp.name} (${sp.sci}) · 두께 ${h} × 폭 ${fmt(b)} × 길이 ${fmt(L)} mm`, 40, 94);
  const loadTxt = load === "uniform" ? "선반 전체에 고르게 (책 등)" : `X ${fmt(envSel.px*L)} / Y ${fmt(envSel.py*b)} mm`;
  g.fillText(`${SUPPORT_TEXT[support].name} · ${loadTxt} · 결 기울기 ${theta}° · ${envSel.name} · 함수율 ${envSel.mc}%`, 40, 118);
  const box = (x, y, w, title, big, note, col) => {
    g.fillStyle = col; g.beginPath(); if (g.roundRect) g.roundRect(x, y, w, 170, 14); else g.rect(x, y, w, 170); g.fill();
    g.fillStyle = "#262730"; g.font = F(17); g.fillText(title, x + 22, y + 36);
    g.font = "bold " + F(54); g.fillText(big, x + 22, y + 104);
    g.fillStyle = "#4a4d57"; g.font = F(14); g.fillText(note, x + 22, y + 144);
  };
  box(40, 150, 450, "권장 최대 하중 (10년 이상 사용)", `약 ${fmt(Math.floor(P10 / 9.81))} kg`, "이 무게까지는 10년 뒤에도 처짐·강도 기준 안쪽", "#e8f5e9");
  box(510, 150, 450, "50년 이상 쓰려면", `약 ${fmt(Math.floor(P50 / 9.81))} kg`, `잠깐(하중 직후) 기준으로는 약 ${fmt(Math.floor(Pnow / 9.81))} kg까지`, "#eef3fb");
  g.fillStyle = "#262730"; g.font = "bold " + F(16); g.fillText("계산 기준", 40, 368);
  g.font = F(14); g.fillStyle = "#4a4d57";
  const lines = [
    `· 허용 처짐: 길이의 1/240 (${fmt(L / 240 * (support === "외팔보" ? 2 : 1), 1)} mm) · 응력은 휨강도의 60% 이하`,
    "· 시간이 지나며 늘어나는 처짐(Eurocode 5 k_def)과 강도 저하(Madison 곡선) 반영",
    `· 물성값: ${sp.src} (무결점 시편, 함수율 12% 기준, 환경에 따라 보정)`,
    "· 옹이·갈라짐이 큰 판재, 결이 표시보다 더 기운 판재는 이보다 약할 수 있어요",
    "· 판재의 길이 방향 휨 모델 참고값 · 접합부·지지대·완성품 안전하중은 미검증",
  ];
  lines.forEach((t, i) => g.fillText(t, 40, 398 + i * 26));
  g.fillStyle = "#8d6e63"; g.fillRect(0, H - 44, W, 44);
  g.fillStyle = "#fff"; g.font = F(14);
  g.fillText(`목재 휨·안전성 시뮬레이터로 계산 · ${new Date().toISOString().slice(0, 10)}`, 40, H - 17);
  const url = cv.toDataURL("image/png");
  $("cardimg").src = url; $("carddl").href = url;
  $("carddl").download = `내하중_${sp.name}_${h}mm_${fmt(L)}mm.png`;
  $("cardmodal").hidden = false;
}
$("cardbtn").addEventListener("click", makeCard);
$("cardclose").addEventListener("click", () => { $("cardmodal").hidden = true; });
$("cardmodal").addEventListener("click", e => { if (e.target === $("cardmodal")) $("cardmodal").hidden = true; });
function rowCells(theta, kg, P, b, h, L, support, props, envSel, env) {
  const r = analyze(theta, P, b, h, L, support, props, env);
  const allow = r.noBend ? "산정 불가" : `${fmt(r.Pallow / 9.81, 1)} kg${r.eccentric ? " (휨만)" : ""}`;
  if(r.noBend) return {r,allow,need:"-",life:"<td>미검토</td>"};
  if (kg === 0) return { r, allow, need: "-", life: "<td>-</td>" };
  const load = $("load").value;
  const e = t => ({ t, ...envSel, load });
  const need = `${fmt(requiredH(theta, P, b, L, support, props, e(0)))} / ${fmt(requiredH(theta, P, b, L, support, props, e(10 * YEAR)))} mm`;
  return { r, allow, need, life: r.uplift ? "<td>들림 가능</td>" : r.eccentric ? "<td>편심 미검토</td>" : lifeCell(usableLife(theta, P, b, h, L, support, props, { ...envSel, load }), r) };
}
function renderCompare(theta, kg, P, b, h, L, sp, support, envSel, env) {
  const st = SUPPORT_TEXT[support], tLabel = TIME_STEPS[+$("time").value][0];
  $("spnote").textContent = `지금 조건 그대로 (${st.name}, 결 ${theta}°, ${kg} kg${$("load").value === "uniform" ? "(고르게)" : ""}, 두께 ${h} mm, 경간 ${fmt(L)} mm, ${envSel.name}, 함수율 ${envSel.mc}%, 하중을 둔 시간 ${tLabel}) · 줄을 누르면 그 수종으로 바뀌어요`;
  $("sp_lifeh").innerHTML = `두께 ${h} mm<br>사용 가능 기간`;
  $("sptable").tBodies[0].innerHTML = SPECIES.map(s => {
    const c = rowCells(theta, kg, P, b, h, L, support, propsOf(s.id), envSel, env);
    return `<tr data-id="${s.id}"${s.id === sp.id ? ' class="sel"' : ""}><td>${s.name}</td><td>${c.allow}</td><td>${c.need}</td>${c.life}</tr>`;
  }).join("");
  $("sunote").textContent = `${sp.name}, 결 ${theta}°, ${kg} kg, 두께 ${h} mm로 경간 L = ${fmt(L)} mm를 똑같이 두고 비교 · 벽걸이 선반은 ${$("load").value === "uniform" ? "고른 하중" : (multiMode(env)?"같은 물건별 위치·무게":`같은 상대 위치 X ${fmt(env.px*100)}%, Y ${fmt(env.py*100)}%`)}, 허용 처짐 2L/240`;
  $("sutable").tBodies[0].innerHTML = Object.keys(SUPPORT_TEXT).filter(k=>k!==CUSTOM||support===CUSTOM).map(k => {
    const c = rowCells(theta, kg, P, b, h, L, k, propsOf(sp.id), envSel, env);
    return `<tr${k === support ? ' class="sel"' : ""}><td>${SUPPORT_TEXT[k].short}</td><td>${fmt(c.r.dMid, 1)} / ${fmt(c.r.deltaAllow, 2)} mm</td><td>${c.allow}</td><td>${c.need}</td>${c.life}</tr>`;
  }).join("");
}
$("sptable").addEventListener("click", e => {
  const tr = e.target.closest("tr[data-id]");
  if (tr && tr.dataset.id !== $("species").value) { $("species").value = tr.dataset.id; schedule(); }
});

const PHOTO_HINT = "사진의 가로 방향을 선반 길이 방향에 맞춰 찍은 사진을 넣어 주세요. 여기로 끌어다 놓아도 돼요.";

function drawPhoto(img, r) {
  const cv = $("photoview");
  cv.hidden = false;
  const W = cv.clientWidth || 220, maxH = 170, dpr = window.devicePixelRatio || 1;
  let dw = W, dh = W * img.naturalHeight / img.naturalWidth;
  if (dh > maxH) { dh = maxH; dw = maxH * img.naturalWidth / img.naturalHeight; }
  const H = Math.round(dh);
  cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); cv.style.height = H + "px";
  const g = cv.getContext("2d");
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.fillStyle = "#f0f2f6"; g.fillRect(0, 0, W, H);
  const ox = (W - dw) / 2;
  g.drawImage(img, ox, 0, dw, dh);
  const cx = W / 2, cy = H / 2, len = Math.hypot(W, H);
  const rad = r.dir * Math.PI / 180, ux = Math.cos(rad), uy = -Math.sin(rad);   // 결 방향 (화면 y는 아래로)
  g.lineWidth = 2.2; g.strokeStyle = "rgba(255,60,60,0.95)";
  for (let k = -3; k <= 3; k++) {                       // 결 방향 평행선
    const px = cx - uy * k * 22, py = cy + ux * k * 22;
    g.beginPath(); g.moveTo(px - ux * len, py - uy * len); g.lineTo(px + ux * len, py + uy * len); g.stroke();
  }
  g.setLineDash([6, 4]); g.lineWidth = 2; g.strokeStyle = "rgba(255,255,255,0.95)";   // 선반 길이 방향(가로)
  g.beginPath(); g.moveTo(8, H - 12); g.lineTo(W - 8, H - 12); g.stroke(); g.setLineDash([]);
  g.font = "12px 'Malgun Gothic', sans-serif"; g.fillStyle = "#fff"; g.strokeStyle = "rgba(0,0,0,0.55)"; g.lineWidth = 3;
  g.strokeText("길이 방향", 10, H - 18); g.fillText("길이 방향", 10, H - 18);
}

function handleFile(file) {
  if (!file || !/^image\//.test(file.type)) { $("photores").textContent = "그림 파일(jpg, png)만 넣을 수 있어요."; return; }
  const url = URL.createObjectURL(file);
  const img = new Image();
  img.onload = () => {
    const k = Math.min(1, 400 / Math.max(img.naturalWidth, img.naturalHeight));   // 400픽셀로 줄여서 계산
    const w = Math.max(3, Math.round(img.naturalWidth * k)), h = Math.max(3, Math.round(img.naturalHeight * k));
    const c = document.createElement("canvas"); c.width = w; c.height = h;
    const ctx = c.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(img, 0, 0, w, h);
    const d = ctx.getImageData(0, 0, w, h).data, gray = new Float64Array(w * h);
    for (let i = 0; i < w * h; i++) gray[i] = 0.299 * d[4 * i] + 0.587 * d[4 * i + 1] + 0.114 * d[4 * i + 2];
    const r = estimateGrain(gray, w, h);
    drawPhoto(img, r);
    const deg = Math.round(r.theta);
    if (r.coh >= 0.35) $("theta").value = deg;           // 결이 뚜렷할 때만 슬라이더에 반영
    $("photores").innerHTML = `추정 결 각도 <b>${deg}°</b> · 신뢰도 ${r.coh.toFixed(2)}<br>` +
      (r.coh < 0.35 ? '<span class="warn">결 방향이 뚜렷하지 않아서 슬라이더는 그대로 뒀어요. 직접 맞춰 주세요.</span>'
                    : "각도 슬라이더에 반영했어요. 빨간 선이 찾은 결 방향이에요.");
    URL.revokeObjectURL(url);
    update();
  };
  img.onerror = () => { $("photores").textContent = "사진을 열지 못했어요. 다른 사진으로 해 보세요."; URL.revokeObjectURL(url); };
  img.src = url;
}

$("photores").textContent = PHOTO_HINT;
$("photobtn").addEventListener("click", () => $("photo").click());
$("photo").addEventListener("change", e => { handleFile(e.target.files[0]); e.target.value = ""; });
const box = $("photobox");
box.addEventListener("dragover", e => { e.preventDefault(); box.classList.add("drag"); });
box.addEventListener("dragleave", () => box.classList.remove("drag"));
box.addEventListener("drop", e => { e.preventDefault(); box.classList.remove("drag"); handleFile(e.dataTransfer.files[0]); });

let pending = false;
function schedule() {
  if (pending) return;
  pending = true;
  requestAnimationFrame(() => { pending = false; update(); });
}
for (const id of ["theta", "kg", "h", "exag", "b", "L", "time", "px", "py", "mc"]) $(id).addEventListener("input", schedule);
$("env").addEventListener("change", () => { $("mc").value=ENVS[+$("env").value].mc; schedule(); });
$("books").addEventListener("input", () => {           // 책 권수 → kg (1권 약 0.5 kg), 책은 고르게 올리므로 하중 형태도 '고르게'
  const n = parseFloat($("books").value);
  if (!Number.isFinite(n) || n < 0) return;
  $("load").value = "uniform";
  $("kg").max=MAX_KG;$("kg").value = Math.min(MAX_KG, Math.round(n * 0.5));
  schedule();
});
$("kg").addEventListener("input", () => { $("books").value = ""; });
$("load").addEventListener("change", schedule);
$("species").addEventListener("change", schedule);
$("support").addEventListener("change", () => {        // 외팔보는 짧은 벽걸이 선반 길이로 바꿔 줌
  if($("support").value!==CUSTOM){$("L").value = SUPPORT_TEXT[$("support").value].L;$("px").value = $("support").value === "외팔보" ? 100 : 50;}
  schedule();
});
window.addEventListener("resize", schedule);
$("reset").addEventListener("click", () => {
  for (const [k, v] of Object.entries(DEFAULTS)) $(k).value = v;
  activePlan=null;refreshPlanButtons();planNotice("입력값만 초기화했습니다. 저장된 설계안은 유지됩니다.");
  customSupports=[{x:0,type:"simple"},{x:1,type:"simple"}];extraObjects=[];$("kg").max=MAX_KG;$("kg").value=DEFAULTS.kg;renderObjects();renderSupportRows();
  $("photoview").hidden = true; $("photores").textContent = PHOTO_HINT;
  Plotly.purge("fig3d");            // 돌려 놓은 시점도 처음으로
  update();
});
// v8: independent snapshots. Existing v7 analysis functions are reused unchanged.
const PLAN_LIMIT=4, PLAN_KEY='wood-sim-v8-plans';
let plans=[], activePlan=null, comparing=false, compareGeneration=0, cameraSync=false;
const copyPlanData=o=>JSON.parse(JSON.stringify(o));
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const planFmt=(v,d=2)=>Number.isFinite(v)?fmt(v,d):'—';
function snapshotPlan(){
  const focused=document.activeElement;if(focused?.dataset.kind==='mm')commitSupportMm(focused);
  const b=readNum('b',10,600,DEFAULTS.b),L=readNum('L',100,3000,DEFAULTS.L);syncObjects(L,b);
  const values=Object.fromEntries(Object.keys(DEFAULTS).map(k=>[k,$(k).value]));values.b=b;values.L=L;
  return copyPlanData({values,supports:customSupports,extra:extraObjects});
}
function planInputs(s){
  const v=s.values, load=v.load, support=v.support, b=+v.b,L=+v.L,h=+v.h,theta=+v.theta;
  const objects=load==='point'?[{x:+v.px/100,y:+v.py/100,kg:+v.kg},...s.extra]:[];
  const kg=load==='uniform'?+v.kg:objects.reduce((a,o)=>a+o.kg,0);
  const env={...ENVS[+v.env],mc:Math.min(25,+v.mc),kdef:kdefFor(Math.min(25,+v.mc)),px:+v.px/100,py:+v.py/100,supports:s.supports,objects,load,t:TIME_STEPS[+v.time][1]};
  return {v,load,support,b,L,h,theta,kg,P:kg*9.81,env,props:propsOf(v.species),sp:SPECIES.find(x=>x.id===v.species)||SPECIES[0]};
}
function evaluatePlan(plan,exag=1){
  const i=planInputs(plan.data),{theta,P,b,h,L,support,props,env}=i;
  const shelf=makeShelf(theta,P,b,h,L,exag,support,props,1,env);
  const r=shelf.r, r10=analyze(theta,P,b,h,L,support,props,{...env,t:10*YEAR});
  if(![r.dMid,r.sigma,r.E,r.f,r10.dMid].every(Number.isFinite))throw Error('유효한 계산 결과를 얻지 못했습니다.');
  return {...i,shelf,r,r10,volume:b*h*L/1e6};
}
function validPlan(p){
  try{const s=p.data,v=s.values;return typeof p.id==='string'&&typeof p.name==='string'&&p.name.length<=60&&Object.keys(DEFAULTS).every(k=>Object.hasOwn(v,k))&&SPECIES.some(x=>x.id===v.species)&&Object.hasOwn(SUPPORT_TEXT,v.support)&&['point','uniform'].includes(v.load)&&Object.hasOwn(ENVS,v.env)&&Number.isInteger(+v.time)&&+v.time>=0&&+v.time<TIME_STEPS.length&&[['b',10,600],['L',100,3000],['h',10,60],['theta',0,90],['kg',0,300],['px',0,100],['py',0,100],['mc',6,30],['exag',1,10]].every(([k,a,b])=>Number.isFinite(+v[k])&&+v[k]>=a&&+v[k]<=b)&&Array.isArray(s.supports)&&s.supports.length>=1&&s.supports.length<=5&&s.supports.every(x=>Number.isFinite(x.x)&&x.x>=0&&x.x<=1&&['simple','fixed'].includes(x.type))&&Array.isArray(s.extra)&&s.extra.length<=11&&s.extra.every(x=>Number.isFinite(x.x)&&x.x>=0&&x.x<=1&&Number.isFinite(x.y)&&x.y>=0&&x.y<=1&&Number.isFinite(x.kg)&&x.kg>=0&&x.kg<=300)&&(v.load==='uniform'||+v.kg+s.extra.reduce((a,x)=>a+x.kg,0)<=300+1e-8); }catch(e){return false;}
}
function persistPlans(){let ok=false;try{localStorage.setItem(PLAN_KEY,JSON.stringify(plans));ok=true;}catch(e){}$('planStorage').textContent=ok?'이 브라우저에 저장됨 · 다른 기기로 옮길 때는 JSON 저장':'브라우저 자동 저장 불가 · JSON으로 별도 저장하세요.';}
function planNotice(msg){$('planNotice').textContent=msg;}
function refreshPlanButtons(){const n=plans.length;$('tabCompare').textContent=`설계안 비교 (${n}/4)`;$('savePlan').disabled=n>=PLAN_LIMIT;$('overwritePlan').disabled=!plans.some(p=>p.id===activePlan);$('overwritePlan').textContent=activePlan&&plans.some(p=>p.id===activePlan)?'불러온 설계안 덮어쓰기':'불러온 설계안 덮어쓰기';$('planActive').textContent=plans.find(p=>p.id===activePlan)?`편집 중: ${plans.find(p=>p.id===activePlan).name} (저장 전까지 원본 유지)`:`저장된 설계안 ${n}/4`;$('exportPlans').disabled=!n;}
function newPlanId(){return Date.now().toString(36)+Math.random().toString(36).slice(2,10);}
function nextPlanName(){return '설계안 '+(['A','B','C','D'].find(x=>!plans.some(p=>p.name==='설계안 '+x))||String(plans.length+1));}
function saveCurrentPlan(overwrite=false){
  if(!overwrite&&plans.length>=PLAN_LIMIT){planNotice('최대 4개까지 저장할 수 있습니다. 비교 탭에서 삭제하세요.');return;}
  try{const data=snapshotPlan(),id=overwrite?activePlan:newPlanId(),old=plans.find(p=>p.id===id);if(overwrite&&!old)return;
    const p={id,name:old?.name||nextPlanName(),data};if(!validPlan(p))throw Error('입력 범위를 확인하세요.');evaluatePlan(p);
    if(overwrite)plans=plans.map(x=>x.id===id?p:x);else plans.push(p);activePlan=id;persistPlans();refreshPlanButtons();planNotice(`${p.name} ${overwrite?'수정':'저장'} 완료. 비교 탭에서 확인하세요.`);
  }catch(e){planNotice('저장할 수 없습니다: '+e.message);}
}
function restorePlan(p){
  const s=copyPlanData(p.data);for(const [k,v] of Object.entries(s.values))if(k!=='kg')$(k).value=v;
  customSupports=s.supports;extraObjects=s.extra;$('kg').max=MAX_KG;$('kg').value=s.values.kg;
  $('photoview').hidden=true;$('photores').textContent=PHOTO_HINT;renderObjects();renderSupportRows();activePlan=p.id;refreshPlanButtons();switchPlanTab(false);planNotice(`${p.name}을 불러왔습니다. 수정 후 새로 저장하거나 덮어쓰세요.`);
}
function comparisonWarnings(e){const r=e.r,out=[];if(r.uplift)out.push('받침 들림 가능');if(r.eccentric)out.push('폭 방향 편심 미해석');if(r.noBend)out.push('휨 기준 하중 산정 불가');if(r.sigma>EL_RATIO*r.f)out.push(r.fem?'탄성 비교 범위 초과':'탄성 한계 이후 가정 모델');if(e.shelf.capped)out.push('그림 처짐 상한 적용');return out;}
function planResult(e){if(e.r.uplift||e.r.eccentric||e.r.noBend)return '판정 보류';if(e.kg===0)return '외부 하중 없음';return e.P<=e.r.Pallow?'휨 비교 기준 충족':'휨 비교 기준 초과';}
function loadSignature(e){return JSON.stringify([e.load,e.kg,e.load==='point'?e.env.objects.filter(o=>o.kg>0).map(o=>[+(o.x*e.L).toFixed(6),+(o.y*e.b).toFixed(6),o.kg]).sort((a,b)=>a[0]-b[0]||a[1]-b[1]||a[2]-b[2]):[e.L,e.b]]);}
function purgeComparePlots(){document.querySelectorAll('.planPlot').forEach(el=>{if(el._fullLayout)try{Plotly.purge(el);}catch(e){}});}
function sideProfile(e,exag,maxL,maxZ){const r=e.r,x0=22,xScale=300/maxL,zScale=42/maxZ,y0=65,ss=modelSupports(e.support,e.env);const path=linspace(0,e.L,151).map((x,i)=>`${i?'L':'M'}${x0+x*xScale} ${y0+sagAt(r,exag,x)*zScale}`).join(' ');return `<svg viewBox="0 0 344 132" role="img" aria-label="변형 측면도"><path d="M${x0} ${y0}H${x0+e.L*xScale}" stroke="#bbb" stroke-dasharray="4 4"/><path d="${path}" stroke="#a77a4e" stroke-width="4" fill="none"/>${ss.map(s=>{const x=x0+s.x*e.L*xScale;return s.type==='fixed'?`<rect x="${x-3}" y="52" width="6" height="26" fill="#5d4037"/>`:`<path d="M${x} 67 l-7 12 h14 Z" fill="#888"/>`;}).join('')}<text x="22" y="126" fill="#6b6f7b" font-size="10">길이·변위축 각각 공통 축척 · ${planFmt(r.dMid,3)} mm</text></svg>`;}
function renderPlanComparison(){
  const generation=++compareGeneration;purgeComparePlots();const grid=$('planGrid'),summary=$('planSummary'),bars=$('planBars');grid.replaceChildren();summary.replaceChildren();bars.replaceChildren();refreshPlanButtons();
  $('planEmpty').hidden=plans.length>0;$('planResults').hidden=plans.length===0;if(!plans.length)return;
  const exag=+$('planExag').value;$('planExagVal').textContent=exag+'배';const results=plans.map(p=>{try{return evaluatePlan(p,exag);}catch(error){return {error:error.message};}});const valid=results.filter(e=>!e.error);
  $('planDifference').textContent=plans.length<2?'두 번째 설계안을 저장하면 비교할 수 있습니다.':valid.length<2?'일부 설계안의 계산이 불가능합니다.':(new Set(valid.map(loadSignature)).size>1||new Set(valid.map(e=>e.env.t)).size>1)?'주의: 하중 크기·배치 또는 지속시간이 서로 다릅니다. 단순 순위 비교에 유의하세요.':'하중 배치·지속시간 동일. 다른 제작 조건의 영향을 비교할 수 있습니다.';
  const maxL=Math.max(1,...valid.map(e=>e.L)),maxZ=Math.max(1,...valid.map(e=>visSag(e.r,exag)));
  plans.forEach((p,j)=>{const e=results[j],card=document.createElement('section');card.className='planCard';card.innerHTML=`<div class="planCardTop"><span class="planLetter">${String.fromCharCode(65+j)}</span><input class="planName" maxlength="60" aria-label="설계안 이름" value="${esc(p.name)}" data-rename="${esc(p.id)}"></div><div class="planActions"><button data-act="load" data-id="${esc(p.id)}">불러오기</button><button data-act="copy" data-id="${esc(p.id)}" ${plans.length>=PLAN_LIMIT?'disabled':''}>복제</button><button data-act="delete" data-id="${esc(p.id)}">삭제</button></div>`;
    if(e.error){card.insertAdjacentHTML('beforeend',`<p class="planWarning">계산 불가: ${esc(e.error)}</p>`);}else{const warnings=comparisonWarnings(e);card.insertAdjacentHTML('beforeend',`<p class="planMeta">${esc(e.sp.name)} · ${e.L} × ${e.b} × ${e.h} mm · ${planFmt(e.kg,1)} kg · ${esc(TIME_STEPS[+e.v.time][0])}</p><div class="planPlot" id="planPlot${j}"></div><div class="planSide">${sideProfile(e,exag,maxL,maxZ)}</div><div class="planMetric"><span>최대 처짐</span><strong>${planFmt(e.r.dMid,3)} mm</strong></div><div class="planStatus">${planResult(e)}</div>${warnings.length?`<p class="planWarning">${esc(warnings.join(' · '))}</p>`:''}`);}
    grid.appendChild(card);
  });
  // Common physical scale, color range, camera and exaggeration for all 3D views.
  if(valid.length){const ranges=['xaxis','yaxis','zaxis'].map(axis=>[Math.min(...valid.map(e=>e.shelf.layout.scene[axis].range[0])),Math.max(...valid.map(e=>e.shelf.layout.scene[axis].range[1]))]);const spans=ranges.map(r=>r[1]-r[0]),span=Math.max(...spans),cam={eye:{x:1.35,y:-1.65,z:.8}};results.forEach((e,j)=>{if(e.error)return;const el=$('planPlot'+j),lay=e.shelf.layout;lay.font=FONT;lay.scene.camera=copyPlanData(cam);lay.scene.aspectratio={x:spans[0]/span,y:spans[1]/span,z:spans[2]/span};['xaxis','yaxis','zaxis'].forEach((a,k)=>lay.scene[a].range=ranges[k]);delete lay.scene.uirevision;lay.margin={l:0,r:0,t:0,b:36};try{Promise.resolve(Plotly.newPlot(el,e.shelf.data,lay,{...CONFIG,displayModeBar:false})).then(()=>{if(generation!==compareGeneration||!el.isConnected)return;if(/WebGL is not supported/i.test(el.textContent)){Plotly.purge(el);el.classList.add('planPlotFallback');el.textContent='이 브라우저에서 3D 표시를 지원하지 않습니다. 아래 측면도와 수치를 참고하세요.';return;}el.on('plotly_relayout',ev=>{if(cameraSync||!ev['scene.camera'])return;cameraSync=true;const others=[...document.querySelectorAll('.planPlot')].filter(x=>x!==el&&x._fullLayout);Promise.allSettled(others.map(x=>Plotly.relayout(x,{'scene.camera':copyPlanData(ev['scene.camera'])}))).finally(()=>cameraSync=false);});}).catch(()=>{if(el.isConnected){el.classList.add('planPlotFallback');el.textContent='3D 표시 불가 · 아래 측면도 참고';}});}catch(error){el.classList.add('planPlotFallback');el.textContent='3D 표시 불가 · 아래 측면도 참고';}});}
  const fields=[['수종',e=>e.sp.name],['전체 길이 / 폭 / 두께 (mm)',e=>`${e.L} / ${e.b} / ${e.h}`],['결 각도',e=>e.theta+'°'],['지지 방식',e=>SUPPORT_TEXT[e.support].short],['받침 위치 (mm)',e=>modelSupports(e.support,e.env).map(s=>`${planFmt(s.x*e.L,1)} (${s.type==='fixed'?'고정':'지지'})`).join(' · ')],['하중 형태',e=>e.load==='point'?`집중하중 ${e.env.objects.length}개`:'전체 등분포'],['하중 배치 (kg @ X,Y mm)',e=>e.load==='point'?e.env.objects.map(o=>`${o.kg} @ ${planFmt(o.x*e.L,1)}, ${planFmt(o.y*e.b,1)}`).join(' / '):`${e.kg} kg 고르게`],['총 하중 (kg)',e=>planFmt(e.kg,1)],['사용 환경',e=>e.env.name],['함수율',e=>e.env.mc+'%'],['하중 지속시간',e=>TIME_STEPS[+e.v.time][0]],['최대 처짐 / 비교 기준 (mm)',e=>`${planFmt(e.r.dMid,3)} / ${planFmt(e.r.deltaAllow,2)}`],['최대 휨응력 / 추정 강도 (MPa)',e=>`${planFmt(e.r.sigma)} / ${planFmt(e.r.f)}`],['응력 / 강도',e=>planFmt(100*e.r.sigma/e.r.f,1)+'%'],['휨 기준 하중 (kg)',e=>e.r.noBend||e.r.uplift||e.r.eccentric?'판정 보류':planFmt(e.r.Pallow/9.81,1)],['10년 가정 처짐 (mm)',e=>planFmt(e.r10.dMid,3)],['판재 부피 (L)',e=>planFmt(e.volume,2)],['계산 방식',e=>e.r.fem?'선형 보 FEM':'기존 보 공식'],['모델 판정',planResult]];
  summary.innerHTML='<table class="planTable"><thead><tr><th>비교 항목</th>'+plans.map((p,j)=>`<th>${String.fromCharCode(65+j)}. ${esc(p.name)}</th>`).join('')+'</tr></thead><tbody>'+fields.map(([label,fn])=>{const vals=results.map(e=>e.error?'계산 불가':fn(e));return `<tr><th>${esc(label)}</th>${vals.map(v=>`<td class="${new Set(vals).size>1?'different':''}">${esc(v)}</td>`).join('')}</tr>`;}).join('')+'</tbody></table>';
  const charts=[['최대 처짐','mm',e=>e.r.dMid,3],['응력 / 추정 강도','%',e=>100*e.r.sigma/e.r.f,1],['10년 가정 처짐','mm',e=>e.r10.dMid,3],['판재 부피','L',e=>e.volume,2]];
  bars.innerHTML=charts.map(([label,unit,fn,d])=>{const max=Math.max(1e-12,...valid.map(fn));return `<section class="planBarCard"><h3>${label}</h3>${results.map((e,j)=>`<div class="planBarRow"><b>${String.fromCharCode(65+j)}</b><div class="planBarTrack"><div style="width:${e.error?0:Math.max(0,fn(e)/max*100)}%;background:${['#397cca','#c17a40','#54865e','#8c70aa'][j]}"></div></div><span>${e.error?'—':planFmt(fn(e),d)+' '+unit}</span></div>`).join('')}</section>`;}).join('');
}
function switchPlanTab(on){if(comparing===on){if(!on)update();return;}comparing=on;$('simulationPanel').hidden=on;$('planPanel').hidden=!on;document.querySelector('.app').classList.toggle('planMode',on);$('tabSim').setAttribute('aria-selected',String(!on));$('tabCompare').setAttribute('aria-selected',String(on));if(on){try{Plotly.purge('fig3d');}catch(e){}renderPlanComparison();}else{++compareGeneration;purgeComparePlots();update();}window.scrollTo(0,0);}
$('tabSim').addEventListener('click',()=>switchPlanTab(false));$('tabCompare').addEventListener('click',()=>switchPlanTab(true));$('savePlan').addEventListener('click',()=>saveCurrentPlan());$('overwritePlan').addEventListener('click',()=>saveCurrentPlan(true));$('planExag').addEventListener('change',renderPlanComparison);
$('planGrid').addEventListener('change',ev=>{const id=ev.target.dataset.rename,p=plans.find(p=>p.id===id);if(!p)return;p.name=ev.target.value.trim().slice(0,60)||'이름 없는 설계안';persistPlans();refreshPlanButtons();const heads=$('planSummary').querySelectorAll('thead th');const j=plans.indexOf(p);if(heads[j+1])heads[j+1].textContent=String.fromCharCode(65+j)+'. '+p.name;});
$('planGrid').addEventListener('click',ev=>{const el=ev.target.closest('button[data-act]');if(!el)return;const p=plans.find(p=>p.id===el.dataset.id);if(!p)return;switch(el.dataset.act){case'load':restorePlan(p);break;case'copy':if(plans.length<PLAN_LIMIT){plans.push({id:newPlanId(),name:(p.name.slice(0,55)+' 복제'),data:copyPlanData(p.data)});persistPlans();renderPlanComparison();}break;case'delete':plans=plans.filter(q=>q.id!==p.id);if(activePlan===p.id)activePlan=null;persistPlans();renderPlanComparison();break;}});
$('exportPlans').addEventListener('click',()=>{const a=document.createElement('a'),url=URL.createObjectURL(new Blob([JSON.stringify({version:1,plans},null,2)],{type:'application/json'}));a.href=url;a.download='wood_design_plans.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);});
$('importPlans').addEventListener('click',()=>$('planFile').click());$('planFile').addEventListener('change',async ev=>{const f=ev.target.files[0];ev.target.value='';if(!f)return;try{if(f.size>1000000)throw Error('파일이 너무 큽니다.');const x=JSON.parse(await f.text());if(x.version!==1||!Array.isArray(x.plans)||x.plans.length>4||!x.plans.every(validPlan)||new Set(x.plans.map(p=>p.id)).size!==x.plans.length)throw Error('올바른 설계안 JSON 파일이 아닙니다.');if(plans.length&&!confirm('현재 저장된 설계안을 파일의 설계안으로 교체할까요?'))return;plans=copyPlanData(x.plans);activePlan=null;persistPlans();renderPlanComparison();}catch(error){$('planStorage').textContent='불러오기 실패: '+error.message;}});
try{const x=JSON.parse(localStorage.getItem(PLAN_KEY)||'[]');if(Array.isArray(x)&&x.length<=PLAN_LIMIT&&x.every(validPlan)&&new Set(x.map(p=>p.id)).size===x.length)plans=x;}catch(e){}persistPlans();refreshPlanButtons();

renderObjects();renderSupportRows();
update();
