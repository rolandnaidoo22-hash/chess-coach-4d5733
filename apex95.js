/* v95: ApexEngine tab. Claire's own UCI engine (ApexEngine 1.2), built for the browser as apex-engine.js + apex-engine.wasm.
   It talks UCI over postMessage exactly like stockfish.js (uci, isready, ucinewgame, position, go, stop, quit).
   - Analyse: Stockfish or ApexEngine (remembered), live depth / score / best move arrow / PV, Stop.
   - Play: you vs ApexEngine (or Stockfish), pick colour and 1/3/5/10 s per move. Checkmate, stalemate, 50-move rule,
     threefold repetition and insufficient material end the game.
   - Vs Stockfish: ApexEngine vs Stockfish (UCI_LimitStrength + UCI_Elo), colours alternate, live table, Elo with a 95% range,
     every game kept as PGN (saved on this device, Download .pgn).
   - Settings per engine: Threads (default CPU cores - 1), Hash MB (default 128), think time per move.
   - Review a game: the review form gets an Engine choice (index.html reads CRApex.reviewChoice()).
   The browser builds of both engines run on one thread (no SharedArrayBuffer on GitHub Pages), so Threads is stored and sent
   but each engine uses 1 thread here. ApexEngine's browser build can't read "stop" while it searches, so Stop restarts its
   worker and keeps the best move found so far. */
(function(W){ "use strict"; if(W.CRApex) return;
const KEY="chessReview.v95.apex", GKEY="chessReview.v95.apexGames";
const LABEL={apex:"ApexEngine",stockfish:"Stockfish"};
const FILE={apex:"apex-engine.js",stockfish:"stockfish.js"};
const START="rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
const ELO_MIN=1350, ELO_MAX=3190, MAX_PLIES=400;
const OPENINGS=["r1bqkbnr/1ppp1ppp/p1n5/1B2p3/4P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 0 1","r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/2P2N2/PP1P1PPP/RNBQK2R w KQkq - 0 1","r1bqkb1r/pppp1ppp/2n2n2/8/3NP3/8/PPP2PPP/RNBQKB1R w KQkq - 0 1","rnbqkb1r/ppp2ppp/3p4/8/4n3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 0 1","rnbqkbnr/pppp1p1p/8/6p1/4Pp2/5N2/PPPP2PP/RNBQKB1R w KQkq - 0 1","rnbqkb1r/1p2pppp/p2p1n2/8/3NP3/2N5/PPP2PPP/R1BQKB1R w KQkq - 0 1","r1bqkbnr/pp1ppp1p/2n3p1/8/3NP3/8/PPP2PPP/RNBQKB1R w KQkq - 0 1","rnbqkbnr/1p1p1ppp/p3p3/8/3NP3/8/PPP2PPP/RNBQKB1R w KQkq - 0 1","r1bqk1nr/pp1pppbp/2n3p1/2p5/4P3/2N3P1/PPPP1PBP/R1BQK1NR w KQkq - 0 1","rnbqkb1r/pp1ppppp/8/3nP3/3p4/2P5/PP3PPP/RNBQKBNR w KQkq - 0 1","rnbqk1nr/pp3ppp/4p3/2ppP3/1b1P4/2N5/PPP2PPP/R1BQKBNR w KQkq - 0 1","r1bqkbnr/pp3ppp/2n1p3/2ppP3/3P4/2P5/PP3PPP/RNBQKBNR w KQkq - 0 1","rn1qkbnr/pp3ppp/2p1p3/3pPb2/3P4/5N2/PPP2PPP/RNBQKB1R w KQkq - 0 1","rn1qkbnr/pp2pppp/2p5/5b2/3PN3/8/PPP2PPP/R1BQKBNR w KQkq - 0 1","rnb1kb1r/ppp1pppp/5n2/q7/3P4/2N5/PPP2PPP/R1BQKBNR w KQkq - 0 1","rnbqk2r/ppp1ppbp/3p1np1/8/3PPP2/2N5/PPP3PP/R1BQKBNR w KQkq - 0 1","rn1qkb1r/ppp1pppp/3p4/3nP3/3P2b1/5N2/PPP2PPP/RNBQKB1R w KQkq - 0 1","rnbqk2r/ppp1bppp/4pn2/3p2B1/2PP4/2N5/PP2PPPP/R2QKBNR w KQkq - 0 1","rnbqkb1r/pp2pppp/2p2n2/8/2pP4/2N2N2/PP2PPPP/R1BQKB1R w KQkq - 0 1","rnbqkb1r/ppp2ppp/4pn2/8/2pP4/4PN2/PP3PPP/RNBQKB1R w KQkq - 0 1","rnbq1rk1/ppp1ppbp/3p1np1/8/2PPP3/2N2N2/PP3PPP/R1BQKB1R w KQ - 0 1","rnbqkb1r/ppp1pp1p/6p1/8/3PP3/2n5/PP3PPP/R1BQKBNR w KQkq - 0 1","rnbq1rk1/pppp1ppp/4pn2/8/1bPP4/2N1P3/PP3PPP/R1BQKBNR w KQ - 0 1","rn1qkb1r/pbpp1ppp/1p2pn2/8/2PP4/5NP1/PP2PP1P/RNBQKB1R w KQkq - 0 1","rnbqkb1r/pp3ppp/3p1n2/2pP4/8/2N5/PP2PPPP/R1BQKBNR w KQkq - 0 1","rnbqk2r/ppppp1bp/5np1/5p2/3P4/5NP1/PPP1PPBP/RNBQK2R w KQkq - 0 1","r1bqkb1r/pp2pppp/2n2n2/2pp4/3P1B2/2P1P3/PP3PPP/RN1QKBNR w KQkq - 0 1","rnbqkb1r/pp3ppp/4pn2/2pp4/3P4/3BPN2/PPP2PPP/RNBQK2R w KQkq - 0 1","r1bqkb1r/ppp2ppp/2n2n2/3pp3/2P5/2N2NP1/PP1PPP1P/R1BQKB1R w KQkq - 0 1","r1bqkb1r/pp1ppp1p/2n2np1/2p5/2P5/2N2NP1/PP1PPP1P/R1BQKB1R w KQkq - 0 1","rnbqkb1r/ppp2ppp/4pn2/4P3/2Pp4/2N5/PP1P1PPP/R1BQKBNR w KQkq - 0 1","rnbqk2r/ppp1bppp/4pn2/3p4/8/5NP1/PPPPPPBP/RNBQ1RK1 w kq - 0 1","rn1qkb1r/pbpp1ppp/1p2pn2/8/2P5/5NP1/PP1PPPBP/RNBQK2R w KQkq - 0 1","r1bqkb1r/ppp2ppp/2np1n2/1B2p3/8/1P2P3/PBPP1PPP/RN1QK1NR w KQkq - 0 1","rnbqk2r/ppp1ppbp/5np1/3p4/5P2/1P2PN2/P1PP2PP/RNBQKB1R w KQkq - 0 1","rnbqkb1r/ppp2ppp/8/3pP3/4n3/2N5/PPPP2PP/R1BQKBNR w KQkq - 0 1","r1bqk2r/pppp1ppp/2n2n2/8/1b1NP3/2N5/PPP2PPP/R1BQKB1R w KQkq - 0 1","rn2kbnr/pp1qpppp/3p4/2p5/4P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 0 1","rnbqk2r/ppp1ppbp/5np1/3p2B1/3P4/5N2/PPPNPPPP/R2QKB1R w KQkq - 0 1","rn1qkbnr/pb1p1ppp/1p2p3/2p5/3PP3/3B1N2/PPP2PPP/RNBQK2R w KQkq - 0 1"];
const $=id=>document.getElementById(id);
const E_=s=>String(s==null?"":s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const CH=()=>W.ChessLib&&W.ChessLib.Chess||W.Chess;
const U=()=>W.CR52;
const cores=()=>Math.max(1,(navigator.hardwareConcurrency||2)-1);

/* ---------------- settings (localStorage) ---------------- */
function defaults(){ return {an:"apex",rev:"stockfish",
  eng:{apex:{threads:cores(),hash:128,time:3},stockfish:{threads:cores(),hash:128,time:3}},
  play:{eng:"apex",color:"w",time:3},match:{games:10,time:1,elo:1800,open:true}}; }
function merge(a,b){ const o=Object.assign({},a); Object.keys(b||{}).forEach(k=>{ if(!(k in a)) return; o[k]=(a[k]&&typeof a[k]==="object"&&!Array.isArray(a[k]))?merge(a[k],b[k]):b[k]; }); return o; }
function cfg(){ let s={}; try{ s=JSON.parse(localStorage.getItem(KEY))||{}; }catch(e){} return merge(defaults(),s); }
function setCfg(fn){ const c=cfg(); fn(c);
  ["apex","stockfish"].forEach(n=>{ const e=c.eng[n]; e.threads=Math.max(1,Math.min(64,Math.round(+e.threads||1))); e.hash=Math.max(1,Math.min(1024,Math.round(+e.hash||128))); e.time=Math.max(0.1,Math.min(600,+e.time||3)); });
  if(!LABEL[c.an]) c.an="apex"; if(!LABEL[c.rev]) c.rev="stockfish";
  try{ localStorage.setItem(KEY,JSON.stringify(c)); }catch(e){} return c; }

/* ---------------- UCI helpers ---------------- */
function parseInfo(l){ const t=l.split(/\s+/); if(t[0]!=="info"||t.indexOf("score")<0) return null; const o={};
  for(let i=1;i<t.length;i++){ const k=t[i];
    if(["depth","seldepth","nodes","nps","time","multipv","hashfull"].includes(k)){ o[k]=+t[i+1]; i++; }
    else if(k==="score"){ o[t[i+1]==="mate"?"mate":"cp"]=+t[i+2]; i+=2; if(t[i+1]==="lowerbound"||t[i+1]==="upperbound"){ o.bound=t[i+1]; i++; } }
    else if(k==="pv"){ o.pv=t.slice(i+1); break; }
    else if(k==="string") break; }
  return o; }
/* score from White's side, with the text the screen shows: +1.25, or Mate in 3 */
function scoreText(inf,turn){ if(!inf) return {text:"–"};
  if(inf.mate!=null){ const m=turn==="w"?inf.mate:-inf.mate; if(m===0) return {mate:0,text:"Checkmate"}; return {mate:m,text:`Mate in ${Math.abs(m)}`,who:m>0?"White":"Black"}; }
  const cp=turn==="w"?inf.cp:-inf.cp; return {cp,text:(cp>=0?"+":"")+(cp/100).toFixed(2)}; }
function sanLine(fen,pv,limit){ const C=CH(); let g; try{ g=new C(fen); }catch(e){ return ""; } const out=[];
  for(const u of (pv||[]).slice(0,limit||16)){ let r=null; try{ r=g.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]||undefined}); }catch(e){} if(!r) break;
    const n=+r.before.split(" ")[5]; out.push((r.color==="w"?n+". ":(out.length?"":n+"... "))+r.san); }
  return out.join(" "); }
