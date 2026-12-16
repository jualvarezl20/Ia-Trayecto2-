// Interfaz del asistente. Solo pinta en pantalla y habla con el servidor:
// las reglas de privacidad y control humano viven en el servidor (reglas.js).

// --- Elementos de la página ---
const $ = (id) => document.getElementById(id);
const zonaChat = $('zona-chat');
const estadoVacio = $('estado-vacio');
const listaMensajes = $('lista-mensajes');
const formulario = $('formulario');
const campoPregunta = $('campo-pregunta');
const botonEnviar = $('boton-enviar');
const selectorModelo = $('selector-modelo');

let consentimientoDado = false;
let preguntaPendiente = '';
let ocupado = false;

// --- Ayudante: crea un elemento con clase y texto (textContent: nunca HTML del usuario) ---
function crear(etiqueta, clase = '', texto = '') {
  const elemento = document.createElement(etiqueta);
  if (clase) elemento.className = clase;
  if (texto) elemento.textContent = texto;
  return elemento;
}

// --- 1. Indicador de estado (vacío, cargando, respuesta, error) ---
const ESTADOS = {
  vacio: ['Listo para consultar', 'Elige un tema o escribe tu pregunta.', '#5d44ff'],
  cargando: ['Pensando…', 'Consultando la guía oficial.', '#f59e0b'],
  respuesta: ['Respuesta con fuente', 'Puedes comprobar la fuente.', '#10b981'],
  coach: ['Requiere un coach', 'Este tema lo atiende una persona.', '#ef4444'],
  error: ['No se pudo responder', 'Reformula o habla con un coach.', '#ef4444']
};

function cambiarEstado(nombre) {
  const [texto, detalle, color] = ESTADOS[nombre];
  $('texto-estado').textContent = texto;
  $('detalle-estado').textContent = detalle;
  $('punto-estado').style.backgroundColor = color;
  $('punto-estado').classList.toggle('pensando', nombre === 'cargando');
}

// --- 2. Selector de modelos ---
async function cargarModelos() {
  try {
    const datos = await (await fetch('/api/modelos')).json();
    datos.modelos.forEach((m) => {
      const opcion = crear('option', '', `${m.nombre} · ${m.nota}`);
      opcion.value = m.clave;
      opcion.selected = m.clave === datos.porDefecto;
      selectorModelo.appendChild(opcion);
    });
  } catch {
    selectorModelo.appendChild(crear('option', '', 'Servidor no disponible'));
  }
}

// --- 3. Pintar mensajes ---
function agregarAlChat(elemento) {
  estadoVacio.classList.add('hidden');
  listaMensajes.classList.remove('hidden');
  listaMensajes.appendChild(elemento);
  zonaChat.scrollTop = zonaChat.scrollHeight;
  return elemento;
}

function mostrarPregunta(texto) {
  agregarAlChat(crear('div', 'burbuja burbuja-usuario', texto));
}

function mostrarPensando() {
  const burbuja = crear('div', 'burbuja burbuja-asistente');
  burbuja.append(crear('span', 'punto'), crear('span', 'punto'), crear('span', 'punto'), crear('span', 'text-sm', ' Pensando…'));
  return agregarAlChat(burbuja);
}

function chipsDeSugerencias(sugerencias) {
  const caja = crear('div');
  caja.appendChild(crear('p', 'text-xs font-bold text-[#64688a] mb-1', 'Sobre esto sí tengo información oficial:'));
  sugerencias.forEach((pregunta) => {
    const chip = crear('button', 'chip mr-1 mb-1', pregunta);
    chip.type = 'button';
    chip.addEventListener('click', () => preguntar(pregunta));
    caja.appendChild(chip);
  });
  return caja;
}

function botonCoach(motivo) {
  const boton = crear('button', 'px-3.5 py-2 rounded-xl bg-[#181e4b] text-white text-xs cursor-pointer', '💬 Hablar con un coach');
  boton.type = 'button';
  boton.addEventListener('click', () => abrirCoach(motivo));
  return boton;
}

// Pinta la respuesta del servidor según su tipo
function mostrarRespuesta(datos, preguntaOriginal) {
  const esError = datos.tipo === 'coach' || datos.tipo === 'sin-fuente';
  const burbuja = crear('div', `burbuja ${esError ? 'burbuja-error' : 'burbuja-asistente'}`);

  if (datos.datosOcultos?.length) {
    burbuja.appendChild(crear('p', 'nota-privacidad', `🔒 Privacidad (Ley 1581): ocultamos ${datos.datosOcultos.join(', ')} antes de procesar tu mensaje.`));
  }

  if (datos.tipo === 'respuesta') {
    burbuja.appendChild(crear('p', '', datos.respuesta));
    const fuente = crear('p', 'text-xs');
    fuente.append(crear('b', '', 'Fuente: '), document.createTextNode(`${datos.fuente.titulo} · `));
    const ver = crear('button', 'enlace', 'Comprobar fuente →');
    ver.type = 'button';
    ver.addEventListener('click', () => abrirFuente(datos.fuente));
    fuente.appendChild(ver);
    burbuja.append(fuente, crear('p', 'nota-aviso', `🤖 ${datos.aviso}`), crear('p', 'text-[11px] text-[#8c90b0]', `Modelo: ${datos.modelo}`));
  }

  if (datos.tipo === 'saludo') {
    burbuja.append(crear('p', '', datos.respuesta), chipsDeSugerencias(datos.sugerencias));
  }

  if (datos.tipo === 'coach') {
    burbuja.append(
      crear('p', 'font-bold', '⚠️ Este tema requiere atención humana'),
      crear('p', 'text-sm', 'Salud, notas, permisos, dinero o temas personales los revisa un coach. La IA no responde sobre esto.'),
      botonCoach(preguntaOriginal)
    );
  }

  if (datos.tipo === 'sin-fuente') {
    burbuja.append(
      crear('p', 'font-bold', '⚠️ No encontré esto en la guía oficial'),
      crear('p', 'text-sm', 'Prefiero ser honesto antes que inventar una respuesta.'),
      chipsDeSugerencias(datos.sugerencias),
      botonCoach(preguntaOriginal)
    );
  }

  burbuja.appendChild(crear('p', 'regla', `📋 Regla aplicada: ${datos.regla}`));
  agregarAlChat(burbuja);
  cambiarEstado({ respuesta: 'respuesta', saludo: 'vacio', coach: 'coach', 'sin-fuente': 'error' }[datos.tipo]);
}

