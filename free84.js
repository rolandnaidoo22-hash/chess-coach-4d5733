/* v84+: Practice board — Free turns (move same side anytime) or Normal turns, Draw arrows & highlight squares,
   Branching variations ("what-if" lines), Saved Boards library, Move notes/symbols + PGN import/export,
   Optional 2-player pass-and-play Clock + Auto-flip, and 1-tap bridges to Live Engine, Play vs Bot, and Game Review.
   Pure functions first (tested in node), then the screen. */
(function(W){ "use strict"; if(W.CRFree84) return;
const START="rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
const KEY="chessReview.v84.freeboard";
const SAVE_KEY="chessReview.v84.saved";
const CH=()=>W.ChessLib&&W.ChessLib.Chess||W.Chess;
const UCI=/^[a-h][1-8][a-h][1-8][qrbn]?$/;
const SIDE=c=>c==="w"?"White":"Black";
const toU=m=>m.from+m.to+(m.promotion||"");

/* ---------- positions ---------- */
function mapOf(fen){ const map={}; String(fen||"").split(" ")[0].split("/").forEach((row,ri)=>{ let f=0; for(const ch of row){ if(/\d/.test(ch)){ f+=+ch; continue; } if(f<8) map["abcdefgh"[f]+(8-ri)]=(ch===ch.toUpperCase()?"w":"b")+ch.toUpperCase(); f++; } }); return map; }
function placement(map){ const rows=[]; for(let r=8;r>=1;r--){ let s="", e=0; for(let f=0;f<8;f++){ const p=map["abcdefgh"[f]+r]; if(!p){ e++; continue; } if(e){ s+=e; e=0; } s+=p[0]==="w"?p[1]:p[1].toLowerCase(); } if(e) s+=e; rows.push(s); } return rows.join("/"); }
function castleRights(map){ let s=""; if(map.e1==="wK"){ if(map.h1==="wR") s+="K"; if(map.a1==="wR") s+="Q"; } if(map.e8==="bK"){ if(map.h8==="bR") s+="k"; if(map.a8==="bR") s+="q"; } return s; }
function setupFen(map,turn){ return `${placement(map)} ${turn==="b"?"b":"w"} ${castleRights(map)||"-"} - 0 1`; }
function checkFen(fen){ const C=CH(), vf=W.ChessLib&&W.ChessLib.validateFen;
  const parts=String(fen||"").split(" "); const pl=parts[0]||"";
  const n=c=>(pl.match(new RegExp(c,"g"))||[]).length;
  if(n("K")!==1||n("k")!==1) return {ok:false,error:"Each side needs exactly one king."};
  const rows=pl.split("/"); if(rows.length===8&&/[pP]/.test(rows[0]+rows[7])) return {ok:false,error:"Pawns can't stand on the first or last row."};
  if(vf){ const v=vf(fen); if(!v.ok) return {ok:false,error:"That position doesn't look right ("+String(v.error||"").replace(/^Invalid FEN:\s*/i,"")+")."}; }
  try{ const h=new C(); h.load([pl,parts[1]==="w"?"b":"w","-","-","0","1"].join(" "),{skipValidation:true}); if(h.inCheck()) return {ok:false,error:`${SIDE(parts[1]==="w"?"b":"w")} is in check but it's ${SIDE(parts[1])}'s move. Change who moves next.`}; }catch(e){}
  try{ new C(fen); }catch(e){ return {ok:false,error:"That position doesn't look right."}; }
  return {ok:true}; }
function parseFen(text){ const s=String(text||"").trim().replace(/\s+/g," "); if(!s) return {ok:false,error:"Paste a FEN first."};
  const p=s.split(" "); if(!/^[1-8pnbrqkPNBRQK]+(\/[1-8pnbrqkPNBRQK]+){7}$/.test(p[0])) return {ok:false,error:"That doesn't look like a FEN. It should start like rnbqkbnr/pppppppp/…"};
  const turn=(p[1]||"w").toLowerCase()==="b"?"b":"w", allow=castleRights(mapOf(p[0]));
  const cr=(p[2]&&p[2]!=="-"?p[2]:"").split("").filter(c=>allow.includes(c)).join("")||"-";
  const ep=/^[a-h][36]$/.test(p[3]||"")?p[3]:"-", hm=/^\d+$/.test(p[4]||"")?p[4]:"0", fm=/^[1-9]\d*$/.test(p[5]||"")?p[5]:"1";
  let fen=[p[0],turn,cr,ep,hm,fm].join(" "); let chk=checkFen(fen);
  if(!chk.ok&&ep!=="-"){ const f2=[p[0],turn,cr,"-",hm,fm].join(" "); if(checkFen(f2).ok){ fen=f2; chk={ok:true}; } }
  return chk.ok?{ok:true,fen}:{ok:false,error:chk.error}; }

/* ---------- game state: {start, moves:[uci], idx, orient, free, vars, notes, syms} ---------- */
function fenWithTurn(fen,color){ const p=String(fen||"").split(" "); if(p.length<4||p[1]===color) return fen; p[1]=color; p[3]="-"; return p.join(" "); }
function legalFrom(g,sq,free){
  const pc=g.get(sq); if(!pc) return [];
  let g2=g;
  if(pc.color!==g.turn()){
    if(!free) return [];
    g2=new (CH())();
    try{ g2.load(fenWithTurn(g.fen(),pc.color),{skipValidation:true}); }catch(e){ return []; }
  }
  return g2.moves({square:sq,verbose:true}).filter(m=>{ const t=g2.get(m.to); return !t||t.type!=="k"; });
}
function applyMove(g,u,free){
  const from=u.slice(0,2), to=u.slice(2,4), promotion=u[4]||undefined;
  const tgt=g.get(to); if(tgt&&tgt.type==="k") return null;
  let r=null;
  try{ r=g.move({from,to,promotion}); }catch(e){}
  if(r||!free) return r;
  const pc=g.get(from); if(!pc||pc.color===g.turn()) return null;
  try{
    const g2=new (CH())(); g2.load(fenWithTurn(g.fen(),pc.color),{skipValidation:true});
    r=g2.move({from,to,promotion});
    if(r){ g.load(g2.fen(),{skipValidation:true}); return r; }
  }catch(e){}
  return null;
}
function blank(orient,free){ const o={v:1,start:START,moves:[],idx:0,orient:orient==="b"?"b":"w"}; if(free) o.free=true; return o; }
function line(st){ const g=new (CH())(st.start), out=[]; for(const u of st.moves){ const r=applyMove(g,u,!!st.free); if(!r) break; out.push(r); } return out; }
function gameAt(st,idx){ const g=new (CH())(st.start); const L=st.moves.slice(0,idx==null?st.idx:idx); for(const u of L){ if(!applyMove(g,u,!!st.free)) break; } return g; }
function clean(raw){ if(!raw||raw.v!==1) return blank();
  const st={v:1,start:typeof raw.start==="string"&&checkFen(raw.start).ok?raw.start:START,moves:Array.isArray(raw.moves)?raw.moves.filter(u=>typeof u==="string"&&UCI.test(u)):[],idx:0,orient:raw.orient==="b"?"b":"w"};
  if(raw.free) st.free=true;
  if(Array.isArray(raw.vars)) st.vars=raw.vars.filter(v=>v&&Array.isArray(v.moves)&&v.moves.every(u=>UCI.test(u))).slice(0,12);
  if(raw.notes&&typeof raw.notes==="object") st.notes=Object.assign({},raw.notes);
  if(raw.syms&&typeof raw.syms==="object") st.syms=Object.assign({},raw.syms);
  st.moves=line(st).map(toU); st.idx=Math.max(0,Math.min(st.moves.length,+raw.idx|0)); return st; }

/* play a move at the shown ply: same as next keeps future; different move saves old line as a variation branch */
function play(st,uci){
  const g=gameAt(st); const r=applyMove(g,uci,!!st.free); if(!r) return null;
  const u=toU(r);
  let moves, vars=Array.isArray(st.vars)?st.vars.slice():[];
  if(st.moves[st.idx]===u){
    moves=st.moves.slice();
  } else {
    if(st.idx<st.moves.length){
      const oldFull=st.moves.slice();
      const key=oldFull.join(" ");
      if(!vars.some(v=>v.moves.join(" ")===key)){
        const oldLine=line(st);
        const div=oldLine[st.idx];
        vars.unshift({at:st.idx,moves:oldFull,label:`m.${Math.floor(st.idx/2)+1} ${div?div.san:oldFull[st.idx]}`});
        vars=vars.slice(0,10);
      }
    }
    moves=st.moves.slice(0,st.idx).concat(u);
  }
  const out=Object.assign({},st,{moves,idx:st.idx+1,last:r});
  if(vars.length) out.vars=vars;
  return out;
}
function switchBranch(st,varIdx){
  if(!Array.isArray(st.vars)||!st.vars[varIdx]) return st;
  const picked=st.vars[varIdx];
  const rest=st.vars.filter((_,i)=>i!==varIdx);
  const curKey=st.moves.join(" ");
  if(st.moves.length&&!rest.some(v=>v.moves.join(" ")===curKey)){
    const curLine=line(st);
    const at=Math.min(picked.at||0,st.moves.length-1);
    const mv=curLine[at];
    rest.unshift({at,moves:st.moves.slice(),label:`m.${Math.floor(at/2)+1} ${mv?mv.san:st.moves[at]}`});
  }
  return Object.assign({},st,{moves:picked.moves.slice(),idx:Math.min(picked.moves.length,(picked.at||0)+1),vars:rest.slice(0,10)});
}

/* ---------- PGN export & import ---------- */
function toPgn(st){
  const L=line(st), {no}=numbering(st.start), notes=st.notes||{}, syms=st.syms||{};
  const hdrs=['[Event "Practice board"]'];
  if(st.start&&st.start!==START){ hdrs.push('[SetUp "1"]'); hdrs.push(`[FEN "${st.start}"]`); }
  const parts=[]; let n=no, prevColor=null;
  L.forEach((m,i)=>{
    const k=String(i+1);
    if(m.color==="w"){ if(prevColor==="w"||prevColor==="b") n++; parts.push(`${n}.`); }
    else if(i===0||prevColor==="b"){ if(prevColor==="b") n++; parts.push(`${n}...`); }
    prevColor=m.color;
    parts.push(m.san+(syms[k]||""));
    if(notes[k]) parts.push(`{${String(notes[k]).replace(/[{}]/g,"")}}`);
  });
  return hdrs.join("\n")+"\n\n"+(parts.join(" ")||"*");
}
function parsePgnText(text){
  const raw=String(text||"").trim();
  if(!raw) return {ok:false,error:"Paste a PGN first."};
  const fenM=/\[FEN\s+"([^"]+)"\]/.exec(raw);
  let start=START;
  if(fenM){ const pf=parseFen(fenM[1]); if(!pf.ok) return pf; start=pf.fen; }
  /* strip headers, comments, variations, NAGs, result */
  const body=raw.replace(/\[[^\]]*\]/g," ").replace(/\{[^}]*\}/g," ").replace(/\([^)]*\)/g," ").replace(/\$\d+/g," ").replace(/\b(1-0|0-1|1\/2-1\/2|\*)\b/g," ");
  const toks=body.split(/\s+/).map(t=>t.replace(/^\d+\.+/, "").replace(/[!?]+$/,"")).filter(Boolean);
  const g=new (CH())(start), moves=[];
  for(const tok of toks){
    if(/^\d+\.*$/.test(tok)) continue;
    let m=null;
    try{ m=g.move(tok); }catch(e){}
    if(!m){
      /* tolerate sloppy SAN or UCI */
      if(UCI.test(tok)) try{ m=g.move({from:tok.slice(0,2),to:tok.slice(2,4),promotion:tok[4]||undefined}); }catch(e){}
    }
    if(!m) return {ok:false,error:`Couldn't read move "${tok}" in that PGN.`};
    moves.push(toU(m));
  }
  return {ok:true,start,moves};
}

