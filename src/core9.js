// sim_core.js — calc.py, p09_3d_beam.py, p10_size_map.py를 브라우저용으로 옮긴 것
// 단위: 길이 mm, 하중 N, 응력·탄성계수 MPa
"use strict";

// ── 수종별 물성값 (무결점 소시편, 함수율 약 12%, 중앙 집중하중 휨시험) ──────────
//  E0 : 결 방향 휨탄성계수, f0 : 휨강도(MOR)
//  et : 결 직각/결 방향 탄성계수 비 (Wood Handbook 표 5-1의 E_T/E_L, 널결 판재 기준)
//  국산 3수종은 수종별 비율 자료가 없어 표 5-1 침엽수 12종의 중앙값(약 0.05)을 씀
const SPECIES = [
  { id: "pine_kr",   group: "국산", name: "소나무",          sci: "Pinus densiflora",    E0: 9865,  f0: 83.0,  et: 0.05, fv0: 10.2,
    src: "차재경(2015) 목재공학 43(1) 표 2·5, L/D 14" },
  { id: "larch_kr",  group: "국산", name: "낙엽송",          sci: "Larix kaempferi",     E0: 9777,  f0: 81.7,  et: 0.05, fv0: 10.8,
    src: "차재경(2015) 목재공학 43(1) 표 2·5, L/D 14" },
  { id: "kpine_kr",  group: "국산", name: "잣나무",          sci: "Pinus koraiensis",    E0: 8032,  f0: 64.6,  et: 0.05, fv0: 9.4,
    src: "차재경(2015) 목재공학 43(1) 표 2·5, L/D 14" },
  { id: "dfir",      group: "수입재", name: "더글라스퍼(미송)", sci: "Pseudotsuga menziesii", E0: 13400, f0: 85.0,  et: 0.050, fv0: 7.8,
    src: "USDA Wood Handbook(2010) 표 5-3a·5-1" },
  { id: "whiteoak",  group: "수입재", name: "화이트오크",       sci: "Quercus alba",        E0: 12300, f0: 105.0, et: 0.072, fv0: 13.8,
    src: "USDA Wood Handbook(2010) 표 5-3a·5-1" },
  { id: "walnut",    group: "수입재", name: "블랙월넛",         sci: "Juglans nigra",       E0: 11600, f0: 101.0, et: 0.056, fv0: 9.4,
    src: "USDA Wood Handbook(2010) 표 5-3a·5-1" },
  { id: "ash",       group: "수입재", name: "화이트애쉬",       sci: "Fraxinus americana",  E0: 12000, f0: 103.0, et: 0.080, fv0: 13.2,
    src: "USDA Wood Handbook(2010) 표 5-3a·5-1" },
  { id: "rubber",    group: "수입재", name: "고무나무(집성목)", sci: "Hevea brasiliensis",  E0: 11760, f0: 82.0,  et: 0.06, fv0: 12.3,
    src: "CIRAD Tropix 고무나무(2024), 함수율 12%; 결 직각 비 0.06은 활엽수 중간값 가정",
    fvSrc: "Revista Matéria 고무나무 집성재 연구의 전단강도 12.29 MPa" },
];
//  fv0: 결 방향 전단강도(MPa, 함수율 약 12%) — 비틀림(폭 방향 편심) 근사 검토용
//   국산 3수종: 임업연구원(1994) 「한국산 주요목재의 성질과 용도」, 김동우 외(2014) 목재공학 42(1) 표 2 인용값
//   수입재: USDA Wood Handbook(2010) 표 5-3a "Shear parallel to grain" 12% 값
const FV_SRC = { 국산: "임업연구원(1994), 김동우 외(2014) 목재공학 42(1) 표 2 인용", 수입재: "USDA Wood Handbook(2010) 표 5-3a" };
// 결 직각 휨강도 비 f90/f0: Wood Handbook의 Hankinson 상수표(휨강도 Q/P 0.04~0.10)의 가운데 값
const F90_RATIO = 0.07;
const HANKINSON_N = 2.0;   // 탄성계수 n = 2, 휨강도 n = 1.5~2 (같은 표)

function propsOf(id) {
  const s = SPECIES.find(x => x.id === id) || SPECIES[0];
  return { E0: s.E0, E90: s.E0 * s.et, f0: s.f0, f90: s.f0 * F90_RATIO, fv0: s.fv0 };
}

// ── 보 종류 ───────────────────────────────────────────────────
//  최대 모멘트 M = cM·P·L, 최대 처짐 δ = cd·P·L³/(E·I)
//  단순보·양단 고정보: 가운데 집중하중 / 외팔보: 끝 집중하중
const SUPPORTS = {
  "단순보":     { cM: 1 / 4, cd: 1 / 48 },
  "양단 고정보": { cM: 1 / 8, cd: 1 / 192 },
  "외팔보":     { cM: 1.0,   cd: 1 / 3 },
};
//  하중 형태 "uniform"(선반 전체에 고르게, 전체 하중 P = w·L): 계수만 바꿈
const SUPPORTS_UNIFORM = {
  "단순보":     { cM: 1 / 8,  cd: 5 / 384 },
  "양단 고정보": { cM: 1 / 12, cd: 1 / 384 },
  "외팔보":     { cM: 1 / 2,  cd: 1 / 8 },
};
const N_DEF = 240, EL_RATIO = 0.6, SF = 1.5, POST_STIFF = 0.2;