// sePuedeReintentar = false cuando la persona ya llegó a su límite diario (no sirve reintentar)
function mostrarError(mensaje, preguntaOriginal, sePuedeReintentar = true) {
  const burbuja = crear('div', 'burbuja burbuja-error');
  const consejo = sePuedeReintentar ? ' Puedes intentar de nuevo o cambiar de modelo.' : '';
  burbuja.append(
    crear('p', 'font-bold', '⚠️ No pude responder ahora'),
    crear('p', 'text-sm', mensaje + consejo),
    crear('p', 'regla', '📋 Regla aplicada: fallo técnico → se informa con honestidad, sin inventar.'),
    botonCoach(preguntaOriginal)
  );
  agregarAlChat(burbuja);
  cambiarEstado('error');
}

// --- 4. Enviar la pregunta al servidor ---
async function preguntar(texto) {
  const pregunta = texto.trim();
  if (!pregunta || ocupado) return;

  // Consentimiento antes de la primera pregunta
  if (!consentimientoDado) {
    preguntaPendiente = pregunta;
    $('casilla-consentimiento').checked = false;
    $('boton-aceptar').disabled = true;
    $('modal-consentimiento').classList.remove('hidden');
    return;
  }

  ocupado = true;
  botonEnviar.disabled = true;
  campoPregunta.value = '';
  mostrarPregunta(pregunta);
  cambiarEstado('cargando');
  const pensando = mostrarPensando();

  try {
    const respuesta = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pregunta, modelo: selectorModelo.value })
    });
    const datos = await respuesta.json();
    pensando.remove();
    if (respuesta.ok) mostrarRespuesta(datos, pregunta);
    // 429 = límite diario de preguntas de esta persona
    else mostrarError(datos.error || 'El servidor no respondió bien.', pregunta, respuesta.status !== 429);
  } catch {
    pensando.remove();
    mostrarError('No pude conectar con el servidor.', pregunta);
  }

  ocupado = false;
  botonEnviar.disabled = false;
  campoPregunta.focus();
}

// --- 5. Modales ---
function abrirFuente(fuente) {
  $('fuente-titulo').textContent = fuente.titulo;
  $('fuente-cita').textContent = fuente.cita;
  $('fuente-seccion').textContent = fuente.seccion;
  $('modal-fuente').classList.remove('hidden');
}

function abrirCoach(motivo = '') {
  $('motivo-coach').value = motivo;
  $('coach-enviado').classList.add('hidden');
  $('modal-coach').classList.remove('hidden');
}

function cerrarModales() {
  document.querySelectorAll('.modal').forEach((m) => m.classList.add('hidden'));
}

// --- 6. Eventos ---
formulario.addEventListener('submit', (e) => {
  e.preventDefault();
  preguntar(campoPregunta.value);
});

document.querySelectorAll('[data-pregunta]').forEach((boton) => {
  boton.addEventListener('click', () => preguntar(boton.dataset.pregunta));
});

document.querySelectorAll('.boton-coach').forEach((b) => b.addEventListener('click', () => abrirCoach()));
document.querySelectorAll('.cerrar-modal').forEach((b) => b.addEventListener('click', cerrarModales));
document.querySelectorAll('.modal').forEach((m) => m.addEventListener('click', (e) => { if (e.target === m) cerrarModales(); }));
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') cerrarModales(); });

$('formulario-coach').addEventListener('submit', (e) => {
  e.preventDefault();
  $('coach-enviado').classList.remove('hidden');
});

$('casilla-consentimiento').addEventListener('change', (e) => {
  $('boton-aceptar').disabled = !e.target.checked;
});

$('boton-aceptar').addEventListener('click', () => {
  consentimientoDado = true;
  cerrarModales();
  preguntar(preguntaPendiente);
});

$('boton-reiniciar').addEventListener('click', () => {
  listaMensajes.innerHTML = '';
  listaMensajes.classList.add('hidden');
  estadoVacio.classList.remove('hidden');
  cambiarEstado('vacio');
});

cambiarEstado('vacio');
cargarModelos();