function status(g,free){ const t=g.turn();
  if(g.isCheckmate()) return {t:`Checkmate. ${SIDE(t==="w"?"b":"w")} wins.`,end:true};
  if(g.isStalemate()) return {t:`Stalemate. ${SIDE(t)} has no legal move, so it's a draw.`,end:true};
  if(g.isInsufficientMaterial()) return {t:"Draw: neither side has enough pieces to checkmate.",end:true};
  if(g.isThreefoldRepetition()) return {t:`Same position three times. That's a draw if a player claims it. ${SIDE(t)} to move.`};
  if(g.isDrawByFiftyMoves()) return {t:`50 moves with no capture or pawn move. That's a draw if a player claims it. ${SIDE(t)} to move.`};
  if(g.inCheck()) return {t:`${SIDE(t)} is in check.${free?" (Free turns ON)":""}`,check:true};
  if(free) return {t:"Free turns ON — move White or Black as many times as you want."};
  return {t:`${SIDE(t)} to move.`}; }
function numbering(start){ const p=String(start).split(" "); return {off:p[1]==="b"?1:0,no:Math.max(1,+p[5]||1)}; }

const api={START,KEY,SAVE_KEY,mapOf,placement,castleRights,setupFen,checkFen,parseFen,blank,line,gameAt,clean,play,switchBranch,toPgn,parsePgnText,status,numbering,fenWithTurn,legalFrom};
if(typeof document==="undefined"){ W.CRFree84=api; return; }

