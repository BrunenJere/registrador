import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  agregarHabito,
  buscarHecho,
  cambiarMeta,
  completarHabitos,
  diasHechos,
  leerMeta,
  MAXIMO_DE_HABITOS,
  quitarHabito,
  resumenDeHabitos,
} from '../js/habitos.js';
import { validarHabito } from '../js/validar.js';

let n = 0;
/** Un día hecho de un hábito. */
function hecho(fecha, habito, extra = {}) {
  n++;
  return { id: `h${n}`, version: 1, clase: 'habito', fecha, creado: `${fecha}T21:00:00-03:00`, actualizado: `${fecha}T21:00:00-03:00`, texto: '', datos: { habito }, exportado: null, exportado_como: null, anulado: false, ...extra };
}

const LISTA = [{ nombre: 'Lectura', meta: 5 }, { nombre: 'Inglés', meta: 7 }];

test('leerMeta: un entero de 1 a 7', () => {
  assert.equal(leerMeta('5'), 5);
  assert.equal(leerMeta(' 7 '), 7);
  assert.equal(leerMeta(1), 1);
  for (const mal of ['0', '8', '4,5', '', 'cinco', 2.5, null]) assert.equal(leerMeta(mal), null);
});

test('completarHabitos: deja afuera lo que no sirve y los repetidos', () => {
  assert.deepEqual(completarHabitos(null), []);
  assert.deepEqual(completarHabitos('no es lista'), []);
  assert.deepEqual(
    completarHabitos([{ nombre: '  Lectura  ', meta: 5 }, { nombre: 'lectura', meta: 3 }, { nombre: '', meta: 2 }, { nombre: 'Inglés', meta: 0 }, { nombre: 'Ingles', meta: 7 }]),
    [{ nombre: 'Lectura', meta: 5 }, { nombre: 'Ingles', meta: 7 }],
  );
});

test('agregarHabito: conserva las mayúsculas, no repite (sin importar tildes) y valida la meta', () => {
  const { habitos, error } = agregarHabito([], ' Inglés ', '7');
  assert.equal(error, '');
  assert.deepEqual(habitos, [{ nombre: 'Inglés', meta: 7 }]);
  assert.match(agregarHabito(habitos, 'ingles', '5').error, /ya está/);
  assert.match(agregarHabito(habitos, 'Lectura', '9').error, /de 1 a 7/);
  assert.match(agregarHabito(habitos, '   ', '5').error, /Escribí/);
  assert.match(agregarHabito(habitos, 'x'.repeat(31), '5').error, /letras/);
  const llena = Array.from({ length: MAXIMO_DE_HABITOS }, (_, i) => ({ nombre: `h${i}`, meta: 1 }));
  assert.match(agregarHabito(llena, 'otro', '1').error, /Hasta 10/);
});

test('cambiarMeta y quitarHabito no cambian la lista que reciben; la lista puede quedar vacía', () => {
  const cambiada = cambiarMeta(LISTA, 'Lectura', '4');
  assert.deepEqual(cambiada.habitos[0], { nombre: 'Lectura', meta: 4 });
  assert.equal(LISTA[0].meta, 5);
  assert.match(cambiarMeta(LISTA, 'Lectura', '0').error, /de 1 a 7/);
  assert.deepEqual(quitarHabito(quitarHabito(LISTA, 'Lectura'), 'Inglés'), []);
  assert.equal(LISTA.length, 2);
});

test('buscarHecho y diasHechos: sin anulados, sin repetir el día, sin importar tildes', () => {
  const registros = [
    hecho('2026-12-14', 'Lectura'),
    hecho('2026-12-14', 'Inglés'),
    hecho('2026-12-15', 'ingles'),
    hecho('2026-12-16', 'Lectura', { anulado: true }),
    hecho('2026-12-21', 'Lectura'), // semana siguiente
  ];
  assert.equal(buscarHecho(registros, 'Lectura', '2026-12-14')?.id, registros[0].id);
  assert.equal(buscarHecho(registros, 'Lectura', '2026-12-16'), undefined);
  assert.deepEqual(diasHechos(registros, 'Inglés', '2026-12-14', '2026-12-20'), ['2026-12-14', '2026-12-15']);
  assert.deepEqual(diasHechos(registros, 'Lectura', '2026-12-14', '2026-12-20'), ['2026-12-14']);
});

test('resumenDeHabitos: días hechos y promedio por semana', () => {
  const registros = ['2027-01-01', '2027-01-02', '2027-01-05', '2027-01-06', '2027-01-07'].map((f) => hecho(f, 'Lectura'));
  // Una semana: 5 de 7.
  const semana = resumenDeHabitos(registros, LISTA, '2027-01-04', '2027-01-10');
  assert.deepEqual(semana[0], { nombre: 'Lectura', meta: 5, dias: ['2027-01-05', '2027-01-06', '2027-01-07'], hechos: 3, promedioPorSemana: 3 });
  assert.equal(semana[1].hechos, 0);
  // El año al 14/01: 5 días en 14 → 2,5 por semana.
  const anio = resumenDeHabitos(registros, LISTA, '2027-01-01', '2027-12-31', 14);
  assert.equal(anio[0].promedioPorSemana, 2.5);
  assert.equal(resumenDeHabitos(registros, LISTA, '2027-01-01', '2027-12-31', 0)[0].promedioPorSemana, 0);
});

test('validarHabito: fecha, que esté en la lista y uno por día', () => {
  const registros = [hecho('2026-12-13', 'Lectura')];
  const ok = { fecha: '2026-12-13', datos: { habito: 'Inglés' } };
  assert.deepEqual(validarHabito(ok, '2026-12-13', LISTA, registros), []);
  assert.deepEqual(validarHabito({ fecha: '2026-12-13', datos: { habito: 'lectura' } }, '2026-12-13', LISTA, registros).map((e) => e.campo), ['habito']);
  assert.match(validarHabito({ fecha: '2026-12-13', datos: { habito: 'Meditar' } }, '2026-12-13', LISTA, registros)[0].mensaje, /no está en la lista/);
  assert.match(validarHabito({ ...ok, fecha: '2026-12-14' }, '2026-12-13', LISTA, registros)[0].mensaje, /futura/);
});
