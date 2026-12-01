/* Review 2: isolation rules, game import from both sites, move grading and the "played move was better" fix. */
const assert=require("assert"), fs=require("fs"), path=require("path"), vm=require("vm");
const R=p=>fs.readFileSync(path.join(__dirname,"..",p),"utf8");
const src=R("review2.js"), home=R("home.js"), html=R("index.html"), sw=R("sw.js");
// isolation: one storage key, every CSS selector scoped with .r2-, no emoji in the file, untouched neighbours
assert.ok(src.includes('KEY="r2_state_v1"'));
assert.ok(!/localStorage\.setItem\((?!KEY)/.test(src),"only r2_state_v1 is written");
const css=/const CSS=`([\s\S]*?)`;/.exec(src)[1].replace(/@media[^{]*\{/g,"").replace(/@keyframes[^{]*\{[^}]*\{[^}]*\}[^}]*\}/g,"");
css.split("}").map(r=>r.split("{")[0].trim()).filter(Boolean).forEach(sel=>sel.split(",").forEach(s=>assert.ok(/\.r2-/.test(s),"unscoped selector: "+s)));
assert.ok(!/[\u{1F300}-\u{1FAFF}☀-➿]/u.test(src),"no emoji / rare symbols");
assert.ok(!/#cr6[67]|#cr71/.test(src),"does not touch review66/moves67/moves71 styles");
// wiring: lazy tag in index.html, cached by the service worker, on Home and in More > Review
assert.ok(/<script type="text\/plain" data-lazy="review2" src="review2\.js\?v=[0-9a-f]{6}"><\/script>/.test(html));
assert.ok(!/<script (defer )?src="review2\.js/.test(html),"review2.js is not loaded at start");
assert.ok(sw.includes('"./review2.js"'));
assert.ok(home.includes('["Review",["review2",'),"Review 2 heads the Review group");
assert.ok(home.includes('r2Card(g)'),"Review 2 card on Home");
// logic, with the real chess library
const lib=require("./harness.js")().ChessLib;
const noop=()=>{}, el={addEventListener:noop,classList:{toggle:noop,add:noop,remove:noop}};
const store={}; const ctx=vm.createContext({ChessLib:lib,console,Math,JSON,Date,navigator:{},matchMedia:()=>({matches:false}),
  localStorage:{getItem:k=>store[k]||null,setItem:(k,v)=>{store[k]=v;}},document:Object.assign({body:el,head:el,getElementById:()=>null,querySelector:()=>null},el)});
ctx.window=ctx; vm.runInContext(src,ctx); const X=ctx.CRR2; assert.ok(X);
// Chess.com: finds your colour and result, skips Lichess rows merged in by accounts.js
const cc=X._fromCC({url:"u",uuid:"1",pgn:'[ECOUrl "https://www.chess.com/openings/Caro-Kann-Defense-2.d4"]\n1. e4 c6',end_time:100,time_control:"180+2",time_class:"blitz",rules:"chess",white:{username:"Opp",rating:1000,result:"win"},black:{username:"Claire",rating:990,result:"resigned"}},"claire");
assert.strictEqual(cc.me,"b"); assert.strictEqual(cc.res,"L"); assert.strictEqual(cc.opening,"Caro-Kann Defense");
assert.strictEqual(X._fromCC({pgn:"1. e4",_src:"lichess",white:{username:"claire"},black:{}},"claire"),null);
const li=X._fromLI({id:"ab",variant:"standard",speed:"blitz",status:"draw",players:{white:{user:{name:"Claire"},rating:1500},black:{user:{name:"x"},rating:1400}},pgn:"1. e4 e5",clock:{initial:300,increment:3}},"claire");
assert.strictEqual(li.me,"w"); assert.strictEqual(li.res,"D"); assert.strictEqual(li.tc,"300+3");
// grading: a quiet game, then a blunder that allows mate
const C=lib.Chess; const play=sans=>{ const c=new C(); const fens=[c.fen()], moves=[]; sans.forEach(s=>{ const b=c.fen(); const m=c.move(s); moves.push({san:m.san,uci:m.from+m.to+(m.promotion||""),color:m.color,before:b,after:c.fen()}); fens.push(c.fen()); }); return {moves,fens}; };
const P=play(["e4","e5","Qh5","Nc6","Bc4","Nf6","Qxf7#"]);
const A={ev:[30,30,30,20,20,20,9999,10000],bm:["e2e4","e7e5","d1h5","b8c6","f1c4","d8e7","h5f7",""]};
X._settle(A,P); const G=X._classify({me:"b",opening:""},P,A);
assert.strictEqual(G.mv[6].k,"blunder","Nf6?? allows mate"); assert.ok(G.keys.includes(6)&&G.keys.includes(7));
assert.ok(/allows mate in/.test(X._explain({g:{me:"b"},P,A,C:G},6)),X._explain({g:{me:"b"},P,A,C:G},6));
assert.ok(G.acc.b<G.acc.w,"the side that blundered has lower accuracy");
// settle: a sacrifice the quick search missed becomes the best move
const P2=play(["e4","e5"]); const A2={ev:[20,-300,-300],bm:["d2d4","g1f3",""]}; X._settle(A2,P2); assert.strictEqual(A2.ev[0],20);
const A3={ev:[20,500,500],bm:["d2d4","g1f3",""]}; X._settle(A3,P2); assert.strictEqual(A3.ev[0],500); assert.strictEqual(A3.bm[0],"e2e4");
console.log("review2 ok");
// the coach voice says moves as words, and natural voices rank first
assert.strictEqual(X._spoken("Nxb5 punishes their mistake"),"knight takes on B 5 punishes their mistake");
assert.strictEqual(X._spoken("exd5 was better"),"pawn takes on D 5 was better");
assert.ok(X._voiceScore({name:"Samsung English (Natural)",lang:"en-US",localService:true})>X._voiceScore({name:"eSpeak English",lang:"en",localService:true}));
console.log("review2 voice ok");
