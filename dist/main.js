import { CalculatorError, evaluateExpression, formatNumber } from "./engine.js";
const expressionEl = qs("#expression");
const resultEl = qs("#result");
const statusEl = qs("#status");
const historyEl = qs("#history");
const memoryEl = qs("#memoryValue");
const angleModeEl = qs("#angleMode");
const themeToggle = qs("#themeToggle");
let angleMode = "DEG";
let memory = Number(localStorage.getItem("drex-calc-memory") ?? "0");
let history = loadHistory();
renderMemory();
renderHistory();
restoreTheme();
for (const button of document.querySelectorAll("button[data-insert]")) {
    button.addEventListener("click", () => insert(button.dataset.insert ?? ""));
}
for (const button of document.querySelectorAll("button[data-action]")) {
    button.addEventListener("click", () => handleAction(button.dataset.action ?? ""));
}
expressionEl.addEventListener("input", () => clearStatus());
expressionEl.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
        event.preventDefault();
        calculate();
    }
});
document.addEventListener("keydown", (event) => {
    const active = document.activeElement;
    const typingInInput = active instanceof HTMLTextAreaElement || active instanceof HTMLInputElement;
    if (event.key === "Enter" && !event.shiftKey) {
        event.preventDefault();
        calculate();
        return;
    }
    if (event.key === "Escape") {
        event.preventDefault();
        clearAll();
        return;
    }
    if (!typingInInput && /^[0-9()+\-*/.^%]$/.test(event.key)) {
        event.preventDefault();
        insert(event.key);
    }
    if (!typingInInput && event.key === "Backspace") {
        event.preventDefault();
        backspace();
    }
});
themeToggle.addEventListener("click", () => {
    const next = document.documentElement.dataset.theme === "light" ? "dark" : "light";
    document.documentElement.dataset.theme = next;
    localStorage.setItem("drex-calc-theme", next);
    themeToggle.textContent = next === "light" ? "🌙" : "☀️";
});
angleModeEl.addEventListener("click", () => {
    angleMode = angleMode === "DEG" ? "RAD" : "DEG";
    angleModeEl.textContent = angleMode;
    setStatus(`Modo trigonométrico: ${angleMode}`, "ok");
});
function qs(selector) {
    const el = document.querySelector(selector);
    if (!el)
        throw new Error(`No se encontró ${selector}`);
    return el;
}
function insert(value) {
    const start = expressionEl.selectionStart;
    const end = expressionEl.selectionEnd;
    const before = expressionEl.value.slice(0, start);
    const after = expressionEl.value.slice(end);
    expressionEl.value = `${before}${value}${after}`;
    expressionEl.focus();
    const cursor = start + value.length;
    expressionEl.setSelectionRange(cursor, cursor);
    clearStatus();
}
function handleAction(action) {
    switch (action) {
        case "calculate":
            calculate();
            break;
        case "clear":
            clearAll();
            break;
        case "backspace":
            backspace();
            break;
        case "clear-history":
            clearHistory();
            break;
        case "copy":
            copyResult();
            break;
        case "mc":
            setMemory(0);
            break;
        case "mr":
            insert(formatNumber(memory));
            break;
        case "mplus":
            memoryOperation(1);
            break;
        case "mminus":
            memoryOperation(-1);
            break;
        default: setStatus(`Acción desconocida: ${action}`, "error");
    }
}
function calculate() {
    try {
        const expression = expressionEl.value.trim();
        const { value, formatted } = evaluateExpression(expression, { angleMode });
        resultEl.textContent = formatted;
        addHistory(expression, formatted);
        setStatus("Cálculo listo.", "ok");
        expressionEl.dataset.lastValue = String(value);
    }
    catch (error) {
        const message = error instanceof CalculatorError ? error.message : "Error inesperado.";
        resultEl.textContent = "—";
        setStatus(message, "error");
    }
}
function clearAll() {
    expressionEl.value = "";
    resultEl.textContent = "0";
    clearStatus();
    expressionEl.focus();
}
function backspace() {
    const start = expressionEl.selectionStart;
    const end = expressionEl.selectionEnd;
    if (start !== end) {
        expressionEl.setRangeText("", start, end, "end");
    }
    else if (start > 0) {
        expressionEl.setRangeText("", start - 1, start, "end");
    }
    expressionEl.focus();
}
function addHistory(expression, result) {
    history.unshift({ expression, result, createdAt: new Date().toISOString() });
    history = history.slice(0, 20);
    localStorage.setItem("drex-calc-history", JSON.stringify(history));
    renderHistory();
}
function renderHistory() {
    historyEl.innerHTML = "";
    if (history.length === 0) {
        historyEl.innerHTML = `<p class="empty">Sin historial todavía.</p>`;
        return;
    }
    for (const item of history) {
        const button = document.createElement("button");
        button.className = "history-item";
        button.type = "button";
        button.innerHTML = `<span>${escapeHtml(item.expression)}</span><strong>${escapeHtml(item.result)}</strong>`;
        button.addEventListener("click", () => {
            expressionEl.value = item.expression;
            resultEl.textContent = item.result;
            expressionEl.focus();
        });
        historyEl.appendChild(button);
    }
}
function loadHistory() {
    try {
        const raw = localStorage.getItem("drex-calc-history");
        if (!raw)
            return [];
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed.slice(0, 20) : [];
    }
    catch {
        return [];
    }
}
function clearHistory() {
    history = [];
    localStorage.removeItem("drex-calc-history");
    renderHistory();
    setStatus("Historial limpio.", "ok");
}
async function copyResult() {
    const result = resultEl.textContent?.trim() ?? "";
    if (!result || result === "—") {
        setStatus("No hay resultado para copiar.", "error");
        return;
    }
    try {
        await navigator.clipboard.writeText(result);
        setStatus("Resultado copiado.", "ok");
    }
    catch {
        setStatus("No se pudo copiar automáticamente.", "error");
    }
}
function memoryOperation(direction) {
    try {
        const expression = expressionEl.value.trim();
        const value = expression
            ? evaluateExpression(expression, { angleMode }).value
            : Number(resultEl.textContent ?? "0");
        setMemory(memory + direction * value);
        setStatus(direction === 1 ? "Sumado a memoria." : "Restado de memoria.", "ok");
    }
    catch {
        setStatus("No hay valor válido para memoria.", "error");
    }
}
function setMemory(value) {
    memory = Number.isFinite(value) ? value : 0;
    localStorage.setItem("drex-calc-memory", String(memory));
    renderMemory();
}
function renderMemory() {
    memoryEl.textContent = formatNumber(memory);
}
function setStatus(message, type) {
    statusEl.textContent = message;
    statusEl.dataset.type = type;
}
function clearStatus() {
    statusEl.textContent = "Lista para calcular.";
    statusEl.dataset.type = "neutral";
}
function restoreTheme() {
    const theme = localStorage.getItem("drex-calc-theme") === "light" ? "light" : "dark";
    document.documentElement.dataset.theme = theme;
    themeToggle.textContent = theme === "light" ? "🌙" : "☀️";
}
function escapeHtml(value) {
    return value
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}