// ── 시간·환경 효과 ────────────────────────────────────────────
// 크리프: 처짐(t) = 처음 처짐 × [1 + k_def × (t / 50년)^0.25]  (k_def: Eurocode 5 사용등급, 곡선 모양은 가정)
// 하중 지속: Madison 곡선(Wood 1951) 강도 비율 = 18.3 + 108.4 × t^-0.04635 (%, t 초)
// 함수율: 1%당 탄성계수 2%, 휨강도 4% 감소 (12% 기준), 사용등급별 대표 함수율은 가정
const ENVS = {
  1: { name: "실내 냉난방",        mc: 12, kdef: 0.6 },
  2: { name: "습도 변화 큰 실내·처마 밑", mc: 18, kdef: 0.8 },
  3: { name: "실외·비 맞음",        mc: 24, kdef: 2.0 },
};
const YEAR = 365.25 * 24 * 3600, T50 = 50 * YEAR, CREEP_B = 0.25;
const MC_RATE_E = 0.02, MC_RATE_F = 0.04;
const ENV0 = { t: 0, kdef: 0.6, mc: 12, load: "point" };
function creepFactor(t, kdef) { return t > 0 ? 1 + kdef * Math.pow(t / T50, CREEP_B) : 1; }
function dolFactor(t) { return t > 0 ? Math.min(1, (18.3 + 108.4 * Math.pow(Math.max(t, 1), -0.04635)) / 100) : 1; }
function kdefFor(mc) { return mc <= 12 ? 0.6 : mc <= 20 ? 0.8 : 2.0; }   // 함수율 → Eurocode 5 사용등급 k_def
function kdefOf(env) { return env.mc != null ? kdefFor(env.mc) : env.kdef; }
function moistFactor(mc, rate) { return Math.pow(1 - rate, Math.max(mc - 12, 0)); }
// 하중 P를 계속 둘 때 판정 기준을 지키는 기간(초)과 먼저 걸리는 기준 (calc.py usable_life와 같음)
function usableLife(theta, P, b, h, L, support, props, envBase) {
  if (P <= 0) return { life: Infinity, by: "없음" };
  const r0 = analyze(theta, P, b, h, L, support, props, { t: 0, ...envBase, load: envBase.load || "point" });
  const q = r0.sigma / (EL_RATIO * r0.finst);
  const tStr = q >= 1 ? 0 : (100 * q <= 18.3 ? Infinity : Math.pow((100 * q - 18.3) / 108.4, -1 / 0.04635));
  const ratio = r0.deltaAllow / r0.dMid;
  const tDef = ratio < 1 ? 0 : T50 * Math.pow((ratio - 1) / kdefOf(envBase), 1 / CREEP_B);
  const qt = r0.tauTor > 0 ? r0.tauTor / (EL_RATIO * r0.fvinst) : 0;
  const tTor = qt >= 1 ? 0 : (100 * qt <= 18.3 ? Infinity : Math.pow((100 * qt - 18.3) / 108.4, -1 / 0.04635));
  const best = [[tDef, "처짐"], [tStr, "강도"], [tTor, "비틀림"]].reduce((a, c) => c[0] < a[0] ? c : a);
  return { life: best[0], by: best[1] };
}
function timeToFailure(ratio) {           // 응력/짧은 시험 강도 → 깨질 때까지 시간(초)
  const sl = 100 * ratio;
  if (sl >= 100) return 0;
  if (sl <= 18.3) return Infinity;
  return Math.pow((sl - 18.3) / 108.4, -1 / 0.04635);
}

function hankinson(p0, p90, thetaDeg, n = HANKINSON_N) {
  const t = thetaDeg * Math.PI / 180;
  return p0 * p90 / (p0 * Math.pow(Math.abs(Math.sin(t)), n) + p90 * Math.pow(Math.abs(Math.cos(t)), n));
}