/* ---------- screen ---------- */
const $=id=>document.getElementById(id), U=()=>W.CR52, E_=s=>U().E_(s);
const CSS=`#fb84 .fb84lay{display:grid;grid-template-columns:minmax(0,1fr) minmax(260px,340px);gap:14px;align-items:start}
#fb84 .fb84side{min-width:0;display:grid;gap:10px}
#fb84 .bd{width:min(100%,calc(100dvh - 280px));max-width:680px;margin:4px auto;position:relative}
#fb84 .fb84bar{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0 6px;align-items:center}
#fb84 .fb84seg{display:grid;grid-template-columns:1fr 1fr;gap:4px;flex:1 1 240px;background:rgba(127,127,127,.12);padding:3px;border-radius:12px}
#fb84 .fb84seg button{min-height:36px;border-radius:9px;border:0;background:transparent;color:inherit;font:inherit;font-size:12.5px;font-weight:700;cursor:pointer;padding:0 8px}
#fb84 .fb84seg button.on{background:#2e7d32;color:#fff}
#fb84 .fb84chip{min-height:36px;padding:0 11px;border-radius:999px;border:1px solid var(--line,#3a3a3a);background:var(--card,#1c1914);color:inherit;font:inherit;font-size:12.5px;font-weight:700;cursor:pointer;white-space:nowrap}
#fb84 .fb84chip.on{border-color:#d8b25a;background:#2a2214;color:#f1d48a}
#fb84 .fb84dbar{display:flex;align-items:center;gap:6px;flex-wrap:wrap;padding:6px 10px;border-radius:12px;border:1px solid var(--line,#3a3a3a);background:var(--card,#15130f);margin:4px 0;font-size:12.5px}
#fb84 .fb84dot{width:24px;height:24px;border-radius:50%;border:2px solid transparent;cursor:pointer;padding:0}
#fb84 .fb84dot.on{border-color:#fff;transform:scale(1.12)}
#fb84 .fb84eng{padding:8px 10px;border-radius:12px;border:1px solid #4a3f28;background:#15130f;margin:4px 0;display:grid;gap:5px;font-size:13px}
#fb84 .fb84eb{height:8px;border-radius:4px;background:#3a3631;overflow:hidden}
#fb84 .fb84eb i{display:block;height:100%;background:#f3f1ea;transition:width .25s}
#fb84 .fb84clkrow{display:flex;align-items:center;justify-content:space-between;padding:5px 10px;border-radius:10px;border:1px solid var(--line,#3a3a3a);background:var(--card,#15130f);font-variant-numeric:tabular-nums;font-weight:800;font-size:15px;margin:3px auto;max-width:680px}
#fb84 .fb84clkrow.run{border-color:#d8b25a;background:#241d11;color:#f1d48a}
#fb84 .fb84clkrow.low{border-color:#c62828;color:#f0a093}
#fb84 .fb84msg{min-height:22px;font-weight:700;text-align:center;margin:2px 0;font-size:14.5px}#fb84 .fb84msg.end{color:#e06c65}#fb84 .fb84msg.chk{color:#f0c13a}
#fb84 .fb84note{min-height:0;text-align:center;font-size:13px;color:var(--mute);margin:0 0 4px}#fb84 .fb84note:empty{display:none}
#fb84 .fb84ctl{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin:6px 0}
#fb84 .fb84ctl button{min-height:48px;padding:4px 2px;border:1px solid var(--line,#ccd);border-radius:10px;background:#fff;color:var(--ink,#222);font:inherit;font-size:12px;font-weight:700;line-height:1.15;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;cursor:pointer}
#fb84 .fb84ctl button span{font-size:19px;line-height:1}#fb84 .fb84ctl button:disabled{opacity:.4}
#fb84 .fb84stabs{display:grid;grid-template-columns:repeat(4,1fr);gap:4px;background:var(--card,#15130f);border:1px solid var(--line,#3a3a3a);border-radius:12px;padding:3px}
#fb84 .fb84stabs button{min-height:36px;border:0;border-radius:9px;background:transparent;color:var(--mute);font:inherit;font-size:12.5px;font-weight:800;cursor:pointer;padding:0 2px}
#fb84 .fb84stabs button.on{background:#2a2214;color:#f1d48a}
#fb84 .fb84pr{display:flex;align-items:center;justify-content:center;flex-wrap:wrap;gap:6px;background:#fff3c4;color:#222;border-radius:12px;padding:6px;margin:6px 0;font-weight:700}
#fb84 .fb84pc{width:52px;height:52px;border:1px solid #ccc;border-radius:10px;background:#fff;padding:3px;cursor:pointer}#fb84 .fb84pc svg{width:100%;height:100%;display:block}
#fb84 .fb84pc.sel{outline:3px solid #2e7d32;outline-offset:1px;background:#e8f5e9}
#fb84 .fb84pal{display:grid;grid-template-columns:repeat(6,1fr);gap:5px;margin:6px auto;max-width:440px}#fb84 .fb84set{max-width:560px;margin:0 auto}#fb84 .fb84pal .fb84pc{width:100%;height:auto;aspect-ratio:1}
#fb84 .fb84set .row .bt{flex:1 1 auto}#fb84 .fb84err{color:#e06c65;font-weight:700;min-height:0;margin:4px 0;font-size:13px}#fb84 .fb84err:empty{display:none}
#fb84 .fb84ml{max-height:min(36vh,300px);overflow:auto;line-height:1.9;font-size:14.5px;background:#f7f5f0;border:1px solid var(--line);border-radius:8px;padding:6px}
#fb84 .fb84ml button{border:0;background:none;font:inherit;color:inherit;padding:2px 6px;border-radius:6px;min-height:32px;cursor:pointer}
#fb84 .fb84ml button.now{background:#fff3cd;font-weight:800;box-shadow:inset 0 0 0 1px #e0c060}#fb84 .fb84ml .n{color:var(--mute);font-weight:700;margin-left:4px}
#fb84 .fb84ml .sym{color:#f1d48a;font-weight:900;margin-left:2px;font-size:12.5px}
#fb84 .fb84ml .hasn{display:inline-block;width:6px;height:6px;border-radius:50%;background:#d8b25a;vertical-align:super;margin-left:2px}
#fb84 .fb84vars{display:flex;flex-wrap:wrap;gap:5px;margin-top:8px}
#fb84 .fb84vbtn{display:inline-flex;align-items:center;gap:5px;min-height:32px;padding:0 9px;border-radius:999px;border:1px solid #4a3f28;background:#1b1712;color:#f1d48a;font:inherit;font-size:12px;font-weight:700;cursor:pointer}
#fb84 .fb84vx{border:0;background:none;color:var(--mute);cursor:pointer;padding:0 2px;font-size:13px}
#fb84 .fb84syms{display:flex;gap:4px;flex-wrap:wrap;margin:6px 0}
#fb84 .fb84syms button{min-width:34px;min-height:32px;border-radius:8px;border:1px solid var(--line,#3a3a3a);background:transparent;color:inherit;font:inherit;font-size:12.5px;font-weight:800;cursor:pointer}
#fb84 .fb84syms button.on{border-color:#d8b25a;background:#2a2214;color:#f1d48a}
#fb84 .fb84bridge{display:grid;grid-template-columns:1fr 1fr;gap:6px}
#fb84 .fb84bridge button{min-height:40px;font-size:13px;padding:0 10px}
#fb84 .fb84slist{display:grid;gap:6px;margin-top:8px;max-height:320px;overflow:auto}
#fb84 .fb84srow{display:flex;align-items:center;gap:6px;padding:8px 10px;border-radius:10px;border:1px solid var(--line,#3a3a3a);background:var(--card,#15130f)}
#fb84 .fb84srow .t{flex:1;min-width:0;cursor:pointer}#fb84 .fb84srow b{display:block;font-size:13.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#fb84 .fb84srow small{display:block;font-size:11.5px;color:var(--mute)}
#fb84 .fb84fen{font-family:ui-monospace,Menlo,Consolas,monospace!important;font-size:12.5px!important}
#fb84 textarea.fb84fen{min-height:60px}
#fb84 [hidden]{display:none!important}
@media(max-width:860px){#fb84 .fb84lay{grid-template-columns:1fr}#fb84 .bd{width:min(100%,calc(100dvh - 300px),calc(100vw - 24px));max-width:none}#fb84 .fb84ml{max-height:160px}}
html.dark-mode #fb84 .fb84ctl button{background:#262626;color:#eee;border-color:#3a3a3a}html.dark-mode #fb84 .fb84pc{background:#d9cfbd;border-color:#3a3a3a}html.dark-mode #fb84 .fb84pc.sel{background:#b9dcbc}
html.dark-mode #fb84 .fb84ml{background:#262626;color:#eee;border-color:#3a3a3a}html.dark-mode #fb84 .fb84ml button.now{background:#3a3420}`;

function css(){ if($("fb84css")) return; const s=document.createElement("style"); s.id="fb84css"; s.textContent=CSS; document.head.appendChild(s); }
const pcSvg=p=>`<svg viewBox="0 0 45 45" aria-hidden="true"><use href="#pc-${p}"/></svg>`;
const PNAME={K:"king",Q:"queen",R:"rook",B:"bishop",N:"knight",P:"pawn"};
const DCOLS=[["#2e9b4f","Green"],["#e8453c","Red"],["#e8b931","Gold"],["#3b82f6","Blue"]];
const SYMS=["!!","!","!?","?!","?","??"];
let G=null, clkTimer=null, engTok=0;

function load(){ try{ const raw=JSON.parse(localStorage.getItem(KEY)); const st=clean(raw); if(!raw||typeof raw.free!=="boolean") st.free=true; return st; }catch(e){ return blank("w",true); } }
function save(){ if(!G) return; try{ localStorage.setItem(KEY,JSON.stringify({v:1,start:G.st.start,moves:G.st.moves,idx:G.st.idx,orient:G.st.orient,free:!!G.st.free,vars:G.st.vars||[],notes:G.st.notes||{},syms:G.st.syms||{}})); }catch(e){} }
function loadSaved(){ try{ const a=JSON.parse(localStorage.getItem(SAVE_KEY)||"[]"); return Array.isArray(a)?a:[]; }catch(e){ return []; } }
function putSaved(list){ try{ localStorage.setItem(SAVE_KEY,JSON.stringify(list.slice(0,50))); }catch(e){} }
function rebuild(){ G.line=line(G.st); G.g=gameAt(G.st); }

function stopClock(){ if(clkTimer){ clearInterval(clkTimer); clkTimer=null; } }
function fmtClk(ms){ const s=Math.max(0,Math.ceil(ms/1000)); const m=Math.floor(s/60), r=s%60; return `${m}:${String(r).padStart(2,"0")}`; }

