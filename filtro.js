// Filtro anti-alucinación del asistente.
//
// Flujo para cada pregunta:
//   1. Búsqueda local (sin IA): puntúa cada entrada de la base por coincidencia
//      de palabras, tolerando plurales y conjugaciones.
//   2. Clasificador con IA: lee la pregunta y el catálogo de la base, y decide
//      la intención (saludo / consulta / fuera de alcance) y qué entradas sirven.
//      Así se entienden sinónimos y preguntas redactadas de otra forma.
//      Si el clasificador falla, se usa la búsqueda local.
//   3. (en server.js) El modelo redacta la respuesta usando SOLO esas entradas.
//   4. Verificación: se comprueba que la respuesta no traiga números ni
//      palabras ajenas a las fuentes. Si no pasa, se responde con el texto
//      oficial literal de la base (respuesta extractiva).
//   5. Si la pregunta es vaga o ninguna entrada la responde exactamente pero
//      hay contenido RELACIONADO, se muestran esos textos oficiales literales
//      (sin generación de IA). Solo si no hay nada relacionado se dice con
//      honestidad y se ofrecen sugerencias de lo que SÍ se puede responder.

import { KNOWLEDGE_BASE } from './knowledge.js';

const STOPWORDS = new Set(`
a al algo algun alguna como con cual cuales cuando de del donde el ella en entre es esa ese eso esta este esto
hay la las le les lo los me mi mis muy nada ni no nos o para pero por porque puedo que quien se sea ser si sin
sobre su sus te tengo ti tu tus un una uno unos unas y ya yo hola hoy debo puede pueden hacer tiene tienen
cosa cosas favor gracias saber quiero necesito ayuda
`.trim().split(/\s+/));

export function normalizar(texto) {
  return (texto || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '');
}

// "Raíz" aproximada: los primeros 5 caracteres. Así entregar / entregas /
// entregable y validar / validación caen en la misma raíz.
function raiz(palabra) {
  return palabra.length > 5 ? palabra.slice(0, 5) : palabra;
}

function tokens(texto) {
  return normalizar(texto)
    .replace(/[^a-z0-9]+/g, ' ')
    .split(' ')
    .filter((t) => t && !STOPWORDS.has(t));
}

function raices(texto) {
  return new Set(tokens(texto).map(raiz));
}

function textoEntrada(e) {
  return `${e.source.title} ${e.source.section} ${e.answer} ${e.source.excerpt}`;
}

// ---------- 1. Búsqueda local ----------
const PESO_KEYWORD = 3;
const PESO_TEXTO = 1;
export const UMBRAL_LOCAL = 3; // al menos una keyword o tres palabras del texto

export function puntuarLocal(pregunta) {
  const rPregunta = raices(pregunta);
  const textoPregunta = ` ${normalizar(pregunta).replace(/[^a-z0-9]+/g, ' ')} `;

  return KNOWLEDGE_BASE
    .map((entrada) => {
      const porKeyword = entrada.keywords.filter((k) => {
        const kn = normalizar(k);
        // keywords de varias palabras ("semana 1") se buscan como frase
        return kn.includes(' ')
          ? textoPregunta.includes(` ${kn} `)
          : rPregunta.has(raiz(kn));
      }).length;

      const rTexto = raices(textoEntrada(entrada));
      const porTexto = [...rPregunta].filter((r) => rTexto.has(r)).length;

      return { entrada, puntos: porKeyword * PESO_KEYWORD + porTexto * PESO_TEXTO };
    })
    .sort((a, b) => b.puntos - a.puntos);
}

// ---------- 2. Clasificador con IA ----------
function catalogo() {
  return KNOWLEDGE_BASE.map((e) =>
    `- id: ${e.id}\n  título: ${e.source.title}\n  temas: ${e.keywords.join(', ')}\n  contenido: ${e.answer}`
  ).join('\n');
}

function extraerJSON(texto) {
  const limpio = (texto || '').replace(/<think>[\s\S]*?<\/think>/g, '');
  const inicio = limpio.indexOf('{');
  const fin = limpio.lastIndexOf('}');
  if (inicio === -1 || fin === -1) throw new Error('El clasificador no devolvió JSON');
  return JSON.parse(limpio.slice(inicio, fin + 1));
}

