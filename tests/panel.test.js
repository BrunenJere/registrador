import { test } from 'node:test';
import assert from 'node:assert/strict';
import { diasEntre, repartoDeMacros, resumenDelPeriodo } from '../js/panel.js';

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
  assert.deepEqual(r.deporte, { corridas: 1, fuerza: 1, km: 3.2, minutos: 102, sesiones: 3 });
  assert.equal(r.tiempo.minutos, 120);
  assert.deepEqual(r.tiempo.porTema, [{ que: 'GCI', minutos: 120 }]);
});