function open(){
  css(); stopClock();
  const p=U().show("fb84");
  p.innerHTML=`<h2>${(window.CRIcon&&CRIcon.board)||"♜"} Practice board</h2>
   <div class="fb84bar">
    <div class="fb84seg" id="fb84mode" role="group" aria-label="Turn mode">
     <button type="button" data-m="free">🔓 Free turns</button>
     <button type="button" data-m="alt">🔁 Normal (W→B)</button>
    </div>
    <button type="button" class="fb84chip" id="fb84drawBtn" title="Draw arrows & highlight squares">✏️ Draw</button>
    <button type="button" class="fb84chip" id="fb84engBtn" title="Live Stockfish check">🧠 Eval</button>
    <button type="button" class="fb84chip" id="fb84clkBtn" title="2-player pass-and-play clock">⏱ Clock</button>
   </div>
   <div class="fb84lay"><div>
    <div class="fb84dbar" id="fb84dbar" hidden>
     <span>Draw:</span>
     ${DCOLS.map(([c,n],i)=>`<button type="button" class="fb84dot${i===0?" on":""}" data-dc="${c}" style="background:${c}" aria-label="${n}" title="${n}"></button>`).join("")}
     <span class="mute" style="flex:1;font-size:12px">Tap square to highlight · drag for arrow</span>
     <button type="button" class="fb84chip" id="fb84dclr">🗑 Clear</button>
    </div>
    <div class="fb84eng" id="fb84eng" hidden>
     <div style="display:flex;justify-content:space-between;align-items:center;gap:8px"><b id="fb84ev">Eval: …</b><span class="mute" id="fb84epv" style="font-size:12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap"></span></div>
     <div class="fb84eb"><i id="fb84ebf" style="width:50%"></i></div>
    </div>
    <div class="fb84clkrow" id="fb84ctop" hidden><span id="fb84ctlbl">Black</span><span id="fb84ctval">5:00</span></div>
    <div class="fb84msg" id="fb84msg" aria-live="polite"></div><div class="fb84note" id="fb84note"></div>
    <div class="bd" id="fb84bd"></div>
    <div class="fb84clkrow" id="fb84cbot" hidden><span id="fb84cblbl">White</span><span id="fb84cbval">5:00</span></div>
    <div class="fb84pr" id="fb84pr" hidden></div>
    <div class="fb84ctl" id="fb84ctl"><button type="button" id="fb84undo" aria-label="Undo"><span>${(window.CRIcon&&CRIcon.undo)||"↶"}</span>Undo</button><button type="button" id="fb84redo" aria-label="Redo"><span>${(window.CRIcon&&CRIcon.redo)||"↷"}</span>Redo</button><button type="button" id="fb84flip" aria-label="Flip board"><span>${(window.CRIcon&&CRIcon.flip)||"⇅"}</span>Flip</button><button type="button" id="fb84reset" aria-label="Reset"><span>${(window.CRIcon&&CRIcon.reset)||"⟲"}</span>Reset</button></div>
    <div class="fb84set" id="fb84set" hidden></div>
   </div><div class="fb84side" id="fb84side">
    <div class="fb84stabs" id="fb84stabs" role="tablist">
     <button type="button" data-st="moves" class="on">📜 Moves</button>
     <button type="button" data-st="saved">💾 Saved</button>
     <button type="button" data-st="pgn">📄 PGN/FEN</button>
     <button type="button" data-st="clock">⏱ Clock</button>
    </div>
    <div data-sp="moves">
     <div class="card"><b>Moves & branches</b><div class="fb84ml" id="fb84ml"></div><div class="fb84vars" id="fb84vars"></div></div>
     <div class="card" id="fb84nbox"><b>Note on current move</b>
      <div class="fb84syms" id="fb84syms">${SYMS.map(s=>`<button type="button" data-sy="${s}">${s}</button>`).join("")}</div>
      <input type="text" id="fb84nin" placeholder="Add a short note for this move…" aria-label="Move note">
     </div>
     <div class="card"><b>Send this board to…</b>
      <div class="fb84bridge" style="margin-top:6px">
       <button type="button" class="bt go" id="fb84bot">⚔ Play vs Bot</button>
       <button type="button" class="bt" id="fb84rev">📋 Review line</button>
       <button type="button" class="bt" id="fb84setup">✏️ Set up position</button>
       <button type="button" class="bt" id="fb84qsave">💾 Quick save</button>
      </div>
     </div>
    </div>
    <div data-sp="saved" hidden>
     <div class="card"><b>Save this board</b><p class="mute">Save your setup, moves, branches & notes to reload anytime.</p>
      <input type="text" id="fb84sname" placeholder="Name, e.g. King's Gambit trap" aria-label="Board name">
      <div class="row" style="margin-top:6px"><button type="button" class="bt go" id="fb84sgo" style="width:100%">💾 Save current board</button></div>
     </div>
     <div class="card"><b>My saved boards (<span id="fb84scnt">0</span>)</b><div class="fb84slist" id="fb84slist"></div></div>
    </div>
    <div data-sp="pgn" hidden>
     <div class="card"><b>PGN (moves + notes)</b>
      <textarea class="fb84fen" id="fb84pgn" placeholder="Paste a PGN here, or copy your line" aria-label="PGN"></textarea>
      <div class="fb84err" id="fb84perr"></div>
      <div class="row"><button type="button" class="bt" id="fb84cpPgn">📋 Copy PGN</button><button type="button" class="bt go" id="fb84ldPgn">Load PGN</button></div>
     </div>
     <div class="card"><b>FEN (position only)</b>
      <input type="text" class="fb84fen" id="fb84fen" readonly aria-label="Current FEN">
      <div class="row"><button type="button" class="bt" id="fb84copy">📋 Copy FEN</button></div>
      <textarea class="fb84fen" id="fb84paste" placeholder="Paste a FEN here" aria-label="Paste a FEN" autocapitalize="off" autocomplete="off" spellcheck="false"></textarea>
      <div class="fb84err" id="fb84ferr"></div>
      <div class="row"><button type="button" class="bt" id="fb84pbtn">📥 Paste</button><button type="button" class="bt go" id="fb84load">Load FEN</button></div>
     </div>
    </div>
    <div data-sp="clock" hidden>
     <div class="card"><b>2-Player Pass-and-Play Clock</b><p class="mute">Play a friend offline on one device.</p>
      <div class="row"><button type="button" class="bt" data-tc="180,2">3 + 2</button><button type="button" class="bt" data-tc="300,0">5 + 0</button><button type="button" class="bt" data-tc="600,0">10 + 0</button></div>
      <div class="row"><button type="button" class="bt go" id="fb84cstart">▶ Start clock</button><button type="button" class="bt" id="fb84creset">⟲ Reset</button></div>
      <div class="row"><button type="button" class="bt" id="fb84aflip">🔄 Auto-flip after move: Off</button></div>
     </div>
    </div>
   </div></div>`;

  G={
    st:load(), sel:null, promo:null, setup:null, prev:null, note:"",
    tab:"moves",
    drawOn:false, drawCol:DCOLS[0][0], drawStart:null, drawings:{arrows:[],sqs:[]},
    engOn:false, engBest:null, engScore:"", engPct:50, engPv:"",
    clkOn:false, clkRun:false, clkAutoFlip:false, clkBase:300, clkInc:0, clkW:300000, clkB:300000, clkLast:0, clkFlag:null
  };
  rebuild();
  G.B=U().board($("fb84bd"),tap); G.B.orient=G.st.orient;
  wireDrawing();

  /* turn mode toggle */
  $("fb84mode").querySelectorAll("[data-m]").forEach(b=>b.onclick=()=>{
    const want=b.dataset.m==="free";
    if(!!G.st.free===want) return;
    if(!want){
      const hasRepeat=G.line.some((m,i)=>i>0&&m.color===G.line[i-1].color);
      if(hasRepeat){
        G.st={v:1,start:G.g.fen(),moves:[],idx:0,orient:G.st.orient,free:false};
        G.note="Switched to normal alternating turns from this position.";
      } else { G.st.free=false; G.note=""; }
    } else { G.st.free=true; G.note=""; }
    G.sel=null; G.promo=null; rebuild(); save(); draw();
  });

  /* top tool chips */
  $("fb84drawBtn").onclick=()=>{ G.drawOn=!G.drawOn; G.sel=null; G.drawStart=null; draw(); };
  $("fb84dbar").querySelectorAll("[data-dc]").forEach(b=>b.onclick=()=>{
    G.drawCol=b.dataset.dc;
    $("fb84dbar").querySelectorAll("[data-dc]").forEach(x=>x.classList.toggle("on",x===b));
  });
  $("fb84dclr").onclick=()=>{ G.drawings={arrows:[],sqs:[]}; G.drawStart=null; draw(); };
  $("fb84engBtn").onclick=()=>{ G.engOn=!G.engOn; G.engBest=null; draw(); if(G.engOn) runEngine(); };
  $("fb84clkBtn").onclick=()=>{ G.clkOn=!G.clkOn; if(!G.clkOn){ stopClock(); G.clkRun=false; } else setSideTab("clock"); draw(); };

  /* right side tabs */
  $("fb84stabs").querySelectorAll("[data-st]").forEach(b=>b.onclick=()=>setSideTab(b.dataset.st));

  /* move notes & symbols */
  $("fb84syms").querySelectorAll("[data-sy]").forEach(b=>b.onclick=()=>{
    if(!G.st.idx) return;
    const k=String(G.st.idx); G.st.syms=G.st.syms||{};
    if(G.st.syms[k]===b.dataset.sy) delete G.st.syms[k]; else G.st.syms[k]=b.dataset.sy;
    save(); draw();
  });
  $("fb84nin").oninput=e=>{
    if(!G.st.idx) return;
    const k=String(G.st.idx), v=e.target.value.trim(); G.st.notes=G.st.notes||{};
    if(v) G.st.notes[k]=v; else delete G.st.notes[k];
    save(); paintMoves();
  };

  /* bridges to existing app tools */
  $("fb84bot").onclick=()=>{
    const fen=G.g.fen();
    if(W.Trainer&&Trainer.open) Trainer.open("play",{fen,me:G.st.orient,from:"Playing from your Practice board.",back:true});
    else if(W.CRBots&&CRBots.open) CRBots.open();
  };
  $("fb84rev").onclick=()=>{
    const hasRepeat=G.line.some((m,i)=>i>0&&m.color===G.line[i-1].color);
    if(!G.st.moves.length){ G.note="Play at least one move before sending to Review."; draw(); return; }
    if(hasRepeat){ G.note="Game Review needs alternating White/Black moves. Switch to Normal turns to review a line."; draw(); return; }
    const pgn=toPgn(G.st);
    try{ U().closeAll(); }catch(e){}
    if(W.CRHome) CRHome.setMode("review",true);
    const pi=$("pgnIn"); if(pi) pi.value=pgn;
    if(W.ReviewApp&&ReviewApp.analyze) ReviewApp.analyze(pgn);
  };
  $("fb84qsave").onclick=()=>{ setSideTab("saved"); const inp=$("fb84sname"); if(inp) inp.focus(); };

  /* saved boards */
  $("fb84sgo").onclick=()=>{
    const inp=$("fb84sname"), nm=(inp.value||"").trim()||`Board (${G.st.moves.length} moves)`;
    const list=loadSaved();
    list.unshift({id:"sb"+Date.now(),name:nm,at:Date.now(),st:JSON.parse(JSON.stringify(G.st))});
    putSaved(list); inp.value=""; G.note=`Saved "${nm}".`; paintSaved(); draw();
  };

  /* PGN copy & load */
  $("fb84cpPgn").onclick=()=>{
    const pgn=toPgn(G.st), b=$("fb84cpPgn");
    const done=ok=>{ b.textContent=ok?"✅ Copied PGN":"Select text above"; setTimeout(()=>{ if(b.isConnected) b.textContent="📋 Copy PGN"; },1800); };
    try{ navigator.clipboard.writeText(pgn).then(()=>done(true),()=>done(false)); }catch(e){ done(false); }
  };
  $("fb84ldPgn").onclick=()=>{
    const t=$("fb84pgn"), er=$("fb84perr"), r=parsePgnText(t.value);
    if(!r.ok){ er.textContent=r.error; return; }
    er.textContent="";
    replace({v:1,start:r.start,moves:r.moves,idx:r.moves.length,orient:G.st.orient,free:!!G.st.free},`Loaded ${r.moves.length} moves from PGN. Tap any move to branch.`);
    setSideTab("moves");
  };

  /* 2-player clock controls */
  p.querySelectorAll("[data-tc]").forEach(b=>b.onclick=()=>{
    const [sec,inc]=b.dataset.tc.split(",").map(Number);
    G.clkOn=true; G.clkBase=sec; G.clkInc=inc; G.clkW=sec*1000; G.clkB=sec*1000; G.clkRun=false; G.clkFlag=null; stopClock();
    G.st.free=false; /* pass-and-play uses alternating turns */
    G.note=`Clock set to ${sec/60}+${inc} (Normal turns). Tap Start clock.`;
    save(); draw();
  });
  $("fb84cstart").onclick=()=>{
    G.clkOn=true;
    if(G.clkRun){ G.clkRun=false; stopClock(); }
    else {
      if(G.clkFlag){ G.clkW=G.clkBase*1000; G.clkB=G.clkBase*1000; G.clkFlag=null; }
      G.st.free=false; G.clkRun=true; G.clkLast=Date.now();
      clkTimer=setInterval(tickClock,200);
    }
    draw();
  };
  $("fb84creset").onclick=()=>{ stopClock(); G.clkRun=false; G.clkFlag=null; G.clkW=G.clkBase*1000; G.clkB=G.clkBase*1000; draw(); };
  $("fb84aflip").onclick=()=>{ G.clkAutoFlip=!G.clkAutoFlip; draw(); };

  $("fb84undo").onclick=undo; $("fb84redo").onclick=redo; $("fb84flip").onclick=flip; $("fb84reset").onclick=reset;
  $("fb84setup").onclick=startSetup; $("fb84copy").onclick=copyFen; $("fb84load").onclick=loadFen; $("fb84pbtn").onclick=pasteFen;
  $("fb84ml").onclick=e=>{ const b=e.target.closest("[data-i]"); if(b) jump(+b.dataset.i); };
  U().onClose(()=>{ stopClock(); });
  paintSaved();
  draw();
}

