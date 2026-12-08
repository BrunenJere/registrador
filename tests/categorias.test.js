import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LISTAS_POR_DEFECTO, agregarALista, completarListas, conValor, quitarDeLista } from '../js/categorias.js';

test('completarListas: sin nada guardado, las de por defecto; lo que no sirve también vuelve', () => {
  assert.deepEqual(completarListas(null), LISTAS_POR_DEFECTO);
  const l = completarListas({ egreso: ['casa', 'auto'], ingreso: [], medios: 'efectivo' });
  assert.deepEqual(l.egreso, ['casa', 'auto']);
  assert.deepEqual(l.ingreso, LISTAS_POR_DEFECTO.ingreso);
  assert.deepEqual(l.medios, LISTAS_POR_DEFECTO.medios);
});

test('agregarALista limpia el nombre y no repite', () => {
  assert.deepEqual(agregarALista(['efectivo'], '  Mercado   Pago '), { lista: ['efectivo', 'mercado pago'], error: '' });
  assert.match(agregarALista(['débito'], 'Debito').error, /ya está/); // sin importar tildes ni mayúsculas
  assert.match(agregarALista(['a'], '   ').error, /Escribí/);
  assert.match(agregarALista(['a'], 'pan, leche').error, /comas/);
  assert.match(agregarALista(['a'], 'x'.repeat(31)).error, /30 letras/);
  assert.match(agregarALista(Array.from({ length: 15 }, (_, i) => `c${i}`), 'otra').error, /15/);
});

test('quitarDeLista deja al menos una y no cambia la que recibe', () => {
  const lista = ['efectivo', 'débito'];
  assert.deepEqual(quitarDeLista(lista, 'débito'), { lista: ['efectivo'], error: '' });
  assert.deepEqual(lista, ['efectivo', 'débito']);
  assert.match(quitarDeLista(['efectivo'], 'efectivo').error, /al menos una/);
});

test('conValor suma el valor de un registro viejo si no está en la lista', () => {
  assert.deepEqual(conValor(['comida'], 'thiago'), ['comida', 'thiago']);
  assert.deepEqual(conValor(['comida'], 'comida'), ['comida']);
  assert.deepEqual(conValor(['comida'], ''), ['comida']);
});
