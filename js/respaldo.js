// @ts-check

import { completarListas } from './categorias.js';
import { completarPreferencias } from './exportar.js';
import { momentoLocal } from './fechas.js';
import { completarHabitos } from './habitos.js';
import { completarModulos } from './modulos.js';
import { completarTareas } from './tareas.js';
import { leerTextoDeArchivo } from './textos.js';

// El respaldo es un archivo JSON con todos los registros, los guardados y la tabla de alimentos.
// Protege contra lo que localStorage no protege: que se borren los datos del navegador, que se
// pierda o se cambie el celular.
//
// Versión 2 (14/11/2026): suma los guardados y la tabla de alimentos. Un respaldo de la versión 1
// (sólo registros) se sigue pudiendo importar. Desde el 07/12/2026 lleva también los objetivos;
// es un campo opcional, así que sigue siendo la versión 2 (una app vieja lo ignora). Lo mismo con
// las categorías y los medios, desde el mismo día, y con la lista de hábitos, desde el 13/12/2026
// (los días hechos son registros, así que ya venían), y con los módulos prendidos y las tareas (§19).
//
// Casi todo acá es puro (recibe datos, devuelve datos) y tiene pruebas. Lo único que necesita
// el navegador es descargarRespaldo, que hace la descarga.

const APP = 'registrador';
const VERSION = 2;

/**
 * @typedef {object} Extras lo que va en el respaldo además de los registros
 * @property {import('./tipos.js').Guardado[]} [guardados]
 * @property {import('./tipos.js').Alimento[]} [alimentos]
 * @property {Record<string, unknown> | null} [objetivos]
 * @property {Record<string, unknown> | null} [listas] las categorías y los medios
 * @property {import('./habitos.js').Habito[]} [habitos] la lista de hábitos
 * @property {Record<string, unknown> | null} [modulos] qué módulos están prendidos
 * @property {import('./tareas.js').Tarea[]} [tareas]
 * @property {Record<string, unknown> | null} [preferencias] el formato de Copiar detalle (§21)
 */

/**
 * El contenido del archivo de respaldo.
 *
 * @param {import('./tipos.js').Registro[]} registros
 * @param {string} momento cuándo se hace, como lo da momentoLocal()
 * @param {Extras} [extras]
 * @returns {string} el JSON, con sangría para que se pueda leer si se abre el archivo
 */
export function armarRespaldo(registros, momento, { guardados = [], alimentos = [], objetivos = null, listas = null, habitos = [], modulos = null, tareas = [], preferencias = null } = {}) {
  return JSON.stringify({ app: APP, version: VERSION, fecha: momento, registros, guardados, alimentos, objetivos, listas, habitos, modulos, tareas, preferencias }, null, 2);
}

/**
 * @param {string} momento como lo da momentoLocal()
 * @returns {string} por ejemplo "haveit-respaldo-2026-11-01.json"
 */
export function nombreDelRespaldo(momento) {
  return `haveit-respaldo-${momento.slice(0, 10)}.json`;
}

/**
 * Lee el texto de un archivo de respaldo y devuelve lo que trae. Si no es un respaldo del
 * registrador, o le falta algo, lanza un error y no se importa nada. Un respaldo de la versión 1
 * trae sólo registros: los guardados vienen vacíos y los alimentos, null (no trae tabla).
 *
 * @param {string} texto
 * @returns {{registros: import('./tipos.js').Registro[], guardados: import('./tipos.js').Guardado[], alimentos: import('./tipos.js').Alimento[] | null, objetivos: Record<string, unknown> | null, listas: Record<string, unknown> | null, habitos: import('./habitos.js').Habito[], modulos: Record<string, unknown> | null, tareas: import('./tareas.js').Tarea[], preferencias: Record<string, unknown> | null}}
 */
