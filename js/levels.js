// levels.js — ramp by number of CASES. The level design teaches the game.
// switches (level.inputs) are the VARIABLE inputs -> each on/off combo is a "case".
// sources (level.sources) are FIXED power inputs (always their value, not a case).
// fn: given the switch booleans (in order), returns the expected lamp booleans.
var LEVELS = [
  {
    id: 'wire', name: 'CONNECT',
    goal: 'Wire the switch to the lamp, then press RUN.',
    desc: 'A wire carries the signal as-is — the lamp simply copies the switch.',
    inputs: ['A'], sources: [], outputs: ['LAMP'],
    gates: [], par: 0, time: 30,
    fn: function (i) { return [i[0]]; },
    fact: 'A bare wire just passes a signal along (a "buffer"). RUN flips the switch through every case to test your circuit — here the lamp simply copies the switch. Every computer starts with one wire.'
  },
  {
    id: 'not', name: 'INVERTER',
    goal: 'Now TWO cases. The lamp must be the OPPOSITE of the switch in BOTH. Flip the switch to check each — a plain wire only copies, so add a NOT gate to flip it.',
    desc: 'NOT flips the signal: 0 becomes 1, 1 becomes 0.',
    inputs: ['A'], sources: [], outputs: ['LAMP'],
    gates: ['NOT'], par: 1, time: 45,
    fn: function (i) { return [!i[0]]; },
    fact: 'Switch OFF must give ON, switch ON must give OFF — your circuit has to be right for BOTH cases at once. A plain wire copies; a NOT gate flips. Your first real gate!'
  },
  {
    id: 'and', name: 'BOTH ON',
    goal: 'Light the lamp ONLY when both switches are ON. (Four cases now!)',
    desc: 'Two switches = four cases. AND outputs 1 only when both inputs are 1.',
    inputs: ['A', 'B'], sources: [], outputs: ['LAMP'],
    gates: ['AND'], par: 1, time: 45,
    fn: function (i) { return [i[0] && i[1]]; },
    fact: 'AND asks "are BOTH true?". CPUs use it constantly to check several conditions at once.'
  },
  {
    id: 'or', name: 'EITHER ON',
    goal: 'Light the lamp when AT LEAST ONE switch is ON.',
    desc: 'OR outputs 1 when at least one input is 1.',
    inputs: ['A', 'B'], sources: [], outputs: ['LAMP'],
    gates: ['OR'], par: 1, time: 45,
    fn: function (i) { return [i[0] || i[1]]; },
    fact: 'OR asks "is at least one true?". With AND and NOT, OR lets you express ANY logical rule that exists.'
  },
  {
    id: 'nand', name: 'NOT-AND',
    goal: 'Light the lamp in every case EXCEPT when both switches are ON.',
    desc: 'NAND = NOT(AND). Build it from an AND and a NOT.',
    inputs: ['A', 'B'], sources: [], outputs: ['LAMP'],
    gates: ['AND', 'NOT'], par: 2, time: 70,
    fn: function (i) { return [!(i[0] && i[1])]; },
    fact: 'NAND is "universal": you can build EVERY other gate from NANDs alone. Many real chips are mostly NAND gates.'
  },
  {
    id: 'xor', name: 'DIFFERENT',
    goal: 'Light the lamp only when the two switches are DIFFERENT. Use AND, OR and NOT.',
    desc: 'XOR = "are they different?". No XOR gate here — build it from primitives.',
    inputs: ['A', 'B'], sources: [], outputs: ['LAMP'],
    gates: ['AND', 'OR', 'NOT'], par: 4, time: 100,
    fn: function (i) { return [i[0] !== i[1]]; },
    fact: 'XOR ("exclusive or") is the heart of addition and encryption. You hand-built it from simpler gates!'
  },
  {
    id: 'mux', name: 'SELECTOR',
    goal: 'Switch S chooses: when S is OFF send A to the lamp, when S is ON send B. (8 cases.)',
    desc: 'A 2-to-1 multiplexer. Three switches: A, B and selector S.',
    inputs: ['A', 'B', 'S'], sources: [], outputs: ['LAMP'],
    gates: ['AND', 'OR', 'NOT'], par: 4, time: 120,
    fn: function (i) { return [i[2] ? i[1] : i[0]]; },
    fact: 'A multiplexer picks which signal to pass through. It is how a CPU routes data every clock cycle — a traffic cop for bits.'
  },
  {
    id: 'halfadder', name: 'HALF ADDER',
    goal: 'Add two bits: light SUM when the switches differ, light CARRY when both are ON.',
    desc: 'SUM = A XOR B, CARRY = A AND B. Two lamps at once.',
    inputs: ['A', 'B'], sources: [], outputs: ['SUM', 'CARRY'],
    gates: ['AND', 'XOR'], par: 2, time: 80,
    fn: function (i) { return [i[0] !== i[1], i[0] && i[1]]; },
    fact: 'This is real binary addition: 1+1 = 10 (sum 0, carry 1). Chain these and you can add any two numbers — you built arithmetic.'
  },
  {
    id: 'fulladder', name: 'FULL ADDER',
    goal: 'Add THREE bits (A, B, carry-in). Light the SUM lamp and the carry-out lamp.',
    desc: 'The core of a CPU adder: SUM and Cout for A + B + Cin.',
    inputs: ['A', 'B', 'Cin'], sources: [], outputs: ['SUM', 'Cout'],
    gates: ['AND', 'OR', 'XOR'], par: 5, time: 150,
    fn: function (i) {
      var s = (i[0] ? 1 : 0) + (i[1] ? 1 : 0) + (i[2] ? 1 : 0);
      return [(s & 1) === 1, s >= 2];
    },
    fact: 'Stack 8, 32 or 64 full adders and you have the adder inside a real processor. You built a calculator out of pure logic. This is the finish line.'
  }
];

function levelById(id) {
  for (var i = 0; i < LEVELS.length; i++) if (LEVELS[i].id === id) return LEVELS[i];
  return null;
}
function levelIndex(id) {
  for (var i = 0; i < LEVELS.length; i++) if (LEVELS[i].id === id) return i;
  return -1;
}
