import dotenv from 'dotenv';
import Groq from 'groq-sdk';
import http from 'http';
import fs from 'fs';
import path from 'path';
import url from 'url';
import { catalogoGratis, validarGratis, preguntarOpenRouter, openRouterConfigurado } from './openrouter.js';
import {
  filtrarPregunta,
  verificarRespuesta,
  respuestaExtractiva,
  sugerencias,
  formatoRelacionado,
  construirMensajes,
  leerSalidaPlantilla,
  FUERA_DE_TEMA,
  SALUDO
} from './filtro.js';

// Cargar .env.local específicamente
dotenv.config({ path: '.env.local' });

// 1. INICIALIZAR GROQ (opcional: solo si hay API key)
const groq = process.env.GROQ_API_KEY
  ? new Groq({ apiKey: process.env.GROQ_API_KEY })
  : null;

// 1.1 CATÁLOGO DE MODELOS DISPONIBLES
// Para cambiar un modelo de Hugging Face, reemplaza `model` por el id que
// aparece en la página del modelo (huggingface.co/<org>/<modelo>).
// Debe tener disponible "Inference Providers" en esa página.
const HF_ROUTER_URL = 'https://router.huggingface.co/v1/chat/completions';

// Modelos activos: todos servidos por Groq (nivel gratuito).
// Los modelos de Hugging Face quedan listos más abajo pero desactivados,
// porque la cuenta de HF no tiene créditos (ver REPORTE_MODELOS_HF.md).
const MODELOS = {
  groq: {
    provider: 'groq',
    model: 'openai/gpt-oss-20b',
    label: 'GPT-OSS 20B',
    descripcion: 'OpenAI · rápido, el modelo original del proyecto'
  },
  'gpt-oss-120b': {
    provider: 'groq',
    model: 'openai/gpt-oss-120b',
    label: 'GPT-OSS 120B',
    descripcion: 'OpenAI · más grande, respuestas más completas'
  },
  qwen: {
    provider: 'groq',
    model: 'qwen/qwen3.8-27b',
    label: 'Qwen 3.8 27B',
    descripcion: 'Alibaba · elegido en la matriz del reto'
  }
};

// Para reactivar Hugging Face (cuando haya créditos), copia estas entradas dentro de MODELOS.
// eslint-disable-next-line no-unused-vars
const MODELOS_HUGGINGFACE = {
  llama: {
    provider: 'huggingface',
    model: 'meta-llama/Llama-3.1-8B-Instruct',
    label: 'Llama 3.1 8B (HF)',
    descripcion: 'Meta · vía Hugging Face'
  },
  'qwen-hf': {
    provider: 'huggingface',
    model: 'Qwen/Qwen3-30B-A3B-Instruct-2507',
    label: 'Qwen 3 30B (HF)',
    descripcion: 'Alibaba · vía Hugging Face'
  },
  deepseek: {
    provider: 'huggingface',
    model: 'deepseek-ai/DeepSeek-V3.1',
    label: 'DeepSeek V3.1 (HF)',
    descripcion: 'DeepSeek · vía Hugging Face'
  }
};

// Modelo elegido con la matriz del reto (ver Bitacora.md): Qwen 3.8 27B vía Groq.
const MODELO_ELEGIDO = 'qwen';
// Modelo gratuito de OpenRouter sugerido para la siguiente prueba (aún sin medir:
// falta OPENROUTER_API_KEY). Aparece primero en su grupo del selector.
const MODELO_OPENROUTER_SUGERIDO = 'google/gemma-4-31b-it:free';
const PREFIJO_OR = 'or:'; // ids del selector: "or:<id de OpenRouter>"

function modeloPorDefecto() {
  if (modeloDisponible(MODELOS[MODELO_ELEGIDO])) return MODELO_ELEGIDO;
  return openRouterConfigurado() ? PREFIJO_OR + MODELO_OPENROUTER_SUGERIDO : 'groq';
}

// Devuelve la configuración del modelo pedido (Groq fijo u OpenRouter gratis validado)
async function resolverModelo(idModelo) {
  if (idModelo.startsWith(PREFIJO_OR)) {
    const info = await validarGratis(idModelo.slice(PREFIJO_OR.length));
    if (!info) return null;
    return { provider: 'openrouter', model: info.id, label: info.nombre };
  }
  return MODELOS[idModelo] || null;
}