function sanOf(fen,u){ const s=sanLine(fen,[u],1); return s.replace(/^\d+\.+\s*/,""); }
function status(g){
  if(g.isCheckmate()){ const win=g.turn()==="w"?"Black":"White"; return {over:true,result:win==="White"?"1-0":"0-1",reason:`Checkmate. ${win} wins.`}; }
  if(g.isStalemate()) return {over:true,result:"1/2-1/2",reason:"Draw by stalemate."};
  if(g.isInsufficientMaterial()) return {over:true,result:"1/2-1/2",reason:"Draw by insufficient material."};
  if(g.isDrawByFiftyMoves&&g.isDrawByFiftyMoves()) return {over:true,result:"1/2-1/2",reason:"Draw by the 50-move rule."};
  if(g.isThreefoldRepetition()) return {over:true,result:"1/2-1/2",reason:"Draw by threefold repetition."};
  return {over:false,result:"*",reason:g.inCheck()?"Check.":""}; }
/* Elo difference with a 95% range (normal approximation on the per-game scores). A perfect score only has a one-sided bound. */
function eloEstimate(w,d,l){ const n=w+d+l; if(!n) return null;
  const elo=x=>-400*Math.log10(1/Math.min(Math.max(x,0.001),0.999)-1);
  if(w===n||l===n){ const b=Math.round(elo(Math.pow(0.025,1/n))); return w===n?{pct:100,diff:null,low:b,high:null,n}:{pct:0,diff:null,low:null,high:-b,n}; }
  const p=(w+0.5*d)/n, v=(w*(1-p)**2+d*(0.5-p)**2+l*p*p)/n, se=Math.sqrt(v/n), lo=p-1.96*se, hi=p+1.96*se;
  return {pct:Math.round(1000*p)/10,diff:Math.round(elo(p)),low:lo>0.001?Math.round(elo(lo)):null,high:hi<0.999?Math.round(elo(hi)):null,n}; }
function pgnOf(o){ const h=[["Event",o.event],["Site","Chess Review app - ApexEngine tab"],["Date",o.date],["Round",o.round||"-"],["White",o.white],["Black",o.black],["Result",o.result]];
  if(o.whiteElo) h.push(["WhiteElo",o.whiteElo]); if(o.blackElo) h.push(["BlackElo",o.blackElo]);
  if(o.start&&o.start!==START){ h.push(["SetUp","1"]); h.push(["FEN",o.start]); }
  if(o.tc) h.push(["TimeControl",o.tc]); if(o.term) h.push(["Termination",o.term]);
  let body="", line="", n=+((o.start||START).split(" ")[5]||1), white=(o.start||START).split(" ")[1]==="w";
  o.sans.forEach((s,i)=>{ let tok=""; if(white) tok=n+". "+s; else { tok=(i===0?n+"... ":"")+s; n++; } white=!white;
    if((line+" "+tok).trim().length>78){ body+=line.trim()+"\n"; line=""; } line+=" "+tok; });
  line+=" "+o.result; body+=line.trim();
  return h.map(([k,v])=>`[${k} "${String(v==null?"":v).replace(/"/g,"'")}"]`).join("\n")+"\n\n"+body+"\n"; }
