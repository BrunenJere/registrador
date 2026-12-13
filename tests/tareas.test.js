import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  agregarTarea,
  atrasadas,
  borrarTarea,
  cambiarTarea,
  completarTareas,
  pasarAHoy,
  resumenDeTareas,
  tareasDeLaSemana,
  tareasDelDia,
  tareasSinFecha,
  tildarTarea,
  ubicar,
} from '../js/tareas.js';

const MOMENTO = '2026-12-13T21:10:00-03:00';
const HOY = '2026-12-13'; // domingo: la semana va del lunes 07 al domingo 13

/** Arma una lista agregando de a una, con ids fijos. */
function lista(...nuevas) {
  let tareas = [];
  nuevas.forEach((n, i) => {
    const r = agregarTarea(tareas, n, MOMENTO, `t${i + 1}`);
    assert.equal(r.error, '');
    tareas = r.tareas;
  });
  return tareas;
}

test('agregarTarea: texto limpio, y la semana va al lunes', () => {
  const tareas = lista({ texto: '  Llamar   al contador ', cuando: 'dia', fecha: HOY }, { texto: 'Ordenar el placard', cuando: 'semana', fecha: '2026-12-10' });
  assert.deepEqual(tareas[0], { id: 't1', texto: 'Llamar al contador', cuando: 'dia', fecha: HOY, hecha: null, creada: MOMENTO });
  assert.equal(tareas[1].fecha, '2026-12-07');
  const sinFecha = agregarTarea([], { texto: 'Algún día', cuando: 'sin fecha', fecha: '2026-12-10' }, MOMENTO, 'x');
  assert.equal(sinFecha.tareas[0].fecha, null);
});

test('agregarTarea: errores, sin cambiar la lista', () => {
  const vacia = [];
  assert.equal(agregarTarea(vacia, { texto: '   ', cuando: 'dia', fecha: HOY }, MOMENTO, 'a').error, 'Escribí la tarea.');
  assert.equal(agregarTarea(vacia, { texto: 'x'.repeat(121), cuando: 'dia', fecha: HOY }, MOMENTO, 'a').error, 'La tarea puede tener 120 letras como mucho.');
  assert.equal(agregarTarea(vacia, { texto: 'Algo', cuando: 'dia', fecha: '2026-02-30' }, MOMENTO, 'a').error, 'La fecha no es válida.');
  assert.equal(agregarTarea(vacia, { texto: 'Algo', cuando: 'mes', fecha: HOY }, MOMENTO, 'a').error, 'Elegí cuándo: un día, una semana o sin fecha.');
  assert.equal(vacia.length, 0);
});

test('tildarTarea: tilda con la fecha de hoy y destilda', () => {
  const tareas = lista({ texto: 'Comprar regalo', cuando: 'dia', fecha: HOY });
  const tildada = tildarTarea(tareas, 't1', HOY);
  assert.equal(tildada[0].hecha, HOY);
  assert.equal(tareas[0].hecha, null); // no cambia la que recibe
  assert.equal(tildarTarea(tildada, 't1', HOY)[0].hecha, null);
});

test('cambiarTarea: mover entre día, semana y sin fecha, y cambiar el texto', () => {
  const tareas = lista({ texto: 'Pagar el monotributo', cuando: 'dia', fecha: HOY });
  const aSemana = cambiarTarea(tareas, 't1', { cuando: 'semana', fecha: '2026-12-16' });
  assert.deepEqual([aSemana.tareas[0].cuando, aSemana.tareas[0].fecha], ['semana', '2026-12-14']);
  const aBandeja = cambiarTarea(aSemana.tareas, 't1', { cuando: 'sin fecha', fecha: null });
  assert.deepEqual([aBandeja.tareas[0].cuando, aBandeja.tareas[0].fecha], ['sin fecha', null]);
  const aDia = cambiarTarea(aBandeja.tareas, 't1', { cuando: 'dia', fecha: '2026-12-15', texto: 'Pagar el monotributo de diciembre' });
  assert.equal(aDia.tareas[0].texto, 'Pagar el monotributo de diciembre');
  assert.equal(aDia.tareas[0].fecha, '2026-12-15');
  assert.equal(cambiarTarea(tareas, 't1', { texto: '' }).error, 'Escribí la tarea.');
  assert.equal(cambiarTarea(tareas, 'no', { texto: 'x' }).error, 'No se encontró esa tarea. Puede que ya se haya borrado.');
  assert.deepEqual(borrarTarea(tareas, 't1'), []);
});

