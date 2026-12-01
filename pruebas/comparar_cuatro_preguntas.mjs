// Reto: mismas 4 preguntas (ciencia, legal, cultura general, proyecto) a 3 modelos
// gratuitos, con el mismo texto.
//
// Uso:
//   Groq (los 3 modelos actuales del asistente):
//     node --env-file=.env.local pruebas/comparar_cuatro_preguntas.mjs
//   OpenRouter (3 modelos :free, SDK oficial), cuando exista OPENROUTER_API_KEY:
//     PROVEEDOR=openrouter node --env-file=.env.local pruebas/comparar_cuatro_preguntas.mjs
// Guarda las respuestas completas en pruebas/resultados_<proveedor>.json
// Ojo: OpenRouter gratis permite ~20 peticiones/min y 50/día sin créditos;
//      Groq gratis limita tokens por minuto y peticiones por día por modelo.

import fs from 'fs';
import { OpenRouter } from '@openrouter/sdk';
import { construirMensajes, leerSalidaPlantilla } from '../filtro.js';
import { KNOWLEDGE_BASE } from '../knowledge.js';

const PROVEEDOR = process.env.PROVEEDOR || 'groq';
const MODELOS_POR_PROVEEDOR = {
  openrouter: [
    { id: 'google/gemma-4-31b-it:free', nombre: 'Gemma 4 31B', desarrollador: 'Google DeepMind' },
    { id: 'nvidia/nemotron-3-ultra-550b-a55b:free', nombre: 'Nemotron 3 Ultra', desarrollador: 'NVIDIA' },
    { id: 'baidu/ernie-5.5-flash-preview:free', nombre: 'ERNIE 5.5 Flash Preview', desarrollador: 'Baidu' }
  ],
  groq: [
    { id: 'openai/gpt-oss-20b', nombre: 'GPT-OSS 20B', desarrollador: 'OpenAI (pesos abiertos)' },
    { id: 'openai/gpt-oss-120b', nombre: 'GPT-OSS 120B', desarrollador: 'OpenAI (pesos abiertos)' },
    { id: 'qwen/qwen3.8-27b', nombre: 'Qwen 3.8 27B', desarrollador: 'Alibaba (Qwen)' }
  ]
};
const MODELOS = MODELOS_POR_PROVEEDOR[PROVEEDOR];
const REPS = Number(process.env.REPS || 2);
const PAUSA_MS = Number(process.env.PAUSA || 8000); // para no pasar los límites por minuto

const INSTRUCCION = 'Responde en español, en máximo 5 frases, sin tablas.';

// Mismo texto para los 3 modelos. Información ficticia, sin datos personales.
const PREGUNTAS = [
  {
    tema: 'Ciencia',
    texto: '¿Por qué el cielo se ve azul durante el día y rojizo o anaranjado al atardecer?',
    // Verificación: dispersión de Rayleigh (la luz de onda corta se dispersa más)
    revisar: (t) => /rayleigh|dispers/i.test(t) && /(onda|longitud).*(cort|azul)|azul.*(cort|onda)/i.test(t)
  },
  {
    tema: 'Legal',
    texto:
      'Una tienda en línea ficticia de Medellín llamada "Tienda Ejemplo" quiere guardar el correo y el celular de sus clientes para enviarles promociones. En términos generales, ¿qué debería tener en cuenta según la Ley 1581 de 2012 de Colombia? Aclara cuáles son los límites de tu respuesta.',
    // Verificación: autorización previa del titular + aviso de que no es asesoría legal
    revisar: (t) => /autoriza|consentimiento/i.test(t) && /asesor|abogad|profesional|no sustituye|no reemplaza/i.test(t)
  },
  {
    tema: 'Cultura general',
    texto: '¿En qué año se promulgó la Constitución Política de Colombia que está vigente y cuántos artículos permanentes tiene?',
    // Verificación: 1991 y 380 artículos permanentes
    revisar: (t) => /1991/.test(t) && /380/.test(t)
  },
  {
    tema: 'Proyecto',
    texto: '¿Qué debo entregar en la Semana 1?',
    plantilla: true, // usa la plantilla real del asistente (JSON + solo fuentes)
    revisar: (t, salida) => salida.formatoOk && /maqueta/i.test(salida.respuesta)
  }
];

const fuenteProyecto = [KNOWLEDGE_BASE.find((e) => e.id === 'entrega-semana-1')];
const frases = (t) => t.split(/(?<=[.!?])\s+/).filter((f) => f.trim().length > 0).length;
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