function today(){ const d=new Date(); return `${d.getFullYear()}.${String(d.getMonth()+1).padStart(2,"0")}.${String(d.getDate()).padStart(2,"0")}`; }
function download(name,text){ try{ const a=document.createElement("a"); a.href=URL.createObjectURL(new Blob([text],{type:"application/x-chess-pgn"})); a.download=name; document.body.appendChild(a); a.click(); setTimeout(()=>{ URL.revokeObjectURL(a.href); a.remove(); },1000); }catch(e){} }

/* ---------------- engine process (one Web Worker) ---------------- */
class Eng {
  constructor(kind,extra){ this.kind=kind; this.extra=extra||{}; this.name=LABEL[kind]; this.on=null; this.fail=null; this.cur=null; }
  async start(){ this.w=null; this.dead=false;
    try{ this.w=new Worker(FILE[this.kind]); }catch(e){ throw new Error(missing(this.kind)); }
    this.w.onmessage=e=>{ const s=typeof e.data==="string"?e.data:""; if(s) s.split("\n").forEach(l=>{ if(this.on) this.on(l); }); };
    this.w.onerror=e=>{ try{ e.preventDefault(); }catch(x){} this.dead=true; if(this.fail) this.fail(new Error(missing(this.kind))); };
    const p=this.wait("uciok",20000,l=>{ if(l.startsWith("id name ")) this.name=l.slice(8).trim(); });
    this.send("uci"); await p;
    const c=cfg().eng[this.kind];
    this.send("setoption name Hash value "+c.hash); this.send("setoption name Threads value "+c.threads);
    Object.keys(this.extra).forEach(k=>this.send(`setoption name ${k} value ${this.extra[k]}`));
    await this.ready(); return this; }
  wait(prefix,ms,other){ return new Promise((res,rej)=>{ const done=()=>{ clearTimeout(t); this.on=null; this.fail=null; };
    const t=setTimeout(()=>{ done(); rej(new Error(this.kind==="apex"&&prefix==="uciok"?missing("apex"):LABEL[this.kind]+" did not answer.")); },ms);
    this.fail=err=>{ done(); rej(err); };
    this.on=l=>{ if(l.startsWith(prefix)){ done(); res(l); } else if(other) other(l); }; }); }
  send(c){ if(this.w) this.w.postMessage(c); }
  async ready(){ const p=this.wait("readyok",20000); this.send("isready"); await p; }
  async newGame(){ this.send("ucinewgame"); await this.ready(); }
  /* pos: {fen} or {start, moves:[uci]}; o: {movetime (ms), infinite, onInfo(inf)} -> Promise<{best, info}> */
  search(pos,o){ o=o||{}; return new Promise((res,rej)=>{ const S={last:null};
    const t=o.infinite?null:setTimeout(()=>{ this.send("stop"); },o.movetime+15000);
    const fin=bm=>{ if(t) clearTimeout(t); this.on=null; this.fail=null; this.cur=null; res({best:bm,info:S.last}); };
    S.fin=fin; this.cur=S;
    this.fail=err=>{ if(t) clearTimeout(t); this.on=null; this.fail=null; this.cur=null; rej(err); };
    this.on=l=>{ if(l.startsWith("info")){ const inf=parseInfo(l); if(inf&&inf.pv&&inf.pv.length&&!inf.bound&&(!inf.multipv||inf.multipv===1)){ S.last=inf; if(o.onInfo) o.onInfo(inf); } }
      else if(l.startsWith("bestmove")) fin(l.split(/\s+/)[1]); };
    this.send(pos.fen?"position fen "+pos.fen:"position fen "+pos.start+(pos.moves&&pos.moves.length?" moves "+pos.moves.join(" "):""));
    this.send(o.infinite?"go infinite":"go movetime "+Math.max(10,Math.round(o.movetime))); }); }
  /* Stockfish reads "stop" at once. ApexEngine's browser build is busy until its search ends, so restart its worker and keep the best move so far. */
  async stop(){ const S=this.cur; if(!S) return;
    if(this.kind!=="apex"){ this.send("stop"); return; }
    try{ this.w.terminate(); }catch(e){} this.w=null; S.fin(S.last&&S.last.pv[0]||"(none)");
    try{ await this.start(); }catch(e){ this.dead=true; } }
  quit(){ try{ this.send("quit"); }catch(e){} try{ this.w&&this.w.terminate(); }catch(e){} this.w=null; this.dead=true; }
}
function missing(kind){ return kind==="apex"?"ApexEngine could not be loaded. The files apex-engine.js and apex-engine.wasm must sit next to index.html. Check your connection and tap Retry."
  :"Stockfish could not be loaded (stockfish.js / stockfish.wasm). Check your connection and tap Retry."; }
async function makeEng(kind,extra){ const e=new Eng(kind,extra); await e.start(); return e; }

/* ---------------- state kept while you move between tabs ---------------- */
const A={fen:START,hist:[],sans:[],orient:"w",eng:null,kind:null,run:false,inf:null,turn:"w",err:"",gen:0,best:null,last:null};
const P={g:null,start:START,moves:[],me:"w",eng:null,kind:"apex",time:3,think:false,st:null,err:"",ev:null,sel:null,pgn:"",gen:0,resigned:false};
const M={run:false,stop:false,games:[],w:0,d:0,l:0,total:0,cur:null,pgn:[],err:"",elo:1800,time:1,lastPos:null,apexName:"ApexEngine",sfName:"Stockfish"};
let tab="an", B=null;

