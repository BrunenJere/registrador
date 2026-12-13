import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  buscarPesoDelDia,
  faltaParaElRango,
  fechaDeLlegada,
  lineaEsperada,
  pesoEsperado,
  pesosAnotados,
  rangoObjetivo,
  resumenDePeso,
} from '../js/peso.js';
import { validarPeso } from '../js/validar.js';

let n = 0;
/** Un peso anotado. */
function peso(fecha, kg, extra = {}) {
  n++;
  return { id: `p${n}`, version: 1, clase: 'peso', fecha, creado: `${fecha}T08:00:00-03:00`, actualizado: `${fecha}T08:00:00-03:00`, texto: '', datos: { kg }, exportado: null, exportado_como: null, anulado: false, ...extra };
}

// Números inventados: los de cada uno no van en el código (el repo es público).
const RANGO = { min: 70, max: 72 };
const INICIO = { fecha: '2027-01-04', kg: 80 };

test('pesosAnotados: en orden, sin anulados ni otras clases', () => {
  const lista = [peso('2027-01-11', 79.5), peso('2027-01-04', 80), peso('2027-01-05', 75, { anulado: true }), { ...peso('2027-01-06', 1), clase: 'finanza' }];
  assert.deepEqual(pesosAnotados(lista), [{ fecha: '2027-01-04', kg: 80 }, { fecha: '2027-01-11', kg: 79.5 }]);
  assert.equal(buscarPesoDelDia(lista, '2027-01-11')?.datos.kg, 79.5);
  assert.equal(buscarPesoDelDia(lista, '2027-01-05'), undefined);
});

test('rangoObjetivo: un número, un rango o al revés', () => {
  assert.equal(rangoObjetivo(null, null), null);
  assert.deepEqual(rangoObjetivo(71, null), { min: 71, max: 71 });
  assert.deepEqual(rangoObjetivo(null, 80), { min: 80, max: 80 });
  assert.deepEqual(rangoObjetivo(72, 70), { min: 70, max: 72 });
});

test('faltaParaElRango: bajar, subir o ya está', () => {
  assert.equal(faltaParaElRango(76.3, RANGO), 4.3);
  assert.equal(faltaParaElRango(65, RANGO), -5);
  assert.equal(faltaParaElRango(71, RANGO), 0);
});

test('pesoEsperado: baja al ritmo y se detiene en el objetivo', () => {
  assert.equal(pesoEsperado('2027-01-04', INICIO, 0.5, RANGO), 80);
  assert.equal(pesoEsperado('2027-01-18', INICIO, 0.5, RANGO), 79); // 2 semanas
  assert.equal(pesoEsperado('2028-01-04', INICIO, 0.5, RANGO), 72); // ya llegó: queda en el borde
  assert.equal(pesoEsperado('2027-01-01', INICIO, 0.5, RANGO), null); // antes de empezar
  assert.equal(pesoEsperado('2027-01-18', INICIO, null, RANGO), null);
  assert.equal(pesoEsperado('2027-01-18', INICIO, 0.5, null), null);
});

test('pesoEsperado: también para subir, y quieto si arranca en el rango', () => {
  const flaco = { fecha: '2027-01-04', kg: 60 };
  assert.equal(pesoEsperado('2027-01-18', flaco, 0.25, { min: 65, max: 65 }), 60.5);
  assert.equal(pesoEsperado('2028-01-04', flaco, 0.25, { min: 65, max: 65 }), 65);
  assert.equal(pesoEsperado('2027-06-01', { fecha: '2027-01-04', kg: 71 }, 0.5, RANGO), 71);
});

