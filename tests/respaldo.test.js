import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  armarRespaldo,
  nombreDelRespaldo,
  leerRespaldo,
  unirRegistros,
  importarRespaldo,
} from '../js/respaldo.js';
import { crearAlmacen, CLAVE } from '../js/almacen.js';

const MOMENTO = '2026-11-01T22:10:05-03:00';

/** Un registro mínimo; cada prueba cambia lo que necesita. */
function registro(id, actualizado = '2026-11-01T10:00:00-03:00', monto = 3500) {
  return {
    id,
    version: 1,
    clase: 'finanza',
    fecha: '2026-11-01',
    creado: '2026-11-01T10:00:00-03:00',
    actualizado,
    texto: '',
    datos: { tipo: 'egreso', categoria: 'comida', detalle: 'súper', monto, moneda: 'ARS', medio: 'débito', proyecto: '' },
    exportado: null,
    exportado_como: null,
    anulado: false,
  };
}

/** Un almacenamiento falso, en memoria. */
function storageFalso() {
  const datos = new Map();
  return {
    getItem: (clave) => (datos.has(clave) ? datos.get(clave) : null),
    setItem: (clave, valor) => datos.set(clave, String(valor)),
  };
}

const GUARDADO = { id: 'g1', clase: 'ejercicio', nombre: 'Run easy', datos: { actividad: 'correr', km: 3, minutos: 30 } };
const ALIMENTO = { alimento: 'Banana', porcion: '1 unidad', kcal: 105, proteinas: 1.3, carbohidratos: 27, grasas: 0.4 };

test('armarRespaldo y leerRespaldo van y vuelven sin perder nada', () => {
  const registros = [registro('a'), registro('b')];
  const texto = armarRespaldo(registros, MOMENTO, { guardados: [GUARDADO], alimentos: [ALIMENTO] });
  const contenido = JSON.parse(texto);
  assert.equal(contenido.app, 'registrador');
  assert.equal(contenido.version, 2);
  assert.equal(contenido.fecha, MOMENTO);
  assert.deepEqual(leerRespaldo(texto), { registros, guardados: [GUARDADO], alimentos: [ALIMENTO], objetivos: null, listas: null, habitos: [], modulos: null, tareas: [], preferencias: null });
});

test('un respaldo de la versión 1 se sigue leyendo: sin guardados y sin tabla', () => {
  const texto = JSON.stringify({ app: 'registrador', version: 1, fecha: MOMENTO, registros: [registro('a')] });
  assert.deepEqual(leerRespaldo(texto), { registros: [registro('a')], guardados: [], alimentos: null, objetivos: null, listas: null, habitos: [], modulos: null, tareas: [], preferencias: null });
});

test('nombreDelRespaldo lleva la fecha', () => {
  assert.equal(nombreDelRespaldo(MOMENTO), 'haveit-respaldo-2026-11-01.json');
});

test('leerRespaldo rechaza lo que no es un respaldo del registrador', () => {
  assert.throws(() => leerRespaldo('esto no es JSON'), /no es un respaldo/);
  assert.throws(() => leerRespaldo('{"app":"otra","version":1,"registros":[]}'), /no es un respaldo/);
  assert.throws(() => leerRespaldo('{"app":"registrador","version":1}'), /no es un respaldo/);
});

test('leerRespaldo rechaza versiones más nuevas y registros incompletos', () => {
  assert.throws(() => leerRespaldo('{"app":"registrador","version":3,"registros":[]}'), /versión más nueva/);
  assert.throws(
    () => leerRespaldo('{"app":"registrador","version":1,"registros":[{"id":"a"}]}'),
    /incompletos/,
  );
  assert.throws(
    () => leerRespaldo('{"app":"registrador","version":2,"registros":[],"guardados":[{"id":"g"}]}'),
    /guardados o alimentos incompletos/,
  );
});

test('importar une los guardados por id y carga la tabla sólo si no hay una', async () => {
  const storage = storageFalso();
  const almacen = crearAlmacen(storage);
  const otroGuardado = { ...GUARDADO, id: 'g2', nombre: 'Fuerza A' };
  almacen.guardarGuardados([GUARDADO]);
  const archivo = new Blob([armarRespaldo([], MOMENTO, { guardados: [GUARDADO, otroGuardado], alimentos: [ALIMENTO] })]);

  const r = await importarRespaldo(archivo, almacen);
  assert.equal(r.guardados, 1); // g1 ya estaba
  assert.equal(r.tabla, true);
  assert.deepEqual(almacen.leerGuardados().map((g) => g.id), ['g1', 'g2']);
  assert.deepEqual(almacen.leerAlimentos(), [ALIMENTO]);

  // Con una tabla ya cargada, el respaldo no la pisa.
  almacen.guardarAlimentos([{ ...ALIMENTO, alimento: 'Manzana' }]);
  const otra = await importarRespaldo(archivo, almacen);
  assert.equal(otra.tabla, false);
  assert.equal(almacen.leerAlimentos()[0].alimento, 'Manzana');
});

