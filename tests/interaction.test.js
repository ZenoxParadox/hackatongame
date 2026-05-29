const fs = require('fs');
// ---- minimal DOM/browser stubs ----
function mkClassList(){ const s=new Set(['hidden']); return {
  add:(c)=>s.add(c), remove:(c)=>s.delete(c), contains:(c)=>s.has(c),
  toggle:(c,on)=>{ if(on===undefined) on=!s.has(c); on?s.add(c):s.delete(c); return on; }, _s:s }; }
const els={};
function el(id){ if(!els[id]) els[id]={id,classList:mkClassList(),style:{},textContent:'',
  set onclick(f){this._click=f}, get onclick(){return this._click},
  addEventListener:()=>{}, innerHTML:'', appendChild:()=>{},
  getContext:()=>({}), getBoundingClientRect:()=>({left:0,top:0}),
  clientWidth:1280, clientHeight:720, width:0, height:0 }; return els[id]; }
let loadCb=null;
global.window={ addEventListener:(t,cb)=>{ if(t==='load') loadCb=cb; },
  devicePixelRatio:1, AudioContext:function(){} };
global.document={ getElementById:el, querySelectorAll:()=>({length:0}),
  createElement:()=>({classList:mkClassList(),style:{},set onclick(f){},appendChild:()=>{}}) };
global.requestAnimationFrame=()=>{};
global.location={search:''};
const lsMap=new Map();
global.localStorage={ getItem:(k)=>lsMap.has(k)?lsMap.get(k):null,
  setItem:(k,v)=>lsMap.set(k,v), removeItem:(k)=>lsMap.delete(k) };
global.Math=Math;

// ---- load game code in this scope ----
eval(fs.readFileSync('js/storage.js','utf8'));
eval(fs.readFileSync('js/audio.js','utf8'));
eval(fs.readFileSync('js/levels.js','utf8'));
eval(fs.readFileSync('js/engine.js','utf8'));
eval(fs.readFileSync('js/fx.js','utf8'));
eval(fs.readFileSync('js/render.js','utf8'));
eval(fs.readFileSync('js/game.js','utf8'));

// silence audio (no real AudioContext)
Audio8.init=()=>{}; Audio8.play=()=>{}; Audio8.startMusic=()=>{}; Audio8.toggleMute=()=>false; Audio8.isMuted=()=>false;

// fire DOMContentLoaded/load
loadCb();

let pass=0, fail=0;
const ck=(n,c)=>{ c?(pass++,console.log('  ✓ '+n)):(fail++,console.log('  ✗ FAIL: '+n)); };
const ev=(x,y)=>({clientX:x,clientY:y});

// load the NOT level (now index 1; index 0 is the CONNECT intro)
loadLevel(levelIndex('not'));
ck('level loaded, board sized', canvas.width>0 && GAME.state.inputs.length===1);

// mirror what Render.drawPalette computes (paletteCells) so hitPalette works
GAME.paletteCells=[{type:'NOT',x:14,y:78,w:PALETTE_W-28,h:50}];

const inPin=GAME.state.inputs[0];
const outPin=GAME.state.outputs[0];

// 1) drag NOT gate from palette to board center
onDown(ev(76,103));        ck('palette grab -> dragNew', GAME.mode==='dragNew');
onMove(ev(560,360));
onUp(ev(560,360));
ck('gate placed', GAME.state.gates.length===1);
const g=GAME.state.gates[0];
const gin=gateInPortPos(g,0), gout=gateOutPortPos(g);

// 2) wire input pin -> gate input
onDown(ev(inPin.x,inPin.y));  ck('grab output port -> wiring', GAME.mode==='wiring');
onMove(ev(gin.x,gin.y));
onUp(ev(gin.x,gin.y));
ck('wire in->gate created', GAME.state.wires.length===1);

// 3) wire gate output -> output pin
onDown(ev(gout.x,gout.y));     ck('grab gate out -> wiring', GAME.mode==='wiring');
onMove(ev(outPin.x,outPin.y));
onUp(ev(outPin.x,outPin.y));
ck('wire gate->out created', GAME.state.wires.length===2);

// 4) circuit is correct; winning now requires an explicit RUN
ck('NOT correct (verify)', GAME.verify.solved===true);
ck('not auto-won before RUN', GAME.solvedShown===false);
startRun();
var _t=0, _g=0; while(GAME.run && _g++<60){ _t+=1000; runTick(_t); }
ck('RUN sweeps all cases', GAME.results && GAME.results.length===2);
ck('RUN verified -> win latched', GAME.solvedShown===true);

// 5) input toggle via click (down+up no move) flips value
GAME.solvedShown=true; // already solved
const before=inPin.value;
onDown(ev(inPin.x-30,inPin.y));   // pin body
onUp(ev(inPin.x-30,inPin.y));
ck('input pin toggles on click', inPin.value!==before);

// 6) right-click deletes a wire
const wcount=GAME.state.wires.length;
// midpoint of gate->out wire
onContext({preventDefault(){}, clientX:(gout.x+outPin.x)/2, clientY:(gout.y+outPin.y)/2});
ck('right-click removes wire', GAME.state.wires.length<wcount);

// 7) right-click on gate removes gate + its wires
onContext({preventDefault(){}, clientX:g.x+GW/2, clientY:g.y+GH/2});
ck('right-click removes gate', GAME.state.gates.length===0);

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail?1:0);
