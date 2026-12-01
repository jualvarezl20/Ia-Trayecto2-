// Base de conocimiento simulada (en Semana 4 esto vendrá de documentos reales con RAG)
// Cada entrada: id estable, pregunta de ejemplo (para sugerencias), keywords,
// answer (texto oficial) y source (cita verificable).
export const KNOWLEDGE_BASE = [
  {
    id: 'entrega-semana-1',
    pregunta: '¿Qué debo entregar en la Semana 1?',
    keywords: ['semana 1', 'entregar', 'entrega', 'entregable', 'evidencia', 'maqueta', 'taller', 'ux',
      'proyecto', 'prototipo', 'mockup', 'wireframe', 'tarea', 'caso de uso', 'flujo'],
    answer:
      'En la Semana 1 debes entregar una maqueta navegable y el flujo de interacción de tu caso de uso. No requiere IA conectada todavía, pero sí los 4 estados: vacío, cargando, respuesta con fuente y error honesto.',
    source: {
      title: 'Guía Semana 1 · Taller UX para IA',
      section: 'Tu ruta · Evidencia de aprendizaje',
      excerpt:
        '«Lo que lograrás: traducir un caso de uso de IA en una experiencia de usuario concreta y una primera propuesta de interfaz. Evidencia: maqueta navegable y flujo de interacción.»'
    }
  },
  {
    id: 'metodologia-semana',
    pregunta: '¿Cómo funciona la sesión con mi clan?',
    keywords: ['clan', 'sesion', 'sesión', 'antes', 'durante', 'despues', 'después', 'horario',
      'clase', 'grupo', 'equipo de trabajo', 'reunion', 'reunión', 'metodologia', 'metodología', 'pregrabado'],
    answer:
      'La semana se vive en 3 momentos: Antes (llegas con el contexto pregrabado), Durante (1 hora de trabajo práctico con tu clan) y Después (consolidas lo aprendido y preparas la entrega).',
    source: {
      title: 'Metodología del Módulo · Riwi',
      section: 'Así se vive la semana',
      excerpt:
        '«Pregrabado + 1 h/clan. Antes: llega con el contexto. Durante: la sesión con tu clan. Después: consolida.»'
    }
  },
  {
    id: 'ia-responsable',
    pregunta: '¿Qué estados debe tener una interfaz de IA responsable?',
    keywords: ['estado', 'estados', 'error', 'fuente', 'aviso', 'coach', 'humano',
      'falla', 'fallo', 'transparencia', 'responsable', 'limites', 'límites', 'interfaz'],
    answer:
      'Toda interfaz de IA responsable debe mostrar 4 estados (vacío, cargando, respuesta con fuente y error), mantener visible el aviso de límites y ofrecer un botón para hablar con un coach en temas delicados.',
    source: {
      title: 'Ideas clave · Diseño de apps con IA',
      section: 'Transparencia y control humano',
      excerpt:
        '«La fuente visible cambia el "confía en mí" por el "compruébalo tú". Aviso de límites y control humano: el botón "Hablar con un coach" da la salida.»'
    }
  },
  {
    id: 'validacion-ux',
    pregunta: '¿Cómo valido mi maqueta con otro equipo?',
    keywords: ['probar', 'equipo', 'test', 'prueba', 'validar', 'validacion', 'validación',
      'usabilidad', 'prototipo', 'usuario', 'usuarios', 'feedback', 'retroalimentacion', 'retroalimentación'],
    answer:
      'Para validar tu maqueta con otro equipo, dales una tarea concreta, obsérvalos sin ayudarlos, anota en qué parte dudan, corrige la interfaz y vuelve a probar.',
    source: {
      title: 'Ideas clave · Validación UX',
      section: 'Pruebas con usuarios',
      excerpt:
        '«Probar con otro equipo: una tarea concreta, observar sin ayudar, anotar dónde dudan, corregir y volver a probar.»'
    }
  }
];