function setSideTab(t){
  if(!G) return;
  G.tab=t;
  $("fb84stabs").querySelectorAll("[data-st]").forEach(b=>b.classList.toggle("on",b.dataset.st===t));
  $("fb84side").querySelectorAll("[data-sp]").forEach(p=>{ p.hidden=p.dataset.sp!==t; });
  if(t==="saved") paintSaved();
  if(t==="pgn"){ const pg=$("fb84pgn"); if(pg&&document.activeElement!==pg) pg.value=toPgn(G.st); }
}

/* ---------- right-click drag & draw-mode arrows/highlights ---------- */
function sqFromEv(svg,ev){
  const r=svg.getBoundingClientRect(); if(!r.width) return null;
  const x=Math.floor(8*(ev.clientX-r.left)/r.width), y=Math.floor(8*(ev.clientY-r.top)/r.height);
  if(x<0||x>7||y<0||y>7) return null;
  return G.st.orient==="w"?"abcdefgh"[x]+(8-y):"abcdefgh"[7-x]+(y+1);
}
function toggleDrawing(from,to,color){
  if(from===to){
    const idx=G.drawings.sqs.findIndex(s=>s.sq===from&&s.color===color);
    if(idx>=0) G.drawings.sqs.splice(idx,1);
    else G.drawings.sqs.push({sq:from,color});
  } else {
    const idx=G.drawings.arrows.findIndex(a=>a.from===from&&a.to===to&&a.color===color);
    if(idx>=0) G.drawings.arrows.splice(idx,1);
    else G.drawings.arrows.push({from,to,color});
  }
  draw();
}
function wireDrawing(){
  const svg=G.B&&G.B.svg; if(!svg) return;
  let rDown=null;
  svg.addEventListener("contextmenu",e=>e.preventDefault());
  svg.addEventListener("pointerdown",e=>{
    if(!live()||G.setup) return;
    if(e.button===2){
      rDown=sqFromEv(svg,e);
      e.preventDefault();
    } else if(G.drawOn&&e.button===0){
      G.drawStart=sqFromEv(svg,e);
      e.stopImmediatePropagation();
    }
  },true);
  svg.addEventListener("pointerup",e=>{
    if(!live()||G.setup) return;
    if(e.button===2&&rDown){
      const to=sqFromEv(svg,e);
      if(to) toggleDrawing(rDown,to,G.drawCol);
      rDown=null;
    } else if(G.drawOn&&G.drawStart&&e.button===0){
      const to=sqFromEv(svg,e);
      if(to) toggleDrawing(G.drawStart,to,G.drawCol);
      G.drawStart=null;
      e.stopImmediatePropagation();
    }
  },true);
}
function paintDrawOverlay(){
  const svg=G.B&&G.B.svg; if(!svg) return;
  svg.querySelectorAll(".fb84ov").forEach(n=>n.remove());
  const XY=sq=>{ const f="abcdefgh".indexOf(sq[0]), r=+sq[1]-1; return G.st.orient==="w"?[f*45,(7-r)*45]:[(7-f)*45,r*45]; };
  let out="";
  G.drawings.sqs.forEach(s=>{
    const [x,y]=XY(s.sq);
    out+=`<rect class="fb84ov" x="${x}" y="${y}" width="45" height="45" fill="${s.color}" opacity=".42" pointer-events="none"/>`;
  });
  const drawArrow=(from,to,col,dash)=>{
    const [x1,y1]=XY(from).map(v=>v+22.5), [x2,y2]=XY(to).map(v=>v+22.5);
    const dx=x2-x1, dy=y2-y1, L=Math.hypot(dx,dy)||1, ux=dx/L, uy=dy/L, ex=x2-ux*13, ey=y2-uy*13;
    return `<g class="fb84ov" pointer-events="none"><line x1="${x1+ux*8}" y1="${y1+uy*8}" x2="${ex}" y2="${ey}" stroke="${col}" stroke-width="${dash?5.5:7.5}" stroke-linecap="round" ${dash?'stroke-dasharray="8 6"':""} opacity=".85"/><polygon points="${x2},${y2} ${ex-uy*10},${ey+ux*10} ${ex+uy*10},${ey-ux*10}" fill="${col}" opacity=".92"/></g>`;
  };
  if(G.engOn&&G.engBest&&G.engBest.length>=4) out+=drawArrow(G.engBest.slice(0,2),G.engBest.slice(2,4),"#3b82f6",true);
  G.drawings.arrows.forEach(a=>{ out+=drawArrow(a.from,a.to,a.color,false); });
  if(out){
    svg.insertAdjacentHTML("beforeend",out);
    svg.querySelectorAll("text.crd").forEach(t=>svg.appendChild(t));
  }
}

