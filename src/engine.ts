export type AngleMode = "DEG" | "RAD";

export interface EvaluationOptions {
  angleMode: AngleMode;
}

export interface EvaluationResult {
  value: number;
  formatted: string;
}

type TokenType = "number" | "operator" | "function" | "constant" | "leftParen" | "rightParen" | "comma";

interface Token {
  type: TokenType;
  value: string;
}

interface OperatorInfo {
  precedence: number;
  associativity: "left" | "right";
  arity: 1 | 2;
  apply: (...args: number[]) => number;
}

const OPERATORS: Record<string, OperatorInfo> = {
  "+": { precedence: 2, associativity: "left", arity: 2, apply: (a, b) => a + b },
  "-": { precedence: 2, associativity: "left", arity: 2, apply: (a, b) => a - b },
  "*": { precedence: 3, associativity: "left", arity: 2, apply: (a, b) => a * b },
  "/": { precedence: 3, associativity: "left", arity: 2, apply: (a, b) => a / b },
  "%": { precedence: 3, associativity: "left", arity: 2, apply: (a, b) => a % b },
  "^": { precedence: 5, associativity: "right", arity: 2, apply: (a, b) => Math.pow(a, b) },
  "neg": { precedence: 4, associativity: "right", arity: 1, apply: (a) => -a },
};

const CONSTANTS: Record<string, number> = {
  pi: Math.PI,
  π: Math.PI,
  e: Math.E,
};

const FUNCTIONS = new Set([
  "sin", "cos", "tan", "asin", "acos", "atan",
  "sqrt", "ln", "log", "exp", "abs", "floor", "ceil", "round",
]);

export class CalculatorError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CalculatorError";
  }
}

export function evaluateExpression(expression: string, options: EvaluationOptions): EvaluationResult {
  const normalized = normalizeExpression(expression);
  if (!normalized.trim()) throw new CalculatorError("Escribe una operación primero.");

  const tokens = tokenize(normalized);
  const rpn = toReversePolish(tokens);
  const value = evaluateRpn(rpn, options);

  if (!Number.isFinite(value)) {
    throw new CalculatorError("El resultado no es válido o es infinito.");
  }

  return { value, formatted: formatNumber(value) };
}

export function formatNumber(value: number): string {
  if (Object.is(value, -0)) return "0";
  const abs = Math.abs(value);

  if (abs !== 0 && (abs >= 1e12 || abs < 1e-9)) {
    return value.toExponential(10).replace(/\.0+e/, "e").replace(/(\.\d*?)0+e/, "$1e");
  }

  return Number(value.toPrecision(13)).toLocaleString("en-US", {
    maximumFractionDigits: 10,
    useGrouping: false,
  });
}

function normalizeExpression(input: string): string {
  return input
    .replace(/×/g, "*")
    .replace(/÷/g, "/")
    .replace(/−/g, "-")
    .replace(/√/g, "sqrt")
    .replace(/π/g, "pi");
}

function tokenize(input: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  let previous: Token | undefined;

  while (i < input.length) {
    const char = input[i];
    if (char === undefined) break;

    if (/\s/.test(char)) {
      i += 1;
      continue;
    }

    if (isDigit(char) || char === ".") {
      const start = i;
      let dotCount = char === "." ? 1 : 0;
      i += 1;
      while (i < input.length) {
        const c = input[i];
        if (c === undefined) break;
        if (c === ".") {
          dotCount += 1;
          if (dotCount > 1) throw new CalculatorError("Número con demasiados puntos decimales.");
          i += 1;
          continue;
        }
        if (!isDigit(c)) break;
        i += 1;
      }
      const value = input.slice(start, i);
      if (value === ".") throw new CalculatorError("Número decimal incompleto.");
      const token = { type: "number" as const, value };
      maybeInsertImplicitMultiplication(tokens, previous, token);
      tokens.push(token);
      previous = token;
      continue;
    }

    if (/[a-zA-Z]/.test(char)) {
      const start = i;
      i += 1;
      while (i < input.length && /[a-zA-Z]/.test(input[i] ?? "")) i += 1;
      const word = input.slice(start, i).toLowerCase();
      let token: Token;
      if (word in CONSTANTS) token = { type: "constant", value: word };
      else if (FUNCTIONS.has(word)) token = { type: "function", value: word };
      else throw new CalculatorError(`Función o constante desconocida: ${word}`);
      maybeInsertImplicitMultiplication(tokens, previous, token);
      tokens.push(token);
      previous = token;
      continue;
    }

    if (char === "(") {
      const token = { type: "leftParen" as const, value: char };
      maybeInsertImplicitMultiplication(tokens, previous, token);
      tokens.push(token);
      previous = token;
      i += 1;
      continue;
    }

    if (char === ")") {
      const token = { type: "rightParen" as const, value: char };
      tokens.push(token);
      previous = token;
      i += 1;
      continue;
    }

    if (char === ",") {
      const token = { type: "comma" as const, value: char };
      tokens.push(token);
      previous = token;
      i += 1;
      continue;
    }

    if (["+", "-", "*", "/", "%", "^"].includes(char)) {
      const unary = char === "-" && (!previous || previous.type === "operator" || previous.type === "leftParen" || previous.type === "comma");
      const token = { type: "operator" as const, value: unary ? "neg" : char };
      tokens.push(token);
      previous = token;
      i += 1;
      continue;
    }

    throw new CalculatorError(`Símbolo no reconocido: ${char}`);
  }

  return tokens;
}