export function leerRespaldo(texto) {
  let respaldo;
  try {
    respaldo = JSON.parse(texto);
  } catch {
    respaldo = null;
  }
  if (!respaldo || respaldo.app !== APP || !Array.isArray(respaldo.registros)) {
    throw new Error('Ese archivo no es un respaldo de HaveIt. No se importó nada.');
  }
  if (respaldo.version > VERSION) {
    throw new Error(
      'El respaldo es de una versión más nueva de la app. Actualizá la app y volvé a probar.',
    );
  }
  // Lo mínimo para poder unirlo sin romper nada: id, fecha de edición y datos.
  const incompleto = respaldo.registros.some(
    (/** @type {any} */ r) =>
      typeof r?.id !== 'string' ||
      typeof r.actualizado !== 'string' ||
      typeof r.datos !== 'object' ||
      r.datos === null,
  );
  if (incompleto) {
    throw new Error('El respaldo tiene registros incompletos. No se importó nada.');
  }

  const guardados = respaldo.guardados ?? [];
  const alimentos = respaldo.alimentos ?? null;
  const guardadosMal =
    !Array.isArray(guardados) ||
    guardados.some(
      (/** @type {any} */ g) =>
        typeof g?.id !== 'string' || typeof g.nombre !== 'string' || typeof g.clase !== 'string' || typeof g.datos !== 'object',
    );
  const alimentosMal =
    alimentos !== null &&
    (!Array.isArray(alimentos) || alimentos.some((/** @type {any} */ a) => typeof a?.alimento !== 'string'));
  if (guardadosMal || alimentosMal) {
    throw new Error('El respaldo tiene guardados o alimentos incompletos. No se importó nada.');
  }
  /** Un objeto opcional del respaldo (objetivos, listas), o null si no viene o no es un objeto. */
  const objeto = (/** @type {unknown} */ x) => (x && typeof x === 'object' && !Array.isArray(x) ? /** @type {Record<string, unknown>} */ (x) : null);
  // Los hábitos son opcionales: un respaldo anterior al 13/12/2026 no los trae (queda []). Lo que
  // venga mal se deja afuera, no frena la importación.
  const habitos = completarHabitos(respaldo.habitos);
  // Las tareas, igual: opcionales, y lo que venga mal se deja afuera.
  const tareas = completarTareas(respaldo.tareas);
  return { registros: respaldo.registros, guardados, alimentos, objetivos: objeto(respaldo.objetivos), listas: objeto(respaldo.listas), habitos, modulos: objeto(respaldo.modulos), tareas, preferencias: objeto(respaldo.preferencias) };
}

/**
 * Une los guardados actuales con los de un respaldo, por id: agrega los que faltan y deja los
 * que ya están como están. No cambia las listas que recibe. Sirve igual para las tareas.
 *
 * @template {{id: string}} T
 * @param {T[]} actuales
 * @param {T[]} delRespaldo
 * @returns {{guardados: T[], agregados: number}}
 */
export function unirGuardados(actuales, delRespaldo) {
  const ids = new Set(actuales.map((g) => g.id));
  const nuevos = delRespaldo.filter((g) => !ids.has(g.id));
  return { guardados: [...actuales, ...nuevos], agregados: nuevos.length };
}

/**
 * Une los registros actuales con los de un respaldo, por id. Nunca duplica:
 * - si el registro no está, se agrega;
 * - si está, se queda la versión editada más recientemente (`actualizado`); si empatan, la actual.
 * No cambia las listas que recibe: devuelve una nueva.
 *
 * @param {import('./tipos.js').Registro[]} actuales
 * @param {import('./tipos.js').Registro[]} delRespaldo
 * @returns {{registros: import('./tipos.js').Registro[], agregados: number, actualizados: number, sin_cambios: number}}
 */
export function unirRegistros(actuales, delRespaldo) {
  // Un Map es una tabla clave → valor: acá, id → registro. Buscar por id es directo.
  const porId = new Map(actuales.map((r) => [r.id, r]));
  let agregados = 0;
  let actualizados = 0;
  let sin_cambios = 0;

  for (const registro of delRespaldo) {
    const actual = porId.get(registro.id);
    if (!actual) {
      porId.set(registro.id, registro);
      agregados++;
    } else if (Date.parse(registro.actualizado) > Date.parse(actual.actualizado)) {
      // Date.parse convierte el texto en milisegundos: compara momentos, no letras.
      porId.set(registro.id, registro);
      actualizados++;
    } else {
      sin_cambios++;
    }
  }

  return { registros: [...porId.values()], agregados, actualizados, sin_cambios };
}

