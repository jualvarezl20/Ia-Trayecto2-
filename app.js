// La base de conocimiento vive en el servidor (knowledge.js): ahí se eligen
// las fuentes que se le pasan al modelo para que responda solo con ellas.

// Palabras clave de temas delicados que siempre deben ir a una persona
const SENSITIVE_KEYWORDS = [
  'permiso', 'incapacidad', 'medico', 'médico', 'cita', 'nota', 'calificacion',
  'calificación', 'falta', 'inasistencia', 'ausencia', 'sancion', 'sanción',
  'retiro', 'psicologo', 'psicólogo', 'problema personal', 'dinero', 'beca'
];

// Términos de alto impacto que requieren control humano (Ley 1581 + decisiones críticas)
const ALTO_IMPACTO = [
  'dolor', 'medicamento', 'síntoma', 'diagnóstico', 'notas', 'sacar', 'expulsar',
  'permanencia', 'dinero', 'préstamo', 'permiso', 'incapacidad', 'calificación', 'retiro'
];

// Estado global de consentimiento
let consentimientoOtorgado = false;

// Referencias del DOM
const chatArea = document.getElementById('chat-area');
const emptyState = document.getElementById('empty-state');
const messagesList = document.getElementById('messages-list');
const chatForm = document.getElementById('chat-form');
const questionInput = document.getElementById('question-input');
const sendBtn = document.getElementById('send-btn');
const resetChatBtn = document.getElementById('reset-chat-btn');
const sidebarCoachBtn = document.getElementById('sidebar-coach-btn');
const sidebarQuickActions = document.querySelectorAll('.sidebar-quick-action');
const suggestionChips = document.querySelectorAll('.suggestion-chip');
const statusDot = document.getElementById('status-dot');
const statusText = document.getElementById('status-text');
const statusDescription = document.getElementById('status-description');
const sidebarModelLabel = document.getElementById('sidebar-model-label');

// Modales
const sourceModal = document.getElementById('source-modal');
const sourceModalTitle = document.getElementById('source-modal-title');
const sourceModalExcerpt = document.getElementById('source-modal-excerpt');
const sourceModalSection = document.getElementById('source-modal-section');
const closeSourceModalBtn = document.getElementById('close-source-modal');
const confirmSourceModalBtn = document.getElementById('confirm-source-modal');
let sourceModalTrigger = null;

const coachModal = document.getElementById('coach-modal');
const coachForm = document.getElementById('coach-form');
const coachReasonInput = document.getElementById('coach-reason-input');
const coachFeedback = document.getElementById('coach-feedback');
const closeCoachModalBtn = document.getElementById('close-coach-modal');
const cancelCoachModalBtn = document.getElementById('cancel-coach-modal');

const consentModal = document.getElementById('consent-modal');
const consentCheckbox = document.getElementById('consent-checkbox');
const acceptConsentBtn = document.getElementById('accept-consent-btn');

let isThinking = false;

// --- Selector de modelos (desplegable bajo el cuadro de texto) ---
const modelDropdown = document.getElementById('model-dropdown');
const modelDropdownBtn = document.getElementById('model-dropdown-btn');
const modelDropdownChevron = document.getElementById('model-dropdown-chevron');
const modelMenu = document.getElementById('model-menu');
const modelOptions = document.getElementById('model-options');
const activeModelLabel = document.getElementById('active-model-label');
let modelos = [];
let modeloActivo = null;

async function cargarModelos() {
  try {
    const resp = await fetch('/api/models');
    const data = await resp.json();
    modelos = data.modelos;

    const guardado = localStorage.getItem('modeloActivo');
    const candidato = [guardado, data.porDefecto]
      .map((id) => modelos.find((m) => m.id === id && m.disponible))
      .find(Boolean) || modelos.find((m) => m.disponible);

    modeloActivo = candidato ? candidato.id : null;
    renderModelOptions();
  } catch (error) {
    console.error('No pude cargar los modelos:', error);
    activeModelLabel.textContent = 'Modelos no disponibles';
    sidebarModelLabel.textContent = 'Modelos no disponibles';
  }
}