function modeloDisponible(m) {
  if (m.provider === 'huggingface') return Boolean(process.env.HF_TOKEN);
  if (m.provider === 'groq') return Boolean(groq);
  if (m.provider === 'openrouter') return openRouterConfigurado();
  return false;
}

// Llamada a Hugging Face Inference Providers (API compatible con OpenAI)
async function preguntarHuggingFace(model, messages, opts = {}) {
  const resp = await fetch(HF_ROUTER_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${process.env.HF_TOKEN}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      model,
      messages,
      max_tokens: opts.max_tokens ?? 1024,
      temperature: opts.temperature ?? 0.2,
      ...(opts.extra || {})
    })
  });

  if (!resp.ok) {
    const detalle = await resp.text();
    const error = new Error(`Hugging Face respondió ${resp.status}: ${detalle}`);
    error.status = resp.status;
    error.motivo = traducirErrorHF(resp.status, detalle);
    throw error;
  }

  const data = await resp.json();
  return quitarRazonamiento(data.choices[0].message.content);
}

// Algunos modelos (Qwen3, DeepSeek-R1) incluyen su razonamiento en <think>…</think>
function quitarRazonamiento(texto) {
  return (texto || '').replace(/<think>[\s\S]*?<\/think>/g, '').trim();
}

// Llama al modelo indicado sin importar el proveedor
function llamarModelo(config, mensajes, opts) {
  if (config.provider === 'openrouter') return preguntarOpenRouter(config.model, mensajes, opts);
  return config.provider === 'huggingface'
    ? preguntarHuggingFace(config.model, mensajes, opts)
    : preguntarGroq(config.model, mensajes, opts);
}

// Convierte los errores técnicos de Hugging Face en mensajes entendibles
function traducirErrorHF(status, detalle) {
  if (status === 401) return 'El token de Hugging Face no es válido o no tiene permiso de Inference.';
  if (status === 402) return 'La cuenta de Hugging Face no tiene créditos de Inference Providers.';
  if (status === 429) return 'Hugging Face limitó las peticiones. Espera un momento e inténtalo de nuevo.';
  if (detalle.includes('model_not_supported')) return 'Este modelo ya no está disponible en los proveedores de Hugging Face.';
  return 'Hugging Face no pudo responder en este momento.';
}

// Convierte los errores de Groq en mensajes claros (límite, modelo, conexión)
function traducirErrorGroq(error) {
  const status = error.status;
  if (status === 401) return 'La API key de Groq no es válida. Revisa GROQ_API_KEY en el servidor.';
  if (status === 429) return 'Se alcanzó el límite de uso gratuito de Groq para este modelo (tokens por minuto o peticiones por día). Espera un momento o elige otro modelo.';
  if (status === 404 || status === 400) return 'Este modelo no está disponible en Groq en este momento. Elige otro del selector.';
  if (status >= 500) return 'Groq tuvo una falla temporal. Intenta de nuevo en unos segundos.';
  if (!status) return 'No se pudo conectar con Groq. Revisa tu conexión a internet.';
  return 'Groq no pudo responder en este momento.';
}

async function preguntarGroq(model, messages, opts = {}) {
  try {
    return await preguntarGroqSinTraducir(model, messages, opts);
  } catch (error) {
    if (error.motivo) throw error;
    error.motivo = traducirErrorGroq(error);
    throw error;
  }
}

async function preguntarGroqSinTraducir(model, messages, opts = {}) {
  const message = await groq.chat.completions.create({
    messages,
    model,
    max_tokens: opts.max_tokens ?? 1024,
    temperature: opts.temperature ?? 0.2,
    ...(opts.extra || {})
  });
  return quitarRazonamiento(message.choices[0].message.content);
}

// 2. CONFIGURACIÓN DEL SERVIDOR
const PORT = process.env.PORT || 3000;
const __dirname = path.dirname(url.fileURLToPath(import.meta.url));