// 집중하중 위치 a=x/L. 단위 P,L,EI의 Euler–Bernoulli 보 해석.
function pointPosition(support, env) {
  const v = env.px == null ? (support === "외팔보" ? 1 : 0.5) : Number(env.px);
  return Math.max(0, Math.min(1, v));
}
function pointDeflection(u, a, support) {
  const b = 1-a;
  if (support === "외팔보") return u <= a ? u*u*(3*a-u)/6 : a*a*(3*u-a)/6;
  if (support === "양단 고정보") return u <= a ? b*b*u*u*(3*a-(1+2*a)*u)/6 : a*a*(1-u)**2*(3*b-(1+2*b)*(1-u))/6;
  return u <= a ? b*u*(1-b*b-u*u)/6 : a*(1-u)*(1-a*a-(1-u)**2)/6;
}
function pointMoment(u,a,support) {
  const b=1-a;
  if (support === "외팔보") return -Math.max(a-u,0);
  if (support === "양단 고정보") return -a*b*b + b*b*(1+2*a)*u - Math.max(u-a,0);
  return u<=a ? b*u : a*(1-u);
}
function pointFactors(a,support) {
  if (support === "외팔보") return {cM:a,cd:pointDeflection(1,a,support),peak:0,top:true};
  if (a === 0 || a === 1) return {cM:0,cd:0,peak:a,top:false};
  const z=Math.min(a,1-a), b=1-z;
  const u=support === "양단 고정보" ? 1/(1+2*b) : 1-Math.sqrt((1-z*z)/3);
  const cd=pointDeflection(a<=0.5?u:1-u,a,support);
  if(support === "단순보") return {cM:a*(1-a),cd,peak:a,top:false};
  const candidates=[a,0,1], peak=candidates.reduce((best,x)=>Math.abs(pointMoment(x,a,support))>Math.abs(pointMoment(best,a,support))+1e-12?x:best,a);
  return {cM:Math.abs(pointMoment(peak,a,support)),cd,peak,top:pointMoment(peak,a,support)<0};
}
const CUSTOM='자유 지지';
const femCache=new Map();
function supportError(ss){if(!ss?.length)return '받침을 추가하세요.';if(new Set(ss.map(s=>s.x)).size!==ss.length)return '받침 위치가 겹쳐요.';if(ss.length<2&&!ss.some(s=>s.type==='fixed'))return '단순 지지 한 개로는 회전을 막을 수 없어요.';return '';}
function pv(p,t){return p.reduceRight((v,c)=>v*t+c,0);}
function pd(p){return p.slice(1).map((c,i)=>c*(i+1));}
function roots01(p){p=p.slice();const scale=Math.max(...p.map(Math.abs),1e-30);while(p.length>1&&Math.abs(p.at(-1))<scale*1e-12)p.pop();if(p.length<2)return [];if(p.length===2){const t=-p[0]/p[1];return t>0&&t<1?[t]:[];}const knots=[0,...roots01(pd(p)),1],out=[];for(let i=0;i<knots.length-1;i++){let a=knots[i],b=knots[i+1],fa=pv(p,a),fb=pv(p,b);if(i>0&&Math.abs(fa)<scale*1e-10)out.push(a);if(fa*fb<0){for(let j=0;j<45;j++){const m=(a+b)/2,fm=pv(p,m);if(fa*fm<=0)b=m;else{a=m;fa=fm;}}out.push((a+b)/2);}}return out;}
// Normalized Euler-Bernoulli beam: total length, EI and load all 1.
function solveBeam(ss,load,px,points=null){const err=supportError(ss);if(err)throw Error(err);const supports=ss.map(s=>({...s})).sort((a,b)=>a.x-b.x),loads=load==='point'?(points||[{x:px,w:1}]):[],key=JSON.stringify([supports,load,loads]);if(femCache.has(key))return femCache.get(key);
 const xs=[...new Set([0,1,...supports.map(s=>s.x),...loads.map(p=>p.x)])].sort((a,b)=>a-b),n=2*xs.length,K=Array.from({length:n},()=>Array(n).fill(0)),F=Array(n).fill(0),q=load==='uniform'?1:0;
 for(let i=0;i<xs.length-1;i++){const l=xs[i+1]-xs[i],l2=l*l,ids=[2*i,2*i+1,2*i+2,2*i+3],k=[[12,6*l,-12,6*l],[6*l,4*l2,-6*l,2*l2],[-12,-6*l,12,-6*l],[6*l,2*l2,-6*l,4*l2]],f=[q*l/2,q*l2/12,q*l/2,-q*l2/12];ids.forEach((a,j)=>{F[a]+=f[j];ids.forEach((b,m)=>K[a][b]+=k[j][m]/l**3);});}
 if(load==='point')for(const p of loads)F[2*xs.indexOf(p.x)]+=p.w;
 const locked=new Set();supports.forEach(s=>{const i=2*xs.indexOf(s.x);locked.add(i);if(s.type==='fixed')locked.add(i+1);});const free=Array.from({length:n},(_,i)=>i).filter(i=>!locked.has(i)),scales=free.map(i=>Math.sqrt(K[i][i])),A=free.map((i,a)=>[...free.map((j,b)=>K[i][j]/(scales[a]*scales[b])),F[i]/scales[a]]),m=free.length;
 for(let k=0;k<m;k++){let pivot=k;for(let i=k+1;i<m;i++)if(Math.abs(A[i][k])>Math.abs(A[pivot][k]))pivot=i;if(Math.abs(A[pivot][k])<1e-13)throw Error('지지 조건이 불안정하거나 너무 가까워요.');[A[k],A[pivot]]=[A[pivot],A[k]];for(let i=k+1;i<m;i++){const v=A[i][k]/A[k][k];for(let j=k;j<=m;j++)A[i][j]-=v*A[k][j];}}
 const z=Array(m).fill(0),d=Array(n).fill(0);for(let i=m-1;i>=0;i--){z[i]=(A[i][m]-A[i].slice(i+1,m).reduce((sum,v,j)=>sum+v*z[i+1+j],0))/A[i][i];d[free[i]]=z[i]/scales[i];}
 const reactions=supports.map(s=>{const i=2*xs.indexOf(s.x);return {...s,r:F[i]-K[i].reduce((sum,k,j)=>sum+k*d[j],0)};});
 const elements=[];let cd=0,cM=0,peak=0,top=false;for(let i=0;i<xs.length-1;i++){const a=xs[i],l=xs[i+1]-a,[w0,t0,w1,t1]=d.slice(2*i,2*i+4),bubble=q*l**4/24,p=[w0,l*t0,3*(w1-w0)-l*(2*t0+t1)+bubble,2*(w0-w1)+l*(t0+t1)-2*bubble,bubble],mp=pd(pd(p)).map(c=>-c/l**2);for(const t of [0,1,...roots01(pd(p))])cd=Math.max(cd,Math.abs(pv(p,t)));for(const t of [0,1,...roots01(pd(mp))]){const v=pv(mp,t);if(Math.abs(v)>cM){cM=Math.abs(v);peak=a+t*l;top=v<0;}}elements.push({a,l,p,mp});}
 if(load==='point'&&loads.every(p=>supports.some(s=>s.x===p.x))){cd=0;cM=0;}
 const evalAt=(u,field)=>{const e=elements.find(e=>u<=e.a+e.l+1e-12)||elements.at(-1);return pv(e[field],Math.max(0,Math.min(1,(u-e.a)/e.l)));};const result={cM,cd,peak,top,supports,reactions,uplift:reactions.some(s=>s.type==='simple'&&s.r< -1e-7),deflection:u=>cd?evalAt(u,'p'):0,moment:u=>cM?evalAt(u,'mp'):0};if(femCache.size>80)femCache.clear();femCache.set(key,result);return result;
}