function renderModelOptions() {
  modelOptions.innerHTML = '';
  let grupoActual = null;

  modelos.forEach((m) => {
    // Encabezado de grupo (Groq · gratis)
    if (m.grupo && m.grupo !== grupoActual) {
      grupoActual = m.grupo;
      const encabezado = document.createElement('p');
      encabezado.className = 'px-2.5 pt-2 pb-0.5 text-[10px] font-bold uppercase tracking-wider text-[#8c90b0]';
      encabezado.textContent = m.grupo;
      modelOptions.appendChild(encabezado);
    }

    const seleccionado = m.id === modeloActivo;
    const opt = document.createElement('button');
    opt.type = 'button';
    opt.setAttribute('role', 'option');
    opt.setAttribute('aria-selected', String(seleccionado));
    opt.disabled = !m.disponible;
    opt.className = [
      'w-full text-left px-2.5 py-2 rounded-lg flex items-start justify-between gap-3 transition',
      seleccionado ? 'bg-[#f2f0ff]' : 'hover:bg-[#f8f7ff]',
      m.disponible ? 'cursor-pointer' : 'opacity-50 cursor-not-allowed'
    ].join(' ');

    const texto = document.createElement('span');
    const nombre = document.createElement('span');
    nombre.className = 'block text-sm font-medium text-[#181e4b]';
    nombre.textContent = m.label;
    const desc = document.createElement('span');
    desc.className = 'block text-[11px] text-[#64688a]';
    desc.textContent = m.disponible ? m.descripcion : 'No disponible: falta la API key en el servidor';
    texto.append(nombre, desc);
    opt.appendChild(texto);

    if (seleccionado) {
      const check = document.createElement('span');
      check.className = 'text-[#5d44ff] text-sm font-bold mt-0.5';
      check.textContent = '✓';
      opt.appendChild(check);
    }

    opt.addEventListener('click', () => seleccionarModelo(m.id));
    modelOptions.appendChild(opt);
  });

  const activo = modelos.find((m) => m.id === modeloActivo);
  activeModelLabel.textContent = activo ? activo.label : 'Sin modelo disponible';
  sidebarModelLabel.textContent = activo ? activo.label : 'Sin modelo disponible';
}

function abrirMenuModelos() {
  modelMenu.classList.remove('hidden');
  modelDropdownBtn.setAttribute('aria-expanded', 'true');
  modelDropdownChevron.classList.add('rotate-180');
}

function cerrarMenuModelos() {
  modelMenu.classList.add('hidden');
  modelDropdownBtn.setAttribute('aria-expanded', 'false');
  modelDropdownChevron.classList.remove('rotate-180');
}

function seleccionarModelo(id) {
  if (isThinking) return;
  modeloActivo = id;
  localStorage.setItem('modeloActivo', id);
  renderModelOptions();
  cerrarMenuModelos();
  questionInput.focus();
}

modelDropdownBtn.addEventListener('click', () => {
  if (modelMenu.classList.contains('hidden')) abrirMenuModelos();
  else cerrarMenuModelos();
});

document.addEventListener('click', (e) => {
  if (!modelDropdown.contains(e.target)) cerrarMenuModelos();
});

