import { test } from 'node:test';
import assert from 'node:assert/strict';
import { aFilaCSV, completarPreferencias, csvDePlata, lineaDeRegistro, nombreDelCSV, textoDeDetalle, textoDeResumen } from '../js/exportar.js';
import { resumenDelPeriodo } from '../js/panel.js';
import { resumenDePeso } from '../js/peso.js';
import { resumenDeTareas } from '../js/tareas.js';

const MOMENTO = '2026-11-15T21:30:00-03:00';

/** Un registro de plata; cada prueba cambia lo que necesita. */
function registro({ datos = {}, ...resto } = {}) {
  return {
    id: 'a',
    version: 1,
    clase: 'finanza',
    fecha: '2026-11-01',
    creado: '2026-11-01T10:00:00-03:00',
    actualizado: '2026-11-01T10:00:00-03:00',
    texto: '',
    exportado: null,
    exportado_como: null,
    anulado: false,
    ...resto,
    datos: {
      tipo: 'egreso',
      categoria: 'comida',
      detalle: 'súper',
      monto: 3500,
      moneda: 'ARS',
      medio: 'débito',
      proyecto: '',
      ...datos,
    },
  };
}

/** Una sesión de deporte; cada prueba cambia lo que necesita. */
function sesion({ datos = {}, ...resto } = {}) {
  return {
    id: 's',
    version: 1,
    clase: 'ejercicio',
    fecha: '2026-11-09',
    creado: '2026-11-09T08:00:00-03:00',
    actualizado: '2026-11-09T08:00:00-03:00',
    texto: '',
    exportado: null,
    exportado_como: null,
    anulado: false,
    ...resto,
    datos: { actividad: 'correr', minutos: 32, km: 3.2, detalle: '', ejercicios: [], nota: '', ...datos },
  };
}

test('aFilaCSV arma la fila en el orden del historial', () => {
  assert.equal(aFilaCSV(registro()), '2026-11-01,egreso,comida,súper,3500,ARS,débito,');
  assert.equal(
    aFilaCSV(registro({ datos: { monto: 3500.5, proyecto: 'P05' } })),
    '2026-11-01,egreso,comida,súper,3500.5,ARS,débito,P05',
  );
  assert.equal(aFilaCSV(registro({ datos: { detalle: '' } })), '2026-11-01,egreso,comida,,3500,ARS,débito,'); // detalle opcional
});

test('aFilaCSV pone entre comillas el detalle con coma o comillas', () => {
  assert.equal(
    aFilaCSV(registro({ datos: { detalle: 'pan, leche' } })),
    '2026-11-01,egreso,comida,"pan, leche",3500,ARS,débito,',
  );
  assert.equal(
    aFilaCSV(registro({ datos: { detalle: 'el "chino"' } })),
    '2026-11-01,egreso,comida,"el ""chino""",3500,ARS,débito,',
  );
});

test('lineaDeRegistro: CSV para la plata y una línea para el deporte', () => {
  assert.equal(lineaDeRegistro(registro()), aFilaCSV(registro()));
  assert.equal(lineaDeRegistro(sesion()), '2026-11-09 · correr · 3,2 km · 32 min · 10:00 min/km');
});

// Una semana de ejemplo: del lunes 09/11 al domingo 15/11/2026.
const SEMANA = [
  registro({ id: 'g1', fecha: '2026-11-09', creado: '2026-11-09T12:00:00-03:00', datos: { detalle: 'Compras', monto: 28000 } }),
  registro({ id: 'g2', fecha: '2026-11-09', creado: '2026-11-09T20:00:00-03:00', datos: { categoria: 'otros', detalle: 'Entrada pool party', monto: 10000 } }),
  sesion({ id: 'c1' }),
  sesion({
    id: 'f1',
    fecha: '2026-11-10',
    creado: '2026-11-10T08:00:00-03:00',
    datos: { actividad: 'fuerza', km: null, minutos: 40, ejercicios: [{ nombre: 'sentadilla', series: 3, repeticiones: 12, kg: 12.5 }] },
  }),
  registro({ id: 'fuera', fecha: '2026-11-16', datos: { detalle: 'de la semana siguiente' } }),
  registro({ id: 'borrado', fecha: '2026-11-11', anulado: true, datos: { detalle: 'anulado de antes' } }),
];

