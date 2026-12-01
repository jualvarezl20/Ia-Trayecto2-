import test from 'node:test';
import assert from 'node:assert/strict';
import {
  filtrarPregunta,
  puntuarLocal,
  respuestaExtractiva,
  verificarRespuesta
} from '../filtro.js';

test('la búsqueda local reconoce preguntas con mayúsculas y tildes', () => {
  const [mejorResultado] = puntuarLocal('QUE ESTADOS debe tener una interfaz responsable');

  assert.equal(mejorResultado.entrada.id, 'ia-responsable');
  assert.ok(mejorResultado.puntos > 0);
});

test('el filtro solo acepta IDs existentes y evita duplicados en relacionados', async () => {
  const resultado = await filtrarPregunta('¿Qué debo entregar?', async () =>
    JSON.stringify({
      intencion: 'consulta',
      ids: ['entrega-semana-1', 'id-inventado'],
      relacionados: ['entrega-semana-1', 'validacion-ux']
    })
  );

  assert.deepEqual(resultado.fuentes.map((fuente) => fuente.id), ['entrega-semana-1']);
  assert.ok(resultado.relacionados.every((entrada) => entrada.id !== 'entrega-semana-1'));
});

test('el clasificador reintenta una respuesta que no contiene JSON válido', async () => {
  let llamadas = 0;
  const resultado = await filtrarPregunta('¿Cómo funciona mi clan?', async () => {
    llamadas += 1;
    return llamadas === 1
      ? 'No pude clasificar la pregunta'
      : '{"intencion":"consulta","ids":["metodologia-semana"],"relacionados":[]}';
  });

  assert.equal(llamadas, 2);
  assert.equal(resultado.fuentes[0].id, 'metodologia-semana');
});

test('si falla el clasificador, el filtro usa la búsqueda local', async () => {
  const advertenciaOriginal = console.warn;
  console.warn = () => {};

  try {
    const resultado = await filtrarPregunta('¿Qué debo entregar en la Semana 1?', async () => {
      throw new Error('clasificador no disponible');
    });

    assert.equal(resultado.metodo, 'local');
    assert.equal(resultado.fuentes[0].id, 'entrega-semana-1');
  } finally {
    console.warn = advertenciaOriginal;
  }
});

test('la verificación acepta respuestas respaldadas y rechaza números inventados', () => {
  const fuente = puntuarLocal('entrega Semana 1')[0].entrada;
  const respuestaOficial = respuestaExtractiva([fuente]);

  assert.equal(verificarRespuesta(respuestaOficial, [fuente], '¿Qué debo entregar?').ok, true);

  const resultado = verificarRespuesta(
    `${respuestaOficial} Debes completar 42 actividades.`,
    [fuente],
    '¿Qué debo entregar?'
  );
  assert.equal(resultado.ok, false);
  assert.match(resultado.motivo, /42/);
});