// 3. CREAR EL SERVIDOR HTTP
const server = http.createServer(async (req, res) => {
  // Permitir CORS (importante para que el frontend pueda llamar al backend)
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.writeHead(200);
    res.end();
    return;
  }

  // RUTA: Lista de modelos para el selector del frontend (sin secretos)
  if (req.method === 'GET' && req.url === '/api/models') {
    const lista = Object.entries(MODELOS).map(([id, m]) => ({
      id,
      label: m.label,
      descripcion: m.descripcion,
      provider: m.provider,
      grupo: 'Groq · gratis',
      disponible: modeloDisponible(m)
    }));

    // Modelos gratuitos de OpenRouter (catálogo actualizado, solo :free con precio 0)
    let avisoOpenRouter = null;
    try {
      const gratis = await catalogoGratis();
      const orden = (m) => (m.id === MODELO_OPENROUTER_SUGERIDO ? 0 : 1);
      const ordenados = [...gratis].sort((a, b) => orden(a) - orden(b) || a.nombre.localeCompare(b.nombre));
      const deOpenRouter = ordenados.map((m) => ({
        id: PREFIJO_OR + m.id,
        label: m.nombre,
        descripcion: `${m.desarrollador} · gratis${m.id === MODELO_OPENROUTER_SUGERIDO ? ' · sugerido (pendiente de probar)' : ''}`,
        provider: 'openrouter',
        grupo: 'OpenRouter · gratis (:free)',
        disponible: openRouterConfigurado()
      }));
      // Primero el grupo que se puede usar: OpenRouter si hay clave; si no, Groq
      if (openRouterConfigurado()) lista.unshift(...deOpenRouter);
      else lista.push(...deOpenRouter);
      if (!openRouterConfigurado()) avisoOpenRouter = 'Falta configurar OPENROUTER_API_KEY en el servidor.';
    } catch (error) {
      console.warn('No se pudo leer el catálogo de OpenRouter:', error.message);
      avisoOpenRouter = 'No se pudo consultar el catálogo de OpenRouter.';
    }

    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ modelos: lista, porDefecto: modeloPorDefecto(), avisoOpenRouter }));
    return;
  }

  // RUTA: Servir archivos estáticos. SOLO los de esta lista: así nunca se
  // entregan .env.local (las API keys), server.js ni otros archivos internos.
  if (req.method === 'GET') {
    const PUBLICOS = {
      '/': ['index.html', 'text/html; charset=utf-8'],
      '/index.html': ['index.html', 'text/html; charset=utf-8'],
      '/app.js': ['app.js', 'application/javascript; charset=utf-8'],
      '/styles.css': ['styles.css', 'text/css; charset=utf-8']
    };
    const ruta = req.url.split('?')[0];
    const archivo = PUBLICOS[ruta];

    if (!archivo) {
      res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end('<h1>404 - Archivo no encontrado</h1>');
      return;
    }

    fs.readFile(path.join(__dirname, archivo[0]), (err, data) => {
      if (err) {
        res.writeHead(500, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end('<h1>500 - Error al leer el archivo</h1>');
        return;
      }
      res.writeHead(200, { 'Content-Type': archivo[1] });
      res.end(data);
    });
    return;
  }

  // RUTA: API de chat con Groq
  if (req.method === 'POST' && req.url === '/api/chat') {
    let body = '';

    req.on('data', (chunk) => {
      body += chunk.toString();
    });

    req.on('end', async () => {
      try {
        const { pregunta, modelo } = JSON.parse(body);

        if (!pregunta) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'Pregunta vacía' }));
          return;
        }

        const idModelo = modelo || modeloPorDefecto();
        const config = await resolverModelo(idModelo);

        if (!config) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({
            error: idModelo.startsWith(PREFIJO_OR)
              ? 'Ese modelo no es una variante gratuita (:free) disponible hoy en OpenRouter, así que no se usa. Elige otro del selector.'
              : `Modelo desconocido: ${idModelo}`
          }));
          return;
        }

        if (!modeloDisponible(config)) {
          res.writeHead(503, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: `Falta configurar la API key en el servidor para ${config.label}.` }));
          return;
        }

        const modeloInfo = { id: idModelo, label: config.label, model: config.model };
        const responder = (datos) => {
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ modelo: modeloInfo, ...datos }));
        };

        // PASOS 1-2: filtro (búsqueda local + clasificador IA).
        // El clasificador usa el modelo rápido de Groq si está disponible.
        const configFiltro = modeloDisponible(MODELOS.groq) ? MODELOS.groq : config;
        const filtro = await filtrarPregunta(pregunta, (msgs, opts) => {
          const extra = { response_format: { type: 'json_object' } };
          // GPT-OSS razona antes de responder: razonamiento corto para que
          // no gaste todos los tokens pensando y sí devuelva el JSON
          if (configFiltro.model.startsWith('openai/gpt-oss')) extra.reasoning_effort = 'low';
          return llamarModelo(configFiltro, msgs, { ...opts, extra });
        });
        const diagnostico = { metodo: filtro.metodo, intencion: filtro.intencion };

        // Saludo: texto fijo (sin IA, cero riesgo de invención) + sugerencias
        if (filtro.intencion === 'saludo') {
          return responder({
            tipo: 'conversacional',
            respuesta: SALUDO,
            fuentes: [],
            sugerencias: sugerencias(filtro.ranking),
            filtro: diagnostico
          });
        }

        // Sin respuesta exacta pero con contenido relacionado → textos oficiales
        // literales (sin redacción de IA); si no hay nada relacionado → sin fuente
        const responderSinExacta = (relacionados, motivo) => {
          if (relacionados.length) {
            return responder({
              tipo: 'relacionadas',
              respuesta: null,
              relacionadas: relacionados.map(formatoRelacionado),
              fuentes: relacionados.map((e) => e.source),
              filtro: { ...diagnostico, motivo }
            });
          }
          return responder({
            tipo: 'sin-fuente',
            respuesta: null,
            fuentes: [],
            sugerencias: sugerencias(filtro.ranking),
            filtro: { ...diagnostico, motivo }
          });
        };

        // Fuera de tema y sin nada relacionado: rechazo amable (texto fijo) + sugerencias
        if (filtro.fuentes.length === 0 && filtro.relacionados.length === 0 && filtro.intencion === 'fuera_de_alcance') {
          return responder({
            tipo: 'fuera-de-tema',
            respuesta: FUERA_DE_TEMA,
            fuentes: [],
            sugerencias: sugerencias(filtro.ranking),
            filtro: diagnostico
          });
        }

        if (filtro.fuentes.length === 0) {
          return responderSinExacta(filtro.relacionados, 'sin respuesta exacta en la base');
        }

        // PASO 3: el modelo elegido redacta SOLO con las fuentes filtradas
        const salida = leerSalidaPlantilla(
          await llamarModelo(config, construirMensajes(pregunta, filtro.fuentes)),
          filtro.fuentes
        );
        const formato = { ok: salida.formatoOk, ...salida.detalleFormato };

        // El modelo indica que las fuentes no traen el dato → no se inventa
        if (salida.sinFuente) {
          return responderSinExacta(
            [...filtro.fuentes, ...filtro.relacionados].slice(0, 3),
            'el modelo indicó que las fuentes no traen el dato'
          );
        }

        // PASO 4: verificación. Si no pasa, se usa el texto oficial literal.
        const verificacion = verificarRespuesta(salida.respuesta, filtro.fuentes, pregunta);
        if (!verificacion.ok) {
          console.warn(`Respuesta de ${config.label} descartada (${verificacion.motivo}); se usa texto oficial.`);
        }

        return responder({
          tipo: 'fuente',
          modo: verificacion.ok ? 'generada' : 'extractiva',
          respuesta: verificacion.ok ? salida.respuesta : respuestaExtractiva(filtro.fuentes),
          fuentes: filtro.fuentes.map((f) => f.source),
          filtro: { ...diagnostico, formato, verificacion }
        });
      } catch (error) {
        console.error('Error al llamar al modelo:', error.message);
        res.writeHead([400, 402, 429].includes(error.status) ? error.status : 502, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          error: error.motivo || 'Error al procesar tu pregunta',
          details: error.message
        }));
      }
    });
    return;
  }

  // Ruta no encontrada
  res.writeHead(404, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({ error: 'Ruta no encontrada' }));
});

// 4. INICIAR EL SERVIDOR
server.listen(PORT, () => {
  console.log(`\n🚀 Servidor corriendo en http://localhost:${PORT}`);
  console.log(`📚 Abre tu navegador en http://localhost:${PORT}\n`);
});
