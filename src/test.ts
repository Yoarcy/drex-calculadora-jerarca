import { evaluateExpression } from "./engine.js";

interface Case {
  expression: string;
  expected: number;
  mode?: "DEG" | "RAD";
}

const cases: Case[] = [
  { expression: "2+2", expected: 4 },
  { expression: "2+3*4", expected: 14 },
  { expression: "(2+3)*4", expected: 20 },
  { expression: "2^3^2", expected: 512 },
  { expression: "-5+8", expected: 3 },
  { expression: "sqrt(144)", expected: 12 },
  { expression: "sin(30)", expected: 0.5, mode: "DEG" },
  { expression: "cos(0)", expected: 1, mode: "DEG" },
  { expression: "log(1000)", expected: 3 },
  { expression: "ln(e)", expected: 1 },
  { expression: "2pi", expected: Math.PI * 2 },
  { expression: "abs(-9)", expected: 9 },
];

for (const item of cases) {
  const result = evaluateExpression(item.expression, { angleMode: item.mode ?? "DEG" }).value;
  assertClose(result, item.expected, item.expression);
}

assertThrows("1/0");
assertThrows("sqrt(-1)");
assertThrows("2++");

console.log(`✓ ${cases.length} casos matemáticos OK`);

function assertClose(actual: number, expected: number, label: string): void {
  const delta = Math.abs(actual - expected);
  if (delta > 1e-9) {
    throw new Error(`${label}: esperado ${expected}, recibido ${actual}`);
  }
}

function assertThrows(expression: string): void {
  let threw = false;
  try {
    evaluateExpression(expression, { angleMode: "DEG" });
  } catch {
    threw = true;
  }
  if (!threw) throw new Error(`${expression}: debía fallar`);
}
