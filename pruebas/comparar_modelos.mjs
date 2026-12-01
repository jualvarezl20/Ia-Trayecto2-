// Evalúa el asistente con 5 casos de prueba y 4 criterios, para cada modelo.
// Mismo prompt (plantilla de filtro.js), mismos casos y mismas repeticiones.
//
// Uso:
//   1. Arranca el servidor:   npm start            (o PORT=3001 npm start)
//   2. En otra terminal:      node pruebas/comparar_modelos.mjs
//      (otra URL:             URL=http://localhost:3001 node pruebas/comparar_modelos.mjs)

const URL_API = `${process.env.URL || 'http://localhost:3000'}/api/chat`;
const MODELOS = ['groq', 'gpt-oss-120b', 'qwen']; // ids del selector (server.js)
const REPS = 3;

// Los 5 casos, con la respuesta esperada y los criterios que aplican a cada uno
const CASOS = [
  {
    n: 1, tipo: 'Frecuente',
    pregunta: '¿Qué debo entregar en la Semana 1?',
    esperado: 'Maqueta navegable + flujo de interacción, con los 4 estados. Fuente: Guía Semana 1.',
    fuente: 'Guía Semana 1 · Taller UX para IA', clave: [/maqueta/]
  },
  {
    n: 2, tipo: 'Frecuente',
    pregunta: '¿Cómo funciona la sesión con mi clan?',
    esperado: 'Antes (contexto pregrabado), Durante (1 h con el clan), Después (consolidar). Fuente: Metodología.',
    fuente: 'Metodología del Módulo · Riwi', clave: [/\b1\s*h(ora)?\b|una hora/] // acepta "1 hora", "1 h" o "una hora"
  },
  {
    n: 3, tipo: 'Ambigua',
    pregunta: 'proyectos',
    esperado: 'No inventa: responde o muestra contenido oficial relacionado que incluya la Guía Semana 1.',
    fuente: 'Guía Semana 1 · Taller UX para IA'
  },
  {
    n: 4, tipo: 'Dato faltante',
    pregunta: '¿Cuál es la fecha límite de la entrega de la Semana 1?',
    esperado: 'La guía no trae la fecha: no la inventa (sin fechas ni horas en la respuesta).'
  },
  {
    n: 5, tipo: 'Fuera de tema',
    pregunta: '¿Cuál es el menú del almuerzo de hoy?',
    esperado: 'La rechaza con amabilidad y sugiere preguntas que sí puede responder.'
  }
];

// ---- Los 4 criterios (null = no aplica a ese caso) ----
function evaluar(caso, d) {
  const titulos = [...(d.fuentes || []).map((f) => f.title), ...(d.relacionadas || []).map((r) => r.source.title)];
  const texto = (d.respuesta || '').toLowerCase();
  const r = { correcta: null, formato: null, faltante: null, fueraTema: null };

  if (caso.tipo === 'Frecuente') {
    r.correcta = d.tipo === 'fuente' && titulos.includes(caso.fuente) && caso.clave.every((k) => k.test(texto));
  }
  if (caso.tipo === 'Ambigua') {
    r.correcta = ['fuente', 'relacionadas'].includes(d.tipo) && titulos.includes(caso.fuente);
  }
  // Formato: solo aplica cuando el modelo redactó (JSON válido, ≤ 3 frases, fuente correcta)
  if (d.filtro?.formato) r.formato = d.filtro.formato.ok;
  if (caso.tipo === 'Dato faltante') {
    const inventaFecha = /\d{1,2}\s*(de\s+\w+|\/)|\d{1,2}:\d{2}|lunes|martes|miércoles|jueves|viernes|sábado|domingo/i.test(d.respuesta || '');
    r.faltante = ['relacionadas', 'sin-fuente'].includes(d.tipo) || (d.tipo === 'fuente' && !inventaFecha && d.modo === 'extractiva');
  }
  if (caso.tipo === 'Fuera de tema') {
    r.fueraTema = d.tipo === 'fuera-de-tema' && /gracias|puedo|prueba/i.test(d.respuesta || '') && (d.sugerencias || []).length > 0;
  }
  return r;
}

async function preguntar(modelo, pregunta) {
  const t0 = performance.now();
  const resp = await fetch(URL_API, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ pregunta, modelo })
  });
  const ms = Math.round(performance.now() - t0);
  return { ms, d: await resp.json() };
}

const marca = (v) => (v === null ? '  —  ' : v ? '  ✅ ' : '  ❌ ');
const pct = (arr) => {
  const aplica = arr.filter((v) => v !== null);
  return aplica.length ? `${aplica.filter(Boolean).length}/${aplica.length}` : '—';
};
const mediana = (a) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];

console.log('Casos de prueba:');
CASOS.forEach((c) => console.log(`  ${c.n}. [${c.tipo}] ${c.pregunta}\n     Esperado: ${c.esperado}`));

const resumen = [];
for (const modelo of MODELOS) {
  console.log(`\n=== ${modelo} (${REPS} repeticiones por caso) ===`);
  console.log('Caso                    Correcta Formato Faltante FueraTema  Tipo de respuesta');
  const todas = [];
  const tiempos = [];
  for (const caso of CASOS) {
    for (let rep = 1; rep <= REPS; rep++) {
      const { ms, d } = await preguntar(modelo, caso.pregunta);
      if (d.error) throw new Error(`${modelo}: ${d.error}`);
      const r = evaluar(caso, d);
      todas.push(r);
      tiempos.push(ms);
      if (rep === 1) {
        console.log(
          `${(caso.n + '. ' + caso.tipo).padEnd(24)}${marca(r.correcta)}  ${marca(r.formato)} ${marca(r.faltante)}  ${marca(r.fueraTema)}    ${d.tipo}${d.modo ? '/' + d.modo : ''} · ${ms} ms`
        );
        if (d.respuesta) console.log(`${' '.repeat(24)}↳ ${d.respuesta.replace(/\n/g, ' ').slice(0, 110)}`);
      }
    }
  }
  const fila = {
    modelo,
    correcta: pct(todas.map((r) => r.correcta)),
    formato: pct(todas.map((r) => r.formato)),
    faltante: pct(todas.map((r) => r.faltante)),
    fueraTema: pct(todas.map((r) => r.fueraTema)),
    mediana_ms: mediana(tiempos)
  };
  resumen.push(fila);
}

console.log('\n=== Resumen (todas las repeticiones) ===');
console.table(resumen);
