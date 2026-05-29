const fs=require('fs');
function mkCL(){const s=new Set(['hidden']);return{add:c=>s.add(c),remove:c=>s.delete(c),contains:c=>s.has(c),toggle:(c,o)=>{if(o===undefined)o=!s.has(c);o?s.add(c):s.delete(c);return o;}};}
const els={};
function el(id){if(!els[id])els[id]={id,classList:mkCL(),style:{},textContent:'',set onclick(f){},addEventListener(){},innerHTML:'',appendChild(){},getContext:()=>cstub(),getBoundingClientRect:()=>({left:0,top:0}),clientWidth:1280,clientHeight:800,width:0,height:0};return els[id];}
function cstub(){var c={};['save','restore','fillRect','strokeRect','beginPath','arc','fill','stroke','moveTo','lineTo','closePath','fillText','bezierCurveTo','arcTo','setTransform','clearRect','setLineDash','ellipse','translate','rotate','scale'].forEach(m=>c[m]=function(){});return c;}
global.window={addEventListener:()=>{},devicePixelRatio:1,AudioContext:function(){}};
global.document={getElementById:el,querySelectorAll:()=>[],createElement:()=>({classList:mkCL(),style:{},appendChild(){}})};
global.requestAnimationFrame=()=>{};global.location={search:''};
const m=new Map();global.localStorage={getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)};
global.setTimeout=()=>0;global.setInterval=()=>0;global.clearInterval=()=>{};
eval(['storage','audio','levels','engine','fx','render','game'].map(f=>fs.readFileSync('js/'+f+'.js','utf8')).join('\n'));
Audio8.init=Audio8.play=()=>{};Audio8.startMusic=()=>{};
// set up cinematic globals
cineCanvas={clientWidth:1280,clientHeight:800}; cineCtx=cstub();
let pass=0,fail=0;const ck=(n,c)=>{c?(pass++,console.log('  ✓ '+n)):(fail++,console.log('  ✗ '+n));};
startCinematic();
GAME.cine.start=0;
// drive through the whole timeline — every act's draw code must run without throwing
var moments=[0,1000,3500,5000,8000,11000,13000,14700,16000,18100,19500,20800];
var threw=null;
for(const t of moments){ try{ drawCinematic(t); }catch(e){ threw=t+': '+e.message; break; } }
ck('cinematic draws every act without throwing'+(threw?' ('+threw+')':''), !threw);
// at/after CINE_END it should end and clear cine
drawCinematic(CINE_END+10);
ck('cinematic ends and returns to menu', GAME.cine===null);
console.log(`\n${pass} passed, ${fail} failed`);process.exit(fail?1:0);
