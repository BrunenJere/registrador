// @ts-check

import { barraDeAvance, barrasHorizontales, cifras, columnasPorDia, dona } from './graficos.js';
import { TIPOS, ACTIVIDADES, MOMENTOS } from './listas.js';
import { OBJETIVOS } from './objetivos.js';

/** @typedef {'plata' | 'deporte' | 'tiempo' | 'comidas'} ClaseDeAnotar lo que se elige en el menú "Qué" */

/** El formulario de cada opción del menú "Qué". */
const FORMULARIOS = {
  plata: 'formulario',
  deporte: 'formulario-deporte',
  tiempo: 'formulario-tiempo',
  comidas: 'formulario-comidas',
};

// Dibuja y lee la pantalla. No decide nada: recibe los datos ya calculados y avisa a app.js
// cuando se toca algo (con las funciones que app.js le pasa, como alEditar o alBorrar).
//
// Seguridad: el texto que escribe el usuario (el detalle) se pone siempre con textContent,
// nunca con innerHTML. Así, si un detalle tuviera algo como <script>, se muestra como texto y
// no se ejecuta.

// ---------- Ayudas ----------

/**
 * Busca un elemento por id.
 *
 * @param {string} id
 * @returns {HTMLElement}
 */
function $(id) {
  const elemento = document.getElementById(id);
  if (!elemento) throw new Error(`Falta el elemento #${id} en index.html`);
  return elemento;
}

/**
 * Un campo de texto o de fecha por id.
 *
 * @param {string} id
 * @returns {HTMLInputElement}
 */
function campo(id) {
  return /** @type {HTMLInputElement} */ ($(id));
}

/**
 * Crea un elemento con sus atributos y su contenido: el('p', {class: 'meta'}, 'texto').
 *
 * @param {string} etiqueta
 * @param {Record<string, string>} [atributos]
 * @param {...(string | Node)} hijos texto o elementos (el texto entra como texto, nunca como HTML)
 * @returns {HTMLElement}
 */
function el(etiqueta, atributos = {}, ...hijos) {
  const elemento = document.createElement(etiqueta);
  for (const [nombre, valor] of Object.entries(atributos)) {
    elemento.setAttribute(nombre, valor);
  }
  elemento.append(...hijos);
  return elemento;
}

/** "comida" → "Comida". */
function conMayuscula(/** @type {string} */ texto) {
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

/** "2026-11-01" → "01/11/2026", el formato de fechas de la bóveda. */
function fechaLegible(/** @type {string} */ fecha) {
  const [anio, mes, dia] = fecha.slice(0, 10).split('-');
  return `${dia}/${mes}/${anio}`;
}

const DIA_DE_LA_SEMANA = new Intl.DateTimeFormat('es-AR', { weekday: 'long', timeZone: 'UTC' });

/** "2026-11-09" → "lunes 09/11". Se arma en UTC para que la zona horaria no mueva el día. */
function diaConNombre(/** @type {string} */ fecha) {
  const [anio, mes, dia] = fecha.split('-').map(Number);
  const nombre = DIA_DE_LA_SEMANA.format(new Date(Date.UTC(anio, mes - 1, dia)));
  return `${nombre} ${fechaLegible(fecha).slice(0, 5)}`;
}

const FORMATOS = {
  ARS: new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', minimumFractionDigits: 0, maximumFractionDigits: 2 }),
  USD: new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'USD', minimumFractionDigits: 0, maximumFractionDigits: 2 }),
};

/**
 * 3500 → "$ 3.500". Los registros viejos en USD se siguen mostrando como "US$ 20".
 *
 * @param {number} monto
 * @param {string} moneda
 */
function formatearMonto(monto, moneda) {
  return (moneda === 'USD' ? FORMATOS.USD : FORMATOS.ARS).format(monto);
}

const NUMERO_AR = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 1 });


// ---------- Botones de opciones ----------

/**
 * Dibuja un grupo de botones donde se elige uno solo (tipo, categoría, medio, día o semana).
 * El valor elegido queda guardado en el propio contenedor (data-valor).
 *
 * @param {HTMLElement} contenedor
 * @param {readonly string[]} valores
 * @param {string} elegido
 * @param {(valor: string) => void} [alCambiar] se llama cuando se elige otro valor
 */
function dibujarOpciones(contenedor, valores, elegido, alCambiar) {
  contenedor.dataset.valor = elegido;
  contenedor.replaceChildren(
    ...valores.map((valor) => {
      const boton = el(
        'button',
        { type: 'button', role: 'radio', 'aria-checked': String(valor === elegido), 'data-valor': valor },
        conMayuscula(valor),
      );
      boton.addEventListener('click', () => {
        contenedor.dataset.valor = valor;
        for (const otro of contenedor.children) {
          otro.setAttribute('aria-checked', String(otro.getAttribute('data-valor') === valor));
        }
        alCambiar?.(valor);
      });
      return boton;
    }),
  );
}

/** El valor elegido en un grupo de opciones ('' si ninguno). */
function valorElegido(/** @type {string} */ id) {
  return $(id).dataset.valor ?? '';
}

// ---------- Arriba de Anotar: fecha y qué se anota ----------

/** Pone la fecha de arriba de Anotar ("aaaa-mm-dd"). */
export function ponerFecha(/** @type {string} */ fecha) {
  campo('fecha-registro').value = fecha;
}

/** La fecha de arriba de Anotar ("aaaa-mm-dd", o '' si se borró). */
export function leerFecha() {
  return campo('fecha-registro').value;
}

/**
 * Conecta el menú "Qué": cada vez que se elige otra opción, avisa a app.js. Se llama una vez al
 * arrancar.
 *
 * @param {(clase: ClaseDeAnotar) => void} alCambiar
 */
export function conectarMenuClase(alCambiar) {
  const menu = /** @type {HTMLSelectElement} */ ($('clase'));
  menu.addEventListener('change', () => alCambiar(/** @type {ClaseDeAnotar} */ (menu.value)));
}

/**
 * Elige una opción del menú "Qué" y muestra su formulario (y oculta los otros).
 *
 * @param {ClaseDeAnotar} clase
 */
export function elegirClase(clase) {
  /** @type {HTMLSelectElement} */ ($('clase')).value = clase;
  for (const [opcion, id] of Object.entries(FORMULARIOS)) {
    $(id).hidden = opcion !== clase;
  }
}

// ---------- Hábitos (§18) ----------

/**
 * La franja de hábitos arriba de Anotar: un botón por hábito para la fecha de arriba. Un toque lo
 * marca hecho y otro lo desmarca. Sin hábitos en la lista, la franja no aparece.
 *
 * @param {{nombre: string, hecho: boolean}[]} habitos
 * @param {(nombre: string) => void} alTocar
 */
export function dibujarFranjaHabitos(habitos, alTocar) {
  const franja = $('franja-habitos');
  franja.hidden = habitos.length === 0;
  franja.replaceChildren(
    ...habitos.map(({ nombre, hecho }) => {
      const boton = el('button', { type: 'button', class: 'habito', 'aria-pressed': String(hecho) }, el('span', { class: 'tilde', 'aria-hidden': 'true' }, hecho ? '✓' : ''), nombre);
      boton.addEventListener('click', () => alTocar(nombre));
      return boton;
    }),
  );
}

/**
 * Los hábitos en los ajustes: cada uno con su meta (que se cambia ahí mismo) y su ✕, y abajo un
 * formulario para agregar uno.
 *
 * @param {import('./habitos.js').Habito[]} habitos
 * @param {object} acciones devuelven el error ('' si salió bien)
 * @param {(nombre: string, meta: string) => string} acciones.alAgregar
 * @param {(nombre: string, meta: string) => string} acciones.alCambiarMeta
 * @param {(nombre: string) => void} acciones.alQuitar
 */