// --- Utilidades ---
function normalizeText(text) {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

// Proteger datos personales (Ley 1581 de 2012)
function protegerDatos(texto) {
  let protegido = texto;
  let datosEncontrados = [];

  // Enmascarar correos (patr\u00f3n: palabra@dominio.extensi\u00f3n)
  const regexCorreo = /[\w\.-]+@[\w\.-]+\.\w+/gi;
  if (regexCorreo.test(protegido)) {
    datosEncontrados.push('correo');
    protegido = protegido.replace(/[\w\.-]+@[\w\.-]+\.\w+/gi, '[correo]');
  }

  // Enmascarar celulares colombianos (10 d\u00edgitos iniciados en 3)
  const regexCelular = /\b3\d{9}\b/g;
  if (regexCelular.test(protegido)) {
    datosEncontrados.push('celular');
    protegido = protegido.replace(/\b3\d{9}\b/g, '[celular]');
  }

  // Enmascarar documentos (6 a 10 d\u00edgitos consecutivos)
  const regexDocumento = /\b\d{6,10}\b/g;
  if (regexDocumento.test(protegido)) {
    datosEncontrados.push('documento');
    protegido = protegido.replace(/\b\d{6,10}\b/g, '[documento]');
  }

  return { protegido, datosEncontrados };
}

// Generar aviso de divulgaci\u00f3n (con o sin fuentes)
function aviso(fuentes) {
  if (!fuentes || fuentes.length === 0) {
    return 'Respuesta generada con IA sin fuentes: no la uses para decisiones importantes.';
  }
  const listaFuentes = fuentes.map(f => f.title).join(', ');
  return `Respuesta generada con IA a partir de ${fuentes.length} fuente${fuentes.length > 1 ? 's' : ''}: ${listaFuentes}. Verifica los datos importantes.`;
}

// Detectar si la pregunta requiere intervenci\u00f3n humana (alto impacto)
function requiereHumano(pregunta) {
  const normalizada = normalizeText(pregunta);
  return ALTO_IMPACTO.some(termino => normalizada.includes(normalizeText(termino)));
}

function scrollToBottom() {
  chatArea.scrollTop = chatArea.scrollHeight;
}

function showMessagesContainer() {
  emptyState.classList.add('hidden');
  messagesList.classList.remove('hidden');
}

function updateStatusIndicator(state, detail = '') {
  const statusConfig = {
    empty: {
      text: 'Listo para consultar',
      description: 'Elige un tema o escribe tu pregunta.',
      color: '#5d44ff'
    },
    loading: {
      text: 'Procesando…',
      description: 'Te contamos cada etapa de la consulta.',
      color: '#f59e0b'
    },
    answer: {
      text: 'Respuesta con fuente',
      description: 'La respuesta se contrastó con la guía.',
      color: '#10b981'
    },
    general: {
      text: 'Respuesta sin fuente',
      description: 'Revisa la respuesta antes de tomar decisiones.',
      color: '#64688a'
    },
    related: {
      text: 'Contenido relacionado',
      description: 'Encontramos información cercana a tu pregunta.',
      color: '#3b82f6'
    },
    offtopic: {
      text: 'Fuera de tema',
      description: 'Prueba uno de los temas sugeridos.',
      color: '#64688a'
    },
    error: {
      text: 'Requiere atención',
      description: 'Puedes intentar otra vez o hablar con un coach.',
      color: '#ef4444'
    }
  };

  const config = statusConfig[state] || statusConfig.empty;
  statusText.textContent = state === 'loading' && detail ? detail : config.text;
  statusDescription.textContent = config.description;
  statusDot.style.backgroundColor = config.color;

  if (state === 'loading') {
    statusDot.classList.add('thinking');
  } else {
    statusDot.classList.remove('thinking');
  }
}

// --- Renderizado de burbujas ---
// Chips con preguntas que la base de conocimiento SÍ puede responder
function crearSugerencias(lista, titulo) {
  const box = document.createElement('div');
  box.className = 'space-y-1.5';
  const label = document.createElement('p');
  label.className = 'text-xs font-bold text-[#64688a]';
  label.textContent = titulo;
  const chips = document.createElement('div');
  chips.className = 'flex flex-wrap gap-1.5';
  lista.forEach((pregunta) => {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className =
      'px-2.5 py-1.5 rounded-lg bg-white border border-[#e3dfff] hover:border-[#5d44ff] text-xs text-[#181e4b] transition cursor-pointer text-left';
    chip.textContent = pregunta;
    chip.addEventListener('click', () => handleUserQuery(pregunta));
    chips.appendChild(chip);
  });
  box.append(label, chips);
  return box;
}

function appendUserMessage(text) {
  showMessagesContainer();
  const wrapper = document.createElement('div');
  wrapper.className = 'flex justify-end msg-enter';

  const bubble = document.createElement('div');
  bubble.className =
    'max-w-[85%] sm:max-w-[75%] bg-[#5d44ff] text-white px-4 py-3 rounded-2xl rounded-br-sm text-sm leading-relaxed shadow-xs';
  bubble.textContent = text;

  wrapper.appendChild(bubble);
  messagesList.appendChild(wrapper);
  scrollToBottom();
}

function appendLoadingBubble() {
  showMessagesContainer();
  const wrapper = document.createElement('div');
  wrapper.id = 'loading-bubble';
  wrapper.className = 'flex justify-start msg-enter';

  wrapper.innerHTML = `
    <div class="bg-[#f2f0ff] border border-[#e2ddff] text-[#181e4b] px-4 py-3 rounded-2xl rounded-bl-sm text-sm flex items-center gap-3">
      <div class="flex items-center gap-1" aria-hidden="true">
        <span class="typing-dot"></span>
        <span class="typing-dot"></span>
        <span class="typing-dot"></span>
      </div>
      <span class="font-medium text-[#4b4770]" data-loading-status role="status" aria-live="polite" aria-atomic="true">Conectando con el asistente…</span>
    </div>
  `;

  messagesList.appendChild(wrapper);
  scrollToBottom();
  return wrapper;
}

function updateLoadingBubble(loadingEl, message) {
  loadingEl.querySelector('[data-loading-status]').textContent = message;
}

function appendAssistantAnswer(entry, datosProtegidos = false) {
  const wrapper = document.createElement('div');
  wrapper.className = 'flex flex-col items-start msg-enter space-y-2';

  // Aviso de privacidad si se detectaron datos personales
  if (datosProtegidos) {
    const privacyNotice = document.createElement('div');
    privacyNotice.className =
      'max-w-[90%] sm:max-w-[80%] bg-blue-50 border border-blue-200 rounded-xl px-3 py-2 text-xs text-blue-900';
    privacyNotice.innerHTML = `<span class="font-bold">🔒 Privacidad (Ley 1581):</span> ocultamos datos personales de tu mensaje antes de procesarlo.`;
    wrapper.appendChild(privacyNotice);
  }

  const card = document.createElement('div');
  card.className =
    'max-w-[90%] sm:max-w-[80%] bg-white border border-[#e3dfff] text-[#181e4b] px-4 py-3.5 rounded-2xl rounded-bl-sm text-sm leading-relaxed shadow-xs space-y-3';

  const answerText = document.createElement('p');
  answerText.className = 'whitespace-pre-line';
  answerText.textContent = entry.answer;

  const conFuente = entry.fuentes.length > 0;

  // Regla aplicada: solo dice "guía oficial" si la respuesta salió de una fuente real
  const ruleBox = document.createElement('div');
  ruleBox.className = 'text-xs text-[#64688a] italic border-l-2 border-[#dcd7ff] pl-2 py-1';
  ruleBox.textContent = entry.regla
    ? entry.regla
    : !conFuente
    ? '📋 Regla aplicada: saludo con texto fijo, sin generación de IA'
    : entry.modo === 'extractiva'
      ? '📋 Regla aplicada: texto literal de la guía oficial (la redacción de la IA no superó la verificación anti-invención)'
      : '📋 Regla aplicada: respuesta redactada solo con la guía oficial y verificada contra las fuentes';

  const sourceBox = document.createElement('div');
  sourceBox.className = 'pt-3 border-t border-[#eeecff] space-y-2';

  if (conFuente) {
    const sourceHeading = document.createElement('p');
    sourceHeading.className = 'text-xs font-bold text-[#181e4b]';
    sourceHeading.textContent = `Fuentes oficiales consultadas (${entry.fuentes.length})`;
    sourceBox.appendChild(sourceHeading);

    entry.fuentes.forEach((fuente) => {
      const sourceCard = document.createElement('div');
      sourceCard.className = 'rounded-xl border border-[#e7e4ff] bg-[#fbfaff] p-3 space-y-1.5';

      const sourceType = document.createElement('span');
      sourceType.className = 'inline-flex rounded-full bg-[#efecff] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#5d44ff]';
      sourceType.textContent = 'Documento de referencia';

      const sourceLabel = document.createElement('span');
      sourceLabel.className = 'block text-xs font-medium text-[#181e4b]';
      sourceLabel.textContent = fuente.title;

      const sourceSection = document.createElement('span');
      sourceSection.className = 'block text-[11px] text-[#64688a]';
      sourceSection.textContent = `Sección: ${fuente.section}`;

      const sourceBtn = document.createElement('button');
      sourceBtn.type = 'button';
      sourceBtn.className =
        'pt-1 text-xs font-bold text-[#5d44ff] hover:underline cursor-pointer flex items-center gap-1';
      sourceBtn.textContent = 'Ver fragmento de referencia →';
      sourceBtn.setAttribute('aria-haspopup', 'dialog');
      sourceBtn.setAttribute('aria-label', `Ver fragmento de referencia de ${fuente.title}`);
      sourceBtn.addEventListener('click', () => openSourceModal(fuente, sourceBtn));

      sourceCard.append(sourceType, sourceLabel, sourceSection, sourceBtn);
      sourceBox.appendChild(sourceCard);
    });
  }

  if (conFuente) {
    const modelLabel = document.createElement('p');
    modelLabel.className = 'text-[11px] text-[#8c90b0]';
    modelLabel.textContent = entry.modo === 'extractiva'
      ? 'Respuesta: texto literal de la base de conocimiento.'
      : `Respuesta: redacción de IA contrastada con las fuentes · ${entry.modelo.label} (${entry.modelo.model})`;
    sourceBox.appendChild(modelLabel);
  }

  card.appendChild(answerText);
  if (entry.sugerencias && entry.sugerencias.length) {
    card.appendChild(crearSugerencias(entry.sugerencias, 'Preguntas que puedo responder:'));
  }
  card.appendChild(ruleBox);
  card.appendChild(sourceBox);
  wrapper.appendChild(card);

  // Aviso de divulgación de IA (con o sin fuentes)
  const disclaimerBox = document.createElement('div');
  disclaimerBox.className =
    'max-w-[90%] sm:max-w-[80%] bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 text-xs text-amber-900';
  disclaimerBox.textContent = conFuente
    ? aviso(entry.fuentes)
    : '💬 Mensaje fijo del asistente (no generado por IA). Para dudas fuera de su alcance, habla con un coach.';
  wrapper.appendChild(disclaimerBox);

  messagesList.appendChild(wrapper);
  scrollToBottom();
}

// Pregunta vaga o sin respuesta exacta: textos oficiales relacionados, literales
function appendRelatedAnswer(relacionadas, pregunta, datosProtegidos = false) {
  const wrapper = document.createElement('div');
  wrapper.className = 'flex flex-col items-start msg-enter space-y-2';

  if (datosProtegidos) {
    const privacyNotice = document.createElement('div');
    privacyNotice.className =
      'max-w-[90%] sm:max-w-[80%] bg-blue-50 border border-blue-200 rounded-xl px-3 py-2 text-xs text-blue-900';
    privacyNotice.innerHTML = `<span class="font-bold">🔒 Privacidad (Ley 1581):</span> ocultamos datos personales de tu mensaje antes de procesarlo.`;
    wrapper.appendChild(privacyNotice);
  }

  const card = document.createElement('div');
  card.className =
    'max-w-[90%] sm:max-w-[80%] bg-white border border-[#e3dfff] text-[#181e4b] px-4 py-3.5 rounded-2xl rounded-bl-sm text-sm leading-relaxed shadow-xs space-y-3';

  const intro = document.createElement('p');
  intro.textContent = `No tengo una respuesta exacta para «${pregunta}», pero esto de la guía oficial está relacionado:`;
  card.appendChild(intro);

  relacionadas.forEach((item) => {
    const bloque = document.createElement('div');
    bloque.className = 'bg-[#f8f7ff] border border-[#eeecff] rounded-xl p-3 space-y-2';

    const titulo = document.createElement('p');
    titulo.className = 'text-xs font-bold text-[#5d44ff]';
    titulo.textContent = item.source.title;

    const texto = document.createElement('p');
    texto.className = 'text-sm text-[#323761]';
    texto.textContent = item.texto;

    const literalLabel = document.createElement('p');
    literalLabel.className = 'text-[10px] font-bold uppercase tracking-wide text-[#64688a]';
    literalLabel.textContent = 'Texto literal de la base de conocimiento';

    const acciones = document.createElement('div');
    acciones.className = 'flex flex-wrap items-center justify-between gap-2';

    const preguntarBtn = document.createElement('button');
    preguntarBtn.type = 'button';
    preguntarBtn.className =
      'px-2.5 py-1 rounded-lg bg-white border border-[#e3dfff] hover:border-[#5d44ff] text-xs text-[#181e4b] transition cursor-pointer text-left';
    preguntarBtn.textContent = `Preguntar: ${item.pregunta}`;
    preguntarBtn.addEventListener('click', () => handleUserQuery(item.pregunta));

    const fuenteBtn = document.createElement('button');
    fuenteBtn.type = 'button';
    fuenteBtn.className = 'text-xs font-bold text-[#5d44ff] hover:underline cursor-pointer';
    fuenteBtn.textContent = 'Ver fragmento de referencia →';
    fuenteBtn.setAttribute('aria-haspopup', 'dialog');
    fuenteBtn.setAttribute('aria-label', `Ver fragmento de referencia de ${item.source.title}`);
    fuenteBtn.addEventListener('click', () => openSourceModal(item.source, fuenteBtn));

    acciones.append(preguntarBtn, fuenteBtn);
    bloque.append(titulo, literalLabel, texto, acciones);
    card.appendChild(bloque);
  });

  const ruleBox = document.createElement('div');
  ruleBox.className = 'text-xs text-[#64688a] italic border-l-2 border-[#dcd7ff] pl-2 py-1';
  ruleBox.textContent =
    '📋 Regla aplicada: pregunta sin respuesta exacta → se muestran textos oficiales relacionados, copiados literalmente (la IA solo eligió cuáles mostrar)';
  card.appendChild(ruleBox);
  wrapper.appendChild(card);

  const disclaimerBox = document.createElement('div');
  disclaimerBox.className =
    'max-w-[90%] sm:max-w-[80%] bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 text-xs text-amber-900';
  disclaimerBox.textContent =
    '📚 Estos textos vienen tal cual de la guía oficial. Si no resuelven tu duda, reformula la pregunta o habla con un coach.';
  wrapper.appendChild(disclaimerBox);

  messagesList.appendChild(wrapper);
  scrollToBottom();
}

function appendErrorBubble(type, originalQuery, detalle = '', sugerenciasLista = []) {
  const wrapper = document.createElement('div');
  wrapper.className = 'flex flex-col items-start msg-enter space-y-2';

  const isSensitive = type === 'sensitive' || type === 'alto-impacto';
  const isModelError = type === 'error';
  const modeloLabel = (modelos.find((m) => m.id === modeloActivo) || {}).label || 'El modelo';

  const title = isSensitive
    ? 'Este tema requiere atención humana'
    : isModelError
      ? `${modeloLabel} no pudo responder`
      : 'No encontré una fuente verificada para responder esto';

  const description = isSensitive
    ? 'Los temas sobre salud, notas, permisos, dinero o permanencia requieren revisión con un coach. Así cuidamos tus datos y garantizamos respuestas precisas.'
    : isModelError
      ? `${detalle || 'No pude conectar con el servidor.'} Prueba con otro modelo desde el selector de abajo o consulta con un coach del clan.`
      : 'Prefiero ser honesto antes que inventar una respuesta. Revisa la pregunta o consulta directamente con un coach del clan.';

  const ruleText = isSensitive
    ? '📋 Regla aplicada: tema de alto impacto → derivación obligatoria a persona'
    : isModelError
      ? '📋 Regla aplicada: fallo técnico → se informa con honestidad, sin inventar respuesta'
      : '📋 Regla aplicada: sin fuente verificada en la base de conocimiento';

  const card = document.createElement('div');
  card.className =
    'max-w-[90%] sm:max-w-[80%] bg-rose-50 border border-rose-200 text-rose-950 px-4 py-3.5 rounded-2xl rounded-bl-sm text-sm space-y-2.5';

  const heading = document.createElement('p');
  heading.className = 'font-bold flex items-center gap-1.5 text-rose-900';
  heading.textContent = `⚠️ ${title}`;

  const body = document.createElement('p');
  body.className = 'text-xs sm:text-sm text-rose-900/90 leading-relaxed';
  body.textContent = description;

  const rule = document.createElement('p');
  rule.className = 'text-xs text-rose-800 italic border-l-2 border-rose-300 pl-2';
  rule.textContent = ruleText;

  const actions = document.createElement('div');
  actions.className = 'pt-1 flex flex-wrap gap-2';

  const coachBtn = document.createElement('button');
  coachBtn.type = 'button';
  coachBtn.className =
    'px-3.5 py-2 rounded-xl bg-[#181e4b] hover:bg-[#262f6e] text-white text-xs font-medium transition cursor-pointer';
  coachBtn.textContent = '💬 Hablar con un coach';
  coachBtn.addEventListener('click', () => openCoachModal(originalQuery));

  actions.appendChild(coachBtn);

  if (!isSensitive) {
    const retryBtn = document.createElement('button');
    retryBtn.type = 'button';
    retryBtn.className =
      'px-3.5 py-2 rounded-xl bg-white border border-rose-200 hover:bg-rose-100/60 text-rose-900 text-xs font-medium transition cursor-pointer';
    retryBtn.textContent = isModelError ? 'Cambiar de modelo' : 'Intentar otra pregunta';
    retryBtn.addEventListener('click', (e) => {
      if (isModelError) {
        e.stopPropagation();
        abrirMenuModelos();
      } else {
        questionInput.focus();
      }
    });
    actions.appendChild(retryBtn);
  }

  card.appendChild(heading);
  card.appendChild(body);
  if (sugerenciasLista.length) {
    card.appendChild(crearSugerencias(sugerenciasLista, 'Sobre esto sí tengo información oficial:'));
  }
  card.appendChild(rule);
  card.appendChild(actions);
  wrapper.appendChild(card);
  messagesList.appendChild(wrapper);
  scrollToBottom();
}

// --- Lógica: Llamar a la API con Groq ---
async function findResponse(query, onProgress = () => {}) {
  const normalized = normalizeText(query);

  // Verificar alto impacto (aún controlar localmente)
  if (requiereHumano(query)) {
    return { status: 'alto-impacto' };
  }

  const isSensitive = SENSITIVE_KEYWORDS.some((word) =>
    normalized.includes(normalizeText(word))
  );
  if (isSensitive) {
    return { status: 'sensitive' };
  }

  try {
    // Llamar al servidor local que hace la petición a Groq
    const response = await fetch('/api/chat', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ pregunta: query, modelo: modeloActivo })
    });

    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      return { status: 'error', message: data.error || 'Error al conectar con la IA' };
    }

    if (!response.body) {
      return { status: 'error', message: 'El servidor no pudo transmitir el progreso de la respuesta.' };
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let data = null;
    let errorTransmision = null;

    const procesarEvento = (linea) => {
      if (!linea.trim()) return;
      const evento = JSON.parse(linea);

      if (evento.tipo === 'progreso') {
        if (typeof evento.mensaje !== 'string') {
          throw new Error('El servidor envió un estado de progreso inválido.');
        }
        onProgress(evento.mensaje);
      } else if (evento.tipo === 'resultado') {
        if (!evento.datos || typeof evento.datos !== 'object') {
          throw new Error('El servidor envió un resultado inválido.');
        }
        data = evento.datos;
      } else if (evento.tipo === 'error') {
        errorTransmision = evento.error || 'Error al procesar tu pregunta';
      } else {
        throw new Error('El servidor envió un evento desconocido.');
      }
    };

    while (true) {
      const { done, value } = await reader.read();
      buffer += decoder.decode(value, { stream: !done });

      let salto = buffer.indexOf('\n');
      while (salto !== -1) {
        procesarEvento(buffer.slice(0, salto));
        buffer = buffer.slice(salto + 1);
        salto = buffer.indexOf('\n');
      }

      if (done) break;
    }

    if (buffer.trim()) procesarEvento(buffer);
    if (errorTransmision) return { status: 'error', message: errorTransmision };
    if (!data) {
      return { status: 'error', message: 'El servidor terminó sin enviar una respuesta.' };
    }

    // El modelo no encontró la respuesta en la guía oficial → error honesto
    if (data.tipo === 'sin-fuente') {
      return { status: 'not_found', sugerencias: data.sugerencias || [] };
    }

    if (data.tipo === 'fuera-de-tema') {
      return {
        status: 'offtopic',
        entry: {
          answer: data.respuesta,
          fuentes: [],
          modelo: data.modelo,
          sugerencias: data.sugerencias || [],
          regla: '📋 Regla aplicada: pregunta fuera de tema → se rechaza con amabilidad y se sugiere lo que sí puedo responder'
        }
      };
    }

    if (data.tipo === 'relacionadas') {
      return { status: 'related', relacionadas: data.relacionadas };
    }

    return {
      status: 'found',
      entry: {
        answer: data.respuesta,
        fuentes: data.fuentes,
        modelo: data.modelo,
        modo: data.modo,
        sugerencias: data.sugerencias || []
      }
    };
  } catch (error) {
    console.error('Error:', error);
    return { status: 'error', message: 'No pude conectar con el servidor' };
  }
}

