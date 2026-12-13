// @ts-check

// Los módulos (§19): cada uno elige qué lleva en la app. Apagar un módulo lo saca de Anotar, de
// Registros y de los ajustes, pero NO borra nada: lo anotado queda guardado y en el respaldo, y
// vuelve a verse al prenderlo.
//
// Lo que se guarda es un objeto clave → prendido (true o false), en el celular y en el respaldo.
// Un módulo que no está en lo guardado (nunca se guardó, o es nuevo en una versión) se prende si es
// de los de por defecto o si ya tiene datos: así, al llegar una versión con módulos, nadie pierde
// de vista lo que venía anotando.

/**
 * @typedef {object} Modulo
 * @property {string} clave
 * @property {string} nombre        cómo se ve en la pantalla
 * @property {string} [clase]       la clase de sus registros ("finanza", "habito"…); Tareas no tiene
 * @property {string} [anotar]      la opción del menú de Anotar, si se anota desde ahí
 * @property {boolean} porDefecto   prendido para alguien nuevo
 */

/** @type {readonly Modulo[]} */
export const MODULOS = Object.freeze([
  { clave: 'plata', nombre: 'Plata', clase: 'finanza', anotar: 'plata', porDefecto: true },
  { clave: 'deporte', nombre: 'Deporte', clase: 'ejercicio', anotar: 'deporte', porDefecto: true },
  // Comidas pide cargar una tabla para servir de verdad: apagada para alguien nuevo.
  { clave: 'comidas', nombre: 'Comidas', clase: 'comida', anotar: 'comidas', porDefecto: false },
  { clave: 'peso', nombre: 'Peso', clase: 'peso', anotar: 'peso', porDefecto: false },
  { clave: 'tiempo', nombre: 'Tiempo', clase: 'tiempo', anotar: 'tiempo', porDefecto: false },
  { clave: 'habitos', nombre: 'Hábitos', clase: 'habito', porDefecto: true },
  // Las tareas no son registros: van en su lista y tienen su pestaña.
  { clave: 'tareas', nombre: 'Tareas', porDefecto: true },
]);

/** @typedef {Record<string, boolean>} Modulos clave → prendido */

/**
 * Lo que hay guardado de cada módulo, para prender los que ya se usan.
 *
 * @typedef {object} Usados
 * @property {readonly {clase: string}[]} [registros]
 * @property {Record<string, number | null>} [objetivos] los objetivos guardados (cada uno tiene su grupo, que es su módulo)
 * @property {readonly unknown[]} [habitos] la lista de hábitos
 * @property {number} [alimentos] cuántos alimentos tiene la tabla de comidas
 * @property {number} [tareas] cuántas tareas hay
 */

/**
 * Las claves de los módulos que ya tienen algo: registros, objetivos, hábitos o la tabla.
 *
 * @param {Usados} usados
 * @param {readonly {clave: string, grupo: string}[]} definiciones los objetivos (OBJETIVOS de objetivos.js)
 * @returns {Set<string>}
 */
export function modulosUsados({ registros = [], objetivos = {}, habitos = [], alimentos = 0, tareas = 0 }, definiciones) {
  const clases = new Set(registros.map((r) => r.clase));
  const usados = new Set(MODULOS.filter((m) => m.clase && clases.has(m.clase)).map((m) => m.clave));
  for (const { clave, grupo } of definiciones) {
    if (objetivos[clave] !== null && objetivos[clave] !== undefined) usados.add(grupo);
  }
  if (habitos.length > 0) usados.add('habitos');
  if (alimentos > 0) usados.add('comidas');
  if (tareas > 0) usados.add('tareas');
  return usados;
}

/**
 * Todos los módulos, a partir de lo guardado. Lo que falta se prende si es de por defecto o si ya
 * se usa. Si quedaran todos apagados (algo guardado mal), vuelven los de por defecto.
 *
 * @param {unknown} guardados lo que se leyó del celular o del respaldo (null si nunca se guardó)
 * @param {Set<string>} [usados] los módulos que ya tienen algo (modulosUsados)
 * @returns {Modulos}
 */
export function completarModulos(guardados, usados = new Set()) {
  const base = guardados && typeof guardados === 'object' && !Array.isArray(guardados) ? /** @type {Record<string, unknown>} */ (guardados) : {};
  /** @type {Modulos} */
  const modulos = {};
  for (const { clave, porDefecto } of MODULOS) {
    const valor = base[clave];
    modulos[clave] = typeof valor === 'boolean' ? valor : porDefecto || usados.has(clave);
  }
  if (!Object.values(modulos).some(Boolean)) {
    for (const { clave, porDefecto } of MODULOS) modulos[clave] = porDefecto;
  }
  return modulos;
}

/**
 * Prende o apaga un módulo. Siempre tiene que quedar uno prendido.
 *
 * @param {Modulos} modulos
 * @param {string} clave
 * @param {boolean} prendido
 * @returns {{modulos: Modulos, error: string}}
 */
export function cambiarModulo(modulos, clave, prendido) {
  if (!MODULOS.some((m) => m.clave === clave)) return { modulos, error: 'Ese módulo no existe.' };
  const nuevos = { ...modulos, [clave]: prendido };
  if (!Object.values(nuevos).some(Boolean)) return { modulos, error: 'Tiene que quedar al menos uno prendido.' };
  return { modulos: nuevos, error: '' };
}

/**
 * Las opciones del menú de Anotar que están prendidas, en orden ("plata", "deporte"…).
 *
 * @param {Modulos} modulos
 * @returns {string[]}
 */
export function opcionesDeAnotar(modulos) {
  return MODULOS.filter((m) => m.anotar && modulos[m.clave]).map((m) => /** @type {string} */ (m.anotar));
}

/**
 * Si se ve un registro de esa clase (su módulo está prendido). Una clase sin módulo se ve siempre.
 *
 * @param {Modulos} modulos
 * @param {string} clase
 */
export function seVeLaClase(modulos, clase) {
  const modulo = MODULOS.find((m) => m.clase === clase);
  return !modulo || modulos[modulo.clave];
}
