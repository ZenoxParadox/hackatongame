// levels.js — ramp by number of CASES. The level design teaches the game.
// switches (level.inputs) are the VARIABLE inputs -> each on/off combo is a "case".
// sources (level.sources) are FIXED power inputs (always their value, not a case).
// fn: given the switch booleans (in order), returns the expected lamp booleans.
var LEVELS = [
  {
    id: 'power', name: 'POWER',
    goal: 'Wire the power source to the lamp so it lights up.',
    desc: 'Electricity flows down a wire. Connect power to the lamp.',
    inputs: [], sources: [{ name: 'PWR', value: true }], outputs: ['LAMP'],
    gates: [], par: 0,
    fn: function () { return [true]; },
    fact: 'A wire just carries electricity from one place to another. You lit your first lamp — every computer starts exactly here.'
  },
  {
    id: 'copy', name: 'COPY',
    goal: 'Make the lamp COPY the switch. Flip the switch — BOTH cases must match.',
    desc: 'One switch = two cases (OFF and ON). The lamp must be right in both.',
    inputs: ['A'], sources: [], outputs: ['LAMP'],
    gates: [], par: 0,
    fn: function (i) { return [i[0]]; },
    fact: 'Now there are TWO cases — switch OFF and switch ON — and your circuit must be right for BOTH. Flipping the switch is how you check each case.'
  },
  {
    id: 'not', name: 'INVERTER',
    goal: 'Make the lamp the OPPOSITE of the switch. A wire only copies — use a NOT gate.',
    desc: 'NOT flips the signal: 0 becomes 1, 1 becomes 0.',
    inputs: ['A'], sources: [], outputs: ['LAMP'],
    gates: ['NOT'], par: 1,
    fn: function (i) { return [!i[0]]; },
    fact: 'A NOT gate (inverter) is two transistors that flip a signal. A plain wire could never do this — your first real gate!'
  },
  {
    id: 'and', name: 'BOTH ON',
    goal: 'Light the lamp ONLY when both switches are ON. (Four cases now!)',
    desc: 'Two switches = four cases. AND outputs 1 only when both inputs are 1.',
    inputs: ['A', 'B'], sources: [], outputs: ['LAMP'],
    gates: ['AND', 'OR', 'NOT'], par: 1,
    fn: function (i) { return [i[0] && i[1]]; },
    fact: 'AND asks "are BOTH true?". CPUs use it constantly to check several conditions at once.'
  },
  {
    id: 'or', name: 'EITHER ON',
    goal: 'Light the lamp when AT LEAST ONE switch is ON.',
    desc: 'OR outputs 1 when at least one input is 1.',
    inputs: ['A', 'B'], sources: [], outputs: ['LAMP'],
    gates: ['AND', 'OR', 'NOT'], par: 1,
    fn: function (i) { return [i[0] || i[1]]; },
    fact: 'OR asks "is at least one true?". With AND and NOT, OR lets you express ANY logical rule that exists.'
  },
  {
    id: 'nand', name: 'NOT-AND',
    goal: 'Light the lamp in every case EXCEPT when both switches are ON.',
    desc: 'NAND = NOT(AND). Build it from an AND and a NOT.',
    inputs: ['A', 'B'], sources: [], outputs: ['LAMP'],
    gates: ['AND', 'OR', 'NOT'], par: 2,
    fn: function (i) { return [!(i[0] && i[1])]; },
    fact: 'NAND is "universal": you can build EVERY other gate from NANDs alone. Many real chips are mostly NAND gates.'
  },
  {
    id: 'xor', name: 'DIFFERENT',
    goal: 'Light the lamp only when the two switches are DIFFERENT. Use AND, OR and NOT.',
    desc: 'XOR = "are they different?". No XOR gate here — build it from primitives.',
    inputs: ['A', 'B'], sources: [], outputs: ['LAMP'],
    gates: ['AND', 'OR', 'NOT'], par: 4,
    fn: function (i) { return [i[0] !== i[1]]; },
    fact: 'XOR ("exclusive or") is the heart of addition and encryption. You hand-built it from simpler gates!'
  },
  {
    id: 'mux', name: 'SELECTOR',
    goal: 'Switch S chooses: when S is OFF send A to the lamp, when S is ON send B. (8 cases.)',
    desc: 'A 2-to-1 multiplexer. Three switches: A, B and selector S.',
    inputs: ['A', 'B', 'S'], sources: [], outputs: ['LAMP'],
    gates: ['AND', 'OR', 'NOT'], par: 4,
    fn: function (i) { return [i[2] ? i[1] : i[0]]; },
    fact: 'A multiplexer picks which signal to pass through. It is how a CPU routes data every clock cycle — a traffic cop for bits.'
  },
  {
    id: 'halfadder', name: 'HALF ADDER',
    goal: 'Add two bits: light SUM when the switches differ, light CARRY when both are ON.',
    desc: 'SUM = A XOR B, CARRY = A AND B. Two lamps at once.',
    inputs: ['A', 'B'], sources: [], outputs: ['SUM', 'CARRY'],
    gates: ['AND', 'OR', 'NOT', 'XOR'], par: 2,
    fn: function (i) { return [i[0] !== i[1], i[0] && i[1]]; },
    fact: 'This is real binary addition: 1+1 = 10 (sum 0, carry 1). Chain these and you can add any two numbers — you built arithmetic.'
  },
  {
    id: 'fulladder', name: 'FULL ADDER',
    goal: 'Add THREE bits (A, B, carry-in). Light the SUM lamp and the carry-out lamp.',
    desc: 'The core of a CPU adder: SUM and Cout for A + B + Cin.',
    inputs: ['A', 'B', 'Cin'], sources: [], outputs: ['SUM', 'Cout'],
    gates: ['AND', 'OR', 'NOT', 'XOR'], par: 5,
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
