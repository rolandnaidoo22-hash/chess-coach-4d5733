/* v86: a simpler Review screen. Only one row of tabs (Summary, Moves, Stats, Practise); New review, My games, Patterns and
   Quick review become small buttons above it. Starting a new review hides the open game so you only see the form.
   One main button on Summary, a short Stats page with "Show all stats", and a slim progress bar once the review is ready.
   Nothing is removed: every older piece is still there, this file only arranges it. */
(function(){ "use strict"; if(window.CRRev86) return;
const $=id=>document.getElementById(id), B=document.body;
const css=`
/* top: one compact row of buttons instead of a second tab bar */
body.hs-review #cr66top{display:flex!important;flex-wrap:wrap;gap:6px;align-items:stretch}
body.hs-review #cr66new{flex:0 0 auto;width:auto;margin:6px 0 0;min-height:40px;padding:0 12px;border-radius:20px;font-size:13.5px;white-space:nowrap}
body.hs-review #cr66seg{flex:1 1 0;min-width:0;display:flex;flex-wrap:nowrap;background:none;padding:0;gap:6px;margin:0}
body.hs-review #cr66seg button{flex:1 1 auto;min-width:0;max-width:170px;min-height:40px;margin:6px 0 0;padding:0 6px;border-radius:20px;border:1px solid var(--line,#ddd);background:var(--card,#fff);font-size:13px!important;line-height:1.1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;box-shadow:none!important}
body.hs-review #cr66seg button.on,body.hs-review #cr66seg button.on72{background:var(--ink,#262421)!important;color:var(--bg,#fff)!important;border-color:transparent;font-weight:700}
body.cr72q #cr66seg button.on:not([data-t=quick]){background:var(--card,#fff)!important;color:inherit!important}
body.hs-review #cr66seg [data-t=game],#cr66gc,#cr66pc{display:none!important}
#r86back{display:none}body.r86away #r86back{display:block;flex:1 0 100%;order:9;min-height:36px;margin:2px 0 0;border:0;background:none;color:var(--accent,#3b6fb6);font:inherit;font-size:14px;font-weight:700;text-align:left;padding:0 2px;cursor:pointer}
body.hs-review #cr66prog{flex:1 0 100%;order:10}
body.cr72q.r86away #cr72{top:calc(var(--cr72t,150px) + 40px)!important}
/* New review is its own step: the open game steps out of the way */
body.r86new #rv59,body.r86new #summary,body.r86new section.main,body.r86new #rv59g,body.r86new header,body.r86new #footer,body.r86new #cr66w,body.r86list #rv59,body.r86list #summary,body.r86list section.main,body.r86list #rv59g,body.r86list header,body.r86list #cr66w,body.r86list #r86more{display:none!important}
body.r86new #cr66new{background:var(--ink,#262421);border-color:transparent}
/* Summary: one main button; the lesson card is a quieter second choice */
#rv59sum .ln60go{background:none;color:inherit;border:2px solid #5b3fa0;font-size:15px;min-height:48px;margin:10px 0 4px}
#rv59sum .ln60go small{color:var(--mute,#666)}
#rv59sum .rv59top li{cursor:pointer}
/* Stats: short by default */
#summary.r86cut{max-height:1150px;overflow:hidden;position:relative}
#summary.r86cut::after{content:"";position:absolute;left:0;right:0;bottom:0;height:90px;background:linear-gradient(rgba(255,255,255,0),var(--card,#fff));pointer-events:none}
#r86more{display:none;width:100%;min-height:46px;margin:8px 0 4px;border-radius:12px;border:1px solid var(--line,#ccc);background:var(--card,#fff);color:inherit;font:inherit;font-weight:700}
body.rv59-phases:not(.r86new) #r86more.on{display:block}
#summary .r86dup{display:none!important}
/* Moves: the coach buttons wrap instead of running off the screen */
#cr67card .v42chips{flex-wrap:wrap!important;overflow-x:visible!important}
#cr67card .v42chips button{min-height:36px!important;padding:0 10px!important}
/* once the first look is done, progress shrinks to one quiet line */
body.r86bg #cr66prog{padding:6px 10px;border-color:var(--line,#ddd)}
body.r86bg #cr66prog small{display:none}
body.r86bg #cr66prog .r{font-size:13px}body.r86bg #cr66prog .pbar{height:4px;margin:4px 0 0}
body.r86bg #cr66cancel{min-height:32px;padding:0 10px;font-size:13px}
body.r86bg [data-cr66d]{opacity:1}
html.dark-mode body.hs-review #cr66seg button{background:#262626;color:#eee;border-color:#3a3a3a}
html.dark-mode #summary.r86cut::after{background:linear-gradient(rgba(38,38,38,0),#262626)}
html.dark-mode #r86more{background:#262626;color:#eee}`;
const st=document.createElement("style"); st.textContent=css; document.head.appendChild(st);

let cut=true, lastSum="";
function tabs(){ const bar=document.querySelector("#rv59 .rv59bar"); if(!bar) return;
  const ph=bar.querySelector("[data-t=phases]"); if(ph&&ph.textContent!=="Stats") ph.textContent="Stats"; }
function label(b,t){ if(!b) return; const n=[...b.childNodes].find(x=>x.nodeType===3); if(n){ if(n.nodeValue!==t) n.nodeValue=t; } else b.insertAdjacentText("afterbegin",t); }
function seg(){ const s=$("cr66seg"); if(!s) return;
  label(s.querySelector("[data-t=games]"),"My games"); label(s.querySelector("[data-t=pat]"),"Patterns"); label(s.querySelector("[data-t=quick]"),"⚡ Quick");
  if(!$("r86back")){ s.insertAdjacentHTML("afterend",`<button type="button" id="r86back">‹ Back to this game</button>`);
    $("r86back").onclick=()=>{ const g=s.querySelector("[data-t=game]"); if(g) g.click(); const p=$("paste"); if(p) p.classList.remove("open"); try{ CRRev66.tick(); }catch(e){} tick(); }; } }
function state(){ const p=$("paste"), pt=$("pat"), game=!B.classList.contains("nogame");
  const isNew=!!(p&&p.classList.contains("open")), away=!!(p&&p.classList.contains("gopen"))||!!(pt&&pt.classList.contains("on"))||B.classList.contains("cr72q");
  B.classList.toggle("r86new",isNew&&B.classList.contains("hs-review"));
  B.classList.toggle("r86away",game&&(isNew||away));
  B.classList.toggle("r86list",!isNew&&(!!(p&&p.classList.contains("gopen"))||!!(pt&&pt.classList.contains("on")))&&B.classList.contains("hs-review"));
  const tx=(($("cr66pt")||{}).textContent||"");
  B.classList.toggle("r86bg",B.classList.contains("cr66busy")&&/ready|Double-checking|background/i.test(tx)); }
/* Stats: hide the parts the Summary tab already shows, and cut the rest short until asked */
function stats(){ const s=$("summary"); if(!s) return;
  [...s.children].forEach(c=>{ const h=c.firstElementChild; const t=((h&&h.textContent)||"").trim();
    if(/^(Biggest mistakes|Work on next)$/i.test(t)) c.classList.add("r86dup"); });
  let b=$("r86more"); if(!b){ s.insertAdjacentHTML("afterend",`<button type="button" id="r86more">Show all stats ▾</button>`); b=$("r86more");
    b.onclick=()=>{ cut=!cut; paint(); if(cut) s.scrollIntoView({block:"start"}); }; }
  const key=s.textContent.length+"|"+s.childElementCount; if(key===lastSum) return; lastSum=key; cut=true; paint(); }
function paint(){ const s=$("summary"), b=$("r86more"); if(!s||!b) return;
  s.classList.remove("r86cut"); const long=s.scrollHeight>1250; s.classList.toggle("r86cut",long&&cut);
  b.classList.toggle("on",long); b.textContent=cut?"Show all stats ▾":"Show less ▴"; }
/* Summary: tap anywhere on a mistake row, not only the small button */
function rows(){ document.querySelectorAll("#rv59sum .rv59top li").forEach(li=>{ if(li.dataset.r86) return; li.dataset.r86="1";
  li.addEventListener("click",e=>{ if(e.target.closest("button")) return; const b=li.querySelector(".rv59show"); if(b) b.click(); }); }); }
function tick(){ if(window.CRRev92) return; if(!B.classList.contains("hs-review")){ B.classList.remove("r86new","r86away","r86bg","r86list"); return; }
  try{ tabs(); seg(); state(); rows(); if(B.classList.contains("rv59-phases")) stats(); }catch(e){ console.warn(e); } }
/* after a game loads, start back at the top with the Stats page cut short */
const hook=()=>{ if(typeof window.loadData!=="function"||window.loadData.__r86) return; const _l=window.loadData;
  const f=function(){ cut=true; lastSum=""; const r=_l.apply(this,arguments); try{ tick(); }catch(e){} return r; }; f.__r86=1; window.loadData=f; try{ loadData=f; }catch(e){} };
setInterval(()=>{ hook(); tick(); },300); document.addEventListener("DOMContentLoaded",()=>{ hook(); tick(); });
window.CRRev86={tick,stats};
})();