function normalizedPoints(env,support){
  const list=(env.objects||[]).filter(p=>p.kg>0), sum=list.reduce((a,p)=>a+p.kg,0);
  if(!sum)return [{x:pointPosition(support,env),w:1}];
  const byX=new Map();for(const p of list)byX.set(p.x,(byX.get(p.x)||0)+p.kg/sum);
  return [...byX].sort((a,b)=>a[0]-b[0]).map(([x,w])=>({x,w}));
}
function modelSupports(support,env){return support===CUSTOM?env.supports:support==='외팔보'?[{x:0,type:'fixed'}]:[{x:0,type:support==='양단 고정보'?'fixed':'simple'},{x:1,type:support==='양단 고정보'?'fixed':'simple'}];}
function multiMode(env){return env.load==='point' && (env.objects?.length||0)>1;}
function beamFor(support,env){return support===CUSTOM||multiMode(env)?solveBeam(modelSupports(support,env),env.load||'point',pointPosition(support,env),multiMode(env)?normalizedPoints(env,support):null):null;}
// 받침 사이 경간마다 허용 처짐: 받침 사이 = 경간/240, 받침 밖으로 튀어나온 부분 = 2×길이/240
function spanCheck(fem) {
  if (fem._span) return fem._span;
  const xs = fem.supports.map(s => s.x).sort((a, b) => a - b);
  const cuts = [...new Set([0, ...xs, 1])].sort((a, b) => a - b);
  let gov = null;
  for (let i = 0; i < cuts.length - 1; i++) {
    const a = cuts[i], c = cuts[i + 1], len = c - a;
    if (len < 1e-9) continue;
    const overhang = c <= xs[0] + 1e-12 || a >= xs[xs.length - 1] - 1e-12;
    const allow = (overhang ? 2 * len : len) / N_DEF;
    let cd = 0;
    for (let k = 0; k <= 80; k++) cd = Math.max(cd, Math.abs(fem.deflection(a + len * k / 80)));
    const ratio = cd / allow;
    if (!gov || ratio > gov.ratio) gov = { a, c, len, overhang, allow, cd, ratio };
  }
  fem._span = gov || { allow: 1 / N_DEF, cd: fem.cd, ratio: fem.cd * N_DEF, len: 1, overhang: false };
  return fem._span;
}
// 폭 방향 편심 → 비틀림 근사 (얇은 직사각형 판 Saint-Venant 비틀림, τ = t / (α b h²))
function torsionMax(objects, P, b, support) {
  const sum = objects.reduce((a, o) => a + (o.kg > 0 ? o.kg : 0), 0);
  if (!sum) return 0;
  const Ts = objects.filter(o => o.kg > 0).map(o => ({ a: o.x, T: P * (o.kg / sum) * (o.y - 0.5) * b }));
  if (Ts.every(o => Math.abs(o.T) < 1e-12)) return 0;
  if (support === "외팔보") return Math.abs(Ts.reduce((s, o) => s + o.T, 0));
  if (support === CUSTOM) return Ts.reduce((s, o) => s + Math.abs(o.T), 0);
  const TA = Ts.reduce((s, o) => s + o.T * (1 - o.a), 0);
  let t = TA, tmax = Math.abs(TA);
  for (const o of [...Ts].sort((p, q) => p.a - q.a)) { t -= o.T; tmax = Math.max(tmax, Math.abs(t)); }
  return tmax;
}

function analyze(theta, P, b, h, L, support = "단순보", props = propsOf("pine_kr"), env = ENV0) {
  const load = env.load === "uniform" ? "uniform" : "point";
  const px = pointPosition(support,env), py = Math.max(0,Math.min(1,env.py ?? 0.5));
  const fem = beamFor(support,env);
  const objects=load==='point'?(env.objects||[{x:px,y:py,kg:P/9.81}]):[];
  const c = fem || (load === "uniform" ? SUPPORTS_UNIFORM[support] : pointFactors(px,support));
  const noBend = c.cM === 0 && c.cd === 0;
  const Einst = hankinson(props.E0, props.E90, theta) * moistFactor(env.mc, MC_RATE_E);
  const finst = hankinson(props.f0, props.f90, theta) * moistFactor(env.mc, MC_RATE_F);
  const creep = creepFactor(env.t, kdefOf(env)), dol = dolFactor(env.t);
  const E = Einst / creep, f = finst * dol;
  const S = b * h * h / 6, I = b * h * h * h / 12;
  const sigmaPerN = c.cM * L / S;
  const span = fem && !(c.cM === 0 && c.cd === 0) ? spanCheck(fem) : null;
  const deltaPerN = (span ? span.cd : c.cd) * L * L * L / (E * I);
  const deltaAllow = span ? span.allow * L : (support === "외팔보" ? 2 * L : L) / N_DEF;
  const fv0 = props.fv0 || 0, fvinst = fv0 * finst / props.f0, fv = fvinst * dol;
  const alphaT = (1 / 3) * (1 - 0.63 * Math.min(h, b) / Math.max(h, b));
  const tor1 = load === "point" && fv0 > 0 ? torsionMax(objects, 1, b, support) : 0;
  const tauPerN = tor1 / (alphaT * Math.max(h, b) * Math.min(h, b) ** 2);
  const limits = {
    "탄성 한계": EL_RATIO * f / sigmaPerN,
    "허용 처짐": deltaAllow / deltaPerN,
    "안전율": (f / SF) / sigmaPerN,
  };
  if (tauPerN > 0) limits["비틀림(근사)"] = EL_RATIO * fv / tauPerN;
  let governing = null;
  for (const key in limits) if (governing === null || limits[key] < limits[governing]) governing = key;
  const Pel = limits["탄성 한계"], Pu = f / sigmaPerN, k = 1 / deltaPerN;
  const dMid = noBend ? 0 : (fem || P <= Pel) ? P / k : Pel / k + (P - Pel) / (POST_STIFF * k);
  return { theta, P, b, h, L, support, load, px, py, objects, fem, uplift:!!(P>0 && fem?.uplift), noBend, eccentric:false, offcenter:load === "point" && objects.some(p=>p.kg>0&&Math.abs(p.y-0.5)>1e-9), tauTor: P * tauPerN, fv, fvinst, spanGov: span, E, f, S, I, sigma: P * sigmaPerN, dMid, deltaAllow,
           limits, governing, Pallow: limits[governing], Pel, Pu, k,
           Einst, finst, creep, dol, tFail: timeToFailure(P * sigmaPerN / finst) };
}

function requiredH(theta, P, b, L, support = "단순보", props = propsOf("pine_kr"), env = ENV0) {
  if (P <= 0) return 0;
  const beam=beamFor(support,env);if(beam?beam.cM===0:(env.load!=="uniform"&&pointFactors(pointPosition(support,env),support).cM===0))return 0;
  let lo = 1.0, hi = 1000.0;
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2;
    if (analyze(theta, P, b, mid, L, support, props, env).Pallow >= P) hi = mid; else lo = mid;
  }
  return hi;
}