/**
 * Lee un archivo de respaldo elegido por el usuario, lo une con lo guardado y guarda:
 * - los registros, con unirRegistros;
 * - los guardados, con unirGuardados;
 * - la tabla de alimentos, sólo si ahora no hay ninguna (la que está cargada es la más nueva).
 *
 * @param {Blob} archivo el archivo elegido (File es un tipo de Blob)
 * @param {ReturnType<typeof import('./almacen.js').crearAlmacen>} almacen
 * @returns {Promise<{agregados: number, actualizados: number, sin_cambios: number, guardados: number, tabla: boolean, objetivos: boolean, listas: boolean, habitos: boolean, modulos: boolean, tareas: number, preferencias: boolean}>}
 */
export async function importarRespaldo(archivo, almacen) {
  const respaldo = leerRespaldo(leerTextoDeArchivo(new Uint8Array(await archivo.arrayBuffer())));
  const { registros, agregados, actualizados, sin_cambios } = unirRegistros(almacen.leerTodos(), respaldo.registros);
  const unidos = unirGuardados(almacen.leerGuardados(), respaldo.guardados);
  const alimentos = respaldo.alimentos ?? [];
  const tabla = alimentos.length > 0 && almacen.leerAlimentos().length === 0;

  almacen.guardarTodos(registros);
  almacen.guardarGuardados(unidos.guardados);
  if (tabla) almacen.guardarAlimentos(alimentos);
  // Los objetivos del respaldo se toman sólo si en el celular nunca se guardaron.
  const objetivos = respaldo.objetivos !== null && almacen.leerObjetivos() === null;
  if (objetivos) almacen.guardarObjetivos(/** @type {Record<string, number | null>} */ (respaldo.objetivos));
  // Lo mismo con las categorías y los medios.
  const listas = respaldo.listas !== null && almacen.leerListas() === null;
  if (listas) almacen.guardarListas(completarListas(respaldo.listas));
  // Y con los hábitos: se toman si en el celular no hay ninguno.
  const habitos = respaldo.habitos.length > 0 && almacen.leerHabitos().length === 0;
  if (habitos) almacen.guardarHabitos(respaldo.habitos);
  // Y con los módulos: se toman si en el celular nunca se eligieron.
  const modulos = respaldo.modulos !== null && almacen.leerModulos() === null;
  if (modulos) almacen.guardarModulos(completarModulos(respaldo.modulos));
  // Y con las preferencias (§21).
  const preferencias = respaldo.preferencias !== null && almacen.leerPreferencias() === null;
  if (preferencias) almacen.guardarPreferencias(completarPreferencias(respaldo.preferencias));
  // Las tareas se unen por id, como los guardados: se suman las que faltan y las que ya están
  // quedan como están en el celular (pueden estar tildadas o movidas después del respaldo).
  const tareasUnidas = unirGuardados(almacen.leerTareas(), respaldo.tareas);
  if (tareasUnidas.agregados > 0) almacen.guardarTareas(tareasUnidas.guardados);
  return { agregados, actualizados, sin_cambios, guardados: unidos.agregados, tabla, objetivos, listas, habitos, modulos, tareas: tareasUnidas.agregados, preferencias };
}

/**
 * Descarga el archivo de respaldo en el celular. Sólo funciona en el navegador.
 *
 * Cómo: arma un Blob (un archivo en memoria) con el JSON, le pide al navegador una dirección
 * temporal para ese Blob, crea un enlace con el atributo `download` y lo "toca". Después libera
 * la dirección temporal.
 *
 * @param {import('./tipos.js').Registro[]} registros
 * @param {Extras} [extras] los guardados y la tabla de alimentos
 * @param {string} [momento] por defecto, ahora
 */
export function descargarRespaldo(registros, extras = {}, momento = momentoLocal()) {
  descargarArchivo(armarRespaldo(registros, momento, extras), nombreDelRespaldo(momento), 'application/json');
}

/**
 * Descarga un archivo de texto en el celular (el respaldo, o el CSV de la plata). Sólo funciona en
 * el navegador.
 *
 * @param {string} contenido
 * @param {string} nombre
 * @param {string} tipo por ejemplo "application/json"
 */
export function descargarArchivo(contenido, nombre, tipo) {
  const blob = new Blob([contenido], { type: tipo });
  const url = URL.createObjectURL(blob);
  const enlace = document.createElement('a');
  enlace.href = url;
  enlace.download = nombre;
  enlace.click();
  // Se libera en el próximo ciclo, para no cortar la descarga que acaba de empezar.
  setTimeout(() => URL.revokeObjectURL(url), 0);
}
