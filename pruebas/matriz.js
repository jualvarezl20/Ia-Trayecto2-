// Matriz de selección de modelos: puntaje × peso.
// Uso: node pruebas/matriz.js

// Opciones para tu asistente, de 1 a 5 (en costo y latencia, 5 = más barato y más rápido)
const opciones = [
  { nombre: "Modelo comercial de frontera por API", calidad: 5, costo: 2, privacidad: 3, latencia: 4 },
  { nombre: "Modelo abierto en servidor propio", calidad: 3, costo: 4, privacidad: 5, latencia: 3 },
  { nombre: "Modelo abierto a través de un intermediario", calidad: 4, costo: 4, privacidad: 3, latencia: 3 },
];

// Cuánto pesa cada criterio para tu caso (suman 1)
const pesos = { calidad: 0.4, costo: 0.2, privacidad: 0.3, latencia: 0.1 };

// Los criterios salen de las claves de "pesos": así la misma función sirve
// para la matriz de 4 criterios y para la del reto (6 criterios).
const criteriosDe = (pesos) => Object.keys(pesos);

// 1. Suma de puntaje × peso en los cuatro criterios, con 2 decimales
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

// 3. La de mayor puntaje entre las que tienen privacidad >= minimo, o null
function elegir(opciones, pesos, minimo) {
  const candidatas = opciones.filter((o) => o.privacidad >= minimo);
  if (candidatas.length === 0) return null;
  return candidatas.reduce((mejor, o) => (puntaje(o, pesos) > puntaje(mejor, pesos) ? o : mejor));
}

console.log(ranking(opciones, pesos));

// ---------------------------------------------------------------------------
// Extra: imprime la matriz con el mismo formato de la tabla de la actividad
// (Opción | Calidad | Costo | Privacidad | Latencia | Total + fila de pesos)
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
    ["⚖️  Peso", ...criteriosDe(pesos).map((c) => coma(pesos[c])), "Σ = 1"],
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

// Escenario 1: la tabla de la actividad (bot de una tienda de barrio, pesa más el costo)
const opcionesTienda = [
  { nombre: "🏢 Comercial por API", calidad: 5, costo: 2, privacidad: 3, latencia: 4 },
  { nombre: "💻 Abierto en servidor propio", calidad: 3, costo: 4, privacidad: 5, latencia: 3 },
  { nombre: "🔀 Abierto vía intermediario", calidad: 4, costo: 4, privacidad: 3, latencia: 3 },
];
const pesosTienda = { calidad: 0.3, costo: 0.4, privacidad: 0.1, latencia: 0.2 };
imprimirMatriz("🏪 Bot de una tienda de barrio · precios y horarios", opcionesTienda, pesosTienda);

// Escenario 2: las mismas opciones con los pesos de "tu asistente" (pesan calidad y privacidad)
imprimirMatriz("🎓 Asistente Riwi · mismas opciones, pesos del asistente", opciones, pesos);
console.log("Privacidad ≥ 4:", elegir(opciones, pesos, 4)?.nombre ?? null);
console.log("Privacidad ≥ 6:", elegir(opciones, pesos, 6)?.nombre ?? null);

// Escenario 3: los modelos medidos en la Bitácora (vía Groq, datos de pruebas/comparar_modelos.mjs)
const modelosMedidos = [
  { nombre: "GPT-OSS 20B", calidad: 5, costo: 4, privacidad: 3, latencia: 4 },
  { nombre: "GPT-OSS 120B", calidad: 4, costo: 3, privacidad: 3, latencia: 3 },
  { nombre: "Qwen 3.8 27B", calidad: 5, costo: 5, privacidad: 3, latencia: 5 },
];
const pesosBitacora = { calidad: 0.35, costo: 0.15, privacidad: 0.3, latencia: 0.2 };
imprimirMatriz("📒 Bitácora · modelos medidos con los 5 casos", modelosMedidos, pesosBitacora);

// Escenario 4: el RETO de la semana (6 criterios, pesos que suman 100 %).
// Puntajes justificados en Bitacora.md (sección "Reto"), con las respuestas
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
