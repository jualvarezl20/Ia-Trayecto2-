// Base de conocimiento simulada (en Semana 4 esto vendrá de documentos reales con RAG)
const KNOWLEDGE_BASE = [
  {
    keywords: ['semana 1', 'entregar', 'evidencia', 'maqueta', 'taller', 'ux'],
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
    keywords: ['clan', 'sesion', 'sesión', 'antes', 'durante', 'despues', 'después', 'horario'],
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
    keywords: ['estado', 'estados', 'error', 'fuente', 'aviso', 'coach', 'humano'],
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
    keywords: ['probar', 'equipo', 'test', 'prueba', 'validar'],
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
const suggestionChips = document.querySelectorAll('.suggestion-chip');
const statusDot = document.getElementById('status-dot');
const statusText = document.getElementById('status-text');

// Modales
const sourceModal = document.getElementById('source-modal');
const sourceModalTitle = document.getElementById('source-modal-title');
const sourceModalExcerpt = document.getElementById('source-modal-excerpt');
const sourceModalSection = document.getElementById('source-modal-section');
const closeSourceModalBtn = document.getElementById('close-source-modal');
const confirmSourceModalBtn = document.getElementById('confirm-source-modal');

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
    return '\ud83e\udd16 Respuesta generada con IA sin fuentes: no la uses para decisiones importantes.';
  }
  const listaFuentes = fuentes.map(f => f.title).join(', ');
  return `\ud83e\udd16 Respuesta generada con IA a partir de ${fuentes.length} fuente${fuentes.length > 1 ? 's' : ''}: ${listaFuentes}. Verifica los datos importantes.`;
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

function updateStatusIndicator(state) {
  const statusConfig = {
    empty: { text: 'Listo para consultar', color: '#5d44ff' },
    loading: { text: 'Pensando…', color: '#f59e0b' },
    answer: { text: 'Respuesta con fuente', color: '#10b981' },
    error: { text: 'Requiere coach', color: '#ef4444' }
  };

  const config = statusConfig[state] || statusConfig.empty;
  statusText.textContent = config.text;
  statusDot.style.backgroundColor = config.color;

  if (state === 'loading') {
    statusDot.classList.add('thinking');
  } else {
    statusDot.classList.remove('thinking');
  }
}

// --- Renderizado de burbujas ---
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
      <span class="font-medium text-[#4b4770]">Pensando…</span>
    </div>
  `;

  messagesList.appendChild(wrapper);
  scrollToBottom();
  return wrapper;
}

function appendAssistantAnswer(entry, datosProtegidos = false) {
  const wrapper = document.createElement('div');
  wrapper.className = 'flex justify-start msg-enter space-y-2';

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
  answerText.textContent = entry.answer;

  // Regla aplicada
  const ruleBox = document.createElement('div');
  ruleBox.className = 'text-xs text-[#64688a] italic border-l-2 border-[#dcd7ff] pl-2 py-1';
  ruleBox.textContent = '📋 Regla aplicada: respuesta basada en guía oficial verificada';

  const sourceBox = document.createElement('div');
  sourceBox.className = 'pt-2.5 border-t border-[#eeecff] flex flex-wrap items-center justify-between gap-2';

  const sourceLabel = document.createElement('span');
  sourceLabel.className = 'text-xs text-[#64688a]';
  sourceLabel.textContent = `Fuente: ${entry.source.title}`;

  const sourceBtn = document.createElement('button');
  sourceBtn.type = 'button';
  sourceBtn.className =
    'text-xs font-bold text-[#5d44ff] hover:underline cursor-pointer flex items-center gap-1';
  sourceBtn.textContent = 'Comprobar fuente →';
  sourceBtn.addEventListener('click', () => openSourceModal(entry.source));

  sourceBox.appendChild(sourceLabel);
  sourceBox.appendChild(sourceBtn);
  card.appendChild(answerText);
  card.appendChild(ruleBox);
  card.appendChild(sourceBox);
  wrapper.appendChild(card);

  // Aviso de divulgación de IA
  const disclaimerBox = document.createElement('div');
  disclaimerBox.className =
    'max-w-[90%] sm:max-w-[80%] bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 text-xs text-amber-900';
  disclaimerBox.innerHTML = aviso([entry.source]);
  wrapper.appendChild(disclaimerBox);

  messagesList.appendChild(wrapper);
  scrollToBottom();
}

function appendErrorBubble(type, originalQuery) {
  const wrapper = document.createElement('div');
  wrapper.className = 'flex justify-start msg-enter space-y-2';

  const isSensitive = type === 'sensitive' || type === 'alto-impacto';
  const title = isSensitive
    ? 'Este tema requiere atención humana'
    : 'No encontré una fuente verificada para responder esto';

  const description = isSensitive
    ? 'Los temas sobre salud, notas, permisos, dinero o permanencia requieren revisión con un coach. Así cuidamos tus datos y garantizamos respuestas precisas.'
    : 'Prefiero ser honesto antes que inventar una respuesta. Revisa la pregunta o consulta directamente con un coach del clan.';

  const ruleText = isSensitive
    ? '📋 Regla aplicada: tema de alto impacto → derivación obligatoria a persona'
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
    retryBtn.textContent = 'Intentar otra pregunta';
    retryBtn.addEventListener('click', () => {
      questionInput.focus();
    });
    actions.appendChild(retryBtn);
  }

  card.appendChild(heading);
  card.appendChild(body);
  card.appendChild(rule);
  card.appendChild(actions);
  wrapper.appendChild(card);
  messagesList.appendChild(wrapper);
  scrollToBottom();
}

// --- Lógica: Llamar a la API con Groq ---
async function findResponse(query) {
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
      body: JSON.stringify({ pregunta: query })
    });

    if (!response.ok) {
      return { status: 'error', message: 'Error al conectar con la IA' };
    }

    const data = await response.json();

    return {
      status: 'found',
      entry: {
        answer: data.respuesta,
        source: data.fuente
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
  questionInput.value = '';

  // Proteger datos personales (Ley 1581)
  const { protegido, datosEncontrados } = protegerDatos(text);
  const tieneDatosPersonales = datosEncontrados.length > 0;

  appendUserMessage(text);
  updateStatusIndicator('loading');
  const loadingEl = appendLoadingBubble();

  try {
    // Esperar la respuesta de la API (Groq)
    const result = await findResponse(protegido);

    loadingEl.remove();

    if (result.status === 'found') {
      appendAssistantAnswer(result.entry, tieneDatosPersonales);
      updateStatusIndicator('answer');
    } else if (result.status === 'alto-impacto' || result.status === 'sensitive') {
      appendErrorBubble('alto-impacto', text);
      updateStatusIndicator('error');
    } else if (result.status === 'error') {
      appendErrorBubble('error', text);
      updateStatusIndicator('error');
    } else {
      appendErrorBubble('not_found', text);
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
  questionInput.focus();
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
function openSourceModal(source) {
  sourceModalTitle.textContent = source.title;
  sourceModalSection.textContent = source.section;
  sourceModalExcerpt.textContent = source.excerpt;
  sourceModal.classList.remove('hidden');
}

function closeSourceModal() {
  sourceModal.classList.add('hidden');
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
  const textoConsulta = questionInput.value;
  if (consentimientoOtorgado) {
    handleUserQuery(textoConsulta);
  } else {
    openConsentModal();
    // Guardar para reintentar después del consentimiento
    questionInput.dataset.pendingQuery = textoConsulta;
  }
});

suggestionChips.forEach((chip) => {
  chip.addEventListener('click', () => {
    handleUserQuery(chip.dataset.question);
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
  }
});

// Estado inicial al cargar
updateStatusIndicator('empty');