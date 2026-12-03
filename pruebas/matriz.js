// Matriz de selección de la Semana 3: puntaje × peso, 6 criterios.
// Uso: npm run matriz   (o: node pruebas/matriz.js)
// Los puntajes están justificados en Bitacora.md (Semana 3).

// Los criterios salen de las claves de "pesos": así la misma función sirve
// para cualquier cantidad de criterios.
const criteriosDe = (pesos) => Object.keys(pesos);

// 1. Suma de puntaje × peso en todos los criterios, con 2 decimales
function puntaje(opcion, pesos) {
  const total = criteriosDe(pesos).reduce((suma, c) => suma + opcion[c] * pesos[c], 0);
  // Math.round sobre total*100 evita restos de coma flotante (3.7000000000000006 → 3.7)
  return Math.round(total * 100) / 100;
}

// 2. Los nombres, del mayor al menor puntaje (sin modificar "opciones")
function ranking(opciones, pesos) {
  return [...opciones] // copia: sort() modifica el arreglo original
    .sort((a, b) => puntaje(b, pesos) - puntaje(a, pesos))
    .map((o) => o.nombre);
}

// ---------------------------------------------------------------------------
// Extra: imprime la matriz con el mismo formato de la tabla de la actividad
// (una fila por modelo, una columna por criterio, total y fila de pesos)
// ---------------------------------------------------------------------------
function validarPesos(pesos) {
  const suma = Math.round(criteriosDe(pesos).reduce((s, c) => s + pesos[c], 0) * 100) / 100;
  if (suma !== 1) throw new Error(`Los pesos deben sumar 1 y suman ${suma}`);
}

function imprimirMatriz(titulo, opciones, pesos, nombres = {}) {
  validarPesos(pesos);
  const fmt = (n) => n.toFixed(2).replace(".", ",");
  const ganador = ranking(opciones, pesos)[0];

  const coma = (n) => String(n).replace(".", ",");
  const filas = [
    ["Opción", ...criteriosDe(pesos).map((c) => nombres[c] || c[0].toUpperCase() + c.slice(1)), "Total"],
    ...opciones.map((o) => [
      o.nombre + (o.nombre === ganador ? " ✅" : ""),
      ...criteriosDe(pesos).map((c) => o[c]),
      fmt(puntaje(o, pesos)),
    ]),
    ["⚖️  Peso", ...criteriosDe(pesos).map((c) => coma(pesos[c])), "Σ = 100 %"],
  ].map((f) => f.map(String));

  // ancho visible (los emojis ocupan 2 columnas en la terminal)
  const ancho = (t) => [...t].reduce((n, ch) => n + (/\p{Extended_Pictographic}/u.test(ch) ? 2 : ch === "\uFE0F" ? 0 : 1), 0);
  const anchos = filas[0].map((_, i) => Math.max(...filas.map((f) => ancho(f[i]))));
  const celda = (t, i) => (i === 0 ? t + " ".repeat(anchos[i] - ancho(t)) : " ".repeat(anchos[i] - ancho(t)) + t);
  const linea = (f) => "│ " + f.map(celda).join(" │ ") + " │";
  const sep = (izq, medio, der) => izq + anchos.map((w) => "─".repeat(w + 2)).join(medio) + der;

  console.log(`\n${titulo}`);
  console.log(sep("┌", "┬", "┐"));
  console.log(linea(filas[0]));
  console.log(sep("├", "┼", "┤"));
  filas.slice(1, -1).forEach((f) => console.log(linea(f)));
  console.log(sep("├", "┼", "┤"));
  console.log(linea(filas[filas.length - 1]));
  console.log(sep("└", "┴", "┘"));
}

// La matriz del reto (6 criterios, pesos que suman 100 %).
// Puntajes justificados en Bitacora.md (Semana 3), con las respuestas
// guardadas en pruebas/resultados_groq.json.
const modelosReto = [
  { nombre: "GPT-OSS 20B", precision: 2, claridad: 4, tiempo: 4, costo: 3, privacidad: 3, ajuste: 5 },
  { nombre: "GPT-OSS 120B", precision: 3, claridad: 4, tiempo: 3, costo: 3, privacidad: 3, ajuste: 5 },
  { nombre: "Qwen 3.8 27B", precision: 4, claridad: 5, tiempo: 5, costo: 4, privacidad: 3, ajuste: 4 },
];
const pesosReto = { precision: 0.3, claridad: 0.1, tiempo: 0.1, costo: 0.15, privacidad: 0.15, ajuste: 0.2 };
const nombresReto = {
  precision: "Precisión", claridad: "Claridad", tiempo: "Tiempo", costo: "Costo/límites", privacidad: "Privacidad", ajuste: "Ajuste",
};
imprimirMatriz("🏁 Reto · 3 modelos gratuitos, 6 criterios (pesos en %: 30/10/10/15/15/20)", modelosReto, pesosReto, nombresReto);

// ¿Cambia la decisión si el costo de GPT-OSS 20B (precio no confirmado) fuera el mejor posible?
const optimista = modelosReto.map((m) => (m.nombre === "GPT-OSS 20B" ? { ...m, costo: 5 } : m));
console.log("Si GPT-OSS 20B tuviera costo 5:", ranking(optimista, pesosReto)[0], "sigue ganando →",
  optimista.map((m) => `${m.nombre} ${puntaje(m, pesosReto).toFixed(2)}`).join(" · "));
