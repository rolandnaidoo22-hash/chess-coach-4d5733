/* v69: quietly pull new Chess.com games every 2 minutes while the app is open, and on open/resume.
   Polite: only the current month's archive, and the browser revalidates with ETag / If-Modified-Since (cache:"no-cache"). */
(function(){ "use strict"; if(window.CRSync) return;
const K="chessReview.v69.sync", EVERY=120000, NEWFOR=24*3600e3;
const LG=()=>{ try{ return JSON.parse(localStorage.getItem(K)||"null")||{}; }catch(e){ return {}; } };
const SV=s=>{ try{ localStorage.setItem(K,JSON.stringify(s)); }catch(e){} };
const user=()=>(((window.CRUser&&CRUser.info())||{}).cc||"").trim().toLowerCase();
const liUser=()=>String((((window.CRUser&&CRUser.info())||{}).li)||((window.CRAcct&&CRAcct.li&&CRAcct.li())||"")).trim();
const hasAny=()=>!!(user()||liUser());
const pad=n=>String(n).padStart(2,"0"), idOf=u=>String(u||"").replace(/\/$/,"");
let st=LG(), busy=null, msg="", imp=false;
if(st.u&&st.u!==user()) st={};
const hm=t=>new Date(t).toLocaleTimeString([], {hour:"2-digit",minute:"2-digit",hourCycle:"h23"});
function label(){ if(!user()) return "Add your Chess.com username to get your games";
  const b=busy?"checking for new games…":imp?"checking the new games…":msg;
  return (st.at?`Last refreshed at ${hm(st.at)}`:"Not refreshed yet")+(navigator.onLine===false?" (offline)":"")+(b?` · ${b}`:""); }
function paint(){ document.querySelectorAll(".cr69at").forEach(e=>e.textContent=label()); document.querySelectorAll(".cr69go").forEach(b=>{ b.disabled=!!busy; }); }
function isNew(id){ id=idOf(id); const n=(st.nw||{})[id]; return !!n&&Date.now()-n<NEWFOR; }
function seen(id){ id=idOf(id); if(st.nw&&st.nw[id]){ delete st.nw[id]; SV(st); } }
function mergeCharts(fresh){ try{ const KG="chessReview.v56.charts.games"; const c=JSON.parse(localStorage.getItem(KG)||"null"); if(!c||!Array.isArray(c.games)||!window.CRStudy) return false;
    const have=new Set(c.games.map(g=>g.id)); let add=0; fresh.forEach(g=>{ if(have.has(g.url)||have.has(String(g.end_time))) return; const r=CRStudy.fromChessCom(g,user()); if(r&&!have.has(r.id)){ c.games.push(r); have.add(r.id); add++; } });
    if(!add) return true; c.games.sort((a,b)=>a.t-b.t); c.games=c.games.slice(-250); localStorage.setItem(KG,JSON.stringify(c)); return true; }catch(e){ return false; } }
/* no saved results yet: seed them from the newest 10 games of this month (cheap); My charts does the full load later (t:0 = stale) */
function seedCharts(G){ try{ const KG="chessReview.v56.charts.games"; if(localStorage.getItem(KG)||!window.CRStudy) return; const A=window.CRAcct;
    const k=((A&&A.cc&&A.cc())||"").toLowerCase()+"|"+((A&&A.li&&A.li())||"").toLowerCase();
    const games=G.slice().sort((a,b)=>a.end_time-b.end_time).slice(-10).map(g=>CRStudy.fromChessCom(g,user())).filter(Boolean);
    if(games.length) localStorage.setItem(KG,JSON.stringify({k,t:0,games,notes:[]})); }catch(e){} }
/* v69b: the newest 20 games, kept on the phone, newest first: every Review list reads these */
const DRAWS=/agreed|repetition|stalemate|insufficient|50move|timevsinsufficient/;
function keepList(G,u){ const old=(st.list||[]).filter(x=>x.u===u), have=new Set(old.map(x=>x.url));
  G.forEach(g=>{ const url=idOf(g.url); if(have.has(url)) return; const me=String(g.white.username).toLowerCase()===u?"w":String(g.black.username).toLowerCase()===u?"b":null; if(!me) return;
    const mine=me==="w"?g.white:g.black, op=me==="w"?g.black:g.white; old.push({u,url,t:g.end_time||0,me,op:op.username,or:op.rating,res:mine.result==="win"?"Won":DRAWS.test(mine.result)?"Draw":"Lost",tc:g.time_class||"",pgn:g.pgn}); have.add(url); });
  old.sort((a,b)=>b.t-a.t); st.list=old.slice(0,20); }
const E_=x=>String(x==null?"":x).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
function rows(n){ const L=(st.list||[]).filter(x=>x.u===user()).slice(0,n||20); if(!L.length) return "";
  return `<div class="glist">`+L.map(x=>`<div class="gitem"><div class="gt"><b>${isNew(x.url)?`<span class="cr69new" style="background:#e8f3ff;color:#1a5fb4;border-radius:8px;padding:0 6px;font-size:12px;font-weight:700">🆕 new</span> `:""}vs ${E_(x.op)} (${E_(x.or)})</b><small>${new Date(x.t*1000).toLocaleDateString()} ${hm(x.t*1000)} · ${x.res} · ${E_(x.tc)} · you were ${x.me==="w"?"White":"Black"}</small></div><button class="btn primary" data-s69="${E_(x.url)}">Review</button></div>`).join("")+`</div>`; }
function mineHtml(){ const r=rows(10); return r?`<div id="s69mine"><b style="display:block;margin:4px 0">Your latest Chess.com games</b>${r}<b style="display:block;margin:10px 0 4px">Games you've reviewed</b></div>`:""; }
function renderLists(){ try{ const un=document.getElementById("uname"); if(un&&!un.value&&user()) un.value=user();
    const fl=document.getElementById("fetchList"); if(fl&&(!fl.innerHTML.trim()||fl.dataset.s69)){ const r=rows(20); if(r){ fl.innerHTML=r; fl.dataset.s69="1"; } }
    const mg=document.getElementById("mygames"); if(mg&&mg.offsetParent&&window.ReviewApp&&ReviewApp.renderGames) ReviewApp.renderGames(); }catch(e){ console.error(e); } }
document.addEventListener("click",e=>{ const b=e.target.closest&&e.target.closest("[data-s69]"); if(!b) return; const x=(st.list||[]).find(y=>y.url===b.dataset.s69); if(!x||!window.ReviewApp) return;
  if(ReviewApp.isRunning()&&!(window.Coach17&&Coach17._imp&&Coach17._imp.running)) return; seen(x.url); const pi=document.getElementById("pgnIn"); if(pi) pi.value=x.pgn;
  const fl=document.getElementById("fetchList"); if(fl){ fl.innerHTML=""; delete fl.dataset.s69; } try{ document.getElementById("paste").classList.remove("gopen"); }catch(_){} ReviewApp.analyze(x.pgn); });
document.addEventListener("cr69games",renderLists);
document.addEventListener("click",e=>{ if(e.target.closest&&e.target.closest("#cr66new,#bOpenPaste,#cr66ch [data-s=latest],#cr66seg [data-t=games]")) setTimeout(renderLists,30); },true);
/* opening Review runs a sync and fills the lists at once */
let wasRev=false,wasP=false; const MO=new MutationObserver(()=>{ const on=document.body.classList.contains("hs-review")||(document.getElementById("paste")||{classList:{contains:()=>false}}).classList.contains("open");
  const po=!!(document.getElementById("paste")&&document.getElementById("paste").classList.contains("open")); if(po&&!wasP) renderLists(); wasP=po;
  if(on&&!wasRev){ renderLists(); if(user()&&navigator.onLine!==false&&!busyApp()&&(!st.at||Date.now()-st.at>15000)) pull(false); } wasRev=on; }); [document.body,document.getElementById("paste")].forEach(n=>{ if(n) MO.observe(n,{attributes:true,attributeFilter:["class"]}); });
/* v71: last month's file is big, so it is read and cut down to the newest 30 games off the main thread */
let LW=null; function lastMonth(url){ return new Promise(ok=>{ try{ if(!LW){ const src=`onmessage=async e=>{ try{ const r=await fetch(e.data,{cache:"no-cache"}); if(!r.ok) return postMessage(null); const j=await r.json(); postMessage((j.games||[]).filter(g=>g&&g.pgn&&g.rules==="chess").sort((a,b)=>(a.end_time||0)-(b.end_time||0)).slice(-30).map(g=>({url:g.url,pgn:g.pgn,end_time:g.end_time,time_class:g.time_class,rules:g.rules,white:{username:g.white.username,rating:g.white.rating,result:g.white.result},black:{username:g.black.username,rating:g.black.rating,result:g.black.result}}))); }catch(_){ postMessage(null); } }`;
    LW=new Worker(URL.createObjectURL(new Blob([src],{type:"text/javascript"}))); }
  const go=()=>{ const t=setTimeout(()=>ok(null),20000); LW.onmessage=e=>{ clearTimeout(t); ok(e.data); }; LW.postMessage(url); }; let calm=0; const w=setInterval(()=>{ calm=busyApp()?0:calm+1; if(calm>=16){ clearInterval(w); go(); } },500); }catch(e){ ok(null); } }); }
/* v93: also warm Review 2's game inbox (r2_state_v1.games) quietly in the background for both Chess.com and Lichess,
   so opening Review 2 shows the latest games instantly with zero wait and zero startup slowdown. */
function r2Cls(tc){ tc=String(tc||""); if(tc.includes("/")) return "daily"; const b=+tc.split("+")[0], i=+(tc.split("+")[1]||0), t=b+40*i; return !b?"":t<180?"bullet":t<480?"blitz":"rapid"; }
function r2Open(pgn){ const m=/\[ECOUrl "[^"]*\/openings\/([^"]+)"\]/.exec(pgn||""); if(m){ let s=decodeURIComponent(m[1]).replace(/-\d+\..*$/,"").replace(/-/g," ").trim(); return s.replace(/\bCaro Kann\b/,"Caro-Kann"); } const o=/\[Opening "([^"]+)"\]/.exec(pgn||""); return o?o[1]:""; }
function r2FromCC(g,me){ if(!g||(g.rules&&g.rules!=="chess")||g._src==="lichess"||!g.pgn||/\[SetUp "1"\]/.test(g.pgn)) return null;
  const w=g.white||{}, b=g.black||{}, side=String(w.username||"").toLowerCase()===me?"w":String(b.username||"").toLowerCase()===me?"b":null; if(!side) return null;
  const mine=side==="w"?w:b, res=mine.result==="win"?"W":DRAWS.test(mine.result||"")?"D":"L";
  return {id:"cc-"+(g.uuid||g.url||g.end_time),src:"cc",url:g.url||"",pgn:g.pgn,end:(g.end_time||0)*1000,me:side,res,
    white:{n:w.username||"White",r:w.rating||0},black:{n:b.username||"Black",r:b.rating||0},tc:g.time_control||"",cls:g.time_class||r2Cls(g.time_control),opening:r2Open(g.pgn)}; }
function r2FromLI(g,me){ if(!g||(g.variant&&g.variant!=="standard")||g.initialFen||!g.pgn) return null; const P=g.players||{};
  const nm=p=>(p&&p.user&&p.user.name)||(p&&p.aiLevel?"Stockfish level "+p.aiLevel:"Anonymous");
  const side=nm(P.white).toLowerCase()===me?"w":nm(P.black).toLowerCase()===me?"b":null; if(!side) return null;
  const res=g.winner?((g.winner==="white")===(side==="w")?"W":"L"):(g.status==="started"||g.status==="created"?null:"D"); if(!res) return null;
  const c=g.clock, tc=g.speed==="correspondence"?"1/"+((g.daysPerTurn||1)*86400):c?(c.increment?c.initial+"+"+c.increment:String(c.initial)):"";
  return {id:"li-"+g.id,src:"li",url:"https://lichess.org/"+g.id+(side==="b"?"/black":""),pgn:g.pgn,end:g.lastMoveAt||g.createdAt||0,me:side,res,
    white:{n:nm(P.white),r:(P.white&&P.white.rating)||0},black:{n:nm(P.black),r:(P.black&&P.black.rating)||0},tc,cls:g.speed==="correspondence"?"daily":(g.speed==="ultraBullet"?"bullet":g.speed==="classical"?"rapid":g.speed)||r2Cls(tc),opening:(g.opening&&g.opening.name)||r2Open(g.pgn)}; }
async function fetchLiBg(name){ if(!name) return [];
  try{ const r=await fetch(`https://lichess.org/api/games/user/${encodeURIComponent(name)}?max=10&pgnInJson=true&opening=true`,{headers:{Accept:"application/x-ndjson"}});
    if(!r.ok) return []; const t=await r.text(); const low=name.toLowerCase();
    return t.split("\n").filter(Boolean).map(l=>{ try{ return r2FromLI(JSON.parse(l),low); }catch(e){ return null; } }).filter(Boolean);
  }catch(e){ return []; } }
function warmR2Cache(ccGames,liGames){ try{
  const cc=user(), li=liUser().toLowerCase(); if(!cc&&!li) return;
  const key="cc:"+cc+"|li:"+li;
  const ccRows=(ccGames||[]).map(g=>r2FromCC(g,cc)).filter(Boolean);
  const seen=new Set(), list=[];
  ccRows.concat(liGames||[]).sort((a,b)=>b.end-a.end).forEach(g=>{ if(!seen.has(g.id)){ seen.add(g.id); list.push(g); } });
  if(!list.length) return;
  const cur=JSON.parse(localStorage.getItem("r2_state_v1")||"null")||{};
  cur.games={k:key,t:Date.now(),list:list.slice(0,10)};
  localStorage.setItem("r2_state_v1",JSON.stringify(cur));
  schedulePre();
}catch(e){} }

/* v93: polite low-priority background pre-analysis (1 Web Worker, off main thread, yields between moves)
   for the newest 2 un-analyzed games in r2_state_v1 so clicking "Start Review" in Review 2 is instant. */
let preEng=null, preRun=false, preStop=false, preTm=null;
function stopPre(){
  preStop=true;
  if(preTm){ clearTimeout(preTm); preTm=null; }
  if(preEng){ try{ preEng.quit(); }catch(e){} preEng=null; }
}
function canPre(){
  if(document.hidden||preStop) return false;
  if(busyApp()) return false;
  /* pause if user is actively in a bot game, or Review 2 foreground summary is running */
  if(document.querySelector("#bots52.on,#r2go[disabled]")) return false;
  return !!(window.Analyzer&&Analyzer.Engine&&Analyzer.parsePgn&&(window.ChessLib&&ChessLib.Chess||window.Chess));
}
function schedulePre(){
  if(preRun||preTm) return;
  preTm=setTimeout(()=>{ preTm=null; preStop=false; runPre(); },4500);
}
async function runPre(){
  if(preRun||!canPre()) return;
  preRun=true; preStop=false;
  const DEPTH=14, MOVETIME=1200, MATE=10000;
  const liteCp=cp=>{ const a=Math.abs(cp); return a<=124?cp:Math.sign(cp)*Math.round(3.5*Math.pow(a,0.74)); };
  const toW=(sc,turn)=>{ let v=sc.mate!=null?(sc.mate>0?MATE-sc.mate:sc.mate<0?-MATE-sc.mate:-MATE):Math.max(-3000,Math.min(3000,liteCp(sc.cp))); if(sc.mate===0) v=-MATE; return turn==="w"?v:-v; };
  try{
    const st2=JSON.parse(localStorage.getItem("r2_state_v1")||"null");
    const list=st2&&st2.games&&Array.isArray(st2.games.list)?st2.games.list.slice(0,2):[];
    const an=(st2&&st2.an)||{};
    const todo=list.filter(g=>g&&g.id&&g.pgn&&!(an[g.id]&&an[g.id].v===2&&an[g.id].d>=DEPTH));
    if(!todo.length){ preRun=false; return; }
    const C=(window.ChessLib&&ChessLib.Chess)||window.Chess;
    preEng=new Analyzer.Engine(()=>new Worker("stockfish.js"));
    await preEng.init();
    try{ preEng.send("setoption name Threads value 1"); }catch(e){}
    for(const g of todo){
      if(!canPre()) break;
      let parsed; try{ parsed=Analyzer.parsePgn(g.pgn); }catch(e){ continue; }
      const fens=[parsed.startFen].concat(parsed.moves.map(m=>m.after));
      if(!fens.length||fens.length>180) continue;
      const N=fens.length, ev=new Array(N), bm=new Array(N), ev2=new Array(N).fill(null);
      let ok=true;
      for(let i=0;i<N;i++){
        if(!canPre()||!preEng){ ok=false; break; }
        const fen=fens[i], c=new C(fen), turn=fen.split(" ")[1];
        if(c.isCheckmate()){ ev[i]=turn==="w"?-MATE:MATE; bm[i]=""; }
        else if(c.isGameOver()){ ev[i]=0; bm[i]=""; }
        else {
          const info=await preEng.analyse(fen,DEPTH,MOVETIME,2);
          if(!canPre()||!preEng){ ok=false; break; }
          ev[i]=toW(info.score,turn);
          bm[i]=info.bm&&info.bm!=="(none)"?info.bm:(info.pv[0]||"");
          const l2=(info.lines||[])[1];
          if(l2&&l2.pv&&l2.pv.length&&l2.pv[0]!==bm[i]) ev2[i]=toW(l2.score,turn);
        }
        /* polite yield so UI animations and taps stay 60fps */
        await new Promise(r=>setTimeout(r,35));
      }
      if(ok){
        try{
          const cur=JSON.parse(localStorage.getItem("r2_state_v1")||"null")||{};
          cur.an=cur.an||{};
          cur.an[g.id]={v:2,ev,bm,ev2,d:DEPTH,t:Date.now()};
          const ks=Object.keys(cur.an);
          if(ks.length>12) ks.sort((a,b)=>(cur.an[a].t||0)-(cur.an[b].t||0)).slice(0,ks.length-12).forEach(k=>delete cur.an[k]);
          localStorage.setItem("r2_state_v1",JSON.stringify(cur));
          document.dispatchEvent(new CustomEvent("r2-pre",{detail:{id:g.id}}));
        }catch(e){}
      }
    }
  }catch(e){}
  if(preEng){ try{ preEng.quit(); }catch(e){} preEng=null; }
  preRun=false;
}

async function pull(manual){ const u=user(), lu=liUser(); if(!u&&!lu){ msg=""; paint(); return {err:"nouser"}; } if(busy) return busy;
  busy=(async()=>{ paint(); let out={n:0}, G=[];
    try{
      const liJob=lu?fetchLiBg(lu):Promise.resolve([]);
      if(u){
        const d=new Date(), url=`https://api.chess.com/pub/player/${encodeURIComponent(u)}/games/${d.getFullYear()}/${pad(d.getMonth()+1)}`;
        const r=await fetch(url,{cache:"no-cache"}); if(r.status===404){ throw new Error("nf"); } if(!r.ok) throw new Error("http "+r.status);
        const j=await r.json(); G=(j.games||[]).filter(g=>g&&g.pgn&&g.rules==="chess"); st.u=u; st.nw=st.nw||{};
        /* v71: early in a month there are few games, so also read last month (the browser revalidates it, so it is cheap) */
        if(G.length<10&&!busyApp()){ try{ const q=new Date(d.getFullYear(),d.getMonth()-1,1), P2=await lastMonth(`https://api.chess.com/pub/player/${encodeURIComponent(u)}/games/${q.getFullYear()}/${pad(q.getMonth()+1)}`); if(P2) G=P2.concat(G); }catch(_){} }
        if(busyApp()&&!manual) throw new Error("busy"); /* a review is running: do the work on the next check instead */
        const first=!st.seen; const S=new Set(st.seen||[]), since=(st.at||0)-3600000, fresh=G.filter(g=>!S.has(idOf(g.url))&&(!st.at||(g.end_time||0)*1000>since));
        G.forEach(g=>S.add(idOf(g.url))); /* older unseen games (e.g. last month's) are taken in quietly, not as new */
        fresh.forEach(g=>{ S.add(idOf(g.url)); if(!first) st.nw[idOf(g.url)]=Date.now(); });
        keepList(G,u); st.seen=[...S].slice(-400); st.at=Date.now(); Object.keys(st.nw).forEach(k=>{ if(Date.now()-st.nw[k]>NEWFOR) delete st.nw[k]; }); SV(st);
        out.n=first?0:fresh.length; msg=out.n?`${out.n} new game${out.n>1?"s":""}`:(manual?"no new games":"");
        if(!first&&fresh.length) mergeCharts(fresh);
        seedCharts(G);
        if(fresh.length&&window.CRRating) CRRating.refresh();
        if((out.n||manual)&&!(navigator.onLine===false)) setTimeout(()=>quick(G),0);
      } else { st.at=Date.now(); SV(st); }
      const liGames=await liJob;
      warmR2Cache(G,liGames);
      document.dispatchEvent(new CustomEvent("cr69games",{detail:out}));
    }catch(e){ const m=String(e&&e.message||e); if(m!=="busy") msg=navigator.onLine===false?"":"couldn't reach Chess.com"; out.err=m; }
    busy=null; paint(); return out; })(); return busy; }
/* quick-check the new games so they appear in the coach's game list; retry if another analysis is running */
async function quick(G,tries){ tries=tries||0; if(!window.Coach17||!Coach17.autoImport) return; imp=true; paint(); let r=null;
  try{ r=await Coach17.autoImport(true,{games:G}); }catch(e){} imp=false; paint();
  if(r==="busy"&&tries<12){ setTimeout(()=>quick(G,tries+1),10000); return; }
  document.dispatchEvent(new CustomEvent("cr69games",{detail:{}})); }
function due(){ return !st.at||Date.now()-st.at>=EVERY; }
const busyApp=()=>!!(window.ReviewApp&&ReviewApp.isRunning()&&!(window.Coach17&&Coach17._imp&&Coach17._imp.running)); /* never compete with a review that is running */
function tick(){ if(document.hidden||navigator.onLine===false||!hasAny()||busyApp()) return; if(due()) pull(false); }
setInterval(()=>{ tick(); paint(); },15000);
document.addEventListener("visibilitychange",()=>{ if(!document.hidden&&hasAny()&&navigator.onLine!==false&&!busyApp()&&(!st.at||Date.now()-st.at>15000)) pull(false); });
addEventListener("online",()=>pull(false)); addEventListener("offline",paint);
document.addEventListener("click",e=>{ const b=e.target.closest&&e.target.closest(".cr69go"); if(b){ e.preventDefault(); pull(true); } });
const go=()=>setTimeout(()=>{ const f=()=>{ if(hasAny()&&!busyApp()) pull(false); }; window.requestIdleCallback?requestIdleCallback(f,{timeout:3500}):f(); },1500);
if(document.readyState==="loading") document.addEventListener("DOMContentLoaded",go); else go();
window.CRSync={pull,isNew,seen,label,paint,stopPre,schedulePre,state:()=>st,list:()=>(st.list||[]).filter(x=>x.u===user()),mineHtml,renderLists,
  bar:()=>`<div class="cr69bar" style="display:flex;flex-wrap:wrap;align-items:center;gap:6px 10px;margin:6px 0 10px"><button class="cbtn blue cr69go" type="button" style="min-height:44px;font-size:16px">⬇ Get my latest games</button><small class="cr69at" style="color:#556">${label()}</small></div>`,
  tag:id=>isNew(id)?` <span class="cr69new" style="background:#e8f3ff;color:#1a5fb4;border-radius:8px;padding:0 6px;font-size:12px;font-weight:700">new</span>`:""};
})();