async function clasificarConIA(pregunta, llamarModelo) {
  const mensajes = [
    {
      role: 'system',
      content: `Eres un clasificador. NO respondes la pregunta: solo decides qué documentos de la base de conocimiento contienen la información para responderla.

Devuelve SOLO un JSON con esta forma exacta:
{"intencion": "saludo" | "consulta" | "fuera_de_alcance", "ids": ["id1"], "relacionados": ["id2", "id3"]}

Reglas:
- "saludo": saludos, agradecimientos o "¿qué puedes hacer?". ids y relacionados vacíos.
- "consulta": la pregunta se puede responder con uno o dos documentos. Incluye en ids SOLO los documentos que realmente contienen la respuesta (máximo 2). Considera sinónimos y otras formas de preguntar lo mismo.
- "fuera_de_alcance": ningún documento contiene la respuesta exacta. ids vacío.
- "relacionados" (en consulta o fuera_de_alcance): documentos del MISMO TEMA académico que le servirían al estudiante aunque no respondan exactamente, máximo 3, del más al menos útil. Úsalo sobre todo cuando la pregunta es vaga o de una o dos palabras (por ejemplo "proyectos", "entregas", "prototipo": relaciónalas con entregas, maquetas, casos de uso o validación). Para temas ajenos al programa (comida, clima, deportes, otras tecnologías no mencionadas) déjalo vacío.
- Ante la duda entre poner un documento en ids o en relacionados, ponlo en relacionados.`
    },
    {
      role: 'user',
      content: `BASE DE CONOCIMIENTO:\n${catalogo()}\n\nPREGUNTA: ${pregunta}`
    }
  ];

  // Un reintento si el modelo no devuelve un JSON válido
  let json;
  for (let intento = 1; ; intento++) {
    try {
      const respuesta = await llamarModelo(mensajes, { temperature: 0, max_tokens: 2000 });
      json = extraerJSON(respuesta);
      break;
    } catch (error) {
      if (intento >= 2) throw error;
    }
  }

  const intenciones = ['saludo', 'consulta', 'fuera_de_alcance'];
  const intencion = intenciones.includes(json.intencion) ? json.intencion : 'consulta';
  // Solo se aceptan ids que existan de verdad en la base
  const validos = (lista, max) => (Array.isArray(lista) ? lista : [])
    .filter((id) => KNOWLEDGE_BASE.some((e) => e.id === id))
    .slice(0, max);
  const ids = validos(json.ids, 2);
  const relacionados = validos(json.relacionados, 3).filter((id) => !ids.includes(id));

  return { intencion, ids, relacionados };
}

// ---------- Filtro completo (pasos 1 + 2) ----------
export async function filtrarPregunta(pregunta, llamarModelo) {
  const ranking = puntuarLocal(pregunta);
  const localesFuertes = ranking.filter((r) => r.puntos >= UMBRAL_LOCAL).slice(0, 2);

  const porId = (id) => KNOWLEDGE_BASE.find((e) => e.id === id);

  try {
    const { intencion, ids, relacionados: idsRel } = await clasificarConIA(pregunta, llamarModelo);
    let fuentes = ids.map(porId);
    let relacionados = idsRel.map(porId);

    // La IA no encontró nada pero hay una coincidencia local muy clara:
    // se le da una oportunidad (la redacción y la verificación siguen protegiendo).
    if (intencion === 'consulta' && fuentes.length === 0 && localesFuertes.length) {
      fuentes = [localesFuertes[0].entrada];
      relacionados = relacionados.filter((e) => e.id !== fuentes[0].id);
    }

    // Lo que la búsqueda local encuentra con claridad también cuenta como relacionado
    if (intencion !== 'saludo') {
      for (const r of localesFuertes) {
        const yaEsta = [...fuentes, ...relacionados].some((e) => e.id === r.entrada.id);
        if (!yaEsta && relacionados.length < 3) relacionados.push(r.entrada);
      }
    }

    return {
      intencion: fuentes.length ? 'consulta' : intencion,
      fuentes,
      relacionados,
      metodo: 'ia+local',
      ranking
    };
  } catch (error) {
    console.warn('Clasificador IA no disponible, uso búsqueda local:', error.message);
    return {
      intencion: localesFuertes.length ? 'consulta' : 'fuera_de_alcance',
      fuentes: localesFuertes.slice(0, 1).map((r) => r.entrada),
      // todo lo que tenga alguna coincidencia y no sea ya la fuente principal
      relacionados: ranking
        .filter((r) => r.puntos > 0 && r.entrada !== localesFuertes[0]?.entrada)
        .slice(0, 3)
        .map((r) => r.entrada),
      metodo: 'local',
      ranking
    };
  }
}

// ---------- 4. Verificación de la respuesta generada ----------
const UMBRAL_RESPALDO = 0.7;

export function verificarRespuesta(respuesta, fuentes, pregunta) {
  const base = `${fuentes.map(textoEntrada).join(' ')} ${pregunta}`;

  // a) Ningún número (fechas, cantidades, horas) que no esté en las fuentes
  const numerosBase = new Set(normalizar(base).match(/\d+/g) || []);
  const numerosInventados = (normalizar(respuesta).match(/\d+/g) || [])
    .filter((n) => !numerosBase.has(n));
  if (numerosInventados.length) {
    return { ok: false, motivo: `números no presentes en las fuentes: ${numerosInventados.join(', ')}` };
  }

  // b) La mayoría de las palabras con contenido deben venir de las fuentes
  const rBase = raices(base);
  const palabras = [...raices(respuesta)].filter((r) => r.length >= 4);
  if (palabras.length === 0) return { ok: true, respaldo: 1 };
  const respaldadas = palabras.filter((r) => rBase.has(r)).length;
  const respaldo = respaldadas / palabras.length;

  if (respaldo < UMBRAL_RESPALDO) {
    return { ok: false, motivo: `solo ${Math.round(respaldo * 100)}% del contenido aparece en las fuentes`, respaldo };
  }
  return { ok: true, respaldo };
}

