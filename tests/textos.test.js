import { test } from 'node:test';
import assert from 'node:assert/strict';
import { leerTextoDeArchivo, repararAcentos, repararAcentosEnDatos } from '../js/textos.js';

const windows1252 = (texto) => Uint8Array.from([...texto].map((l) => l.codePointAt(0))); // sólo latín-1

test('repararAcentos arregla el UTF-8 leído como Windows-1252', () => {
  assert.equal(repararAcentos('Carne picada comÃºn cocida'), 'Carne picada común cocida');
  assert.equal(repararAcentos('AÃ±o, jamÃ³n, cafÃ©, ensalada mixta, salmÃ³n'), 'Año, jamón, café, ensalada mixta, salmón');
  assert.equal(repararAcentos('Ã‘oquis y Ã“valo'), 'Ñoquis y Óvalo'); // bytes 0x91 y 0x93: los especiales de Windows-1252
  assert.equal(repararAcentos('PurÃ© de papa Â½'), 'Puré de papa ½');
});

test('repararAcentos no toca lo que ya está bien', () => {
  for (const texto of ['común', 'Ñoquis', 'café', 'Ãrbol raro', 'precio: 3.500', '']) {
    assert.equal(repararAcentos(texto), texto);
  }
});

test('leerTextoDeArchivo lee UTF-8 con y sin BOM', () => {
  const utf8 = new TextEncoder().encode('alimento\nJamón cocido');
  assert.equal(leerTextoDeArchivo(utf8), 'alimento\nJamón cocido');
  const conBom = new Uint8Array([0xef, 0xbb, 0xbf, ...utf8]);
  assert.equal(leerTextoDeArchivo(conBom), 'alimento\nJamón cocido');
});

test('leerTextoDeArchivo lee el CSV de Excel guardado en Windows-1252', () => {
  assert.equal(leerTextoDeArchivo(windows1252('Jamón;Puré;Ñandú')), 'Jamón;Puré;Ñandú');
});

test('leerTextoDeArchivo arregla un archivo que Excel abrió mal y volvió a guardar', () => {
  // Excel mostró "JamÃ³n" y lo guardó así, en Windows-1252.
  assert.equal(leerTextoDeArchivo(windows1252('JamÃ³n cocido')), 'Jamón cocido');
});

test('repararAcentosEnDatos recorre listas y objetos y cuenta los cambios', () => {
  const datos = [{ alimento: 'JamÃ³n', porcion: '100 g', kcal: 145 }, { items: [{ alimento: 'PurÃ©' }, { alimento: 'Pan' }] }];
  const { valor, cambios } = repararAcentosEnDatos(datos);
  assert.equal(cambios, 2);
  assert.deepEqual(valor, [{ alimento: 'Jamón', porcion: '100 g', kcal: 145 }, { items: [{ alimento: 'Puré' }, { alimento: 'Pan' }] }]);
  assert.equal(datos[0].alimento, 'JamÃ³n'); // no cambia lo que recibe
});
