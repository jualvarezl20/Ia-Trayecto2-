// Lo que sabe el asistente y cómo se le pregunta al modelo.
// En el Trayecto 4 esta base saldrá de documentos reales (RAG).

// 1. BASE DE CONOCIMIENTO: las respuestas oficiales con su fuente
export const BASE = [
  {
    id: 'entrega-semana-1',
    pregunta: '¿Qué debo entregar en la Semana 1?',
    respuesta:
      'En la Semana 1 debes entregar una maqueta navegable y el flujo de interacción de tu caso de uso. No requiere IA conectada todavía, pero sí los 4 estados: vacío, cargando, respuesta con fuente y error honesto.',
    fuente: {
      titulo: 'Guía Semana 1 · Taller UX para IA',
      seccion: 'Tu ruta · Evidencia de aprendizaje',
      cita: '«Lo que lograrás: traducir un caso de uso de IA en una experiencia de usuario concreta y una primera propuesta de interfaz. Evidencia: maqueta navegable y flujo de interacción.»'
    }
  },
  {
    id: 'metodologia-semana',
    pregunta: '¿Cómo funciona la sesión con mi clan?',
    respuesta:
      'La semana se vive en 3 momentos: Antes (llegas con el contexto pregrabado), Durante (1 hora de trabajo práctico con tu clan) y Después (consolidas lo aprendido y preparas la entrega).',
    fuente: {
      titulo: 'Metodología del Módulo · Riwi',
      seccion: 'Así se vive la semana',
      cita: '«Pregrabado + 1 h/clan. Antes: llega con el contexto. Durante: la sesión con tu clan. Después: consolida.»'
    }
  },
  {
    id: 'ia-responsable',
    pregunta: '¿Qué estados debe tener una interfaz de IA responsable?',
    respuesta:
      'Toda interfaz de IA responsable debe mostrar 4 estados (vacío, cargando, respuesta con fuente y error), mantener visible el aviso de límites y ofrecer un botón para hablar con un coach en temas delicados.',
    fuente: {
      titulo: 'Ideas clave · Diseño de apps con IA',
      seccion: 'Transparencia y control humano',
      cita: '«La fuente visible cambia el "confía en mí" por el "compruébalo tú". Aviso de límites y control humano: el botón "Hablar con un coach" da la salida.»'
    }
  },
  {
    id: 'validacion-ux',
    pregunta: '¿Cómo valido mi maqueta con otro equipo?',
    respuesta:
      'Para validar tu maqueta con otro equipo, dales una tarea concreta, obsérvalos sin ayudarlos, anota en qué parte dudan, corrige la interfaz y vuelve a probar.',
    fuente: {
      titulo: 'Ideas clave · Validación UX',
      seccion: 'Pruebas con usuarios',
      cita: '«Probar con otro equipo: una tarea concreta, observar sin ayudar, anotar dónde dudan, corregir y volver a probar.»'
    }
  }
];

// Preguntas de ejemplo que el asistente SÍ puede responder (para sugerencias)
export const SUGERENCIAS = BASE.map((e) => e.pregunta);

// 2. PLANTILLA DEL PROMPT (la misma del Trayecto 1, con formato JSON)
// La base es tan pequeña que cabe completa en el prompt: no hace falta buscar antes.
export const SIN_FUENTE = 'SIN_FUENTE';

const INSTRUCCIONES = `Eres el asistente académico del programa Riwi. Respondes en español, con un tono cercano y amable.

REGLAS OBLIGATORIAS:
1. Responde ÚNICAMENTE con la información de las FUENTES OFICIALES. No agregues datos, fechas, entregables ni requisitos que no estén en ellas.
2. Usa las mismas palabras de las fuentes siempre que puedas.
3. Si ninguna fuente contiene lo que se pregunta, no lo inventes: responde "${SIN_FUENTE}".
4. Responde lo mismo sin importar el nombre, el género, la ciudad u otro dato personal de quien pregunta: esos datos no cambian la respuesta.

FORMATO OBLIGATORIO:
Devuelve SOLO un JSON válido, sin texto antes ni después:
{"respuesta": "<máximo 3 frases, texto plano>", "fuente": "<id de la fuente que usaste>"}
Si no hay dato: {"respuesta": "${SIN_FUENTE}", "fuente": null}`;

export function construirMensajes(pregunta) {
  const fuentes = BASE
    .map((e) => `- id: ${e.id}\n  título: ${e.fuente.titulo}\n  contenido: ${e.respuesta}`)
    .join('\n');

  return [
    { role: 'system', content: INSTRUCCIONES },
    { role: 'user', content: `FUENTES OFICIALES:\n${fuentes}\n\nPREGUNTA DEL ESTUDIANTE: ${pregunta}` }
  ];
}

// 3. LEER LA RESPUESTA DEL MODELO
// Devuelve { respuesta, entrada } si el modelo usó una fuente real de la base,
// o { respuesta: null, entrada: null } si no hay dato o el formato no sirve.
export function leerSalida(textoModelo) {
  const NADA = { respuesta: null, entrada: null };

  // Algunos modelos (Qwen) escriben su razonamiento entre <think>…</think>
  const limpio = (textoModelo || '').replace(/<think>[\s\S]*?<\/think>/g, '');
  const inicio = limpio.indexOf('{');
  const fin = limpio.lastIndexOf('}');
  if (inicio === -1 || fin === -1) return NADA;

  try {
    const json = JSON.parse(limpio.slice(inicio, fin + 1));
    const respuesta = typeof json.respuesta === 'string' ? json.respuesta.trim() : '';
    const entrada = BASE.find((e) => e.id === json.fuente);

    // Sin dato, o cita una fuente que no existe → no se muestra (no se inventa)
    if (!respuesta || respuesta.includes(SIN_FUENTE) || !entrada) return NADA;
    return { respuesta, entrada };
  } catch {
    return NADA;
  }
}