function shape(x, L, support = "단순보", load = "point", a = support === "외팔보" ? 1 : 0.5) {   // 처짐 모양 (최대 = 1)
  if (load === "uniform") {
    if (support === "외팔보") return x * x * (6 * L * L - 4 * L * x + x * x) / (3 * L ** 4);
    if (support === "양단 고정보") return 16 * x * x * (L - x) * (L - x) / L ** 4;
    return 16 * x * (L ** 3 - 2 * L * x * x + x ** 3) / (5 * L ** 4);
  }
  const c=pointFactors(a,support).cd;
  return c>0 ? pointDeflection(x/L,a,support)/c : 0;
}
function momentRatio(x, L, support = "단순보", load = "point", a = support === "외팔보" ? 1 : 0.5) {   // |M(x)| / M_max
  if (load === "uniform") {
    if (support === "외팔보") return (L - x) * (L - x) / (L * L);
    if (support === "양단 고정보") return Math.abs(6 * x * (L - x) / (L * L) - 1);
    return 4 * x * (L - x) / (L * L);
  }
  const c=pointFactors(a,support).cM;
  return c>0 ? Math.abs(pointMoment(x/L,a,support))/c : 0;
}
function linspace(a, b, n) {
  const out = [];
  for (let i = 0; i < n; i++) out.push(n === 1 ? a : a + (b - a) * i / (n - 1));
  return out;
}

// ── 3D 선반 (p09) ─────────────────────────────────────────────
const COLORSCALE = [[0, "#2e7d32"], [0.6, "#f2b134"], [1.0, "#c62828"]];

function boxTrace(x0, x1, y0, y1, z0, z1, color) {
  return { type: "mesh3d",
    x: [x0, x1, x1, x0, x0, x1, x1, x0], y: [y0, y0, y1, y1, y0, y0, y1, y1],
    z: [z0, z0, z0, z0, z1, z1, z1, z1],
    i: [0, 0, 4, 4, 0, 0, 1, 1, 2, 2, 3, 3], j: [1, 2, 5, 6, 1, 5, 2, 6, 3, 7, 0, 4],
    k: [2, 3, 6, 7, 5, 4, 6, 5, 7, 6, 4, 7],
    color, flatshading: true, hoverinfo: "skip", showscale: false };
}

function visSag(r, exag) { return Math.min(exag * r.dMid, 0.35 * r.L); }   // 그림용 최대 처짐
const sagAt = (r, exag, x) => visSag(r, exag) * (r.fem ? (r.fem.cd ? r.fem.deflection(x/r.L)/r.fem.cd : 0) : shape(x, r.L, r.support, r.load, r.px));

function beamTrace(r, exag, n = 81) {
  const { L, b, h } = r;
  const corners = [[-b / 2, -h / 2], [b / 2, -h / 2], [b / 2, h / 2], [-b / 2, h / 2]];
  const X = [], Y = [], Z = [], C = [];
  const stations = r.fem ? [...new Set([...linspace(0,L,n),...r.fem.supports.map(s=>s.x*L),r.fem.peak*L,...r.objects.map(p=>p.x*L)])].sort((a,b)=>a-b) : linspace(0,L,n);
  n=stations.length;
  for (const xi of stations) {
    const wi = sagAt(r, exag, xi);
    const ci = (r.sigma / r.f) * (r.fem ? (r.fem.cM ? Math.abs(r.fem.moment(xi/L))/r.fem.cM : 0) : momentRatio(xi, L, r.support, r.load, r.px));
    for (const [yc, zc] of corners) { X.push(xi); Y.push(yc); Z.push(zc - wi); C.push(ci); }
  }
  const I = [], J = [], K = [];
  const v = (s, k) => 4 * s + k;
  for (let s = 0; s < n - 1; s++) {
    for (let k = 0; k < 4; k++) {
      const k1 = (k + 1) % 4;
      const a = v(s, k), b_ = v(s + 1, k), c = v(s + 1, k1), d = v(s, k1);
      I.push(a, a); J.push(b_, c); K.push(c, d);
    }
  }
  for (const s of [0, n - 1]) { I.push(v(s, 0), v(s, 0)); J.push(v(s, 1), v(s, 2)); K.push(v(s, 2), v(s, 3)); }
  return { type: "mesh3d", x: X, y: Y, z: Z, i: I, j: J, k: K, intensity: C, cmin: 0, cmax: 1,
    colorscale: COLORSCALE, flatshading: true, hoverinfo: "skip",
    colorbar: { title: { text: "응력/강도", side: "left" }, tickvals: [0, 0.6, 1.0],
                ticktext: ["0", "0.6 탄성 한계", "1.0 파괴"], orientation: "h",
                x: 0.5, xanchor: "center", y: 0.0, yanchor: "top", len: 0.7, thickness: 14 } };
}

function grainTrace(r, exag, face, spacing = 11.0) {
  const { L, b, h } = r, th = r.theta * Math.PI / 180;
  const d = [Math.cos(th), Math.sin(th)], nrm = [-Math.sin(th), Math.cos(th)];
  const offs = [[0, -b / 2], [L, -b / 2], [L, b / 2], [0, b / 2]].map(p => p[0] * nrm[0] + p[1] * nrm[1]);
  const omin = Math.min(...offs), omax = Math.max(...offs);
  const X = [], Y = [], Z = [];
  for (let c = omin + spacing / 2; c < omax; c += spacing) {
    const p0 = [c * nrm[0], c * nrm[1]];
    let lo = -1e9, hi = 1e9;
    for (const [ax, a0, a1] of [[0, 0, L], [1, -b / 2, b / 2]]) {
      if (Math.abs(d[ax]) < 1e-12) {
        if (!(a0 <= p0[ax] && p0[ax] <= a1)) { lo = 1; hi = 0; }
        continue;
      }
      const s1 = (a0 - p0[ax]) / d[ax], s2 = (a1 - p0[ax]) / d[ax];
      lo = Math.max(lo, Math.min(s1, s2)); hi = Math.min(hi, Math.max(s1, s2));
    }
    if (hi <= lo) continue;
    for (const s of linspace(lo, hi, 40)) {
      const px = p0[0] + s * d[0], py = p0[1] + s * d[1];
      X.push(px); Y.push(py); Z.push(face * (h / 2 + 0.6) - sagAt(r, exag, px));
    }
    X.push(null); Y.push(null); Z.push(null);
  }
  return { type: "scatter3d", x: X, y: Y, z: Z, mode: "lines", hoverinfo: "skip", showlegend: false,
           line: { color: "rgba(80,50,30,0.55)", width: 2 } };
}

