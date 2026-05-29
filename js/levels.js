// levels.js — the educational ramp. Each level is data-driven.
// fn: given array of input booleans, returns array of expected output booleans.
// goal: plain-English objective (switch/lamp framing) shown prominently.
var LEVELS = [
  {
    id: 'wire', name: 'CONNECT',
    goal: 'Connect the switch straight to the lamp, so the lamp COPIES the switch.',
    desc: 'A wire carries a signal as-is. No gate needed here — just connect them.',
    inputs: ['A'], outputs: ['Y'],
    gates: [], par: 0,
    fn: function (i) { return [i[0]]; },
    fact: 'A bare wire just passes a signal along — engineers call that a "buffer". You made the lamp obey the switch. Next: making it do something CLEVER.'
  },
  {
    id: 'not', name: 'INVERTER',
    goal: 'Make the LAMP turn ON when the switch is OFF — and OFF when it is ON.',
    desc: 'A NOT gate flips its input: 0 becomes 1, 1 becomes 0.',
    inputs: ['A'], outputs: ['Y'],
    gates: ['NOT'], par: 1,
    fn: function (i) { return [!i[0]]; },
    fact: 'The NOT gate (inverter) is the simplest logic gate. Inside a chip it is just two transistors. You just built a fundamental building block of every computer.'
  },
  {
    id: 'and', name: 'BOTH ON',
    goal: 'Light the LAMP only when BOTH switches are ON.',
    desc: 'An AND gate outputs 1 only when both inputs are 1.',
    inputs: ['A', 'B'], outputs: ['Y'],
    gates: ['AND', 'OR', 'NOT'], par: 1,
    fn: function (i) { return [i[0] && i[1]]; },
    fact: 'AND gates decide "is condition 1 AND condition 2 true?". CPUs use them constantly to mask bits and check multiple flags at once.'
  },
  {
    id: 'or', name: 'EITHER ON',
    goal: 'Light the LAMP when AT LEAST ONE switch is ON.',
    desc: 'An OR gate outputs 1 when at least one input is 1.',
    inputs: ['A', 'B'], outputs: ['Y'],
    gates: ['AND', 'OR', 'NOT'], par: 1,
    fn: function (i) { return [i[0] || i[1]]; },
    fact: 'OR gates answer "is A OR B true?". Combined with AND and NOT, they can express ANY logical statement that exists.'
  },
  {
    id: 'nand', name: 'NOT-AND',
    goal: 'Light the LAMP in every case EXCEPT when both switches are ON.',
    desc: 'A NAND outputs 0 only when both inputs are 1. Build it from AND + NOT.',
    inputs: ['A', 'B'], outputs: ['Y'],
    gates: ['AND', 'OR', 'NOT'], par: 2,
    fn: function (i) { return [!(i[0] && i[1])]; },
    fact: 'NAND is "universal": you can build EVERY other gate using only NANDs. Some real chips are made almost entirely of NAND gates. Mind = blown.'
  },
  {
    id: 'xor', name: 'DIFFERENT',
    goal: 'Light the LAMP only when the two switches are DIFFERENT. Use AND, OR and NOT.',
    desc: 'XOR outputs 1 when the inputs differ. There is no XOR gate here — build it!',
    inputs: ['A', 'B'], outputs: ['Y'],
    gates: ['AND', 'OR', 'NOT'], par: 4,
    fn: function (i) { return [i[0] !== i[1]]; },
    fact: 'XOR = "exclusive or" = "are these different?". It is the heart of addition and of encryption. You just hand-built it from scratch.'
  },
  {
    id: 'mux', name: 'SELECTOR',
    goal: 'Switch S chooses: when S is OFF send A to the lamp, when S is ON send B.',
    desc: 'A 2-to-1 multiplexer. Inputs are A, B and the selector S.',
    inputs: ['A', 'B', 'S'], outputs: ['Y'],
    gates: ['AND', 'OR', 'NOT'], par: 4,
    fn: function (i) { return [i[2] ? i[1] : i[0]]; },
    fact: 'A multiplexer picks one of several signals. It is how a CPU chooses which value to route where, every single clock cycle. You built a traffic cop for data.'
  },
  {
    id: 'halfadder', name: 'HALF ADDER',
    goal: 'Add two bits: light SUM when the switches differ, light CARRY when both are on.',
    desc: 'SUM = A XOR B, CARRY = A AND B. Two lamps to satisfy at once.',
    inputs: ['A', 'B'], outputs: ['SUM', 'CARRY'],
    gates: ['AND', 'OR', 'NOT', 'XOR'], par: 2,
    fn: function (i) { return [i[0] !== i[1], i[0] && i[1]]; },
    fact: 'This is real binary addition: 1+1 = 10 (sum 0, carry 1). Chain these together and you can add any two numbers. You just built arithmetic.'
  },
  {
    id: 'fulladder', name: 'FULL ADDER',
    goal: 'Add THREE bits (A, B and a carry-in). Light the SUM lamp and the carry-out lamp.',
    desc: 'The core of a CPU adder. Output SUM and Cout for A + B + Cin.',
    inputs: ['A', 'B', 'Cin'], outputs: ['SUM', 'Cout'],
    gates: ['AND', 'OR', 'NOT', 'XOR'], par: 5,
    fn: function (i) {
      var s = (i[0] ? 1 : 0) + (i[1] ? 1 : 0) + (i[2] ? 1 : 0);
      return [(s & 1) === 1, s >= 2];
    },
    fact: 'A full adder adds three bits and carries. String 8, 32 or 64 of these in a row and you have the adder inside a real processor. This is the finish line of arithmetic. You built a calculator out of logic.'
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
