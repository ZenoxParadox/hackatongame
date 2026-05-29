const fs=require('fs');
function mkClassList(){const s=new Set(['hidden']);return{add:c=>s.add(c),remove:c=>s.delete(c),contains:c=>s.has(c),_s:s};}
const els={};
function el(id){if(!els[id])els[id]={id,classList:mkClassList(),style:{},textContent:'',set onclick(f){this._c=f},get onclick(){return this._c},addEventListener(){},innerHTML:'',appendChild(){},getContext:()=>({}),getBoundingClientRect:()=>({left:0,top:0}),clientWidth:1280,clientHeight:720,width:0,height:0};return els[id];}
let loadCb=null;
global.window={addEventListener:(t,cb)=>{if(t==='load')loadCb=cb;},devicePixelRatio:1,AudioContext:function(){}};
global.document={getElementById:el,querySelectorAll:()=>({length:0}),createElement:()=>({classList:mkClassList(),style:{},set onclick(f){},appendChild(){}})};
global.requestAnimationFrame=()=>{};global.location={search:''};
const m=new Map();global.localStorage={getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)};
eval(['storage','audio','levels','engine','fx','render','game'].map(f=>fs.readFileSync('js/'+f+'.js','utf8')).join('\n'));
Audio8.init=Audio8.play=Audio8.startMusic=()=>{};Audio8.toggleMute=()=>false;Audio8.isMuted=()=>false;
loadCb();
let pass=0,fail=0;const ck=(n,c)=>{c?(pass++,console.log('  ✓ '+n)):(fail++,console.log('  ✗ FAIL: '+n));};

loadLevel(levelIndex('not'));
// skip tutorial to mimic the user's situation
els['coach']&&(GAME.tut.active=false);
// make the exact mistake: wire switch A directly to lamp Y
createWire({node:'in0',port:'out'},{node:'out0',port:0});
ck('reactive hint shows on direct-copy wire', /COPY the switch/.test(els['coach-text'].textContent) && !els['coach'].classList.contains('hidden'));
// now add a NOT gate and route through it -> reactive hint must clear
GAME.state.gates.push({id:'g1',type:'NOT'});
createWire({node:'in0',port:'out'},{node:'g1',port:0});
createWire({node:'g1',port:'out'},{node:'out0',port:0}); // replaces direct wire on Y
ck('NOT now solves it', GAME.verify.solved===true);
ck('reactive hint cleared after fix', !/COPY the switch/.test(els['coach-text'].textContent||''));
console.log(`\n${pass} passed, ${fail} failed`);process.exit(fail?1:0);