/* ---------- Live Stockfish quick check ---------- */
async function runEngine(){
  if(!live()||!G.engOn||G.setup) return;
  const tok=++engTok, fen=G.g.fen();
  const evEl=$("fb84ev"), pvEl=$("fb84epv");
  if(evEl) evEl.textContent="Stockfish thinking…";
  if(pvEl) pvEl.textContent="";
  if(G.g.isGameOver()){ if(evEl) evEl.textContent="Game over"; G.engBest=null; paintDrawOverlay(); return; }
  try{
    let eng=null;
    if(W.ReviewApp&&ReviewApp.getEngine&&!ReviewApp.isRunning()) eng=await ReviewApp.getEngine();
    else if(W.Analyzer&&Analyzer.Engine){ eng=new Analyzer.Engine(()=>new Worker("stockfish.js")); await eng.init(); }
    if(!eng||tok!==engTok||!G||!G.engOn) return;
    const info=await eng.analyse(fen,13,900,1);
    if(tok!==engTok||!G||!G.engOn) return;
    const turn=fen.split(" ")[1], sc=info.score||{cp:0};
    let wCp=sc.mate!=null?(sc.mate>0?10000:-10000):(sc.cp||0);
    if(turn==="b") wCp=-wCp;
    const pct=sc.mate!=null?(wCp>0?100:0):50+50*(2/(1+Math.exp(-0.00368208*Math.max(-1000,Math.min(1000,wCp))))-1);
    const scoreTxt=sc.mate!=null?((wCp>0?"+":"-")+"M"+Math.abs(sc.mate)):((wCp>=0?"+":"")+(wCp/100).toFixed(1));
    const pv=info.pv||[];
    const cc=new (CH())(fen), sans=[];
    for(const u of pv.slice(0,5)){ try{ const m=cc.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]||"q"}); if(!m) break; sans.push(m.san); }catch(e){ break; } }
    G.engBest=pv[0]||null; G.engScore=scoreTxt; G.engPct=pct; G.engPv=sans.join(" ");
    if($("fb84ev")) $("fb84ev").textContent=`Eval: ${scoreTxt}`;
    if($("fb84epv")) $("fb84epv").textContent=G.engPv?`Best: ${G.engPv}`:"";
    if($("fb84ebf")) $("fb84ebf").style.width=pct+"%";
    paintDrawOverlay();
  }catch(e){
    if(tok===engTok&&$("fb84ev")) $("fb84ev").textContent="Engine busy — tap Eval to retry";
  }
}

/* ---------- 2-player clock ---------- */
function tickClock(){
  if(!live()||!G.clkRun||G.clkFlag){ stopClock(); return; }
  const now=Date.now(), dt=now-G.clkLast; G.clkLast=now;
  const t=G.g.turn();
  if(t==="w"){ G.clkW=Math.max(0,G.clkW-dt); if(G.clkW===0){ G.clkFlag="w"; G.clkRun=false; stopClock(); G.note="White ran out of time! Black wins on time."; } }
  else { G.clkB=Math.max(0,G.clkB-dt); if(G.clkB===0){ G.clkFlag="b"; G.clkRun=false; stopClock(); G.note="Black ran out of time! White wins on time."; } }
  paintClocks();
}
function paintClocks(){
  const ct=$("fb84ctop"), cb=$("fb84cbot"); if(!ct||!cb) return;
  ct.hidden=cb.hidden=!G.clkOn||!!G.setup;
  if(!G.clkOn||G.setup) return;
  const topCol=G.st.orient==="w"?"b":"w", botCol=G.st.orient;
  const turn=G.g.turn();
  $("fb84ctlbl").textContent=SIDE(topCol); $("fb84ctval").textContent=fmtClk(topCol==="w"?G.clkW:G.clkB);
  $("fb84cblbl").textContent=SIDE(botCol); $("fb84cbval").textContent=fmtClk(botCol==="w"?G.clkW:G.clkB);
  ct.className="fb84clkrow"+(G.clkRun&&turn===topCol?" run":"")+((topCol==="w"?G.clkW:G.clkB)<20000?" low":"");
  cb.className="fb84clkrow"+(G.clkRun&&turn===botCol?" run":"")+((botCol==="w"?G.clkW:G.clkB)<20000?" low":"");
  if($("fb84cstart")) $("fb84cstart").textContent=G.clkRun?"⏸ Pause clock":"▶ Start clock";
  if($("fb84aflip")) $("fb84aflip").textContent=`🔄 Auto-flip after move: ${G.clkAutoFlip?"On":"Off"}`;
}

