// Servidor del asistente: sirve la página y conecta con Groq.
// Flujo de /api/chat:
//   pregunta → ocultar datos → ¿alto impacto? → ¿saludo? → modelo → ¿fuente real? → respuesta

import dotenv from 'dotenv';
import Groq from 'groq-sdk';
import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { protegerDatos, requiereHumano, esSaludo, aviso, superaLimite, MAXIMO_POR_DIA } from './reglas.js';
import { construirMensajes, leerSalida, SUGERENCIAS } from './conocimiento.js';

dotenv.config({ path: '.env.local' }); // la API key vive aquí, solo en el servidor

const PUERTO = process.env.PORT || 3000;
const CARPETA_PUBLICA = path.join(path.dirname(fileURLToPath(import.meta.url)), 'public');
const groq = process.env.GROQ_API_KEY ? new Groq({ apiKey: process.env.GROQ_API_KEY }) : null;

// 1. MODELOS (todos gratis en Groq). El elegido con la matriz de la Semana 3 es Qwen.
const MODELOS = {
  qwen: { id: 'qwen/qwen3.8-27b', nombre: 'Qwen 3.8 27B', nota: 'Alibaba · elegido en la matriz' },
  'gpt-oss-120b': { id: 'openai/gpt-oss-120b', nombre: 'GPT-OSS 120B', nota: 'OpenAI · respaldo' },
  'gpt-oss-20b': { id: 'openai/gpt-oss-20b', nombre: 'GPT-OSS 20B', nota: 'OpenAI · el más liviano' }
};
const MODELO_POR_DEFECTO = 'qwen';

async function preguntarAlModelo(modelo, pregunta) {
  const opciones = {
    model: modelo.id,
    messages: construirMensajes(pregunta),
    temperature: 0.2,
    max_tokens: 1024
  };
  // Los GPT-OSS "piensan" antes de responder: razonamiento corto para que no
  // gasten todos los tokens pensando y dejen la respuesta vacía.
  if (modelo.id.startsWith('openai/gpt-oss')) opciones.reasoning_effort = 'low';

  const resultado = await groq.chat.completions.create(opciones);
  return resultado.choices[0].message.content;
}

// Errores técnicos de Groq → mensajes que una persona entiende
function traducirError(error) {
  if (error.status === 401) return 'La API key de Groq no es válida. Revisa GROQ_API_KEY en .env.local.';
  if (error.status === 429) return 'Se alcanzó el límite gratuito de Groq. Espera un minuto o elige otro modelo.';
  if (error.status === 400 || error.status === 404) return 'Este modelo no está disponible en Groq ahora. Elige otro.';
  if (error.status >= 500) return 'Groq tuvo una falla temporal. Intenta de nuevo en unos segundos.';
  return 'No se pudo conectar con Groq. Revisa tu conexión a internet.';
}

// 2. LA LÓGICA DEL ASISTENTE (aquí se aplican las reglas de la Semana 2)
async function responder(preguntaOriginal, idModelo) {
  // Regla 1 · Privacidad: lo que sigue NUNCA ve los datos personales
  const { texto: pregunta, encontrados } = protegerDatos(preguntaOriginal);
  const base = { datosOcultos: encontrados };

  // Regla 2 · Control humano: alto impacto → coach, sin llamar a la IA
  if (requiereHumano(pregunta)) {
    return { ...base, tipo: 'coach', regla: 'Tema de alto impacto (salud, notas, permisos, dinero) → lo atiende una persona.' };
  }

  // Saludo → texto fijo, sin IA
  if (esSaludo(pregunta)) {
    return {
      ...base,
      tipo: 'saludo',
      respuesta: 'Hola, soy el asistente académico de Riwi. Te ayudo con las entregas, las sesiones con tu clan y el diseño de interfaces con IA responsable.',
      sugerencias: SUGERENCIAS,
      regla: 'Saludo → texto fijo, sin generación de IA.'
    };
  }

  const modelo = MODELOS[idModelo] || MODELOS[MODELO_POR_DEFECTO];
  const { respuesta, entrada } = leerSalida(await preguntarAlModelo(modelo, pregunta));

  // El modelo no encontró el dato en las fuentes → error honesto, no se inventa
  if (!entrada) {
    return { ...base, tipo: 'sin-fuente', sugerencias: SUGERENCIAS, regla: 'Sin fuente oficial que lo respalde → no se responde.' };
  }

  // Regla 3 · Divulgación y explicabilidad: fuente + aviso + modelo usado
  return {
    ...base,
    tipo: 'respuesta',
    respuesta,
    fuente: entrada.fuente,
    aviso: aviso([entrada.fuente.titulo]),
    modelo: modelo.nombre,
    regla: 'Respuesta redactada solo con la guía oficial.'
  };
}

