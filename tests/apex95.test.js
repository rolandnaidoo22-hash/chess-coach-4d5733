/* ApexEngine tab: UCI parsing, score text, game-end rules, Elo maths and PGN output. */
const assert=require("assert"), fs=require("fs"), path=require("path"), vm=require("vm");
const lib=require("./harness.js")().ChessLib;
const store={};
const doc={readyState:"complete",getElementById:()=>null,addEventListener(){},head:{appendChild(){}},createElement:()=>({})};
const ctx=vm.createContext({ChessLib:lib,console,document:doc,navigator:{hardwareConcurrency:8},localStorage:{getItem:k=>store[k]||null,setItem:(k,v)=>{ store[k]=v; }},setTimeout,clearTimeout});
ctx.window=ctx;
vm.runInContext(fs.readFileSync(path.join(__dirname,"..","apex95.js"),"utf8"),ctx);
const X=ctx.CRApex, C=lib.Chess;
// info lines from ApexEngine and Stockfish
let i=X.parseInfo("info depth 12 seldepth 20 score cp -35 nodes 1000 nps 2000000 hashfull 3 time 5 pv e2e4 e7e5 g1f3");
assert.strictEqual(i.depth,12); assert.strictEqual(i.cp,-35); assert.deepStrictEqual([...i.pv],["e2e4","e7e5","g1f3"]);
i=X.parseInfo("info depth 9 seldepth 9 multipv 1 score mate -3 lowerbound nodes 5 pv a1a2");
assert.strictEqual(i.mate,-3); assert.strictEqual(i.bound,"lowerbound");
assert.strictEqual(X.parseInfo("info string hello"),null);
// score text is from White's side
assert.strictEqual(X.scoreText({cp:125},"w").text,"+1.25");
assert.strictEqual(X.scoreText({cp:125},"b").text,"-1.25");
const m=X.scoreText({mate:3},"b"); assert.strictEqual(m.text,"Mate in 3"); assert.strictEqual(m.who,"Black");
// game end rules
assert.strictEqual(X.status(new C("rnb1kbnr/pppp1ppp/8/4p3/6Pq/5P2/PPPPP2P/RNBQKBNR w KQkq - 1 3")).reason,"Checkmate. Black wins.");
assert.strictEqual(X.status(new C("7k/5Q2/6K1/8/8/8/8/8 b - - 0 1")).reason,"Draw by stalemate.");
assert.strictEqual(X.status(new C("8/8/4k3/8/8/3NK3/8/8 w - - 0 1")).reason,"Draw by insufficient material.");
assert.strictEqual(X.status(new C("8/8/4k3/8/8/3RK3/8/8 w - - 100 80")).reason,"Draw by the 50-move rule.");
const g=new C(); ["Nf3","Nf6","Ng1","Ng8","Nf3","Nf6","Ng1","Ng8"].forEach(s=>g.move(s));
assert.strictEqual(X.status(g).reason,"Draw by threefold repetition.");
assert.strictEqual(X.status(new C()).over,false);
// Elo with a 95% range
let e=X.eloEstimate(5,3,2); assert.strictEqual(e.diff,108); assert.strictEqual(e.low,-65); assert.strictEqual(e.high,367);
e=X.eloEstimate(9,1,0); assert.strictEqual(e.diff,512); assert.strictEqual(e.low,311); assert.strictEqual(e.high,null);
e=X.eloEstimate(10,0,0); assert.strictEqual(e.diff,null); assert.strictEqual(e.low,140);
assert.strictEqual(X.eloEstimate(0,0,0),null);
// PGN from a set-up position reads back with the same moves
const start="r1bqkbnr/1ppp1ppp/p1n5/1B2p3/4P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 0 1";
const pgn=X.pgnOf({event:"T",date:"2026.12.05",white:"ApexEngine 1.2",black:"Stockfish",result:"1/2-1/2",start,sans:["Ba4","Nf6","O-O"],term:"x"});
assert.ok(pgn.includes('[FEN "'+start+'"]')); assert.ok(pgn.includes("1. Ba4 Nf6 2. O-O 1/2-1/2"));
const back=new C(); back.loadPgn(pgn); assert.strictEqual(back.history().join(" "),"Ba4 Nf6 O-O");
// settings defaults: threads = cores - 1, hash 128
const c=X.cfg(); assert.strictEqual(c.eng.apex.threads,7); assert.strictEqual(c.eng.apex.hash,128); assert.strictEqual(c.eng.stockfish.hash,128);
console.log("apex95 ok");