test('unirRegistros agrega lo que falta y se queda con lo editado más recientemente', () => {
  const actuales = [
    registro('igual'),
    registro('viejo-aca', '2026-11-01T10:00:00-03:00', 1000),
    registro('nuevo-aca', '2026-11-01T20:00:00-03:00', 2000),
    registro('solo-aca'),
  ];
  const delRespaldo = [
    registro('igual'),
    registro('viejo-aca', '2026-11-01T15:00:00-03:00', 1500), // el respaldo es más nuevo
    registro('nuevo-aca', '2026-11-01T12:00:00-03:00', 9999), // el respaldo es más viejo
    registro('solo-en-respaldo'),
  ];

  const { registros, agregados, actualizados, sin_cambios } = unirRegistros(actuales, delRespaldo);
  const montos = Object.fromEntries(registros.map((r) => [r.id, r.datos.monto]));

  assert.deepEqual({ agregados, actualizados, sin_cambios }, { agregados: 1, actualizados: 1, sin_cambios: 2 });
  assert.deepEqual(montos, {
    igual: 3500,
    'viejo-aca': 1500,
    'nuevo-aca': 2000,
    'solo-aca': 3500,
    'solo-en-respaldo': 3500,
  });
});

test('unirRegistros no cambia las listas que recibe', () => {
  const actuales = [registro('a')];
  unirRegistros(actuales, [registro('b')]);
  assert.equal(actuales.length, 1);
});

test('importar el mismo respaldo dos veces no duplica nada', async () => {
  const storage = storageFalso();
  const almacen = crearAlmacen(storage);
  const archivo = new Blob([armarRespaldo([registro('a'), registro('b')], MOMENTO)]);

  assert.deepEqual(await importarRespaldo(archivo, almacen), { agregados: 2, actualizados: 0, sin_cambios: 0, guardados: 0, tabla: false, objetivos: false, listas: false, habitos: false, modulos: false, tareas: 0, preferencias: false });
  assert.deepEqual(await importarRespaldo(archivo, almacen), { agregados: 0, actualizados: 0, sin_cambios: 2, guardados: 0, tabla: false, objetivos: false, listas: false, habitos: false, modulos: false, tareas: 0, preferencias: false });
  assert.equal(almacen.leerTodos().length, 2);
});

test('si el archivo no sirve, no se cambia nada de lo guardado', async () => {
  const storage = storageFalso();
  const almacen = crearAlmacen(storage);
  almacen.guardarTodos([registro('a')]);
  const antes = storage.getItem(CLAVE);

  await assert.rejects(importarRespaldo(new Blob(['basura']), almacen), /no es un respaldo/);
  assert.equal(storage.getItem(CLAVE), antes);
});

test('el almacén recuerda cuándo fue el último respaldo', () => {
  const almacen = crearAlmacen(storageFalso());
  assert.equal(almacen.leerUltimoRespaldo(), null);
  almacen.guardarUltimoRespaldo(MOMENTO);
  assert.equal(almacen.leerUltimoRespaldo(), MOMENTO);
});

test('importarRespaldo trae los objetivos sólo si en el celular nunca se guardaron', async () => {
  const archivo = new Blob([armarRespaldo([], MOMENTO, { objetivos: { kcal: 2200, corridas: 3 } })]);
  const vacio = crearAlmacen(storageFalso());
  assert.equal((await importarRespaldo(archivo, vacio)).objetivos, true);
  assert.deepEqual(vacio.leerObjetivos(), { kcal: 2200, corridas: 3 });

  const conObjetivos = crearAlmacen(storageFalso());
  conObjetivos.guardarObjetivos({ kcal: 1800 });
  assert.equal((await importarRespaldo(archivo, conObjetivos)).objetivos, false);
  assert.deepEqual(conObjetivos.leerObjetivos(), { kcal: 1800 });
});

test('importarRespaldo lee un respaldo con acentos (UTF-8)', async () => {
  const r = { ...registro('a'), datos: { ...registro('a').datos, detalle: 'jamón y café' } };
  const almacen = crearAlmacen(storageFalso());
  await importarRespaldo(new Blob([armarRespaldo([r], MOMENTO)]), almacen);
  assert.equal(almacen.leerTodos()[0].datos.detalle, 'jamón y café');
});

test('importarRespaldo trae las categorías y los medios sólo si en el celular nunca se cambiaron', async () => {
  const archivo = new Blob([armarRespaldo([], MOMENTO, { listas: { egreso: ['casa', 'auto'], ingreso: ['sueldo'], medios: ['efectivo'] } })]);
  const vacio = crearAlmacen(storageFalso());
  assert.equal((await importarRespaldo(archivo, vacio)).listas, true);
  assert.deepEqual(vacio.leerListas(), { egreso: ['casa', 'auto'], ingreso: ['sueldo'], medios: ['efectivo'] });

  const propio = crearAlmacen(storageFalso());
  propio.guardarListas({ egreso: ['comida'], ingreso: ['sueldo'], medios: ['débito'] });
  assert.equal((await importarRespaldo(archivo, propio)).listas, false);
  assert.deepEqual(propio.leerListas().egreso, ['comida']);
});