export function dibujarHabitosEditables(habitos, { alAgregar, alCambiarMeta, alQuitar }) {
  const error = el('p', { class: 'error' });
  const filas = habitos.map(({ nombre, meta }) => {
    const entradaMeta = /** @type {HTMLInputElement} */ (el('input', { type: 'text', inputmode: 'numeric', maxlength: '1', 'aria-label': `Meta de ${nombre}, días por semana` }));
    entradaMeta.value = String(meta);
    entradaMeta.addEventListener('change', () => {
      error.textContent = alCambiarMeta(nombre, entradaMeta.value);
    });
    const quitar = el('button', { type: 'button', class: 'chip-quitar', 'aria-label': `Quitar ${nombre}` }, '✕');
    quitar.addEventListener('click', () => alQuitar(nombre));
    return el('div', { class: 'fila-habito' }, el('span', {}, nombre), entradaMeta, el('span', { class: 'unidad' }, 'de 7'), quitar);
  });
  const nombre = /** @type {HTMLInputElement} */ (el('input', { type: 'text', placeholder: 'Leer, inglés…', maxlength: '30', 'aria-label': 'Nombre del hábito' }));
  const meta = /** @type {HTMLInputElement} */ (el('input', { type: 'text', inputmode: 'numeric', maxlength: '1', placeholder: '5', 'aria-label': 'Meta, días por semana' }));
  const formulario = el('form', { class: 'agregar-habito' }, nombre, meta, el('button', { type: 'submit', 'aria-label': 'Agregar hábito' }, '+'));
  formulario.addEventListener('submit', (evento) => {
    evento.preventDefault();
    error.textContent = alAgregar(nombre.value, meta.value);
    // Si salió bien, se vuelve a dibujar todo; el foco queda en el nombre para seguir agregando.
    if (!error.textContent) /** @type {HTMLInputElement | null} */ (document.querySelector('[aria-label="Nombre del hábito"]'))?.focus();
  });
  const vacio = habitos.length === 0 ? [el('p', { class: 'vacio' }, 'Todavía no hay hábitos.')] : [];
  $('habitos-editables').replaceChildren(...vacio, ...filas, formulario, error);
}

/** Arriba de Anotar, una franja "Editando un registro" mientras se edita. */
function ponerTitulo(/** @type {boolean} */ editando) {
  $('titulo-formulario').hidden = !editando;
}

// ---------- Formulario de plata ----------

/**
 * @typedef {object} ValoresFormulario
 * @property {string} tipo
 * @property {string} categoria
 * @property {string} medio
 * @property {string} monto     como texto, tal cual va en el campo
 * @property {string} detalle
 * @property {boolean} editando si se está editando un registro guardado
 * @property {import('./categorias.js').Listas} listas las categorías y los medios para elegir
 */

/**
 * Llena el formulario de plata con estos valores.
 *
 * @param {ValoresFormulario} v
 */
export function dibujarFormulario(v) {
  const categorias = $('opciones-categoria');
  const categoriasDe = (/** @type {string} */ tipo) => (tipo === 'ingreso' ? v.listas.ingreso : v.listas.egreso);
  // Al cambiar el tipo, cambian las categorías posibles y la elegida se borra.
  dibujarOpciones($('opciones-tipo'), TIPOS, v.tipo, (tipo) =>
    dibujarOpciones(categorias, categoriasDe(tipo), ''),
  );
  dibujarOpciones(categorias, categoriasDe(v.tipo), v.categoria);
  dibujarOpciones($('opciones-medio'), v.listas.medios, v.medio);

  campo('monto').value = v.monto;
  campo('detalle').value = v.detalle;

  ponerTitulo(v.editando);
  $('boton-guardar').textContent = v.editando ? 'Guardar cambios' : 'Guardar';
  $('boton-cancelar').hidden = !v.editando;
  limpiarErrores($('formulario'));
}

/**
 * Lo que está cargado en el formulario de plata. El monto vuelve como texto: lo convierte app.js
 * con leerMonto. Al detalle se le sacan los espacios de los bordes.
 */
export function leerFormulario() {
  return {
    montoTexto: campo('monto').value,
    datos: {
      tipo: valorElegido('opciones-tipo'),
      categoria: valorElegido('opciones-categoria'),
      detalle: campo('detalle').value.trim(),
      medio: valorElegido('opciones-medio'),
    },
  };
}

// ---------- Errores ----------

// Los dos formularios tienen un campo "detalle", así que los errores se buscan siempre DENTRO del
// formulario que corresponde. La fecha es común a los dos y está arriba: su error va aparte.

/** @type {Record<string, Record<string, string>>} dónde poner el foco cuando un campo tiene error */
const FOCO_DE_CAMPO = {
  formulario: {
    tipo: '#opciones-tipo button',
    monto: '#monto',
    categoria: '#opciones-categoria button',
    medio: '#opciones-medio button',
    detalle: '#detalle',
  },
  'formulario-deporte': {
    actividad: '#opciones-actividad button',
    km: '#km',
    minutos: '#minutos',
    detalle: '#detalle-deporte',
  },
  'formulario-tiempo': {
    minutos: '#minutos-tiempo',
    que: '#que-tiempo',
  },
  'formulario-comidas': {
    momento: '#opciones-momento button',
    items: '#boton-agregar-item',
    detalle: '#detalle-comida',
  },
};

/**
 * Muestra cada error al lado de su campo y lleva el foco al primero.
 *
 * @param {import('./tipos.js').ErrorDeValidacion[]} errores
 * @param {'formulario' | 'formulario-deporte' | 'formulario-tiempo' | 'formulario-comidas'} idFormulario
 */
export function mostrarErrores(errores, idFormulario) {
  const formulario = $(idFormulario);
  limpiarErrores(formulario);
  for (const { campo: nombre, mensaje } of errores) {
    const lugar = nombre === 'fecha' ? $('error-fecha') : formulario.querySelector(`[data-error="${nombre}"]`);
    if (lugar && !lugar.textContent) lugar.textContent = mensaje;
  }
  const primero = errores[0] && focoDe(formulario, idFormulario, errores[0].campo);
  if (primero instanceof HTMLElement) {
    primero.focus();
    primero.scrollIntoView({ block: 'center' });
  }
}

/**
 * El elemento donde poner el foco para un campo con error. Un error "ejercicio-1" va al primer
 * campo del segundo ejercicio; uno de fecha, a la fecha de arriba.
 *
 * @param {HTMLElement} formulario
 * @param {string} idFormulario
 * @param {string} nombre
 * @returns {Element | null}
 */
function focoDe(formulario, idFormulario, nombre) {
  if (nombre === 'fecha') return $('fecha-registro');
  // "ejercicio-1" o "item-1": el primer campo de esa fila (las dos usan la clase fila-ejercicio).
  const fila = /^(?:ejercicio|item)-(\d+)$/.exec(nombre);
  if (fila) {
    return formulario.querySelectorAll('.fila-ejercicio')[Number(fila[1])]?.querySelector('input') ?? null;
  }
  const selector = FOCO_DE_CAMPO[idFormulario][nombre];
  return selector ? formulario.querySelector(selector) : null;
}

/** Borra los errores que se ven en un formulario (y el de la fecha de arriba). */
function limpiarErrores(/** @type {HTMLElement} */ formulario) {
  for (const lugar of formulario.querySelectorAll('[data-error]')) lugar.textContent = '';
  $('error-fecha').textContent = '';
}

// ---------- Formulario de deporte ----------

/**
 * Un ejercicio como se escribe en el formulario: todo texto, lo convierte app.js.
 *
 * @typedef {object} EjercicioTexto
 * @property {string} nombre
 * @property {string} series
 * @property {string} repeticiones
 * @property {string} kg
 */

/**
 * @typedef {object} ValoresDeporte
 * @property {string} actividad
 * @property {string} km
 * @property {string} minutos
 * @property {string} detalle
 * @property {EjercicioTexto[]} ejercicios
 * @property {string[]} nombres     los nombres de ejercicios usados antes, para sugerir
 * @property {boolean} editando
 */

/** Lo que pantalla.js necesita de app.js para el formulario de deporte. */
let ritmoDe = /** @type {(km: string, minutos: string) => string} */ (() => '');

/**
 * Llena el formulario de deporte.
 *
 * @param {ValoresDeporte} v
 * @param {(km: string, minutos: string) => string} calcularRitmo da el texto del ritmo ("10:00 min/km") o ''
 */
export function dibujarFormularioDeporte(v, calcularRitmo) {
  ritmoDe = calcularRitmo;
  dibujarOpciones($('opciones-actividad'), ACTIVIDADES, v.actividad, ajustarSegunActividad);

  campo('km').value = v.km;
  campo('minutos').value = v.minutos;
  campo('detalle-deporte').value = v.detalle;

  $('nombres-ejercicios').replaceChildren(...v.nombres.map((nombre) => el('option', { value: nombre })));
  cargarEjercicios(v.ejercicios);

  ponerTitulo(v.editando);
  $('boton-guardar-deporte').textContent = v.editando ? 'Guardar cambios' : 'Guardar';
  $('boton-cancelar-deporte').hidden = !v.editando;
  ajustarSegunActividad(v.actividad);
  actualizarRitmo();
  limpiarErrores($('formulario-deporte'));
}

/**
 * Muestra u oculta campos según la actividad: los km al correr y en "otro", los ejercicios en
 * fuerza, y el detalle pasa a ser obligatorio en "otro".
 */