async function handleUserQuery(rawText) {
  const text = rawText.trim();
  if (!text || isThinking) return;

  isThinking = true;
  sendBtn.disabled = true;
  sidebarQuickActions.forEach((action) => {
    action.disabled = true;
  });
  questionInput.value = '';

  // Proteger datos personales (Ley 1581)
  const { protegido, datosEncontrados } = protegerDatos(text);
  const tieneDatosPersonales = datosEncontrados.length > 0;

  appendUserMessage(text);
  updateStatusIndicator('loading');
  const loadingEl = appendLoadingBubble();

  try {
    const result = await findResponse(protegido, (message) => {
      updateLoadingBubble(loadingEl, message);
      updateStatusIndicator('loading', message);
    });

    loadingEl.remove();

    if (result.status === 'found') {
      appendAssistantAnswer(result.entry, tieneDatosPersonales);
      updateStatusIndicator(result.entry.fuentes.length ? 'answer' : 'general');
    } else if (result.status === 'offtopic') {
      appendAssistantAnswer(result.entry, tieneDatosPersonales);
      updateStatusIndicator('offtopic');
    } else if (result.status === 'related') {
      appendRelatedAnswer(result.relacionadas, text, tieneDatosPersonales);
      updateStatusIndicator('related');
    } else if (result.status === 'alto-impacto' || result.status === 'sensitive') {
      appendErrorBubble('alto-impacto', text);
      updateStatusIndicator('error');
    } else if (result.status === 'error') {
      appendErrorBubble('error', text, result.message);
      updateStatusIndicator('error');
    } else {
      appendErrorBubble('not_found', text, '', result.sugerencias || []);
      updateStatusIndicator('error');
    }
  } catch (error) {
    console.error('Error al procesar la pregunta:', error);
    loadingEl.remove();
    appendErrorBubble('error', text);
    updateStatusIndicator('error');
  }

  isThinking = false;
  sendBtn.disabled = false;
  sidebarQuickActions.forEach((action) => {
    action.disabled = false;
  });
  questionInput.focus();
}

