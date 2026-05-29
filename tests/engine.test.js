const fs = require('fs');
// load framework-free modules
eval(fs.readFileSync('js/levels.js','utf8'));
eval(fs.readFileSync('js/engine.js','utf8'));

function mkState(inputs, outputs){
  return {
    inputs: inputs.map((n,i)=>({id:'in'+i,name:n,value:false})),
    outputs: outputs.map((n,i)=>({id:'out'+i,name:n})),
    gates:[], wires:[]
  };
}
let pass=0, fail=0;
function check(name, cond){ if(cond){pass++; console.log('  ✓ '+name);} else {fail++; console.log('  ✗ FAIL: '+name);} }

// --- NOT ---
let L=levelById('not'); let s=mkState(L.inputs,L.outputs);
s.gates.push({id:'g1',type:'NOT'});
s.wires.push({from:{node:'in0',port:'out'},to:{node:'g1',port:0}});
s.wires.push({from:{node:'g1',port:'out'},to:{node:'out0',port:0}});
check('NOT solves', Engine.verify(s,L).solved);

// --- AND (just wire AND gate) ---
L=levelById('and'); s=mkState(L.inputs,L.outputs);
s.gates.push({id:'g1',type:'AND'});
s.wires.push({from:{node:'in0',port:'out'},to:{node:'g1',port:0}});
s.wires.push({from:{node:'in1',port:'out'},to:{node:'g1',port:1}});
s.wires.push({from:{node:'g1',port:'out'},to:{node:'out0',port:0}});
check('AND solves', Engine.verify(s,L).solved);

// --- XOR from primitives: (A OR B) AND NOT(A AND B) ---
L=levelById('xor'); s=mkState(L.inputs,L.outputs);
s.gates.push({id:'or',type:'OR'});
s.gates.push({id:'and',type:'AND'});
s.gates.push({id:'not',type:'NOT'});
s.gates.push({id:'out_and',type:'AND'});
s.wires.push({from:{node:'in0',port:'out'},to:{node:'or',port:0}});
s.wires.push({from:{node:'in1',port:'out'},to:{node:'or',port:1}});
s.wires.push({from:{node:'in0',port:'out'},to:{node:'and',port:0}});
s.wires.push({from:{node:'in1',port:'out'},to:{node:'and',port:1}});
s.wires.push({from:{node:'and',port:'out'},to:{node:'not',port:0}});
s.wires.push({from:{node:'or',port:'out'},to:{node:'out_and',port:0}});
s.wires.push({from:{node:'not',port:'out'},to:{node:'out_and',port:1}});
s.wires.push({from:{node:'out_and',port:'out'},to:{node:'out0',port:0}});
check('XOR-from-primitives solves', Engine.verify(s,L).solved);

// --- half adder: SUM=XOR, CARRY=AND ---
L=levelById('halfadder'); s=mkState(L.inputs,L.outputs);
s.gates.push({id:'x',type:'XOR'});
s.gates.push({id:'a',type:'AND'});
s.wires.push({from:{node:'in0',port:'out'},to:{node:'x',port:0}});
s.wires.push({from:{node:'in1',port:'out'},to:{node:'x',port:1}});
s.wires.push({from:{node:'in0',port:'out'},to:{node:'a',port:0}});
s.wires.push({from:{node:'in1',port:'out'},to:{node:'a',port:1}});
s.wires.push({from:{node:'x',port:'out'},to:{node:'out0',port:0}}); // SUM
s.wires.push({from:{node:'a',port:'out'},to:{node:'out1',port:0}}); // CARRY
check('half-adder solves', Engine.verify(s,L).solved);

// --- negative test: wrong circuit should NOT solve ---
L=levelById('and'); s=mkState(L.inputs,L.outputs);
s.gates.push({id:'g1',type:'OR'}); // OR instead of AND
s.wires.push({from:{node:'in0',port:'out'},to:{node:'g1',port:0}});
s.wires.push({from:{node:'in1',port:'out'},to:{node:'g1',port:1}});
s.wires.push({from:{node:'g1',port:'out'},to:{node:'out0',port:0}});
check('wrong circuit does NOT solve', !Engine.verify(s,L).solved);

// --- cycle detection: gate feeding itself should be invalid ---
L=levelById('not'); s=mkState(L.inputs,L.outputs);
s.gates.push({id:'g1',type:'NOT'});
s.wires.push({from:{node:'g1',port:'out'},to:{node:'g1',port:0}}); // self loop (createWire blocks this, but engine must survive)
let r=Engine.evalCircuit(s,[false]);
check('cycle does not crash + flagged invalid', r.ok===false);

// --- full adder par check exists ---
check('all 9 levels present', LEVELS.length===9);

// --- LIGHT IT (live intro): one switch, must wire AND flip ON ---
L=levelById('lightit');
s={inputs:[{id:'in0',name:'A',value:false,fixed:false}],outputs:[{id:'out0',name:'LAMP'}],gates:[],wires:[]};
check('lightit: live single case', Engine.verify(s,L).rows.length===1);
check('lightit: unsolved before wiring', Engine.verify(s,L).solved===false);
s.wires.push({from:{node:'in0',port:'out'},to:{node:'out0',port:0}});
check('lightit: wired but switch OFF -> still unsolved', Engine.verify(s,L).solved===false);
s.inputs[0].value=true; // flip the switch ON
check('lightit: solved after flipping switch ON', Engine.verify(s,L).solved===true);

// --- INVERTER (level 2): two cases, a plain wire FAILS both, needs NOT ---
L=levelById('not');
s={inputs:[{id:'in0',name:'A',value:false,fixed:false}],outputs:[{id:'out0',name:'LAMP'}],gates:[],wires:[]};
check('not: two cases', Engine.verify(s,L).rows.length===2);
s.wires.push({from:{node:'in0',port:'out'},to:{node:'out0',port:0}}); // plain copy wire
check('not: plain wire does NOT solve (copy is wrong)', Engine.verify(s,L).solved===false);
s.gates.push({id:'g1',type:'NOT'});
s.wires=[{from:{node:'in0',port:'out'},to:{node:'g1',port:0}},
         {from:{node:'g1',port:'out'},to:{node:'out0',port:0}}];
check('not: solved with a NOT gate', Engine.verify(s,L).solved===true);

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail?1:0);