function ajustarSegunActividad(/** @type {string} */ actividad) {
  $('campo-km').hidden = actividad === 'fuerza';
  $('campo-ejercicios').hidden = actividad !== 'fuerza';
  $('etiqueta-detalle-deporte').textContent = actividad === 'otro' ? 'Qué fue' : 'Detalle (opcional)';
  campo('detalle-deporte').placeholder =
    actividad === 'otro' ? 'caminar, bici, limpiar el fondo…' : 'con amigos, si dolió algo…';
  campo('km').placeholder = actividad === 'otro' ? 'opcional' : '3,2';
  actualizarRitmo();
}

/** El ritmo, debajo de los minutos, mientras se escribe (sólo al correr). */
function actualizarRitmo() {
  const correr = valorElegido('opciones-actividad') === 'correr';
  $('ritmo').textContent = correr ? ritmoDe(campo('km').value, campo('minutos').value) : '';
}

/**
 * Reemplaza los ejercicios del formulario (lo usa también "Repetir la última sesión").
 *
 * @param {EjercicioTexto[]} ejercicios
 */
export function cargarEjercicios(ejercicios) {
  $('ejercicios').replaceChildren(...ejercicios.map(filaDeEjercicio));
  numerarErroresDeEjercicios();
}

/** Suma un ejercicio vacío y pone el foco en su nombre. */
export function agregarEjercicio() {
  const fila = filaDeEjercicio({ nombre: '', series: '', repeticiones: '', kg: '' });
  $('ejercicios').append(fila);
  numerarErroresDeEjercicios();
  fila.querySelector('input')?.focus();
}

/**
 * Una fila de ejercicio: el nombre (con sugerencias) y, abajo, series, repeticiones, kg y el
 * botón para quitarlo.
 *
 * @param {EjercicioTexto} e
 * @returns {HTMLElement}
 */
function filaDeEjercicio(e) {
  /** @param {string} etiqueta @param {string} clase @param {string} valor @param {string} modo */
  const numero = (etiqueta, clase, valor, modo) => {
    const entrada = el('input', { type: 'text', inputmode: modo, class: clase, 'aria-label': etiqueta });
    /** @type {HTMLInputElement} */ (entrada).value = valor;
    return el('div', {}, el('label', {}, etiqueta), entrada);
  };
  const nombre = el('input', { type: 'text', class: 'nombre', list: 'nombres-ejercicios', placeholder: 'sentadilla, flexiones…', 'aria-label': 'Ejercicio', maxlength: '60' });
  /** @type {HTMLInputElement} */ (nombre).value = e.nombre;

  const quitar = el('button', { type: 'button', class: 'quitar', 'aria-label': 'Quitar ejercicio' }, '✕');
  const fila = el(
    'div',
    { class: 'fila-ejercicio' },
    nombre,
    el(
      'div',
      { class: 'numeros' },
      numero('Series', 'series', e.series, 'numeric'),
      numero('Reps', 'repeticiones', e.repeticiones, 'numeric'),
      numero('Kg', 'kg', e.kg, 'decimal'),
      quitar,
    ),
    el('p', { class: 'error' }),
  );
  quitar.addEventListener('click', () => {
    fila.remove();
    numerarErroresDeEjercicios();
  });
  return fila;
}

/**
 * Cada fila tiene su lugar de error con el número que le corresponde ("ejercicio-0",
 * "ejercicio-1"…), el mismo que usa validarEjercicio. Se vuelven a numerar cada vez que se
 * agrega o se quita una fila.
 */
function numerarErroresDeEjercicios() {
  $('ejercicios')
    .querySelectorAll('.fila-ejercicio')
    .forEach((fila, i) => fila.querySelector('.error')?.setAttribute('data-error', `ejercicio-${i}`));
}

/**
 * Lo cargado en el formulario de deporte, todo como texto: lo convierte app.js. Los ejercicios
 * totalmente vacíos se ignoran.
 */
export function leerFormularioDeporte() {
  const ejercicios = [...$('ejercicios').querySelectorAll('.fila-ejercicio')]
    .map((fila) => {
      const valor = (/** @type {string} */ clase) => /** @type {HTMLInputElement} */ (fila.querySelector(`.${clase}`)).value.trim();
      return { nombre: valor('nombre'), series: valor('series'), repeticiones: valor('repeticiones'), kg: valor('kg') };
    })
    .filter((e) => e.nombre || e.series || e.repeticiones || e.kg);
  return {
    actividad: valorElegido('opciones-actividad'),
    kmTexto: campo('km').value,
    minutosTexto: campo('minutos').value,
    detalle: campo('detalle-deporte').value.trim(),
    ejercicios,
  };
}

/** Conecta lo que se recalcula mientras se escribe. Se llama una vez al arrancar. */
export function conectarFormularioDeporte() {
  campo('km').addEventListener('input', actualizarRitmo);
  campo('minutos').addEventListener('input', actualizarRitmo);
}

// ---------- Formulario de tiempo ----------

/**
 * Llena el formulario de tiempo.
 *
 * @param {{minutos: string, que: string, temas: string[], editando: boolean}} v
 */
export function dibujarFormularioTiempo(v) {
  campo('minutos-tiempo').value = v.minutos;
  campo('que-tiempo').value = v.que;
  $('temas-tiempo').replaceChildren(...v.temas.map((tema) => el('option', { value: tema })));
  ponerTitulo(v.editando);
  $('boton-guardar-tiempo').textContent = v.editando ? 'Guardar cambios' : 'Guardar';
  $('boton-cancelar-tiempo').hidden = !v.editando;
  limpiarErrores($('formulario-tiempo'));
}

/** Lo cargado en el formulario de tiempo; los minutos como texto. */
export function leerFormularioTiempo() {
  return { minutosTexto: campo('minutos-tiempo').value, que: campo('que-tiempo').value.trim() };
}

// ---------- Formulario de comidas ----------

/**
 * Un alimento como se escribe en el formulario: todo texto, lo convierte app.js.
 *
 * @typedef {object} ItemTexto
 * @property {string} alimento
 * @property {string} porciones
 * @property {string} kcal
 * @property {string} proteinas
 * @property {string} carbohidratos
 * @property {string} grasas
 */

/**
 * Lo que pantalla.js necesita de app.js para el formulario de comidas:
 * - buscarEnTabla: si el alimento está en la tabla, sus valores para esas porciones (como texto)
 *   y lo que es una porción; si no, null;
 * - totalDeItems: la línea de totales de la comida ("Total: 650 kcal · …") o ''.
 */
let ayudaComidas = {
  /** @type {(alimento: string, porciones: string) => ({valores: Omit<ItemTexto, 'alimento' | 'porciones'>, porcion: string} | null)} */
  buscarEnTabla: () => null,
  /** @type {(items: ItemTexto[]) => string} */
  totalDeItems: () => '',
};

/**
 * Llena el formulario de comidas.
 *
 * @param {{momento: string, items: ItemTexto[], detalle: string, alimentos: string[], editando: boolean}} v
 * @param {typeof ayudaComidas} ayuda
 */
export function dibujarFormularioComida(v, ayuda) {
  ayudaComidas = ayuda;
  dibujarOpciones($('opciones-momento'), MOMENTOS, v.momento);
  campo('detalle-comida').value = v.detalle;
  $('alimentos-comida').replaceChildren(...v.alimentos.map((nombre) => el('option', { value: nombre })));
  cargarItemsComida(v.items);
  ponerTitulo(v.editando);
  $('boton-guardar-comidas').textContent = v.editando ? 'Guardar cambios' : 'Guardar';
  $('boton-cancelar-comidas').hidden = !v.editando;
  limpiarErrores($('formulario-comidas'));
}

/**
 * Reemplaza los alimentos del formulario (lo usan también los guardados).
 *
 * @param {ItemTexto[]} items
 */
export function cargarItemsComida(items) {
  $('items-comida').replaceChildren(...items.map(filaDeItem));
  numerarErroresDeItems();
  actualizarTotalesComida();
}

/** Suma un alimento vacío (con 1 porción) y pone el foco en su nombre. */
export function agregarItemComida() {
  const fila = filaDeItem({ alimento: '', porciones: '1', kcal: '', proteinas: '', carbohidratos: '', grasas: '' });
  $('items-comida').append(fila);
  numerarErroresDeItems();
  fila.querySelector('input')?.focus();
}

/**
 * Una fila de alimento: el nombre (con sugerencias), porciones y kcal, y los tres macros con el
 * botón para quitarla. Si el nombre está en la tabla, completa los valores para las porciones y
 * los recalcula cuando cambian; después se pueden editar a mano.
 *
 * @param {ItemTexto} item
 * @returns {HTMLElement}
 */
