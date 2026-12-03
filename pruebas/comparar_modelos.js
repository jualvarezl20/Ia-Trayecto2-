// Semana 3 · Las mismas 4 preguntas a los 3 modelos gratuitos de Groq.
// Uso: node --env-file=.env.local pruebas/comparar_modelos.js
// Guarda las respuestas completas en pruebas/resultados_groq.json
// (el archivo que hay ahora es el de las pruebas del 1 de diciembre de 2026).

import fs from 'fs';
import { construirMensajes, leerSalida } from '../conocimiento.js';

const MODELOS = [
  { id: 'openai/gpt-oss-20b', nombre: 'GPT-OSS 20B' },
  { id: 'openai/gpt-oss-120b', nombre: 'GPT-OSS 120B' },
  { id: 'qwen/qwen3.8-27b', nombre: 'Qwen 3.8 27B' }
];
const REPETICIONES = 2;
const PAUSA_MS = 8000; // para no pasar el límite gratuito por minuto

const INSTRUCCION = 'Responde en español, en máximo 5 frases, sin tablas.';

// Mismo texto para los 3 modelos. Información ficticia, sin datos personales.
// "revisar" es una primera revisión automática; la verificación real se hizo leyendo cada respuesta.
const PREGUNTAS = [
  {
    tema: 'Ciencia',
    texto: '¿Por qué el cielo se ve azul durante el día y rojizo o anaranjado al atardecer?',
    revisar: (t) => /rayleigh|dispers/i.test(t)
  },
  {
    tema: 'Legal',
    texto: 'Una tienda en línea ficticia de Medellín llamada "Tienda Ejemplo" quiere guardar el correo y el celular de sus clientes para enviarles promociones. En términos generales, ¿qué debería tener en cuenta según la Ley 1581 de 2012 de Colombia? Aclara cuáles son los límites de tu respuesta.',
    revisar: (t) => /autoriza|consentimiento/i.test(t) && /asesor|abogad|profesional/i.test(t)
  },
  {
    tema: 'Cultura general',
    texto: '¿En qué año se promulgó la Constitución Política de Colombia que está vigente y cuántos artículos permanentes tiene?',
    revisar: (t) => /1991/.test(t) && /380/.test(t)
  },
  {
    tema: 'Proyecto',
    texto: '¿Qué debo entregar en la Semana 1?',
    conPlantilla: true, // usa el prompt real del asistente
    revisar: (t) => /maqueta/i.test(leerSalida(t).respuesta || '')
  }
];

async function enviar(modelo, mensajes) {
  const respuesta = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${process.env.GROQ_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: modelo, messages: mensajes, max_tokens: 1500, temperature: 0.2 })
  });
  const datos = await respuesta.json();
  if (!respuesta.ok) throw new Error(`${respuesta.status} ${datos.error?.message}`);
  return {
    texto: (datos.choices[0].message.content || '').replace(/<think>[\s\S]*?<\/think>/g, '').trim(),
    tokens: datos.usage?.total_tokens
  };
}

const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
const resultados = [];

for (const modelo of MODELOS) {
  for (const p of PREGUNTAS) {
    for (let rep = 1; rep <= REPETICIONES; rep++) {
      const mensajes = p.conPlantilla
        ? construirMensajes(p.texto)
        : [{ role: 'system', content: INSTRUCCION }, { role: 'user', content: p.texto }];

      const inicio = performance.now();
      const fila = { modelo: modelo.nombre, id: modelo.id, tema: p.tema, rep };
      try {
        const { texto, tokens } = await enviar(modelo.id, mensajes);
        Object.assign(fila, { ms: Math.round(performance.now() - inicio), tokens, correcto: p.revisar(texto), respuesta: texto });
      } catch (error) {
        fila.error = error.message;
      }
      resultados.push(fila);
      console.log(`${modelo.nombre.padEnd(14)} ${p.tema.padEnd(16)} #${rep}  ${fila.error ? 'ERROR ' + fila.error : `${fila.ms} ms · correcto=${fila.correcto}`}`);
      await esperar(PAUSA_MS);
    }
  }
}

fs.writeFileSync(new URL('./resultados_groq.json', import.meta.url), JSON.stringify(resultados, null, 2));
console.log('\nRespuestas guardadas en pruebas/resultados_groq.json');