function makeRng(seed) {             // 매번 같은 모양이 나오도록 고정된 난수
  let a = seed >>> 0;
  const uni = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  return (sd) => { const u = Math.max(uni(), 1e-12), w = uni();
    return sd * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * w); };
}

const crackLine = (x, y, z, w) => ({ type: "scatter3d", x, y, z, mode: "lines", hoverinfo: "skip",
                                     showlegend: false, line: { color: "#4a0000", width: w } });

// 균열(개념적): 모멘트가 가장 큰 곳의 인장면에서 결 방향으로 갈라지는 선
//  단순보·양단 고정보(가운데 하중) → 가운데 아랫면 / 외팔보·양단 고정보(고른 하중) → 받침 쪽 윗면
const topCrack = (support, load, a=0.5) => load === "uniform" ? support !== "단순보" : pointFactors(a,support).top;
function crackTraces(r, exag, seed = 3) {
  const normal = makeRng(seed);
  const { L, b, h } = r, th = r.theta * Math.PI / 180;
  const d = r.theta >= 10 ? [Math.cos(th), Math.sin(th)] : [0.0, 1.0];
  let px, py, pz, xe, ye, side;
  const peak = r.load === "point" ? pointFactors(r.px,r.support).peak * L : (topCrack(r.support,r.load,r.px) ? 0 : L/2);
  const clampX = x => Math.max(0,Math.min(L,x));
  if (topCrack(r.support, r.load, r.px)) {
    const sMax = Math.min(b / Math.max(Math.abs(d[1]), 1e-9), (0.6 * L - 3) / Math.max(d[0], 1e-9));
    const s = linspace(0, sMax, 25);
    const jit = s.map(() => normal(2.0)); jit[0] = 0;
    px = s.map((si, i) => clampX(peak + (peak>L/2?-1:1)*(3 + si*d[0] - jit[i]*d[1])));
    py = s.map((si, i) => -b / 2 + si * d[1] + jit[i] * d[0]);
    pz = px.map(x => h / 2 + 1.0 - sagAt(r, exag, x));
    xe = px[0]; ye = -b / 2 - 1.0; side = -1;     // 앞 옆면을 따라 위에서 아래로
  } else {
    const sEdge = (b / 2) / Math.max(Math.abs(d[1]), 1e-9);
    const s = linspace(-sEdge, sEdge, 25);
    const jit = s.map(() => normal(2.0)); jit[0] = 0; jit[jit.length - 1] = 0;
    px = s.map((si, i) => clampX(peak + si * d[0] - jit[i] * d[1]));
    py = s.map((si, i) => si * d[1] + jit[i] * d[0]);
    pz = px.map(x => -h / 2 - 1.0 - sagAt(r, exag, x));
    xe = px[0]; ye = -b / 2 - 1.0; side = +1;     // 앞 옆면을 따라 아래에서 위로
  }
  const traces = [crackLine(px, py, pz, 14)];
  const zz = linspace(-side * h / 2, side * h * 0.35, 12);
  let cum = 0;
  const xx = zz.map(z => { cum += normal(1.5); return clampX(xe + Math.abs(cum) + Math.abs(z + side * h / 2) * 0.35); });
  traces.push(crackLine(xx, zz.map(() => ye), zz.map((z, i) => z - sagAt(r, exag, xx[i])), 11));
  return traces;
}

function arrowTraces(r, exag, length = 170) {
  if (r.load === "uniform") {                          // 고르게: 작은 화살표 여러 개 + 위를 잇는 선
    const n = 7, xs = linspace(r.L * 0.08, r.L * 0.92, n), len = 90, out = [];
    const tops = xs.map(x => r.h / 2 - sagAt(r, exag, x));
    out.push({ type: "scatter3d", x: xs, y: xs.map(() => 0), z: tops.map(z => z + len), mode: "lines",
               line: { color: "#1565c0", width: 6 }, hoverinfo: "skip", showlegend: false });
    xs.forEach((x, i) => out.push({ type: "scatter3d", x: [x, x], y: [0, 0], z: [tops[i] + len, tops[i] + 22], mode: "lines",
               line: { color: "#1565c0", width: 6 }, hoverinfo: "skip", showlegend: false }));
    xs.forEach((x, i) => out.push({ type: "cone", x: [x], y: [0], z: [tops[i] + 3], u: [0], v: [0], w: [-1],
               sizemode: "absolute", sizeref: 22, anchor: "tip",
               colorscale: [[0, "#1565c0"], [1, "#1565c0"]], showscale: false, hoverinfo: "skip" }));
    return out;
  }
  return r.objects.filter(p=>p.kg>0).flatMap(p=>{
  const x = r.L * p.x, y = r.b * (p.y - 0.5);
  const zTop = r.h / 2 - sagAt(r, exag, x);
  return [
    { type: "scatter3d", x: [x, x], y: [y, y], z: [zTop + length, zTop + 30], mode: "lines",
      line: { color: "#1565c0", width: 10 }, hoverinfo: "skip", showlegend: false },
    { type: "cone", x: [x], y: [y], z: [zTop + 4], u: [0], v: [0], w: [-1], sizemode: "absolute",
      sizeref: 34, anchor: "tip", colorscale: [[0, "#1565c0"], [1, "#1565c0"]],
      showscale: false, hoverinfo: "skip" },
  ];});
}