function filaDeItem(item) {
  /** @param {string} etiqueta @param {string} clase @param {string} valor */
  const numero = (etiqueta, clase, valor) => {
    const entrada = el('input', { type: 'text', inputmode: 'decimal', class: clase, 'aria-label': etiqueta });
    /** @type {HTMLInputElement} */ (entrada).value = valor;
    return el('div', {}, el('label', {}, etiqueta), entrada);
  };
  const nombre = el('input', { type: 'text', class: 'nombre', list: 'alimentos-comida', placeholder: 'banana, milanesa…', 'aria-label': 'Alimento', maxlength: '60' });
  /** @type {HTMLInputElement} */ (nombre).value = item.alimento;
  const porcion = el('p', { class: 'ayuda' });
  const quitar = el('button', { type: 'button', class: 'quitar', 'aria-label': 'Quitar alimento' }, '✕');

  const fila = el(
    'div',
    { class: 'fila-ejercicio fila-item' },
    nombre,
    porcion,
    el('div', { class: 'numeros' }, numero('Porciones', 'porciones', item.porciones), numero('Kcal', 'kcal', item.kcal)),
    el(
      'div',
      { class: 'macros' },
      numero('Prot. (g)', 'proteinas', item.proteinas),
      numero('Carb. (g)', 'carbohidratos', item.carbohidratos),
      numero('Grasas (g)', 'grasas', item.grasas),
      quitar,
    ),
    el('p', { class: 'error' }),
  );

  /** @param {string} clase */
  const entrada = (clase) => /** @type {HTMLInputElement} */ (fila.querySelector(`.${clase}`));
  const completarDesdeTabla = () => {
    const encontrado = ayudaComidas.buscarEnTabla(entrada('nombre').value, entrada('porciones').value);
    porcion.textContent = encontrado ? `De la tabla · 1 porción = ${encontrado.porcion}` : '';
    if (encontrado) {
      for (const [clave, valor] of Object.entries(encontrado.valores)) entrada(clave).value = valor;
    }
    actualizarTotalesComida();
  };
  nombre.addEventListener('change', completarDesdeTabla);
  entrada('porciones').addEventListener('input', completarDesdeTabla);
  for (const clave of ['kcal', 'proteinas', 'carbohidratos', 'grasas']) {
    entrada(clave).addEventListener('input', actualizarTotalesComida);
  }
  quitar.addEventListener('click', () => {
    fila.remove();
    numerarErroresDeItems();
    actualizarTotalesComida();
  });
  // Al cargar una fila con un alimento de la tabla, se muestra qué es una porción.
  if (item.alimento) {
    const encontrado = ayudaComidas.buscarEnTabla(item.alimento, item.porciones);
    porcion.textContent = encontrado ? `De la tabla · 1 porción = ${encontrado.porcion}` : '';
  }
  return fila;
}

/** Cada alimento tiene su lugar de error ("item-0", "item-1"…), como en validarComida. */
function numerarErroresDeItems() {
  $('items-comida')
    .querySelectorAll('.fila-item')
    .forEach((fila, i) => fila.querySelector(':scope > .error')?.setAttribute('data-error', `item-${i}`));
}

/** Los totales de la comida, debajo de los alimentos, mientras se escribe. */
function actualizarTotalesComida() {
  $('totales-comida').textContent = ayudaComidas.totalDeItems(leerItemsComida());
}

/** Los alimentos cargados, como texto; los totalmente vacíos se ignoran. */
function leerItemsComida() {
  return [...$('items-comida').querySelectorAll('.fila-item')]
    .map((fila) => {
      const valor = (/** @type {string} */ clase) => /** @type {HTMLInputElement} */ (fila.querySelector(`.${clase}`)).value.trim();
      return {
        alimento: valor('nombre'),
        porciones: valor('porciones'),
        kcal: valor('kcal'),
        proteinas: valor('proteinas'),
        carbohidratos: valor('carbohidratos'),
        grasas: valor('grasas'),
      };
    })
    .filter((i) => i.alimento || i.kcal || i.proteinas || i.carbohidratos || i.grasas);
}

/** Lo cargado en el formulario de comidas, todo como texto. */
export function leerFormularioComida() {
  return {
    momento: valorElegido('opciones-momento'),
    items: leerItemsComida(),
    detalle: campo('detalle-comida').value.trim(),
  };
}

// ---------- Guardados ----------

/**
 * Llena el menú de guardados de deporte o de comidas.
 *
 * @param {'deporte' | 'comidas'} donde
 * @param {{id: string, nombre: string}[]} guardados ya ordenados
 * @param {string} [elegido] el id que queda elegido ('' para ninguno)
 */
export function dibujarGuardados(donde, guardados, elegido = '') {
  const menu = /** @type {HTMLSelectElement} */ ($(`guardados-${donde}`));
  const vacio = guardados.length === 0 ? 'Todavía no hay guardados' : 'Elegir un guardado…';
  menu.replaceChildren(el('option', { value: '' }, vacio), ...guardados.map((g) => el('option', { value: g.id }, g.nombre)));
  menu.value = elegido;
  $(`borrar-guardado-${donde}`).hidden = elegido === '';
}

/**
 * Conecta el menú y los botones de guardados. Se llama una vez al arrancar, por cada formulario.
 *
 * @param {'deporte' | 'comidas'} donde
 * @param {{alElegir: (id: string) => void, alGuardarComo: () => void, alBorrar: (id: string) => void}} acciones
 */
export function conectarGuardados(donde, { alElegir, alGuardarComo, alBorrar }) {
  const menu = /** @type {HTMLSelectElement} */ ($(`guardados-${donde}`));
  menu.addEventListener('change', () => {
    $(`borrar-guardado-${donde}`).hidden = menu.value === '';
    if (menu.value) alElegir(menu.value);
  });
  $(`guardar-como-${donde}`).addEventListener('click', alGuardarComo);
  $(`borrar-guardado-${donde}`).addEventListener('click', () => {
    if (menu.value) alBorrar(menu.value);
  });
}

// ---------- Registros ----------

/**
 * @typedef {object} Acciones lo que hacer al tocar Editar o Borrar en un registro
 * @property {(id: string) => void} alEditar
 * @property {(id: string) => void} alBorrar
 */

/** @typedef {'día' | 'semana' | 'mes' | 'año'} Vista */

/**
 * Dibuja Día | Semana | Mes | Año y la fecha de Registros.
 *
 * @param {Vista} vista
 * @param {string} fecha "aaaa-mm-dd"
 * @param {(vista: Vista) => void} alCambiarVista
 */
export function dibujarVistaRegistros(vista, fecha, alCambiarVista) {
  dibujarOpciones($('opciones-vista'), ['día', 'semana', 'mes', 'año'], vista, (valor) => alCambiarVista(/** @type {Vista} */ (valor)));
  campo('dia').value = fecha;
}

/** La fecha elegida en Registros ("aaaa-mm-dd", o '' si se borró). */
export function leerFechaRegistros() {
  return campo('dia').value;
}

/**
 * Cómo describir cada clase en una línea (las funciones vienen de app.js).
 *
 * @typedef {object} Resumidores
 * @property {(datos: any) => string} sesion  "correr · 3,2 km · 32 min · 10:00 min/km"
 * @property {(datos: any) => string} comida  "almuerzo · milanesa x1 · 600 kcal"
 */

const NOMBRE_DEL_MES = new Intl.DateTimeFormat('es-AR', { month: 'long', year: 'numeric', timeZone: 'UTC' });

/** "2026-12-07" → "diciembre de 2026". */
function mesConNombre(/** @type {string} */ fecha) {
  const [anio, mes] = fecha.split('-').map(Number);
  return NOMBRE_DEL_MES.format(new Date(Date.UTC(anio, mes - 1, 1)));
}

/** Cómo se nombra un período: "lunes 07/12", "del lunes 07/12 al domingo 13/12", "diciembre de 2026". */
function nombreDelPeriodo(/** @type {Vista} */ vista, /** @type {string} */ desde, /** @type {string} */ hasta) {
  if (vista === 'día') return `${diaConNombre(desde)}/${desde.slice(0, 4)}`;
  if (vista === 'semana') return `Del ${diaConNombre(desde)} al ${diaConNombre(hasta)}`;
  if (vista === 'año') return `Año ${desde.slice(0, 4)}`;
  return mesConNombre(desde);
}

const INICIAL_DEL_MES = ['E', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];

/**
 * Debajo de las columnas del año, la inicial del mes en la primera semana que empieza en ese mes.
 *
 * @param {string} lunes "aaaa-mm-dd"
 * @param {string} anio "aaaa"
 */