test('atrasadas: no cuenta la de hoy ni la de esta semana', () => {
  const tareas = lista(
    { texto: 'Mandar el presupuesto', cuando: 'dia', fecha: '2026-12-12' },
    { texto: 'Pagar el monotributo', cuando: 'dia', fecha: '2026-12-11' },
    { texto: 'Hoy', cuando: 'dia', fecha: HOY },
    { texto: 'De esta semana', cuando: 'semana', fecha: '2026-12-09' },
    { texto: 'De la semana pasada', cuando: 'semana', fecha: '2026-12-02' },
    { texto: 'Sin fecha', cuando: 'sin fecha', fecha: null },
    { texto: 'Ya hecha', cuando: 'dia', fecha: '2026-12-10' },
  );
  const conUnaHecha = tildarTarea(tareas, 't7', '2026-12-10');
  assert.deepEqual(atrasadas(conUnaHecha, HOY).map((t) => t.texto), ['De la semana pasada', 'Pagar el monotributo', 'Mandar el presupuesto']);
});

test('una tarea de la semana que no se hizo pasa a atrasada el lunes siguiente', () => {
  const tareas = lista({ texto: 'Ordenar el placard', cuando: 'semana', fecha: '2026-12-09' });
  assert.equal(atrasadas(tareas, '2026-12-13').length, 0); // domingo: todavía es su semana
  assert.equal(atrasadas(tareas, '2026-12-14').length, 1); // lunes
});

test('pasarAHoy: las atrasadas van a hoy; las demás no se tocan', () => {
  const tareas = lista({ texto: 'Vieja', cuando: 'dia', fecha: '2026-12-11' }, { texto: 'Bandeja', cuando: 'sin fecha', fecha: null }, { texto: 'Semana pasada', cuando: 'semana', fecha: '2026-12-01' });
  const pasadas = pasarAHoy(tareas, HOY);
  assert.deepEqual(pasadas.map((t) => [t.cuando, t.fecha]), [['dia', HOY], ['sin fecha', null], ['dia', HOY]]);
  assert.equal(atrasadas(pasadas, HOY).length, 0);
});

test('tareasDelDia, tareasDeLaSemana y la bandeja', () => {
  let tareas = lista(
    { texto: 'A', cuando: 'dia', fecha: HOY },
    { texto: 'B', cuando: 'dia', fecha: '2026-12-12' },
    { texto: 'C', cuando: 'semana', fecha: '2026-12-08' },
    { texto: 'D', cuando: 'sin fecha', fecha: null },
    { texto: 'E', cuando: 'sin fecha', fecha: null },
  );
  assert.deepEqual(tareasDelDia(tareas, HOY).map((t) => t.texto), ['A']);
  assert.deepEqual(tareasDeLaSemana(tareas, HOY).map((t) => t.texto), ['C']);
  tareas = tildarTarea(tareas, 't4', '2026-12-12'); // hecha ayer: ya no se ve en la bandeja
  tareas = tildarTarea(tareas, 't5', HOY); // hecha hoy: se ve tachada
  assert.deepEqual(tareasSinFecha(tareas, HOY).map((t) => t.texto), ['E']);
});

test('resumenDeTareas: "4 de 6", con las semanas que entran enteras', () => {
  let tareas = lista(
    { texto: '1', cuando: 'dia', fecha: '2026-12-07' },
    { texto: '2', cuando: 'dia', fecha: '2026-12-08' },
    { texto: '3', cuando: 'dia', fecha: '2026-12-09' },
    { texto: '4', cuando: 'dia', fecha: '2026-12-13' },
    { texto: '5', cuando: 'semana', fecha: '2026-12-07' },
    { texto: '6', cuando: 'dia', fecha: '2026-12-10' },
    { texto: 'otra semana', cuando: 'dia', fecha: '2026-12-14' },
    { texto: 'bandeja', cuando: 'sin fecha', fecha: null },
  );
  for (const id of ['t1', 't2', 't4', 't5']) tareas = tildarTarea(tareas, id, HOY);
  const semana = resumenDeTareas(tareas, '2026-12-07', '2026-12-13');
  assert.deepEqual([semana.hechas, semana.total], [4, 6]);
  // Un día: la de la semana no cuenta (no es de ese día).
  const lunes = resumenDeTareas(tareas, '2026-12-07', '2026-12-07');
  assert.deepEqual([lunes.hechas, lunes.total], [1, 1]);
});

test('completarTareas: deja afuera lo que no sirve', () => {
  const tareas = completarTareas([
    { id: 'a', texto: 'Bien', cuando: 'dia', fecha: HOY, hecha: null, creada: MOMENTO },
    { id: 'a', texto: 'Repetida', cuando: 'dia', fecha: HOY, hecha: null, creada: MOMENTO },
    { id: 'b', texto: '', cuando: 'dia', fecha: HOY },
    { id: 'c', texto: 'Semana mal', cuando: 'semana', fecha: '2026-12-09' }, // no es lunes
    { id: 'd', texto: 'Bandeja', cuando: 'sin fecha', fecha: 'cualquier cosa', hecha: 'roto' },
    'no es una tarea',
  ]);
  assert.deepEqual(tareas.map((t) => t.id), ['a', 'd']);
  assert.equal(tareas[1].fecha, null);
  assert.equal(tareas[1].hecha, null);
  assert.deepEqual(completarTareas(null), []);
  assert.deepEqual(ubicar('semana', '2026-12-13'), { cuando: 'semana', fecha: '2026-12-07', error: '' });
});