const EYE_ABOVE = { x: 0.25, y: -1.05, z: 0.40 };
const EYE_BELOW = { x: 0.12, y: -0.92, z: -0.80 };
const EYE_WALL = { x: 1.05, y: -1.15, z: 0.65 };    // 외팔보: 벽을 왼쪽에 두고 앞·오른쪽 위에서
const scaleEye = (e, k) => ({ x: e.x * k, y: e.y * k, z: e.z * k });

function makeShelf(theta, P, b, h, L, exag, support = "단순보", props = propsOf("pine_kr"),
                   eyeScale = 1, env = ENV0, legs = 300) {
  const r = analyze(theta, P, b, h, L, support, props, env);
  const cracked = r.sigma >= r.f - 1e-9;
  const data = [beamTrace(r, exag), grainTrace(r, exag, +1), grainTrace(r, exag, -1)];
  let xr, yr, zTopFrame, zBotFrame;
  if (support===CUSTOM) {zBotFrame=-h/2-legs;zTopFrame=h/2+120;for(const s of r.fem.supports){const x=s.x*L,tk=Math.min(18,L*.025);data.push(boxTrace(x-tk/2,x+tk/2,-b/2,b/2,zBotFrame,-h/2,s.type==='fixed'?'#5d4037':'#8d6e63'));if(s.type==='fixed')data.push(boxTrace(x-tk/2,x+tk/2,-b/2,b/2,h/2,h/2+65,'#5d4037'));}xr=[-40,L+40];yr=[-b/2-40,b/2+40];
  } else if (support === "외팔보") {                          // 벽 하나에 한쪽만 박힌 선반
    const wy = b / 2 + 60;
    zBotFrame = -h / 2 - 160; zTopFrame = h / 2 + 200;
    data.push(boxTrace(-30, 0, -wy, wy, zBotFrame, zTopFrame, "#bcaaa4"));
    xr = [-60, L + 60]; yr = [-wy - 20, wy + 20];
  } else {                                             // 옆판 2장 (양단 고정보는 짙은 색)
    const col = support === "양단 고정보" ? "#5d4037" : "#8d6e63";
    const tk = support === "양단 고정보" ? 30 : 18;
    zBotFrame = -h / 2 - legs; zTopFrame = h / 2 + 120;
    for (const [x0, x1] of [[-tk, 0], [L, L + tk]]) data.push(boxTrace(x0, x1, -b / 2, b / 2, zBotFrame, zTopFrame, col));
    xr = [-40, L + 40]; yr = [-b / 2 - 40, b / 2 + 40];
  }
  data.push(...arrowTraces(r, exag));
  if (cracked && !r.fem) data.push(...crackTraces(r, exag));

  const zr = [Math.min(zBotFrame, -h / 2 - visSag(r, exag)) - 10, Math.max(h / 2 + 190 + (r.fem ? visSag(r,exag):0), zTopFrame + 10)];
  const span = xr[1] - xr[0];
  const hide = { visible: false };
  const below = cracked && !r.fem && !topCrack(support, r.load, r.px);   // 윗면 균열은 위에서 봄
  const layout = {
    margin: { l: 0, r: 0, t: 0, b: 44 }, paper_bgcolor: "white",
    scene: { xaxis: { range: xr, ...hide }, yaxis: { range: yr, ...hide }, zaxis: { range: zr, ...hide },
             aspectmode: "manual",
             aspectratio: { x: 1, y: (yr[1] - yr[0]) / span, z: (zr[1] - zr[0]) / span },
             camera: { eye: scaleEye(support === "외팔보" ? EYE_WALL : below ? EYE_BELOW : EYE_ABOVE, eyeScale) },
             // 같은 상태에서는 마우스로 돌려 놓은 시점을 유지하고, 균열·보 종류·창 크기가 바뀌면 다시 맞춤
             uirevision: support + (below ? "below" : "above") + eyeScale.toFixed(1) },
  };
  return { data, layout, r, cracked, below, capped: exag * r.dMid > 0.35 * L };
}

// ── 치수 지도 (p10) ───────────────────────────────────────────
const TICKS = [5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000];

