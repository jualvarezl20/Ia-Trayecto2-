// Integración con OpenRouter usando el SDK oficial (@openrouter/sdk).
//
// Reglas de seguridad y costo:
// - La API key vive solo en el servidor (variable OPENROUTER_API_KEY en .env.local).
//   Nunca se envía al navegador ni se escribe en los registros.
// - Solo se permiten variantes ":free" con precio de entrada y salida igual a 0.
//   Se valida en el backend en CADA petición, no solo en el selector.
// - No hay alternativa automática a modelos de pago: no se usa el parámetro
//   `models` (lista de respaldo) y `allowFallbacks` está desactivado.

import { OpenRouter } from '@openrouter/sdk';

const CACHE_MS = 10 * 60 * 1000; // el catálogo se refresca cada 10 minutos
let cache = { hasta: 0, modelos: [] };

export const openRouterConfigurado = () => Boolean(process.env.OPENROUTER_API_KEY);

function cliente() {
  return new OpenRouter({
    apiKey: process.env.OPENROUTER_API_KEY ?? '',
    appTitle: 'Asistente Riwi',
    httpReferer: 'http://localhost:3000'
  });
}

const esCero = (precio) => precio !== undefined && precio !== null && Number(precio) === 0;

// ¿Es una variante gratuita de chat de texto?
function esGratisDeTexto(m) {
  const arq = m.architecture || {};
  return (
    m.id.endsWith(':free') &&
    esCero(m.pricing?.prompt) &&
    esCero(m.pricing?.completion) &&
    (arq.inputModalities || []).includes('text') &&
    (arq.outputModalities || []).includes('text')
  );
}

// Catálogo actualizado de modelos gratuitos (consulta pública, no gasta cuota)
export async function catalogoGratis() {
  if (Date.now() < cache.hasta) return cache.modelos;
  const res = await cliente().models.list();
  const datos = res.result?.data ?? res.data ?? [];
  cache = {
    hasta: Date.now() + CACHE_MS,
    modelos: datos.filter(esGratisDeTexto).map((m) => ({
      id: m.id,
      nombre: m.name.replace(/\s*\(free\)\s*$/i, ''),
      desarrollador: m.id.split('/')[0],
      contexto: m.contextLength ?? m.topProvider?.contextLength ?? null
    }))
  };
  return cache.modelos;
}

// Validación del backend: el id debe estar en el catálogo gratuito vigente
export async function validarGratis(id) {
  const catalogo = await catalogoGratis();
  return catalogo.find((m) => m.id === id) || null;
}

// Traduce los errores de OpenRouter a mensajes claros para el usuario
function traducirError(error) {
  const status = error.statusCode ?? error.status;
  const detalle = `${error.message || ''} ${error.body || ''}`.toLowerCase();
  if (status === 401) return 'La API key de OpenRouter no es válida. Revisa OPENROUTER_API_KEY en el servidor.';
  if (status === 402) return 'La cuenta de OpenRouter tiene saldo negativo o requiere créditos para este modelo.';
  if (status === 404 || detalle.includes('no endpoints') || detalle.includes('not found')) {
    return 'Este modelo gratuito no está disponible en este momento en OpenRouter. Prueba con otro del selector.';
  }
  if (status === 429) {
    return 'Se alcanzó el límite de uso gratuito de OpenRouter (por minuto o por día). Espera un momento o prueba con otro modelo.';
  }
  if (status === 403 && detalle.includes('data policy')) {
    return 'Tu configuración de privacidad en OpenRouter no permite este proveedor gratuito. Revisa Settings → Privacy.';
  }
  if (status >= 500) return 'El proveedor del modelo en OpenRouter falló o no responde. Intenta de nuevo o cambia de modelo.';
  if (!status) return 'No se pudo conectar con OpenRouter. Revisa tu conexión a internet.';
  return 'OpenRouter no pudo responder en este momento.';
}

export async function preguntarOpenRouter(model, messages, opts = {}) {
  // Doble validación: aunque el frontend solo muestre modelos gratis,
  // el servidor vuelve a comprobarlo antes de gastar nada.
  if (!(await validarGratis(model))) {
    const error = new Error(`Modelo no permitido (no es :free con precio 0): ${model}`);
    error.status = 400;
    error.motivo = 'Ese modelo no es una variante gratuita de OpenRouter, así que no se usa.';
    throw error;
  }

  try {
    const res = await cliente().chat.send({
      chatRequest: {
        model,
        messages,
        maxTokens: opts.max_tokens ?? 1024,
        temperature: opts.temperature ?? 0.2,
        stream: false,
        provider: { allowFallbacks: false }
      }
    });
    const contenido = res.choices?.[0]?.message?.content;
    const texto = Array.isArray(contenido)
      ? contenido.map((p) => p.text || '').join('')
      : contenido || '';
    if (!texto.trim()) {
      const error = new Error('Respuesta vacía del modelo');
      error.status = 502;
      throw error;
    }
    return texto;
  } catch (error) {
    if (error.motivo) throw error;
    const envuelto = new Error(`OpenRouter: ${error.statusCode ?? error.status ?? 'sin conexión'} ${error.message}`);
    envuelto.status = error.statusCode ?? error.status ?? 503;
    envuelto.motivo = traducirError(error);
    throw envuelto;
  }
}