function inicialDelMes(lunes, anio) {
  if (!lunes.startsWith(anio)) return ''; // la semana que viene del año anterior
  const dia = Number(lunes.slice(8, 10));
  return dia <= 7 ? INICIAL_DEL_MES[Number(lunes.slice(5, 7)) - 1] : '';
}

/** Un número con coma decimal: 1850.5 → "1.850,5". */
const n = (/** @type {number} */ numero) => NUMERO_AR.format(numero);

/** valor / meta, o null si no hay meta. */
const avanceDe = (/** @type {number} */ valor, /** @type {number | null} */ meta) => (meta ? valor / meta : null);

/** Una tarjeta del panel: título, un dato a la derecha y su contenido. */
function tarjeta(/** @type {string} */ tituloTarjeta, /** @type {string} */ aclaracion, /** @type {(Node | string)[]} */ contenido) {
  return el('section', { class: 'tarjeta' }, el('div', { class: 'tarjeta-titulo' }, el('h2', {}, tituloTarjeta), el('span', {}, aclaracion)), ...contenido);
}

const MACROS = /** @type {const} */ ([
  { clave: 'proteinas', nombre: 'Proteínas', serie: 1 },
  { clave: 'carbohidratos', nombre: 'Carbohidratos', serie: 2 },
  { clave: 'grasas', nombre: 'Grasas', serie: 3 },
]);

/**
 * @typedef {object} DatosDelPanel
 * @property {Vista} vista
 * @property {string} desde
 * @property {string} hasta
 * @property {string} hoy
 * @property {ReturnType<typeof import('./panel.js').resumenDeComidas>} comidas
 * @property {ReturnType<typeof import('./panel.js').repartoDeMacros>} reparto de las kcal (del día o del promedio)
 * @property {ReturnType<typeof import('./panel.js').resumenDePlata>} plata
 * @property {{egresos: number, desde: string}} mes los egresos del mes de la fecha elegida, para el tope
 * @property {ReturnType<typeof import('./panel.js').resumenDeDeporte>} deporte del período (o de la semana, en la vista de día)
 * @property {{minutos: number, porTema: {que: string, minutos: number}[]}} tiempo ídem
 * @property {string} periodoDeporte cómo se nombra el período del deporte y del tiempo
 * @property {Record<string, number | null>} metas los objetivos ya llevados a cada período
 * @property {HabitosDelPanel} habitos
 * @property {AnioDelPanel | null} anio sólo en la vista Año
 */

/**
 * Los hábitos del período (en la vista de día, los de la semana de ese día, como el deporte).
 *
 * @typedef {object} HabitosDelPanel
 * @property {(ReturnType<typeof import('./habitos.js').resumenDeHabitos>[number] & {metaPeriodo: number})[]} lista
 *   cada hábito, con su meta llevada al período (5 por semana son 22 en un mes de 31 días)
 * @property {string[]} dias los días del período, para las tildes de la semana
 * @property {string} periodo cómo se nombra ("semana del 14/12", "en el mes", "en el año")
 */

/**
 * El año, para la vista Año (§18).
 *
 * @typedef {object} AnioDelPanel
 * @property {ReturnType<typeof import('./panel.js').resumenDelAnio>} resumen
 * @property {number | null} diasPorSemana el objetivo de días entrenados tal cual (5), sin llevarlo al año
 * @property {number | null} diasDelAnio el objetivo de días entrenados llevado al año (5 por semana → 261)
 * @property {number | null} diasAlDia por dónde habría que ir hoy
 * @property {number | null} kmAlDia ídem, con los km
 */

/**
 * Las tarjetas con los gráficos: comidas, deporte, hábitos, plata y tiempo. En la vista Año, el
 * deporte es la tarjeta del año.
 *
 * @param {DatosDelPanel} d
 */
export function dibujarPanel(d) {
  $('rango-registros').textContent = nombreDelPeriodo(d.vista, d.desde, d.hasta);
  const tarjetas = [tarjetaComidas(d), d.anio ? tarjetaDelAnio(d, d.anio) : tarjetaDeporte(d)];
  if (d.habitos.lista.length > 0) tarjetas.push(tarjetaHabitos(d));
  tarjetas.push(tarjetaPlata(d));
  if (d.tiempo.minutos > 0 || d.metas.horasTiempo) tarjetas.push(tarjetaTiempo(d));
  $('panel').replaceChildren(...tarjetas);
}

/** Comidas: la dona de los macros con las kcal en el centro, las barras de cada macro y, en semana o mes, las kcal de cada día. */
function tarjetaComidas(/** @type {DatosDelPanel} */ d) {
  const { comidas, metas } = d;
  if (comidas.diasConComidas === 0) return tarjeta('Comidas', '', [el('p', { class: 'vacio' }, 'Sin comidas anotadas.')]);

  const unDia = d.vista === 'día';
  const valores = unDia ? comidas.total : comidas.promedio;
  const aclaracion = unDia ? 'del día' : `promedio por día · ${comidas.diasConComidas} ${comidas.diasConComidas === 1 ? 'día anotado' : 'días anotados'}`;
  const centro = n(Math.round(valores.kcal));
  const debajo = metas.kcal ? `de ${n(metas.kcal)} kcal` : 'kcal';
  const grafico = dona({
    segmentos: d.reparto.map((m, i) => ({
      nombre: MACROS[i].nombre,
      parte: m.parte,
      serie: MACROS[i].serie,
      tooltip: `${MACROS[i].nombre}: ${n(m.gramos)} g · ${n(m.kcal)} kcal (${Math.round(m.parte * 100)} %)`,
    })),
    avance: avanceDe(valores.kcal, metas.kcal),
    centro,
    debajo,
    descripcion: `${centro} ${debajo}. ` + d.reparto.map((m, i) => `${MACROS[i].nombre} ${Math.round(m.parte * 100)} %`).join(', '),
  });
  const barras = el(
    'div',
    {},
    ...MACROS.map((m, i) =>
      barraDeAvance({
        etiqueta: m.nombre,
        nota: `${Math.round(d.reparto[i].parte * 100)} %`,
        valor: n(valores[m.clave]),
        meta: metas[m.clave] ? `${n(/** @type {number} */ (metas[m.clave]))} g` : '',
        unidad: 'g',
        avance: avanceDe(valores[m.clave], metas[m.clave]),
        serie: m.serie,
      }),
    ),
  );
  /** @type {(Node | string)[]} */
  const contenido = [el('div', { class: 'comidas-grafico' }, grafico, barras)];
  // En el año, 365 columnas no se leen: queda el promedio.
  if (!unDia && d.vista !== 'año') {
    contenido.push(
      el('p', { class: 'subtitulo' }, 'Kcal de cada día'),
      columnasPorDia({ dias: comidas.porDia, meta: metas.kcal, formato: (v) => `${n(Math.round(v))} kcal`, descripcion: 'Kcal de cada día', hoy: d.hoy }),
    );
  }
  const sinValores = avisoSinValores(comidas.total.sinValores);
  if (sinValores) contenido.push(el('p', { class: 'ayuda' }, sinValores));
  return tarjeta('Comidas', aclaracion, contenido);
}

/** Deporte: corridas, fuerza, km y horas contra los objetivos. */
function tarjetaDeporte(/** @type {DatosDelPanel} */ d) {
  const { deporte: r, metas } = d;
  /** @param {string} etiqueta @param {number} valor @param {number | null} meta @param {string} unidad */
  const fila = (etiqueta, valor, meta, unidad) =>
    barraDeAvance({ etiqueta, valor: n(valor), meta: meta ? `${n(meta)}${unidad ? ` ${unidad}` : ''}` : '', unidad, avance: avanceDe(valor, meta) });
  return tarjeta('Deporte', d.periodoDeporte, [
    fila('Días entrenados', r.dias, metas.diasEntrenados, ''),
    fila('Corridas', r.corridas, metas.corridas, ''),
    fila('Fuerza', r.fuerza, metas.fuerza, ''),
    fila('Km corriendo', r.km, metas.km, 'km'),
    fila('Horas de entrenamiento', Math.round((r.minutos / 60) * 10) / 10, metas.horasDeporte, 'h'),
  ]);
}

/**
 * El deporte del año (§18): días entrenados y km contra el objetivo del año, con la raya de por
 * dónde habría que ir hoy; el promedio de días por semana, y los días entrenados de cada semana.
 *
 * @param {DatosDelPanel} d
 * @param {AnioDelPanel} anio
 */