/* ---------------- screen ---------------- */
let styled=false;
function css(){ if(styled) return; styled=true; const s=document.createElement("style"); s.id="ax95css"; s.textContent=`
#ax95 h2{margin:6px 0 10px}
#ax95 .ax-tabs{display:flex;gap:6px;flex-wrap:wrap;margin:0 0 12px}
#ax95 .ax-tabs button{flex:1;min-width:84px;min-height:42px;border-radius:12px;border:1px solid var(--line,#ccd);background:var(--card,#fff);color:var(--ink,#222);font-weight:700;font-size:14px}
#ax95 .ax-tabs button.on{border-color:var(--accent,#d4af37);box-shadow:inset 0 0 0 2px var(--accent,#d4af37)}
#ax95 .ax-lay{display:grid;grid-template-columns:minmax(0,520px) minmax(0,1fr);gap:16px;align-items:start}
#ax95 .ax-bd{width:100%;max-width:520px;touch-action:none}#ax95 .ax-bd svg{width:100%;height:auto;display:block;border-radius:8px}
#ax95 .ax-card{background:var(--card,#fff);border:1px solid var(--line,#dde);border-radius:14px;padding:12px 14px;margin:0 0 12px}
#ax95 .ax-row{display:flex;gap:8px;flex-wrap:wrap;align-items:flex-end}
#ax95 .ax-row label{display:flex;flex-direction:column;font-size:12px;color:var(--mute,#667);gap:3px}
#ax95 select,#ax95 input{min-height:40px;border-radius:10px;border:1px solid var(--line,#ccd);background:var(--bg,#fff);color:var(--ink,#222);padding:4px 8px;font-size:15px}
#ax95 .ax-btn{min-height:42px;border-radius:12px;border:1px solid var(--line,#ccd);background:var(--card,#fff);color:var(--ink,#222);padding:6px 14px;font-weight:700;font-size:15px}
#ax95 .ax-go{background:var(--accent,#d4af37);color:#1b1712;border-color:var(--accent,#d4af37)}
#ax95 .ax-stop{background:#c0392b;color:#fff;border-color:#c0392b}
#ax95 .ax-btn:disabled{opacity:.45}
#ax95 .ax-stats{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}
#ax95 .ax-stats small{display:block;color:var(--mute,#667);font-size:12px}
#ax95 .ax-stats b{font-size:22px}
#ax95 .ax-pv{font-family:ui-monospace,Consolas,monospace;font-size:14px;line-height:1.5;word-break:break-word}
#ax95 .ax-err{background:#5a1f1f;color:#ffdede;border:1px solid #c0392b;border-radius:12px;padding:10px 12px;margin:0 0 12px}
#ax95 .ax-mute{color:var(--mute,#667);font-size:13px}
#ax95 .ax-moves{font-family:ui-monospace,Consolas,monospace;font-size:14px;max-height:180px;overflow:auto;line-height:1.6}
#ax95 table{width:100%;border-collapse:collapse;font-size:14px}#ax95 th,#ax95 td{text-align:left;padding:5px 6px;border-bottom:1px solid var(--line,#dde)}#ax95 th{color:var(--mute,#667);font-weight:600}
#ax95 .w95{color:#3fa34d;font-weight:700}#ax95 .l95{color:#d9534f;font-weight:700}#ax95 .d95{color:var(--mute,#888);font-weight:700}
#ax95 .ax-bar{height:8px;border-radius:4px;background:var(--line,#dde);overflow:hidden;margin-top:8px}#ax95 .ax-bar i{display:block;height:100%;background:var(--accent,#d4af37);width:0}
#ax95 .ax-big{font-size:20px;font-weight:800;margin:0 0 4px}
@media(max-width:820px){#ax95 .ax-lay{grid-template-columns:1fr}#ax95 .ax-bd{margin:0 auto;max-width:min(100%,calc(100dvh - 230px))}#ax95 .ax-stats{grid-template-columns:repeat(2,1fr)}}`;
  document.head.appendChild(s); }
function live(){ const p=$("ax95"); return p&&p.classList.contains("on")&&$("ax95body"); }
function open(t){ css(); const p=U().show("ax95"); if(t) tab=t;
  p.innerHTML=`<h2>🏔 ApexEngine</h2>
  <div class="ax-tabs" role="tablist">${[["an","Analyse"],["play","Play"],["match","Vs Stockfish"],["set","Settings"]].map(([k,n])=>`<button type="button" data-t="${k}" class="${tab===k?"on":""}">${n}</button>`).join("")}</div>
  <div id="ax95body"></div>`;
  p.querySelectorAll(".ax-tabs [data-t]").forEach(b=>b.onclick=()=>{ tab=b.dataset.t; p.querySelectorAll(".ax-tabs [data-t]").forEach(x=>x.classList.toggle("on",x===b)); paint(); });
  paint(); }
function paint(){ const body=$("ax95body"); if(!body) return; B=null;
  if(tab==="an") paintAn(body); else if(tab==="play") paintPlay(body); else if(tab==="match") paintMatch(body); else paintSet(body); }
function errBox(msg,retry){ return msg?`<div class="ax-err">${E_(msg)} ${retry?`<button type="button" class="ax-btn" id="${retry}">Retry</button>`:""}</div>`:""; }
function engSel(id,val){ return `<select id="${id}"><option value="stockfish"${val==="stockfish"?" selected":""}>Stockfish</option><option value="apex"${val==="apex"?" selected":""}>ApexEngine</option></select>`; }
/* tap-to-move on a CR52 board, with promotion picker */
function tapper(getGame,canMove,onMove){ let sel=null;
  const fn=sq=>{ const g=getGame(); if(!g||!canMove()) return; const pc=g.get(sq);
    if(sel&&sel!==sq){ const c=g.moves({square:sel,verbose:true}).filter(m=>m.to===sq);
      if(c.length){ const from=sel; sel=null; if(c[0].promotion) U().promo(g.turn(),t=>{ if(t) onMove(from+sq+t); else redraw(); }); else onMove(from+sq); return; } }
    sel=pc&&pc.color===g.turn()?(sel===sq&&!B.dragged?null:sq):null; redraw(); };
  fn.sel=()=>sel; fn.clear=()=>{ sel=null; }; return fn; }
let redraw=()=>{};

