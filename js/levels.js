// levels.js — the educational ramp. Each level is data-driven.
// fn: given array of input booleans, returns array of expected output booleans.
var LEVELS = [
  {
    id: 'not', name: 'INVERTER',
    desc: 'A NOT gate flips its input: 0 becomes 1, 1 becomes 0. Make OUT the opposite of A.',
    inputs: ['A'], outputs: ['Y'],
    gates: ['NOT'], par: 1,
    fn: function (i) { return [!i[0]]; },
    fact: 'The NOT gate (inverter) is the simplest logic gate. Inside a chip it is just two transistors. You just built a fundamental building block of every computer.'
  },
  {
    id: 'and', name: 'BOTH TRUE',
    desc: 'An AND gate outputs 1 only when BOTH inputs are 1. Match the target.',
    inputs: ['A', 'B'], outputs: ['Y'],
    gates: ['AND', 'OR', 'NOT'], par: 1,
    fn: function (i) { return [i[0] && i[1]]; },
    fact: 'AND gates decide "is condition 1 AND condition 2 true?". CPUs use them constantly to mask bits and check multiple flags at once.'
  },
  {
    id: 'or', name: 'EITHER TRUE',
    desc: 'An OR gate outputs 1 when AT LEAST ONE input is 1. Match the target.',
    inputs: ['A', 'B'], outputs: ['Y'],
    gates: ['AND', 'OR', 'NOT'], par: 1,
    fn: function (i) { return [i[0] || i[1]]; },
    fact: 'OR gates answer "is A OR B true?". Combined with AND and NOT, they can express ANY logical statement that exists.'
  },
  {
    id: 'nand', name: 'NOT-AND',
    desc: 'Build a NAND: output 0 only when both inputs are 1, otherwise 1. You have AND and NOT.',
    inputs: ['A', 'B'], outputs: ['Y'],
    gates: ['AND', 'OR', 'NOT'], par: 2,
    fn: function (i) { return [!(i[0] && i[1])]; },
    fact: 'NAND is "universal": you can build EVERY other gate using only NANDs. Some real chips are made almost entirely of NAND gates. Mind = blown.'
  },
  {
    id: 'xor', name: 'DIFFERENCE',
    desc: 'XOR outputs 1 when the inputs DIFFER. Build it from AND, OR and NOT (no XOR gate!).',
    inputs: ['A', 'B'], outputs: ['Y'],
    gates: ['AND', 'OR', 'NOT'], par: 4,
    fn: function (i) { return [i[0] !== i[1]]; },
    fact: 'XOR = "exclusive or" = "are these different?". It is the heart of addition and of encryption. You just hand-built it from scratch.'
  },
  {
    id: 'mux', name: 'SELECTOR',
    desc: 'A 2-to-1 multiplexer: when S=0 output A, when S=1 output B. Inputs are A, B, S.',
    inputs: ['A', 'B', 'S'], outputs: ['Y'],
    gates: ['AND', 'OR', 'NOT'], par: 4,
    fn: function (i) { return [i[2] ? i[1] : i[0]]; },
    fact: 'A multiplexer picks one of several signals. It is how a CPU chooses which value to route where, every single clock cycle. You built a traffic cop for data.'
  },
  {
    id: 'halfadder', name: 'HALF ADDER',
    desc: 'Add two bits! SUM = A XOR B, CARRY = A AND B. Two outputs to satisfy at once.',
    inputs: ['A', 'B'], outputs: ['SUM', 'CARRY'],
    gates: ['AND', 'OR', 'NOT', 'XOR'], par: 2,
    fn: function (i) { return [i[0] !== i[1], i[0] && i[1]]; },
    fact: 'This is real binary addition: 1+1 = 10 (sum 0, carry 1). Chain these together and you can add any two numbers. You just built arithmetic.'
  },
  {
    id: 'fulladder', name: 'FULL ADDER',
    desc: 'Add THREE bits (A, B, carry-in). Output SUM and carry-out. This is the core of a CPU adder.',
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
