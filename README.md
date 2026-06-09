# DREX Calculadora Jerarca ⚡

Calculadora web premium hecha en **TypeScript puro**, sin frameworks pesados.

Proyecto de portafolio para mostrar una app pequeña pero bien terminada: UI moderna, motor matemático propio, historial, memoria y soporte de teclado.

## Demo pública

https://yoarcy.github.io/drex-calculadora-jerarca/

## Funciones

- Operaciones básicas: suma, resta, multiplicación, división, potencia y módulo.
- Modo científico: `sin`, `cos`, `tan`, `asin`, `acos`, `atan`, `sqrt`, `ln`, `log`, `exp`, `abs`.
- Constantes: `π` y `e`.
- Modo grados/radianes.
- Historial de cálculos.
- Memoria: `MC`, `MR`, `M+`, `M-`.
- Botón copiar resultado.
- Teclado físico:
  - números y operadores,
  - `Enter` para calcular,
  - `Backspace` para borrar,
  - `Escape` para limpiar.
- Tema claro/oscuro.
- Diseño responsive para móvil y escritorio.
- Motor seguro sin `eval()`.

## Stack

- TypeScript
- HTML
- CSS moderno
- Sin backend
- Sin dependencias de runtime

## Ejecutar local

```bash
npm install
npm run build
npm start
```

Luego abre:

```text
http://localhost:4173
```

## Probar

```bash
npm test
```

## Estructura

```text
src/
├── engine.ts   # parser/evaluador matemático
├── main.ts     # interfaz y eventos
└── test.ts     # pruebas rápidas del motor
```

## Nota

Este proyecto está pensado como demo de portafolio: simple de abrir, fácil de revisar y suficientemente completo para enseñar calidad de producto.