function live(){ return G&&$("fb84")&&$("fb84").classList.contains("on")&&$("fb84bd"); }
function draw(anim){
  if(!live()) return; const g=G.g, hl=[];
  if(G.setup){ $("fb84mode").parentNode.hidden=true; $("fb84dbar").hidden=true; $("fb84eng").hidden=true; paintClocks(); G.B.orient=G.st.orient; G.B.draw(setupFen(G.setup.map,G.setup.turn),{hl:[]}); paintSetup(); return; }
  $("fb84mode").parentNode.hidden=false;
  $("fb84mode").querySelectorAll("[data-m]").forEach(b=>{ const on=(b.dataset.m==="free")===!!G.st.free; b.classList.toggle("on",on); b.setAttribute("aria-pressed",String(on)); });
  $("fb84drawBtn").classList.toggle("on",G.drawOn);
  $("fb84engBtn").classList.toggle("on",G.engOn);
  $("fb84clkBtn").classList.toggle("on",G.clkOn);
  $("fb84dbar").hidden=!(G.drawOn||G.drawings.arrows.length||G.drawings.sqs.length);
  $("fb84eng").hidden=!G.engOn;
  paintClocks();

  const last=G.st.idx?G.line[G.st.idx-1]:null;
  if(last) hl.push({sq:last.from,c:"#f6f669",o:.55},{sq:last.to,c:"#f6f669",o:.7});
  if(G.promo) hl.push({sq:G.promo.from,c:"#3b6fb6",o:.5},{sq:G.promo.to,c:"#3b6fb6",o:.5});
  if(G.sel) hl.push({sq:G.sel,c:"#3b6fb6",o:.5});
  if(g.inCheck()) g.board().forEach(r=>r.forEach(x=>{ if(x&&x.type==="k"&&x.color===g.turn()) hl.push({sq:x.square,c:"#d23c3c",o:.6}); }));
  const dots=G.sel?[...new Set(legalFrom(g,G.sel,!!G.st.free).map(m=>m.to))]:[];
  G.B.orient=G.st.orient; G.B.draw(g.fen(),{hl,dots,anim:anim?{from:anim.from,to:anim.to,cap:!!anim.captured}:null});
  paintDrawOverlay();

  const s=status(g,!!G.st.free), m=$("fb84msg"); m.textContent=s.t; m.className="fb84msg"+(s.end?" end":s.check?" chk":"");
  $("fb84note").textContent=G.note||"";
  const pr=$("fb84pr"); if(G.promo){ const c=G.promo.color||g.turn(); pr.hidden=false; pr.innerHTML=`<span>Promote to:</span>${["Q","R","B","N"].map(t=>`<button type="button" class="fb84pc" data-t="${t.toLowerCase()}" aria-label="${PNAME[t]}">${pcSvg(c+t)}</button>`).join("")}<button type="button" class="bt" data-t="">Cancel</button>`;
    pr.querySelectorAll("[data-t]").forEach(b=>b.onclick=()=>{ const t=b.dataset.t, P=G.promo; G.promo=null; if(t&&P) move(P.from+P.to+t); else draw(); }); }
  else { pr.hidden=true; pr.innerHTML=""; }
  $("fb84ctl").hidden=false; $("fb84set").hidden=true; $("fb84side").hidden=false;
  $("fb84undo").disabled=!(G.st.idx>0||G.prev); $("fb84redo").disabled=G.st.idx>=G.st.moves.length;
  $("fb84reset").disabled=G.st.start===START&&!G.st.moves.length;
  $("fb84fen").value=g.fen();
  if(G.tab==="pgn"){ const pg=$("fb84pgn"); if(pg&&document.activeElement!==pg) pg.value=toPgn(G.st); }
  paintMoves();
  paintNoteBox();
}

function paintMoves(){
  const ml=$("fb84ml"); if(!ml) return;
  const {no}=numbering(G.st.start), i0=G.st.idx, syms=G.st.syms||{}, notes=G.st.notes||{};
  let s=`<button type="button" data-i="0" class="${i0===0?"now":""}">Start</button>`;
  let n=no, prevColor=null;
  G.line.forEach((m,i)=>{
    const k=String(i+1);
    if(m.color==="w"){ if(prevColor==="w"||prevColor==="b") n++; s+=`<span class="n">${n}.</span>`; }
    else { if(i===0) s+=`<span class="n">${n}…</span>`; else if(prevColor==="b"){ n++; s+=`<span class="n">${n}…</span>`; } }
    prevColor=m.color;
    s+=`<button type="button" data-i="${i+1}" class="${i0===i+1?"now":""}">${E_(m.san)}${syms[k]?`<span class="sym">${E_(syms[k])}</span>`:""}${notes[k]?`<i class="hasn" title="${E_(notes[k])}"></i>`:""}</button>`;
  });
  ml.innerHTML=s;
  const cur=ml.querySelector(".now");
  if(cur){ const top=cur.offsetTop-ml.offsetTop; if(top<ml.scrollTop||top>ml.scrollTop+ml.clientHeight-30) ml.scrollTop=Math.max(0,top-ml.clientHeight/2); }
  /* variation branches */
  const vb=$("fb84vars"); if(!vb) return;
  const vs=G.st.vars||[];
  vb.innerHTML=vs.length?`<span class="mute" style="width:100%;font-size:11.5px">Branches (click to switch):</span>`+vs.map((v,i)=>`<span class="fb84vbtn"><button type="button" data-vb="${i}" style="border:0;background:none;color:inherit;font:inherit;cursor:pointer;padding:0">🌿 ${E_(v.label||("Branch "+(i+1)))}</button><button type="button" class="fb84vx" data-vx="${i}" aria-label="Remove branch">✕</button></span>`).join(""):"";
  vb.querySelectorAll("[data-vb]").forEach(b=>b.onclick=()=>{ G.st=switchBranch(G.st,+b.dataset.vb); G.sel=null; G.drawings={arrows:[],sqs:[]}; rebuild(); save(); draw(); if(G.engOn) runEngine(); });
  vb.querySelectorAll("[data-vx]").forEach(b=>b.onclick=()=>{ G.st.vars.splice(+b.dataset.vx,1); save(); paintMoves(); });
}

function paintNoteBox(){
  const box=$("fb84nbox"), inp=$("fb84nin"); if(!box||!inp) return;
  const k=String(G.st.idx), hasMove=G.st.idx>0;
  box.hidden=!hasMove;
  if(!hasMove) return;
  const sy=(G.st.syms||{})[k]||"";
  $("fb84syms").querySelectorAll("[data-sy]").forEach(b=>b.classList.toggle("on",b.dataset.sy===sy));
  const nv=(G.st.notes||{})[k]||"";
  if(document.activeElement!==inp&&inp.value!==nv) inp.value=nv;
}

function paintSaved(){
  const list=loadSaved(), el=$("fb84slist"), cnt=$("fb84scnt");
  if(cnt) cnt.textContent=String(list.length);
  if(!el) return;
  if(!list.length){ el.innerHTML=`<p class="mute" style="margin:4px 0">No saved boards yet. Give your current board a name above and tap Save.</p>`; return; }
  el.innerHTML=list.map((x,i)=>`<div class="fb84srow"><div class="t" data-so="${i}"><b>${E_(x.name)}</b><small>${(x.st&&x.st.moves?x.st.moves.length:0)} moves · ${new Date(x.at||0).toLocaleDateString()}</small></div><button type="button" class="bt" data-so="${i}" style="min-height:34px;padding:0 10px">Open</button><button type="button" class="bt" data-sd="${i}" aria-label="Delete" style="min-height:34px;padding:0 9px">🗑</button></div>`).join("");
  el.querySelectorAll("[data-so]").forEach(b=>b.onclick=()=>{
    const x=list[+b.dataset.so]; if(!x||!x.st) return;
    replace(clean(x.st),`Opened "${x.name}".`); setSideTab("moves");
  });
  el.querySelectorAll("[data-sd]").forEach(b=>b.onclick=()=>{
    list.splice(+b.dataset.sd,1); putSaved(list); paintSaved();
  });
}

function tap(sq){ if(!live()) return; if(G.setup){ setupTap(sq); return; } if(G.promo||G.drawOn) return;
  const g=G.g, pc=g.get(sq);
  if(G.sel){ const c=legalFrom(g,G.sel,!!G.st.free).filter(m=>m.to===sq);
    if(c.length){ G.sel=null; if(c[0].promotion){ G.promo={from:c[0].from,to:c[0].to,color:c[0].color}; draw(); return; } move(c[0].from+c[0].to); return; } }
  if(pc&&(G.st.free||pc.color===g.turn())){ G.sel=sq; draw(); return; }
  if(G.sel){ G.sel=null; draw(); } }

