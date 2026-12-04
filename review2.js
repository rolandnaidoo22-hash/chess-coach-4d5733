/* Review 2: a fast, guided review of your latest Chess.com and Lichess games.
   One self-contained file. Loaded on first use (home.js reads the src of the inert <script data-lazy="review2"> tag in index.html),
   so it adds nothing to the first open of the app.
   - All CSS is scoped with the .r2- prefix. All state lives in localStorage "r2_state_v1".
   - Uses the app's shared pieces only: CR52 (page, Back button, board), Analyzer (PGN parser + Stockfish worker wrapper),
     ChessLib.Chess, CRAcct (saved usernames) and CROPENDATA (opening names). It does not touch review58/59/66/86 or moves67/71.
   - Stockfish runs in Web Workers (stockfish.js), never on the page thread. */
(function(){
"use strict"; if(window.CRR2) return;
const KEY="r2_state_v1", DEPTH=14, MOVETIME=1200, LIVE_DEPTH=16, WEEK_GOAL=5;
const $=id=>document.getElementById(id);
const E_=s=>String(s==null?"":s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const Chess=()=>(window.ChessLib&&window.ChessLib.Chess)||window.Chess;
const low=s=>String(s||"").trim().toLowerCase();
const DAY=864e5, now=()=>Date.now();
const top0=()=>{ try{ window.scrollTo(0,0); }catch(e){} };

/* ---------------- state ---------------- */
let S=null;
function load(){ if(S) return S; try{ S=JSON.parse(localStorage.getItem(KEY)||"null"); }catch(e){ S=null; }
  if(!S||typeof S!=="object") S={}; S.games=S.games||null; S.reviewed=S.reviewed||{}; S.an=S.an||{}; S.sr=Array.isArray(S.sr)?S.sr:[]; S.ui=S.ui||{}; return S; }
function save(){ try{ localStorage.setItem(KEY,JSON.stringify(S)); }catch(e){ /* full: drop old analyses and try once more */
  try{ const ks=Object.keys(S.an).sort((a,b)=>(S.an[a].t||0)-(S.an[b].t||0)); ks.slice(0,Math.ceil(ks.length/2)).forEach(k=>delete S.an[k]); localStorage.setItem(KEY,JSON.stringify(S)); }catch(e2){} } }

/* ---------------- icons (inline SVG, no emoji or rare symbols) ---------------- */
const SV=(b,o)=>`<svg class="r2-ic" viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="${o&&o.fill?"currentColor":"none"}" stroke="currentColor" stroke-width="${o&&o.w||2}" stroke-linecap="round" stroke-linejoin="round">${b}</svg>`;
const IC={
 play:SV('<path d="M7 4.5v15l12-7.5z"/>',{fill:1,w:1.5}),
 refresh:SV('<path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 4v7h-7"/>'),
 search:SV('<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21"/>'),
 flip:SV('<path d="M7 3v16"/><path d="M3 15l4 4 4-4"/><path d="M17 21V5"/><path d="M13 9l4-4 4 4"/>'),
 undo:SV('<path d="M9 14L4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/>'),
 check:SV('<path d="M5 12.5l4.5 4.5L19 7.5"/>',{w:2.6}),
 crown:SV('<path d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5z"/>',{w:1.8}),
 book:SV('<path d="M3 5c3-1 6-1 9 1 3-2 6-2 9-1v14c-3-1-6-1-9 1-3-2-6-2-9-1z"/><path d="M12 6v14"/>',{w:1.8}),
 prev:SV('<path d="M15 5l-7 7 7 7"/>',{w:2.6}),
 next:SV('<path d="M9 5l7 7-7 7"/>',{w:2.6}),
 more:SV('<circle cx="5" cy="12" r="1.9"/><circle cx="12" cy="12" r="1.9"/><circle cx="19" cy="12" r="1.9"/>',{fill:1,w:0}),
 mute:SV('<path d="M4 9.5h3.5L12 5v14l-4.5-4.5H4z"/><path d="M16 9.5l5 5M21 9.5l-5 5"/>',{w:1.8}),
 voice:SV('<path d="M4 9.5h3.5L12 5v14l-4.5-4.5H4z"/><path d="M16 9a4 4 0 0 1 0 6"/><path d="M18.5 6.5a7.5 7.5 0 0 1 0 11"/>',{w:1.8}),
 share:SV('<circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="6" r="2.5"/><circle cx="18" cy="18" r="2.5"/><path d="M8.3 10.8l7.4-3.6M8.3 13.2l7.4 3.6"/>',{w:1.8}),
 list:SV('<path d="M8 6h13M8 12h13M8 18h13"/><circle cx="3.5" cy="6" r="1"/><circle cx="3.5" cy="12" r="1"/><circle cx="3.5" cy="18" r="1"/>',{w:1.8}),
 bulb:SV('<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/>',{w:1.8}),
 eye:SV('<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',{w:1.8}),
 target:SV('<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1" fill="currentColor"/>',{w:1.8}),
 x:SV('<path d="M6 6l12 12M18 6L6 18"/>',{w:2.6}),
 fwd:SV('<path d="M5 5l7 7-7 7"/><path d="M12 5l7 7-7 7"/>',{w:2.4})
};
/* move-quality badges: a coloured disc with ASCII marks or a tiny white drawing */
const Q={
 brilliant:{n:"Brilliant",c:"#26c2a3",t:"!!"},
 great:{n:"Great",c:"#749bbf",t:"!"},
 best:{n:"Best",c:"#81b64c",p:'<path d="M10 3.6l1.9 3.9 4.3.6-3.1 3 .7 4.3L10 13.4l-3.8 2 .7-4.3-3.1-3 4.3-.6z" fill="#fff"/>'},
 excellent:{n:"Excellent",c:"#81b64c",p:'<path d="M5.5 10.5l3 3 6-6.5" stroke="#fff" stroke-width="2.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M5.5 6.5h2" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/>'},
 good:{n:"Good",c:"#95af8a",p:'<path d="M5.5 10.5l3 3 6-6.5" stroke="#fff" stroke-width="2.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>'},
 book:{n:"Book",c:"#a88865",p:'<path d="M4.5 6c2-.7 3.8-.6 5.5.6 1.7-1.2 3.5-1.3 5.5-.6v8.4c-2-.7-3.8-.6-5.5.6-1.7-1.2-3.5-1.3-5.5-.6z" fill="#fff"/><path d="M10 6.6V15" stroke="#a88865" stroke-width="1"/>'},
 forced:{n:"Forced",c:"#8a8478",p:'<path d="M6 10h8M11 6.5l3.5 3.5-3.5 3.5" stroke="#fff" stroke-width="2.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>'},
 inaccuracy:{n:"Inaccuracy",c:"#f0c13a",t:"?!"},
 mistake:{n:"Mistake",c:"#ff9a4d",t:"?"},
 miss:{n:"Miss",c:"#ff6b6b",p:'<path d="M6.5 6.5l7 7M13.5 6.5l-7 7" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/>'},
 blunder:{n:"Blunder",c:"#e8453c",t:"??"}};
const ROWS=["brilliant","great","best","excellent","good","book","inaccuracy","mistake","miss","blunder"];
const BAD=new Set(["inaccuracy","mistake","miss","blunder"]);
function badge(k,cls){ const q=Q[k]; if(!q) return ""; return `<svg class="r2-q-badge ${cls||""}" viewBox="0 0 20 20" aria-label="${q.n}" role="img"><circle cx="10" cy="10" r="10" fill="${q.c}"/>${q.t?`<text x="10" y="14.3" text-anchor="middle" font-size="${q.t.length>1?10.5:12.5}" font-weight="900" font-family="Arial,Helvetica,sans-serif" fill="#fff">${q.t}</text>`:q.p}</svg>`; }
/* the same badge drawn into the 360x360 board svg, on the top-right corner of a square */
function boardBadge(k,x,y){ const q=Q[k]; if(!q) return ""; const cx=x+40, cy=y+5;
  return `<g class="r2-q-ov" transform="translate(${cx-9} ${cy-9}) scale(.9)" pointer-events="none"><circle cx="10" cy="10" r="10.8" fill="#000" opacity=".25"/><circle cx="10" cy="10" r="10" fill="${q.c}"/>${q.t?`<text x="10" y="14.3" text-anchor="middle" font-size="${q.t.length>1?10.5:12.5}" font-weight="900" font-family="Arial,Helvetica,sans-serif" fill="#fff">${q.t}</text>`:q.p}</g>`; }

/* ---------------- CSS (dark-gold, every selector starts with .r2-) ---------------- */
const CSS=`
.r2-page{--r2bg:#0b0a08;--r2card:#15130f;--r2card2:#1c1914;--r2line:#2c271e;--r2ink:#ece6d6;--r2mute:#a49c8a;--r2gold:#d8b25a;--r2gold2:#f1d48a;color:var(--r2ink);max-width:1080px;margin:0 auto;padding:4px 0 24px!important}
.r2-page *{box-sizing:border-box}
.r2-page button{font:inherit;color:inherit;cursor:pointer;-webkit-tap-highlight-color:transparent}
.r2-page .r2-ic{width:20px;height:20px;display:block;flex:none}
.r2-root{display:grid;gap:12px}
.r2-h{font-family:Georgia,"Iowan Old Style","Times New Roman",serif;font-weight:700;font-size:24px;margin:2px 0 0;color:#f6f0e2}
.r2-sub{margin:0;color:var(--r2mute);font-size:13.5px;line-height:1.4}
.r2-bar0{display:flex;flex-wrap:wrap;align-items:center;gap:8px}
.r2-acct{display:inline-flex;align-items:center;gap:6px;min-height:32px;padding:0 10px;border-radius:999px;border:1px solid var(--r2line);background:var(--r2card);font-size:12.5px;font-weight:700;max-width:100%}
.r2-acct i{width:8px;height:8px;border-radius:50%;background:#81b64c;flex:none}.r2-acct.li i{background:#ece6d6}
.r2-acct small{color:var(--r2mute);font-weight:600}
.r2-sp{flex:1}
.r2-pill{display:inline-flex;align-items:center;gap:6px;min-height:32px;padding:0 12px;border-radius:999px;border:1px solid #5a4a2a;background:#1b1712;color:var(--r2gold2);font-size:12.5px;font-weight:700;white-space:nowrap}
.r2-pill .r2-ic{width:15px;height:15px}
.r2-iconbtn{width:44px;height:44px;border-radius:50%;border:1px solid var(--r2line);background:var(--r2card);display:inline-flex;align-items:center;justify-content:center;padding:0;color:var(--r2gold)}
.r2-iconbtn.r2-spin .r2-ic{animation:r2spin 1s linear infinite}@keyframes r2spin{to{transform:rotate(360deg)}}
.r2-card{border-radius:18px;border:1px solid var(--r2line);background:var(--r2card);padding:14px}
.r2-due{display:flex;align-items:center;gap:12px;width:100%;text-align:left;border-radius:16px;border:1px solid #5a4a2a;background:linear-gradient(135deg,#231c10,#15130f);padding:12px 14px;min-height:60px}
.r2-due .r2-ic{width:26px;height:26px;color:var(--r2gold)}.r2-due b{display:block;font-size:15px}.r2-due small{color:var(--r2mute);font-size:12.5px}.r2-due .r2-go{margin-left:auto;color:var(--r2gold2);font-weight:800;font-size:13.5px;white-space:nowrap}
.r2-hero{position:relative;overflow:hidden;border-radius:22px;border:1px solid var(--r2line);padding:16px;background:radial-gradient(120% 90% at 85% 20%,#2a2214 0%,#12100c 60%,#0b0a08 100%)}
.r2-k{font-size:11px;letter-spacing:.12em;text-transform:uppercase;font-weight:800;color:var(--r2mute)}
.r2-vs{display:flex;align-items:center;gap:10px;margin:8px 0 6px;flex-wrap:wrap}
.r2-vs b{font-size:20px;font-weight:800;color:#f6f0e2;word-break:break-word}.r2-vs small{color:var(--r2mute);font-size:14px;font-weight:700}
.r2-res{display:inline-flex;align-items:center;min-height:24px;padding:0 10px;border-radius:999px;font-size:12px;font-weight:900;letter-spacing:.04em}
.r2-res.W{background:#24361d;color:#a7d98b}.r2-res.L{background:#3a1b18;color:#f0a093}.r2-res.D{background:#2a2720;color:#d8cfb8}
.r2-meta{display:flex;flex-wrap:wrap;gap:6px 14px;color:var(--r2mute);font-size:13px;margin:0 0 14px}.r2-meta span{display:inline-flex;align-items:center;gap:5px}.r2-meta .r2-ic{width:15px;height:15px}
.r2-cta{display:flex;align-items:center;justify-content:center;gap:10px;width:100%;min-height:54px;border:none;border-radius:999px;background:linear-gradient(135deg,#f1d48a,#c99a3d);color:#1a1407!important;font-weight:900!important;font-size:17px;box-shadow:0 6px 20px rgba(216,178,90,.22)}
.r2-cta .r2-ic{width:18px;height:18px}.r2-cta:disabled{opacity:.5;box-shadow:none}
.r2-ghost{display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:44px;padding:0 14px;border-radius:999px;border:1px solid #5a4a2a;background:rgba(0,0,0,.3);color:var(--r2gold2)!important;font-weight:700!important;font-size:14px}
.r2-ghost .r2-ic{width:17px;height:17px}
.r2-sec{display:flex;justify-content:space-between;align-items:center;margin:4px 2px -4px;font-size:11.5px;letter-spacing:.12em;text-transform:uppercase;font-weight:800;color:var(--r2mute)}
.r2-list{display:grid;gap:8px}
.r2-row{display:grid;grid-template-columns:22px minmax(0,1fr) auto;align-items:center;gap:10px;width:100%;text-align:left;min-height:62px;border-radius:14px;border:1px solid var(--r2line);background:var(--r2card);padding:8px 12px}
.r2-row:hover,.r2-due:hover{border-color:#4a3f28}
.r2-row b{display:block;font-size:15px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.r2-row small{display:block;color:var(--r2mute);font-size:12.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.r2-row .r2-res{justify-self:end}
.r2-dot{width:10px;height:10px;border-radius:50%;background:var(--r2gold);justify-self:center;box-shadow:0 0 0 3px rgba(216,178,90,.18)}
.r2-done{width:22px;height:22px;border-radius:50%;background:#2c4a22;color:#a7d98b;display:flex;align-items:center;justify-content:center}.r2-done .r2-ic{width:14px;height:14px}
.r2-msg{color:var(--r2mute);font-size:13.5px;text-align:center;padding:10px}.r2-err{color:#f0a093}
.r2-skel{height:62px;border-radius:14px;background:linear-gradient(90deg,#15130f,#1f1b15,#15130f);background-size:200% 100%;animation:r2sk 1.2s linear infinite}@keyframes r2sk{to{background-position:-200% 0}}
.r2-acform input{background:#0f0e0b!important;color:var(--r2ink)!important;border-color:var(--r2line)!important}
/* summary */
.r2-accs{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.r2-acc{border-radius:16px;border:1px solid var(--r2line);background:var(--r2card2);padding:12px;text-align:center}
.r2-acc .r2-n{font-size:30px;font-weight:800;font-variant-numeric:tabular-nums;color:#f6f0e2;line-height:1.1}
.r2-acc small{display:block;color:var(--r2mute);font-size:12.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.r2-acc .r2-gr{margin-top:4px;color:var(--r2gold2);font-weight:800}
.r2-acc.me{border-color:#5a4a2a}.r2-acc .r2-you{display:inline-block;margin-left:4px;padding:0 6px;border-radius:6px;background:var(--r2gold);color:#1a1407;font-size:10px;font-weight:900;vertical-align:middle}
.r2-graph{display:block;width:100%;height:64px;border-radius:10px;background:#3a3631}
.r2-cnt{display:grid;grid-template-columns:minmax(0,1fr) 22px 56px 56px;align-items:center;gap:4px 8px;font-size:14px}
.r2-cnt .r2-hd{color:var(--r2mute);font-size:11px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.r2-cnt .r2-lb{font-weight:700}.r2-cnt .r2-v{text-align:center;font-weight:800;font-variant-numeric:tabular-nums}.r2-cnt .r2-v.z{color:#4d473b}
.r2-q-badge{width:20px;height:20px;display:block;flex:none}
.r2-prog{height:8px;border-radius:4px;background:#2a2620;overflow:hidden}.r2-prog i{display:block;height:100%;width:0;background:linear-gradient(90deg,#c99a3d,#f1d48a);transition:width .25s}
/* guided review: one viewport */
.r2-gv{--r2b:min(calc(100vw - 32px - 22px),calc(100dvh - 240px));display:grid;grid-template-columns:minmax(0,1fr);grid-template-areas:"coach" "board" "bar";gap:8px;justify-items:center}
.r2-coach{grid-area:coach;width:calc(var(--r2b) + 22px);max-width:100%;display:flex;flex-wrap:wrap;align-items:center;gap:6px 8px;min-height:52px;border-radius:14px;border:1px solid #3a3122;background:#1b1712;padding:6px 8px 6px 10px}
.r2-coach .r2-q-badge{width:24px;height:24px}
.r2-say{flex:1 1 calc(100% - 130px);min-width:0;font-size:14px;line-height:1.3;color:#f3e3b0;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.r2-say b{color:#fff}.r2-say .r2-tp{display:inline-block;margin-right:5px;padding:0 6px;border-radius:6px;background:#3a2a14;color:var(--r2gold2);font-size:11px;font-weight:800}
.r2-acts{display:flex;gap:6px;flex:none;margin-left:auto}
.r2-spk{height:36px;padding:0 10px!important;gap:5px;font-size:12.5px;font-weight:800!important;flex:none;border-radius:999px;border:1px solid #5a4a2a;background:#221d14;color:var(--r2gold2)!important;display:flex;align-items:center;justify-content:center;padding:0}
.r2-page .r2-spk .r2-ic{width:16px;height:16px}
.r2-spk.r2-on{background:var(--r2gold);border-color:var(--r2gold);color:#1a1407!important}
.r2-spk.r2-new{animation:r2pulse 1.6s ease-in-out 3}@keyframes r2pulse{50%{box-shadow:0 0 0 6px rgba(216,178,90,.35)}}
.r2-mini{min-height:36px;padding:0 10px;border-radius:10px;border:1px solid #5a4a2a;background:#221d14;color:var(--r2gold2)!important;font-weight:800!important;font-size:12.5px;display:inline-flex;align-items:center;gap:4px;white-space:nowrap}
.r2-mini .r2-ic{width:15px;height:15px}.r2-mini.r2-on{background:var(--r2gold);color:#1a1407!important;border-color:var(--r2gold)}
.r2-brow{grid-area:board;display:flex;gap:6px;align-items:stretch;width:calc(var(--r2b) + 22px);max-width:100%}
.r2-evalbar{position:relative;width:16px;flex:none;border-radius:4px;overflow:hidden;background:#403d39;border:1px solid #000}
.r2-evalbar i{position:absolute;left:0;right:0;bottom:0;height:50%;background:#f3f1ea;transition:height .3s ease}
.r2-evalbar.flip i{bottom:auto;top:0}
.r2-evalbar span{position:absolute;left:0;right:0;font-size:8.5px;font-weight:900;text-align:center;color:#222;bottom:3px;letter-spacing:-.03em}
.r2-evalbar span.up{bottom:auto;top:3px;color:#f3f1ea}
.r2-bd{width:var(--r2b);height:var(--r2b);position:relative;touch-action:none;user-select:none;-webkit-user-select:none;flex:none}
.r2-bd svg{width:100%;height:100%;display:block;border-radius:4px}
.r2-bd svg text.crd{pointer-events:none}
.r2-panel{grid-area:panel;display:none}
.r2-lines{width:calc(var(--r2b) + 22px);max-width:100%;border-radius:12px;border:1px solid var(--r2line);background:#0f0e0b;padding:6px 10px;font-size:13px;line-height:1.5;font-variant-numeric:tabular-nums}
.r2-lines div{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.r2-lines b{display:inline-block;min-width:44px;color:var(--r2gold2)}
.r2-bar{grid-area:bar;display:grid;grid-template-columns:46px minmax(0,1fr) 46px 46px 46px;gap:6px;width:calc(var(--r2b) + 22px);max-width:100%}
.r2-bar button{min-height:52px;border-radius:14px;border:1px solid var(--r2line);background:var(--r2card);display:flex;align-items:center;justify-content:center;gap:8px;padding:0;color:var(--r2ink)}
.r2-bar button:disabled{opacity:.35}
.r2-bar .r2-nk{background:linear-gradient(135deg,#f1d48a,#c99a3d);border:none;color:#1a1407!important;font-weight:900!important;font-size:15.5px;padding:0 8px;white-space:nowrap}
.r2-bar .r2-nk .r2-ic{width:16px;height:16px}
@media (max-width:389px){.r2-bar .r2-nk .r2-ic{display:none}.r2-bar .r2-nk{font-size:14.5px}}
.r2-bar .r2-on{border-color:var(--r2gold);color:var(--r2gold)}
.r2-menu .r2-ic{width:20px;height:20px;display:block;flex:none}.r2-menu *{box-sizing:border-box}
.r2-menu{position:fixed;z-index:80;inset:0;background:rgba(0,0,0,.5);display:flex;align-items:flex-end;justify-content:center}
.r2-menu>div{width:100%;max-width:520px;background:#15130f;border:1px solid var(--r2line);border-radius:18px 18px 0 0;padding:8px 8px calc(10px + env(safe-area-inset-bottom))}
.r2-menu button{display:flex;align-items:center;gap:12px;width:100%;min-height:52px;border:none;background:none;border-radius:12px;padding:0 12px;font-weight:700!important;font-size:15px;color:var(--r2ink)!important;text-align:left}
.r2-menu button:hover{background:#1f1b15}.r2-menu button .r2-ic{color:var(--r2gold)}
.r2-moves{display:none}
body.r2-full #homeBtn{display:none!important}
.r2-vbox{display:grid;gap:10px;max-height:86vh;overflow:auto;padding:6px 6px 4px;color:var(--r2ink,#ece6d6)}
.r2-vhd{display:flex;align-items:center;justify-content:space-between;padding:4px 4px 0}.r2-vhd b{font-size:17px;color:#f6f0e2}
.r2-menu .r2-vx{width:40px;min-height:40px;padding:0;justify-content:center}
.r2-vlist{display:grid;gap:4px;max-height:38vh;overflow:auto;border:1px solid #2c271e;border-radius:12px;padding:4px}
.r2-vrow{display:flex;align-items:center;gap:10px;min-height:48px;padding:4px 10px;border-radius:10px;cursor:pointer}.r2-vrow:hover{background:#1f1b15}
.r2-vrow input{width:20px;height:20px;accent-color:#d8b25a;flex:none}.r2-vrow b{display:block;font-size:14.5px;color:#ece6d6}.r2-vrow small{display:block;font-size:12px;color:#a49c8a}
.r2-hq{font-style:normal;color:#f1d48a;font-weight:800}
.r2-vall{display:flex;align-items:center;gap:8px;font-size:13.5px;color:#a49c8a;padding:0 6px}.r2-vall input{accent-color:#d8b25a;width:18px;height:18px}
.r2-vsl{display:grid;grid-template-columns:1fr 1fr;gap:12px;padding:0 6px}.r2-vsl label{display:grid;gap:4px;font-size:13px;font-weight:700;color:#ece6d6}.r2-vsl span{color:#f1d48a}.r2-vsl input{width:100%;accent-color:#d8b25a}
.r2-vnote{margin:0;padding:0 6px;font-size:12px;line-height:1.4;color:#a49c8a}
.r2-vbox .r2-cta{display:flex;align-items:center;justify-content:center;gap:10px;width:100%;min-height:50px;border:none;border-radius:999px;background:linear-gradient(135deg,#f1d48a,#c99a3d);color:#1a1407!important;font-weight:900!important;font-size:16px}
.r2-toast{position:fixed;z-index:90;left:50%;bottom:calc(24px + env(safe-area-inset-bottom));transform:translateX(-50%);background:#1b1712;border:1px solid var(--r2gold);color:#f3e3b0;border-radius:12px;padding:10px 16px;font-size:14px;font-weight:700;box-shadow:0 10px 30px rgba(0,0,0,.5)}
@media (min-width:900px){
 .r2-gv{--r2b:min(calc(100vw - 32px - 22px - 400px),calc(100dvh - 150px),640px);grid-template-columns:auto minmax(300px,380px);grid-template-areas:"board coach" "board panel" "board bar";grid-template-rows:auto 1fr auto;column-gap:20px;align-items:start;justify-content:center;justify-items:stretch}
 .r2-coach,.r2-bar,.r2-lines{width:auto}
 .r2-brow{width:auto}
 .r2-panel{display:flex;flex-direction:column;gap:8px;min-height:0;align-self:stretch}
 .r2-moves{display:block;flex:1;min-height:120px;max-height:calc(var(--r2b) - 190px);overflow:auto;border-radius:14px;border:1px solid var(--r2line);background:var(--r2card);padding:6px;font-size:14px}
 .r2-moves table{width:100%;border-collapse:collapse}.r2-moves td{padding:1px 2px}.r2-moves td.r2-no{width:34px;color:var(--r2mute);text-align:right;padding-right:6px}
 .r2-moves button{display:inline-flex;align-items:center;gap:5px;width:100%;min-height:30px;border:none;background:none;border-radius:8px;padding:0 6px;text-align:left;font-weight:700;color:var(--r2ink)}
 .r2-moves button:hover{background:#221d14}.r2-moves button.r2-cur{background:#3a3122;color:#fff}
 .r2-moves .r2-q-badge{width:15px;height:15px}
 .r2-say{-webkit-line-clamp:4}
 .r2-sumwrap{display:grid;grid-template-columns:1fr 1fr;gap:12px;align-items:start}
 .r2-inwrap{display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,1fr);gap:14px;align-items:start}
}
`;
/* a constructed sheet: the app theme (theme90) only rewrites <style> tags, and these colours are already dark-gold */
let styled=false; function css(){ if(styled) return; styled=true;
  try{ const sh=new CSSStyleSheet(); sh.replaceSync(CSS); document.adoptedStyleSheets=[...document.adoptedStyleSheets,sh]; return; }catch(e){}
  const s=document.createElement("style"); s.id="r2css"; s.textContent=CSS; document.head.appendChild(s); }

/* ---------------- accounts + games ---------------- */
function accts(){ const A=window.CRAcct||{}; let cc="", li=""; try{ cc=(A.cc&&A.cc())||""; }catch(e){} try{ li=(A.li&&A.li())||""; }catch(e){} return {cc:String(cc).trim(),li:String(li).trim()}; }
const acctKey=a=>"cc:"+low(a.cc)+"|li:"+low(a.li);
const DRAWS=/^(agreed|repetition|stalemate|insufficient|50move|timevsinsufficient)$/;
function tcLabel(tc,cls){ tc=String(tc||""); if(tc.includes("/")) return "Daily"; const [b,inc]=tc.split("+").map(Number); if(!b) return cls?cap(cls):"";
  const m=b>=60?(b%60?(b/60).toFixed(1):String(b/60))+" min":b+" sec"; return (cls?cap(cls)+" · ":"")+m+(inc?" + "+inc:""); }
const cap=s=>String(s||"").charAt(0).toUpperCase()+String(s||"").slice(1);
function clsOf(tc){ tc=String(tc||""); if(tc.includes("/")) return "daily"; const b=+tc.split("+")[0], i=+(tc.split("+")[1]||0); const t=b+40*i; return !b?"":t<180?"bullet":t<480?"blitz":"rapid"; }
function openingFromPgn(pgn){ const m=/\[ECOUrl "[^"]*\/openings\/([^"]+)"\]/.exec(pgn||""); if(m){ let s=decodeURIComponent(m[1]).replace(/-\d+\..*$/,"").replace(/-/g," ").trim(); s=s.replace(/\bCaro Kann\b/,"Caro-Kann").replace(/\bRuy Lopez\b/,"Ruy Lopez"); return s; }
  const o=/\[Opening "([^"]+)"\]/.exec(pgn||""); return o?o[1]:""; }
function fromCC(g,me){ if(!g||g.rules&&g.rules!=="chess"||g._src==="lichess"||!g.pgn) return null; if(/\[SetUp "1"\]/.test(g.pgn)) return null;
  const w=g.white||{}, b=g.black||{}, side=low(w.username)===low(me)?"w":low(b.username)===low(me)?"b":null; if(!side) return null;
  const mine=side==="w"?w:b; const res=mine.result==="win"?"W":DRAWS.test(mine.result||"")?"D":"L";
  return {id:"cc-"+(g.uuid||g.url||g.end_time),src:"cc",url:g.url||"",pgn:g.pgn,end:(g.end_time||0)*1000,me:side,res,
    white:{n:w.username||"White",r:w.rating||0},black:{n:b.username||"Black",r:b.rating||0},tc:g.time_control||"",cls:g.time_class||clsOf(g.time_control),opening:openingFromPgn(g.pgn)}; }
function fromLI(g,me){ if(!g||g.variant&&g.variant!=="standard"||g.initialFen||!g.pgn) return null; const P=g.players||{};
  const nm=p=>(p&&p.user&&p.user.name)||(p&&p.aiLevel?"Stockfish level "+p.aiLevel:"Anonymous");
  const side=low(nm(P.white))===low(me)?"w":low(nm(P.black))===low(me)?"b":null; if(!side) return null;
  const res=g.winner?((g.winner==="white")===(side==="w")?"W":"L"):(g.status==="started"||g.status==="created"?null:"D"); if(!res) return null;
  const c=g.clock, tc=g.speed==="correspondence"?"1/"+((g.daysPerTurn||1)*86400):c?(c.increment?c.initial+"+"+c.increment:String(c.initial)):"";
  return {id:"li-"+g.id,src:"li",url:"https://lichess.org/"+g.id+(side==="b"?"/black":""),pgn:g.pgn,end:g.lastMoveAt||g.createdAt||0,me:side,res,
    white:{n:nm(P.white),r:(P.white&&P.white.rating)||0},black:{n:nm(P.black),r:(P.black&&P.black.rating)||0},tc,cls:g.speed==="correspondence"?"daily":(g.speed==="ultraBullet"?"bullet":g.speed==="classical"?"rapid":g.speed)||clsOf(tc),opening:(g.opening&&g.opening.name)||openingFromPgn(g.pgn)}; }
async function getJSON(u,o){ const r=await fetch(u,o); if(!r.ok){ const e=new Error("HTTP "+r.status); e.status=r.status; throw e; } return r.json(); }
async function fetchCC(name){ const base="https://api.chess.com/pub/player/"+encodeURIComponent(low(name));
  const arc=((await getJSON(base+"/games/archives")).archives||[]).filter(u=>/api\.chess\.com/.test(u)).sort(); let out=[];
  for(let k=arc.length-1;k>=0&&k>=arc.length-3&&out.length<10;k--){ const j=await getJSON(arc[k]); const list=(j.games||[]).map(g=>fromCC(g,name)).filter(Boolean); out=list.concat(out); }
  return out.sort((a,b)=>b.end-a.end).slice(0,10); }
async function fetchLI(name){ const r=await fetch(`https://lichess.org/api/games/user/${encodeURIComponent(name)}?max=10&pgnInJson=true&opening=true`,{headers:{Accept:"application/x-ndjson"}});
  if(!r.ok){ const e=new Error("HTTP "+r.status); e.status=r.status; throw e; }
  const t=await r.text(); return t.split("\n").filter(Boolean).map(l=>{ try{ return fromLI(JSON.parse(l),name); }catch(e){ return null; } }).filter(Boolean); }
let syncing=null;
function sync(force){ const a=accts(), k=acctKey(a); load();
  if(!a.cc&&!a.li) return Promise.resolve(null);
  if(syncing&&!force) return syncing;
  const jobs=[a.cc?fetchCC(a.cc).then(v=>({v}),e=>({e,site:"Chess.com"})):null,a.li?fetchLI(a.li).then(v=>({v}),e=>({e,site:"Lichess"})):null].filter(Boolean);
  syncing=Promise.all(jobs).then(rs=>{ syncing=null; const errs=rs.filter(r=>r.e); const ok=rs.filter(r=>r.v);
    if(!ok.length) throw Object.assign(new Error("fetch"),{sites:errs.map(r=>r.site),off:navigator.onLine===false});
    const seen=new Set(), list=[]; ok.flatMap(r=>r.v).sort((x,y)=>y.end-x.end).forEach(g=>{ if(!seen.has(g.id)){ seen.add(g.id); list.push(g); } });
    S.games={k,t:now(),list:list.slice(0,10)}; save(); return {list:S.games.list,partial:errs.map(r=>r.site)}; },e=>{ syncing=null; throw e; });
  return syncing; }
function cached(){ load(); const a=accts(); return S.games&&S.games.k===acctKey(a)?S.games.list:null; }

/* ---------------- streak + spaced repetition ---------------- */
function weekStart(){ const d=new Date(); d.setHours(0,0,0,0); const wd=(d.getDay()+6)%7; return d.getTime()-wd*DAY; }
function weekCount(){ const ws=weekStart(); return Object.values(load().reviewed).filter(t=>t>=ws).length; }
function markReviewed(id){ load(); if(!S.reviewed[id]){ S.reviewed[id]=now(); const ks=Object.keys(S.reviewed); if(ks.length>200) ks.sort((a,b)=>S.reviewed[a]-S.reviewed[b]).slice(0,ks.length-200).forEach(k=>delete S.reviewed[k]); save(); } }
const SR_GAPS=[1,3,7];
function dueList(){ const t=now(); return load().sr.filter(x=>!x.done&&x.due<=t); }
function addSR(item){ load(); if(S.sr.some(x=>x.id===item.id)) return false; S.sr.push(Object.assign({step:0,due:now()+DAY,made:now()},item)); if(S.sr.length>80) S.sr=S.sr.filter(x=>!x.done).slice(-80); return true; }
function srResult(id,ok){ const x=load().sr.find(y=>y.id===id); if(!x) return; if(ok){ x.step++; if(x.step>=SR_GAPS.length){ x.done=now(); } else x.due=now()+SR_GAPS[x.step]*DAY; } else { x.step=0; x.due=now()+DAY; } x.last=now(); save(); }

/* ---------------- engine ---------------- */
let ENG=[], gen=0;
async function engines(n){ if(!window.Analyzer||!Analyzer.Engine) throw new Error("engine missing");
  while(ENG.length<n){ const e=new Analyzer.Engine(()=>new Worker("stockfish.js")); ENG.push(e); await e.init(); try{ e.send("setoption name Threads value 1"); }catch(x){} } return ENG.slice(0,n); }
function stopEngines(){ gen++; ENG.forEach(e=>{ try{ e.quit(); }catch(x){} }); ENG=[]; }
/* the app's in-browser engine is the small "lite" net: map its centipawns onto the full-engine scale, like the main review does */
const liteCp=cp=>{ const a=Math.abs(cp); return a<=124?cp:Math.sign(cp)*Math.round(3.5*Math.pow(a,0.74)); };
const MATE=10000;
/* accuracy: the Lichess per-move curve, slightly stricter (x1.05 on lost winning chances) to line up with Chess.com on real games */
let ACCK=1.05;
/* evaluation from White's side: a number; |v|>9000 means mate (MATE-|v| = moves to mate) */
function toW(sc,turn){ let v=sc.mate!=null?(sc.mate>0?MATE-sc.mate:sc.mate<0?-MATE-sc.mate:-MATE):Math.max(-3000,Math.min(3000,liteCp(sc.cp))); if(sc.mate===0) v=-MATE; return turn==="w"?v:-v; }
const winW=v=>Math.abs(v)>9000?(v>0?100:0):50+50*(2/(1+Math.exp(-0.00368208*v))-1);
const mateIn=v=>Math.abs(v)>9000?MATE-Math.abs(v):null;
function fmtEval(v){ if(Math.abs(v)>9000){ const n=MATE-Math.abs(v); return n===0?(v>0?"1-0":"0-1"):(v>0?"":"-")+"M"+n; } const p=v/100; return (p>0?"+":"")+(Math.abs(p)>=10?p.toFixed(0):p.toFixed(1)); }

/* ---------------- opening book (lichess chess-openings, already in the app as CROPENDATA) ---------------- */
let BOOK=null;
function book(){ if(BOOK) return BOOK; const full=new Map(), pre=new Set(); const src=String(window.CROPENDATA||"");
  src.split("\n").forEach(l=>{ const p=l.split("\t"); if(p.length<3) return; const mv=p[2].trim().split(/\s+/); for(let i=1;i<=mv.length;i++) pre.add(mv.slice(0,i).join(" ")); full.set(mv.join(" "),p[1]); });
  BOOK={full,pre,ok:full.size>0}; return BOOK; }

/* ---------------- analysis ---------------- */
const PV={p:1,n:3,b:3,r:5,q:9,k:0};
function material(fen,c){ let s=0; for(const ch of fen.split(" ")[0]){ const l=ch.toLowerCase(); if(PV[l]==null) continue; const w=ch!==l; if((c==="w")===w) s+=PV[l]; } return s; }
const PN={p:"pawn",n:"knight",b:"bishop",r:"rook",q:"queen",k:"king"};
function mvObj(fen,uci){ if(!uci||uci.length<4) return null; try{ const c=new (Chess())(fen); const m=c.move({from:uci.slice(0,2),to:uci.slice(2,4),promotion:uci[4]||"q"}); return m?{m,fen:c.fen(),c}:null; }catch(e){ return null; } }
/* the cheapest capture back on a square (so a plain trade is not counted as a sacrifice) */
function recapture(fen,sq){ try{ const c=new (Chess())(fen); const ms=c.moves({verbose:true}).filter(m=>m.to===sq&&m.captured).sort((a,b)=>PV[a.piece]-PV[b.piece]); if(!ms.length) return null; c.move(ms[0]); return c.fen(); }catch(e){ return null; } }
function parse(g){ const p=Analyzer.parsePgn(g.pgn); return {moves:p.moves,fens:[p.startFen].concat(p.moves.map(m=>m.after)),headers:p.headers}; }
/* analyse every position once (depth 12, two workers when the phone has the cores). Cached per game. */
async function analyse(g,P,onProgress){ load();
  try{ const f=JSON.parse(localStorage.getItem(KEY)||"null"); if(f&&f.an&&f.an[g.id]) S.an[g.id]=f.an[g.id]; }catch(e){}
  const hit=S.an[g.id]; if(hit&&hit.v===2&&hit.ev&&hit.ev.length===P.fens.length&&hit.d>=DEPTH) return hit;
  try{ if(window.CRSync&&CRSync.stopPre) CRSync.stopPre(); }catch(e){}
  const my=++gen, N=P.fens.length, ev=new Array(N), bm=new Array(N), ev2=new Array(N).fill(null); let done=0, next=0;
  const lanes=Math.max(1,Math.min(2,((navigator.hardwareConcurrency||2)>=4)?2:1));
  const ES=await engines(lanes); if(my!==gen) throw new Error("cancelled");
  const C=Chess();
  const lane=async E=>{ while(my===gen){ const i=next++; if(i>=N) break; const fen=P.fens[i], c=new C(fen), turn=fen.split(" ")[1];
      if(c.isCheckmate()){ ev[i]=turn==="w"?-MATE:MATE; bm[i]=""; }
      else if(c.isGameOver()){ ev[i]=0; bm[i]=""; }
      else { const info=await E.analyse(fen,DEPTH,MOVETIME,2); if(my!==gen) break; ev[i]=toW(info.score,turn); bm[i]=info.bm&&info.bm!=="(none)"?info.bm:(info.pv[0]||"");
        const l2=(info.lines||[])[1]; if(l2&&l2.pv&&l2.pv.length&&l2.pv[0]!==bm[i]) ev2[i]=toW(l2.score,turn); }
      done++; onProgress&&onProgress(done/N); } };
  await Promise.all(ES.map(lane)); if(my!==gen) throw new Error("cancelled");
  const rec={v:2,ev,bm,ev2,d:DEPTH,t:now()}; S.an[g.id]=rec; const ks=Object.keys(S.an); if(ks.length>12) ks.sort((a,b)=>S.an[a].t-S.an[b].t).slice(0,ks.length-12).forEach(k=>delete S.an[k]); save(); return rec; }

/* rough "played like" rating from accuracy (fitted to Chess.com's Game Rating: 64% ~ 100, 72% ~ 950, 90% ~ 2300) */
const GR=[[0,100],[64,100],[72,920],[78,1350],[84,1800],[89,2200],[93,2550],[97,2900],[100,3100]];
function gameRating(a){ for(let k=1;k<GR.length;k++){ const [x0,y0]=GR[k-1], [x1,y1]=GR[k]; if(a<=x1) return Math.round((y0+(y1-y0)*(a-x0)/(x1-x0))/50)*50||100; } return 3100; }
/* the move actually played can turn out better than what a quick search liked (a deep sacrifice):
   then the position before it was at least that good, and that move was the best one */
function settle(A,P){ for(let i=P.moves.length-1;i>=0;i--){ const m=P.moves[i], a=A.ev[i], b=A.ev[i+1]; if(a==null||b==null) continue;
    if(m.color==="w"?b>a:b<a){ if(A.ev2&&A.bm[i]!==m.uci) A.ev2[i]=a; A.ev[i]=Math.abs(b)>9000?(b>0?b-1:b+1):b; A.bm[i]=m.uci; } } return A; }
/* classify every move: Chess.com-style buckets from the drop in winning chances (0-100) for the side that moved */
function classify(g,P,A){ const B=book(), sans=P.moves.map(m=>m.san), out=[null]; let inBook=B.ok, openName="", lastBook=0;
  for(let i=1;i<=P.moves.length;i++){ const m=P.moves[i-1], c=m.color, fb=P.fens[i-1], fa=P.fens[i];
    const wb=winW(A.ev[i-1]), wa=winW(A.ev[i]), before=c==="w"?wb:100-wb, after=c==="w"?wa:100-wa, loss=Math.max(0,before-after);
    const acc=Math.max(0,Math.min(100,103.1668100711649*Math.exp(-0.04354415386753951*ACCK*loss)-3.166924740191411));
    const best=A.bm[i-1]||"", played=m.uci; let k;
    if(new (Chess())(fb).moves().length===1){ k="forced"; inBook=false; }
    else if(inBook&&i<=30&&B.pre.has(sans.slice(0,i).join(" "))){ k="book"; lastBook=i; const nm=B.full.get(sans.slice(0,i).join(" ")); if(nm) openName=nm; }
    else { inBook=false;
      const mB=mateIn(A.ev[i-1]), mA=mateIn(A.ev[i]), mine=v=>(c==="w")===(v>0);
      if(played.slice(0,4)===best.slice(0,4)&&loss<5) k="best";
      /* still mating, and the mate got no further away: as good as best */
      else if(mB!=null&&mA!=null&&mine(A.ev[i-1])&&mine(A.ev[i])&&mA<=mB) k="best"; else if(loss<2) k="excellent"; else if(loss<5) k="good"; else if(loss<10) k="inaccuracy"; else if(loss<20) k="mistake"; else k="blunder";
      const prev=out[i-1];
      /* Miss: the opponent had just gone wrong, or you had mate, and you let the chance go */
      if((k==="mistake"||k==="blunder"||k==="inaccuracy")&&((prev&&(prev.k==="mistake"||prev.k==="blunder"||prev.k==="miss")&&after>=35)||(mateIn(A.ev[i-1])!=null&&((c==="w")===(A.ev[i-1]>0))&&after>=50))) k="miss";
      if(k==="best"){
        /* Brilliant: a good sacrifice: after their best reply you are down material, yet still fine */
        const rep=mvObj(fa,A.bm[i]); const D=f=>material(f,c)-material(f,c==="w"?"b":"w"), mb=D(fb); let ma=rep?D(rep.fen):mb;
        if(rep&&rep.m.captured){ const rc=recapture(rep.fen,rep.m.to); if(rc) ma=Math.max(ma,D(rc)); }
        const mt=mateIn(A.ev[i]), mating=mt!=null&&mt>0&&((c==="w")===(A.ev[i]>0)); /* the second-best move: how much worse would it have been? */
        const e2=A.ev2&&A.ev2[i-1]; const w2=e2==null?null:(c==="w"?winW(e2):100-winW(e2)), gap=w2==null?0:before-w2;
        if(mb-ma>=2&&after>=50&&(before<85||mating)&&!(prev&&BAD.has(prev.k)&&gap<10)) k="brilliant";
        /* Great: the only good move, or the one move that punishes their mistake */
        else if(gap>=12&&after>=40&&!(before>=97&&after>=97)) k="great";
        else if(prev&&(prev.k==="mistake"||prev.k==="blunder"||prev.k==="miss")&&gap>=7&&after>=55) k="great"; } }
    out.push({i,k,c,san:m.san,uci:played,from:played.slice(0,2),to:played.slice(2,4),best,before,after,loss,acc,wa}); }
  /* turning points: who is better flips decisively */
  for(let i=1;i<out.length;i++){ const x=out[i]; const wb=winW(A.ev[i-1]), wa=winW(A.ev[i]); if(BAD.has(x.k)&&((wb>=60&&wa<=40)||(wb<=40&&wa>=60))) x.tp=true; }
  /* game accuracy, Lichess style: each move weighted by how sharp the position was (spread of winning chances nearby), mixed with the harmonic mean */
  const WP=A.ev.map(winW), win=Math.max(2,Math.min(8,Math.floor(P.moves.length/10))), wts=[];
  for(let i=0;i<WP.length;i++){ const a=Math.max(0,Math.min(i-Math.floor(win/2),WP.length-win)), seg=WP.slice(a,a+win), mu=seg.reduce((x,y)=>x+y,0)/seg.length;
    wts.push(Math.max(0.5,Math.min(12,Math.sqrt(seg.reduce((x,y)=>x+(y-mu)*(y-mu),0)/seg.length)))); }
  const acc=s=>{ const L=out.filter(x=>x&&x.c===s&&x.k!=="forced"); if(!L.length) return null; let sw=0, sa=0; L.forEach(x=>{ const w=wts[x.i-1]; sw+=w; sa+=w*x.acc; });
    const harm=L.length/L.reduce((a,x)=>a+1/Math.max(1,x.acc),0); return Math.round(((sa/sw+harm)/2)*10)/10; };
  const counts={w:{},b:{}}; out.forEach(x=>{ if(x){ counts[x.c][x.k]=(counts[x.c][x.k]||0)+1; } });
  openName=openName||g.opening||"";
  /* key moments for "Next key move" */
  const key=new Set(); if(lastBook) key.add(lastBook);
  out.forEach(x=>{ if(x&&(x.k==="brilliant"||x.k==="great"||x.k==="mistake"||x.k==="miss"||x.k==="blunder"||x.tp)) key.add(x.i); });
  key.add(P.moves.length);
  return {mv:out,acc:{w:acc("w"),b:acc("b")},counts,opening:openName,lastBook,keys:[...key].sort((a,b)=>a-b)}; }

/* one plain-English sentence for a move */
function explain(G,i){ const x=G.C.mv[i]; if(!x) return ""; const me=G.g.me, mine=x.c===me, your=mine?"your":"their", you=mine?"you":"they", them=mine?"them":"you";
  const P=G.P, A=G.A, fb=P.fens[i-1], fa=P.fens[i], q=Q[x.k].n;
  if(x.k==="forced") return `Forced — ${x.san} was the only legal move`;
  if(x.k==="book") return (i===G.C.lastBook?"Last book move":"Book move")+(G.C.opening?" — "+G.C.opening:"");
  const bestSan=(mvObj(fb,x.best)||{m:{}}).m.san||"";
  if(x.k==="brilliant") return `Brilliant — ${x.san} gives up material, and it works`;
  if(x.k==="great"){ const pv=G.C.mv[i-1]; return pv&&BAD.has(pv.k)?`Great — ${x.san} punishes ${mine?"their":"your"} mistake`:`Great — ${x.san} was the only good move here`; }
  if(x.k==="best"){ const mt=mateIn(A.ev[i]); if(mt!=null&&mt>0&&((x.c==="w")===(A.ev[i]>0))) return `Best — ${x.san} and mate in ${mt} is coming`; const pm=mvObj(fb,x.uci); if(pm&&pm.m.captured) return `Best — ${x.san} wins the ${PN[pm.m.captured]}`; return `Best move — ${x.san}`; }
  if(x.k==="excellent") return `Excellent — ${x.san} is nearly as good as the top move`;
  if(x.k==="good") return `Good — ${x.san} is fine${bestSan?`, ${bestSan} was a bit better`:""}`;
  /* bad moves: what does it allow, or what did it miss? */
  const rep=mvObj(fa,A.bm[i]), mtA=mateIn(A.ev[i]), mtB=mateIn(A.ev[i-1]);
  if(x.k==="miss"){ if(mtB!=null&&mtB>0) return `Miss — ${you} had mate in ${mtB} with ${bestSan}`; const bm=mvObj(fb,x.best); if(bm&&bm.m.captured) return `Miss — ${bestSan} wins the ${PN[bm.m.captured]} on ${bm.m.to}`; return `Miss — ${bestSan} kept ${your} big chance`; }
  if(mtA!=null&&mtA>0&&((x.c==="w")!==(A.ev[i]>0))) return `${q} — allows mate in ${mtA}`;
  if(rep&&rep.m.captured&&PV[rep.m.captured]>=1){ const own=mvObj(fb,x.uci); const traded=own&&own.m.captured&&PV[own.m.captured]>=PV[rep.m.captured];
    if(!traded) return `${q} — ${x.k==="blunder"?"hangs":"loses"} ${your} ${PN[rep.m.captured]} on ${rep.m.to}`; }
  if(rep&&rep.m.san&&/[+#]$/.test(rep.m.san)&&x.k!=="inaccuracy") return `${q} — allows ${rep.m.san}, a strong check`;
  const bm=mvObj(fb,x.best); if(bm&&bm.m.captured&&PV[bm.m.captured]>=1) return `${q} — misses ${bestSan}, winning the ${PN[bm.m.captured]}`;
  return `${q} — ${bestSan?bestSan+" was better":"there was a better move"}`; }

/* ---------------- shell: page, sub-screens, shared Back ---------------- */
let PAGE=null, ROOT=null, VIEW="inbox", CUR=null, opened=false;
function page(){ css(); const p=CR52.show("review2"); p.classList.add("r2-page"); PAGE=p; ROOT=document.createElement("div"); ROOT.className="r2-root"; p.appendChild(ROOT); opened=true; return ROOT; }
function root(){ if(!PAGE||!PAGE.isConnected||!PAGE.classList.contains("on")||!ROOT||!ROOT.isConnected) page(); return ROOT; }
function setView(v){ VIEW=v; document.body.classList.toggle("r2-full",v==="guided"||v==="rematch"); closeMenu(); stopAuto(); try{ speechSynthesis.cancel(); }catch(e){} top0(); }
/* the app's one Back button (added by CR52 to every page) steps back inside Review 2 first */
document.addEventListener("click",e=>{ const b=e.target.closest&&e.target.closest(".bk70"); if(!b||!PAGE||b.parentNode!==PAGE||!PAGE.classList.contains("on")) return;
  if(VIEW==="inbox") { top0(); return; } e.stopPropagation(); e.preventDefault();
  if(VIEW==="guided"&&CUR) summary(CUR.g); else { stopEngines(); inbox(); } },true);
if(window.CR52) CR52.onClose(()=>{ if(!opened) return; opened=false; document.body.classList.remove("r2-full"); stopEngines(); stopAuto(); closeMenu(); try{ speechSynthesis.cancel(); }catch(e){} CUR=null; top0(); });
function toast(t){ const o=document.querySelector(".r2-toast"); if(o) o.remove(); const d=document.createElement("div"); d.className="r2-toast"; d.textContent=t; document.body.appendChild(d); setTimeout(()=>d.remove(),2200); }

/* ---------------- Screen 1: inbox ---------------- */
function oppOf(g){ return g.me==="w"?g.black:g.white; }
function ago(t){ const d=now()-t; if(d<36e5) return Math.max(1,Math.round(d/6e4))+" min ago"; if(d<864e5) return Math.round(d/36e5)+"h ago"; if(d<2*864e5) return "Yesterday";
  return new Date(t).toLocaleDateString(undefined,{month:"short",day:"numeric"}); }
const RES={W:"WIN",L:"LOSS",D:"DRAW"};
function open(){ setView("inbox"); page(); inbox(true); }
function inbox(autoSync){ setView("inbox"); const R=root(); const a=accts(); const games=cached();
  const wk=weekCount(), due=dueList();
  let h=`<div><h2 class="r2-h">Review 2</h2><p class="r2-sub">Your latest games. Walk through one in under 2 minutes.</p></div>`;
  if(!a.cc&&!a.li){ h+=`<div class="r2-card r2-acform"><p class="r2-sub" style="margin-bottom:8px">Add your Chess.com or Lichess username and your latest games show up here.</p>${window.CRAcct?CRAcct.form("r2acct",""):""}</div>`;
    R.innerHTML=h; const f=R.querySelector("#r2acct"); if(f&&CRAcct.wire) CRAcct.wire(R,()=>setTimeout(()=>inbox(true),300)); return; }
  h+=`<div class="r2-bar0">${a.cc?`<span class="r2-acct"><i></i>Chess.com <small>${E_(a.cc)}</small></span>`:""}${a.li?`<span class="r2-acct li"><i></i>Lichess <small>${E_(a.li)}</small></span>`:""}<span class="r2-sp"></span>
    <span class="r2-pill" title="Games reviewed this week">${IC.crown}${Math.min(wk,99)}/${WEEK_GOAL} games reviewed this week</span>
    <button type="button" class="r2-iconbtn" id="r2sync" aria-label="Refresh games">${IC.refresh}</button></div>`;
  if(due.length) h+=`<button type="button" class="r2-due" id="r2due">${IC.target}<span><b>${due.length} mistake${due.length>1?"s":""} ready for rematch</b><small>Positions from your games. Find the move you missed.</small></span><span class="r2-go">Play</span></button>`;
  h+=`<div id="r2list"></div><div class="r2-msg" id="r2note" role="status"></div>`;
  R.innerHTML=h;
  $("r2sync").onclick=()=>doSync(true); const d=$("r2due"); if(d) d.onclick=()=>rematch();
  paintList(games);
  const fresh=games&&S.games&&now()-S.games.t<3*6e4;
  if(autoSync!==false&&!fresh) doSync(false); else if(!games) doSync(false); }
function paintList(games){ const L=$("r2list"); if(!L) return; load();
  try{ const f=JSON.parse(localStorage.getItem(KEY)||"null"); if(f&&f.an) Object.assign(S.an,f.an); }catch(e){}
  if(!games){ L.innerHTML=`<div class="r2-list"><div class="r2-skel" style="height:220px;border-radius:22px"></div><div class="r2-skel"></div><div class="r2-skel"></div><div class="r2-skel"></div></div>`; return; }
  if(!games.length){ L.innerHTML=`<div class="r2-card"><b>No games found yet</b><p class="r2-sub">Play a game on Chess.com or Lichess, then tap Refresh.</p></div>`; return; }
  const isReady=id=>!!(S.an&&S.an[id]&&S.an[id].v===2&&S.an[id].d>=DEPTH);
  const g=games[0], o=oppOf(g);
  let h=`<div class="r2-inwrap"><section class="r2-hero" aria-label="Your last game"><div class="r2-k">Your last game</div>
    <div class="r2-vs"><b>vs ${E_(o.n)}</b>${o.r?`<small>(${o.r})</small>`:""}<span class="r2-res ${g.res}">${RES[g.res]}</span></div>
    <div class="r2-meta"><span>${tcLabel(g.tc,g.cls)}</span>${g.opening?`<span>${IC.book}${E_(g.opening)}</span>`:""}<span>${g.src==="li"?"Lichess":"Chess.com"} · ${ago(g.end)}</span>${S.reviewed[g.id]?`<span style="color:#a7d98b">${IC.check}Reviewed</span>`:isReady(g.id)?`<span style="color:var(--r2gold2)">${IC.check}Ready</span>`:""}</div>
    <button type="button" class="r2-cta" data-g="0">${IC.play}Start Review</button></section>`;
  if(games.length>1){ h+=`<div><div class="r2-sec" style="margin-bottom:10px"><span>Recent games</span></div><div class="r2-list">`;
    games.slice(1,10).forEach((x,j)=>{ const op=oppOf(x), rv=!!S.reviewed[x.id], rdy=isReady(x.id);
      h+=`<button type="button" class="r2-row" data-g="${j+1}" aria-label="${rv?"Reviewed":"Unreviewed"} game vs ${E_(op.n)}">${rv?`<span class="r2-done" title="Reviewed">${IC.check}</span>`:`<span class="r2-dot" title="Unreviewed"></span>`}
        <span><b>vs ${E_(op.n)}${op.r?` <span style="color:var(--r2mute);font-weight:600">(${op.r})</span>`:""}</b><small>${[tcLabel(x.tc,x.cls),x.opening,ago(x.end),!rv&&rdy?"Ready":null].filter(Boolean).map(E_).join(" · ")}</small></span>
        <span class="r2-res ${x.res}">${RES[x.res]}</span></button>`; });
    h+=`</div></div>`; }
  h+=`</div>`; L.innerHTML=h;
  L.querySelectorAll("[data-g]").forEach(b=>b.onclick=()=>summary(games[+b.dataset.g])); }
function doSync(force){ const b=$("r2sync"), n=$("r2note"); if(b) b.classList.add("r2-spin"); if(n){ n.className="r2-msg"; n.textContent=cached()?"Checking for new games…":"Loading your games…"; }
  sync(force).then(r=>{ if(VIEW!=="inbox") return; if(b) b.classList.remove("r2-spin"); if(!r) return; paintList(r.list); if(n) n.textContent=r.partial.length?`Couldn't reach ${r.partial.join(" and ")} right now. Showing the rest.`:""; })
   .catch(e=>{ if(VIEW!=="inbox") return; if(b) b.classList.remove("r2-spin"); const have=cached(); if(!have) paintList([]);
     if(n){ n.className="r2-msg r2-err"; n.textContent=e&&e.off?"You're offline. Showing your saved games.":`Couldn't reach ${(e&&e.sites||["the game sites"]).join(" or ")}. Check the username in Settings, or try Refresh.`; } }); }

/* ---------------- Screen 2a: summary ---------------- */
async function summary(g){ setView("summary"); const R=root(); stopEngines();
  let P; try{ P=parse(g); }catch(e){ R.innerHTML=`<div class="r2-card"><b>This game can't be read</b><p class="r2-sub">${E_(e.message||"")}</p></div>`; return; }
  const W=g.white, Bk=g.black, meW=g.me==="w";
  R.innerHTML=`<div><h2 class="r2-h">Game review</h2><p class="r2-sub">${E_(W.n)} vs ${E_(Bk.n)} · <span class="r2-res ${g.res}" style="vertical-align:1px">${RES[g.res]}</span> · ${tcLabel(g.tc,g.cls)}</p></div>
   <div class="r2-sumwrap"><div class="r2-card" style="display:grid;gap:12px">
     <div class="r2-accs"><div class="r2-acc ${meW?"me":""}"><div class="r2-n" id="r2aw">…</div><small>${E_(W.n)}${meW?'<span class="r2-you">YOU</span>':""}</small><small>White accuracy</small><small class="r2-gr" id="r2rw"></small></div>
       <div class="r2-acc ${meW?"":"me"}"><div class="r2-n" id="r2ab">…</div><small>${E_(Bk.n)}${meW?"":'<span class="r2-you">YOU</span>'}</small><small>Black accuracy</small><small class="r2-gr" id="r2rb"></small></div></div>
     <div id="r2gr"><div class="r2-prog" aria-label="Analysing"><i id="r2pi"></i></div><p class="r2-sub" id="r2pt" style="margin-top:6px">Stockfish is checking every move…</p></div>
     <button type="button" class="r2-cta" id="r2go" disabled>${IC.play}Start Guided Review</button></div>
   <div class="r2-card" id="r2cnt"></div></div>`;
  paintCounts(null,g); const t0=performance.now();
  let A; try{ A=await analyse(g,P,f=>{ const i=$("r2pi"), t=$("r2pt"); if(i) i.style.width=Math.round(f*100)+"%"; if(t) t.textContent=`Stockfish is checking every move… ${Math.round(f*100)}%`; }); }
  catch(e){ if(String(e.message)==="cancelled") return; const t=$("r2pt"); if(t){ t.className="r2-sub r2-err"; t.textContent="The engine couldn't start on this device. Try again, or close other tabs."; } return; }
  if(VIEW!=="summary") return;
  settle(A,P); const C=classify(g,P,A); CUR={g,P,A,C};
  /* the engine sometimes liked the played move at first and only saw the refutation one move later: find another move to show */
  for(const x of C.mv){ if(!x||!BAD.has(x.k)||(x.best&&x.best!==x.uci)) continue; try{ const E=(await engines(1))[0]; const info=await E.analyse(P.fens[x.i-1],DEPTH,MOVETIME,3);
      const alt=(info.lines||[]).map(l=>l.pv[0]).find(u=>u&&u!==x.uci); x.best=alt||""; }catch(e){ x.best=""; } if(VIEW!=="summary") return; } window.CRR2._last={ms:Math.round(performance.now()-t0),n:P.fens.length};
  /* save your missed chances for a rematch in 1, 3 and 7 days */
  let added=0; C.mv.forEach(x=>{ if(!x||x.c!==g.me||!(x.k==="mistake"||x.k==="blunder"||x.k==="miss")||!x.best) return; const fb=P.fens[x.i-1]; const bm=mvObj(fb,x.best); if(!bm) return;
    if(addSR({id:g.id+"#"+x.i,gid:g.id,ply:x.i,fen:fb,best:x.best,bestSan:bm.m.san,played:x.san,k:x.k,expl:explain(CUR,x.i),vs:oppOf(g).n})) added++; }); if(added) save();
  $("r2aw").textContent=C.acc.w==null?"–":C.acc.w.toFixed(1); $("r2ab").textContent=C.acc.b==null?"–":C.acc.b.toFixed(1);
  $("r2rw").textContent=C.acc.w==null?"":"Game rating "+gameRating(C.acc.w); $("r2rb").textContent=C.acc.b==null?"":"Game rating "+gameRating(C.acc.b);
  $("r2gr").innerHTML=graph(A,C)+`<p class="r2-sub" style="margin-top:6px">${C.opening?E_(C.opening)+" · ":""}${C.keys.length} key moment${C.keys.length===1?"":"s"} to look at</p>`;
  paintCounts(C,g); const go=$("r2go"); go.disabled=false; go.onclick=()=>guided(); }
function graph(A,C){ const N=A.ev.length-1, Wd=300, H=64; if(N<1) return "";
  const pts=A.ev.map((v,i)=>[(i/N)*Wd,H*(1-winW(v)/100)]); const line=pts.map(p=>p[0].toFixed(1)+","+p[1].toFixed(1)).join(" ");
  const marks=C.mv.filter(x=>x&&(x.k==="blunder"||x.k==="mistake"||x.k==="miss"||x.k==="brilliant")).map(x=>`<circle cx="${pts[x.i][0].toFixed(1)}" cy="${pts[x.i][1].toFixed(1)}" r="3.2" fill="${Q[x.k].c}" stroke="#000" stroke-width=".8"/>`).join("");
  return `<svg class="r2-graph r2-evalbar-graph" viewBox="0 0 ${Wd} ${H}" preserveAspectRatio="none" role="img" aria-label="Evaluation graph"><polygon points="0,${H} ${line} ${Wd},${H}" fill="#f3f1ea"/><line x1="0" y1="${H/2}" x2="${Wd}" y2="${H/2}" stroke="#8a8478" stroke-width=".6" stroke-dasharray="3 3"/>${marks}</svg>`; }
function paintCounts(C,g){ const el=$("r2cnt"); if(!el) return; const meW=g.me==="w";
  let h=`<div class="r2-cnt"><span></span><span></span><span class="r2-hd">${E_(meW?"You":g.white.n)}</span><span class="r2-hd">${E_(meW?g.black.n:"You")}</span>`;
  ROWS.forEach(k=>{ const cw=C?(C.counts.w[k]||0):null, cb=C?(C.counts.b[k]||0):null;
    h+=`<span class="r2-lb">${Q[k].n}</span>${badge(k)}<span class="r2-v ${cw===0?"z":""}">${cw==null?"·":cw}</span><span class="r2-v ${cb===0?"z":""}">${cb==null?"·":cb}</span>`; });
  el.innerHTML=h+`</div>`; }

/* ---------------- Screen 2b: guided review ---------------- */
let BD=null, G=null, AUTO=null;
function stopAuto(){ if(AUTO){ clearTimeout(AUTO.id); AUTO=null; } }
function guided(){ if(!CUR) return; setView("guided"); const R=root(); markReviewed(CUR.g.id);
  G=Object.assign(CUR,{ply:0,mode:"view",sel:null,lines:false,orient:CUR.g.me,voice:!!(load().ui.voice),hint:false,msg:""});
  R.innerHTML=`<div class="r2-gv" id="r2gv">
    <div class="r2-coach" id="r2coach" aria-live="polite"></div>
    <div class="r2-brow"><div class="r2-evalbar" id="r2eb" aria-hidden="true"><i></i><span></span></div><div class="r2-bd" id="r2bd"></div></div>
    <div class="r2-panel"><div class="r2-lines" id="r2lines" hidden></div><div class="r2-moves" id="r2mv"></div></div>
    <div class="r2-bar"><button type="button" id="r2prev" aria-label="Previous move">${IC.prev}</button><button type="button" class="r2-nk" id="r2nk">Next Key Move ${IC.fwd}</button><button type="button" id="r2next" aria-label="Next move">${IC.next}</button><button type="button" id="r2an" aria-label="Self analysis" aria-pressed="false">${IC.search}</button><button type="button" id="r2more" aria-label="More options">${IC.more}</button></div></div>`;
  /* mobile: the raw engine lines sit right under the coach bubble, still inside the one screen */
  if(!matchMedia("(min-width:900px)").matches){ const l=$("r2lines"); $("r2coach").after(l); }
  BD=CR52.board($("r2bd"),sq=>tap(sq)); BD.orient=G.orient;
  $("r2prev").onclick=()=>{ stopAuto(); go(G.mode==="view"?G.ply-1:G.ply); };
  $("r2next").onclick=()=>{ stopAuto(); go(G.ply+1); };
  $("r2nk").onclick=()=>nextKey();
  $("r2an").onclick=()=>{ G.lines=!G.lines; $("r2an").classList.toggle("r2-on",G.lines); $("r2an").setAttribute("aria-pressed",G.lines); $("r2lines").hidden=!G.lines; if(G.lines) live(); };
  $("r2more").onclick=()=>menu();
  paintMoves(); go(0); }
const N_=()=>G.P.moves.length;
function go(i,silent){ i=Math.max(0,Math.min(N_(),i)); G.ply=i; G.mode="view"; G.sel=null; G.hint=false; G.msg=""; draw(); if(!silent) speak(); }
function viewFen(){ return G.mode==="view"?G.P.fens[G.ply]:G.P.fens[G.ply-1]; }
function draw(){ if(!G||!BD) return; const i=G.ply, x=G.C.mv[i], fen=viewFen(); const o={loose:false,hl:[],arrows:[],dots:[]};
  if(G.mode==="view"&&x){ o.hl.push({sq:x.from,c:"#f6eb72",o:.5},{sq:x.to,c:"#f6eb72",o:.6}); }
  if(G.mode==="best"&&x&&x.best){ o.arrows.push({u:x.best,c:"green"}); o.hl.push({sq:x.best.slice(0,2),c:"#81b64c",o:.45}); }
  if(G.mode==="retry"){ if(G.hint&&x&&x.best) o.hl.push({sq:x.best.slice(0,2),c:"#f0c13a",o:.6}); if(G.sel){ o.hl.push({sq:G.sel,c:"#d8b25a",o:.55}); o.dots=legalFrom(fen,G.sel).map(m=>m.to); }
    if(G.tryMv) o.hl.push({sq:G.tryMv.slice(0,2),c:G.tryOk?"#81b64c":"#e8453c",o:.5},{sq:G.tryMv.slice(2,4),c:G.tryOk?"#81b64c":"#e8453c",o:.6}); }
  BD.orient=G.orient; BD.draw(fen,o);
  /* the badge for the move just played, on its square */
  try{ BD.svg.querySelectorAll(".r2-q-ov").forEach(n=>n.remove()); const k=G.mode==="view"&&x?x.k:(G.mode==="retry"&&G.tryMv&&G.tryOk?"best":null), sq=G.mode==="view"&&x?x.to:(G.tryMv||"").slice(2,4);
    if(k&&sq){ const f="abcdefgh".indexOf(sq[0]), r=+sq[1]-1, X=G.orient==="w"?f*45:(7-f)*45, Y=G.orient==="w"?(7-r)*45:r*45; BD.svg.insertAdjacentHTML("beforeend",boardBadge(k,X,Y)); }
    /* keep coordinates above everything we add */
    BD.svg.querySelectorAll("text.crd").forEach(t=>BD.svg.appendChild(t)); }catch(e){}
  evalbar(); coach(); paintBar(); markMove(); if(G.lines) live(); }
function evalbar(){ const eb=$("r2eb"); if(!eb) return; const v=G.A.ev[G.mode==="view"?G.ply:G.ply-1]||0, w=winW(v);
  eb.classList.toggle("flip",G.orient==="b"); eb.querySelector("i").style.height=w+"%"; const s=eb.querySelector("span"); s.textContent=fmtEval(v).replace("+","");
  const whiteAhead=v>=0; s.className=(whiteAhead===(G.orient==="w"))?"":"up"; }
function coach(){ const el=$("r2coach"); if(!el) return; const i=G.ply, x=G.C.mv[i];
  let b="", t="", acts="";
  if(G.mode==="retry"){ const side=G.P.fens[i-1].split(" ")[1]==="w"?"White":"Black";
    b=`<span class="r2-q-badge" style="width:24px;height:24px;color:var(--r2gold)">${IC.target}</span>`;
    t=G.msg||`Find a better move for ${side}. Play it on the board.`;
    acts=`${G.tryOk?`<button type="button" class="r2-mini r2-on" data-a="cont">Continue</button>`:`<button type="button" class="r2-mini" data-a="hint">${IC.bulb}Hint</button>`}<button type="button" class="r2-mini" data-a="cancel" aria-label="Stop retry">${IC.x}</button>`; }
  else if(G.mode==="best"){ const bm=mvObj(G.P.fens[i-1],x.best); b=badge("best"); t=`<b>${E_(bm?bm.m.san:x.best)}</b> was the best move here. You played ${E_(x.san)}.`; acts=`<button type="button" class="r2-mini r2-on" data-a="back">Back</button>`; }
  else if(!x){ b=`<span class="r2-q-badge" style="width:24px;height:24px;color:var(--r2gold)">${IC.book}</span>`; t=`Start position. Tap <b>Next Key Move</b> to jump to the first big moment.`; }
  else { b=badge(x.k); t=(x.tp&&BAD.has(x.k)?`<span class="r2-tp">Turning point</span>`:"")+E_(explain(G,i)).replace(/^([^—]+)—/,"<b>$1</b>—");
    if(i===N_()) t+=` <span style="color:var(--r2mute)">· Game over: ${RES[G.g.res].toLowerCase()} for you.</span>`;
    if(BAD.has(x.k)&&x.best) acts=`<button type="button" class="r2-mini" data-a="retry">${IC.undo}Retry</button><button type="button" class="r2-mini" data-a="best">${IC.eye}Show Best</button>`; }
  const seen=!!load().ui.voiceSeen;
  el.innerHTML=b+`<div class="r2-say">${t}</div><button type="button" class="r2-spk${G.voice?" r2-on":""}${seen?"":" r2-new"}" data-a="voice" aria-pressed="${G.voice}" aria-label="${G.voice?"Voice on: tap to mute the coach":"Voice off: tap to hear the coach"}">${G.voice?IC.voice:IC.mute}<span>Voice</span></button>${acts?`<div class="r2-acts">${acts}</div>`:""}`;
  el.querySelectorAll("[data-a]").forEach(btn=>btn.onclick=()=>act(btn.dataset.a)); }
function act(a){ stopAuto();
  if(a==="retry"){ G.mode="retry"; G.sel=null; G.tryMv=null; G.tryOk=false; G.msg=""; G.hint=false; draw(); }
  else if(a==="best"){ G.mode="best"; draw(); }
  else if(a==="back"||a==="cancel"){ G.mode="view"; G.tryMv=null; G.tryOk=false; draw(); }
  else if(a==="hint"){ G.hint=true; G.msg=`Hint: move the highlighted piece.`; draw(); }
  else if(a==="voice"){ setVoice(!G.voice); }
  else if(a==="cont"){ G.tryMv=null; G.tryOk=false; G.mode="view"; nextKey(); } }
function paintBar(){ const p=$("r2prev"), n=$("r2next"), k=$("r2nk"); if(!p) return; p.disabled=G.ply<=0&&G.mode==="view"; n.disabled=G.ply>=N_();
  const nk=G.C.keys.find(x=>x>G.ply); k.disabled=!nk&&!AUTO; k.innerHTML=AUTO?`Skip ahead ${IC.fwd}`:nk?`Next Key Move ${IC.fwd}`:`Review done ${IC.check}`; }
/* plays the routine moves quickly, then stops on the next moment that matters */
function nextKey(){ if(AUTO){ const t=AUTO.target; stopAuto(); go(t); return; } const t=G.C.keys.find(x=>x>G.ply); if(!t) return;
  if(G.mode!=="view"){ G.mode="view"; }
  const reduce=matchMedia("(prefers-reduced-motion: reduce)").matches; if(reduce||t-G.ply<=1){ go(t); return; }
  const step=()=>{ if(!G||!AUTO) return; if(G.ply+1>=t){ AUTO=null; go(t); return; } go(G.ply+1,true); AUTO={id:setTimeout(step,Math.max(90,Math.min(260,1400/(t-G.ply)))),target:t}; paintBar(); };
  AUTO={id:setTimeout(step,10),target:t}; paintBar(); }
function paintMoves(){ const el=$("r2mv"); if(!el) return; let h="<table>"; const M=G.C.mv;
  for(let i=1;i<=N_();i+=2){ const a=M[i], b=M[i+1]; const cell=x=>x?`<td><button type="button" data-i="${x.i}">${(BAD.has(x.k)||x.k==="brilliant"||x.k==="great")?badge(x.k):""}${E_(x.san)}</button></td>`:"<td></td>";
    h+=`<tr><td class="r2-no">${(i+1)/2}.</td>${cell(a)}${cell(b)}</tr>`; }
  el.innerHTML=h+"</table>"; el.onclick=e=>{ const b=e.target.closest("[data-i]"); if(b){ stopAuto(); go(+b.dataset.i); } }; }
function markMove(){ const el=$("r2mv"); if(!el) return; el.querySelectorAll(".r2-cur").forEach(b=>b.classList.remove("r2-cur")); const b=el.querySelector(`[data-i="${G.ply}"]`); if(b){ b.classList.add("r2-cur"); const r=b.getBoundingClientRect(), R=el.getBoundingClientRect(); if(r.top<R.top||r.bottom>R.bottom) el.scrollTop+=r.top-R.top-R.height/2; } }
/* Retry: play a better move on the board */
function legalFrom(fen,sq){ try{ return new (Chess())(fen).moves({square:sq,verbose:true}); }catch(e){ return []; } }
function tap(sq){ if(!G) return; if(G.mode==="rematch") return; if(G.mode!=="retry"||G.tryOk||G.busy) return; const fen=viewFen(); const c=new (Chess())(fen); const turn=c.turn();
  if(G.sel&&G.sel!==sq){ const ms=legalFrom(fen,G.sel).filter(m=>m.to===sq); if(ms.length){ const from=G.sel; G.sel=null;
      if(ms.some(m=>m.promotion)) CR52.promo(turn,t=>{ if(t) tryMove(from+sq+t); else draw(); }); else tryMove(from+sq); return; } }
  const p=c.get(sq); if(p&&p.color===turn){ G.sel=sq; G.tryMv=null; draw(); } else if(G.sel){ G.sel=null; draw(); } }
async function tryMove(uci){ const x=G.C.mv[G.ply], fen=viewFen(); G.tryMv=uci; G.busy=true;
  let ok=uci.slice(0,4)===x.best.slice(0,4); if(!ok){ G.msg="Checking…"; draw(); try{ const mo=mvObj(fen,uci); const E=(await engines(1))[0]; const info=await E.analyse(mo.fen,10,500,1); const v=toW(info.score,mo.fen.split(" ")[1]);
      const w=winW(v), mover=x.c, after=mover==="w"?w:100-w; ok=x.before-after<3; }catch(e){ ok=false; } }
  if(!G||G.mode!=="retry") return; G.busy=false; const mo=mvObj(fen,uci);
  if(ok){ G.tryOk=true; G.msg=`<b>Great find!</b> ${E_(mo?mo.m.san:uci)} ${uci.slice(0,4)===x.best.slice(0,4)?"is the best move.":"works just as well."}`; const id=G.g.id+"#"+G.ply; if(load().sr.some(y=>y.id===id)) srResult(id,true); try{ BD.draw(mo.fen,{loose:false}); }catch(e){} }
  else { G.tryOk=false; G.msg=`<b>Not quite — try again.</b> ${E_(mo?mo.m.san:"")} isn't the answer.`; setTimeout(()=>{ if(G&&G.mode==="retry"&&!G.tryOk){ G.tryMv=null; draw(); } },900); }
  draw(); if(ok&&mo){ try{ BD.draw(mo.fen,{loose:false,hl:[{sq:uci.slice(0,2),c:"#81b64c",o:.45},{sq:uci.slice(2,4),c:"#81b64c",o:.6}]}); const f="abcdefgh".indexOf(uci[2]), r=+uci[3]-1, X=G.orient==="w"?f*45:(7-f)*45, Y=G.orient==="w"?(7-r)*45:r*45; BD.svg.insertAdjacentHTML("beforeend",boardBadge("best",X,Y)); BD.svg.querySelectorAll("text.crd").forEach(t=>BD.svg.appendChild(t)); }catch(e){} } }
/* raw Stockfish lines (multi-PV) for the position on the board */
let liveTok=0;
async function live(){ const el=$("r2lines"); if(!el||!G) return; const fen=viewFen(), tok=++liveTok; el.innerHTML=`<div style="color:var(--r2mute)">Stockfish thinking…</div>`;
  const c=new (Chess())(fen); if(c.isGameOver()){ el.innerHTML=`<div style="color:var(--r2mute)">Game over in this position.</div>`; return; }
  try{ const E=(await engines(1))[0]; const info=await E.analyse(fen,LIVE_DEPTH,1500,3); if(tok!==liveTok||!G) return; const turn=fen.split(" ")[1];
    const L=(info.lines&&info.lines.length?info.lines:[info]).slice(0,3).map(l=>{ const cc=new (Chess())(fen); const sans=[]; for(const u of l.pv.slice(0,7)){ try{ const m=cc.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]||"q"}); if(!m) break; sans.push(m.san); }catch(e){ break; } }
      return `<div><b>${fmtEval(toW(l.score,turn))}</b>${E_(sans.join(" "))}</div>`; });
    el.innerHTML=L.join("")+`<div style="color:var(--r2mute);font-size:11.5px">Stockfish, depth ${info.depth||LIVE_DEPTH}</div>`; }catch(e){ if(tok===liveTok) el.innerHTML=`<div style="color:var(--r2mute)">Engine busy. Try again in a moment.</div>`; } }
/* the one overflow menu */
function closeMenu(){ const m=document.querySelector(".r2-menu"); if(m) m.remove(); }
function menu(){ closeMenu(); const d=document.createElement("div"); d.className="r2-menu"; d.setAttribute("role","dialog"); d.setAttribute("aria-label","More options");
  d.innerHTML=`<div><button type="button" data-m="flip">${IC.flip}Flip board</button><button type="button" data-m="voice">${IC.voice}Coach voice</button><button type="button" data-m="switch">${IC.list}Switch game</button><button type="button" data-m="share">${IC.share}Share game</button></div>`;
  d.onclick=e=>{ const b=e.target.closest("[data-m]"); closeMenu(); if(!b) return; const m=b.dataset.m;
    if(m==="flip"){ G.orient=G.orient==="w"?"b":"w"; draw(); }
    else if(m==="voice") voiceSheet();
    else if(m==="switch"){ stopEngines(); inbox(false); }
    else if(m==="share") share(); };
  document.body.appendChild(d); }
/* the coach's voice: reads each comment, like a coach talking you through the game */
function setVoice(on){ G.voice=on; const u=load().ui; u.voice=on; u.voiceSeen=1; save(); if(!window.speechSynthesis){ toast("Voice isn't available in this browser"); G.voice=false; }
  coach(); if(G.voice){ const first=!load().ui.vtip; if(first){ load().ui.vtip=1; save(); } toast(first?"Coach voice on. Change the voice in the ⋯ menu":"Coach voice on"); speak(); } else { try{ speechSynthesis.cancel(); }catch(x){} toast("Coach voice off"); } }
/* voices: whatever the phone or computer offers, best-sounding first. The choice, speed and pitch are saved in r2_state_v1. */
let VOICE=null;
function voiceScore(v){ let n=0; const nm=v.name||"";
  if(/natural|neural|enhanced|premium|wavenet|studio|siri/i.test(nm)) n+=6; if(/online/i.test(nm)) n+=4; if(/google|samsung/i.test(nm)) n+=3;
  if(v.localService===false) n+=2; if(/^en[-_](us|gb|au|ie|ca|za|in|nz)/i.test(v.lang)) n+=1; const nl=(navigator.language||"").toLowerCase(); if(nl&&String(v.lang).toLowerCase()===nl) n+=1;
  if(/compact|espeak|robot/i.test(nm)) n-=5; return n; }
function voices(all){ try{ const vs=speechSynthesis.getVoices()||[]; return vs.filter(v=>all||/^en/i.test(v.lang)).sort((a,b)=>voiceScore(b)-voiceScore(a)||a.name.localeCompare(b.name)); }catch(e){ return []; } }
function pickVoice(){ if(VOICE) return VOICE; const want=load().ui.voiceName, vs=voices(true); if(want){ const v=vs.find(x=>x.name===want); if(v) return VOICE=v; } return VOICE=voices(false)[0]||vs[0]||null; }
const isNice=v=>voiceScore(v)>=6;
try{ window.speechSynthesis&&speechSynthesis.addEventListener&&speechSynthesis.addEventListener("voiceschanged",()=>{ VOICE=null; const d=document.querySelector(".r2-vsheet"); if(d) voiceSheet(true); }); }catch(e){}
/* how a coach would say it: whole sentences, squares as "E 4", pieces as words */
function spoken(t){ const sp={K:"king",Q:"queen",R:"rook",B:"bishop",N:"knight"};
  t=t.replace(/\bO-O-O\b/g,"castling long").replace(/\bO-O\b/g,"castling");
  t=t.replace(/\b([KQRBN])([a-h1-8])?(x?)([a-h])([1-8])(=[QRBN])?([+#]?)/g,(m,p,dis,x2,f,r,pr,ch)=>(x2?sp[p]+" takes on ":sp[p]+" to ")+f.toUpperCase()+" "+r+(ch==="+"?" with check":ch==="#"?" for checkmate":""));
  t=t.replace(/\b([a-h])x([a-h])([1-8])(=[QRBN])?([+#]?)/g,(m,a,f,r,pr,ch)=>"pawn takes on "+f.toUpperCase()+" "+r+(ch==="+"?" with check":ch==="#"?" for checkmate":""));
  t=t.replace(/\b([a-h])([1-8])(=[QRBN])?([+#]?)(?=[\s,.!]|$)/g,(m,f,r,pr,ch)=>f.toUpperCase()+" "+r+(ch==="+"?" with check":ch==="#"?" for checkmate":""));
  t=t.replace(/\bmate in 1\b/g,"mate in one");
  return t; }
const OPEN={brilliant:"Brilliant!",great:"Great move!",best:"Best move.",excellent:"Excellent.",good:"Good move.",book:"",forced:"",inaccuracy:"A small inaccuracy.",mistake:"That's a mistake.",miss:"A missed chance.",blunder:"Oh no, that's a blunder."};
function sayText(){ const i=G.ply, x=G.C.mv[i]; if(!x) return "Let's look at your game. Tap Next Key Move and I'll take you to the moments that matter.";
  let t=explain(G,i), rest=spoken(t.split(" — ").slice(1).join(" — ")||t); rest=rest.charAt(0).toUpperCase()+rest.slice(1);
  if(x.k==="book") return spoken(t.replace(" — ",". ")+".");
  let out=(x.tp&&BAD.has(x.k)?"This was the turning point. ":"")+(OPEN[x.k]||"")+" "+rest+".";
  if(i===N_()) out+=" And that's the end of the game.";
  return out.replace(/\s+/g," ").trim(); }
function utter(t){ const u=new SpeechSynthesisUtterance(t); const v=pickVoice(), ui=load().ui; if(v){ u.voice=v; u.lang=v.lang; } else u.lang="en-US";
  u.rate=Math.max(.6,Math.min(1.5,+ui.vrate||1)); u.pitch=Math.max(.6,Math.min(1.4,+ui.vpitch||1)); return u; }
function speak(){ if(!G||!G.voice||!window.speechSynthesis) return; try{ speechSynthesis.cancel(); const t=G.mode==="view"?sayText():(($("r2coach")||{}).innerText||""); speechSynthesis.speak(utter(t)); }catch(e){} }
/* the voice picker: pick a voice, speed and pitch, hear a sample */
function voiceSheet(refresh){ if(!window.speechSynthesis){ toast("Voice isn't available in this browser"); return; } const ui=load().ui;
  let d=document.querySelector(".r2-vsheet"); if(!d){ if(refresh) return; d=document.createElement("div"); d.className="r2-menu r2-vsheet"; d.setAttribute("role","dialog"); d.setAttribute("aria-label","Coach voice"); document.body.appendChild(d);
    d.addEventListener("click",e=>{ if(e.target===d) d.remove(); }); }
  const all=!!ui.vall, list=voices(all), cur=pickVoice();
  const row=v=>`<label class="r2-vrow"><input type="radio" name="r2v" value="${E_(v.name)}" ${cur&&cur.name===v.name?"checked":""}><span><b>${E_(v.name.replace(/^(Microsoft|Google|Samsung)\s+/,m=>m))}</b><small>${E_(v.lang)}${isNice(v)?' · <i class="r2-hq">Natural</i>':""}${v.localService===false?" · online":""}</small></span></label>`;
  d.innerHTML=`<div class="r2-vbox"><div class="r2-vhd"><b>Coach voice</b><button type="button" class="r2-vx" aria-label="Close">${IC.x}</button></div>
    ${list.length?`<div class="r2-vlist">${list.map(row).join("")}</div>`:`<p class="r2-vnote">No voices found yet. Wait a second and open this again.</p>`}
    <label class="r2-vall"><input type="checkbox" ${all?"checked":""} id="r2vall"> Show voices in all languages</label>
    <div class="r2-vsl"><label>Speed <span id="r2vrv">${(+ui.vrate||1).toFixed(1)}x</span><input type="range" id="r2vrate" min="0.6" max="1.5" step="0.1" value="${+ui.vrate||1}"></label>
    <label>Pitch <span id="r2vpv">${(+ui.vpitch||1).toFixed(1)}</span><input type="range" id="r2vpitch" min="0.6" max="1.4" step="0.1" value="${+ui.vpitch||1}"></label></div>
    <button type="button" class="r2-cta" id="r2vtry">${IC.voice}Play a sample</button>
    <p class="r2-vnote">These are the voices on this device. On Android you can add better ones in Settings › Text-to-speech (for example "Speech Services by Google" high-quality voices).</p></div>`;
  const q=s2=>d.querySelector(s2);
  q(".r2-vx").onclick=()=>d.remove();
  d.querySelectorAll('input[name="r2v"]').forEach(r=>r.onchange=()=>{ load().ui.voiceName=r.value; VOICE=null; save(); sample(); });
  q("#r2vall").onchange=e=>{ load().ui.vall=e.target.checked; save(); voiceSheet(true); };
  q("#r2vrate").oninput=e=>{ load().ui.vrate=+e.target.value; q("#r2vrv").textContent=(+e.target.value).toFixed(1)+"x"; save(); };
  q("#r2vpitch").oninput=e=>{ load().ui.vpitch=+e.target.value; q("#r2vpv").textContent=(+e.target.value).toFixed(1); save(); };
  q("#r2vrate").onchange=q("#r2vpitch").onchange=()=>sample();
  q("#r2vtry").onclick=()=>sample(); }
function sample(){ try{ speechSynthesis.cancel(); speechSynthesis.speak(utter("Great move! Knight takes on F 7, with check. That wins the rook.")); }catch(e){} }
function share(){ const g=G.g, url=g.url||""; const text=`${g.white.n} vs ${g.black.n}`;
  if(navigator.share&&url){ navigator.share({title:text,text,url}).catch(()=>{}); return; }
  const v=url||g.pgn; try{ navigator.clipboard.writeText(v).then(()=>toast(url?"Game link copied":"PGN copied"),()=>toast("Couldn't copy")); }catch(e){ toast("Couldn't copy"); } }

/* ---------------- Rematch: spaced repetition of your missed moves ---------------- */
let RM=null;
function rematch(){ setView("rematch"); const R=root(); const list=dueList(); if(!list.length){ inbox(false); return; }
  RM={list,i:0,sel:null,hint:false,done:0};
  R.innerHTML=`<div><h2 class="r2-h">Rematch your mistakes</h2><p class="r2-sub" id="r2rmc"></p></div>
   <div class="r2-gv"><div class="r2-coach" id="r2rmsay" aria-live="polite"></div><div class="r2-brow"><div class="r2-evalbar" aria-hidden="true" style="visibility:hidden"></div><div class="r2-bd" id="r2rmbd"></div></div>
   <div class="r2-bar" style="grid-template-columns:1fr 1fr"><button type="button" id="r2rmh">${IC.bulb}Hint</button><button type="button" id="r2rms">${IC.eye}Show answer</button></div></div>`;
  BD=CR52.board($("r2rmbd"),sq=>rmTap(sq)); $("r2rmh").onclick=()=>{ RM.hint=true; rmDraw(); }; $("r2rms").onclick=()=>rmReveal(); rmDraw(); }
function rmCur(){ return RM&&RM.list[RM.i]; }
function rmDraw(msg){ const x=rmCur(); if(!x) return; const turn=x.fen.split(" ")[1]; BD.orient=turn; const o={loose:false,hl:[],dots:[],arrows:[]};
  if(RM.hint) o.hl.push({sq:x.best.slice(0,2),c:"#f0c13a",o:.6}); if(RM.sel){ o.hl.push({sq:RM.sel,c:"#d8b25a",o:.55}); o.dots=legalFrom(x.fen,RM.sel).map(m=>m.to); } if(RM.show) o.arrows.push({u:x.best,c:"green"});
  BD.draw(x.fen,o); $("r2rmc").textContent=`${RM.i+1} of ${RM.list.length} · from your game vs ${x.vs||"your opponent"}`;
  $("r2rmsay").innerHTML=`<span class="r2-q-badge" style="width:24px;height:24px;color:var(--r2gold)">${IC.target}</span><div class="r2-say">${msg||`${turn==="w"?"White":"Black"} to move. In the game you played ${E_(x.played)}. Find the better move.`}</div>${RM.solved?`<div class="r2-acts"><button type="button" class="r2-mini r2-on" id="r2rmn">${RM.i+1<RM.list.length?"Next":"Done"}</button></div>`:""}`;
  const n=$("r2rmn"); if(n) n.onclick=()=>{ RM.i++; RM.sel=null; RM.hint=false; RM.show=false; RM.solved=false; if(RM.i>=RM.list.length){ toast("Rematch done. See you next time."); inbox(false); } else rmDraw(); };
  $("r2rmh").disabled=$("r2rms").disabled=!!RM.solved; }
function rmTap(sq){ const x=rmCur(); if(!x||RM.solved) return; const c=new (Chess())(x.fen), turn=c.turn();
  if(RM.sel&&RM.sel!==sq){ const ms=legalFrom(x.fen,RM.sel).filter(m=>m.to===sq); if(ms.length){ const u=RM.sel+sq; RM.sel=null; const ok=u===x.best.slice(0,4);
      if(ok){ RM.solved=true; srResult(x.id,!RM.hint&&!RM.show); const mo=mvObj(x.fen,x.best); try{ BD.draw(mo.fen,{loose:false,hl:[{sq:u.slice(0,2),c:"#81b64c",o:.45},{sq:u.slice(2,4),c:"#81b64c",o:.6}]}); }catch(e){}
        rmDraw2(`<b>Great find!</b> ${E_(x.bestSan)}. ${RM.hint?"Next time without the hint.":"Next rematch in a few days."}`,mo&&mo.fen); }
      else { rmDraw(`<b>Not quite — try again.</b> Look for a better move.`); }
      return; } }
  const p=c.get(sq); RM.sel=p&&p.color===turn?sq:null; rmDraw(); }
function rmDraw2(msg,fen){ rmDraw(msg); if(fen){ const x=rmCur(); try{ BD.draw(fen,{loose:false,hl:[{sq:x.best.slice(0,2),c:"#81b64c",o:.45},{sq:x.best.slice(2,4),c:"#81b64c",o:.6}]}); }catch(e){} } }
function rmReveal(){ const x=rmCur(); if(!x) return; RM.show=true; RM.solved=true; srResult(x.id,false); rmDraw(`The move was <b>${E_(x.bestSan)}</b>. ${E_(String(x.expl||"").replace(/^[^—]+— ?/,""))}. It comes back tomorrow.`); }

document.addEventListener("cr-accounts",()=>{ if(PAGE&&PAGE.classList.contains("on")&&VIEW==="inbox") inbox(true); });
document.addEventListener("r2-pre",()=>{ if(PAGE&&PAGE.classList.contains("on")&&VIEW==="inbox") paintList(cached()); });
window.CRR2={_spoken:spoken,_voiceScore:voiceScore,open,inbox,rematch,_cur:()=>G&&G.C.mv[G.ply]&&G.C.mv[G.ply].best,_settle:settle,_fromCC:fromCC,_fromLI:fromLI,_dbg:()=>CUR&&CUR.C.mv.filter(Boolean).map(x=>[x.i,x.san,x.k,Math.round(x.loss),Math.round(x.before),Math.round(x.after)].join(" ")),_state:()=>load(),_classify:classify,_explain:explain,_last:null,_dueCount:()=>dueList().length,_weekCount:weekCount,KEY};
})();
