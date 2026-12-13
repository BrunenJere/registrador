import { test } from 'node:test';
import assert from 'node:assert/strict';
import { diasEntre, repartoDeMacros, resumenDelAnio, resumenDelPeriodo } from '../js/panel.js';

let n = 0;
function registro(clase, fecha, datos, extra = {}) {
  n++;
  return { id: `r${n}`, version: 1, clase, fecha, creado: `${fecha}T10:00:0${n % 10}-03:00`, actualizado: `${fecha}T10:00:00-03:00`, texto: '', datos, exportado: null, exportado_como: null, anulado: false, ...extra };
}
const plata = (fecha, tipo, categoria, monto, moneda = 'ARS') => registro('finanza', fecha, { tipo, categoria, detalle: '', monto, moneda, medio: 'débito', proyecto: '' });
const comida = (fecha, kcal, p, c, g) => registro('comida', fecha, { momento: 'almuerzo', items: [{ alimento: 'x', porciones: 1, kcal, proteinas: p, carbohidratos: c, grasas: g }], detalle: '' });

test('diasEntre da los días del período, cruzando el mes', () => {
  assert.deepEqual(diasEntre('2026-11-29', '2026-12-02'), ['2026-11-29', '2026-11-30', '2026-12-01', '2026-12-02']);
});

test('repartoDeMacros: kcal de cada macro (4, 4 y 9) y su parte', () => {
  const r = repartoDeMacros({ proteinas: 100, carbohidratos: 100, grasas: 400 / 9 });
  assert.deepEqual(r.map((m) => m.kcal), [400, 400, 400]);
  assert.ok(Math.abs(r[0].parte - 1 / 3) < 1e-9);
  assert.deepEqual(repartoDeMacros({ proteinas: 0, carbohidratos: 0, grasas: 0 }).map((m) => m.parte), [0, 0, 0]);
});

test('resumenDelPeriodo: comidas con promedio sólo de los días anotados', () => {
  const lista = [comida('2026-12-07', 2000, 100, 200, 60), comida('2026-12-07', 500, 20, 50, 10), comida('2026-12-09', 1500, 80, 150, 40), comida('2026-12-20', 999, 1, 1, 1)];
  const r = resumenDelPeriodo(lista, '2026-12-07', '2026-12-13');
  assert.equal(r.comidas.total.kcal, 4000);
  assert.equal(r.comidas.diasConComidas, 2);
  assert.equal(r.comidas.promedio.kcal, 2000);
  assert.equal(r.comidas.promedio.proteinas, 100);
  assert.equal(r.comidas.porDia.length, 7);
  assert.deepEqual(r.comidas.porDia.slice(0, 3).map((d) => d.valor), [2500, 0, 1500]);
});

test('resumenDelPeriodo: plata en pesos, egresos por categoría y por día, sin anulados', () => {
  const lista = [
    plata('2026-12-07', 'egreso', 'comida', 3500),
    plata('2026-12-07', 'egreso', 'casa', 50000),
    plata('2026-12-08', 'egreso', 'comida', 1500),
    plata('2026-12-08', 'ingreso', 'sueldo', 200000),
    plata('2026-12-08', 'egreso', 'otros', 20, 'USD'),
    { ...plata('2026-12-08', 'egreso', 'personal', 9999), anulado: true },
  ];
  const r = resumenDelPeriodo(lista, '2026-12-07', '2026-12-13');
  assert.equal(r.plata.ingresos, 200000);
  assert.equal(r.plata.egresos, 55000);
  assert.deepEqual(r.plata.porCategoria, [{ categoria: 'casa', monto: 50000 }, { categoria: 'comida', monto: 5000 }]);
  assert.deepEqual(r.plata.porDia.slice(0, 2).map((d) => d.valor), [53500, 1500]);
});

test('resumenDelPeriodo: deporte y tiempo', () => {
  const lista = [
    registro('ejercicio', '2026-12-07', { actividad: 'correr', km: 3.2, minutos: 32, detalle: '', ejercicios: [], nota: '' }),
    registro('ejercicio', '2026-12-08', { actividad: 'fuerza', km: null, minutos: 40, detalle: '', ejercicios: [], nota: '' }),
    registro('ejercicio', '2026-12-09', { actividad: 'otro', km: 2, minutos: 30, detalle: 'caminar', ejercicios: [], nota: '' }),
    registro('tiempo', '2026-12-09', { minutos: 90, que: 'GCI' }),
    registro('tiempo', '2026-12-10', { minutos: 30, que: 'gci' }),
  ];
  const r = resumenDelPeriodo(lista, '2026-12-07', '2026-12-13');
  assert.deepEqual(r.deporte, { corridas: 1, fuerza: 1, km: 3.2, minutos: 102, sesiones: 3, dias: 3 });
  assert.equal(r.tiempo.minutos, 120);
  assert.deepEqual(r.tiempo.porTema, [{ que: 'GCI', minutos: 120 }]);
});

const correr = (fecha, km, extra = {}) => registro('ejercicio', fecha, { actividad: 'correr', km, minutos: 30, detalle: '', ejercicios: [], nota: '' }, extra);
const fuerza = (fecha) => registro('ejercicio', fecha, { actividad: 'fuerza', km: null, minutos: 40, detalle: '', ejercicios: [], nota: '' });
const caminar = (fecha, km) => registro('ejercicio', fecha, { actividad: 'otro', km, minutos: 50, detalle: 'caminar', ejercicios: [], nota: '' });

test('resumenDelAnio: km sólo de las corridas, días entrenados y promedio por semana', () => {
  const lista = [
    correr('2026-12-31', 9), // año anterior
    correr('2027-01-01', 5),
    fuerza('2027-01-01'), // mismo día: un día entrenado
    caminar('2027-01-02', 3), // cuenta como día, no como km corridos
    correr('2027-01-10', 4, { anulado: true }),
    correr('2027-01-12', 6.5),
  ];
  const r = resumenDelAnio(lista, '2027-01-12', '2027-01-14');
  assert.equal(r.desde, '2027-01-01');
  assert.equal(r.dias, 365);
  assert.equal(r.transcurridos, 14);
  assert.equal(r.deporte.km, 11.5);
  assert.equal(r.deporte.dias, 3);
  assert.equal(r.promedioDiasPorSemana, 1.5); // 3 × 7 ÷ 14
  assert.equal(r.porSemana.length, 53);
  // La semana del 28/12/2026 cuenta sólo del 01/01 al 03/01: no suma la corrida del 31/12.
  assert.deepEqual(r.porSemana.slice(0, 3), [
    { fecha: '2026-12-28', valor: 2 },
    { fecha: '2027-01-04', valor: 0 },
    { fecha: '2027-01-11', valor: 1 },
  ]);
});

test('resumenDelAnio: un año que todavía no empezó y uno que ya terminó', () => {
  const lista = [correr('2027-03-01', 5)];
  const antes = resumenDelAnio(lista, '2027-01-01', '2026-12-13');
  assert.equal(antes.transcurridos, 0);
  assert.equal(antes.promedioDiasPorSemana, 0);
  const despues = resumenDelAnio(lista, '2027-01-01', '2028-02-01');
  assert.equal(despues.transcurridos, 365);
  assert.equal(despues.promedioDiasPorSemana, 0); // 1 × 7 ÷ 365 = 0,019 → 0
  assert.equal(resumenDelAnio(lista, '2028-05-05', '2028-12-31').transcurridos, 366); // bisiesto
});
