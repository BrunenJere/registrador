import { test } from 'node:test';
import assert from 'node:assert/strict';
import { leerObjetivo, OBJETIVOS, completarObjetivos, leerObjetivos, metaDelPeriodo } from '../js/objetivos.js';

test('completarObjetivos: sin nada guardado, todos vacíos', () => {
  const o = completarObjetivos(null);
  assert.ok(Object.values(o).every((v) => v === null));
  assert.equal(Object.keys(o).length, OBJETIVOS.length);
});

test('completarObjetivos: lo guardado manda; lo inválido queda vacío', () => {
  const o = completarObjetivos({ kcal: 2200, corridas: null, km: -3, grasas: 'mucho', topeEgresos: 250000 });
  assert.equal(o.kcal, 2200);
  assert.equal(o.corridas, null); // se borró a propósito: no vuelve el 4
  assert.equal(o.km, null);
  assert.equal(o.grasas, null);
  assert.equal(o.topeEgresos, 250000);
});

test('leerObjetivos: lee coma decimal, montos con puntos de miles y vacíos', () => {
  const { objetivos, errores } = leerObjetivos({ kcal: '2200', proteinas: '150,5', corridas: '4', km: '', topeEgresos: '250.000' });
  assert.deepEqual(errores, []);
  assert.equal(objetivos.kcal, 2200);
  assert.equal(objetivos.proteinas, 150.5);
  assert.equal(objetivos.corridas, 4);
  assert.equal(objetivos.km, null);
  assert.equal(objetivos.topeEgresos, 250000);
});

test('leerObjetivos: marca lo que no se puede leer o se pasa del máximo', () => {
  const { errores } = leerObjetivos({ corridas: '2,5', kcal: 'mil', fuerza: '50', grasas: '0' });
  assert.deepEqual(errores.map((e) => e.campo).sort(), ['corridas', 'fuerza', 'grasas', 'kcal']);
});

test('metaDelPeriodo lleva un objetivo a otro período', () => {
  assert.equal(metaDelPeriodo(4, 'semana', 7), 4);
  assert.equal(metaDelPeriodo(4, 'semana', 31), 17.7);
  assert.equal(metaDelPeriodo(2000, 'día', 7), 14000);
  assert.equal(metaDelPeriodo(310000, 'mes', 7, 31), 70000);
  assert.equal(metaDelPeriodo(null, 'semana', 7), null);
});

test('metaDelPeriodo: por dónde habría que ir con un objetivo del año', () => {
  assert.equal(metaDelPeriodo(600, 'año', 90, 365), 147.9); // al 31/03/2027
  assert.equal(metaDelPeriodo(600, 'año', 90), 147.9); // 365 si no se dice
  assert.equal(metaDelPeriodo(600, 'año', 366, 366), 600);
  assert.equal(metaDelPeriodo(5, 'semana', 90), 64.3); // días entrenados al 31/03
});

test('días entrenados y km del año: límites', () => {
  const { objetivos, errores } = leerObjetivos({ diasEntrenados: '5', kmAnio: '600' });
  assert.deepEqual(errores, []);
  assert.equal(objetivos.diasEntrenados, 5);
  assert.equal(objetivos.kmAnio, 600);
  // Una semana tiene 7 días; los días son enteros.
  assert.deepEqual(leerObjetivos({ diasEntrenados: '8', kmAnio: '0' }).errores.map((e) => e.campo).sort(), ['diasEntrenados', 'kmAnio']);
  assert.equal(leerObjetivos({ diasEntrenados: '4,5' }).errores[0].campo, 'diasEntrenados');
});

test('leerObjetivo: un campo por vez (se guarda solo al salir de él)', () => {
  assert.deepEqual(leerObjetivo('corridas', ' 4 '), { valor: 4, error: '' });
  assert.deepEqual(leerObjetivo('kmAnio', '600'), { valor: 600, error: '' });
  assert.deepEqual(leerObjetivo('topeEgresos', '250.000'), { valor: 250000, error: '' });
  assert.deepEqual(leerObjetivo('kcal', ''), { valor: null, error: '' });
  assert.equal(leerObjetivo('diasEntrenados', '8').error, 'Días entrenados: puede ser 7 como mucho, o dejalo vacío.');
  assert.equal(leerObjetivo('diasEntrenados', 'cuatro').error, 'Días entrenados: escribí un número entero, como 4, o dejalo vacío.');
  // El peso (§19): decimales con coma, y el ritmo con su tope.
  assert.deepEqual(leerObjetivo('pesoObjetivo', '82,5'), { valor: 82.5, error: '' });
  assert.deepEqual(leerObjetivo('ritmoPeso', '0,25'), { valor: 0.25, error: '' });
  assert.equal(leerObjetivo('ritmoPeso', '5').error, 'Ritmo por semana: puede ser 2 como mucho, o dejalo vacío.');
  assert.equal(leerObjetivo('inventado', '3').error, 'Ese objetivo no existe.');
});