function maybeInsertImplicitMultiplication(tokens: Token[], previous: Token | undefined, current: Token): void {
  if (!previous) return;
  const prevCanMultiply = previous.type === "number" || previous.type === "constant" || previous.type === "rightParen";
  const currentCanMultiply = current.type === "number" || current.type === "constant" || current.type === "leftParen" || current.type === "function";
  if (prevCanMultiply && currentCanMultiply) tokens.push({ type: "operator", value: "*" });
}

function toReversePolish(tokens: Token[]): Token[] {
  const output: Token[] = [];
  const stack: Token[] = [];

  for (const token of tokens) {
    if (token.type === "number" || token.type === "constant") {
      output.push(token);
      continue;
    }

    if (token.type === "function") {
      stack.push(token);
      continue;
    }

    if (token.type === "comma") {
      while (stack.length > 0 && stack[stack.length - 1]?.type !== "leftParen") {
        const popped = stack.pop();
        if (popped) output.push(popped);
      }
      if (stack.length === 0) throw new CalculatorError("Coma fuera de una función.");
      continue;
    }

    if (token.type === "operator") {
      const op = operator(token.value);
      while (stack.length > 0) {
        const top = stack[stack.length - 1];
        if (!top || top.type !== "operator") break;
        const topOp = operator(top.value);
        const shouldPop =
          (op.associativity === "left" && op.precedence <= topOp.precedence) ||
          (op.associativity === "right" && op.precedence < topOp.precedence);
        if (!shouldPop) break;
        const popped = stack.pop();
        if (popped) output.push(popped);
      }
      stack.push(token);
      continue;
    }

    if (token.type === "leftParen") {
      stack.push(token);
      continue;
    }

    if (token.type === "rightParen") {
      while (stack.length > 0 && stack[stack.length - 1]?.type !== "leftParen") {
        const popped = stack.pop();
        if (popped) output.push(popped);
      }
      if (stack.length === 0) throw new CalculatorError("Paréntesis desbalanceados.");
      stack.pop();
      if (stack[stack.length - 1]?.type === "function") {
        const fn = stack.pop();
        if (fn) output.push(fn);
      }
    }
  }

  while (stack.length > 0) {
    const popped = stack.pop();
    if (!popped) continue;
    if (popped.type === "leftParen" || popped.type === "rightParen") {
      throw new CalculatorError("Paréntesis desbalanceados.");
    }
    output.push(popped);
  }

  return output;
}

function evaluateRpn(tokens: Token[], options: EvaluationOptions): number {
  const stack: number[] = [];

  for (const token of tokens) {
    if (token.type === "number") {
      stack.push(Number(token.value));
      continue;
    }

    if (token.type === "constant") {
      const value = CONSTANTS[token.value];
      if (value === undefined) throw new CalculatorError(`Constante desconocida: ${token.value}`);
      stack.push(value);
      continue;
    }

    if (token.type === "operator") {
      const op = operator(token.value);
      if (stack.length < op.arity) throw new CalculatorError("Operación incompleta.");
      if (op.arity === 1) {
        const a = stack.pop();
        if (a === undefined) throw new CalculatorError("Operación incompleta.");
        stack.push(op.apply(a));
      } else {
        const b = stack.pop();
        const a = stack.pop();
        if (a === undefined || b === undefined) throw new CalculatorError("Operación incompleta.");
        if (token.value === "/" && b === 0) throw new CalculatorError("No se puede dividir entre cero.");
        stack.push(op.apply(a, b));
      }
      continue;
    }

    if (token.type === "function") {
      const a = stack.pop();
      if (a === undefined) throw new CalculatorError(`Falta argumento para ${token.value}.`);
      stack.push(applyFunction(token.value, a, options));
      continue;
    }
  }

  if (stack.length !== 1) throw new CalculatorError("Expresión incompleta.");
  const result = stack[0];
  if (result === undefined) throw new CalculatorError("Expresión vacía.");
  return result;
}

function operator(symbol: string): OperatorInfo {
  const op = OPERATORS[symbol];
  if (!op) throw new CalculatorError(`Operador desconocido: ${symbol}`);
  return op;
}

function applyFunction(name: string, value: number, options: EvaluationOptions): number {
  const toRad = (x: number) => options.angleMode === "DEG" ? x * Math.PI / 180 : x;
  const fromRad = (x: number) => options.angleMode === "DEG" ? x * 180 / Math.PI : x;

  switch (name) {
    case "sin": return Math.sin(toRad(value));
    case "cos": return Math.cos(toRad(value));
    case "tan": return Math.tan(toRad(value));
    case "asin": return fromRad(Math.asin(value));
    case "acos": return fromRad(Math.acos(value));
    case "atan": return fromRad(Math.atan(value));
    case "sqrt":
      if (value < 0) throw new CalculatorError("La raíz cuadrada de un negativo no es real.");
      return Math.sqrt(value);
    case "ln":
      if (value <= 0) throw new CalculatorError("ln solo acepta números positivos.");
      return Math.log(value);
    case "log":
      if (value <= 0) throw new CalculatorError("log solo acepta números positivos.");
      return Math.log10(value);
    case "exp": return Math.exp(value);
    case "abs": return Math.abs(value);
    case "floor": return Math.floor(value);
    case "ceil": return Math.ceil(value);
    case "round": return Math.round(value);
    default: throw new CalculatorError(`Función desconocida: ${name}`);
  }
}

function isDigit(char: string): boolean {
  return char >= "0" && char <= "9";
}