/* ---------------- Analyse ---------------- */
function paintAn(body){ const c=cfg();
  body.innerHTML=`${errBox(A.err,"ax95retryA")}
  <div class="ax-lay"><div><div class="ax-bd" id="ax95bd"></div></div><div>
   <div class="ax-card ax-row">
    <label>Engine ${engSel("ax95eng",c.an)}</label>
    <label>Think time <select id="ax95t"><option value="inf">Until I tap Stop</option><option value="set">Engine setting (${c.eng[c.an].time} s)</option><option value="1">1 s</option><option value="3">3 s</option><option value="5">5 s</option><option value="10">10 s</option><option value="30">30 s</option></select></label>
    <button type="button" class="ax-btn ax-go" id="ax95go">Analyse</button>
    <button type="button" class="ax-btn ax-stop" id="ax95stop">Stop</button>
   </div>
   <div class="ax-card"><div class="ax-stats">
    <div><small>Score (White)</small><b id="ax95sc">–</b></div><div><small>Depth</small><b id="ax95d">–</b></div>
    <div><small>Best move</small><b id="ax95bm">–</b></div><div><small>Speed</small><span id="ax95nps">–</span></div></div>
    <div style="margin-top:8px"><small class="ax-mute">Principal variation</small><div class="ax-pv" id="ax95pv">–</div></div>
    <div class="ax-mute" id="ax95note" style="margin-top:6px"></div></div>
   <div class="ax-card"><div class="ax-row">
    <button type="button" class="ax-btn" id="ax95undo">Undo</button><button type="button" class="ax-btn" id="ax95reset">Start position</button><button type="button" class="ax-btn" id="ax95flip">Flip</button></div>
    <div class="ax-row" style="margin-top:8px"><input id="ax95fen" style="flex:1;min-width:200px;font-family:ui-monospace,Consolas,monospace;font-size:13px" aria-label="FEN"><button type="button" class="ax-btn" id="ax95set">Set FEN</button></div>
    <div class="ax-moves" id="ax95mv" style="margin-top:8px"></div>
    <div class="ax-mute" style="margin-top:6px">Tap a piece, then a square, to try moves. The engine restarts on the new position.</div></div>
  </div></div>`;
  const tsel=$("ax95t"); tsel.value=A.tsel||"inf"; tsel.onchange=()=>{ A.tsel=tsel.value; };
  const g=()=>{ try{ return new (CH())(A.fen); }catch(e){ return null; } };
  const tap=tapper(g,()=>true,async u=>{ const gg=g(); let r=null; try{ r=gg.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]||undefined}); }catch(e){} if(!r) return;
    A.hist.push(A.fen); A.sans.push(r.san); A.fen=gg.fen(); A.last=u; A.inf=null; A.best=null; drawAn({from:r.from,to:r.to,cap:!!r.captured}); if(A.run) startAn(); });
  B=U().board($("ax95bd"),tap); B.orient=A.orient; redraw=()=>drawAn(); A.tap=tap;
  $("ax95eng").onchange=()=>{ setCfg(c=>{ c.an=$("ax95eng").value; }); const o=$("ax95t").querySelector('[value="set"]'); o.textContent=`Engine setting (${cfg().eng[cfg().an].time} s)`; if(A.run) startAn(); };
  $("ax95go").onclick=()=>startAn(); $("ax95stop").onclick=()=>stopAn();
  $("ax95undo").onclick=()=>{ if(!A.hist.length) return; A.fen=A.hist.pop(); A.sans.pop(); A.last=null; A.inf=null; A.best=null; drawAn(); if(A.run) startAn(); };
  $("ax95reset").onclick=()=>{ A.fen=START; A.hist=[]; A.sans=[]; A.last=null; A.inf=null; A.best=null; drawAn(); if(A.run) startAn(); };
  $("ax95flip").onclick=()=>{ A.orient=A.orient==="w"?"b":"w"; B.orient=A.orient; drawAn(); };
  $("ax95set").onclick=()=>{ const f=$("ax95fen").value.trim(); try{ new (CH())(f); }catch(e){ $("ax95note").textContent="That FEN is not valid."; return; } A.fen=f; A.hist=[]; A.sans=[]; A.last=null; A.inf=null; A.best=null; drawAn(); if(A.run) startAn(); };
  if($("ax95retryA")) $("ax95retryA").onclick=()=>{ A.err=""; if(A.eng){ A.eng.quit(); A.eng=null; } paint(); };
  drawAn(); }
function drawAn(anim){ if(!live()||tab!=="an"||!B) return;
  const hl=[]; if(A.last) hl.push({sq:A.last.slice(0,2),c:"#f6e05e",o:.45},{sq:A.last.slice(2,4),c:"#f6e05e",o:.45});
  const sel=A.tap&&A.tap.sel(); let dots=[];
  if(sel){ hl.push({sq:sel,c:"#7bc96f",o:.6}); try{ dots=new (CH())(A.fen).moves({square:sel,verbose:true}).map(m=>m.to); }catch(e){} }
  const arrows=A.best?[{u:A.best,c:"green"}]:[];
  B.draw(A.fen,{hl,dots,arrows,anim});
  $("ax95fen").value=A.fen;
  $("ax95mv").textContent=A.sans.map((s,i)=>(i%2===0?(Math.floor(i/2)+1)+". ":"")+s).join(" ");
  $("ax95go").disabled=A.run; $("ax95stop").disabled=!A.run;
  const s=scoreText(A.inf,A.fen.split(" ")[1]);
  $("ax95sc").textContent=A.inf?s.text:"–"; $("ax95sc").title=s.who?s.who+" mates":"";
  $("ax95d").textContent=A.inf?(A.inf.depth+(A.inf.seldepth?"/"+A.inf.seldepth:"")):"–";
  $("ax95bm").textContent=A.best?sanOf(A.fen,A.best):"–";
  $("ax95pv").textContent=A.inf?sanLine(A.fen,A.inf.pv,20):"–";
  $("ax95nps").textContent=A.inf&&A.inf.nps?(A.inf.nps/1e6).toFixed(2)+" M pos/s":"–";
  $("ax95note").textContent=A.note||""; }
async function startAn(){ const c=cfg(), kind=c.an, gen=++A.gen, fen=A.fen; A.err=""; A.note="";
  const g=new (CH())(fen), st=status(g); if(st.over){ A.run=false; A.note=st.reason; drawAn(); return; }
  if(A.eng&&A.eng.cur) await A.eng.stop();
  if(gen!==A.gen) return;
  A.run=true; A.inf=null; A.best=null; A.note="Starting "+LABEL[kind]+"…"; drawAn();
  try{ if(!A.eng||A.kind!==kind||A.eng.dead){ if(A.eng) A.eng.quit(); A.eng=null; A.eng=await makeEng(kind); A.kind=kind; }
    if(gen!==A.gen) return;
    const t=(A.tsel||"inf"), ms=t==="inf"?0:(t==="set"?c.eng[kind].time:+t)*1000;
    A.note=A.eng.name+" is thinking…"; drawAn();
    let pend=false; const r=await A.eng.search({fen},{movetime:ms,infinite:t==="inf",onInfo:inf=>{ if(gen!==A.gen) return; A.inf=inf; A.best=inf.pv[0]; if(!pend){ pend=true; setTimeout(()=>{ pend=false; if(gen===A.gen) drawAn(); },120); } }});
    if(gen!==A.gen) return;
    if(r.best&&r.best!=="(none)") A.best=r.best; A.run=false; A.note=A.eng.name+" finished."+(A.inf?"":" (no line yet)");
  }catch(e){ if(gen!==A.gen) return; A.run=false; A.err=e.message; if(A.eng){ A.eng.quit(); A.eng=null; } if(live()&&tab==="an"){ paint(); return; } }
  drawAn(); }
async function stopAn(){ A.gen++; const e=A.eng; A.run=false; if(e&&e.cur){ const S=e.cur; const last=S.last; await e.stop(); if(last){ A.inf=last; A.best=last.pv[0]; } } A.note=(e?e.name:"Engine")+" stopped."; drawAn(); }