function tarjetaDelAnio(d, anio) {
  const { metas } = d;
  const { resumen: a } = anio;
  const anioTexto = d.desde.slice(0, 4);
  const marca = (/** @type {number | null} */ alDia, /** @type {number | null} */ meta) => (alDia !== null && meta ? alDia / meta : null);
  const aLaFecha = (/** @type {number | null} */ alDia, /** @type {string} */ unidad) => (alDia !== null && a.transcurridos < a.dias && a.transcurridos > 0 ? `a la fecha: ${n(alDia)}${unidad}` : '');
  /** @type {(Node | string)[]} */
  const contenido = [
    barraDeAvance({
      etiqueta: 'Promedio de días por semana',
      valor: n(a.promedioDiasPorSemana),
      meta: anio.diasPorSemana ? `${n(anio.diasPorSemana)}` : '',
      avance: avanceDe(a.promedioDiasPorSemana, anio.diasPorSemana),
    }),
    barraDeAvance({
      etiqueta: 'Días entrenados',
      nota: aLaFecha(anio.diasAlDia, ''),
      valor: n(a.deporte.dias),
      meta: anio.diasDelAnio ? `${n(anio.diasDelAnio)}` : '',
      avance: avanceDe(a.deporte.dias, anio.diasDelAnio),
      marca: marca(anio.diasAlDia, anio.diasDelAnio),
    }),
    barraDeAvance({
      etiqueta: 'Km corriendo',
      nota: aLaFecha(anio.kmAlDia, ' km'),
      valor: n(a.deporte.km),
      meta: metas.kmAnio ? `${n(metas.kmAnio)} km` : '',
      unidad: 'km',
      avance: avanceDe(a.deporte.km, metas.kmAnio),
      marca: marca(anio.kmAlDia, metas.kmAnio),
    }),
    el('p', { class: 'ayuda' }, `${a.deporte.corridas} corridas · ${a.deporte.fuerza} de fuerza · ${n(a.deporte.minutos / 60)} h de entrenamiento`),
  ];
  if (a.deporte.dias > 0) {
    contenido.push(
      el('p', { class: 'subtitulo' }, 'Días entrenados de cada semana'),
      columnasPorDia({
        dias: a.porSemana,
        meta: anio.diasPorSemana,
        formato: (v) => `${v} ${v === 1 ? 'día' : 'días'}`,
        descripcion: 'Días entrenados de cada semana del año',
        hoy: '', // la semana de hoy no se resalta: las columnas son semanas
        etiquetaDe: (lunes) => inicialDelMes(lunes, anioTexto),
        nombreDe: (lunes) => `Semana del ${fechaLegible(lunes).slice(0, 5)}`,
      }),
    );
  }
  return tarjeta('Deporte', `en el año${a.transcurridos > 0 && a.transcurridos < a.dias ? ` · van ${a.transcurridos} días` : ''}`, contenido);
}

/**
 * Hábitos (§18). En la semana (o el día), una fila por hábito con una tilde por día y "4 / 5"; en el
 * mes, los días hechos contra la meta llevada al mes; en el año, el promedio por semana contra la meta.
 *
 * @param {DatosDelPanel} d
 */
function tarjetaHabitos(d) {
  const { lista, dias, periodo } = d.habitos;
  if (d.vista === 'día' || d.vista === 'semana') {
    const INICIAL = ['D', 'L', 'M', 'M', 'J', 'V', 'S'];
    const filas = lista.map((h) => {
      const tildes = dias.map((dia) => {
        const hecho = h.dias.includes(dia);
        const [anio, mes, numero] = dia.split('-').map(Number);
        const inicial = INICIAL[new Date(Date.UTC(anio, mes - 1, numero)).getUTCDay()];
        return el('span', { class: `dia-habito${hecho ? ' hecho' : ''}${dia === d.hoy ? ' hoy' : ''}`, title: `${diaConNombre(dia)}: ${hecho ? 'hecho' : 'no'}` }, inicial);
      });
      return el(
        'div',
        { class: 'fila-habito-panel', role: 'img', 'aria-label': `${h.nombre}: ${h.hechos} de ${h.meta} días` },
        el('span', { class: 'avance-etiqueta' }, h.nombre),
        el('span', { class: 'dias-habito', 'aria-hidden': 'true' }, ...tildes),
        el('span', { class: `avance-cifra${h.hechos >= h.meta ? ' cumplido' : ''}`, 'aria-hidden': 'true' }, el('strong', {}, String(h.hechos)), ` / ${h.meta}`),
      );
    });
    return tarjeta('Hábitos', periodo, filas);
  }
  if (d.vista === 'mes') {
    return tarjeta(
      'Hábitos',
      periodo,
      lista.map((h) => barraDeAvance({ etiqueta: h.nombre, valor: String(h.hechos), meta: `${h.metaPeriodo} días`, avance: avanceDe(h.hechos, h.metaPeriodo) })),
    );
  }
  return tarjeta(
    'Hábitos',
    periodo,
    lista.map((h) =>
      barraDeAvance({ etiqueta: h.nombre, nota: `${h.hechos} días`, valor: n(h.promedioPorSemana), meta: `${h.meta} por semana`, avance: avanceDe(h.promedioPorSemana, h.meta) }),
    ),
  );
}

/** Plata: ingresos y egresos, egresos por categoría, por día (semana o mes) y el tope del mes. */
function tarjetaPlata(/** @type {DatosDelPanel} */ d) {
  const { plata, metas } = d;
  /** @type {(Node | string)[]} */
  const contenido = [
    cifras([
      { etiqueta: 'Ingresos', valor: formatearMonto(plata.ingresos, 'ARS'), clase: 'ingreso' },
      { etiqueta: 'Egresos', valor: formatearMonto(plata.egresos, 'ARS'), clase: 'egreso' },
    ]),
  ];
  if (plata.porCategoria.length > 0) {
    contenido.push(
      el('p', { class: 'subtitulo' }, 'Egresos por categoría'),
      barrasHorizontales(plata.porCategoria.map((c) => ({ etiqueta: c.categoria, valor: c.monto, texto: formatearMonto(c.monto, 'ARS') }))),
    );
  }
  if (d.vista !== 'día' && d.vista !== 'año' && plata.egresos > 0) {
    contenido.push(
      el('p', { class: 'subtitulo' }, 'Egresos de cada día'),
      columnasPorDia({ dias: plata.porDia, meta: null, formato: (v) => formatearMonto(v, 'ARS'), descripcion: 'Egresos de cada día', hoy: d.hoy }),
    );
  }
  if (metas.topeEgresos) {
    contenido.push(
      el('p', { class: 'subtitulo' }, `Tope de ${mesConNombre(d.mes.desde)}`),
      barraDeAvance({
        etiqueta: 'Egresos del mes',
        valor: formatearMonto(d.mes.egresos, 'ARS'),
        meta: formatearMonto(metas.topeEgresos, 'ARS'),
        avance: avanceDe(d.mes.egresos, metas.topeEgresos),
      }),
    );
  }
  if (plata.ingresos === 0 && plata.egresos === 0 && !metas.topeEgresos) contenido.push(el('p', { class: 'vacio' }, 'Sin plata anotada.'));
  return tarjeta('Plata', '', contenido);
}

/** Tiempo: el total contra el objetivo y las horas por tema. */
function tarjetaTiempo(/** @type {DatosDelPanel} */ d) {
  const { tiempo, metas } = d;
  const horasTotales = Math.round((tiempo.minutos / 60) * 10) / 10;
  /** @type {(Node | string)[]} */
  const contenido = [
    barraDeAvance({ etiqueta: 'Total', valor: n(horasTotales), meta: metas.horasTiempo ? `${n(metas.horasTiempo)} h` : '', unidad: 'h', avance: avanceDe(horasTotales, metas.horasTiempo) }),
  ];
  if (tiempo.porTema.length > 0) {
    contenido.push(
      el('p', { class: 'subtitulo' }, 'Por tema'),
      barrasHorizontales(tiempo.porTema.slice(0, 6).map((t) => ({ etiqueta: t.que, valor: t.minutos, texto: `${n(t.minutos / 60)} h` }))),
    );
  }
  return tarjeta('Tiempo', d.periodoDeporte, contenido);
}

/** Aclara que el total no está completo si a algún alimento le faltan los valores. */
function avisoSinValores(/** @type {number} */ sinValores) {
  if (sinValores === 0) return '';
  return `${sinValores} alimento${sinValores === 1 ? '' : 's'} sin kcal: el total no los cuenta.`;
}

/**
 * La lista de los registros del período, agrupada por día, debajo de los gráficos. En la vista
 * de día se ve abierta; en la de semana o mes, plegada.
 *
 * @param {Vista} vista
 * @param {import('./tipos.js').Registro[]} registros los del período, en orden
 * @param {Resumidores} resumir
 * @param {Acciones} acciones
 */
