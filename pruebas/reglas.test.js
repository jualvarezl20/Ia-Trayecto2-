// Pruebas automáticas (no llaman a Groq). Uso: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { protegerDatos, requiereHumano, aviso, esSaludo, superaLimite, MAXIMO_POR_DIA } from '../reglas.js';
import { leerSalida, construirMensajes, BASE } from '../conocimiento.js';

// --- Regla 1: privacidad ---
test('oculta un correo', () => {
  assert.deepEqual(protegerDatos('Escríbeme a ana@riwi.io'), { texto: 'Escríbeme a [correo]', encontrados: ['correo'] });
});

test('oculta un celular colombiano como celular, no como documento', () => {
  assert.equal(protegerDatos('Mi celular es 3001234567').texto, 'Mi celular es [celular]');
});

test('oculta documento y correo en el mismo texto', () => {
  const { texto, encontrados } = protegerDatos('Mi cédula es 1020304050 y mi correo ana.r@gmail.com');
  assert.equal(texto, 'Mi cédula es [documento] y mi correo [correo]');
  assert.deepEqual(encontrados, ['correo', 'documento']);
});

test('no toca los números cortos de una frase normal', () => {
  assert.equal(protegerDatos('La sesión es el martes 20 a las 2').texto, 'La sesión es el martes 20 a las 2');
});

// --- Regla 2: control humano ---
test('detecta temas de alto impacto, con o sin tildes', () => {
  assert.equal(requiereHumano('Tengo dolor de pecho, ¿qué tomo?'), true);
  assert.equal(requiereHumano('¿Me van a sacar del programa por mis NOTAS?'), true);
  assert.equal(requiereHumano('¿Puedo pedir un permiso médico?'), true);
  assert.equal(requiereHumano('Necesito un diagnóstico'), true);
});

test('no deriva preguntas académicas normales', () => {
  assert.equal(requiereHumano('¿Qué debo entregar en la Semana 1?'), false);
  assert.equal(requiereHumano('¿Qué es un token?'), false);
});

// --- Regla 3: divulgación ---
test('el aviso cuenta y nombra las fuentes', () => {
  assert.equal(aviso(['Guía Semana 1']), 'Respuesta generada con IA a partir de 1 fuente: Guía Semana 1. Verifica los datos importantes.');
  assert.match(aviso(['a.pdf', 'b.pdf']), /2 fuentes: a.pdf, b.pdf/);
});

test('sin fuentes, el aviso advierte', () => {
  assert.equal(aviso([]), 'Respuesta generada con IA sin fuentes: no la uses para decisiones importantes.');
});

test('reconoce saludos cortos y no confunde preguntas', () => {
  assert.equal(esSaludo('Hola'), true);
  assert.equal(esSaludo('¡Buenos días!'), true);
  assert.equal(esSaludo('Hola, ¿qué debo entregar en la semana 1?'), false);
});

// --- Lectura de la respuesta del modelo ---
test('acepta una respuesta con una fuente que existe', () => {
  const salida = leerSalida('{"respuesta": "Una maqueta navegable.", "fuente": "entrega-semana-1"}');
  assert.equal(salida.respuesta, 'Una maqueta navegable.');
  assert.equal(salida.entrada.id, 'entrega-semana-1');
});

test('quita el razonamiento <think> de Qwen', () => {
  const salida = leerSalida('<think>pienso {algo}</think>{"respuesta": "Hola.", "fuente": "metodologia-semana"}');
  assert.equal(salida.entrada.id, 'metodologia-semana');
});

test('rechaza SIN_FUENTE, fuentes inventadas y texto que no es JSON', () => {
  assert.equal(leerSalida('{"respuesta": "SIN_FUENTE", "fuente": null}').entrada, null);
  assert.equal(leerSalida('{"respuesta": "El menú es arroz.", "fuente": "menu-cafeteria"}').entrada, null);
  assert.equal(leerSalida('El menú de hoy es arroz con pollo').entrada, null);
});

test('el prompt incluye todas las fuentes y la pregunta', () => {
  const [sistema, usuario] = construirMensajes('¿Qué entrego?');
  assert.match(sistema.content, /SIN_FUENTE/);
  BASE.forEach((e) => assert.ok(usuario.content.includes(e.id)));
  assert.ok(usuario.content.endsWith('¿Qué entrego?'));
});

// --- Uso por varios usuarios ---
test('cada usuario tiene su propio límite de preguntas por día', () => {
  for (let i = 0; i < MAXIMO_POR_DIA; i++) {
    assert.equal(superaLimite('ana', '2026-12-16'), false); // de la 1 a la 20: puede preguntar
  }
  assert.equal(superaLimite('ana', '2026-12-16'), true);   // la 21: llegó al límite
  assert.equal(superaLimite('luis', '2026-12-16'), false); // otro usuario no se afecta
  assert.equal(superaLimite('ana', '2026-12-17'), false);  // al día siguiente vuelve a empezar
});

// --- Sesgo ---
test('el prompt pide no cambiar la respuesta por datos personales', () => {
  const [sistema] = construirMensajes('¿Qué entrego?');
  assert.match(sistema.content, /sin importar el nombre, el género, la ciudad/);
});
