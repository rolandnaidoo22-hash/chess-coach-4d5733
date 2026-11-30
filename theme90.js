/* v90: every screen in the same black and gold as the v89 home screen.
   One small file, loaded early in <head>. It does three things and adds no images, fonts or network requests:
   1. sets the shared colour variables (--bg, --card, --ink, --mute, --line, --accent) to the home palette;
   2. walks each stylesheet once (and each new <style> a screen adds later) and turns light surfaces dark, dark text light,
      and the old blue / green action colour into gold. Board squares, pieces, eval bars and move-quality colours are left alone;
   3. does the same for inline style="" on elements that screens add, so cards built in JS match too.
   Off switch for testing: localStorage "cr90.off" = "1". */
(function(){
"use strict"; if(window.CR90) return;
let off=false; try{ off=localStorage.getItem("cr90.off")==="1"; }catch(e){}
if(off){ window.CR90={on:false}; return; }
const D=document, H=D.documentElement;
H.classList.add("g90","dark-mode");
const P={bg:"#0b0a08",card:"#15130f",card2:"#1c1914",line:"#2c271e",ink:"#ece6d6",mute:"#a49c8a",gold:"#d8b25a",gold2:"#f1d48a",onGold:"#1a1407"};
const GOLD=[216,178,90], GRAD="linear-gradient(135deg,#f1d48a,#c99a3d)";

/* ---------- colour helpers ---------- */
const NAMED={white:[255,255,255],black:[0,0,0],whitesmoke:[245,245,245],gainsboro:[220,220,220],lightgray:[211,211,211],lightgrey:[211,211,211],silver:[192,192,192],
  ivory:[255,255,240],beige:[245,245,220],linen:[250,240,230],snow:[255,250,250],aliceblue:[240,248,255],lightyellow:[255,255,224],honeydew:[240,255,240],
  lavender:[230,230,250],lightblue:[173,216,230],lightgreen:[144,238,144],lightpink:[255,182,193],mintcream:[245,255,250],floralwhite:[255,250,240],ghostwhite:[248,248,255],seashell:[255,245,238],cornsilk:[255,248,220]};
const CRE=/#[0-9a-fA-F]{3,8}\b|rgba?\([^)]*\)|\b(?:white|black|whitesmoke|gainsboro|lightgr[ae]y|silver|ivory|beige|linen|snow|aliceblue|lightyellow|honeydew|lavender|lightblue|lightgreen|lightpink|mintcream|floralwhite|ghostwhite|seashell|cornsilk)\b/g;
function parse(s){ s=s.toLowerCase();
  if(s[0]==="#"){ let h=s.slice(1); if(h.length===3||h.length===4) h=h.split("").map(c=>c+c).join(""); if(h.length!==6&&h.length!==8) return null;
    return [parseInt(h.slice(0,2),16),parseInt(h.slice(2,4),16),parseInt(h.slice(4,6),16),h.length===8?parseInt(h.slice(6,8),16)/255:1]; }
  if(s.startsWith("rgb")){ const n=s.replace(/rgba?\(|\)/g,"").split(/[\s,\/]+/).filter(Boolean).map(x=>x.endsWith("%")?parseFloat(x)*2.55:parseFloat(x)); if(n.length<3||n.some(isNaN)) return null; return [n[0],n[1],n[2],n.length>3?(s.includes("%")&&n[3]>1?n[3]/255:n[3]):1]; }
  const c=NAMED[s]; return c?[c[0],c[1],c[2],1]:null; }
function hsl(r,g,b){ r/=255; g/=255; b/=255; const mx=Math.max(r,g,b), mn=Math.min(r,g,b), l=(mx+mn)/2; let h=0,s=0;
  if(mx!==mn){ const d=mx-mn; s=l>.5?d/(2-mx-mn):d/(mx+mn); h=mx===r?(g-b)/d+(g<b?6:0):mx===g?(b-r)/d+2:(r-g)/d+4; h*=60; } return [h,s,l]; }
function rgb(h,s,l){ const k=n=>(n+h/30)%12, a=s*Math.min(l,1-l), f=n=>l-a*Math.max(-1,Math.min(k(n)-3,Math.min(9-k(n),1))); return [Math.round(f(0)*255),Math.round(f(8)*255),Math.round(f(4)*255)]; }
function out(c,a){ return a<1?`rgba(${c[0]},${c[1]},${c[2]},${+a.toFixed(3)})`:`rgb(${c[0]},${c[1]},${c[2]})`; }
const isBlue=(h,s,l)=>h>=195&&h<=235&&s>.35&&l>.25&&l<.7;
const isActGreen=(r,g,b)=>(r===47&&g===125&&b===50)||(r===46&&g===125&&b===50);   /* #2f7d32 / #2e7d32: the old "go" button green */
/* kind: "bg" | "fg" | "bd". Returns [newCss, tag] where tag is "dark", "gold", "keep" */
function map(c,kind,ctx){ const [r,g,b,a]=c; if(a<.02) return [null,"keep"]; const [h,s,l]=hsl(r,g,b);
  if(kind==="bg"){
    if(isBlue(h,s,l)||(isActGreen(r,g,b)&&!ctx.sem)) return [out(GOLD,a),a>=.6?"gold":"tint"];
    if(l>.6){ const neutral=s<.2||l>.97; const nl=.065+(1-l)*.36; return [out(rgb(neutral?40:h,neutral?.15:Math.min(s,.5)*.55,nl),a),"dark"]; }
    if((s<.12||(h>=195&&h<=235&&s<.6))&&l<.35) return [out(rgb(40,.12,Math.max(l,.06)),a),"dark"];
    return [null,"keep"]; }
  if(kind==="fg"){
    if(isBlue(h,s,l)) return [out(GOLD,a),"gold"];
    if(s<.3){ if(l<.62) return [out(rgb(42,.2,Math.min(.93,.93-l*.5)),a),"dark"]; return [null,"keep"]; }
    if(l<.5) return [out(rgb(h,Math.min(s,.7),.66),a),"dark"];
    return [null,"keep"]; }
  /* border */
  if(isBlue(h,s,l)) return [out([138,112,52],a),"gold"];
  if(l>.6){ const neutral=s<.25; return [out(rgb(neutral?40:h,neutral?.14:Math.min(s,.45)*.6,.13+(1-l)*.35),a),"dark"]; }
  return [null,"keep"]; }
function mapValue(v,kind,ctx){ if(!v||v.indexOf("var(")>=0&&!CRE.test(v)) return null; CRE.lastIndex=0; let tag="keep", changed=false;
  const nv=v.replace(CRE,m=>{ const c=parse(m); if(!c) return m; const [n,t]=map(c,kind,ctx); if(t!=="keep") tag=tag==="gold"?"gold":t==="tint"?"dark":t; if(t==="keep"&&tag==="keep"&&kind==="bg") tag="kept"; if(!n) return m; changed=true; return n; });
  return [changed?nv:null,tag]; }

/* things whose colour means something: board squares, pieces, eval bars, move-quality and win/loss marks, colour pickers */
const SKIP=/(^|[^a-z])(sq|sqs|square|squares|piece|pieces|pc|evalbar|evb|ev|fill|accbox|swatch|sw|clr|colou?r|theme|light|dark|cell|hl|mark|arrow|b-[a-z]+|ph|q-[a-z]+|cls-[a-z]+|kid68|bigsq|bd3d|b3d|nag)([^a-z0-9_-]|$)/i;
const SEM=/\.(w|win|ok|good|best|right|correct|yes|done)\b|win|correct/i;
const BDS=["border-top-color","border-right-color","border-bottom-color","border-left-color","outline-color"];
function fixStyle(st,sel){ if(!st) return; if(sel&&SKIP.test(sel.replace(/html\.dark-mode/g,""))) return; const ctx={sem:sel?SEM.test(sel):false};
  const pr=p=>st.getPropertyPriority(p);
  let bgTag="none";
  const bc=st.getPropertyValue("background-color");
  /* "background: var(--ink)" is the old inverted (selected) look: in the dark theme it becomes the gold pill */
  if(/var\(--ink\b/.test(bc+st.getPropertyValue("background"))){ st.setProperty("background-color",P.gold,pr("background-color")); st.setProperty("background-image",GRAD,pr("background-color")); st.setProperty("color",P.onGold,pr("color")||pr("background-color")); return; }
  if(/var\(--(card|bg)\b/.test(st.getPropertyValue("color"))) st.setProperty("color",P.onGold,pr("color"));
  if(bc){ const r=mapValue(bc,"bg",ctx); if(r){ if(r[0]) st.setProperty("background-color",r[0],pr("background-color")); bgTag=r[1]; } }
  const bi=st.getPropertyValue("background-image"); if(bi&&bi!=="none"&&bi.indexOf("url(")<0){ const r=mapValue(bi,"bg",ctx); if(r){ if(r[0]) st.setProperty("background-image",r[0],pr("background-image")); if(bgTag==="none"||r[1]==="gold") bgTag=r[1]; } }
  if(bgTag==="gold"&&(!bi||bi==="none")&&!/(^|[ >])(i|b)(\b|$)|bar|prog|dot/i.test(sel||"")) st.setProperty("background-image",GRAD,pr("background-color"));
  const co=st.getPropertyValue("color");
  if(bgTag==="gold"){ st.setProperty("color",P.onGold,pr("color")||pr("background-color")); }
  else if(co&&bgTag!=="kept"){ const r=mapValue(co,"fg",ctx); if(r&&r[0]) st.setProperty("color",r[0],pr("color")); }
  BDS.forEach(p=>{ const v=st.getPropertyValue(p); if(!v) return; const r=mapValue(v,"bd",ctx); if(r&&r[0]) st.setProperty(p,r[0],pr(p)); });
  ["fill","stroke"].forEach(p=>{ const v=st.getPropertyValue(p); if(!v||!sel||!/\b(ic|icon|ico)\b/i.test(sel)) return; const r=mapValue(v,"fg",ctx); if(r&&r[0]) st.setProperty(p,r[0],pr(p)); });
}
function walk(rules){ for(let i=0;i<rules.length;i++){ const r=rules[i];
  if(r.selectorText!==undefined&&r.style){ if(/\.h89|#cr90css|html\.g90/.test(r.selectorText)) continue; const st=r.style; if(st.length===0||(!st.backgroundColor&&!st.backgroundImage&&!st.color&&!st.borderTopColor&&!st.borderLeftColor&&!st.borderBottomColor&&!st.borderRightColor&&!st.outlineColor&&!st.fill&&!st.stroke)){ if(r.cssRules&&r.cssRules.length) walk(r.cssRules); continue; } try{ fixStyle(r.style,r.selectorText); }catch(e){} if(r.cssRules&&r.cssRules.length) walk(r.cssRules); }
  else if(r.cssRules&&!(r.type===7)) walk(r.cssRules); } }
const done=new WeakSet();
function sheet(el){ const s=el.sheet; if(!s||done.has(s)||el.id==="cr90css"||el.id==="hsBootCss") return; done.add(s); let rules; try{ rules=s.cssRules; }catch(e){ return; } walk(rules); }
function sheets(){ D.querySelectorAll("style").forEach(sheet); }
function inline(el){ if(el.nodeType!==1||el.namespaceURI!=="http://www.w3.org/1999/xhtml") return; const st=el.getAttribute("style"); if(!st||!/#|rgb|white|black/i.test(st)) return;
  if(el.closest("svg,canvas,[data-g90-skip]")) return; const cl=(el.className&&el.className.baseVal===undefined?el.className:"")+" "+(el.id||"");
  if(SKIP.test(cl)) return; if(el.parentElement&&SKIP.test(el.parentElement.className||"")) return; fixStyle(el.style,""); }
function tree(n){ if(n.nodeType!==1) return; if(n.tagName==="STYLE"){ sheet(n); return; } if(n.tagName==="svg"||n.tagName==="CANVAS") return; inline(n); if(n.firstElementChild){ const l=n.querySelectorAll("[style],style"); for(let i=0;i<l.length;i++){ const e=l[i]; if(e.tagName==="STYLE") sheet(e); else inline(e); } } }
/* a <style> whose text a screen replaces gets a new sheet: forget the old one */
new MutationObserver(ms=>{ for(const m of ms){ if(m.target.tagName==="STYLE"){ sheet(m.target); continue; } if(D.readyState==="loading"){ for(const n of m.addedNodes) if(n.tagName==="STYLE") sheet(n); continue; } for(const n of m.addedNodes) tree(n); } }).observe(H,{childList:true,subtree:true});

/* ---------- the shared look (cards, type, buttons), same tokens as home89 ---------- */
const CSS=`
html.g90{color-scheme:dark;--bg:${P.bg};--card:${P.card};--ink:${P.ink};--mute:${P.mute};--line:${P.line};--accent:${P.gold};--gold:${P.gold};--gold2:${P.gold2}}
html.g90 body{background:${P.bg};color:${P.ink}}
html.g90.hsboot body{background:${P.bg}}
html.g90 a{color:${P.gold2}}
html.g90 ::selection{background:rgba(216,178,90,.35)}
html.g90 :where(input,select,textarea){background-color:${P.card2};color:${P.ink};border:1px solid #3a3226;border-radius:10px}
html.g90 :where(input,select,textarea)::placeholder{color:#7d7563}
html.g90 :where(input,select,textarea):focus{outline:2px solid ${P.gold};outline-offset:1px}
html.g90 :where(button){background-color:${P.card2};color:${P.ink};border:1px solid #3a3226}
html.g90 :where(button):focus-visible{outline:2px solid ${P.gold};outline-offset:2px}
html.g90 :where(.card,.p52 .card){border-radius:16px;box-shadow:none}
html.g90 :where(h1,h2,.p52>h2,.p52 h2){font-family:Georgia,"Iowan Old Style","Times New Roman",serif;letter-spacing:-.005em;color:#f6f0e2}
html.g90 :where(h3,h4){color:#f6f0e2}
html.g90 #homeBtn{background:${GRAD};color:${P.onGold};box-shadow:0 6px 20px rgba(216,178,90,.25)}
html.g90 .bk70{background:rgba(0,0,0,.35);color:${P.gold2};border:1px solid #5a4a2a;border-radius:999px}
/* a black piece drawn on its own (lessons, lists, bot cards) would vanish on a dark card: give it a thin gold edge. Boards have many pieces per svg, so they are not touched */
html.g90 svg:has(> use[href^="#pc-b"]:only-child){filter:drop-shadow(0 0 .6px rgba(241,212,138,.95)) drop-shadow(0 0 1.5px rgba(241,212,138,.35))}
html.g90 hr{border-color:${P.line}}
html.g90 ::-webkit-scrollbar-thumb{background:#3a3226;border-radius:8px}
`;
const st=D.createElement("style"); st.id="cr90css"; st.textContent=CSS;
function addCss(){ (D.head||H).appendChild(st); }
addCss();
/* keep our layer last so it wins ties with screens that add their CSS later */
const keepLast=()=>{ const h=D.head; if(h&&h.lastElementChild!==st) h.appendChild(st); };
new MutationObserver(keepLast).observe(D.head||H,{childList:true});
sheets();
if(D.readyState==="loading") D.addEventListener("DOMContentLoaded",()=>{ sheets(); tree(D.body); }); else tree(D.body);
const tc=D.querySelector('meta[name="theme-color"]'); if(tc) tc.content=P.bg;
window.CR90={on:true,palette:P,_map:(c,k)=>{ const p=parse(c); return p?map(p,k||"bg",{})[0]:null; },_refresh:()=>{ sheets(); tree(D.body); }};
})();