export function dibujarDetalle(vista, registros, resumir, acciones) {
  const detalles = /** @type {HTMLDetailsElement} */ ($('detalle-registros'));
  if (detalles.dataset.vista !== vista) {
    detalles.open = vista === 'día';
    detalles.dataset.vista = vista;
  }
  $('titulo-detalle').textContent = `Registros (${registros.length})`;
  const contenedor = $('lista-registros');
  if (registros.length === 0) {
    contenedor.replaceChildren(el('p', { class: 'vacio' }, vista === 'día' ? 'No hay nada anotado este día.' : 'No hay nada anotado en este período.'));
    return;
  }
  /** @type {HTMLElement[]} */
  const bloques = [];
  /** @type {HTMLElement | null} */
  let lista = null;
  let fechaActual = '';
  // En la vista de día, lo más nuevo arriba; en semana y mes, día por día.
  const ordenados = vista === 'día' ? [...registros].reverse() : registros;
  for (const registro of ordenados) {
    if (registro.fecha !== fechaActual) {
      fechaActual = registro.fecha;
      lista = el('ul', { class: 'lista' });
      if (vista !== 'día') bloques.push(el('h3', { class: 'titulo-dia' }, diaConNombre(fechaActual)));
      bloques.push(lista);
    }
    lista?.append(itemSegunClase(registro, resumir, acciones));
  }
  contenedor.replaceChildren(...bloques);
}

/** El item de la lista que corresponde a la clase del registro. */
function itemSegunClase(/** @type {import('./tipos.js').Registro} */ registro, /** @type {Resumidores} */ resumir, /** @type {Acciones} */ acciones) {
  if (registro.clase === 'ejercicio') return itemDeSesion(registro, resumir.sesion, acciones);
  if (registro.clase === 'tiempo') return itemDeTiempo(registro, acciones);
  if (registro.clase === 'comida') return itemDeComida(registro, resumir.comida, acciones);
  if (registro.clase === 'habito') return itemDeLista({ registro, titulo: registro.datos.habito, meta: 'Hábito', derecha: '✓ hecho', claseDerecha: '', acciones, editable: false });
  return itemDePlata(registro, acciones);
}

/**
 * Un registro de tiempo en la lista: en qué fue y los minutos.
 *
 * @param {import('./tipos.js').Registro} registro
 * @param {Acciones} acciones
 */
function itemDeTiempo(registro, acciones) {
  return itemDeLista({
    registro,
    titulo: registro.datos.que,
    meta: 'Tiempo',
    derecha: `${registro.datos.minutos} min`,
    claseDerecha: '',
    acciones,
  });
}

/**
 * Una comida en la lista: el momento, los alimentos y las kcal (si se conocen).
 *
 * @param {import('./tipos.js').Registro} registro
 * @param {(datos: any) => string} resumirComida
 * @param {Acciones} acciones
 */
function itemDeComida(registro, resumirComida, acciones) {
  // "almuerzo · milanesa x1, ensalada x0,5 · 650,4 kcal · detalle" → título "Almuerzo",
  // las kcal a la derecha y el resto en la línea chica.
  const [momento, ...resto] = resumirComida(registro.datos).split(' · ');
  const kcal = resto.find((parte) => parte.includes('kcal')) ?? '';
  return itemDeLista({
    registro,
    titulo: conMayuscula(momento),
    meta: resto.filter((parte) => parte !== kcal).join(' · '),
    derecha: kcal.replace(/ \(.*\)$/, ''), // "600 kcal (1 sin datos)" → "600 kcal"
    claseDerecha: '',
    acciones,
  });
}

/**
 * Un registro de plata en la lista: el detalle (o la categoría, si no hay detalle), la categoría
 * y el medio, y el monto con su signo.
 *
 * @param {import('./tipos.js').Registro} registro
 * @param {Acciones} acciones
 */
function itemDePlata(registro, acciones) {
  const { tipo, categoria, detalle, monto, moneda, medio } = registro.datos;
  const signo = tipo === 'ingreso' ? '+' : '−';
  return itemDeLista({
    registro,
    titulo: detalle || conMayuscula(categoria),
    meta: `${conMayuscula(categoria)} · ${medio}`,
    derecha: `${signo} ${formatearMonto(monto ?? 0, moneda)}`,
    claseDerecha: tipo,
    acciones,
  });
}

/**
 * Una sesión de deporte en la lista: "Correr", el resto de la línea y los minutos.
 *
 * @param {import('./tipos.js').Registro} registro
 * @param {(datos: import('./tipos.js').DatosEjercicio) => string} resumirSesion
 * @param {Acciones} acciones
 */
function itemDeSesion(registro, resumirSesion, acciones) {
  // "correr · 3,2 km · 32 min · 10:00 min/km" → título "Correr", el resto en la línea chica.
  const [actividad, ...resto] = resumirSesion(registro.datos).split(' · ');
  return itemDeLista({
    registro,
    titulo: conMayuscula(actividad),
    meta: resto.join(' · '),
    derecha: `${registro.datos.minutos} min`,
    claseDerecha: '',
    acciones,
  });
}

/**
 * Un registro de la lista: el título y una línea chica a la izquierda, un valor a la derecha.
 * Al tocarlo aparecen Editar y Borrar.
 *
 * @param {object} p
 * @param {import('./tipos.js').Registro} p.registro
 * @param {string} p.titulo
 * @param {string} p.meta
 * @param {string} p.derecha
 * @param {string} p.claseDerecha  "ingreso", "egreso" o "" (cambia el color)
 * @param {Acciones} p.acciones
 * @param {boolean} [p.editable] false en los hábitos: no hay nada que editar, sólo borrar
 */
function itemDeLista({ registro, titulo, meta, derecha, claseDerecha, acciones, editable = true }) {
  const resumen = el(
    'button',
    { type: 'button', 'aria-expanded': 'false' },
    el('span', {}, el('span', { class: 'detalle' }, titulo), el('span', { class: 'meta' }, meta)),
    el('span', { class: `monto ${claseDerecha}` }, derecha),
  );
  const editar = el('button', { type: 'button', class: 'boton-secundario' }, 'Editar');
  const borrar = el('button', { type: 'button', class: 'boton-secundario' }, 'Borrar');
  editar.addEventListener('click', () => acciones.alEditar(registro.id));
  borrar.addEventListener('click', () => acciones.alBorrar(registro.id));
  const botones = el('div', { class: 'acciones' }, ...(editable ? [editar] : []), borrar);
  botones.hidden = true;
  resumen.addEventListener('click', () => {
    botones.hidden = !botones.hidden;
    resumen.setAttribute('aria-expanded', String(!botones.hidden));
  });
  return el('li', { class: 'registro' }, resumen, botones);
}

// ---------- Configuración ----------

/**
 * Dibuja Semana | Día y la fecha de Copiar detalle (dentro de los ajustes).
 *
 * @param {'semana' | 'día'} periodo
 * @param {string} fecha "aaaa-mm-dd"
 * @param {(periodo: 'semana' | 'día') => void} alCambiarPeriodo
 */
export function dibujarPeriodoDetalle(periodo, fecha, alCambiarPeriodo) {
  dibujarOpciones($('opciones-periodo'), ['semana', 'día'], periodo, (valor) =>
    alCambiarPeriodo(/** @type {'semana' | 'día'} */ (valor)),
  );
  campo('fecha-detalle').value = fecha;
}

/** La fecha elegida en Copiar detalle ("aaaa-mm-dd", o '' si se borró). */
export function leerFechaDetalle() {
  return campo('fecha-detalle').value;
}

/**
 * @param {object} p
 * @param {string} p.desde "aaaa-mm-dd"
 * @param {string} p.hasta "aaaa-mm-dd"
 * @param {string} p.texto lo que se va a copiar, para "Ver el texto"
 * @param {string | null} p.ultimoRespaldo
 * @param {number} p.alimentosEnTabla cuántos alimentos tiene la tabla de comidas
 * @param {number} p.acentosRotos cuántos textos guardados tienen los acentos rotos
 */
export function dibujarConfiguracion({ desde, hasta, texto, ultimoRespaldo, alimentosEnTabla, acentosRotos }) {
  $('seccion-acentos').hidden = acentosRotos === 0;
  $('texto-acentos').textContent = `Hay ${acentosRotos} ${acentosRotos === 1 ? 'texto guardado' : 'textos guardados'} con los acentos rotos (como «comÃºn» en vez de «común»).`;
  $('estado-tabla').textContent =
    alimentosEnTabla > 0
      ? `Hay ${alimentosEnTabla} alimento${alimentosEnTabla === 1 ? '' : 's'} cargado${alimentosEnTabla === 1 ? '' : 's'}.`
      : 'No hay tabla cargada. Sin tabla, las kcal y los macros se escriben a mano (o quedan vacíos).';
  $('boton-borrar-tabla').hidden = alimentosEnTabla === 0;
  $('periodo-detalle').textContent =
    desde === hasta ? `Se copia el ${diaConNombre(desde)}.` : `Se copia del ${diaConNombre(desde)} al ${diaConNombre(hasta)}.`;
  $('texto-detalle').textContent = texto;
  $('ultimo-respaldo').textContent = ultimoRespaldo
    ? `Último respaldo: ${fechaLegible(ultimoRespaldo)}.`
    : 'Todavía no descargaste ningún respaldo.';
}

