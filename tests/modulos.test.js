import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MODULOS, cambiarModulo, completarModulos, modulosUsados, opcionesDeAnotar, seVeLaClase } from '../js/modulos.js';
import { OBJETIVOS } from '../js/objetivos.js';

const POR_DEFECTO = { plata: true, deporte: true, comidas: false, peso: false, tiempo: false, habitos: true, tareas: true };

test('completarModulos: alguien nuevo tiene los de por defecto', () => {
  assert.deepEqual(completarModulos(null), POR_DEFECTO);
  assert.deepEqual(completarModulos('roto'), POR_DEFECTO);
  assert.deepEqual(completarModulos([true]), POR_DEFECTO);
});

test('completarModulos: lo guardado manda, y lo que falta se completa', () => {
  assert.deepEqual(completarModulos({ plata: false, tiempo: true }), { ...POR_DEFECTO, plata: false, tiempo: true });
  // Un valor que no es true o false se toma como si faltara.
  assert.deepEqual(completarModulos({ comidas: 'sí' }), POR_DEFECTO);
});

test('completarModulos: al llegar la versión, queda prendido lo que ya se usa', () => {
  const usados = new Set(['comidas', 'tiempo']);
  assert.deepEqual(completarModulos(null, usados), { ...POR_DEFECTO, comidas: true, tiempo: true });
  // Si ya se guardó que está apagado, sigue apagado aunque tenga datos.
  assert.deepEqual(completarModulos({ tiempo: false }, usados), { ...POR_DEFECTO, comidas: true });
});

test('completarModulos: si quedaron todos apagados, vuelven los de por defecto', () => {
  const apagados = Object.fromEntries(MODULOS.map((m) => [m.clave, false]));
  assert.deepEqual(completarModulos(apagados), POR_DEFECTO);
});

test('modulosUsados: registros, objetivos, hábitos y tabla', () => {
  assert.deepEqual(modulosUsados({}, OBJETIVOS), new Set());
  const usados = modulosUsados(
    {
      registros: [{ clase: 'tiempo' }, { clase: 'finanza' }, { clase: 'peso' }, { clase: 'desconocida' }],
      objetivos: { kcal: null, horasDeporte: 3 },
      habitos: [{ nombre: 'Leer', meta: 5 }],
      alimentos: 0,
    },
    OBJETIVOS,
  );
  assert.deepEqual(usados, new Set(['tiempo', 'plata', 'peso', 'deporte', 'habitos']));
  assert.deepEqual(modulosUsados({ alimentos: 12 }, OBJETIVOS), new Set(['comidas']));
  assert.deepEqual(modulosUsados({ tareas: 3 }, OBJETIVOS), new Set(['tareas']));
});

test('cambiarModulo: prende, apaga y no deja apagar el último', () => {
  const { modulos, error } = cambiarModulo(POR_DEFECTO, 'tiempo', true);
  assert.equal(error, '');
  assert.equal(modulos.tiempo, true);
  assert.equal(POR_DEFECTO.tiempo, false); // no cambia el que recibe

  const unoSolo = { plata: true, deporte: false, comidas: false, peso: false, tiempo: false, habitos: false, tareas: false };
  const r = cambiarModulo(unoSolo, 'plata', false);
  assert.equal(r.error, 'Tiene que quedar al menos uno prendido.');
  assert.deepEqual(r.modulos, unoSolo);

  assert.equal(cambiarModulo(POR_DEFECTO, 'inventado', true).error, 'Ese módulo no existe.');
});

test('opcionesDeAnotar: sólo las prendidas, en el orden del menú', () => {
  assert.deepEqual(opcionesDeAnotar(POR_DEFECTO), ['plata', 'deporte']);
  assert.deepEqual(opcionesDeAnotar({ ...POR_DEFECTO, plata: false, comidas: true, peso: true, tiempo: true }), ['deporte', 'comidas', 'peso', 'tiempo']);
  assert.deepEqual(opcionesDeAnotar({ ...POR_DEFECTO, plata: false, deporte: false }), []);
});

test('seVeLaClase: según su módulo', () => {
  assert.equal(seVeLaClase(POR_DEFECTO, 'finanza'), true);
  assert.equal(seVeLaClase(POR_DEFECTO, 'tiempo'), false);
  assert.equal(seVeLaClase(POR_DEFECTO, 'otra'), true);
});