test('textoDeDetalle: una semana entera, con plata, deporte y la fila de S03', () => {
  assert.equal(
    textoDeDetalle(SEMANA, '2026-11-09', '2026-11-15', MOMENTO),
    [
      'HAVEIT · semana del 09/11/2026 al 15/11/2026 · copiado el 15/11/2026 21:30',
      '',
      '## Plata (filas para el historial)',
      'fecha,tipo,categoria,detalle,monto,moneda,medio,proyecto',
      '2026-11-09,egreso,comida,Compras,28000,ARS,débito,',
      '2026-11-09,egreso,otros,Entrada pool party,10000,ARS,débito,',
      '',
      '## Deporte',
      '2026-11-09 · correr · 3,2 km · 32 min · 10:00 min/km',
      '2026-11-10 · fuerza · 40 min · sentadilla 3x12 12,5 kg · 450 kg movidos',
      '',
      '## Deporte de la semana',
      '| 09/11/2026 | 1 | 1 | 3,2 | | 1,2 h de entrenamiento |',
    ].join('\n'),
  );
});

test('textoDeDetalle: un día, sin la fila de S03', () => {
  assert.equal(
    textoDeDetalle(SEMANA, '2026-11-10', '2026-11-10', MOMENTO),
    [
      'HAVEIT · día 10/11/2026 · copiado el 15/11/2026 21:30',
      '',
      '## Deporte',
      '2026-11-10 · fuerza · 40 min · sentadilla 3x12 12,5 kg · 450 kg movidos',
    ].join('\n'),
  );
});

test('textoDeDetalle: sólo plata no lleva sección de deporte ni fila de S03', () => {
  const texto = textoDeDetalle(SEMANA.filter((r) => r.clase === 'finanza'), '2026-11-09', '2026-11-15', MOMENTO);
  assert.ok(texto.includes('## Plata'));
  assert.ok(!texto.includes('## Deporte'));
  assert.ok(!texto.includes('## Deporte de la semana'));
});

test('textoDeDetalle: deja afuera los anulados y lo que está fuera del período', () => {
  const texto = textoDeDetalle(SEMANA, '2026-11-09', '2026-11-15', MOMENTO);
  assert.ok(!texto.includes('anulado de antes'));
  assert.ok(!texto.includes('semana siguiente'));
});

test('textoDeDetalle: sin registros lo dice', () => {
  assert.equal(
    textoDeDetalle(SEMANA, '2026-11-12', '2026-11-12', MOMENTO),
    'HAVEIT · día 12/11/2026 · copiado el 15/11/2026 21:30\n\nNo hay registros en este período.',
  );
});

test('textoDeDetalle: el tiempo, con las horas por tema si es una semana entera', () => {
  const tiempo = (id, fecha, minutos, que) => ({ id, clase: 'tiempo', fecha, creado: `${fecha}T10:00:00-03:00`, anulado: false, datos: { minutos, que } });
  const lista = [tiempo('t1', '2026-11-09', 90, 'GCI'), tiempo('t2', '2026-11-10', 240, 'pañalera'), tiempo('t3', '2026-11-10', 30, 'gci')];
  assert.equal(
    textoDeDetalle(lista, '2026-11-09', '2026-11-15', MOMENTO),
    [
      'HAVEIT · semana del 09/11/2026 al 15/11/2026 · copiado el 15/11/2026 21:30',
      '',
      '## Tiempo',
      '2026-11-09 · 90 min · GCI',
      '2026-11-10 · 240 min · pañalera',
      '2026-11-10 · 30 min · gci',
      '',
      '## Horas por tema en la semana',
      '- pañalera: 4 h',
      '- GCI: 2 h',
    ].join('\n'),
  );
  assert.ok(!textoDeDetalle(lista, '2026-11-10', '2026-11-10', MOMENTO).includes('Horas por tema')); // un día: sin el total por tema
});