function move(u){
  const mover=G.g.turn();
  const st=play(G.st,u); if(!st){ draw(); return; }
  const r=st.last; delete st.last;
  G.st=st; G.sel=null; G.promo=null; G.prev=null; G.note=""; G.drawings={arrows:[],sqs:[]}; G.engBest=null;
  if(G.clkRun&&!G.clkFlag){
    if(mover==="w") G.clkW+=G.clkInc*1000; else G.clkB+=G.clkInc*1000;
    G.clkLast=Date.now();
  }
  rebuild();
  if(G.clkOn&&G.clkAutoFlip) G.st.orient=G.g.turn();
  save(); draw(r);
  if(G.engOn) runEngine();
}
function undo(){ if(G.promo){ G.promo=null; } G.sel=null; G.drawings={arrows:[],sqs:[]}; G.engBest=null;
  if(G.st.idx>0){ G.st.idx--; G.note=""; rebuild(); save(); draw(); if(G.engOn) runEngine(); return; }
  if(G.prev){ G.st=G.prev; G.prev=null; G.note="Brought the board back."; rebuild(); save(); draw(); if(G.engOn) runEngine(); } }
function redo(){ if(G.st.idx>=G.st.moves.length) return; G.promo=null; G.sel=null; G.note=""; G.drawings={arrows:[],sqs:[]}; G.engBest=null; const m=G.line[G.st.idx]; G.st.idx++; rebuild(); save(); draw(m); if(G.engOn) runEngine(); }
function jump(i){ if(G.setup) return; i=Math.max(0,Math.min(G.st.moves.length,i)); G.promo=null; G.sel=null; G.note=""; G.drawings={arrows:[],sqs:[]}; G.engBest=null; G.st.idx=i; rebuild(); save(); draw(); if(G.engOn) runEngine(); }
function flip(){ G.st.orient=G.st.orient==="w"?"b":"w"; save(); draw(); }
function replace(st,note){ G.prev=JSON.parse(JSON.stringify(G.st)); G.st=st; G.sel=null; G.promo=null; G.note=note; G.drawings={arrows:[],sqs:[]}; G.engBest=null; rebuild(); save(); draw(); if(G.engOn) runEngine(); }
function reset(){ if(G.st.start===START&&!G.st.moves.length) return; replace(blank(G.st.orient,!!G.st.free),"Board reset. Tap Undo to bring the old one back."); }

/* ---------- FEN ---------- */
function copyFen(){ const f=G.g.fen(), b=$("fb84copy"); const done=ok=>{ if(!b) return; b.textContent=ok?"✅ Copied":"Select the text above and copy it"; setTimeout(()=>{ if(b.isConnected) b.textContent="📋 Copy FEN"; },1800); };
  const fallback=()=>{ const i=$("fb84fen"); try{ i.focus(); i.select(); i.setSelectionRange(0,f.length); done(document.execCommand("copy")); }catch(e){ done(false); } };
  try{ if(navigator.clipboard&&navigator.clipboard.writeText) navigator.clipboard.writeText(f).then(()=>done(true),fallback); else fallback(); }catch(e){ fallback(); } }
function pasteFen(){ const t=$("fb84paste"); try{ if(navigator.clipboard&&navigator.clipboard.readText){ navigator.clipboard.readText().then(x=>{ t.value=String(x||"").trim(); if(t.value) loadFen(); else t.focus(); },()=>t.focus()); return; } }catch(e){} t.focus(); }
function loadFen(){ const t=$("fb84paste"), er=$("fb84ferr"), r=parseFen(t.value); if(!r.ok){ er.textContent=r.error; return; } er.textContent=""; t.value="";
  replace({v:1,start:r.fen,moves:[],idx:0,orient:G.st.orient,free:!!G.st.free},"Position loaded. Tap Undo to go back to the old board."); showBoard(); }
function showBoard(){ try{ const m=$("fb84msg"); m&&m.scrollIntoView({block:"start",behavior:"smooth"}); }catch(e){} }

/* ---------- set up position ---------- */
function startSetup(){ G.sel=null; G.promo=null; G.note=""; G.drawOn=false; const f=G.g.fen(); G.setup={map:mapOf(f),turn:G.g.turn(),tool:"wP",err:""}; draw(); showBoard(); }
function setupTap(sq){ if(G.B.dragged) return; const S=G.setup; S.err="";
  if(S.tool==="x"||S.map[sq]===S.tool) delete S.map[sq];
  else { if(S.tool[1]==="K") Object.keys(S.map).forEach(k=>{ if(S.map[k]===S.tool) delete S.map[k]; }); S.map[sq]=S.tool; }
  draw(); }
function paintSetup(){ const S=G.setup, box=$("fb84set");
  $("fb84ctl").hidden=true; $("fb84pr").hidden=true; $("fb84side").hidden=true; box.hidden=false;
  $("fb84msg").className="fb84msg"; $("fb84msg").textContent="Set up position"; $("fb84note").textContent="Pick a piece, then tap squares. Tap the same piece again to remove it.";
  const pc=p=>`<button type="button" class="fb84pc${S.tool===p?" sel":""}" data-tool="${p}" aria-label="${p[0]==="w"?"White":"Black"} ${PNAME[p[1]]}">${pcSvg(p)}</button>`;
  box.innerHTML=`<div class="fb84pal">${["K","Q","R","B","N","P"].map(t=>pc("w"+t)).join("")}${["K","Q","R","B","N","P"].map(t=>pc("b"+t)).join("")}</div>
   <div class="row"><button type="button" class="bt${S.tool==="x"?" go":""}" data-tool="x">🧽 Remove pieces</button><button type="button" class="bt" id="fb84turn">${S.turn==="w"?"⚪ White moves next":"⚫ Black moves next"}</button></div>
   <div class="row"><button type="button" class="bt" id="fb84clr">Clear board</button><button type="button" class="bt" id="fb84kings">Kings only</button><button type="button" class="bt" id="fb84std">Start position</button></div>
   <div class="fb84err">${E_(S.err)}</div>
   <div class="row"><button type="button" class="bt" id="fb84cancel">Cancel</button><button type="button" class="bt go" id="fb84done">✅ Done</button></div>`;
  box.querySelectorAll("[data-tool]").forEach(b=>b.onclick=()=>{ S.tool=b.dataset.tool; S.err=""; draw(); });
  $("fb84turn").onclick=()=>{ S.turn=S.turn==="w"?"b":"w"; S.err=""; draw(); };
  $("fb84clr").onclick=()=>{ S.map={}; S.err=""; draw(); };
  $("fb84kings").onclick=()=>{ S.map={e1:"wK",e8:"bK"}; S.err=""; draw(); };
  $("fb84std").onclick=()=>{ S.map=mapOf(START); S.turn="w"; S.err=""; draw(); };
  $("fb84cancel").onclick=()=>{ G.setup=null; draw(); };
  $("fb84done").onclick=()=>{ const f=setupFen(S.map,S.turn), c=checkFen(f); if(!c.ok){ S.err=c.error; draw(); return; }
    G.setup=null; replace({v:1,start:f,moves:[],idx:0,orient:G.st.orient,free:!!G.st.free},"New position ready. Tap Undo to go back to the old board."); showBoard(); }; }

document.addEventListener("keydown",e=>{ if(!live()||G.setup||e.altKey||e.ctrlKey||e.metaKey) return; const t=e.target; if(t&&(t.tagName==="INPUT"||t.tagName==="TEXTAREA"||t.isContentEditable)) return;
  if(e.key==="ArrowLeft"){ e.preventDefault(); undo(); } else if(e.key==="ArrowRight"){ e.preventDefault(); redo(); } });
W.CRFree84=Object.assign(api,{open,_g:()=>G});
})(typeof window!=="undefined"?window:globalThis);
