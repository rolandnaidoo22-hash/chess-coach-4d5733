/* v89: the home screen in black and gold. home.js still owns modes, tiles and the More list; its paint() hands #hsG to CRH89.paint.
   Everything shown here is real app data: Chess.com rating (rating68), reviewed games (PatternStore), puzzles (lpz), Learn the basics,
   training days (daily.v1) and the puzzle of the day (v42). No images, no web fonts: the art is inline SVG built from the app's own pieces. */
(function(){
"use strict"; if(window.CRH89) return;
const $=id=>document.getElementById(id), B=document.body;
const LG=(k,d)=>{ try{ const v=localStorage.getItem(k); return v==null?d:JSON.parse(v); }catch(e){ return d; } };
const CSS=`
body.hs-home{background:#0b0a08;color:#ece6d6}
body.hs-home #hs .hsT>h1{display:none}
body.hs-home .wrap{padding-bottom:calc(76px + env(safe-area-inset-bottom))}
body.hs-home .hsT{min-height:0}
body.hs-home .hsGrow{display:none}
.h89{--gold:#d8b25a;--gold2:#f1d48a;--ink:#ece6d6;--mute:#a49c8a;--card:#15130f;--line:#2c271e;color:var(--ink);display:grid;gap:14px;grid-template-columns:minmax(0,1fr)}
.h89 *{box-sizing:border-box}
.h89 button{font:inherit;color:inherit;cursor:pointer}
.h89top{display:flex;align-items:center;gap:10px;min-height:44px}
.h89brand{flex:1;display:flex;align-items:center;gap:8px;font-weight:800;font-size:14px;letter-spacing:.02em;color:var(--gold)}
.h89brand img{width:26px;height:26px;border-radius:7px}
.h89ic{width:44px;height:44px;border-radius:50%;border:1px solid var(--line);background:#14120e;display:flex;align-items:center;justify-content:center;padding:0;color:var(--gold)}
.h89ic svg{width:21px;height:21px}
.h89hero{position:relative;overflow:hidden;border-radius:22px;padding:18px 16px 20px;background:radial-gradient(120% 90% at 85% 30%,#2a2214 0%,#12100c 55%,#0b0a08 100%);border:1px solid var(--line);min-height:300px}
.h89hi{margin:0 0 6px;font-size:13px;color:var(--mute);position:relative;z-index:1}
.h89hi b{color:var(--gold);font-weight:700}
.h89h{font-family:Georgia,"Iowan Old Style","Times New Roman",serif;font-weight:700;font-size:34px;line-height:1.08;letter-spacing:-.01em;margin:0 0 10px;max-width:60%;position:relative;z-index:1;color:#f6f0e2}
.h89h em{font-style:normal;color:var(--gold)}
.h89sub{margin:0 0 16px;font-size:14px;line-height:1.45;color:#c9c1ae;max-width:58%;position:relative;z-index:1}
.h89cta{display:flex;flex-wrap:wrap;gap:10px;align-items:center;position:relative;z-index:1}
.h89play{min-height:48px;padding:0 22px;border-radius:999px;border:none;background:linear-gradient(135deg,#f1d48a,#c99a3d);color:#1a1407!important;font-weight:800!important;font-size:16px;display:inline-flex;align-items:center;gap:10px;box-shadow:0 6px 20px rgba(216,178,90,.25)}
.h89alt{min-height:48px;padding:0 16px;border-radius:999px;border:1px solid #5a4a2a;background:rgba(0,0,0,.35);color:var(--gold2)!important;font-weight:700!important;font-size:14px}
.h89plan{display:block;margin:12px 0 0;padding:6px 0;border:none;background:none;color:var(--mute)!important;font-size:13px;text-decoration:underline;text-underline-offset:3px;position:relative;z-index:1;min-height:32px}
.h89art{position:absolute;right:-18px;top:28px;width:52%;max-width:300px;aspect-ratio:1;pointer-events:none}
.h89art svg{width:100%;height:100%;display:block}
.h89q{position:relative;overflow:hidden;border-radius:18px;background:var(--card);border:1px solid var(--line);padding:16px 16px 14px;min-height:150px}
.h89q .mk{font-family:Georgia,serif;font-size:44px;line-height:.6;color:var(--gold);height:22px}
.h89q blockquote{margin:6px 0 8px;font-family:Georgia,"Times New Roman",serif;font-size:19px;line-height:1.35;color:#f2ecde;max-width:78%;min-height:52px;position:relative;z-index:1}
.h89q cite{font-style:normal;font-size:12.5px;color:var(--mute);position:relative;z-index:1}
.h89q .bd{position:absolute;right:-10px;bottom:-10px;width:130px;height:130px;opacity:.45}
.h89dots{display:flex;gap:6px;margin-top:10px;position:relative;z-index:1}
.h89dots button{width:24px;height:24px;border:none;background:none;padding:0;display:flex;align-items:center;justify-content:center}
.h89dots i{display:block;width:6px;height:6px;border-radius:3px;background:#4a4232;transition:width .2s}
.h89dots button.on i{width:22px;background:var(--gold)}
.h89sec{display:flex;justify-content:space-between;align-items:center;gap:8px;margin:4px 2px -4px;font-size:11.5px;letter-spacing:.12em;text-transform:uppercase;font-weight:700;color:var(--mute)}
.h89sec span{letter-spacing:.06em;color:var(--mute);font-variant-numeric:tabular-nums}
.h89prog{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.h89c{border-radius:16px;background:var(--card);border:1px solid var(--line);padding:12px;text-align:left;min-height:0;display:flex;flex-direction:column;gap:2px;width:100%}
.h89c:hover,.h89q:hover{border-color:#4a3f28}
.h89k{font-size:10.5px;letter-spacing:.12em;text-transform:uppercase;color:var(--mute);font-weight:700}
.h89v{font-size:28px;font-weight:700;letter-spacing:-.02em;color:#f6f0e2;font-variant-numeric:tabular-nums;line-height:1.15}
.h89v small{font-size:13px;font-weight:700;margin-left:4px}
.h89v small.up{color:#7fc97f}.h89v small.dn{color:#e08a7a}
.h89s{font-size:12px;color:var(--mute);line-height:1.35}
.h89rate{grid-column:1/-1}
.h89spark{width:100%;height:56px;margin:4px 0 2px;display:block}
.h89ring{align-items:center;text-align:center}
.h89ring svg{width:92px;height:92px;display:block;margin:4px auto 2px}
.h89mini{display:flex;flex-direction:row;align-items:center;gap:10px}
.h89mini svg{width:30px;height:30px;flex:none;color:var(--gold)}
.h89mini .h89v{font-size:20px}
.h89stack{display:grid;gap:10px}
.h89ch{border-radius:18px;background:var(--card);border:1px solid var(--line);padding:12px;display:grid;grid-template-columns:132px 1fr;gap:12px;align-items:center}
.h89bd{width:132px;height:132px;border-radius:8px;overflow:hidden;background:#211d16;display:flex;align-items:center;justify-content:center;color:var(--mute);font-size:12px}
.h89bd svg{width:100%;height:100%;display:block}
.h89ch h3{margin:0 0 3px;font-family:Georgia,"Times New Roman",serif;font-size:19px;font-weight:700;color:#f6f0e2}
.h89ch p{margin:0 0 8px;font-size:12.5px;color:var(--mute);line-height:1.35}
.h89meta{display:flex;gap:14px;margin:0 0 10px;font-size:12px;color:var(--mute)}
.h89meta b{display:block;color:var(--ink);font-size:13px}
.h89bars{display:inline-flex;gap:2px;margin-left:4px;vertical-align:middle}.h89bars i{width:4px;height:10px;border-radius:1px;background:#3a3326}.h89bars i.on{background:var(--gold)}
.h89solve{min-height:44px;padding:0 16px;border-radius:999px;border:1px solid var(--gold);background:transparent;color:var(--gold2)!important;font-weight:700!important;font-size:14px;display:inline-flex;align-items:center;gap:8px}
.h89solve.done{border-color:#3e5a3a;color:#9fd39a!important}
.h89more{display:flex;align-items:center;justify-content:space-between;min-height:52px;border-radius:16px;border:1px solid var(--line);background:var(--card);padding:0 16px;font-weight:800!important;font-size:15px}
.h89more span{color:var(--mute);font-weight:600;font-size:13px}
body.hs-home #hsG .mood64{color:#a49c8a;background:transparent!important;border:none}
body.hs-home #hsG .mood64.warm{background:#17150f!important;border:1px solid;border-color:#2c271e;color:#ece6d6}
body.hs-home #hsG .mood64 a{color:#d8b25a}
/* nav: bottom bar on phones, side rail on wide screens; only on the home screen */
#h89nav{display:none}
body.hs-home #h89nav{display:flex;position:fixed;z-index:30;left:50%;transform:translateX(-50%);bottom:calc(10px + env(safe-area-inset-bottom));width:min(520px,calc(100% - 20px));background:rgba(20,18,14,.94);border:1px solid #2c271e;border-radius:22px;padding:6px;gap:2px;box-shadow:0 10px 30px rgba(0,0,0,.5);-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px)}
#h89nav button{flex:1;min-height:52px;border:none;background:none;border-radius:16px;color:#a49c8a;font:inherit;font-size:11px;font-weight:600;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;cursor:pointer;padding:4px 2px}
#h89nav button svg{width:22px;height:22px}
#h89nav button.on{color:#d8b25a;background:#211c12}
@media(min-width:900px){
 body.hs-home .wrap{padding-left:112px;padding-bottom:24px}
 body.hs-home #h89nav{left:14px;top:14px;bottom:14px;transform:none;width:84px;flex-direction:column;justify-content:flex-start;padding:10px 8px;gap:6px}
 #h89nav button{flex:0 0 auto;min-height:68px;font-size:12px}
 .h89{grid-template-columns:minmax(0,1.15fr) minmax(0,1fr);gap:16px}
 .h89top,.h89hero,.h89sec,.h89prog,.h89more{grid-column:1/-1}
 .h89hero{min-height:340px;padding:34px 32px}
 .h89h{font-size:52px;max-width:56%}
 .h89sub{font-size:16px;max-width:50%}
 .h89art{right:4%;top:6%;width:40%;max-width:330px}
 .h89top{grid-row:1}.h89hero{grid-row:2}.h89q{grid-column:1;grid-row:3;align-self:end;height:calc(100% - 32px)}.h89chw{grid-column:2;grid-row:3}.h89>.h89sec{grid-row:4}.h89prog{grid-row:5;grid-template-columns:1.4fr 1fr 1fr}.h89more{grid-row:6}
 .h89rate{grid-column:auto}
 .h89q blockquote{font-size:22px}
 .h89ch{grid-template-columns:150px 1fr}.h89bd{width:150px;height:150px}
}
@media(max-width:380px){.h89h{font-size:29px}.h89ch{grid-template-columns:110px 1fr}.h89bd{width:110px;height:110px}}
@media(prefers-reduced-motion:reduce){.h89dots i{transition:none}}
`;
/* icons: simple strokes, drawn here so no emoji or font is needed */
const I={
 home:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/></svg>',
 play:'<svg viewBox="0 0 45 45" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 10c10.5 1 16.5 8 16 29H15c0-9 10-6.5 8-21"/><path d="M24 18c.38 2.91-5.55 7.37-8 9-3 2-2.82 4.34-5 4-1.04-.94 1.41-3.04 0-3-1 0 .19 1.23-1 2-1 0-4 1-4-4 0-2 6-12 6-12s1.89-1.9 2-3.5c-.73-.99-.5-2-.5-3 1-1 3 2.5 3 2.5h2s.78-1.99 2.5-3c1 0 1 3 1 3"/></svg>',
 puz:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><path d="M9 4h3a2 2 0 1 1 4 0h3v5a2 2 0 1 0 0 4v6h-5a2 2 0 1 0-4 0H5v-5a2 2 0 1 0 0-4V4z"/></svg>',
 learn:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M2 9l10-5 10 5-10 5z"/><path d="M6 11v5c3 2.5 9 2.5 12 0v-5"/><path d="M22 9v5"/></svg>',
 more:'<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="1.9"/><circle cx="12" cy="12" r="1.9"/><circle cx="19" cy="12" r="1.9"/></svg>',
 gear:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="12" cy="12" r="3.2"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1"/></svg>',
 coach:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><circle cx="12" cy="8" r="3.6"/><path d="M4.5 20c1.2-4 4-6 7.5-6s6.3 2 7.5 6"/></svg>',
 arrow:'<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
 fire:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><path d="M12 3c1 4 5 5.5 5 10a5 5 0 0 1-10 0c0-2.5 1.5-3.5 2-5 .8 1.5 1.6 2 2.5 2C11 8 11 5.5 12 3z"/></svg>',
 book:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><path d="M3 5c3-1 6-1 9 1 3-2 6-2 9-1v14c-3-1-6-1-9 1-3-2-6-2-9-1z"/><path d="M12 6v14"/></svg>'};
/* hero art: the app's own king (cburnett set, see PIECES-LICENSE.txt), outlined in gold, inside a thin ring */
const KING='<path d="M22.5 11.63V6M20 8h5" stroke-linejoin="miter"/><path d="M22.5 25s4.5-7.5 3-10.5c0 0-1-2.5-3-2.5s-3 2.5-3 2.5c-1.5 3 3 10.5 3 10.5" fill="url(#h89f)" stroke-linecap="butt" stroke-linejoin="miter"/><path d="M11.5 37c5.5 3.5 15.5 3.5 21 0v-7s9-4.5 6-10.5c-4-6.5-13.5-3.5-16 4V27v-3.5c-3.5-7.5-13-10.5-16-4-3 6 5 10 5 10V37z" fill="url(#h89f)"/><path d="M11.5 30c5.5-3 15.5-3 21 0m-21 3.5c5.5-3 15.5-3 21 0m-21 3.5c5.5-3 15.5-3 21 0"/>';
const ART=`<svg viewBox="0 0 200 200" aria-hidden="true"><defs><linearGradient id="h89f" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3a3122"/><stop offset=".55" stop-color="#16130d"/><stop offset="1" stop-color="#0b0a08"/></linearGradient>
 <radialGradient id="h89g" cx=".5" cy=".55" r=".5"><stop offset="0" stop-color="#d8b25a" stop-opacity=".28"/><stop offset="1" stop-color="#d8b25a" stop-opacity="0"/></radialGradient></defs>
 <circle cx="100" cy="104" r="96" fill="url(#h89g)"/><circle cx="100" cy="100" r="84" fill="none" stroke="#d8b25a" stroke-opacity=".55" stroke-width="1"/><path d="M30 60a84 84 0 0 1 60-44" fill="none" stroke="#f1d48a" stroke-width="2" stroke-linecap="round"/>
 <ellipse cx="100" cy="176" rx="54" ry="7" fill="#000" opacity=".55"/>
 <g transform="translate(37 32) scale(2.8)" fill="none" fill-rule="evenodd" stroke="#d8b25a" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round">${KING}</g></svg>`;
/* a few well-known chess sayings; one shows at a time and they rotate */
const QUOTES=[["When you see a good move, look for a better one.","Emanuel Lasker"],["Every chess master was once a beginner.","Irving Chernev"],["Tactics flow from a superior position.","Bobby Fischer"],["The pawns are the soul of chess.","François-André Philidor"],["Help your pieces so they can help you.","Paul Morphy"]];
let qi=(new Date().getDate())%QUOTES.length, qTimer=null, cdTimer=null, api=null, pzWait=0;
const reduce=()=>{ try{ return matchMedia("(prefers-reduced-motion: reduce)").matches; }catch(e){ return false; } };
function el(tag,cls,html){ const e=document.createElement(tag); if(cls) e.className=cls; if(html!=null) e.innerHTML=html; return e; }
function txt(tag,cls,t){ const e=document.createElement(tag); if(cls) e.className=cls; e.textContent=t; return e; }
function btn(cls,html,fn,label){ const b=el("button",cls,html); b.type="button"; if(label) b.setAttribute("aria-label",label); b.onclick=fn; return b; }
function greet(){ const h=new Date().getHours(); return h<5?"Good evening":h<12?"Good morning":h<18?"Good afternoon":"Good evening"; }
const today=()=>{ const d=new Date(); return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0"); };
/* ---------- real data ---------- */
const tcClass=tc=>{ tc=String(tc||""); if(tc.includes("/")) return "daily"; const b=+tc.split("+")[0]; if(!b) return "other"; return b<180?"bullet":b<600?"blitz":"rapid"; };
const TCN={rapid:"Rapid",blitz:"Blitz",bullet:"Bullet",daily:"Daily"};
function ratingData(){ let recs=[]; try{ recs=Object.values(window.PatternStore?PatternStore.all():{}).filter(r=>r&&r.date).sort((a,b)=>String(a.date).localeCompare(String(b.date))); }catch(e){}
  const cur=window.CRRating&&CRRating.now&&CRRating.now();
  let tc=cur&&cur.tc; if(!tc){ const n={}; recs.forEach(r=>{ if(r.myElo){ const c=tcClass(r.tc); n[c]=(n[c]||0)+1; } }); tc=Object.keys(n).sort((a,b)=>n[b]-n[a])[0]||null; }
  const vals=recs.filter(r=>r.myElo&&tcClass(r.tc)===tc).slice(-20).map(r=>r.myElo);
  const r=cur&&cur.r?cur.r:(vals.length?vals[vals.length-1]:null);
  const W=recs.filter(x=>x.res==="W").length, L=recs.filter(x=>x.res==="L").length;
  return {r,tc,vals,delta:vals.length>=2?vals[vals.length-1]-vals[0]:null,W,L,n:recs.length,live:!!(cur&&cur.r),hasUser:!!(((window.CRUser&&CRUser.info&&CRUser.info())||{}).cc)}; }
function puzzleData(){ const lp=LG("chessReview.lpz.v1",{})||{}; const v=Object.values(lp.seen||{}); const ok=v.filter(x=>x===1).length; return {ok,tried:v.length,pct:v.length?Math.round(100*ok/v.length):0,r:lp.r||null}; }
function learnData(){ const T=(window.CRLearn&&CRLearn._topics)||[], S=LG("chessReview.learn.v1",{})||{}; return {done:T.filter(t=>S[t.id]&&S[t.id].quiz).length,total:T.length}; }
function streakData(){ const D=(LG("chessReview.daily.v1",{days:{}})||{}).days||{}; const on=new Set(Object.keys(D).filter(d=>Object.values(D[d]||{}).some(n=>+n>0)));
  const key=t=>{ const d=new Date(t); return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0"); };
  let t=Date.now(), n=0; if(!on.has(key(t))) t-=864e5; while(on.has(key(t))){ n++; t-=864e5; } return {n,today:on.has(key(Date.now())),days:on.size}; }
/* ---------- progress cards ---------- */
function spark(vals){ if(vals.length<2) return ""; const W=300,H=56,mn=Math.min(...vals),mx=Math.max(...vals),span=Math.max(10,mx-mn);
  const pts=vals.map((v,i)=>[(i/(vals.length-1))*W, 6+(H-12)*(1-(v-mn)/span)]); const line=pts.map(p=>p[0].toFixed(1)+","+p[1].toFixed(1)).join(" ");
  return `<svg class="h89spark" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="h89sp" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d8b25a" stop-opacity=".35"/><stop offset="1" stop-color="#d8b25a" stop-opacity="0"/></linearGradient></defs><polygon points="0,${H} ${line} ${W},${H}" fill="url(#h89sp)"/><polyline points="${line}" fill="none" stroke="#d8b25a" stroke-width="2" vector-effect="non-scaling-stroke" stroke-linejoin="round"/></svg>`; }
function rateCard(){ const d=ratingData(); const b=btn("h89c h89rate","",()=>{ if(!d.r&&!d.hasUser) api.setMode("set",true); else api.openTile("v42ch"); });
  b.appendChild(txt("span","h89k",d.tc&&TCN[d.tc]?"Rating · "+TCN[d.tc]:"Rating"));
  const v=el("span","h89v"); v.textContent=d.r?String(d.r):"–"; if(d.delta){ const s=txt("small",d.delta>0?"up":"dn",(d.delta>0?"+":"")+d.delta); v.appendChild(s); } b.appendChild(v);
  if(d.vals.length>=2) b.insertAdjacentHTML("beforeend",spark(d.vals));
  b.appendChild(txt("span","h89s",d.n?`${d.W} wins · ${d.L} losses in ${d.n} reviewed game${d.n===1?"":"s"}`:d.r?(d.live?"From Chess.com":"Last known from Chess.com"):d.hasUser?"Loading your Chess.com rating":"Add your Chess.com username"));
  b.setAttribute("aria-label","Rating "+(d.r||"not set")+". Open my charts"); return b; }
function ringCard(){ const d=puzzleData(), C=2*Math.PI*40, f=d.tried?C*d.pct/100:0; const b=btn("h89c h89ring","",()=>api.openTile("puzzles"),`${d.ok} puzzles solved. Open puzzles`);
  b.appendChild(txt("span","h89k","Puzzles"));
  b.insertAdjacentHTML("beforeend",`<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="40" fill="none" stroke="#2c271e" stroke-width="7"/>${f?`<circle cx="50" cy="50" r="40" fill="none" stroke="#d8b25a" stroke-width="7" stroke-linecap="round" stroke-dasharray="${f.toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 50 50)"/>`:""}<text x="50" y="52" text-anchor="middle" font-size="24" font-weight="700" fill="#f6f0e2">${d.ok}</text><text x="50" y="68" text-anchor="middle" font-size="9" letter-spacing="1" fill="#a49c8a">SOLVED</text></svg>`);
  b.appendChild(txt("span","h89s",d.tried?`${d.pct}% right${d.r?" · rating "+d.r:""}`:"Try your first one")); return b; }
function miniCard(icon,k,val,of,sub,fn,label){ const b=btn("h89c h89mini",icon,fn,label); const w=el("span"); w.appendChild(txt("span","h89k",k)); w.appendChild(el("br"));
  const v=txt("span","h89v",val); if(of) v.appendChild(txt("small","",of)); w.appendChild(v); if(sub){ w.appendChild(el("br")); w.appendChild(txt("span","h89s",sub)); } b.appendChild(w); return b; }
/* ---------- puzzle of the day ---------- */
function podReady(){ return !!(window.V42&&V42.podPuzzle&&window.CRData&&CRData.has&&CRData.has("lpuz")); }   /* never trigger the slow synchronous load from here */
function afterFirst(p){ /* the puzzle's position after the opponent's first move, which is what the player sees */
  const rows=p.fen.split(" ")[0].split("/").map(r=>{ const a=[]; for(const c of r){ if(/\d/.test(c)) for(let i=0;i<+c;i++) a.push(""); else a.push(c); } return a; });
  const m=p.mv[0]||"", at=s=>[8-(+s[1]),"abcdefgh".indexOf(s[0])], [fr,ff]=at(m.slice(0,2)), [tr,tf]=at(m.slice(2,4)); const pc=rows[fr]&&rows[fr][ff];
  if(pc){ if(/p/i.test(pc)&&ff!==tf&&!rows[tr][tf]) rows[fr][tf]=""; if(/k/i.test(pc)&&Math.abs(tf-ff)===2){ const rf=tf>ff?7:0, nf=tf>ff?5:3; rows[fr][nf]=rows[fr][rf]; rows[fr][rf]=""; }
    rows[tr][tf]=m[4]?(pc===pc.toUpperCase()?m[4].toUpperCase():m[4]):pc; rows[fr][ff]=""; }
  const fen=rows.map(r=>{ let s="",n=0; r.forEach(c=>{ if(!c) n++; else { if(n) s+=n; n=0; s+=c; } }); return s+(n||""); }).join("/");
  const stm=p.fen.split(" ")[1]==="w"?"b":"w"; return {fen:fen+" "+stm,me:stm,from:m.slice(0,2),to:m.slice(2,4)}; }
function level(r){ return r<800?["Easy",2]:r<1100?["Medium",3]:["Hard",4]; }
function openPod(p){ try{ let k=0; for(;k<13;k++) if(p.b&(1<<k)) break; if(k>12) k=0; window.CR52&&CR52.closeAll&&CR52.closeAll(); api.setMode("app",true); Trainer.open("lthemes",{k,p}); }catch(e){ console.error(e); api.openTile("v42pod"); } }
function challenge(){ const c=el("div","h89ch"); c.id="h89ch"; fillChallenge(c); return c; }
function fillChallenge(c){ c.textContent=""; const bd=el("div","h89bd"); const info=el("div"); c.appendChild(bd); c.appendChild(info);
  if(!podReady()){ bd.textContent="Loading…"; info.appendChild(txt("h3","","Puzzle of the day")); info.appendChild(txt("p","","One new puzzle every day, the same for everyone.")); info.appendChild(btn("h89solve","Open "+I.arrow,()=>api.openTile("v42pod")));
    if(pzWait<40){ pzWait++; setTimeout(()=>{ const x=$("h89ch"); if(x) fillChallenge(x); },400); } return; }
  let p=null; try{ p=V42.podPuzzle(); }catch(e){} if(!p){ bd.textContent="No puzzle"; info.appendChild(txt("h3","","Puzzle of the day")); return; }
  const s=afterFirst(p), solved=((LG("chessReview.lpz.v1",{})||{}).seen||{})[p.id]===1;
  try{ bd.innerHTML=`<svg viewBox="0 0 360 360" role="img" aria-label="Today's puzzle position">${Trainer.boardSvg(s.fen,s.me,{loose:false,nocoord:true,hl:[{sq:s.from,c:"#e8c766",o:.45},{sq:s.to,c:"#e8c766",o:.55}]},true)}</svg>`; }catch(e){ bd.textContent=""; }
  info.appendChild(txt("h3","","Find the best move")); info.appendChild(txt("p","",`You play ${s.me==="w"?"White":"Black"}. A real game from Lichess.`));
  const lv=level(p.r), meta=el("div","h89meta"); const a=el("div"); a.appendChild(txt("span","","Reward")); a.appendChild(txt("b","","30 XP"));
  const d=el("div"); d.appendChild(txt("span","","Difficulty")); const db=txt("b","",lv[0]); db.insertAdjacentHTML("beforeend",`<span class="h89bars" aria-hidden="true">${[1,2,3,4,5].map(i=>`<i class="${i<=lv[1]?"on":""}"></i>`).join("")}</span>`); d.appendChild(db);
  meta.appendChild(a); meta.appendChild(d); info.appendChild(meta);
  info.appendChild(btn("h89solve"+(solved?" done":""),(solved?"Solved today ✓":"Solve puzzle "+I.arrow),()=>openPod(p))); }
function countdown(){ const n=new Date(), m=new Date(n.getFullYear(),n.getMonth(),n.getDate()+1), s=Math.max(0,Math.floor((m-n)/1000)); return [s/3600|0,(s/60|0)%60,s%60].map(x=>String(x).padStart(2,"0")).join(":"); }
/* ---------- quote ---------- */
function setQuote(card,i){ qi=(i+QUOTES.length)%QUOTES.length; const q=QUOTES[qi]; card.querySelector("blockquote").textContent=q[0]; card.querySelector("cite").textContent="— "+q[1];
  card.querySelectorAll(".h89dots button").forEach((b,j)=>{ b.classList.toggle("on",j===qi); b.setAttribute("aria-current",j===qi?"true":"false"); }); }
function quoteCard(){ const c=el("div","h89q"); c.setAttribute("aria-roledescription","carousel"); c.setAttribute("aria-label","Chess sayings");
  let sq=""; for(let y=0;y<4;y++) for(let x=0;x<4;x++) if((x+y)%2) sq+=`<rect x="${x*25}" y="${y*25}" width="25" height="25"/>`;
  c.innerHTML=`<div class="mk" aria-hidden="true">“</div><blockquote aria-live="polite"></blockquote><cite></cite><div class="h89dots">${QUOTES.map((_,j)=>`<button type="button" aria-label="Saying ${j+1}"><i></i></button>`).join("")}</div><svg class="bd" viewBox="0 0 100 100" aria-hidden="true"><defs><radialGradient id="h89m" cx="1" cy="1" r="1"><stop offset="0" stop-color="#d8b25a" stop-opacity=".5"/><stop offset="1" stop-color="#d8b25a" stop-opacity="0"/></radialGradient></defs><g fill="url(#h89m)">${sq}</g></svg>`;
  c.querySelectorAll(".h89dots button").forEach((b,j)=>b.onclick=()=>{ setQuote(c,j); startQuotes(); }); setQuote(c,qi); return c; }
function startQuotes(){ clearInterval(qTimer); if(reduce()) return; qTimer=setInterval(()=>{ if(!B.classList.contains("hs-home")||document.hidden) return; const c=document.querySelector(".h89q"); if(c) setQuote(c,qi+1); },8000); }
/* ---------- nav ---------- */
function nav(){ if($("h89nav")) return; const n=el("nav"); n.id="h89nav"; n.setAttribute("aria-label","Main");
  [["home","Home",I.home,()=>{ window.scrollTo({top:0,behavior:reduce()?"auto":"smooth"}); }],["play","Play",I.play,()=>api.openTile("bots52")],["puz","Puzzles",I.puz,()=>api.openTile("puzzles")],["learn","Learn",I.learn,()=>api.openTile("lessons")],["more","More",I.more,()=>api.setMode("more",true)]]
   .forEach(([id,lab,ic,fn])=>{ const b=btn(id==="home"?"on":"",ic+`<span>${lab}</span>`,fn); if(id==="home") b.setAttribute("aria-current","page"); n.appendChild(b); });
  const hs=$("hs"); (hs||document.body).appendChild(n); }
/* ---------- paint ---------- */
function paint(g,a){ api=a; nav(); const root=el("div","h89");
  const top=el("div","h89top"); top.innerHTML=`<div class="h89brand"><img src="icon-192.png" alt="">The Ultimate Chess App</div>`;
  top.appendChild(btn("h89ic",I.coach,()=>a.openTile("coach"),"My Coach")); top.appendChild(btn("h89ic",I.gear,()=>a.setMode("set",true),"Settings")); root.appendChild(top);
  const hero=el("section","h89hero"); hero.setAttribute("aria-label","Welcome");
  const hi=el("p","h89hi"); hi.append(greet()+(a.name?", ":"")); if(a.name) hi.appendChild(txt("b","",a.name)); hero.appendChild(hi);
  hero.appendChild(el("h2","h89h","Every game makes you <em>stronger.</em>")); hero.appendChild(txt("p","h89sub",a.note));
  const cta=el("div","h89cta"); cta.appendChild(btn("h89play","Play now "+I.arrow,()=>a.openTile("bots52")));
  if(a.task&&a.task.id!=="bots52") cta.appendChild(btn("h89alt","",a.task.go)).textContent=a.task.title; else cta.appendChild(btn("h89alt","",()=>a.openTile("learn"))).textContent="Learn the basics";
  hero.appendChild(cta); hero.appendChild(btn("h89plan","",()=>a.setMode("plan",true))).textContent="See today's plan";
  hero.appendChild(el("div","h89art",ART)); root.appendChild(hero);
  root.appendChild(quoteCard());
  const sec=el("div","h89sec"); sec.appendChild(txt("div","","Your progress")); root.appendChild(sec);
  const prog=el("div","h89prog"); prog.appendChild(rateCard()); prog.appendChild(ringCard());
  const st=streakData(), ln=learnData(), stack=el("div","h89stack");
  stack.appendChild(miniCard(I.fire,"Streak",String(st.n),st.n===1?" day":" days",st.today?"Trained today":st.n?"Train today to keep it":"Train today to start one",()=>a.openTile("v42xp"),`Streak ${st.n} days. Open level and badges`));
  stack.appendChild(miniCard(I.book,"Lessons",String(ln.done),ln.total?" / "+ln.total:"","Learn the basics",()=>a.openTile("learn"),`${ln.done} of ${ln.total} basics lessons done`));
  prog.appendChild(stack); root.appendChild(prog);
  const sec2=el("div","h89sec tc"); sec2.appendChild(txt("div","","Today's challenge")); const cd=txt("span","","New in "+countdown()); cd.id="h89cd"; sec2.appendChild(cd);
  const chWrap=el("div","h89chw"); chWrap.style.display="grid"; chWrap.style.gap="14px"; chWrap.appendChild(sec2); chWrap.appendChild(challenge()); root.appendChild(chWrap);
  const more=btn("h89more","More<span>All other features</span>",()=>a.setMode("more",true)); more.id="hsMoreBtn"; root.appendChild(more);
  g.appendChild(root); startQuotes();
  clearInterval(cdTimer); cdTimer=setInterval(()=>{ if(!B.classList.contains("hs-home")||document.hidden) return; const e=$("h89cd"); if(!e){ clearInterval(cdTimer); return; } const t=countdown(); e.textContent="New in "+t; if(t==="00:00:00") setTimeout(()=>window.CRHome&&CRHome.paint(),1500); },1000); }
const st=document.createElement("style"); st.textContent=CSS; document.head.appendChild(st);
/* home is dark now: match the phone's status bar while it shows */
const tc=document.querySelector('meta[name="theme-color"]'), tc0=tc&&tc.content;
if(tc) new MutationObserver(()=>{ tc.content=B.classList.contains("hs-home")?"#0b0a08":tc0; }).observe(B,{attributes:true,attributeFilter:["class"]});
window.CRH89={paint,_afterFirst:afterFirst,_streak:streakData};
})();