// Respuesta 100% fiel: el texto oficial tal cual está en la base
export function respuestaExtractiva(fuentes) {
  return fuentes.map((f) => f.answer).join('\n\n');
}

// ---------- 5. Sugerencias (nunca dejar al usuario sin camino) ----------
export function sugerencias(ranking, excluir = [], cantidad = 3) {
  const vistos = new Set(excluir);
  const ordenadas = [...ranking.map((r) => r.entrada), ...KNOWLEDGE_BASE];
  const lista = [];
  for (const e of ordenadas) {
    if (vistos.has(e.id)) continue;
    vistos.add(e.id);
    lista.push(e.pregunta);
    if (lista.length === cantidad) break;
  }
  return lista;
}

// Contenido relacionado tal cual está en la base (sin generación de IA)
export function formatoRelacionado(entrada) {
  return { pregunta: entrada.pregunta, texto: entrada.answer, source: entrada.source };
}

export const SALUDO =
  'Hola, soy el asistente académico de Riwi. Te ayudo con las entregas, la metodología de las sesiones con tu clan y el diseño de interfaces con IA responsable. Puedes empezar con alguna de estas preguntas:';

// ---------- 3. Plantilla de redacción (usada por server.js) ----------
// Plantilla reutilizable: las instrucciones son fijas y solo cambian {fuentes}
// y {pregunta}. Pide un formato JSON para poder revisarlo con código.

// Valor que el modelo pone en "respuesta" cuando las fuentes no traen el dato
export const SIN_FUENTE = 'SIN_FUENTE';

export const PLANTILLA_SISTEMA = `Eres el asistente académico del programa Riwi. Respondes en español, con un tono cercano y amable.

REGLAS OBLIGATORIAS:
1. Responde ÚNICAMENTE con la información de las FUENTES OFICIALES. No agregues datos, fechas, entregables ni requisitos que no estén en ellas.
2. Usa las mismas palabras de las fuentes siempre que puedas.
3. Si las fuentes no contienen el dato que se pregunta, no lo inventes: usa "${SIN_FUENTE}" como respuesta.

FORMATO OBLIGATORIO:
Devuelve SOLO un JSON válido, sin texto antes ni después, con estas dos claves:
{"respuesta": "<máximo 3 frases, texto plano sin viñetas ni tablas>", "fuente": "<título exacto de la fuente que usaste>"}
Si no hay dato: {"respuesta": "${SIN_FUENTE}", "fuente": null}`;

export const PLANTILLA_USUARIO = `FUENTES OFICIALES:
{fuentes}

PREGUNTA DEL ESTUDIANTE: {pregunta}`;

function rellenar(plantilla, valores) {
  return plantilla.replace(/\{(\w+)\}/g, (todo, clave) => (clave in valores ? valores[clave] : todo));
}

export function construirMensajes(pregunta, fuentes) {
  const bloqueFuentes = fuentes.length
    ? fuentes
        .map((f) => `- Título: ${f.source.title}\n  Sección: ${f.source.section}\n  Contenido: ${f.answer}\n  Cita: ${f.source.excerpt}`)
        .join('\n\n')
    : '(No hay fuentes para esta pregunta.)';

  return [
    { role: 'system', content: PLANTILLA_SISTEMA },
    { role: 'user', content: rellenar(PLANTILLA_USUARIO, { fuentes: bloqueFuentes, pregunta }) }
  ];
}

// Lee la salida del modelo y revisa que cumpla el formato de la plantilla.
// Si el modelo no devolvió JSON, se usa el texto tal cual (la verificación
// anti-invención se aplica igual) y se marca formatoOk = false.
export function leerSalidaPlantilla(texto, fuentes) {
  const titulos = fuentes.map((f) => f.source.title);
  try {
    const json = extraerJSON(texto);
    const respuesta = typeof json.respuesta === 'string' ? json.respuesta.trim() : '';
    const sinFuente = !respuesta || respuesta.includes(SIN_FUENTE);
    const frases = respuesta.split(/(?<=[.!?])\s+/).filter(Boolean).length;
    const fuenteValida = sinFuente ? json.fuente == null : titulos.includes(json.fuente);
    return {
      respuesta,
      fuente: json.fuente ?? null,
      sinFuente,
      formatoOk: Boolean(respuesta) && frases <= 3 && fuenteValida,
      detalleFormato: { json: true, frases, fuenteValida }
    };
  } catch {
    const limpio = (texto || '').replace(/<think>[\s\S]*?<\/think>/g, '').trim();
    return {
      respuesta: limpio,
      fuente: null,
      sinFuente: !limpio || limpio.includes(SIN_FUENTE),
      formatoOk: false,
      detalleFormato: { json: false }
    };
  }
}

// Rechazo amable para preguntas fuera de tema (texto fijo, sin IA)
export const FUERA_DE_TEMA =
  '¡Gracias por tu pregunta! Ese tema está fuera de lo que puedo responder: solo tengo información oficial sobre las entregas, la metodología de las sesiones con tu clan y el diseño de interfaces con IA. Si quieres, prueba con alguna de estas preguntas:';