function solicitarConsulta(texto) {
  const pregunta = texto.trim();
  if (!pregunta) return;

  if (consentimientoOtorgado) {
    handleUserQuery(pregunta);
  } else {
    questionInput.value = pregunta;
    questionInput.dataset.pendingQuery = pregunta;
    openConsentModal();
  }
}

// --- Reiniciar a estado vacío ---
function resetToEmptyState() {
  isThinking = false;
  sendBtn.disabled = false;
  messagesList.innerHTML = '';
  messagesList.classList.add('hidden');
  emptyState.classList.remove('hidden');
  updateStatusIndicator('empty');
}

// --- Modales ---
function openSourceModal(source, trigger = document.activeElement) {
  sourceModalTrigger = trigger;
  sourceModalTitle.textContent = source.title;
  sourceModalSection.textContent = source.section;
  sourceModalExcerpt.textContent = source.excerpt;
  sourceModal.classList.remove('hidden');
  closeSourceModalBtn.focus();
}

function closeSourceModal() {
  sourceModal.classList.add('hidden');
  if (sourceModalTrigger instanceof HTMLElement) sourceModalTrigger.focus();
  sourceModalTrigger = null;
}

function openCoachModal(prefillReason = '') {
  coachFeedback.classList.add('hidden');
  coachReasonInput.value = prefillReason;
  coachModal.classList.remove('hidden');
}