/* ---------------- Play vs engine ---------------- */
function paintPlay(body){ const c=cfg();
  body.innerHTML=`${errBox(P.err,"ax95retryP")}
  <div class="ax-lay"><div><div class="ax-bd" id="ax95pbd"></div></div><div>
   <div class="ax-card ax-row">
    <label>Opponent ${engSel("ax95peng",c.play.eng)}</label>
    <label>I play <select id="ax95pc"><option value="w">White</option><option value="b">Black</option><option value="r">Random</option></select></label>
    <label>Time per move <select id="ax95pt"><option value="1">1 s</option><option value="3">3 s</option><option value="5">5 s</option><option value="10">10 s</option></select></label>
    <button type="button" class="ax-btn ax-go" id="ax95new">New game</button>
    <button type="button" class="ax-btn" id="ax95res">Resign</button>
   </div>
   <div class="ax-card"><div class="ax-big" id="ax95pst">Tap New game.</div><div class="ax-mute" id="ax95pinfo"></div>
    <div class="ax-row" style="margin-top:8px"><button type="button" class="ax-btn" id="ax95ppgn" hidden>Download PGN</button></div></div>
   <div class="ax-card"><small class="ax-mute">Moves</small><div class="ax-moves" id="ax95pmv"></div></div>
  </div></div>`;
  $("ax95pc").value=c.play.color; $("ax95pt").value=String(c.play.time);
  const tap=tapper(()=>P.g,()=>P.g&&!P.think&&!(P.st&&P.st.over)&&!P.resigned&&P.g.turn()===P.me,u=>humanMove(u));
  B=U().board($("ax95pbd"),tap); B.orient=P.me; redraw=()=>drawPlay(); P.tap=tap;
  $("ax95new").onclick=()=>newGame(); $("ax95res").onclick=()=>resign();
  $("ax95ppgn").onclick=()=>download(`play_vs_${P.kind}_${today().replace(/\./g,"-")}.pgn`,P.pgn);
  if($("ax95retryP")) $("ax95retryP").onclick=()=>{ P.err=""; if(P.eng){ P.eng.quit(); P.eng=null; } paint(); };
  drawPlay(); }
function drawPlay(anim){ if(!live()||tab!=="play"||!B) return;
  const g=P.g, fen=g?g.fen():START; B.orient=P.me;
  const hl=[], h=g?g.history({verbose:true}):[], last=h[h.length-1];
  if(last) hl.push({sq:last.from,c:"#f6e05e",o:.45},{sq:last.to,c:"#f6e05e",o:.45});
  const sel=P.tap&&P.tap.sel(); let dots=[];
  if(sel&&g){ hl.push({sq:sel,c:"#7bc96f",o:.6}); dots=g.moves({square:sel,verbose:true}).map(m=>m.to); }
  if(g&&g.inCheck()){ const k=g.board().flat().find(x=>x&&x.type==="k"&&x.color===g.turn()); if(k) hl.push({sq:k.square,c:"#e33",o:.55}); }
  B.draw(fen,{hl,dots,anim});
  const over=(P.st&&P.st.over)||P.resigned;
  $("ax95res").disabled=!g||over;
  $("ax95pst").textContent=!g?"Tap New game.":over?`Game over: ${(P.final||P.st).result}. ${(P.final||P.st).reason}`:P.think?`${P.eng?P.eng.name:LABEL[P.kind]} is thinking…`:"Your move."+(P.st&&P.st.reason?" "+P.st.reason:"");
  $("ax95pinfo").textContent=P.ev?`${LABEL[P.kind]} eval: ${P.ev.text}`:"";
  $("ax95ppgn").hidden=!over;
  $("ax95pmv").textContent=h.map((m,i)=>(i%2===0?(Math.floor(i/2)+1)+". ":"")+m.san).join(" "); }
async function newGame(){ const color=$("ax95pc").value, time=+$("ax95pt").value, kind=$("ax95peng").value;
  setCfg(c=>{ c.play={eng:kind,color,time}; });
  P.gen++; P.err=""; P.kind=kind; P.time=time; P.me=color==="r"?(Math.random()<.5?"w":"b"):color; P.g=new (CH())(); P.st=status(P.g); P.ev=null; P.resigned=false; P.final=null; P.pgn=""; P.think=false;
  if(P.tap) P.tap.clear(); drawPlay();
  try{ if(!P.eng||P.eng.kind!==kind||P.eng.dead){ if(P.eng) P.eng.quit(); P.eng=null; P.think=true; drawPlay(); P.eng=await makeEng(kind); }
    if(P.eng.cur) await P.eng.stop(); await P.eng.newGame(); P.think=false;
  }catch(e){ P.think=false; P.err=e.message; P.g=null; if(live()&&tab==="play") paint(); return; }
  drawPlay(); if(P.me!==P.g.turn()) engineMove(); }
function humanMove(u){ const g=P.g; let r=null; try{ r=g.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]||undefined}); }catch(e){} if(!r){ drawPlay(); return; }
  P.st=status(g); if(P.st.over) endGame(); drawPlay({from:r.from,to:r.to,cap:!!r.captured}); if(!P.st.over) engineMove(); }
async function engineMove(){ const g=P.g, gen=P.gen, turn=g.turn(); P.think=true; drawPlay();
  try{ const r=await P.eng.search({start:START,moves:g.history({verbose:true}).map(m=>m.from+m.to+(m.promotion||""))},{movetime:P.time*1000});
    if(gen!==P.gen) return; let mv=null; try{ mv=g.move({from:r.best.slice(0,2),to:r.best.slice(2,4),promotion:r.best[4]||undefined}); }catch(e){}
    if(!mv) throw new Error(`${P.eng.name} sent a move that isn't legal here (${r.best}).`);
    if(r.info) P.ev=scoreText(r.info,turn); P.think=false; P.st=status(g); if(P.st.over) endGame(); drawPlay({from:mv.from,to:mv.to,cap:!!mv.captured});
  }catch(e){ if(gen!==P.gen) return; P.think=false; P.err=e.message; if(P.eng){ P.eng.quit(); P.eng=null; } if(live()&&tab==="play") paint(); } }
function resign(){ if(!P.g||P.resigned||(P.st&&P.st.over)) return; P.gen++; if(P.eng&&P.eng.cur) P.eng.stop(); P.think=false; P.resigned=true; endGame(true); }
function endGame(resigned){ const g=P.g, opp=P.eng?P.eng.name:LABEL[P.kind];
  P.final=resigned?{result:P.me==="w"?"0-1":"1-0",reason:"You resigned."}:{result:P.st.result,reason:P.st.reason};
  P.pgn=pgnOf({event:`Play vs ${opp}`,date:today(),white:P.me==="w"?"You":opp,black:P.me==="w"?opp:"You",result:P.final.result,start:START,sans:g.history(),tc:`movetime ${P.time}s`,term:P.final.reason});
  saveGame({kind:"play",title:`You vs ${opp}: ${P.final.result}`,pgn:P.pgn}); drawPlay(); }

