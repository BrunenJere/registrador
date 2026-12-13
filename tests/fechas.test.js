import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hoyLocal, momentoLocal, esFechaValida, mesDe, sumarDias, lunesDe, periodoDe, semanasEntre } from '../js/fechas.js';

// Las pruebas corren con la zona horaria de Argentina, sea cual sea la de la computadora.
process.env.TZ = 'America/Argentina/Buenos_Aires';

test('hoyLocal da el día local, aunque en UTC ya sea mañana', () => {
  const ahora = new Date(2026, 10, 1, 23, 30); // 01/11/2026 23:30 en Argentina (el mes cuenta desde 0)
  assert.equal(hoyLocal(ahora), '2026-11-01');
  // El error que se evita: en UTC ya son las 02:30 del 02/11.
  assert.equal(ahora.toISOString().slice(0, 10), '2026-11-02');
});

test('hoyLocal completa mes y día con dos dígitos', () => {
  assert.equal(hoyLocal(new Date(2026, 0, 5, 10, 0)), '2026-01-05');
});

test('momentoLocal da la hora local con la zona de Argentina', () => {
  const ahora = new Date(2026, 10, 1, 21, 40, 5);
  assert.equal(momentoLocal(ahora), '2026-11-01T21:40:05-03:00');
});

test('esFechaValida acepta días que existen', () => {
  assert.equal(esFechaValida('2026-11-01'), true);
  assert.equal(esFechaValida('2026-02-28'), true);
  assert.equal(esFechaValida('2028-02-29'), true); // 2028 es bisiesto
});

test('esFechaValida rechaza días que no existen', () => {
  assert.equal(esFechaValida('2026-02-30'), false);
  assert.equal(esFechaValida('2026-02-29'), false); // 2026 no es bisiesto
  assert.equal(esFechaValida('2026-04-31'), false);
  assert.equal(esFechaValida('2026-13-01'), false);
  assert.equal(esFechaValida('2026-00-10'), false);
});

test('esFechaValida rechaza otros formatos', () => {
  assert.equal(esFechaValida('01/11/2026'), false);
  assert.equal(esFechaValida('2026-1-5'), false);
  assert.equal(esFechaValida(''), false);
});

test('mesDe da el año y el mes', () => {
  assert.equal(mesDe('2026-11-01'), '2026-11');
});

test('sumarDias suma y resta, cruzando el mes y el año', () => {
  assert.equal(sumarDias('2026-11-14', 1), '2026-11-15');
  assert.equal(sumarDias('2026-11-30', 1), '2026-12-01'); // cruza el mes
  assert.equal(sumarDias('2026-12-28', 6), '2027-01-03'); // cruza el año
  assert.equal(sumarDias('2026-11-02', -7), '2026-10-26'); // para atrás
  assert.equal(sumarDias('2028-02-28', 1), '2028-02-29'); // bisiesto
});

test('lunesDe: el lunes de la semana, de lunes a domingo', () => {
  assert.equal(lunesDe('2026-11-02'), '2026-11-02'); // lunes
  assert.equal(lunesDe('2026-11-05'), '2026-11-02'); // jueves
  assert.equal(lunesDe('2026-11-08'), '2026-11-02'); // domingo: todavía es la misma semana
  assert.equal(lunesDe('2026-11-01'), '2026-10-26'); // domingo 01/11: semana anterior
  assert.equal(lunesDe('2027-01-01'), '2026-12-28'); // cruza el año
});


test('periodoDe: día, semana de lunes a domingo y mes entero', () => {
  assert.deepEqual(periodoDe('día', '2026-12-07'), { desde: '2026-12-07', hasta: '2026-12-07', dias: 1 });
  assert.deepEqual(periodoDe('semana', '2026-12-10'), { desde: '2026-12-07', hasta: '2026-12-13', dias: 7 });
  assert.deepEqual(periodoDe('mes', '2026-12-10'), { desde: '2026-12-01', hasta: '2026-12-31', dias: 31 });
  assert.deepEqual(periodoDe('mes', '2028-02-15'), { desde: '2028-02-01', hasta: '2028-02-29', dias: 29 }); // bisiesto
});

test('periodoDe: el año, con los bisiestos', () => {
  assert.deepEqual(periodoDe('año', '2027-06-15'), { desde: '2027-01-01', hasta: '2027-12-31', dias: 365 });
  assert.deepEqual(periodoDe('año', '2028-03-01'), { desde: '2028-01-01', hasta: '2028-12-31', dias: 366 });
  assert.equal(periodoDe('año', '2100-01-01').dias, 365); // centenario no divisible por 400
  assert.equal(periodoDe('año', '2000-01-01').dias, 366);
});

test('semanasEntre: los lunes de las semanas que tocan el período', () => {
  const semanas = semanasEntre('2027-01-01', '2027-12-31');
  assert.equal(semanas[0], '2026-12-28'); // 2027 arranca un viernes
  assert.equal(semanas.at(-1), '2027-12-27'); // la del viernes 31/12
  assert.equal(semanas.length, 53);
  assert.deepEqual(semanasEntre('2026-12-07', '2026-12-13'), ['2026-12-07']);
});
