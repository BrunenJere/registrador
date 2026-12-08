import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OBJETIVOS, completarObjetivos, leerObjetivos, metaDelPeriodo } from '../js/objetivos.js';

test('completarObjetivos: sin nada guardado usa las metas de S03 y deja el resto vacío', () => {
  const o = completarObjetivos(null);
  assert.equal(o.corridas, 4);
  assert.equal(o.fuerza, 2);
  assert.equal(o.kcal, null);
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