function closeCoachModal() {
  coachModal.classList.add('hidden');
}

function openConsentModal() {
  consentCheckbox.checked = false;
  consentModal.classList.remove('hidden');
}

function closeConsentModal() {
  consentModal.classList.add('hidden');
}

// --- Eventos ---
chatForm.addEventListener('submit', (e) => {
  e.preventDefault();
  solicitarConsulta(questionInput.value);
});

suggestionChips.forEach((chip) => {
  chip.addEventListener('click', () => {
    solicitarConsulta(chip.dataset.question);
  });
});

sidebarQuickActions.forEach((action) => {
  action.addEventListener('click', () => {
    solicitarConsulta(action.dataset.question);
  });
});

resetChatBtn.addEventListener('click', resetToEmptyState);
sidebarCoachBtn.addEventListener('click', () => openCoachModal(''));

closeSourceModalBtn.addEventListener('click', closeSourceModal);
confirmSourceModalBtn.addEventListener('click', closeSourceModal);
sourceModal.addEventListener('click', (e) => {
  if (e.target === sourceModal) closeSourceModal();
});

closeCoachModalBtn.addEventListener('click', closeCoachModal);
cancelCoachModalBtn.addEventListener('click', closeCoachModal);
coachModal.addEventListener('click', (e) => {
  if (e.target === coachModal) closeCoachModal();
});

coachForm.addEventListener('submit', (e) => {
  e.preventDefault();
  coachFeedback.classList.remove('hidden');
});

// Eventos del modal de consentimiento
consentCheckbox.addEventListener('change', (e) => {
  acceptConsentBtn.disabled = !e.target.checked;
});

acceptConsentBtn.addEventListener('click', () => {
  if (consentCheckbox.checked) {
    consentimientoOtorgado = true;
    closeConsentModal();
    // Reintentar la consulta pendiente
    const textoPendiente = questionInput.dataset.pendingQuery || questionInput.value || '';
    if (textoPendiente) {
      handleUserQuery(textoPendiente);
      delete questionInput.dataset.pendingQuery;
    }
  }
});

consentModal.addEventListener('click', (e) => {
  if (e.target === consentModal) {
    closeConsentModal();
  }
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    closeSourceModal();
    closeCoachModal();
    closeConsentModal();
    cerrarMenuModelos();
  }
});

// Estado inicial al cargar
updateStatusIndicator('empty');
cargarModelos();