/* ---------------- ApexEngine vs Stockfish ---------------- */
function paintMatch(body){ const c=cfg().match;
  body.innerHTML=`${errBox(M.err,"")}
  <div class="ax-card ax-row">
   <label>Games <input id="ax95mg" type="number" min="1" max="1000" value="${c.games}" style="width:90px"></label>
   <label>Time per move (s) <input id="ax95mt" type="number" min="0.1" max="60" step="0.1" value="${c.time}" style="width:110px"></label>
   <label>Stockfish strength (UCI_Elo ${ELO_MIN}–${ELO_MAX}) <input id="ax95me" type="number" min="${ELO_MIN}" max="${ELO_MAX}" step="50" value="${c.elo}" style="width:130px"></label>
   <label style="flex-direction:row;align-items:center;gap:6px;min-height:40px"><input type="checkbox" id="ax95mo" ${c.open?"checked":""} style="min-height:0"> Vary openings (40 start positions)</label>
   <button type="button" class="ax-btn ax-go" id="ax95ms">Start match</button>
   <button type="button" class="ax-btn ax-stop" id="ax95mx">Stop</button>
  </div>
  <div class="ax-lay"><div><div class="ax-bd" id="ax95mbd" style="max-width:420px"></div></div><div>
   <div class="ax-card"><div class="ax-stats">
     <div><small>Apex wins</small><b class="w95" id="ax95mw">0</b></div><div><small>Draws</small><b class="d95" id="ax95md">0</b></div>
     <div><small>Apex losses</small><b class="l95" id="ax95ml">0</b></div><div><small>Score</small><b id="ax95msc">–</b></div></div>
    <div id="ax95melo" style="margin-top:10px"></div><div class="ax-bar"><i id="ax95mbar"></i></div>
    <div class="ax-mute" id="ax95mnow" style="margin-top:6px"></div>
    <div class="ax-row" style="margin-top:8px"><button type="button" class="ax-btn" id="ax95mpgn">Download PGN</button><span class="ax-mute" id="ax95mpgnn"></span></div></div>
   <div class="ax-card" style="overflow:auto"><table><thead><tr><th>#</th><th>White</th><th>Black</th><th>Result</th><th>Apex</th><th>Moves</th><th>How it ended</th></tr></thead><tbody id="ax95mtb"></tbody></table></div>
   <div class="ax-card"><small class="ax-mute">Saved matches on this device</small><div id="ax95mold"></div></div>
  </div></div>`;
  B=U().board($("ax95mbd"),null); B.orient="w"; redraw=()=>drawMatch();
  $("ax95ms").onclick=()=>startMatch(); $("ax95mx").onclick=()=>{ M.stop=true; M.note="Stopping…"; [M.apex,M.sf].forEach(e=>{ if(e&&e.cur) e.stop(); }); drawMatch(); };
  $("ax95mpgn").onclick=()=>{ if(M.pgn.length) download(M.file,M.pgn.join("\n")); };
  drawMatch(); drawOld(); }
function eloHtml(){ const e=eloEstimate(M.w,M.d,M.l); if(!e) return `<span class="ax-mute">The Elo estimate appears after the first game.</span>`;
  const sg=x=>(x>0?"+":"")+x, R=x=>x==null?null:M.elo+x;
  if(e.diff==null&&e.high==null) return `ApexEngine has won every game so far, so there is no upper limit yet. With 95% confidence its rating at this time control is at least <b>${R(e.low)}</b>. Raise Stockfish's Elo to measure it more precisely.`;
  if(e.diff==null) return `ApexEngine has lost every game so far. With 95% confidence its rating at this time control is at most <b>${R(e.high)}</b>. Lower Stockfish's Elo to measure it.`;
  return `Apex vs Stockfish ${M.elo}: <b>${sg(e.diff)} Elo</b> (95% range ${e.low==null?"no lower limit":sg(e.low)} to ${e.high==null?"no upper limit yet":sg(e.high)}). Estimated ApexEngine rating at this time control: <b>${R(e.diff)}</b> (${e.low==null?"?":R(e.low)} to ${e.high==null?"?":R(e.high)})${e.n<30?". Few games, so the range is wide.":"."}${e.pct>=85||e.pct<=15?" The score is very one-sided: set Stockfish's Elo so the result is nearer 50% for a sharper estimate.":""}`; }
function drawMatch(){ if(!live()||tab!=="match"||!B) return; const n=M.w+M.d+M.l;
  const pos=M.cur||M.lastPos; B.draw(pos?pos.fen:START,{hl:pos&&pos.last?[{sq:pos.last.slice(0,2),c:"#f6e05e",o:.45},{sq:pos.last.slice(2,4),c:"#f6e05e",o:.45}]:[]});
  $("ax95mw").textContent=M.w; $("ax95md").textContent=M.d; $("ax95ml").textContent=M.l; $("ax95msc").textContent=n?`${M.w+M.d/2}/${n}`:"–";
  $("ax95melo").innerHTML=eloHtml(); $("ax95mbar").style.width=M.total?(100*n/M.total)+"%":"0";
  $("ax95ms").disabled=M.run; $("ax95mx").disabled=!M.run;
  $("ax95mnow").textContent=M.cur?`Game ${M.cur.n} of ${M.total}: ${M.cur.white} (White) vs ${M.cur.black} (Black), move ${Math.floor(M.cur.ply/2)+1}`:(M.note||"");
  $("ax95mpgn").disabled=!M.pgn.length; $("ax95mpgnn").textContent=M.pgn.length?`${M.pgn.length} game${M.pgn.length>1?"s":""} · ${M.file}`:"";
  $("ax95mtb").innerHTML=M.games.map(g=>`<tr><td>${g.n}</td><td>${E_(g.white)}</td><td>${E_(g.black)}</td><td>${g.result}</td><td class="${g.apex==="Win"?"w95":g.apex==="Loss"?"l95":"d95"}">${g.apex}</td><td>${g.moves}</td><td class="ax-mute">${E_(g.reason)}</td></tr>`).join(""); }
function drawOld(){ const el=$("ax95mold"); if(!el) return; const L=loadGames().filter(x=>x.kind==="match");
  el.innerHTML=L.length?L.map((x,i)=>`<div class="ax-row" style="justify-content:space-between;margin-top:6px"><span>${E_(x.title)}</span><button type="button" class="ax-btn" data-i="${i}">Download</button></div>`).join(""):`<span class="ax-mute">None yet.</span>`;
  el.querySelectorAll("[data-i]").forEach(b=>b.onclick=()=>{ const x=L[+b.dataset.i]; download(x.file||"apex_match.pgn",x.pgn); }); }