test('los hábitos viajan en el respaldo y se toman sólo si en el celular no hay', async () => {
  const habitos = [{ nombre: 'Lectura', meta: 5 }, { nombre: 'Inglés', meta: 7 }];
  const hecho = { ...registro('h1'), clase: 'habito', datos: { habito: 'Lectura' } };
  const archivo = new Blob([armarRespaldo([hecho], MOMENTO, { habitos })]);

  const vacio = crearAlmacen(storageFalso());
  const resultado = await importarRespaldo(archivo, vacio);
  assert.equal(resultado.habitos, true);
  assert.equal(resultado.agregados, 1); // el día hecho es un registro más
  assert.deepEqual(vacio.leerHabitos(), habitos);

  const propio = crearAlmacen(storageFalso());
  propio.guardarHabitos([{ nombre: 'Meditar', meta: 3 }]);
  assert.equal((await importarRespaldo(archivo, propio)).habitos, false);
  assert.deepEqual(propio.leerHabitos(), [{ nombre: 'Meditar', meta: 3 }]);
});

test('un respaldo con hábitos mal escritos se importa igual, sin esos hábitos', () => {
  const texto = JSON.stringify({ app: 'registrador', version: 2, registros: [], habitos: [{ nombre: 'Leer', meta: 9 }, { nombre: 'Correr', meta: 3 }, 'x'] });
  assert.deepEqual(leerRespaldo(texto).habitos, [{ nombre: 'Correr', meta: 3 }]);
});

test('los módulos viajan en el respaldo y se toman sólo si en el celular nunca se eligieron', async () => {
  const archivo = new Blob([armarRespaldo([], MOMENTO, { modulos: { plata: true, tiempo: false, comidas: true } })]);
  const vacio = crearAlmacen(storageFalso());
  assert.equal((await importarRespaldo(archivo, vacio)).modulos, true);
  // Se guardan completos: lo que no venía toma el valor por defecto.
  assert.deepEqual(vacio.leerModulos(), { plata: true, deporte: true, comidas: true, peso: false, tiempo: false, habitos: true, tareas: true });

  const propio = crearAlmacen(storageFalso());
  propio.guardarModulos({ plata: false, deporte: true, comidas: false, tiempo: false, habitos: true });
  assert.equal((await importarRespaldo(archivo, propio)).modulos, false);
  assert.equal(propio.leerModulos()?.plata, false);
});

test('las tareas viajan en el respaldo y se unen por id', async () => {
  const tarea = { id: 't1', texto: 'Llamar al contador', cuando: 'dia', fecha: '2026-12-14', hecha: null, creada: MOMENTO };
  const otra = { id: 't2', texto: 'Ordenar el placard', cuando: 'sin fecha', fecha: null, hecha: null, creada: MOMENTO };
  const archivo = new Blob([armarRespaldo([], MOMENTO, { tareas: [tarea, otra] })]);
  const almacen = crearAlmacen(storageFalso());
  // En el celular, t1 ya estaba y se tildó después del respaldo: queda como está.
  almacen.guardarTareas([{ ...tarea, hecha: '2026-12-14' }]);
  assert.equal((await importarRespaldo(archivo, almacen)).tareas, 1);
  assert.deepEqual(almacen.leerTareas().map((t) => [t.id, t.hecha]), [['t1', '2026-12-14'], ['t2', null]]);
  assert.equal((await importarRespaldo(archivo, almacen)).tareas, 0); // no duplica
  // Un respaldo sin tareas (anterior a §19) se importa igual.
  assert.deepEqual(leerRespaldo(JSON.stringify({ app: 'registrador', version: 2, registros: [] })).tareas, []);
});

test('el formato de Copiar detalle viaja en el respaldo y se toma sólo si en el celular nunca se eligió', async () => {
  const archivo = new Blob([armarRespaldo([], MOMENTO, { preferencias: { formatoCopia: 'detallado' } })]);
  const vacio = crearAlmacen(storageFalso());
  assert.equal((await importarRespaldo(archivo, vacio)).preferencias, true);
  assert.deepEqual(vacio.leerPreferencias(), { formatoCopia: 'detallado' });

  const propio = crearAlmacen(storageFalso());
  propio.guardarPreferencias({ formatoCopia: 'resumen' });
  assert.equal((await importarRespaldo(archivo, propio)).preferencias, false);
  assert.deepEqual(propio.leerPreferencias(), { formatoCopia: 'resumen' });
});