test('textoDeDetalle de un mes (desde §19 se copia lo que se mira en Registros)', () => {
  const texto = textoDeDetalle(SEMANA, '2026-11-01', '2026-11-30', MOMENTO);
  assert.equal(texto.split('\n')[0], 'HAVEIT · del 01/11/2026 al 30/11/2026 · copiado el 15/11/2026 21:30');
  assert.ok(!texto.includes('## Deporte de la semana')); // la fila semanal sólo sale con una semana justa
});

test('textoDeDetalle: las tareas del período, como casillas de la bóveda (§19)', () => {
  const tareas = [
    { id: 'a', texto: 'Llamar al contador', cuando: 'dia', fecha: '2026-11-10', hecha: '2026-11-10', creada: MOMENTO },
    { id: 'b', texto: 'Ordenar el placard', cuando: 'semana', fecha: '2026-11-09', hecha: null, creada: MOMENTO },
    { id: 'c', texto: 'Fuera de la semana', cuando: 'dia', fecha: '2026-11-20', hecha: null, creada: MOMENTO },
    { id: 'd', texto: 'Bandeja', cuando: 'sin fecha', fecha: null, hecha: null, creada: MOMENTO },
  ];
  const texto = textoDeDetalle([], '2026-11-09', '2026-11-15', MOMENTO, tareas);
  assert.ok(texto.endsWith(['## Tareas (1 de 2 hechas)', '- [x] Llamar al contador · 10/11/2026', '- [ ] Ordenar el placard · semana del 09/11/2026'].join('\n')));
  assert.ok(!texto.includes('No hay registros'));
});

// ---------- Resumen (§21) ----------

const TODOS = { plata: true, deporte: true, comidas: true, peso: true, tiempo: true, habitos: true, tareas: true };
const SIN_METAS = { topeEgresos: null, diasEntrenados: null, corridas: null, fuerza: null, km: null, horasDeporte: null, kcal: null, horasTiempo: null, kmAnio: null };

/** Lo que arma app.js para Registros, con lo justo para cada prueba. */
function datosDelResumen(registros, desde, hasta, vista, { metas = {}, habitos = [], tareas = [], modulos = TODOS, peso = { desde: null, hasta: null, ritmo: null } } = {}) {
  const r = resumenDelPeriodo(registros, desde, hasta);
  return {
    vista,
    desde,
    hasta,
    modulos,
    plata: r.plata,
    mes: { egresos: r.plata.egresos, desde },
    deporte: r.deporte,
    tiempo: r.tiempo,
    periodoDeporte: vista === 'semana' ? `semana del ${desde.slice(8, 10)}/${desde.slice(5, 7)}` : 'en el mes',
    comidas: r.comidas,
    metas: { ...SIN_METAS, ...metas },
    habitos: { lista: habitos, periodo: 'semana del 09/11' },
    anio: null,
    peso: resumenDePeso(registros, desde, hasta, peso),
    tareas: resumenDeTareas(tareas, desde, hasta),
    registros: r.registros,
  };
}

test('textoDeResumen: una semana, con plata contra el tope, deporte, hábitos y tareas', () => {
  const tareas = [
    { id: 't1', texto: 'Llamar al contador', cuando: 'dia', fecha: '2026-11-10', hecha: true, creada: MOMENTO },
    { id: 't2', texto: 'Ordenar el placard', cuando: 'semana', fecha: '2026-11-09', hecha: false, creada: MOMENTO },
  ];
  const habitos = [{ nombre: 'Lectura', meta: 5, hechos: 3, dias: [], metaPeriodo: 5, promedioPorSemana: 3 }];
  const texto = textoDeResumen(datosDelResumen(SEMANA, '2026-11-09', '2026-11-15', 'semana', { metas: { topeEgresos: 120000, diasEntrenados: 5 }, habitos, tareas }));
  assert.equal(
    texto.replaceAll('\u00a0', ' '),
    [
      'HaveIt · semana del 09/11/2026 al 15/11/2026',
      '',
      'Tareas',
      '1 de 2 hechas. Pendientes: Ordenar el placard',
      '',
      'Plata',
      'Ingresos: $ 0 · Egresos: $ 38.000 · Saldo: -$ 38.000',
      'Egresos por categoría: comida $ 28.000 · otros $ 10.000',
      'Tope de noviembre de 2026: $ 38.000 de $ 120.000',
      '',
      'Deporte · semana del 09/11',
      '2 de 5 días entrenados · 1 corrida · 1 de fuerza · 3,2 km corriendo · 1,2 h de entrenamiento',
      '',
      'Hábitos · semana del 09/11',
      'Lectura: 3 de 5',
    ].join('\n'),
  );
});

