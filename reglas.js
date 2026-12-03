// Reglas de IA responsable (Semana 2).
// Se aplican en el SERVIDOR, antes y después de hablar con el modelo,
// para que nadie se las pueda saltar desde el navegador.

// Quita mayúsculas y tildes: "Diagnóstico" → "diagnostico"
export function normalizar(texto) {
  return texto
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '');
}

// 1. PRIVACIDAD (Ley 1581 de 2012)
// Oculta correos, celulares y documentos ANTES de enviar la pregunta al modelo.
// Devuelve el texto protegido y la lista de lo que se ocultó.
export function protegerDatos(texto) {
  const encontrados = [];

  const reglas = [
    // El orden importa: el celular (3 + 9 dígitos) va antes que el documento,
    // porque un celular también tiene entre 6 y 10 dígitos.
    { tipo: 'correo', patron: /[\w.+-]+@[\w-]+(\.[\w-]+)+/g },
    { tipo: 'celular', patron: /\b3\d{9}\b/g },
    { tipo: 'documento', patron: /\b\d{6,10}\b/g }
  ];

  let protegido = texto;
  for (const { tipo, patron } of reglas) {
    if (protegido.match(patron)) {
      encontrados.push(tipo);
      protegido = protegido.replace(patron, `[${tipo}]`);
    }
  }

  return { texto: protegido, encontrados };
}

// 2. CONTROL HUMANO (alto impacto)
// Salud, notas, permanencia, dinero o temas personales: la IA no responde,
// deriva a un coach. Una sola lista (ya escrita sin tildes).
const ALTO_IMPACTO = [
  // salud
  'dolor', 'medicamento', 'sintoma', 'diagnostico', 'medico', 'incapacidad', 'psicolog',
  // decisiones académicas sobre la persona
  'nota', 'calificacion', 'permanencia', 'sacar del', 'expulsar', 'retiro', 'sancion',
  'permiso', 'inasistencia', 'ausencia',
  // dinero y temas personales
  'dinero', 'prestamo', 'beca', 'problema personal'
];

export function requiereHumano(pregunta) {
  const texto = normalizar(pregunta);
  return ALTO_IMPACTO.some((palabra) => texto.includes(palabra));
}

// 3. DIVULGACIÓN Y EXPLICABILIDAD
// El aviso que va bajo cada respuesta generada con IA.
export function aviso(fuentes) {
  if (fuentes.length === 0) {
    return 'Respuesta generada con IA sin fuentes: no la uses para decisiones importantes.';
  }
  return `Respuesta generada con IA a partir de ${fuentes.length} fuente${fuentes.length > 1 ? 's' : ''}: ${fuentes.join(', ')}. Verifica los datos importantes.`;
}

// Extra: saludos ("hola", "gracias", "¿qué puedes hacer?") → texto fijo, sin IA
export function esSaludo(pregunta) {
  const texto = normalizar(pregunta).replace(/[^a-z ]/g, '').trim();
  return /^(hola|buenas|buenos dias|buenas tardes|buenas noches|gracias|hey|que puedes hacer)( .*)?$/.test(texto)
    && texto.split(' ').length <= 4;
}