test('fechaDeLlegada y lineaEsperada: el quiebre cae adentro del año', () => {
  // 8 kg a 0,5 por semana: 16 semanas → 112 días después del 04/01/2027.
  assert.equal(fechaDeLlegada(INICIO, 0.5, RANGO), '2027-04-26');
  assert.equal(fechaDeLlegada({ fecha: '2027-01-04', kg: 71 }, 0.5, RANGO), null);
  assert.deepEqual(lineaEsperada('2027-01-01', '2027-12-31', INICIO, 0.5, RANGO), [
    { fecha: '2027-01-04', kg: 80 },
    { fecha: '2027-04-26', kg: 72 },
    { fecha: '2027-12-31', kg: 72 },
  ]);
  // Un mes sin quiebre: dos puntos (4 semanas y 55 días después del 04/01).
  assert.deepEqual(lineaEsperada('2027-02-01', '2027-02-28', INICIO, 0.5, RANGO), [
    { fecha: '2027-02-01', kg: 78 },
    { fecha: '2027-02-28', kg: 76.07 },
  ]);
  assert.deepEqual(lineaEsperada('2026-12-01', '2026-12-31', INICIO, 0.5, RANGO), []); // antes de empezar
  assert.deepEqual(lineaEsperada('2027-02-01', '2027-02-28', INICIO, null, RANGO), []);
});

test('resumenDePeso: último, cambio, esperado y diferencia', () => {
  const lista = [peso('2027-01-04', 80), peso('2027-01-11', 79.8), peso('2027-01-18', 79.1), peso('2027-01-25', 78.9)];
  const objetivo = { desde: 70, hasta: 72, ritmo: 0.5 };
  const semana = resumenDePeso(lista, '2027-01-18', '2027-01-24', objetivo);
  assert.deepEqual(semana.ultimo, { fecha: '2027-01-18', kg: 79.1 });
  assert.equal(semana.cambio, -0.7); // contra el 11/01
  assert.equal(semana.esperado, 79);
  assert.equal(semana.diferencia, 0.1); // 0,1 kg arriba de lo esperado
  assert.equal(semana.falta, 7.1);
  assert.equal(semana.puntos.length, 1);

  const enero = resumenDePeso(lista, '2027-01-01', '2027-01-31', objetivo);
  assert.equal(enero.cambio, -1.1); // del primero del mes al último (no hay antes)
  assert.equal(enero.puntos.length, 4);

  // Una semana sin pesar: el último es el de antes y no hay cambio.
  const sinPesar = resumenDePeso(lista, '2027-02-01', '2027-02-07', objetivo);
  assert.deepEqual(sinPesar.ultimo, { fecha: '2027-01-25', kg: 78.9 });
  assert.equal(sinPesar.cambio, null);

  // Sin objetivo: nada de esperado ni de rango.
  const libre = resumenDePeso(lista, '2027-01-18', '2027-01-24', { desde: null, hasta: null, ritmo: null });
  assert.equal(libre.esperado, null);
  assert.equal(libre.falta, null);
  assert.deepEqual(libre.linea, []);

  assert.equal(resumenDePeso([], '2027-01-01', '2027-01-31', objetivo).ultimo, null);
});

test('validarPeso: rango, decimales, fecha y uno por día', () => {
  const lista = [peso('2027-01-04', 80)];
  assert.deepEqual(validarPeso({ fecha: '2027-01-05', datos: { kg: 79.85 } }, '2027-01-05', lista), []);
  assert.equal(validarPeso({ fecha: '2027-01-05', datos: { kg: null } }, '2027-01-05', lista)[0].campo, 'kg');
  assert.equal(validarPeso({ fecha: '2027-01-05', datos: { kg: 15 } }, '2027-01-05', lista)[0].campo, 'kg');
  assert.equal(validarPeso({ fecha: '2027-01-05', datos: { kg: 79.123 } }, '2027-01-05', lista)[0].campo, 'kg');
  assert.equal(validarPeso({ fecha: '2027-01-06', datos: { kg: 79 } }, '2027-01-05', lista)[0].campo, 'fecha');
  const repetido = validarPeso({ fecha: '2027-01-04', datos: { kg: 79 } }, '2027-01-05', lista);
  assert.equal(repetido[0].mensaje, 'Ese día ya tiene un peso anotado: editalo desde Registros.');
  // Al editar ese mismo registro, no cuenta como repetido.
  assert.deepEqual(validarPeso({ fecha: '2027-01-04', datos: { kg: 79 } }, '2027-01-05', lista, lista[0].id), []);
});