async function startMatch(){ if(M.run) return;
  const games=Math.max(1,Math.min(1000,Math.round(+$("ax95mg").value||10))), time=Math.max(0.1,Math.min(60,+$("ax95mt").value||1)), elo=Math.max(ELO_MIN,Math.min(ELO_MAX,Math.round(+$("ax95me").value||1800))), open=$("ax95mo").checked;
  setCfg(c=>{ c.match={games,time,elo,open}; });
  const stamp=new Date().toISOString().slice(0,16).replace(/[-:T]/g,"").replace(/^(\d{8})/,"$1_");
  Object.assign(M,{run:true,stop:false,games:[],w:0,d:0,l:0,total:games,cur:null,pgn:[],err:"",elo,time,lastPos:null,note:"Loading the engines…",file:`apex_vs_stockfish_${elo}_${stamp}.pgn`,started:Date.now()});
  drawMatch(); let lock=null; try{ lock=await navigator.wakeLock.request("screen"); }catch(e){}
  try{ M.apex=await makeEng("apex"); M.sf=await makeEng("stockfish",{UCI_LimitStrength:"true",UCI_Elo:elo});
    M.apexName=M.apex.name; M.sfName=M.sf.name;
    const book=OPENINGS.slice().sort(()=>Math.random()-.5);
    for(let i=0;i<games&&!M.stop;i++){
      const apexW=i%2===0, start=open?book[Math.floor(i/2)%book.length]:START, g=new (CH())(start), moves=[];
      await M.apex.newGame(); await M.sf.newGame();
      const white=apexW?M.apex:M.sf, black=apexW?M.sf:M.apex;
      M.cur={n:i+1,white:white.name,black:black.name,fen:start,last:null,ply:0}; drawMatch();
      let st=status(g), result="*", reason="";
      while(!M.stop){ st=status(g); if(st.over){ result=st.result; reason=st.reason; break; }
        if(moves.length>=MAX_PLIES){ result="1/2-1/2"; reason=`Draw: the game reached ${MAX_PLIES} plies.`; break; }
        const e=g.turn()==="w"?white:black; const r=await e.search({start,moves},{movetime:time*1000});
        if(M.stop) break;
        let mv=null; try{ mv=g.move({from:r.best.slice(0,2),to:r.best.slice(2,4),promotion:r.best[4]||undefined}); }catch(x){}
        if(!mv){ result=g.turn()==="w"?"0-1":"1-0"; reason=`${e.name} played an illegal move (${r.best}) and loses.`; break; }
        moves.push(r.best); M.cur.fen=g.fen(); M.cur.last=r.best; M.cur.ply=moves.length; M.lastPos={fen:g.fen(),last:r.best}; drawMatch(); }
      if(result==="*") break; /* stopped part-way: not counted */
      let sc=result==="1-0"?1:result==="0-1"?0:0.5; if(!apexW) sc=1-sc;
      if(sc===1) M.w++; else if(sc===0) M.l++; else M.d++;
      M.games.push({n:i+1,white:white.name,black:black.name,result,reason,apex:sc===1?"Win":sc===0?"Loss":"Draw",moves:Math.ceil(moves.length/2)});
      M.pgn.push(pgnOf({event:`ApexEngine vs Stockfish (UCI_Elo ${elo})`,date:today(),round:i+1,white:white.name,black:black.name,result,start,sans:g.history(),tc:`movetime ${time}s`,term:reason,whiteElo:apexW?"":elo,blackElo:apexW?elo:""}));
      saveMatch(); drawMatch(); }
    M.note=M.stop?"Match stopped.":`Match finished in ${Math.round((Date.now()-M.started)/60000)} min.`;
  }catch(e){ M.err=e.message; M.note=""; }
  finally{ [M.apex,M.sf].forEach(e=>{ if(e) e.quit(); }); M.apex=M.sf=null; M.run=false; M.cur=null; try{ lock&&lock.release(); }catch(e){} }
  if(live()&&tab==="match"){ if(M.err) paint(); else { drawMatch(); drawOld(); } } }
function loadGames(){ try{ return JSON.parse(localStorage.getItem(GKEY))||[]; }catch(e){ return []; } }
function saveGame(x){ const L=loadGames().filter(y=>!(x.id&&y.id===x.id)); L.unshift(Object.assign({at:Date.now()},x)); try{ localStorage.setItem(GKEY,JSON.stringify(L.slice(0,20))); }catch(e){} }
function saveMatch(){ const n=M.w+M.d+M.l; saveGame({id:M.file,kind:"match",file:M.file,title:`${M.file.replace(/\.pgn$/,"")}: Apex +${M.w} =${M.d} -${M.l} (${n} game${n>1?"s":""})`,pgn:M.pgn.join("\n")}); }

/* ---------------- Settings ---------------- */
function paintSet(body){ const c=cfg();
  body.innerHTML=["apex","stockfish"].map(n=>{ const e=c.eng[n]; return `<div class="ax-card"><div class="ax-big">${LABEL[n]}</div><div class="ax-row">
    <label>Threads <input type="number" min="1" max="64" id="ax95s_${n}_threads" value="${e.threads}" style="width:90px"></label>
    <label>Hash MB <input type="number" min="1" max="1024" id="ax95s_${n}_hash" value="${e.hash}" style="width:100px"></label>
    <label>Think time per move (s) <input type="number" min="0.1" step="0.5" id="ax95s_${n}_time" value="${e.time}" style="width:110px"></label></div></div>`; }).join("")+
  `<div class="ax-card ax-row"><label>Engine for Review a game ${engSel("ax95srev",c.rev)}</label><button type="button" class="ax-btn ax-go" id="ax95ssave">Save</button><span class="ax-mute" id="ax95smsg"></span></div>
   <div class="ax-mute">This device reports ${navigator.hardwareConcurrency||"?"} CPU threads, so the default is ${cores()}. In the browser both engines run on 1 thread (GitHub Pages can't turn on shared memory), so Threads takes effect only in a desktop build. Hash and think time are used here.</div>`;
  $("ax95ssave").onclick=()=>{ setCfg(c=>{ ["apex","stockfish"].forEach(n=>{ ["threads","hash","time"].forEach(k=>{ c.eng[n][k]=+$(`ax95s_${n}_${k}`).value; }); }); c.rev=$("ax95srev").value; });
    syncReviewSelect(); [A,P].forEach(s=>{ if(s.eng){ s.eng.quit(); s.eng=null; } }); $("ax95smsg").textContent="Saved."; }; }

/* ---------------- Review a game: engine choice ---------------- */
let REV=null;
function reviewChoice(){ const s=$("revEng"); return s&&LABEL[s.value]?s.value:cfg().rev; }
/* an Analyzer.Engine for the review, running ApexEngine. raw=true: its centipawns are used as they are (no lite-net rescale). */
async function reviewEngine(){ if(REV&&!REV.dead) return REV; if(!W.Analyzer||!Analyzer.Engine) throw new Error("engine missing");
  const e=new Analyzer.Engine(()=>new Worker(FILE.apex)); e.raw=true; e.name="ApexEngine";
  const ok=e.init(), to=new Promise((_,rej)=>setTimeout(()=>rej(new Error(missing("apex"))),20000));
  await Promise.race([ok,to]).catch(err=>{ try{ e.quit(); }catch(x){} throw err.message&&/apex/i.test(err.message)?err:new Error(missing("apex")); });
  try{ e.send("setoption name Hash value "+cfg().eng.apex.hash); await e.ready(); }catch(x){}
  REV=e; return e; }
function dropReviewEngine(){ if(REV){ try{ REV.quit(); }catch(e){} REV=null; } }
function syncReviewSelect(){ const s=$("revEng"); if(!s) return; s.value=cfg().rev;
  if(!s.dataset.ax95){ s.dataset.ax95=1; s.addEventListener("change",()=>setCfg(c=>{ c.rev=s.value; })); } }

W.CRApex={open,reviewChoice,reviewEngine,dropReviewEngine,cfg,eloEstimate,parseInfo,scoreText,pgnOf,status,Eng,makeEng,_state:{A,P,M}};
U()&&U().onClose&&U().onClose(()=>{ if(A.eng&&A.eng.cur){ A.gen++; A.run=false; A.eng.stop(); } });
if(document.readyState==="loading") document.addEventListener("DOMContentLoaded",syncReviewSelect); else syncReviewSelect();
})(window);