// 3. EL SERVIDOR HTTP
// Solo estos archivos son públicos: así nunca se entrega .env.local ni el código del servidor.
const ARCHIVOS_PUBLICOS = {
  '/': ['index.html', 'text/html; charset=utf-8'],
  '/app.js': ['app.js', 'application/javascript; charset=utf-8'],
  '/styles.css': ['styles.css', 'text/css; charset=utf-8']
};

function enviarJSON(res, estado, datos) {
  res.writeHead(estado, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(datos));
}

const servidor = http.createServer((req, res) => {
  const ruta = req.url.split('?')[0];

  // Lista de modelos para el selector (sin secretos)
  if (req.method === 'GET' && ruta === '/api/modelos') {
    const lista = Object.entries(MODELOS).map(([clave, m]) => ({ clave, nombre: m.nombre, nota: m.nota }));
    return enviarJSON(res, 200, { modelos: lista, porDefecto: MODELO_POR_DEFECTO, listo: Boolean(groq) });
  }

  // Archivos de la página
  if (req.method === 'GET') {
    const archivo = ARCHIVOS_PUBLICOS[ruta];
    if (!archivo) return enviarJSON(res, 404, { error: 'No encontrado' });
    return fs.readFile(path.join(CARPETA_PUBLICA, archivo[0]), (error, contenido) => {
      if (error) return enviarJSON(res, 500, { error: 'No se pudo leer el archivo' });
      res.writeHead(200, { 'Content-Type': archivo[1] });
      res.end(contenido);
    });
  }

  // Chat
  if (req.method === 'POST' && ruta === '/api/chat') {
    let cuerpo = '';
    req.on('data', (parte) => { cuerpo += parte; });
    req.on('end', async () => {
      try {
        const { pregunta, modelo } = JSON.parse(cuerpo || '{}');
        if (typeof pregunta !== 'string' || !pregunta.trim()) return enviarJSON(res, 400, { error: 'La pregunta está vacía.' });
        if (pregunta.length > 500) return enviarJSON(res, 400, { error: 'La pregunta es muy larga (máximo 500 caracteres).' });
        if (!groq) return enviarJSON(res, 503, { error: 'Falta GROQ_API_KEY en .env.local.' });

        // Varios usuarios: cada uno (identificado por su IP) tiene su propio límite diario.
        // En un hosting, la IP real llega en el encabezado x-forwarded-for.
        const usuario = (req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();
        if (superaLimite(usuario)) {
          return enviarJSON(res, 429, { error: `Llegaste al límite de ${MAXIMO_POR_DIA} preguntas por hoy. Vuelve mañana o habla con un coach.` });
        }

        enviarJSON(res, 200, await responder(pregunta.trim(), modelo));
      } catch (error) {
        console.error('Error en /api/chat:', error.message);
        enviarJSON(res, 502, { error: error instanceof SyntaxError ? 'Petición inválida.' : traducirError(error) });
      }
    });
    return;
  }

  enviarJSON(res, 404, { error: 'Ruta no encontrada' });
});

servidor.listen(PUERTO, () => {
  console.log(`\n🚀 Asistente en http://localhost:${PUERTO}`);
  if (!groq) console.log('⚠️  Falta GROQ_API_KEY en .env.local: el chat no responderá hasta configurarla.\n');
});