test('textoDeResumen: sólo los módulos prendidos y con datos', () => {
  const soloPlata = { ...TODOS, deporte: false, habitos: false, tareas: false };
  const texto = textoDeResumen(datosDelResumen(SEMANA, '2026-11-09', '2026-11-15', 'semana', { modulos: soloPlata }));
  assert.ok(texto.includes('Plata'));
  assert.ok(!texto.includes('Deporte'));
  // Sin nada en el período, lo dice.
  assert.equal(textoDeResumen(datosDelResumen(SEMANA, '2026-11-23', '2026-11-29', 'semana')), 'HaveIt · semana del 23/11/2026 al 29/11/2026\n\nNo hay nada anotado en este período.');
});

test('textoDeResumen: en el día, además, lo anotado uno por uno', () => {
  const texto = textoDeResumen(datosDelResumen(SEMANA, '2026-11-09', '2026-11-09', 'día')).replaceAll('\u00a0', ' ');
  assert.ok(texto.startsWith('HaveIt · día 09/11/2026'));
  assert.ok(texto.includes('1 día entrenado · 1 corrida · 0 de fuerza'));
  assert.ok(texto.endsWith(['Lo anotado', '- correr · 3,2 km · 32 min · 10:00 min/km', '- egreso · $ 28.000 · comida · Compras · débito', '- egreso · $ 10.000 · otros · Entrada pool party · débito'].join('\n')));
});

test('textoDeResumen: el peso contra el objetivo', () => {
  const peso = (id, fecha, kg) => ({ ...registro({ id, fecha }), clase: 'peso', datos: { kg } });
  const lista = [peso('p1', '2026-11-02', 80), peso('p2', '2026-11-10', 79.3)];
  const texto = textoDeResumen(datosDelResumen(lista, '2026-11-09', '2026-11-15', 'semana', { peso: { desde: 70, hasta: 72, ritmo: null } }));
  assert.equal(texto, ['HaveIt · semana del 09/11/2026 al 15/11/2026', '', 'Peso', 'Último: 79,3 kg (10/11) · cambio en la semana: −0,7 kg', 'Objetivo: 70 – 72 kg · faltan 7,3 kg'].join('\n'));
});

test('csvDePlata: toda la plata, por fecha, sin lo borrado ni la columna proyecto', () => {
  const lista = [registro({ id: 'b', fecha: '2026-11-03', datos: { detalle: 'pan, leche', proyecto: 'P05' } }), registro({ id: 'a' }), registro({ id: 'x', anulado: true }), sesion()];
  assert.equal(csvDePlata(lista), 'fecha,tipo,categoria,detalle,monto,moneda,medio\n2026-11-01,egreso,comida,súper,3500,ARS,débito\n2026-11-03,egreso,comida,"pan, leche",3500,ARS,débito\n');
  assert.equal(nombreDelCSV(MOMENTO), 'haveit-plata-2026-11-15.csv');
});

test('completarPreferencias: resumen por defecto', () => {
  assert.deepEqual(completarPreferencias(null), { formatoCopia: 'resumen' });
  assert.deepEqual(completarPreferencias({ formatoCopia: 'detallado' }), { formatoCopia: 'detallado' });
  assert.deepEqual(completarPreferencias({ formatoCopia: 'otro' }), { formatoCopia: 'resumen' });
});