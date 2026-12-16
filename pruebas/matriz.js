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

// Revisa que los pesos sumen 1 (100 %)
function validarPesos(pesos) {
  const suma = Math.round(criteriosDe(pesos).reduce((s, c) => s + pesos[c], 0) * 100) / 100;
  if (suma !== 1) throw new Error(`Los pesos deben sumar 1 y suman ${suma}`);
}

// Imprime la matriz como tabla: una fila por modelo, más la fila de pesos
function imprimirMatriz(titulo, opciones, pesos, nombres) {
  validarPesos(pesos);
  console.log(`\n${titulo}`);

  const filas = opciones.map((o) => {
    const fila = { Modelo: o.nombre };
    criteriosDe(pesos).forEach((c) => { fila[nombres[c]] = o[c]; });
    fila.Total = puntaje(o, pesos);
    return fila;
  });

  const filaPesos = { Modelo: 'Peso' };
  criteriosDe(pesos).forEach((c) => { filaPesos[nombres[c]] = `${Math.round(pesos[c] * 100)} %`; });
  filaPesos.Total = '100 %';

  console.table([...filas, filaPesos]);
  console.log(`Modelo elegido: ${ranking(opciones, pesos)[0]}`);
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