// ---------- Ajustes ----------

/**
 * Conecta el botón de arriba a la derecha con el panel de ajustes. El panel es un <dialog>: se
 * cierra con la ✕, con la tecla Atrás o Escape, o tocando afuera.
 *
 * @param {() => void} alAbrir se llama cada vez que se abre (para dibujarlo con los datos al día)
 */
export function conectarAjustes(alAbrir) {
  const panel = /** @type {HTMLDialogElement} */ ($('ajustes'));
  const boton = $('boton-ajustes');
  boton.addEventListener('click', () => {
    alAbrir();
    panel.showModal();
    boton.setAttribute('aria-expanded', 'true');
  });
  $('cerrar-ajustes').addEventListener('click', () => panel.close());
  panel.addEventListener('close', () => boton.setAttribute('aria-expanded', 'false'));
  // Un toque afuera del panel cae en el propio <dialog> (en su fondo): ahí se cierra.
  panel.addEventListener('click', (evento) => {
    const caja = panel.getBoundingClientRect();
    const { clientX: x, clientY: y } = /** @type {MouseEvent} */ (evento);
    if (evento.target === panel && (x < caja.left || x > caja.right || y < caja.top || y > caja.bottom)) panel.close();
  });
}

const NOMBRES_DE_LISTAS = /** @type {const} */ ([
  ['egreso', 'Categorías de egreso'],
  ['ingreso', 'Categorías de ingreso'],
  ['medios', 'Medios de pago'],
]);

/**
 * Las categorías y los medios en los ajustes: cada uno con su ✕ para quitarlo y un campo chico
 * para agregar.
 *
 * @param {import('./categorias.js').Listas} listas
 * @param {{alAgregar: (clave: keyof import('./categorias.js').Listas, texto: string) => string, alQuitar: (clave: keyof import('./categorias.js').Listas, nombre: string) => string}} acciones
 *   devuelven el error ('' si salió bien)
 */
export function dibujarListasEditables(listas, { alAgregar, alQuitar }) {
  $('listas-editables').replaceChildren(
    ...NOMBRES_DE_LISTAS.map(([clave, titulo]) => {
      const error = el('p', { class: 'error' });
      const chips = listas[clave].map((nombre) => {
        const quitar = el('button', { type: 'button', class: 'chip-quitar', 'aria-label': `Quitar ${nombre}` }, '✕');
        quitar.addEventListener('click', () => {
          error.textContent = alQuitar(clave, nombre);
        });
        return el('span', { class: 'chip' }, conMayuscula(nombre), quitar);
      });
      const entrada = /** @type {HTMLInputElement} */ (el('input', { type: 'text', placeholder: 'Agregar…', maxlength: '30', 'aria-label': `Agregar a ${titulo.toLowerCase()}` }));
      const formulario = el('form', { class: 'agregar-a-lista' }, entrada, el('button', { type: 'submit', 'aria-label': 'Agregar' }, '+'));
      formulario.addEventListener('submit', (evento) => {
        evento.preventDefault();
        error.textContent = alAgregar(clave, entrada.value);
        // Si salió bien, se vuelve a dibujar todo; el foco queda en el campo para seguir agregando.
        if (!error.textContent) /** @type {HTMLInputElement | null} */ (document.querySelector(`[aria-label="${entrada.getAttribute('aria-label')}"]`))?.focus();
      });
      return el('div', { class: 'grupo-objetivos' }, el('h3', {}, titulo), el('div', { class: 'chips' }, ...chips), formulario, error);
    }),
  );
}

const POR = { día: 'por día', semana: 'por semana', mes: 'por mes', año: 'por año' }; // año: no encabeza ningún grupo
const GRUPOS = { comidas: 'Comidas', deporte: 'Deporte', tiempo: 'Tiempo', plata: 'Plata' };

/**
 * Dibuja el formulario de objetivos, agrupado (Comidas por día, Deporte por semana…).
 *
 * @param {Record<string, number | null>} objetivos
 */
export function dibujarObjetivos(objetivos) {
  /** @type {Map<string, HTMLElement>} */
  const grupos = new Map();
  for (const o of OBJETIVOS) {
    if (!grupos.has(o.grupo)) {
      grupos.set(o.grupo, el('div', { class: 'grupo-objetivos' }, el('h3', {}, `${GRUPOS[o.grupo]} · ${POR[o.por]}`)));
    }
    const id = `objetivo-${o.clave}`;
    const entrada = /** @type {HTMLInputElement} */ (
      el('input', { id, type: 'text', inputmode: o.tipo === 'entero' ? 'numeric' : 'decimal', 'data-objetivo': o.clave, placeholder: '—' })
    );
    const valor = objetivos[o.clave];
    entrada.value = valor === null ? '' : o.tipo === 'monto' ? NUMERO_AR.format(valor) : String(valor).replace('.', ',');
    // Los km del año van en Deporte (por semana): su nombre ya dice el período.
    grupos.get(o.grupo)?.append(
      el('div', { class: 'objetivo' }, el('label', { for: id }, o.etiqueta), entrada, el('span', { class: 'unidad' }, o.unidad), el('p', { class: 'error', 'data-error': o.clave })),
    );
  }
  $('campos-objetivos').replaceChildren(...grupos.values());
}

/** Lo escrito en el formulario de objetivos: clave → texto. */
export function leerFormularioObjetivos() {
  /** @type {Record<string, string>} */
  const textos = {};
  for (const entrada of $('campos-objetivos').querySelectorAll('input[data-objetivo]')) {
    textos[/** @type {string} */ (/** @type {HTMLElement} */ (entrada).dataset.objetivo)] = /** @type {HTMLInputElement} */ (entrada).value;
  }
  return textos;
}

/**
 * Muestra los errores de los objetivos al lado de cada campo.
 *
 * @param {{campo: string, mensaje: string}[]} errores
 */
export function mostrarErroresObjetivos(errores) {
  const formulario = $('formulario-objetivos');
  for (const lugar of formulario.querySelectorAll('[data-error]')) lugar.textContent = '';
  for (const { campo: clave, mensaje } of errores) {
    const lugar = formulario.querySelector(`[data-error="${clave}"]`);
    if (lugar) lugar.textContent = mensaje;
  }
  /** @type {HTMLElement | null} */ (formulario.querySelector(`#objetivo-${errores[0]?.campo}`))?.focus();
}

// ---------- Pestañas y avisos ----------

/**
 * Muestra una pestaña y oculta las otras.
 *
 * @param {'anotar' | 'registros'} nombre
 */
export function mostrarPestana(nombre) {
  for (const seccion of document.querySelectorAll('.pestana')) {
    /** @type {HTMLElement} */ (seccion).hidden = /** @type {HTMLElement} */ (seccion).dataset.pestana !== nombre;
  }
  for (const boton of document.querySelectorAll('[data-ir]')) {
    if (/** @type {HTMLElement} */ (boton).dataset.ir === nombre) boton.setAttribute('aria-current', 'page');
    else boton.removeAttribute('aria-current');
  }
  window.scrollTo(0, 0);
}

/**
 * Muestra un aviso arriba. Se va solo a los 4 segundos, salvo que sea persistente.
 *
 * @param {string} texto
 * @param {object} [opciones]
 * @param {boolean} [opciones.error] en rojo
 * @param {boolean} [opciones.persistente] no se va solo
 * @param {{texto: string, alTocar: () => void}} [opciones.accion] un botón dentro del aviso
 * @returns {() => void} una función que cierra el aviso
 */
export function mostrarAviso(texto, { error = false, persistente = false, accion } = {}) {
  const aviso = el('div', { class: `aviso${error ? ' error-general' : ''}`, role: error ? 'alert' : 'status' }, el('span', {}, texto));
  const cerrar = () => aviso.remove();
  if (accion) {
    const boton = el('button', { type: 'button' }, accion.texto);
    boton.addEventListener('click', () => {
      cerrar();
      accion.alTocar();
    });
    aviso.append(boton);
  }
  $('avisos').append(aviso);
  if (!persistente) setTimeout(cerrar, 4000);
  return cerrar;
}