function makeSizeMap(P, thetaNow, hNow, b, L, support = "단순보", props = propsOf("pine_kr"), env = ENV0, hRange = [10, 60]) {
  const ths = linspace(0, 90, 91), hs = linspace(hRange[0], hRange[1], hRange[1] - hRange[0] + 1);
  const logZ = hs.map(hh => ths.map(t => Math.log10(Math.min(5000,analyze(t, P, b, hh, L, support, props, env).Pallow))));
  const pNow = analyze(thetaNow, P, b, hNow, L, support, props, env).Pallow;
  const noBend = !Number.isFinite(pNow);
  const hNeed = requiredH(thetaNow, P, b, L, support, props, env);
  const hNeed0 = requiredH(0, P, b, L, support, props, env);
  const inRange = y => y >= hRange[0] && y <= hRange[1];
  const side = thetaNow > 55 ? -1 : 1;                   // 오른쪽 끝이면 이름표를 왼쪽으로

  const data = [
    { type: "heatmap", x: ths, y: hs, z: logZ, zmin: Math.log10(TICKS[0]), zmax: Math.log10(TICKS[TICKS.length - 1]),
      colorscale: [[0, "#c62828"], [0.45, "#f2b134"], [0.62, "#c8d96f"], [1, "#2e7d32"]],
      colorbar: { title: { text: "최대 허용하중<br> " }, tickvals: TICKS.map(t => Math.log10(t)),
                  ticktext: TICKS.map(t => t.toLocaleString("en-US") + " N"), thickness: 16 },
      hovertemplate: "결 %{x}°, 두께 %{y} mm<extra></extra>" },
    { type: "contour", x: ths, y: hs, z: logZ, showscale: false, hoverinfo: "skip",
      contours: { start: Math.log10(P), end: Math.log10(P), size: 1, coloring: "none" },
      line: { color: "#111", width: 4 } },
    { type: "scatter", x: [thetaNow], y: [hNow], mode: "markers", hoverinfo: "skip",
      marker: { symbol: "star", size: 26, color: "white", line: { color: "#111", width: 2 } } },
  ];
  if(noBend) data.splice(1,1); // 휨이 없는 위치에는 경계선 없음
  // 별표(현재)와 마름모(필요)가 가까우면 이름표를 위아래로 갈라 겹치지 않게
  const close = inRange(hNeed) && Math.abs(hNow - hNeed) < 12;
  const curAy = close ? (hNow >= hNeed ? -48 : 48) : (hNow < 20 ? -45 : 40);
  const needAy = close ? (hNow >= hNeed ? 14 : -14) : (hNeed > 54 ? 30 : -25);
  const annotations = [
    { x: thetaNow, y: hNow, ax: 95 * side, ay: curAy, bgcolor: "rgba(255,255,255,0.88)",
      text: `<b>현재</b> 두께 ${hNow.toFixed(0)} mm<br>${noBend ? "휨 한계 산정 불가" : `허용 ${pNow.toFixed(0)} N vs 하중 ${P.toFixed(0)} N`}` },
  ];
  if (inRange(hNeed)) {
    data.push({ type: "scatter", x: [thetaNow], y: [hNeed], mode: "markers", hoverinfo: "skip",
                marker: { symbol: "diamond", size: 16, color: "white", line: { color: "#111", width: 2 } } });
    annotations.push({ x: thetaNow, y: hNeed, ax: (close ? 135 : 110) * side, ay: needAy, bgcolor: "rgba(255,255,255,0.88)",
                       text: `<b>필요</b> 두께 약 ${hNeed.toFixed(0)} mm` });
  }
  // 경계선 이름표: 별표·마름모와 겹치지 않는 쪽에, 선보다 위에
  const leftSide = thetaNow > 45 && thetaNow < 80;
  const xLabel = leftSide ? 5 : 88;
  const hLine = requiredH(xLabel, P, b, L, support, props, env);
  const yLabel = hLine + 0.06 * (hRange[1] - hRange[0]);
  if (inRange(hLine) && yLabel < hRange[1] - 1)
    annotations.push({ x: xLabel, y: yLabel, showarrow: false, xanchor: leftSide ? "left" : "right", bgcolor: "rgba(255,255,255,0.8)",
                       text: `${P.toFixed(0)} N 경계선 (선 위쪽 = 버팀)` });
  const layout = {
    margin: { l: 70, r: 10, t: 10, b: 55 }, showlegend: false, paper_bgcolor: "white",
    xaxis: { title: { text: "결 각도 (°)" }, tickvals: [0, 15, 30, 45, 60, 75, 90], range: [0, 90] },
    yaxis: { title: { text: "두께 h (mm, 하중 방향)" }, range: hRange },
    annotations,
  };
  return { data, layout, s: { pNow, hNeed, hNeed0 } };
}

if (typeof module !== "undefined") module.exports = { kdefFor, spanCheck, torsionMax, solveBeam, supportError, CUSTOM, pointFactors, pointMoment, pointDeflection, shape, momentRatio, SUPPORTS_UNIFORM, topCrack, SPECIES, SUPPORTS, F90_RATIO, ENVS, YEAR, propsOf, analyze, requiredH, makeShelf, makeSizeMap, timeToFailure, usableLife };

// ── 사진으로 나뭇결 각도 추정 ─────────────────────────────────
// 밝기 변화(기울기)가 가장 큰 방향을 사진 전체에서 모아(구조 텐서) 그 직각을 결 방향으로 봄.
// 사진의 가로 방향 = 부재 길이 방향이라고 가정. 결과 θ는 0°(길이 방향과 나란함) ~ 90°(직각).
// 신뢰도(0~1) = 결 방향이 사진 전체에서 얼마나 한 방향으로 일정한지.
function estimateGrain(gray, w, h, crop = 0.8) {
  let a = Float64Array.from(gray);
  for (let pass = 0; pass < 2; pass++) {                 // 3×3 평균 흐림 두 번 (잡티 줄이기)
    const out = new Float64Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      let s = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const yy = Math.min(h - 1, Math.max(0, y + dy)), xx = Math.min(w - 1, Math.max(0, x + dx));
        s += a[yy * w + xx];
      }
      out[y * w + x] = s / 9;
    }
    a = out;
  }
  const my = Math.floor(h * (1 - crop) / 2) + 1, mx = Math.floor(w * (1 - crop) / 2) + 1;
  let Jxx = 0, Jyy = 0, Jxy = 0;
  const p = (x, y) => a[y * w + x];
  for (let y = Math.max(1, my); y < Math.min(h - 1, h - my); y++) {
    for (let x = Math.max(1, mx); x < Math.min(w - 1, w - mx); x++) {
      const gx = (p(x + 1, y - 1) + 2 * p(x + 1, y) + p(x + 1, y + 1)) - (p(x - 1, y - 1) + 2 * p(x - 1, y) + p(x - 1, y + 1));
      const gy = (p(x - 1, y + 1) + 2 * p(x, y + 1) + p(x + 1, y + 1)) - (p(x - 1, y - 1) + 2 * p(x, y - 1) + p(x + 1, y - 1));
      Jxx += gx * gx; Jyy += gy * gy; Jxy += gx * gy;
    }
  }
  const tr = Jxx + Jyy;
  if (!(tr > 0)) return { theta: 0, dir: 0, coh: 0 };
  const phi = 0.5 * Math.atan2(2 * Jxy, Jxx - Jyy);      // 밝기 변화 방향 (사진 좌표, y 아래로)
  const coh = Math.sqrt((Jxx - Jyy) ** 2 + 4 * Jxy * Jxy) / tr;
  const grain = phi + Math.PI / 2;                        // 결은 그 직각
  const dir = (((-grain * 180 / Math.PI) % 180) + 180) % 180;   // y 위로 바꾼 결 방향 0~180°
  const theta = dir > 90 ? 180 - dir : dir;
  return { theta, dir, coh };
}

if (typeof module !== "undefined") module.exports.estimateGrain = estimateGrain;
