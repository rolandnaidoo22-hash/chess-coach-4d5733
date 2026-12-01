/* v92: Unified Review Hub — cleaner layout keeping 100% of existing features, interactive upgrades
   (on-board move badges, scrubbable eval graph, positional chances, play-from-here, Ask AI Coach jump,
   smart Practise with hints & alt moves), and retention loops (1/3/7-day Mistake Rematch deck synced with
   Review 2, 3-game Habit Mission tracker, Weekly Review Goal, Opening Leak Alert, and Shareable Game Story PNG). */
(function(){
"use strict";
if(window.CRRev92) return;

const $=id=>document.getElementById(id);
const B=document.body;
const E_=s=>String(s==null?"":s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"})[c]);
const LG=(k,d)=>{ try{ const v=localStorage.getItem(k); return v==null?d:JSON.parse(v); }catch(e){ return d; } };
const LS=(k,v)=>{ try{ localStorage.setItem(k,JSON.stringify(v)); }catch(e){} };
const DAY=864e5, WEEK_GOAL=5;
const R2_KEY="r2_state_v1", K92="chessReview.v92.hub";

/* safe accessors for index.html top-level let bindings */
const getP=()=>{ try{ return typeof P!=="undefined"&&Array.isArray(P)?P:[]; }catch(e){ return []; } };
const getM=()=>{ try{ return typeof M!=="undefined"&&M?M:null; }catch(e){ return null; } };
const getS=()=>{ try{ return typeof S!=="undefined"&&S?S:null; }catch(e){ return null; } };
const getUC=()=>{ try{ return typeof UC!=="undefined"&&UC?UC:"w"; }catch(e){ return "w"; } };
const getCur=()=>{ try{ return typeof cur!=="undefined"?cur:0; }catch(e){ return 0; } };
const getData=()=>{ try{ return typeof DATA!=="undefined"&&DATA?DATA:null; }catch(e){ return null; } };
const getTryS=()=>{ try{ return typeof tryS!=="undefined"?tryS:null; }catch(e){ return null; } };
const Chess=()=>(window.ChessLib&&window.ChessLib.Chess)||window.Chess;

/* ================= move quality badges ================= */
const Q={
  brilliant:{n:"Brilliant",c:"#26c2a3",t:"!!"},
  great:{n:"Great",c:"#749bbf",t:"!"},
  best:{n:"Best",c:"#81b64c",p:'<path d="M10 3.6l1.9 3.9 4.3.6-3.1 3 .7 4.3L10 13.4l-3.8 2 .7-4.3-3.1-3 4.3-.6z" fill="#fff"/>'},
  excellent:{n:"Excellent",c:"#81b64c",p:'<path d="M5.5 10.5l3 3 6-6.5" stroke="#fff" stroke-width="2.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M5.5 6.5h2" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/>'},
  good:{n:"Good",c:"#95af8a",p:'<path d="M5.5 10.5l3 3 6-6.5" stroke="#fff" stroke-width="2.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>'},
  book:{n:"Book",c:"#a88865",p:'<path d="M4.5 6c2-.7 3.8-.6 5.5.6 1.7-1.2 3.5-1.3 5.5-.6v8.4c-2-.7-3.8-.6-5.5.6-1.7-1.2-3.5-1.3-5.5-.6z" fill="#fff"/><path d="M10 6.6V15" stroke="#a88865" stroke-width="1"/>'},
  inaccuracy:{n:"Inaccuracy",c:"#f0c13a",t:"?!"},
  mistake:{n:"Mistake",c:"#ff9a4d",t:"?"},
  miss:{n:"Miss",c:"#ff6b6b",p:'<path d="M6.5 6.5l7 7M13.5 6.5l-7 7" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/>'},
  blunder:{n:"Blunder",c:"#e8453c",t:"??"}
};
const BAD_CLS=new Set(["inaccuracy","mistake","miss","blunder"]);
const KEY_CLS=new Set(["brilliant","great","mistake","miss","blunder"]);
const GR_CURVE=[[0,100],[64,100],[72,920],[78,1350],[84,1800],[89,2200],[93,2550],[97,2900],[100,3100]];
function gameRating(a){
  if(a==null||isNaN(a)) return null;
  for(let k=1;k<GR_CURVE.length;k++){
    const [x0,y0]=GR_CURVE[k-1],[x1,y1]=GR_CURVE[k];
    if(a<=x1) return Math.round((y0+(y1-y0)*(a-x0)/(x1-x0))/50)*50||100;
  }
  return 3100;
}
function qBadgeSvg(k,cls){
  const q=Q[k]; if(!q) return "";
  return `<svg class="r92-qb ${cls||""}" viewBox="0 0 20 20" aria-label="${q.n}" role="img"><circle cx="10" cy="10" r="10" fill="${q.c}"/>${q.t?`<text x="10" y="14.3" text-anchor="middle" font-size="${q.t.length>1?10.5:12.5}" font-weight="900" font-family="Arial,Helvetica,sans-serif" fill="#fff">${q.t}</text>`:q.p}</svg>`;
}
function boardBadgeSvg(k,sq,orient){
  const q=Q[k]; if(!q||!sq||sq.length<2) return "";
  const f="abcdefgh".indexOf(sq[0]), r=+sq[1]-1; if(f<0||r<0||r>7) return "";
  const x=orient==="w"?f*45:(7-f)*45, y=orient==="w"?(7-r)*45:r*45;
  const cx=x+40, cy=y+5;
  return `<g class="r92-qov" transform="translate(${cx-9} ${cy-9}) scale(.9)" pointer-events="none"><circle cx="10" cy="10" r="10.8" fill="#000" opacity=".28"/><circle cx="10" cy="10" r="10" fill="${q.c}"/>${q.t?`<text x="10" y="14.3" text-anchor="middle" font-size="${q.t.length>1?10.5:12.5}" font-weight="900" font-family="Arial,Helvetica,sans-serif" fill="#fff">${q.t}</text>`:q.p}</g>`;
}

/* ================= pure board-fact positional detector (zero engine calls) ================= */
const FI="abcdefgh", VAL={p:1,n:3,b:3,r:5,q:9,k:0}, PNM={p:"pawn",n:"knight",b:"bishop",r:"rook",q:"queen",k:"king"};
function parseBd(fen){
  const b=new Array(64).fill(null);
  if(!fen) return b;
  fen.split(" ")[0].split("/").forEach((row,ri)=>{
    let f=0; const r=7-ri;
    for(const ch of row){
      if(/\d/.test(ch)) f+=+ch;
      else { b[f+8*r]={t:ch.toLowerCase(),c:ch===ch.toUpperCase()?"w":"b"}; f++; }
    }
  });
  return b;
}
const sqName=i=>FI[i%8]+(1+(i>>3));
const sqIdx=s=>FI.indexOf(s[0])+8*(+s[1]-1);
function attacks(b,i){
  const p=b[i]; if(!p) return [];
  const f=i%8, r=i>>3, o=[];
  const add=(a,c)=>{ const nf=f+a, nr=r+c; if(nf>=0&&nf<8&&nr>=0&&nr<8) o.push(nf+8*nr); };
  const sl=D=>D.forEach(([a,c])=>{ let nf=f+a, nr=r+c; while(nf>=0&&nf<8&&nr>=0&&nr<8){ const s=nf+8*nr; o.push(s); if(b[s]) break; nf+=a; nr+=c; } });
  if(p.t==="p"){ const d=p.c==="w"?1:-1; add(-1,d); add(1,d); }
  else if(p.t==="n") [[1,2],[2,1],[2,-1],[1,-2],[-1,-2],[-2,-1],[-2,1],[-1,2]].forEach(([a,c])=>add(a,c));
  else if(p.t==="k"){ for(let a=-1;a<=1;a++) for(let c=-1;c<=1;c++) if(a||c) add(a,c); }
  if(p.t==="b"||p.t==="q") sl([[1,1],[1,-1],[-1,1],[-1,-1]]);
  if(p.t==="r"||p.t==="q") sl([[1,0],[-1,0],[0,1],[0,-1]]);
  return o;
}
function attackersOf(b,c,s){
  const o=[]; for(let i=0;i<64;i++) if(b[i]&&b[i].c===c&&attacks(b,i).includes(s)) o.push(i); return o;
}
function detectPositional(plies,uc){
  /* Returns array of {ply, type:"free"|"file"|"outpost", icon, title, short, sq, best} */
  const out=[], seenTypes={free:0,file:0,outpost:0};
  if(!Array.isArray(plies)) return out;
  const opp=uc==="w"?"b":"w";
  for(let i=0;i<plies.length;i++){
    const p=plies[i]; if(!p||!p.user||!p.fen_before||!p.uci) continue;
    const ply=i+1, uci=p.uci;
    const b=parseBd(p.fen_before);
    const toSq=uci.slice(2,4), fromSq=uci.slice(0,2);
    /* 1. Missed free piece (opponent left an undefended minor/major piece you could take) */
    if(seenTypes.free<4&&BAD_CLS.has(p.cls)){
      let bestFree=null;
      for(let s=0;s<64;s++){
        const pc=b[s]; if(!pc||pc.c!==opp||pc.t==="p"||pc.t==="k") continue;
        const atk=attackersOf(b,uc,s); if(!atk.length) continue;
        const def=attackersOf(b,opp,s);
        const minAtk=Math.min(...atk.map(k=>VAL[b[k].t]));
        if(!def.length||minAtk<VAL[pc.t]){
          if(sqName(s)!==toSq&&(!bestFree||VAL[pc.t]>VAL[bestFree.t])){
            bestFree={s,t:pc.t,from:sqName(atk[0]),to:sqName(s)};
          }
        }
      }
      if(bestFree){
        seenTypes.free++;
        out.push({ply,type:"free",icon:"🎁",title:"Free piece missed",short:`Your opponent's ${PNM[bestFree.t]} on ${bestFree.to} could be won`,sq:bestFree.to,u:bestFree.from+bestFree.to});
        continue;
      }
    }
    /* 2. Unused open file for a rook (after move 8, on a suboptimal non-book move) */
    if(seenTypes.file<2&&ply>=16&&BAD_CLS.has(p.cls)&&p.cls!=="book"){
      let openFile=-1;
      for(let f=0;f<8;f++){
        let hasPawn=false;
        for(let r=1;r<7;r++) if(b[f+8*r]&&b[f+8*r].t==="p"){ hasPawn=true; break; }
        if(!hasPawn){
          let myRookOnFile=false;
          for(let r=0;r<8;r++) if(b[f+8*r]&&b[f+8*r].c===uc&&b[f+8*r].t==="r") myRookOnFile=true;
          if(!myRookOnFile){
            const homeRank=uc==="w"?0:7;
            const target=f+8*homeRank;
            if(!b[target]&&attackersOf(b,uc,target).some(k=>b[k].t==="r")){ openFile=f; break; }
          }
        }
      }
      if(openFile>=0&&FI[openFile]!==toSq[0]){
        seenTypes.file++;
        const fl=FI[openFile];
        out.push({ply,type:"file",icon:"📂",title:"Open file unused",short:`The ${fl}-file had no pawns — a rook to ${fl}${uc==="w"?1:8} takes control`,sq:fl+(uc==="w"?1:8)});
        continue;
      }
    }
    /* 3. Strong knight outpost available (rank 5/6 for White, 4/3 for Black, supported by own pawn, no enemy pawn can chase it) */
    if(seenTypes.outpost<2&&ply>=14&&ply<=50&&p.cls!=="book"){
      const ranks=uc==="w"?[4,5]:[3,2];
      let spot=null;
      for(const r of ranks){
        for(let f=2;f<=5;f++){
          const s=f+8*r; if(b[s]&&b[s].c===uc) continue;
          /* supported by my pawn */
          const pr=uc==="w"?r-1:r+1;
          const hasMyPawn=(f>0&&b[(f-1)+8*pr]&&b[(f-1)+8*pr].c===uc&&b[(f-1)+8*pr].t==="p")||(f<7&&b[(f+1)+8*pr]&&b[(f+1)+8*pr].c===uc&&b[(f+1)+8*pr].t==="p");
          if(!hasMyPawn) continue;
          /* no enemy pawn on adjacent files ahead */
          let canChase=false;
          for(const df of [-1,1]){
            const ef=f+df; if(ef<0||ef>7) continue;
            for(let er=uc==="w"?r+1:r-1; uc==="w"?er<7:er>0; er+=uc==="w"?1:-1){
              if(b[ef+8*er]&&b[ef+8*er].c===opp&&b[ef+8*er].t==="p"){ canChase=true; break; }
            }
          }
          if(canChase) continue;
          const kn=attackersOf(b,uc,s).find(k=>b[k].t==="n");
          if(kn!=null&&sqName(s)!==toSq&&!attackersOf(b,opp,s).some(k=>b[k].t==="p")){
            spot={sq:sqName(s),from:sqName(kn)}; break;
          }
        }
        if(spot) break;
      }
      if(spot){
        seenTypes.outpost++;
        out.push({ply,type:"outpost",icon:"🏰",title:"Strong outpost available",short:`Knight to ${spot.sq} is a permanent outpost no enemy pawn can chase`,sq:spot.sq,u:spot.from+spot.sq});
      }
    }
  }
  return out;
}

/* ================= unified retention state (synced with r2_state_v1 & daily.v1) ================= */
function loadR2(){
  const s=LG(R2_KEY,{});
  s.reviewed=s.reviewed||{};
  s.sr=Array.isArray(s.sr)?s.sr:[];
  s.ui=s.ui||{};
  return s;
}
function saveR2(s){ LS(R2_KEY,s); }
function loadHub(){
  const h=LG(K92,{});
  h.completed=h.completed||{};
  h.mission=h.mission||null;
  h.openLeaks=h.openLeaks||{};
  return h;
}
function saveHub(h){ LS(K92,h); }

function weekStart(){
  const d=new Date(); d.setHours(0,0,0,0);
  const wd=(d.getDay()+6)%7;
  return d.getTime()-wd*DAY;
}
function weekReviewedCount(){
  const ws=weekStart(), s=loadR2();
  return Object.values(s.reviewed).filter(t=>t>=ws).length;
}
function markGameReviewed(gid){
  if(!gid) return false;
  const s=loadR2();
  const fresh=!s.reviewed[gid];
  if(fresh){
    s.reviewed[gid]=Date.now();
    const ks=Object.keys(s.reviewed);
    if(ks.length>200) ks.sort((a,b)=>s.reviewed[a]-s.reviewed[b]).slice(0,ks.length-200).forEach(k=>delete s.reviewed[k]);
    saveR2(s);
  }
  return fresh;
}
function awardDailyActivity(kind){
  try{
    const K="chessReview.daily.v1", d=LG(K,{days:{}});
    const today=new Date().toISOString().slice(0,10);
    d.days=d.days||{}; d.days[today]=d.days[today]||{};
    d.days[today][kind]=(d.days[today][kind]||0)+1;
    LS(K,d);
  }catch(e){}
}

/* Unified 1 / 3 / 7-day Spaced Repetition (shared with Review 2's r2_state_v1.sr) */
const SR_GAPS=[1,3,7];
function dueRematches(nowMs){
  const t=nowMs||Date.now();
  return loadR2().sr.filter(x=>!x.done&&x.due<=t);
}
function enrollMistakes(gid,meta,plies,uc){
  if(!gid||!Array.isArray(plies)) return 0;
  const s=loadR2();
  let added=0;
  const opp=meta?(uc==="w"?meta.black:meta.white):"your opponent";
  plies.forEach((p,idx)=>{
    if(!p||!p.user||!["blunder","mistake","miss"].includes(p.cls)||!p.best_uci||!p.fen_before) return;
    const ply=idx+1, id=gid+"#"+ply;
    if(s.sr.some(x=>x.id===id)) return;
    s.sr.push({
      id, gid, ply, fen:p.fen_before, best:p.best_uci, bestSan:p.best_san||p.best_uci,
      played:p.san, k:p.cls, expl:p.expl||"", vs:opp,
      step:0, due:Date.now()+DAY, made:Date.now()
    });
    added++;
  });
  if(added){
    if(s.sr.length>80) s.sr=s.sr.filter(x=>!x.done).slice(-80);
    saveR2(s);
  }
  return added;
}
function recordRematch(id,ok){
  const s=loadR2(), x=s.sr.find(y=>y.id===id);
  if(!x) return;
  if(ok){
    x.step=(x.step||0)+1;
    if(x.step>=SR_GAPS.length) x.done=Date.now();
    else x.due=Date.now()+SR_GAPS[x.step]*DAY;
  } else {
    x.step=0; x.due=Date.now()+DAY;
  }
  x.last=Date.now();
  saveR2(s);
}

/* Opening repertoire leak tracker */
function trackOpeningLeak(gid,lb,uc){
  if(!gid||!lb||!lb.name||lb.by!==uc) return null;
  const h=loadHub(), key=lb.name;
  const rec=h.openLeaks[key]||{name:key,gids:[],move:Math.floor(lb.j/2)+1,usual:lb.usual||[]};
  if(!rec.gids.includes(gid)){
    rec.gids.push(gid);
    rec.gids=rec.gids.slice(-20);
    rec.move=Math.floor(lb.j/2)+1;
    rec.usual=lb.usual||rec.usual;
    h.openLeaks[key]=rec;
    saveHub(h);
  }
  return rec;
}

/* 3-Game Habit Mission ("Nemesis Tracker") */
const MISSIONS={
  blunder:{id:"blunder",icon:"🛡️",title:"Zero blunders",desc:"Finish 3 reviewed games with 0 blunders (??)",goal:3,check:(plies)=>plies.filter(p=>p.user&&p.cls==="blunder").length===0},
  opening:{id:"opening",icon:"📖",title:"Clean opening",desc:"Play 3 games with no opening mistakes in moves 1–10",goal:3,check:(plies)=>plies.slice(0,20).filter(p=>p.user&&["blunder","mistake"].includes(p.cls)).length===0},
  accuracy:{id:"accuracy",icon:"🎯",title:"Sharp game",desc:"Hit 75%+ accuracy in 3 reviewed games",goal:3,check:(plies,sum)=>sum&&sum.accuracy!=null&&sum.accuracy>=75},
  miss:{id:"miss",icon:"⚡",title:"Take your chances",desc:"Play 3 games with zero missed wins (✖)",goal:3,check:(plies)=>plies.filter(p=>p.user&&p.cls==="miss").length===0}
};
function pickMissionKey(plies,sum){
  try{
    if(window.CRLearn60&&CRLearn60.stats){
      const ls=CRLearn60.stats(); if(ls&&ls.lessons&&ls.lessons.length){
        const last=ls.lessons[ls.lessons.length-1].type;
        if(last==="miss") return "miss";
        if(last==="loose"||last==="king") return "blunder";
      }
    }
  }catch(e){}
  if(plies&&plies.filter(p=>p.user&&p.cls==="blunder").length>0) return "blunder";
  if(plies&&plies.slice(0,20).filter(p=>p.user&&["blunder","mistake"].includes(p.cls)).length>0) return "opening";
  if(plies&&plies.filter(p=>p.user&&p.cls==="miss").length>0) return "miss";
  return "accuracy";
}
function updateMission(gid,plies,sum){
  const h=loadHub();
  if(!h.mission||h.mission.done){
    const key=pickMissionKey(plies,sum);
    h.mission={key,gids:[],done:false,started:Date.now()};
  }
  const def=MISSIONS[h.mission.key]||MISSIONS.blunder;
  let justPassed=false, justCompleted=false;
  if(gid&&plies&&plies.length&&!h.mission.gids.includes(gid)&&!/example|sample|demo/i.test(gid)){
    if(def.check(plies,sum)){
      h.mission.gids.push(gid);
      justPassed=true;
      if(h.mission.gids.length>=def.goal){
        h.mission.done=true;
        h.mission.doneAt=Date.now();
        justCompleted=true;
        awardDailyActivity("rev");
      }
    }
  }
  saveHub(h);
  return {mission:h.mission, def, count:h.mission.gids.length, justPassed, justCompleted};
}

/* Recent average delta comparison */
function computeDelta(curAcc,curBlunders,gid){
  try{
    const games=(window.ReviewApp&&ReviewApp.loadGames?ReviewApp.loadGames():[]).filter(g=>g.id!==gid&&!/example|sample|demo/i.test(String(g.id)));
    const accs=[], bls=[];
    games.slice(0,10).forEach(g=>{
      const d=g.data; if(!d||!d.summary) return;
      const uc=(d.meta&&d.meta.user_color)||"w";
      const a=d.summary.v7&&d.summary.v7[uc]?d.summary.v7[uc].accuracy:d.summary.accuracy;
      if(a!=null&&!isNaN(a)) accs.push(+a);
      if(Array.isArray(d.plies)) bls.push(d.plies.filter(p=>p.user&&p.cls==="blunder").length);
    });
    if(!accs.length) return null;
    const avgAcc=accs.reduce((x,y)=>x+y,0)/accs.length;
    const avgBl=bls.length?bls.reduce((x,y)=>x+y,0)/bls.length:null;
    return {
      n:accs.length,
      accDiff:curAcc!=null?Math.round(curAcc-avgAcc):null,
      avgAcc:Math.round(avgAcc),
      blDiff:avgBl!=null&&curBlunders!=null?+(curBlunders-avgBl).toFixed(1):null
    };
  }catch(e){ return null; }
}

/* ================= CSS (constructed stylesheet in black & gold) ================= */
const CSS=`
body.hs-review.r92on{--r92bg:#0b0a08;--r92card:#15130f;--r92card2:#1c1914;--r92line:#2c271e;--r92ink:#ece6d6;--r92mute:#a49c8a;--r92gold:#d8b25a;--r92gold2:#f1d48a;padding-bottom:32px}
/* hide old stacked chrome cleanly */
body.hs-review.r92on #cr66top{display:none!important}
body.hs-review.r92on #cr66top.r92busy{display:block!important}
body.hs-review.r92on #cr66top.r92busy #cr66new,body.hs-review.r92on #cr66top.r92busy #cr66seg,body.hs-review.r92on #cr66top.r92busy #r86back{display:none!important}
body.hs-review.r92on #cr66prog{margin:6px 0 0;border-radius:14px;border:1px solid #5a4a2a;background:var(--r92card);padding:10px 12px}
body.hs-review.r92on #cr66prog .pbar i{background:linear-gradient(90deg,#c99a3d,#f1d48a)}
body.hs-review.r92on header{display:none!important}
body.hs-review.r92on #hs{position:static!important;background:transparent;padding:4px 0 8px;border-bottom:1px solid var(--r92line)}
body.hs-review.r92on #hs .hsPh{margin:0 0 6px;min-height:38px}
body.hs-review.r92on #hs .hsP h2{font-size:18px;font-family:Georgia,"Iowan Old Style",serif;color:#f6f0e2}

/* unified single top header */
#r92head{display:none}
body.hs-review.r92on #r92head{display:flex;align-items:center;gap:6px;flex-wrap:nowrap}
.r92-sw{flex:1;min-width:0;min-height:40px;padding:0 12px;border-radius:999px;border:1px solid #4a3f28;background:var(--r92card2);color:var(--r92ink);font:inherit;font-size:13.5px;font-weight:700;display:flex;align-items:center;gap:8px;text-align:left;cursor:pointer}
.r92-sw span.t{flex:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.r92-res{display:inline-flex;align-items:center;justify-content:center;padding:2px 7px;border-radius:999px;font-size:11px;font-weight:900;letter-spacing:.03em;flex:none}
.r92-res.W{background:#24361d;color:#a7d98b}.r92-res.L{background:#3a1b18;color:#f0a093}.r92-res.D{background:#2a2720;color:#d8cfb8}
.r92-pill{display:inline-flex;align-items:center;justify-content:center;gap:5px;min-height:40px;padding:0 11px;border-radius:999px;border:1px solid var(--r92line);background:var(--r92card);color:var(--r92ink);font:inherit;font-size:12.5px;font-weight:700;white-space:nowrap;cursor:pointer;flex:none}
.r92-pill.gold{border-color:#5a4a2a;color:var(--r92gold2);background:#1b1712}
.r92-pill.pri{border:none;background:linear-gradient(135deg,#f1d48a,#c99a3d);color:#1a1407;font-weight:900}
.r92-pill.on{background:var(--r92gold);color:#1a1407;border-color:var(--r92gold)}
#r92away{display:none}
body.r92away #r92away{display:flex;align-items:center;gap:8px;margin-top:6px}
#r92away button{min-height:36px;padding:0 12px;border-radius:999px;border:1px solid #5a4a2a;background:#1b1712;color:var(--r92gold2);font:inherit;font-size:13px;font-weight:800;cursor:pointer}
body.r92away #rv59,body.r92away #summary,body.r92away section.main,body.r92away #rv59g,body.r92away #footer,body.r92away #cr66w{display:none!important}
body.r92away #r92head .r92-sw{opacity:.85}

/* single 4-tab bar */
body.hs-review.r92on #rv59 .rv59bar{position:static!important;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:4px;background:var(--r92card);border:1px solid var(--r92line);border-radius:14px;padding:4px;margin:8px 0 12px}
body.hs-review.r92on #rv59 .rv59bar button{min-height:38px;border:0;border-radius:10px;background:transparent;color:var(--r92mute);font:inherit;font-size:13.5px;font-weight:700;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:5px;padding:0 4px}
body.hs-review.r92on #rv59 .rv59bar button.on{background:linear-gradient(135deg,#f1d48a,#c99a3d);color:#1a1407!important;font-weight:900}
.r92-cnt-b{display:inline-flex;align-items:center;justify-content:center;min-width:18px;height:18px;padding:0 5px;border-radius:999px;font-size:11px;font-weight:900;background:#3a2a14;color:var(--r92gold2)}
body.hs-review.r92on #rv59 .rv59bar button.on .r92-cnt-b{background:rgba(26,20,7,.2);color:#1a1407}

/* Overview cards */
body.hs-review.r92on #rv59sum{background:transparent!important;border:0!important;padding:0!important;box-shadow:none!important;overflow-x:hidden}
.r92-stack{display:grid;grid-template-columns:minmax(0,1fr);gap:12px;min-width:0}
.r92-ovgrid{display:grid;grid-template-columns:minmax(0,1fr);gap:12px;min-width:0}
.r92-card{border-radius:18px;border:1px solid var(--r92line);background:var(--r92card);padding:14px;color:var(--r92ink);min-width:0;max-width:100%;box-sizing:border-box}
.r92-card.hero{background:radial-gradient(120% 90% at 85% 15%,#2a2214 0%,#15130f 58%,#0f0e0b 100%);border-color:#4a3f28}
.r92-card h3{margin:0 0 8px;font-family:Georgia,"Iowan Old Style",serif;font-size:17px;color:#f6f0e2;display:flex;align-items:center;justify-content:space-between;gap:8px}
.r92-k{font-size:11px;letter-spacing:.1em;text-transform:uppercase;font-weight:800;color:var(--r92mute)}
.r92-mute{color:var(--r92mute);font-size:13px;line-height:1.4;margin:4px 0}
.r92-due{display:flex;align-items:center;gap:12px;width:100%;text-align:left;border-radius:16px;border:1px solid #6b562d;background:linear-gradient(135deg,#261e10,#15130f);padding:12px 14px;color:var(--r92ink);font:inherit;cursor:pointer}
.r92-due .ic{font-size:24px;flex:none}
.r92-due b{display:block;font-size:15px;color:#f6f0e2}
.r92-due small{display:block;font-size:12.5px;color:var(--r92mute)}
.r92-due .go{margin-left:auto;padding:6px 12px;border-radius:999px;background:linear-gradient(135deg,#f1d48a,#c99a3d);color:#1a1407;font-weight:900;font-size:12.5px;white-space:nowrap}

/* Habit mission bar */
.r92-mis{display:flex;align-items:center;gap:12px;border-radius:16px;border:1px solid var(--r92line);background:var(--r92card);padding:11px 14px}
.r92-mis .ic{font-size:22px;flex:none}
.r92-mis .m{flex:1;min-width:0}
.r92-mis b{display:block;font-size:14px;color:#f6f0e2}
.r92-mis small{display:block;font-size:12px;color:var(--r92mute)}
.r92-mbar{height:6px;border-radius:3px;background:#2a2620;overflow:hidden;margin-top:6px}
.r92-mbar i{display:block;height:100%;background:linear-gradient(90deg,#c99a3d,#f1d48a);transition:width .3s}
.r92-mis .st{font-size:12.5px;font-weight:900;color:var(--r92gold2);white-space:nowrap}

/* Scoreboard */
.r92-toprow{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:8px}
.r92-vs{font-family:Georgia,"Iowan Old Style",serif;font-size:20px;font-weight:700;color:#f6f0e2}
.r92-meta{display:flex;flex-wrap:wrap;gap:6px 10px;font-size:12.5px;color:var(--r92mute);margin-bottom:10px}
.r92-tag{display:inline-flex;align-items:center;gap:4px;padding:2px 8px;border-radius:999px;background:#221d14;border:1px solid #3a3122;color:var(--r92gold2);font-size:11.5px;font-weight:700}
.r92-accs{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:8px;margin:8px 0 10px}
.r92-acc{border-radius:14px;border:1px solid var(--r92line);background:var(--r92card2);padding:10px;text-align:center}
.r92-acc.me{border-color:#5a4a2a}
.r92-acc .n{font-size:28px;font-weight:900;color:#f6f0e2;line-height:1.08;font-variant-numeric:tabular-nums}
.r92-acc .elo{font-size:12px;font-weight:800;color:var(--r92gold2);margin-top:2px}
.r92-acc .lb{font-size:12px;color:var(--r92mute);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.r92-grades{display:flex;flex-wrap:wrap;gap:5px;margin:8px 0}
.r92-gp{display:inline-flex;align-items:center;gap:4px;padding:3px 8px;border-radius:999px;background:var(--r92card2);border:1px solid var(--r92line);font-size:12px;font-weight:800}
.r92-qb{width:17px;height:17px;display:block;flex:none}
.r92-spark{position:relative;margin:8px 0 4px;border-radius:12px;overflow:hidden;border:1px solid var(--r92line);background:#3a3631;cursor:pointer;touch-action:none}
.r92-spark svg{display:block;width:100%;height:68px}
.r92-delta{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}
.r92-dp{padding:4px 9px;border-radius:999px;font-size:12px;font-weight:800;background:#1e2b1b;color:#a7d98b}
.r92-dp.dn{background:#341c1a;color:#f0a093}
.r92-dp.nt{background:#231f18;color:var(--r92mute)}

/* CTAs & lists */
.r92-cta-row{display:grid;grid-template-columns:minmax(0,1fr);gap:8px;margin-top:10px}
@media(min-width:560px){.r92-cta-row.two{grid-template-columns:minmax(0,1.35fr) minmax(0,1fr)}}
.r92-cta{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:48px;padding:0 16px;border-radius:999px;border:none;background:linear-gradient(135deg,#f1d48a,#c99a3d);color:#1a1407!important;font:inherit;font-size:15px;font-weight:900;cursor:pointer;width:100%}
.r92-cta.sec{background:var(--r92card2);border:1px solid #5a4a2a;color:var(--r92gold2)!important;font-weight:800}
.r92-cta.ghost{background:transparent;border:1px solid var(--r92line);color:var(--r92ink)!important;font-weight:700;min-height:42px;font-size:13.5px}
.r92-klist{display:grid;gap:7px}
.r92-krow{display:flex;align-items:center;gap:9px;padding:9px 10px;border-radius:13px;border:1px solid var(--r92line);background:var(--r92card2);cursor:pointer;transition:border-color .15s}
.r92-krow:hover{border-color:#5a4a2a}
.r92-krow .tx{flex:1;min-width:0}
.r92-krow .tx b{display:block;font-size:13.5px;color:#f6f0e2}
.r92-krow .tx small{display:block;font-size:12px;color:var(--r92mute);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.r92-krow .mini{min-height:34px;padding:0 10px;border-radius:999px;border:1px solid #4a3f28;background:#1b1712;color:var(--r92gold2);font:inherit;font-size:12px;font-weight:800;white-space:nowrap;cursor:pointer}
.r92-acts{display:grid;gap:8px}
.r92-act{display:flex;align-items:center;gap:11px;width:100%;text-align:left;padding:11px 12px;border-radius:14px;border:1px solid var(--r92line);background:var(--r92card2);color:var(--r92ink);font:inherit;cursor:pointer}
.r92-act:hover{border-color:#5a4a2a}
.r92-act .ic{font-size:21px;flex:none}
.r92-act b{display:block;font-size:14px;color:#f6f0e2}
.r92-act small{display:block;font-size:12px;color:var(--r92mute)}
.r92-act .ar{margin-left:auto;color:var(--r92gold2);font-weight:900;font-size:17px}
.r92-wrapup{display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between}
.r92-wrapup button{flex:1;min-width:140px}

/* Moves tab — responsive phone + desktop 2-col */
body.hs-review.r92on.rv59-moves #rv59g{display:none!important}
body.hs-review.r92on.rv59-moves section.main{display:grid!important;grid-template-columns:minmax(0,1fr);gap:10px;align-items:start;margin:0;padding:0}
body.hs-review.r92on.rv59-moves .boardcol{position:static!important;width:100%;max-width:540px;margin:0 auto!important;padding:0}
body.hs-review.r92on.rv59-moves .boardcol .controls,body.hs-review.r92on.rv59-moves .boardcol .hint{display:none!important}
body.hs-review.r92on.rv59-moves .boardrow{width:100%;margin:0 auto!important}
body.hs-review.r92on.rv59-moves .side{position:static!important;padding:0!important;margin:0!important;display:grid;gap:8px;min-width:0}
@media(min-width:900px){
  body.hs-review.r92on.rv59-moves section.main{grid-template-columns:minmax(360px,540px) minmax(320px,1fr);gap:18px;max-width:1080px;margin:0 auto}
  body.hs-review.r92on.rv59-moves .boardcol{position:sticky!important;top:12px}
  body.hs-review.r92on.rv59-sum .r92-ovgrid{display:grid;grid-template-columns:minmax(0,1.15fr) minmax(0,1fr);gap:12px;align-items:start}
}

/* Scrubbable eval strip + transport bar under board */
#r92strip{margin:6px 0 4px;border-radius:10px;overflow:hidden;border:1px solid var(--r92line);background:#3a3631;cursor:pointer;touch-action:none}
#r92strip svg{display:block;width:100%;height:34px}
#r92nav{display:grid;grid-template-columns:40px 44px minmax(0,1fr) 44px 40px 40px;gap:5px;margin-top:6px}
#r92nav button{min-height:44px;border-radius:12px;border:1px solid var(--r92line);background:var(--r92card);color:var(--r92ink);font:inherit;font-size:15px;font-weight:800;display:flex;align-items:center;justify-content:center;padding:0;cursor:pointer}
#r92nav button:disabled{opacity:.35}
#r92nav .nk{background:linear-gradient(135deg,#f1d48a,#c99a3d);border:none;color:#1a1407!important;font-size:13.5px;font-weight:900;padding:0 8px;gap:5px;white-space:nowrap}
#r92nav .on{border-color:var(--r92gold);color:var(--r92gold2);background:#221d14}

/* Coach card in Moves tab */
#r92coach{border-radius:16px;border:1px solid #3a3122;background:var(--r92card);padding:11px 12px;display:grid;gap:7px}
#r92coach .chd{display:flex;align-items:center;gap:8px}
#r92coach .chd .r92-qb{width:24px;height:24px}
#r92coach .chd b{flex:1;font-size:14.5px;color:#f6f0e2;line-height:1.25}
#r92coach .mat{font-size:11.5px;font-weight:900;padding:2px 7px;border-radius:999px;background:var(--r92card2);border:1px solid var(--r92line);color:var(--r92mute)}
#r92coach .mat.up{color:#a7d98b;border-color:#324d29;background:#1a2716}
#r92coach .mat.dn{color:#f0a093;border-color:#5a2824;background:#2b1614}
#r92coach .ex{font-size:13.5px;line-height:1.42;color:#e5decb;margin:0}
#r92coach .pos{display:inline-flex;align-items:center;gap:6px;padding:5px 9px;border-radius:10px;background:#1d2536;border:1px solid #334a70;color:#c7dcff;font-size:12.5px}
#r92coach .qacts{display:flex;flex-wrap:wrap;gap:6px}
#r92coach .qacts button{min-height:34px;padding:0 10px;border-radius:999px;border:1px solid #4a3f28;background:#1b1712;color:var(--r92gold2);font:inherit;font-size:12.5px;font-weight:800;cursor:pointer}
#r92coach .qacts button.try{background:linear-gradient(135deg,#f1d48a,#c99a3d);color:#1a1407;border:none}
#r92coach .feel{display:flex;align-items:center;gap:5px;flex-wrap:wrap;padding-top:4px;border-top:1px solid var(--r92line)}
#r92coach .feel span{font-size:11.5px;color:var(--r92mute);margin-right:2px}
#r92coach .feel button{min-height:30px;padding:0 9px;border-radius:999px;border:1px solid var(--r92line);background:var(--r92card2);color:var(--r92ink);font:inherit;font-size:12px;font-weight:700;cursor:pointer}
#r92coach .feel button.on{border-color:var(--r92gold);background:#2a2214;color:var(--r92gold2)}

/* 4-tab Tool Drawer inside Moves Inspector */
#r92dtabs{display:grid;grid-template-columns:repeat(4,1fr);gap:4px;background:var(--r92card);border:1px solid var(--r92line);border-radius:12px;padding:3px}
#r92dtabs button{min-height:36px;border:0;border-radius:9px;background:transparent;color:var(--r92mute);font:inherit;font-size:12.5px;font-weight:800;cursor:pointer}
#r92dtabs button.on{background:#2a2214;color:var(--r92gold2)}
body.hs-review.r92on.rv59-moves .side>[data-r92p]{display:none!important}
body.hs-review.r92on.rv59-moves[data-r92d="coach"] .side>[data-r92p="coach"]{display:block!important}
body.hs-review.r92on.rv59-moves[data-r92d="moves"] .side>[data-r92p="moves"]{display:block!important}
body.hs-review.r92on.rv59-moves[data-r92d="engine"] .side>[data-r92p="engine"]{display:block!important}
body.hs-review.r92on.rv59-moves[data-r92d="tools"] .side>[data-r92p="tools"]{display:block!important}
body.hs-review.r92on.rv59-moves[data-r92d="tools"] .side>#tools16[data-r92p]{display:flex!important;flex-wrap:wrap;gap:6px}
body.hs-review.r92on.rv59-moves .side>#trybar.on{display:block!important}
body.hs-review.r92on.rv59-moves #movecard>.top,body.hs-review.r92on.rv59-moves #movecard>.expl{display:none}
body.hs-review.r92on.rv59-moves #gt65r,body.hs-review.r92on.rv59-moves #cr71feel,body.hs-review.r92on.rv59-moves #cr67card,body.hs-review.r92on.rv59-moves #cr67tabs{display:none!important}
body.hs-review.r92on.rv59-moves .card.movelist{max-height:360px;overflow:auto}

/* Deep Stats (no arbitrary 1150px cutoff) */
body.hs-review.r92on #summary{max-height:none!important;overflow:visible!important}
body.hs-review.r92on #summary.r86cut::after,body.hs-review.r92on #r86more{display:none!important}
.r92-poscard{border-radius:16px;border:1px solid var(--r92line);background:var(--r92card2);padding:12px;margin:10px 0}
.r92-poscard h3{margin:0 0 8px;font-size:15.5px;color:#f6f0e2}

/* Upgraded Practise & Rematch tab */
body.hs-review.r92on #rv59pr{background:transparent!important;border:0!important;padding:0!important}
.r92-pseg{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-bottom:10px}
.r92-pseg button{min-height:42px;border-radius:12px;border:1px solid var(--r92line);background:var(--r92card);color:var(--r92mute);font:inherit;font-size:13.5px;font-weight:800;cursor:pointer}
.r92-pseg button.on{border-color:#5a4a2a;background:#221d14;color:var(--r92gold2)}
.r92-pcard{border-radius:18px;border:1px solid var(--r92line);background:var(--r92card);padding:14px;display:grid;gap:10px}
.r92-pbd{max-width:400px;width:100%;margin:0 auto}
.r92-pbd svg{width:100%;height:auto;display:block;border-radius:6px}
.r92-pmsg{min-height:24px;font-size:14px;line-height:1.4;font-weight:700}
.r92-pmsg.ok{color:#a7d98b}.r92-pmsg.no{color:#f0a093}
.r92-prow{display:grid;grid-template-columns:repeat(4,1fr);gap:6px}
.r92-prow button{min-height:42px;border-radius:11px;border:1px solid var(--r92line);background:var(--r92card2);color:var(--r92ink);font:inherit;font-size:13px;font-weight:800;cursor:pointer}
.r92-prow button.pri{background:linear-gradient(135deg,#f1d48a,#c99a3d);color:#1a1407;border:none}
.r92-prow button:disabled{opacity:.35}

/* Modal sheet (Game Switcher & Story Card Preview) */
.r92-modal{position:fixed;inset:0;z-index:95;background:rgba(0,0,0,.62);display:flex;align-items:flex-end;justify-content:center;padding:10px}
@media(min-width:720px){.r92-modal{align-items:center}}
.r92-sheet{width:100%;max-width:540px;max-height:86vh;overflow:auto;border-radius:20px;border:1px solid #4a3f28;background:#15130f;color:#ece6d6;padding:14px;display:grid;gap:10px;box-shadow:0 16px 40px rgba(0,0,0,.6)}
.r92-shd{display:flex;align-items:center;justify-content:space-between;gap:8px}
.r92-shd b{font-family:Georgia,"Iowan Old Style",serif;font-size:18px;color:#f6f0e2}
.r92-shd button{width:38px;height:38px;border-radius:10px;border:1px solid var(--r92line);background:var(--r92card2);color:var(--r92ink);font-size:17px;font-weight:800;cursor:pointer}
.r92-slist{display:grid;gap:6px}
.r92-sitem{display:flex;align-items:center;gap:10px;width:100%;text-align:left;padding:10px 12px;border-radius:13px;border:1px solid var(--r92line);background:var(--r92card2);color:var(--r92ink);font:inherit;cursor:pointer}
.r92-sitem:hover{border-color:#5a4a2a}
.r92-sitem .t{flex:1;min-width:0}
.r92-sitem .t b{display:block;font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.r92-sitem .t small{display:block;font-size:12px;color:var(--r92mute);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.r92-story-img{width:100%;max-width:340px;margin:0 auto;display:block;border-radius:14px;border:1px solid #4a3f28}
`;

let styled=false;
function injectCss(){
  if(styled) return; styled=true;
  try{
    const sh=new CSSStyleSheet(); sh.replaceSync(CSS);
    document.adoptedStyleSheets=[...document.adoptedStyleSheets,sh];
    return;
  }catch(e){}
  const s=document.createElement("style"); s.id="r92css"; s.textContent=CSS; document.head.appendChild(s);
}

/* ================= helpers ================= */
function currentGid(){
  try{ const d=getData(); if(d&&window.ReviewApp&&ReviewApp.gameId) return ReviewApp.gameId(d); }catch(e){}
  const m=getM(), p=getP();
  return m?[m.white,m.black,m.date,p.length].join("|"):"game";
}
function resultOf(m,uc){
  if(!m) return {code:"D",label:"Game"};
  if(m.result==="1/2-1/2") return {code:"D",label:"Draw"};
  if(m.result==="*"||!m.result) return {code:"D",label:"Unfinished"};
  const won=(m.result==="1-0")===(uc==="w");
  return won?{code:"W",label:"You won"}:{code:"L",label:"You lost"};
}
function accuracyPair(s,uc){
  if(!s) return {me:null,opp:null,meRate:null,oppRate:null};
  let me=s.accuracy, opp=s.opp_accuracy, meRate=null, oppRate=null;
  if(s.v7&&s.v7[uc]){
    const oc=uc==="w"?"b":"w";
    me=s.v7[uc].accuracy; opp=s.v7[oc].accuracy;
    meRate=s.v7[uc].rating; oppRate=s.v7[oc].rating;
  }
  if(meRate==null&&me!=null) meRate=gameRating(me);
  if(oppRate==null&&opp!=null) oppRate=gameRating(opp);
  return {me,opp,meRate,oppRate};
}
function winWOf(ev){
  if(!ev) return 50;
  if(ev.mate!=null) return ev.mate>0?100:0;
  const cp=Math.max(-1000,Math.min(1000,ev.cp||0));
  return 50+50*(2/(1+Math.exp(-0.00368208*cp))-1);
}
function sparkSvg(plies,curPly,height,id){
  const W=600, H=height||68, n=Math.max(1,plies.length);
  const xs=i=>(i/n)*W, y=v=>H-(v/100)*H;
  const pts=[[0,winWOf(plies[0]&&plies[0].eval_before)]].concat(plies.map((p,i)=>[i+1,winWOf(p.eval)]));
  const d=`M0,${H} `+pts.map(([i,v])=>`L${xs(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ")+` L${W},${H} Z`;
  let dots="";
  plies.forEach((p,i)=>{
    if(!KEY_CLS.has(p.cls)) return;
    const cx=xs(i+1), cy=y(winWOf(p.eval)), col=(Q[p.cls]&&Q[p.cls].c)||"#d8b25a";
    dots+=`<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${p.user?4.2:3}" fill="${col}" stroke="#0b0a08" stroke-width="1"/>`;
  });
  const cx=xs(Math.max(0,Math.min(plies.length,curPly||0)));
  return `<svg ${id?`id="${id}"`:""} viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="Evaluation graph">
    <rect width="${W}" height="${H}" fill="#3a3631"/>
    <path d="${d}" fill="#f3f1ea"/>
    <line x1="0" x2="${W}" y1="${H/2}" y2="${H/2}" stroke="#8a8478" stroke-width="1" stroke-dasharray="4 4"/>
    <line class="r92-curline" x1="${cx.toFixed(1)}" x2="${cx.toFixed(1)}" y1="0" y2="${H}" stroke="#d8b25a" stroke-width="3"/>
    ${dots}
  </svg>`;
}
function wireScrub(wrapEl,pliesLen,onJump){
  if(!wrapEl||wrapEl.dataset.r92sc) return;
  wrapEl.dataset.r92sc="1";
  let dragging=false;
  const at=ev=>{
    const r=wrapEl.getBoundingClientRect(); if(!r.width) return;
    const f=Math.max(0,Math.min(1,(ev.clientX-r.left)/r.width));
    onJump(Math.round(f*pliesLen));
  };
  wrapEl.addEventListener("pointerdown",ev=>{ dragging=true; try{ wrapEl.setPointerCapture(ev.pointerId); }catch(e){} at(ev); });
  wrapEl.addEventListener("pointermove",ev=>{ if(dragging) at(ev); });
  wrapEl.addEventListener("pointerup",()=>{ dragging=false; });
  wrapEl.addEventListener("pointercancel",()=>{ dragging=false; });
}

function keyMoments(plies){
  const out=[];
  plies.forEach((p,idx)=>{
    const ply=idx+1;
    const wb=winWOf(p.eval_before), wa=winWOf(p.eval);
    const tp=BAD_CLS.has(p.cls)&&((wb>=60&&wa<=40)||(wb<=40&&wa>=60));
    if(KEY_CLS.has(p.cls)||tp) out.push(ply);
  });
  if(plies.length&&!out.includes(plies.length)) out.push(plies.length);
  return out;
}
function moveWords(p){
  if(!p) return "Start position";
  const s=p.san||"", who=p.color==="w"?"White":"Black", mv=Math.ceil(p.ply/2);
  let w;
  if(/^O-O-O/.test(s)) w="castles long";
  else if(/^O-O/.test(s)) w="castles short";
  else {
    const piece=PNM[(s[0]||"").toLowerCase()]&&/[KQRBN]/.test(s[0])?PNM[s[0].toLowerCase()]:"pawn";
    const to=(s.match(/[a-h][1-8](?=[=+#]|$|=)/)||s.match(/[a-h][1-8]/g)||[""]).slice(-1)[0]||"";
    w=`${piece} ${/x/.test(s)?"takes on":"to"} ${to}`;
    if(/=([QRBN])/.test(s)) w+=`, becomes a ${PNM[s.match(/=([QRBN])/)[1].toLowerCase()]}`;
  }
  if(/#/.test(s)) w+=", checkmate"; else if(/\+/.test(s)) w+=", check";
  return `Move ${mv}: ${p.user?"you":who} — ${w}`;
}

/* ================= cached positional analysis for current game ================= */
let POS_KEY="", POS_LIST=[];
function getPositional(){
  const pl=getP(), uc=getUC();
  const k=pl.length+":"+uc+":"+(pl[0]&&pl[0].san)+":"+(pl[pl.length-1]&&pl[pl.length-1].san);
  if(k!==POS_KEY){ POS_KEY=k; POS_LIST=detectPositional(pl,uc); }
  return POS_LIST;
}

/* ================= Phase 1: Single Clean Header & Game Switcher ================= */
let drawerTab="coach";
function setDrawerTab(t){
  drawerTab=t;
  B.dataset.r92d=t;
  const bar=$("r92dtabs");
  if(bar) bar.querySelectorAll("button").forEach(b=>b.classList.toggle("on",b.dataset.d===t));
  if(t==="engine"){
    /* auto-enable live engine if neither engine nor explorer nor heatmap is active yet */
    const e16=$("eng16"), x16=$("ex16"), h16=$("heat16p");
    const anyOn=(e16&&e16.style.display!=="none")||(x16&&x16.style.display!=="none")||(h16&&h16.innerHTML.trim());
    if(!anyOn){ const bt=$("t16E"); if(bt) bt.click(); }
  }
}

function buildHeader(){
  const hs=document.querySelector("#hs .hsP");
  if(!hs) return false;
  if(!$("r92head")){
    hs.insertAdjacentHTML("beforeend",`
      <div id="r92head">
        <button type="button" class="r92-sw" id="r92sw" aria-label="Switch or pick a game"><span class="r92-res D" id="r92swr">–</span><span class="t" id="r92swt">Pick a game</span><span>▾</span></button>
        <span class="r92-pill gold" id="r92wk" title="Games reviewed this week">👑 0/${WEEK_GOAL}</span>
        <button type="button" class="r92-pill" id="r92pat" title="Multi-game patterns">📊 Patterns</button>
        <button type="button" class="r92-pill pri" id="r92new">＋ New</button>
      </div>
      <div id="r92away"><button type="button" id="r92back">‹ Back to this game</button></div>
    `);
    $("r92sw").onclick=openGameSheet;
    $("r92pat").onclick=()=>{
      closeAwayQuick();
      const pt=$("pat"), p=$("paste");
      if(p) p.classList.remove("open","gopen");
      if(pt&&!pt.classList.contains("on")){ const bp=$("bOpenPat"); if(bp) bp.click(); }
      syncHeader();
    };
    $("r92new").onclick=()=>{
      closeAwayQuick();
      if(window.CRRev66&&CRRev66.openNew) CRRev66.openNew();
      else { const p=$("paste"); if(p){ p.classList.add("open"); p.classList.remove("gopen"); } }
      syncHeader();
    };
    $("r92back").onclick=backToGame;
  }
  return true;
}
function closeAwayQuick(){
  try{ if(B.classList.contains("cr72q")){ const g=document.querySelector("#cr66seg [data-t=game]"); if(g) g.click(); } }catch(e){}
}
function backToGame(){
  closeAwayQuick();
  const p=$("paste"), pt=$("pat");
  if(p) p.classList.remove("open","gopen");
  if(pt&&pt.classList.contains("on")&&window.PatternsUI) PatternsUI.toggle();
  syncHeader();
}

let syncing=false, moRaf=0;
function syncHeader(){
  if(syncing) return; syncing=true;
  try{
    const on=B.classList.contains("hs-review");
    if(B.classList.contains("r92on")!==on) B.classList.toggle("r92on",on);
    if(!on){ if(B.classList.contains("r92away")) B.classList.remove("r92away"); return; }
    if(!buildHeader()) return;
    const m=getM(), uc=getUC(), game=!B.classList.contains("nogame")&&!!m;
    const swt=$("r92swt"), swr=$("r92swr");
    if(game){
      const opp=uc==="w"?m.black:m.white, res=resultOf(m,uc);
      if(swt&&swt.textContent!==`vs ${opp||"Opponent"}`) swt.textContent=`vs ${opp||"Opponent"}`;
      if(swr&&swr.textContent!==res.code){ swr.textContent=res.code; swr.className="r92-res "+res.code; }
    } else {
      if(swt&&swt.textContent!=="Pick a game to review") swt.textContent="Pick a game to review";
      if(swr&&swr.textContent!=="•"){ swr.textContent="•"; swr.className="r92-res D"; }
    }
    const wk=$("r92wk"), wkt=`👑 ${Math.min(weekReviewedCount(),99)}/${WEEK_GOAL}`;
    if(wk&&wk.textContent!==wkt) wk.textContent=wkt;
    const p=$("paste"), pt=$("pat");
    const isNew=!!(p&&p.classList.contains("open"));
    const isGames=!!(p&&p.classList.contains("gopen"));
    const isPat=!!(pt&&pt.classList.contains("on"));
    const isQuick=B.classList.contains("cr72q");
    const away=isNew||isGames||isPat||isQuick;
    if(B.classList.contains("r92away")!==away) B.classList.toggle("r92away",away);
    const patBtn=$("r92pat"); if(patBtn) patBtn.classList.toggle("on",isPat);
    const newBtn=$("r92new"); if(newBtn) newBtn.classList.toggle("on",isNew);
    /* keep busy progress bar visible */
    const c66=$("cr66top");
    if(c66) c66.classList.toggle("r92busy",B.classList.contains("cr66busy"));
    /* update sticky offset for tab bar */
    const hs=$("hs");
    if(hs){ const h=Math.round(hs.getBoundingClientRect().height+4)+"px"; if(B.style.getPropertyValue("--r92top")!==h) B.style.setProperty("--r92top",h); }
    /* relabel the 4 main tabs cleanly */
    const bar=document.querySelector("#rv59 .rv59bar");
    if(bar){
      const map={sum:"Overview",moves:"Moves",phases:"Deep Stats",prac:"Practise"};
      const prCount=gameMistakes().length+dueRematches().length;
      bar.querySelectorAll("[data-t]").forEach(b=>{
        if(!b.dataset.r92b){ b.dataset.r92b="1"; b.onclick=()=>{ if(window.CRRev59) CRRev59.setTab(b.dataset.t); }; }
        const k=b.dataset.t, lbl=map[k]||b.textContent;
        if(k==="prac"&&prCount>0){
          const html=`${lbl}<span class="r92-cnt-b">${prCount}</span>`;
          if(b.innerHTML!==html) b.innerHTML=html;
        } else if(b.textContent!==lbl){
          b.textContent=lbl;
        }
      });
    }
    /* if we just entered Review with a game loaded and Overview wasn't painted yet, paint it */
    const sum=$("rv59sum");
    if(game&&!away&&sum&&!sum.querySelector(".r92-stack")) onGameLoaded();
  } finally { syncing=false; }
}

/* Game Switcher Sheet: Latest Online + Saved Games + New/Paste + Quick Scan */
function openGameSheet(){
  closeModal();
  const online=(window.CRSync&&CRSync.list?CRSync.list():[]).slice(0,8);
  const saved=(window.ReviewApp&&ReviewApp.loadGames?ReviewApp.loadGames():[]).slice(0,10);
  const revMap=loadR2().reviewed;
  const d=document.createElement("div"); d.className="r92-modal"; d.id="r92modal";
  d.innerHTML=`<div class="r92-sheet" role="dialog" aria-label="Switch game">
    <div class="r92-shd"><b>Switch or pick a game</b><button type="button" id="r92mx" aria-label="Close">✕</button></div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px">
      <button type="button" class="r92-cta" id="r92mnew" style="min-height:42px;font-size:13.5px">＋ Paste / Lichess / Sync</button>
      <button type="button" class="r92-cta sec" id="r92mqr" style="min-height:42px;font-size:13.5px">⚡ Quick Scan</button>
    </div>
    ${online.length?`<div class="r92-k">Latest online games</div><div class="r92-slist">${online.map((g,i)=>{
      const rc=g.res==="Won"?"W":g.res==="Lost"?"L":"D", rv=!!revMap[g.url];
      return `<button type="button" class="r92-sitem" data-on="${i}"><span class="r92-res ${rc}">${rc}</span><span class="t"><b>vs ${E_(g.op)}${g.or?` (${g.or})`:""}</b><small>${new Date(g.t*1000).toLocaleDateString()} · ${E_(g.tc||"")} · ${rv?"✓ Reviewed":"Unreviewed"}</small></span><span style="color:var(--r92gold2);font-weight:800;font-size:13px">Review ›</span></button>`;
    }).join("")}</div>`:""}
    <div class="r92-k">Reviewed games on this device (${saved.length})</div>
    ${saved.length?`<div class="r92-slist">${saved.map((g,i)=>{
      const dd=g.data||{}, mm=dd.meta||{}, uu=mm.user_color||"w", res=resultOf(mm,uu), acc=accuracyPair(dd.summary,uu).me;
      return `<button type="button" class="r92-sitem" data-sv="${i}"><span class="r92-res ${res.code}">${res.code}</span><span class="t"><b>${E_(g.title||(mm.white+" vs "+mm.black))}</b><small>${E_(mm.date||"")}${acc!=null?` · ${Math.round(acc)}% accuracy`:""}</small></span><span style="color:var(--r92gold2);font-weight:800;font-size:13px">Open ›</span></button>`;
    }).join("")}</div>`:`<p class="r92-mute">No saved reviews yet. Tap <b>Paste / Lichess / Sync</b> above to review your first game.</p>`}
    <button type="button" class="r92-cta ghost" id="r92mall">📚 Open full saved games list</button>
  </div>`;
  document.body.appendChild(d);
  d.onclick=e=>{ if(e.target===d) closeModal(); };
  $("r92mx").onclick=closeModal;
  $("r92mnew").onclick=()=>{ closeModal(); $("r92new").click(); };
  $("r92mqr").onclick=()=>{ closeModal(); const q=document.querySelector("#cr66seg [data-t=quick]"); if(q) q.click(); };
  $("r92mall").onclick=()=>{ closeModal(); if(window.CRRev66) CRRev66.tab("games"); syncHeader(); };
  d.querySelectorAll("[data-on]").forEach(b=>b.onclick=()=>{
    const g=online[+b.dataset.on]; closeModal(); backToGame();
    if(g&&window.ReviewApp){ const pi=$("pgnIn"); if(pi) pi.value=g.pgn; if(window.CRSync) CRSync.seen(g.url); ReviewApp.analyze(g.pgn); }
  });
  d.querySelectorAll("[data-sv]").forEach(b=>b.onclick=()=>{
    const g=saved[+b.dataset.sv]; closeModal(); backToGame();
    if(g&&g.data&&window.loadData){ const dd=window.ReviewApp&&ReviewApp.upgrade?ReviewApp.upgrade(g.data):g.data; window.loadData(dd); }
  });
}
function closeModal(){ const m=$("r92modal"); if(m) m.remove(); }

/* ================= Phase 1+2+3: Executive Overview Tab ================= */
function gameMistakes(){
  return getP().map((p,i)=>({p,i})).filter(x=>x.p&&x.p.user&&["blunder","mistake","miss"].includes(x.p.cls));
}

function nextUnreviewedGame(){
  const online=window.CRSync&&CRSync.list?CRSync.list():[];
  const rev=loadR2().reviewed, curId=currentGid();
  return online.find(g=>g.url&&g.url!==curId&&!rev[g.url])||null;
}

function renderOverview(){
  const el=$("rv59sum"), m=getM(), pl=getP(), s=getS(), uc=getUC();
  if(!el||!m||!pl.length) return;
  const gid=currentGid();
  const res=resultOf(m,uc);
  const opp=uc==="w"?m.black:m.white, oppElo=uc==="w"?m.black_elo:m.white_elo, myElo=uc==="w"?m.white_elo:m.black_elo;
  const ap=accuracyPair(s,uc);
  const mistakes=gameMistakes();
  const blunders=mistakes.filter(x=>x.p.cls==="blunder").length;
  const pos=getPositional();
  const due=dueRematches();
  const mis=updateMission(gid,pl,s);
  const delta=computeDelta(ap.me,blunders,gid);
  const lb=window.CRRev58&&CRRev58._st?CRRev58._st().LB:null;
  const leak=lb?trackOpeningLeak(gid,lb,uc):null;
  const hub=loadHub(), isDone=!!hub.completed[gid];
  const nextG=nextUnreviewedGame();

  /* move grade pill counts for user */
  const myCounts={};
  pl.forEach(p=>{ if(p.user) myCounts[p.cls]=(myCounts[p.cls]||0)+1; });
  const gradeOrder=["brilliant","great","best","excellent","good","inaccuracy","mistake","miss","blunder"];
  const gradePills=gradeOrder.filter(k=>myCounts[k]).map(k=>`<span class="r92-gp">${qBadgeSvg(k)}<span>${myCounts[k]}</span></span>`).join("");

  /* top moments (up to 3 worst mistakes + up to 2 positional insights) */
  const topMis=mistakes.slice().sort((a,b)=>(+(b.p.cpl||b.p.cp_loss||0))-(+(a.p.cpl||a.p.cp_loss||0))).slice(0,3).sort((a,b)=>a.i-b.i);
  const biggest=topMis[0]||null;
  const gutGames=window.CRGut65&&CRGut65._all?CRGut65._all().filter(x=>x.gid===gid&&x.cls):[];

  let h=`<div class="r92-stack">`;

  /* 1. Due Rematch Retention Banner */
  if(due.length){
    h+=`<button type="button" class="r92-due" id="r92dueGo"><span class="ic">🎯</span><span><b>${due.length} past mistake${due.length>1?"s":""} ready for rematch</b><small>60-second spaced repetition from your real games</small></span><span class="go">Play ›</span></button>`;
  }

  /* 2. Active 3-Game Habit Mission */
  const pctM=Math.min(100,Math.round(100*mis.count/mis.def.goal));
  h+=`<div class="r92-mis"><span class="ic">${mis.def.icon}</span><div class="m"><b>Mission: ${E_(mis.def.title)}${mis.justCompleted?" — Complete! 🎉":mis.justPassed?" (+1 clean game!)":""}</b><small>${E_(mis.def.desc)}</small><div class="r92-mbar"><i style="width:${pctM}%"></i></div></div><span class="st">${Math.min(mis.count,mis.def.goal)}/${mis.def.goal}</span></div>`;

  h+=`<div class="r92-ovgrid"><div class="r92-stack">`;

  /* 3. Scoreboard + Interactive Eval Story Card */
  h+=`<div class="r92-card hero">
    <div class="r92-toprow"><span class="r92-vs">${E_(res.label)} vs ${E_(opp||"Opponent")}${oppElo?` <small style="color:var(--r92mute);font-size:14px">(${E_(oppElo)})</small>`:""}</span><span class="r92-res ${res.code}">${res.code==="W"?"WIN":res.code==="L"?"LOSS":"DRAW"}</span></div>
    <div class="r92-meta">
      ${m.opening?`<span class="r92-tag">📖 ${E_(m.opening.split(/[:,]/)[0])}</span>`:""}
      ${lb?`<span class="r92-tag">Left book move ${Math.floor(lb.j/2)+1}</span>`:""}
      ${m.termination?`<span>${E_(m.termination)}</span>`:""}
      ${myElo?`<span>You (${E_(myElo)})</span>`:""}
    </div>
    <div class="r92-accs">
      <div class="r92-acc me"><div class="n">${ap.me!=null?Math.round(ap.me)+"%":"–"}</div>${ap.meRate?`<div class="elo">Played like ${ap.meRate}</div>`:""}<div class="lb">Your accuracy</div></div>
      <div class="r92-acc"><div class="n">${ap.opp!=null?Math.round(ap.opp)+"%":"–"}</div>${ap.oppRate?`<div class="elo">Played like ${ap.oppRate}</div>`:""}<div class="lb">${E_(opp||"Opponent")}</div></div>
    </div>
    ${gradePills?`<div class="r92-grades">${gradePills}</div>`:""}
    <div class="r92-spark" id="r92ovspark" title="Tap or drag to jump to any move">${sparkSvg(pl,getCur(),68)}</div>
    <div style="display:flex;justify-content:space-between;font-size:11px;color:var(--r92mute)"><span>Start</span><span>Tap or drag graph to inspect any move</span><span>Move ${Math.ceil(pl.length/2)}</span></div>
    ${delta?`<div class="r92-delta">
      ${delta.accDiff!=null?`<span class="r92-dp ${delta.accDiff>=0?"":"dn"}">${delta.accDiff>=0?"+":""}${delta.accDiff}% accuracy vs your ${delta.n}-game avg (${delta.avgAcc}%)</span>`:""}
      ${blunders===0?`<span class="r92-dp">✓ Zero blunders!</span>`:delta.blDiff!=null?`<span class="r92-dp ${delta.blDiff<=0?"":"dn"}">${delta.blDiff<=0?"Fewer":"More"} blunders than avg</span>`:""}
    </div>`:""}
    <div class="r92-cta-row ${biggest?"two":""}">
      <button type="button" class="r92-cta" id="r92walk">▶ Walk through ${topMis.length?topMis.length+" key moments":"the game"}</button>
      ${biggest?`<button type="button" class="r92-cta sec" id="r92playBig">⚔ Play from move ${Math.ceil((biggest.i+1)/2)}</button>`:""}
    </div>
  </div>`;

  h+=`</div><div class="r92-stack">`;

  /* 4. Key Moments + Positional Chances Timeline */
  h+=`<div class="r92-card"><h3>Key moments & chances <span class="r92-k">${topMis.length+pos.slice(0,2).length} found</span></h3><div class="r92-klist">`;
  if(topMis.length){
    topMis.forEach(x=>{
      const ply=x.i+1, p=x.p;
      const ex=window.plainChess?plainChess(p.expl||""):(p.expl||`Better: ${p.best_san||"engine choice"}`);
      h+=`<div class="r92-krow" data-jump="${ply}">${qBadgeSvg(p.cls)}<div class="tx"><b>Move ${Math.ceil(ply/2)} · ${E_(p.san)} (${E_(Q[p.cls]?Q[p.cls].n:p.cls)})</b><small>${E_(ex)}</small></div><button type="button" class="mini" data-play="${ply}">⚔ Play</button></div>`;
    });
  } else {
    h+=`<p class="r92-mute">No major mistakes in this game — crisp play!</p>`;
  }
  pos.slice(0,2).forEach(o=>{
    h+=`<div class="r92-krow" data-jump="${o.ply}"><span style="font-size:18px">${o.icon}</span><div class="tx"><b>Move ${Math.ceil(o.ply/2)} · ${E_(o.title)}</b><small>${E_(o.short)}</small></div><span style="color:var(--r92gold2);font-weight:800">›</span></div>`;
  });
  if(lb&&pl[lb.j]){
    const meLeft=lb.by===uc;
    h+=`<div class="r92-krow" data-jump="${lb.j+1}"><span style="font-size:18px">📖</span><div class="tx"><b>Move ${Math.floor(lb.j/2)+1} · ${meLeft?"You":"Opponent"} left ${E_(lb.name||"the opening")}</b><small>Usual move: ${E_((lb.usual||[]).slice(0,2).join(" or "))}</small></div><span style="color:var(--r92gold2);font-weight:800">›</span></div>`;
  }
  h+=`</div></div>`;

  /* 5. Takeaway Actions (Practise, 2-min Lesson, Opening Leak Alert, Gut Check, Story Card) */
  const work=(s&&s.work_on&&s.work_on[0])||"Check your opponent's threats and loose pieces before moving.";
  h+=`<div class="r92-card"><h3>Next step to improve</h3><p class="r92-mute" style="margin-bottom:10px">📌 ${E_(work)}</p><div class="r92-acts">`;
  if(mistakes.length){
    h+=`<button type="button" class="r92-act" id="r92goPrac"><span class="ic">🎯</span><span><b>Retry your ${mistakes.length} mistake${mistakes.length>1?"s":""}</b><small>Find the better move on the board with hints</small></span><span class="ar">›</span></button>`;
  }
  if(biggest&&window.CRLearn60){
    h+=`<button type="button" class="r92-act" id="r92goLrn"><span class="ic">📘</span><span><b>2-min lesson from your biggest mistake</b><small>30s breakdown, matching puzzles & a rule to keep</small></span><span class="ar">›</span></button>`;
  }
  if(leak&&leak.gids.length>=2){
    h+=`<button type="button" class="r92-act" id="r92goLeak"><span class="ic">🧭</span><span><b>Opening leak: ${E_(leak.name)} (${leak.gids.length}×)</b><small>You left book around move ${leak.move} repeatedly — drill this line</small></span><span class="ar">›</span></button>`;
  }
  if(gutGames.length){
    h+=`<button type="button" class="r92-act" id="r92goGut"><span class="ic">🫀</span><span><b>Gut check: ${gutGames.length} feeling${gutGames.length>1?"s":""} tagged</b><small>See how often your instinct matched the engine</small></span><span class="ar">›</span></button>`;
  }
  h+=`</div><div class="r92-wrapup" style="margin-top:10px">
    <button type="button" class="r92-cta ghost" id="r92story">📸 Share Story Card</button>
    <button type="button" class="r92-cta ${isDone?"ghost":"sec"}" id="r92finish">${isDone?"✓ Review saved (+25 XP)":"✓ Finish review (+25 XP)"}</button>
    ${nextG?`<button type="button" class="r92-cta" id="r92nextG">Next unreviewed game ›</button>`:""}
  </div></div>`;

  h+=`</div></div></div>`;
  el.innerHTML=h;

  /* wire Overview events */
  const dg=$("r92dueGo"); if(dg) dg.onclick=()=>{ practMode="rematch"; if(window.CRRev59) CRRev59.setTab("prac"); };
  wireScrub($("r92ovspark"),pl.length,ply=>{ if(window.CRRev59) CRRev59.setTab("moves"); if(typeof go==="function") go(ply,true); });
  $("r92walk").onclick=()=>{
    if(window.CRRev59) CRRev59.setTab("moves");
    if(topMis.length){
      if(typeof go==="function") go(topMis[0].i+1,true);
      if(window.V42&&V42.toast) V42.toast(`Key moment 1 of ${topMis.length} — tap Next Key Move to continue`);
    } else if(typeof go==="function"){
      go(1,true);
    }
  };
  const pb=$("r92playBig");
  if(pb&&biggest) pb.onclick=()=>playFromPly(biggest.i+1,true);
  el.querySelectorAll("[data-jump]").forEach(row=>row.onclick=e=>{
    if(e.target.closest("[data-play]")) return;
    if(window.CRRev59) CRRev59.setTab("moves");
    if(typeof go==="function") go(+row.dataset.jump,true);
  });
  el.querySelectorAll("[data-play]").forEach(btn=>btn.onclick=e=>{
    e.stopPropagation();
    playFromPly(+btn.dataset.play,true);
  });
  const gp=$("r92goPrac"); if(gp) gp.onclick=()=>{ practMode="game"; if(window.CRRev59) CRRev59.setTab("prac"); };
  const gl=$("r92goLrn"); if(gl) gl.onclick=()=>{ try{ CRLearn60.open(); }catch(e){} };
  const gk=$("r92goLeak"); if(gk) gk.onclick=()=>{ try{ if(window.CROpenings) CROpenings.open(leak.name); }catch(e){} };
  const gg=$("r92goGut"); if(gg) gg.onclick=()=>{ try{ if(window.CRGut65) CRGut65.open(); }catch(e){} };
  $("r92story").onclick=openStoryModal;
  $("r92finish").onclick=()=>completeReview();
  const ng=$("r92nextG");
  if(ng&&nextG) ng.onclick=()=>{
    if(window.ReviewApp){ const pi=$("pgnIn"); if(pi) pi.value=nextG.pgn; if(window.CRSync) CRSync.seen(nextG.url); ReviewApp.analyze(nextG.pgn); }
  };
}

function playFromPly(ply,beforeMove){
  const pl=getP(), d=getData(), uc=getUC();
  const p=pl[ply-1];
  const fen=p?(beforeMove?p.fen_before:p.fen):(d&&d.start_fen);
  if(!fen) return;
  const lbl=p?`${beforeMove?"before":"after"} move ${Math.ceil(ply/2)} (${p.san})`:"from the start";
  if(window.Trainer&&Trainer.open) Trainer.open("play",{fen,me:uc,from:`Playing out ${lbl}.`,back:true});
  else if(typeof playItOut==="function") playItOut();
}

function completeReview(){
  const gid=currentGid(), hub=loadHub();
  const first=!hub.completed[gid];
  hub.completed[gid]=Date.now();
  saveHub(hub);
  markGameReviewed(gid);
  if(first) awardDailyActivity("rev");
  const wk=weekReviewedCount();
  if(window.V42&&V42.toast) V42.toast(first?`Review complete! +25 XP · ${wk}/${WEEK_GOAL} games this week`:`Saved · ${wk}/${WEEK_GOAL} games this week`);
  syncHeader();
  renderOverview();
}

/* ================= Phase 1+2: Moves Tab Inspector & Board Badges ================= */
function ensureMovesChrome(){
  const bc=document.querySelector("section.main .boardcol");
  const side=document.querySelector("section.main .side");
  if(!bc||!side) return false;
  if(!$("r92strip")){
    const pbot=$("pbot");
    const stripHtml=`<div id="r92strip" title="Tap or drag to scrub moves"></div>
      <div id="r92nav">
        <button type="button" id="r92first" aria-label="First move" title="First">⏮</button>
        <button type="button" id="r92prev" aria-label="Previous move" title="Previous">‹</button>
        <button type="button" class="nk" id="r92nk">⏭ Next Key Move</button>
        <button type="button" id="r92next" aria-label="Next move" title="Next">›</button>
        <button type="button" id="r92voice" aria-label="Voice coach" title="Toggle voice">🔊</button>
        <button type="button" id="r92flip" aria-label="Last move" title="Last move">⏭</button>
      </div>`;
    if(pbot) pbot.insertAdjacentHTML("afterend",stripHtml);
    else bc.insertAdjacentHTML("beforeend",stripHtml);
    $("r92first").onclick=()=>{ const b=$("bFirst"); if(b) b.click(); };
    $("r92prev").onclick=()=>{ const b=$("bPrev"); if(b) b.click(); };
    $("r92next").onclick=()=>{ const b=$("bNext"); if(b) b.click(); };
    $("r92flip").onclick=()=>{ const b=$("bLast"); if(b) b.click(); };
    $("r92nk").onclick=()=>{
      const ks=keyMoments(getP()), c=getCur();
      const nx=ks.find(x=>x>c);
      if(nx!=null&&typeof go==="function") go(nx,false);
      else if(ks.length&&typeof go==="function") go(ks[0],false);
    };
    $("r92voice").onclick=()=>{ const v=$("t16V"); if(v) v.click(); syncVoiceBtn(); };
  }
  if(!$("r92coach")){
    side.insertAdjacentHTML("afterbegin",`
      <div id="r92coach" aria-live="polite"></div>
      <div id="r92dtabs" role="tablist">
        <button type="button" data-d="coach" class="on">🧑‍🏫 Coach</button>
        <button type="button" data-d="moves">📜 Moves</button>
        <button type="button" data-d="engine">🧠 Engine</button>
        <button type="button" data-d="tools">🧰 Tools</button>
      </div>`);
    $("r92dtabs").querySelectorAll("button").forEach(b=>b.onclick=()=>setDrawerTab(b.dataset.d));
    side.insertAdjacentHTML("beforeend",`<div id="r92xtools" class="r92-card" data-r92p="tools" style="display:grid;gap:8px">
      <div class="r92-k">Quick utilities</div>
      <div style="display:flex;flex-wrap:wrap;gap:6px">
        <button type="button" class="r92-pill gold" id="r92tStory">📸 Share Story Card</button>
        <button type="button" class="r92-pill" id="r92tGut">🫀 Gut Check Stats</button>
        <button type="button" class="r92-pill" id="r92tSet">⚙ 3D & Settings</button>
      </div>
    </div>`);
    $("r92tStory").onclick=openStoryModal;
    $("r92tGut").onclick=()=>{ try{ if(window.CRGut65) CRGut65.open(); }catch(e){} };
    $("r92tSet").onclick=()=>{ try{ if(window.CRHome) CRHome.setMode("set",true); }catch(e){} };
    setDrawerTab(drawerTab);
  }
  /* assign every child of .side to its drawer pane */
  [...side.children].forEach(el=>{
    if(el.id==="r92coach"||el.id==="r92dtabs"||el.id==="trybar") return;
    const id=el.id||"", cl=String(el.className||"");
    let p="coach";
    if(/movelist/.test(cl)||id==="v42rp") p="moves";
    else if(["eng16","ex16","heat16p"].includes(id)) p="engine";
    else if(["tools16","share16","voice16","r92xtools","cr67set","cr67feel"].includes(id)) p="tools";
    if(el.dataset.r92p!==p) el.dataset.r92p=p;
  });
  return true;
}

function syncVoiceBtn(){
  const vb=$("r92voice"), t16v=$("t16V");
  if(!vb) return;
  const on=!!(t16v&&t16v.classList.contains("on"));
  vb.classList.toggle("on",on);
  vb.textContent=on?"🔊":"🔇";
}

function drawOnBoardBadge(){
  if(getTryS()) return;
  const svg=$("board"), pl=getP(), i=getCur(), uc=getUC();
  if(!svg||!i||!pl[i-1]) return;
  const p=pl[i-1], sq=(p.uci||"").slice(2,4);
  svg.querySelectorAll(".r92-qov").forEach(n=>n.remove());
  if(p.cls&&sq){
    svg.insertAdjacentHTML("beforeend",boardBadgeSvg(p.cls,sq,uc));
    svg.querySelectorAll("text.crd").forEach(t=>svg.appendChild(t));
  }
}

function renderMovesInspector(){
  if(!B.classList.contains("hs-review")) return;
  if(!ensureMovesChrome()) return;
  const pl=getP(), i=getCur(), uc=getUC(), m=getM();
  const strip=$("r92strip");
  if(strip&&pl.length){
    if(strip.dataset.n!==String(pl.length)){
      strip.dataset.n=String(pl.length);
      strip.innerHTML=sparkSvg(pl,i,34,"r92ssvg");
      delete strip.dataset.r92sc;
      wireScrub(strip,pl.length,ply=>{ if(typeof go==="function") go(ply,false); });
    } else {
      const ln=strip.querySelector(".r92-curline");
      if(ln){ const x=(i/Math.max(1,pl.length))*600; ln.setAttribute("x1",x.toFixed(1)); ln.setAttribute("x2",x.toFixed(1)); }
    }
  }
  /* transport button states */
  const ks=keyMoments(pl), nx=ks.find(x=>x>i);
  if($("r92first")) $("r92first").disabled=i<=0;
  if($("r92prev")) $("r92prev").disabled=i<=0;
  if($("r92next")) $("r92next").disabled=i>=pl.length;
  if($("r92flip")) $("r92flip").disabled=i>=pl.length;
  const nk=$("r92nk");
  if(nk) nk.textContent=nx!=null?`⏭ Next Key (m.${Math.ceil(nx/2)})`:"↺ First Key Move";
  syncVoiceBtn();

  /* coach card */
  const c=$("r92coach"); if(!c) return;
  if(i===0||!pl[i-1]){
    c.innerHTML=`<div class="chd"><span style="font-size:20px">♟</span><b>Start position</b></div>
      <p class="ex">Tap <b>Next Key Move</b> to jump straight to the moments that decided this game, or scrub the evaluation bar above.</p>
      <div class="qacts"><button type="button" class="try" id="r92cStart">▶ First move</button><button type="button" id="r92cPlay">⚔ Play from start</button></div>`;
    $("r92cStart").onclick=()=>{ if(typeof go==="function") go(1,false); };
    $("r92cPlay").onclick=()=>playFromPly(0,false);
    return;
  }
  const p=pl[i-1];
  const st58=window.CRRev58&&CRRev58._st?CRRev58._st():{MAT:[],LB:null};
  const mat=st58.MAT?st58.MAT[i-1]:null;
  const lb=st58.LB&&st58.LB.j===i-1?st58.LB:null;
  const posTip=getPositional().find(x=>x.ply===i);
  const exRaw=p.expl||(p.user?"":"Opponent move.");
  const ex=window.plainChess?plainChess(exRaw):exRaw;
  const gid=currentGid();
  const curFeel=p.user&&window.CRGut65&&CRGut65._all?(CRGut65._all().find(x=>x.gid===gid&&x.ply===i)||{}).feel:null;

  c.innerHTML=`
    <div class="chd">
      ${qBadgeSvg(p.cls)}
      <b>${E_(moveWords(p))}</b>
      ${mat!=null?`<span class="mat ${mat>0?"up":mat<0?"dn":""}" title="Material balance">${mat>0?"+"+mat:mat===0?"=":mat}</span>`:""}
    </div>
    <p class="ex">${E_(ex)}${p.spent?` <span style="color:var(--r92mute)">· ⏱ ${E_(p.spent)}</span>`:""}</p>
    ${lb?`<div class="pos">📖 Left ${E_(lb.name||"the opening")} — usual: <b>${E_((lb.usual||[]).slice(0,2).join(" or "))}</b></div>`:""}
    ${posTip?`<div class="pos">${posTip.icon} <b>${E_(posTip.title)}:</b> ${E_(posTip.short)}</div>`:""}
    <div class="qacts">
      ${p.line?`<button type="button" class="try" id="r92cTry">▶ Try ${E_(p.best_san||"better")}</button>`:""}
      ${p.punish?`<button type="button" class="try" id="r92cPun">▶ Punish (${E_(p.punish.steps[0].san)})</button>`:""}
      <button type="button" id="r92cPlay">⚔ Play from here</button>
      ${window.CRAsk59?`<button type="button" id="r92cAsk">💬 Ask AI Coach</button>`:""}
    </div>
    ${p.user&&window.CRGut65?`<div class="feel"><span>How did it feel?</span>
      ${[["conf","😎 Confident"],["guess","🤔 Guessing"],["panic","😰 Panicking"]].map(([k,t])=>`<button type="button" data-f="${k}" class="${curFeel===k?"on":""}">${t}</button>`).join("")}
    </div>`:""}`;

  const ct=$("r92cTry"); if(ct) ct.onclick=()=>{ if(typeof startTry==="function") startTry(i,"better"); };
  const cp=$("r92cPun"); if(cp) cp.onclick=()=>{ if(typeof startTry==="function") startTry(i,"punish"); };
  $("r92cPlay").onclick=()=>playFromPly(i,BAD_CLS.has(p.cls));
  const ca=$("r92cAsk");
  if(ca) ca.onclick=()=>askCoachAboutMove(p,i,m);
  c.querySelectorAll("[data-f]").forEach(b=>b.onclick=()=>{
    const opp=p.color==="w"?(m&&m.black):(m&&m.white);
    CRGut65.setTag({gid,ply:i,feel:b.dataset.f,fen:p.fen_before,uci:p.uci,side:p.color,cls:p.cls,src:"review",opp:opp||"opponent"});
    renderMovesInspector();
  });
}

function askCoachAboutMove(p,ply,m){
  if(!window.CRAsk59) return;
  CRAsk59.open("chat");
  setTimeout(()=>{
    const inp=$("ac59in");
    if(inp){
      const mv=Math.ceil(ply/2);
      const q=BAD_CLS.has(p.cls)
        ? `On move ${mv} I played ${p.san}${p.best_san?` instead of ${p.best_san}`:""} (${p.cls}). Why was my idea wrong and what plan should I have looked for?`
        : `On move ${mv} (${p.san}), what is the main strategic plan for my side in this position?`;
      inp.value=q;
      inp.dispatchEvent(new Event("input"));
      inp.focus();
    }
  },80);
}

/* ================= Phase 2: Deep Stats Positional Enhancement ================= */
function enhanceDeepStats(){
  const s=$("summary"); if(!s) return;
  s.classList.remove("r86cut");
  const pos=getPositional();
  const old=$("r92posCard"); if(old) old.remove();
  if(pos.length){
    const div=document.createElement("div");
    div.id="r92posCard"; div.className="r92-poscard";
    div.innerHTML=`<h3>🧭 Positional chances spotted (${pos.length})</h3><div class="r92-klist">${pos.map(o=>`<div class="r92-krow" data-pjump="${o.ply}"><span style="font-size:18px">${o.icon}</span><div class="tx"><b>Move ${Math.ceil(o.ply/2)} · ${E_(o.title)}</b><small>${E_(o.short)}</small></div><span style="color:var(--r92gold2);font-weight:800">Show ›</span></div>`).join("")}</div>`;
    s.appendChild(div);
    div.querySelectorAll("[data-pjump]").forEach(r=>r.onclick=()=>{
      if(window.CRRev59) CRRev59.setTab("moves");
      if(typeof go==="function") go(+r.dataset.pjump,true);
    });
  }
}

/* ================= Phase 2+3: Upgraded Practise & Unified Rematch Deck ================= */
let practMode="game", PR={i:0,hint:false,solved:false,done:{}};
function renderPractise(){
  const el=$("rv59pr"); if(!el) return;
  const gList=gameMistakes();
  const rList=dueRematches();
  if(practMode==="game"&&!gList.length&&rList.length) practMode="rematch";

  let h=`<div class="r92-pseg">
    <button type="button" data-pm="game" class="${practMode==="game"?"on":""}">This game (${gList.length})</button>
    <button type="button" data-pm="rematch" class="${practMode==="rematch"?"on":""}">🔥 Due Rematches (${rList.length})</button>
  </div>`;

  if(practMode==="game"){
    if(!gList.length){
      h+=`<div class="r92-pcard"><h3>No mistakes to retry 🎉</h3><p class="r92-mute">You played cleanly with zero blunders, mistakes, or missed wins.</p>${rList.length?`<button type="button" class="r92-cta" id="r92swRm">🔥 Play ${rList.length} due rematches</button>`:""}</div>`;
      el.innerHTML=h; wirePractTabs(el);
      const sw=$("r92swRm"); if(sw) sw.onclick=()=>{ practMode="rematch"; PR={i:0,hint:false,solved:false,done:{}}; renderPractise(); };
      return;
    }
    PR.i=Math.max(0,Math.min(gList.length-1,PR.i));
    const item=gList[PR.i], p=item.p, uc=getUC(), mv=Math.ceil((item.i+1)/2), solvedN=Object.keys(PR.done).length;
    h+=`<div class="r92-pcard">
      <div class="r92-toprow"><b>Mistake ${PR.i+1} of ${gList.length} · Move ${mv}</b><span class="r92-tag">Solved ${solvedN}/${gList.length}</span></div>
      <p class="r92-mute" style="margin:0">In the game you played <b>${E_(p.san)}</b>. Find a better move on the board.</p>
      <div class="r92-pbd" id="r92pbd"></div>
      <div class="r92-pmsg" id="r92pmsg"></div>
      <div class="r92-prow">
        <button type="button" id="r92pprev" ${PR.i?"":"disabled"}>‹ Back</button>
        <button type="button" id="r92phint">💡 Hint</button>
        <button type="button" id="r92pans">👁 Answer</button>
        <button type="button" class="pri" id="r92pnext">${PR.i<gList.length-1?"Next ›":"Finish ✓"}</button>
      </div>
    </div>`;
    el.innerHTML=h; wirePractTabs(el);
    mountPractBoard(p.fen_before,uc,p.best_uci,p.best_san,p.uci,p.expl,ok=>{
      if(ok){ PR.done[item.i]=1; recordRematch(currentGid()+"#"+(item.i+1),!PR.hint); }
    },()=>{
      if(PR.i<gList.length-1){ PR.i++; PR.hint=false; PR.solved=false; renderPractise(); }
      else { awardDailyActivity("puz"); completeReview(); if(window.CRRev59) CRRev59.setTab("sum"); }
    });
    return;
  }

  /* Rematch Deck (Spaced Repetition 1/3/7 days) */
  if(!rList.length){
    h+=`<div class="r92-pcard"><h3>All caught up! ✨</h3><p class="r92-mute">Every mistake you review is scheduled to come back in 1, 3, and 7 days so the pattern sticks permanently.</p>${gList.length?`<button type="button" class="r92-cta sec" id="r92swGm">Practise this game's mistakes</button>`:""}</div>`;
    el.innerHTML=h; wirePractTabs(el);
    const sw=$("r92swGm"); if(sw) sw.onclick=()=>{ practMode="game"; PR={i:0,hint:false,solved:false,done:{}}; renderPractise(); };
    return;
  }
  PR.i=Math.max(0,Math.min(rList.length-1,PR.i));
  const x=rList[PR.i], turn=(x.fen||"").split(" ")[1]||"w";
  const gapLbl=["1-day","3-day","7-day"][Math.min(2,x.step||0)];
  h+=`<div class="r92-pcard">
    <div class="r92-toprow"><b>Rematch ${PR.i+1} of ${rList.length} · vs ${E_(x.vs||"opponent")}</b><span class="r92-tag">${gapLbl} review</span></div>
    <p class="r92-mute" style="margin:0">In that game you played <b>${E_(x.played)}</b>. Find the stronger move.</p>
    <div class="r92-pbd" id="r92pbd"></div>
    <div class="r92-pmsg" id="r92pmsg"></div>
    <div class="r92-prow">
      <button type="button" id="r92pprev" ${PR.i?"":"disabled"}>‹ Back</button>
      <button type="button" id="r92phint">💡 Hint</button>
      <button type="button" id="r92pans">👁 Answer</button>
      <button type="button" class="pri" id="r92pnext">${PR.i<rList.length-1?"Next ›":"Done ✓"}</button>
    </div>
  </div>`;
  el.innerHTML=h; wirePractTabs(el);
  mountPractBoard(x.fen,turn,x.best,x.bestSan,"",x.expl,ok=>{
    recordRematch(x.id,ok&&!PR.hint);
    if(ok) awardDailyActivity("puz");
  },()=>{
    if(PR.i<rList.length-1){ PR.i++; PR.hint=false; PR.solved=false; renderPractise(); }
    else { if(window.V42&&V42.toast) V42.toast("Rematch deck cleared! +10 XP"); PR={i:0,hint:false,solved:false,done:{}}; renderPractise(); syncHeader(); }
  });
}

function wirePractTabs(el){
  el.querySelectorAll("[data-pm]").forEach(b=>b.onclick=()=>{
    practMode=b.dataset.pm; PR={i:0,hint:false,solved:false,done:{}}; renderPractise();
  });
}

function mountPractBoard(fen,orient,bestUci,bestSan,playedUci,expl,onResult,onNext){
  const C=Chess(), host=$("r92pbd");
  if(!C||!host||!window.CR52||!CR52.board) return;
  let g; try{ g=new C(fen); }catch(e){ return; }
  const turn=g.turn();
  const bd=CR52.board(host,sq=>tap(sq));
  bd.orient=orient||turn;
  let sel=null, arrows=[], hl=[];
  const msg=(t,cls)=>{ const m=$("r92pmsg"); if(m){ m.className="r92-pmsg "+(cls||""); m.innerHTML=t; } };
  const draw=()=>bd.draw(g.fen(),{hl,arrows,dots:sel?g.moves({square:sel,verbose:true}).map(m=>m.to):[]});
  const best4=(bestUci||"").slice(0,4), played4=(playedUci||"").slice(0,4);
  function tap(sq){
    if(PR.solved) return;
    if(sel&&sel!==sq){
      const ms=g.moves({square:sel,verbose:true}).filter(m=>m.to===sq);
      if(ms.length){
        const u=sel+sq; sel=null;
        if(u===best4){
          PR.solved=true;
          g.move({from:u.slice(0,2),to:u.slice(2,4),promotion:bestUci[4]||"q"});
          hl=[{sq:u.slice(0,2),c:"#81b64c",o:.45},{sq:u.slice(2,4),c:"#81b64c",o:.6}];
          arrows=[{u:best4,c:"green"}];
          msg(`✅ Great find! <b>${E_(bestSan||best4)}</b> is the strongest move.${expl?" "+E_(window.plainChess?plainChess(expl):expl):""}`,"ok");
          onResult(true);
          draw();
          return;
        }
        if(played4&&u===played4){
          hl=[{sq:u.slice(0,2),c:"#e8453c",o:.45},{sq:u.slice(2,4),c:"#e8453c",o:.55}];
          msg("That's the move you played in the game — look for a stronger candidate.","no");
          draw(); return;
        }
        /* check if it's an immediate checkmate (always valid!) */
        const g2=new C(g.fen()); const m2=g2.move({from:u.slice(0,2),to:u.slice(2,4),promotion:"q"});
        if(m2&&g2.isCheckmate()){
          PR.solved=true; g=g2;
          hl=[{sq:u.slice(0,2),c:"#81b64c",o:.45},{sq:u.slice(2,4),c:"#81b64c",o:.6}];
          msg(`✅ Checkmate with <b>${E_(m2.san)}</b>!`,"ok");
          onResult(true); draw(); return;
        }
        hl=[{sq:u.slice(0,2),c:"#e8453c",o:.45},{sq:u.slice(2,4),c:"#e8453c",o:.55}];
        msg("Not quite — check forcing moves (checks, captures, threats), or tap 💡 Hint.","no");
        draw(); return;
      }
    }
    const pc=g.get(sq);
    sel=pc&&pc.color===turn?sq:null;
    hl=sel?[{sq:sel,c:"#d8b25a",o:.55}]:[];
    draw();
  }
  $("r92phint").onclick=()=>{
    PR.hint=true;
    if(best4){ hl=[{sq:best4.slice(0,2),c:"#f0c13a",o:.65}]; msg("Hint: look closely at the highlighted piece.",""); draw(); }
  };
  $("r92pans").onclick=()=>{
    PR.solved=true;
    if(best4) arrows=[{u:best4,c:"green"}];
    msg(`The best move was <b>${E_(bestSan||best4)}</b>. Scheduled to come back tomorrow.`,"");
    onResult(false); draw();
  };
  $("r92pprev").onclick=()=>{ PR.i=Math.max(0,PR.i-1); PR.hint=false; PR.solved=false; renderPractise(); };
  $("r92pnext").onclick=onNext;
  draw();
}

/* ================= Phase 3: Shareable "Game Story" PNG Card ================= */
function buildStoryCanvas(){
  const m=getM(), pl=getP(), s=getS(), uc=getUC();
  if(!m||!pl.length) return null;
  const W=900, H=1120;
  const cv=document.createElement("canvas"); cv.width=W; cv.height=H;
  const ctx=cv.getContext("2d");
  /* background gradient */
  const bg=ctx.createLinearGradient(0,0,W,H);
  bg.addColorStop(0,"#1c170f"); bg.addColorStop(0.55,"#0f0d0a"); bg.addColorStop(1,"#090806");
  ctx.fillStyle=bg; ctx.fillRect(0,0,W,H);
  /* gold frame */
  ctx.strokeStyle="#5a4a2a"; ctx.lineWidth=3;
  ctx.strokeRect(28,28,W-56,H-56);
  /* brand kicker */
  ctx.fillStyle="#d8b25a"; ctx.font="bold 22px system-ui,sans-serif";
  ctx.fillText("THE ULTIMATE CHESS APP · GAME STORY",64,86);
  /* result + opponent */
  const res=resultOf(m,uc), opp=uc==="w"?m.black:m.white, ap=accuracyPair(s,uc);
  ctx.fillStyle="#f6f0e2"; ctx.font="bold 50px Georgia,serif";
  ctx.fillText(`${res.label} vs ${String(opp||"Opponent").slice(0,20)}`,64,158);
  ctx.fillStyle="#a49c8a"; ctx.font="24px system-ui,sans-serif";
  ctx.fillText([m.opening?m.opening.split(/[:,]/)[0]:"",m.date||"",`${Math.ceil(pl.length/2)} moves`].filter(Boolean).join(" · "),64,202);
  /* accuracy boxes */
  const drawBox=(x,y,w,h,val,sub,gold)=>{
    ctx.fillStyle="#181510"; ctx.fillRect(x,y,w,h);
    ctx.strokeStyle=gold?"#d8b25a":"#2c271e"; ctx.lineWidth=2; ctx.strokeRect(x,y,w,h);
    ctx.fillStyle="#f6f0e2"; ctx.font="bold 62px system-ui,sans-serif"; ctx.fillText(val,x+28,y+84);
    ctx.fillStyle=gold?"#f1d48a":"#a49c8a"; ctx.font="bold 22px system-ui,sans-serif"; ctx.fillText(sub,x+28,y+122);
  };
  drawBox(64,236,374,148,ap.me!=null?Math.round(ap.me)+"%":"–",`YOUR ACCURACY${ap.meRate?` · ~${ap.meRate}`:""}`,true);
  drawBox(462,236,374,148,ap.opp!=null?Math.round(ap.opp)+"%":"–",`${String(opp||"OPPONENT").slice(0,14).toUpperCase()}${ap.oppRate?` · ~${ap.oppRate}`:""}`,false);
  /* eval graph */
  const gx=64, gy=418, gw=772, gh=170;
  ctx.fillStyle="#3a3631"; ctx.fillRect(gx,gy,gw,gh);
  ctx.beginPath(); ctx.moveTo(gx,gy+gh);
  const n=Math.max(1,pl.length);
  ctx.lineTo(gx,gy+gh*(1-winWOf(pl[0].eval_before)/100));
  pl.forEach((p,i)=>ctx.lineTo(gx+((i+1)/n)*gw,gy+gh*(1-winWOf(p.eval)/100)));
  ctx.lineTo(gx+gw,gy+gh); ctx.closePath();
  ctx.fillStyle="#f3f1ea"; ctx.fill();
  ctx.strokeStyle="#8a8478"; ctx.setLineDash([6,6]); ctx.beginPath(); ctx.moveTo(gx,gy+gh/2); ctx.lineTo(gx+gw,gy+gh/2); ctx.stroke(); ctx.setLineDash([]);
  pl.forEach((p,i)=>{
    if(!KEY_CLS.has(p.cls)||!p.user) return;
    const cx=gx+((i+1)/n)*gw, cy=gy+gh*(1-winWOf(p.eval)/100);
    ctx.beginPath(); ctx.arc(cx,cy,7,0,Math.PI*2); ctx.fillStyle=(Q[p.cls]&&Q[p.cls].c)||"#d8b25a"; ctx.fill();
    ctx.strokeStyle="#0b0a08"; ctx.lineWidth=2; ctx.stroke();
  });
  ctx.strokeStyle="#5a4a2a"; ctx.lineWidth=2; ctx.strokeRect(gx,gy,gw,gh);
  /* move grade breakdown pills */
  const cnt={}; pl.forEach(p=>{ if(p.user) cnt[p.cls]=(cnt[p.cls]||0)+1; });
  const grades=[["brilliant","!!"],["great","!"],["best","Best"],["inaccuracy","?!"],["mistake","?"],["miss","Miss"],["blunder","??"]];
  let px=64, py=636;
  ctx.font="bold 22px system-ui,sans-serif";
  grades.forEach(([k,lb])=>{
    const v=cnt[k]||0; if(!v) return;
    const txt=`${lb} ${v}`; const tw=ctx.measureText(txt).width+36;
    if(px+tw>W-64){ px=64; py+=54; }
    ctx.fillStyle="#1c1914"; ctx.fillRect(px,py-30,tw,42);
    ctx.fillStyle=Q[k].c; ctx.fillRect(px,py-30,8,42);
    ctx.fillStyle="#ece6d6"; ctx.fillText(txt,px+20,py-1);
    px+=tw+12;
  });
  /* key moment / takeaway card */
  const work=(s&&s.work_on&&s.work_on[0])||"Keep checking checks, captures, and threats before every move.";
  ctx.fillStyle="#181510"; ctx.fillRect(64,736,772,240);
  ctx.strokeStyle="#4a3f28"; ctx.lineWidth=2; ctx.strokeRect(64,736,772,240);
  ctx.fillStyle="#d8b25a"; ctx.font="bold 22px system-ui,sans-serif";
  ctx.fillText("COACH TAKEAWAY",96,784);
  ctx.fillStyle="#f6f0e2"; ctx.font="28px Georgia,serif";
  wrapText(ctx,work,96,834,708,38);
  /* footer */
  ctx.fillStyle="#a49c8a"; ctx.font="20px system-ui,sans-serif";
  ctx.fillText(`Analysed offline with Stockfish · ${weekReviewedCount()}/${WEEK_GOAL} weekly review goal`,64,1048);
  return cv;
}
function wrapText(ctx,text,x,y,maxW,lh){
  const words=String(text||"").split(/\s+/); let line="", cy=y;
  for(const w of words){
    const t=line?line+" "+w:w;
    if(ctx.measureText(t).width>maxW&&line){ ctx.fillText(line,x,cy); line=w; cy+=lh; if(cy>y+lh*3) break; }
    else line=t;
  }
  if(line) ctx.fillText(line,x,cy);
}
function openStoryModal(){
  const cv=buildStoryCanvas(); if(!cv) return;
  closeModal();
  const url=cv.toDataURL("image/png");
  const d=document.createElement("div"); d.className="r92-modal"; d.id="r92modal";
  d.innerHTML=`<div class="r92-sheet" role="dialog" aria-label="Share Game Story Card">
    <div class="r92-shd"><b>📸 Game Story Card</b><button type="button" id="r92mx" aria-label="Close">✕</button></div>
    <img class="r92-story-img" src="${url}" alt="Game Story summary card">
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
      <button type="button" class="r92-cta" id="r92sShare">📤 Share / Save PNG</button>
      <button type="button" class="r92-cta sec" id="r92sDl">⬇ Download</button>
    </div>
  </div>`;
  document.body.appendChild(d);
  d.onclick=e=>{ if(e.target===d) closeModal(); };
  $("r92mx").onclick=closeModal;
  const m=getM(), fname=`${((m&&m.white)||"game").replace(/\W+/g,"_")}-vs-${((m&&m.black)||"opp").replace(/\W+/g,"_")}-story.png`;
  $("r92sDl").onclick=()=>{ const a=document.createElement("a"); a.href=url; a.download=fname; a.click(); };
  $("r92sShare").onclick=()=>{
    cv.toBlob(async blob=>{
      if(!blob) return;
      try{
        const f=new File([blob],fname,{type:"image/png"});
        if(navigator.canShare&&navigator.canShare({files:[f]})){ await navigator.share({files:[f],title:"My Chess Game Story"}); return; }
      }catch(e){}
      const a=document.createElement("a"); a.href=url; a.download=fname; a.click();
      if(window.V42&&V42.toast) V42.toast("Game Story PNG saved!");
    },"image/png");
  };
}

/* ================= hooks into existing Review lifecycle ================= */
function onGameLoaded(){
  POS_KEY=""; PR={i:0,hint:false,solved:false,done:{}};
  const gid=currentGid(), m=getM(), pl=getP(), uc=getUC();
  if(gid&&pl.length&&!/example|sample|demo/i.test(gid)){
    enrollMistakes(gid,m,pl,uc);
  }
  syncHeader();
  renderOverview();
  enhanceDeepStats();
  renderMovesInspector();
  drawOnBoardBadge();
}

function wireHooks(){
  if(typeof window.buildSummary==="function"&&!window.buildSummary.__r92){
    const _bs=window.buildSummary;
    const f=function(){ const r=_bs.apply(this,arguments); try{ onGameLoaded(); }catch(e){ console.warn("r92 buildSummary",e); } return r; };
    f.__r92=1; window.buildSummary=f; try{ buildSummary=f; }catch(e){}
  }
  if(typeof window.show==="function"&&!window.show.__r92){
    const _sh=window.show;
    const f=function(){ const r=_sh.apply(this,arguments); try{ drawOnBoardBadge(); renderMovesInspector(); }catch(e){ console.warn("r92 show",e); } return r; };
    f.__r92=1; window.show=f; try{ show=f; }catch(e){}
  }
  if(window.CRRev59&&typeof CRRev59.setTab==="function"&&!CRRev59.setTab.__r92){
    const _st=CRRev59.setTab;
    const f=function(t){
      const r=_st.apply(this,arguments);
      try{
        syncHeader();
        if(t==="sum") renderOverview();
        if(t==="moves"){ renderMovesInspector(); drawOnBoardBadge(); }
        if(t==="phases") enhanceDeepStats();
        if(t==="prac") renderPractise();
      }catch(e){ console.warn("r92 setTab",e); }
      return r;
    };
    f.__r92=1; CRRev59.setTab=f;
    /* re-bind existing tab bar buttons so they call the wrapped setTab */
    const bar=document.querySelector("#rv59 .rv59bar");
    if(bar) bar.querySelectorAll("[data-t]").forEach(b=>{ b.onclick=()=>CRRev59.setTab(b.dataset.t); });
  }
}

function boot(){
  injectCss();
  wireHooks();
  syncHeader();
  if(typeof MutationObserver!=="undefined"){
    const sched=()=>{ if(moRaf) return; moRaf=requestAnimationFrame(()=>{ moRaf=0; wireHooks(); syncHeader(); }); };
    const mo=new MutationObserver(sched);
    mo.observe(B,{attributes:true,attributeFilter:["class"]});
    const ps=$("paste"), pt=$("pat");
    if(ps) mo.observe(ps,{attributes:true,attributeFilter:["class"]});
    if(pt) mo.observe(pt,{attributes:true,attributeFilter:["class"]});
  }
  setInterval(()=>{ wireHooks(); syncHeader(); },1000);
}

window.CRRev92={
  boot, syncHeader, renderOverview, renderMovesInspector, renderPractise, openGameSheet, openStoryModal,
  setDrawerTab, backToGame, completeReview,
  /* pure helpers exported for tests */
  _detectPositional:detectPositional, _gameRating:gameRating, _keyMoments:keyMoments,
  _enrollMistakes:enrollMistakes, _dueRematches:dueRematches, _recordRematch:recordRematch,
  _updateMission:updateMission, _trackOpeningLeak:trackOpeningLeak, _weekReviewedCount:weekReviewedCount,
  _markGameReviewed:markGameReviewed
};

if(typeof document!=="undefined"){
  if(document.readyState==="loading") document.addEventListener("DOMContentLoaded",boot);
  else boot();
}
})();