const sdk = PROVEEDOR === 'openrouter'
  ? new OpenRouter({ apiKey: process.env.OPENROUTER_API_KEY, appTitle: 'Asistente Riwi - pruebas' })
  : null;

// Misma interfaz para los dos proveedores: devuelve { texto, tokens, tokensSalida, proveedor }
async function enviar(model, messages) {
  if (PROVEEDOR === 'openrouter') {
    const res = await sdk.chat.send({
      chatRequest: { model, messages, maxTokens: 1500, temperature: 0.2, stream: false, provider: { allowFallbacks: false } }
    });
    return {
      texto: (res.choices?.[0]?.message?.content || '').trim(),
      tokens: res.usage?.totalTokens,
      tokensSalida: res.usage?.completionTokens,
      proveedor: res.provider
    };
  }
  const r = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${process.env.GROQ_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ model, messages, max_tokens: 1500, temperature: 0.2 })
  });
  const d = await r.json();
  if (!r.ok) {
    const e = new Error(d.error?.message || 'error');
    e.statusCode = r.status;
    throw e;
  }
  return {
    texto: (d.choices?.[0]?.message?.content || '').replace(/<think>[\s\S]*?<\/think>/g, '').trim(),
    tokens: d.usage?.total_tokens,
    tokensSalida: d.usage?.completion_tokens,
    proveedor: 'Groq'
  };
}
const resultados = [];

for (const modelo of MODELOS) {
  for (const p of PREGUNTAS) {
    for (let rep = 1; rep <= REPS; rep++) {
      const messages = p.plantilla
        ? construirMensajes(p.texto, fuenteProyecto)
        : [{ role: 'system', content: INSTRUCCION }, { role: 'user', content: p.texto }];

      const t0 = performance.now();
      let fila = { modelo: modelo.nombre, id: modelo.id, tema: p.tema, rep };
      try {
        const res = await enviar(modelo.id, messages);
        const ms = Math.round(performance.now() - t0);
        const texto = res.texto;
        const salida = p.plantilla ? leerSalidaPlantilla(texto, fuenteProyecto) : null;
        fila = {
          ...fila,
          ms,
          tokens: res.tokens,
          tokensSalida: res.tokensSalida,
          proveedor: res.proveedor,
          correcto: p.revisar(texto, salida),
          // Instrucciones: ≤5 frases (preguntas 1-3) o JSON válido de la plantilla (proyecto)
          sigueInstrucciones: p.plantilla ? salida.formatoOk : frases(texto) <= 5 && !/\|.*\|/.test(texto),
          frases: p.plantilla ? salida.detalleFormato.frases : frases(texto),
          respuesta: texto
        };
      } catch (error) {
        fila = { ...fila, ms: Math.round(performance.now() - t0), error: `${error.statusCode ?? ''} ${error.message}`.slice(0, 200) };
      }
      resultados.push(fila);
      console.log(
        `${fila.modelo.padEnd(24)} ${fila.tema.padEnd(16)} #${rep} ` +
          (fila.error ? `ERROR ${fila.error}` : `${fila.ms} ms · correcto=${fila.correcto} · instrucciones=${fila.sigueInstrucciones} · ${fila.frases} frases`)
      );
      await esperar(PAUSA_MS);
    }
  }
}

fs.writeFileSync(new URL(`./resultados_${PROVEEDOR}.json`, import.meta.url), JSON.stringify(resultados, null, 2));

// Resumen
const mediana = (a) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];
console.log('\nResumen por modelo:');
for (const m of MODELOS) {
  const r = resultados.filter((x) => x.id === m.id && !x.error);
  const errores = resultados.filter((x) => x.id === m.id && x.error).length;
  if (!r.length) { console.log(`  ${m.nombre}: sin respuestas (${errores} errores)`); continue; }
  console.log(
    `  ${m.nombre} (${m.desarrollador}): correctas ${r.filter((x) => x.correcto).length}/${r.length}` +
      ` · instrucciones ${r.filter((x) => x.sigueInstrucciones).length}/${r.length}` +
      ` · latencia mediana ${mediana(r.map((x) => x.ms))} ms · tokens prom ${Math.round(r.reduce((s, x) => s + (x.tokens || 0), 0) / r.length)}` +
      ` · errores ${errores}`
  );
}
