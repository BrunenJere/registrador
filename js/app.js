// @ts-check

import { buscarAlimento, leerDecimal, leerTablaCSV, valoresPorPorciones } from './alimentos.js';
import { crearAlmacen, pedirPersistencia } from './almacen.js';
import { agregarALista, completarListas, conValor, quitarDeLista } from './categorias.js';
import { alimentosAnotados, resumenDeComida, totalesDeComida } from './comidas.js';
import { formatearRitmo, nombresDeEjercicios, resumenDeSesion, segundosPorKm, ultimaSesionDeFuerza } from './deporte.js';
import { completarPreferencias, csvDePlata, nombreDelCSV, textoDeDetalle, textoDeResumen } from './exportar.js';
import { hoyLocal, lunesDe, momentoLocal, periodoDe, sumarDias } from './fechas.js';
import { buscarGuardado, guardadosDe } from './guardados.js';
import { agregarHabito, buscarHecho, cambiarMeta, quitarHabito, resumenDeHabitos } from './habitos.js';
import { MODULOS, cambiarModulo, completarModulos, modulosUsados, opcionesDeAnotar, seVeLaClase } from './modulos.js';
import { leerEntero, leerMonto } from './numeros.js';
import { OBJETIVOS, completarObjetivos, leerObjetivo, metaDelPeriodo } from './objetivos.js';
import { pesosAnotados, resumenDePeso } from './peso.js';
import { diasEntre, repartoDeMacros, resumenDelAnio, resumenDelPeriodo } from './panel.js';
import { descargarArchivo, descargarRespaldo, importarRespaldo } from './respaldo.js';
import { agregarTarea, atrasadas, borrarTarea, cambiarTarea, pasarAHoy, resumenDeTareas, tareasDeLaSemana, tareasDelDia, tareasSinFecha, tildarTarea } from './tareas.js';
import { ultimoMedio } from './resumen.js';
import { leerTextoDeArchivo, repararAcentosEnDatos } from './textos.js';
import { resumenDeTiempo, temasDeTiempo } from './tiempo.js';
import { validarComida, validarEjercicio, validarFinanza, validarHabito, validarPeso, validarTiempo } from './validar.js';
import {
  agregarEjercicio,
  agregarItemComida,
  cargarEjercicios,
  conectarAjustes,
  conectarFormularioDeporte,
  conectarGuardados,
  conectarMenuClase,
  dibujarConfiguracion,
  dibujarCopiarDetalle,
  dibujarFormatoCopia,
  dibujarPeriodoCopia,
  dibujarCuandoTarea,
  dibujarDetalle,
  dibujarFormulario,
  dibujarFormularioComida,
  dibujarFormularioDeporte,
  dibujarFormularioPeso,
  dibujarFormularioTiempo,
  dibujarFranjaHabitos,
  dibujarGuardados,
  dibujarHabitosEditables,
  dibujarInterruptores,
  dibujarListasEditables,
  dibujarMenuClase,
  dibujarObjetivos,
  dibujarPanel,
  dibujarTareas,
  dibujarVistaRegistros,
  dibujarVistaTareas,
  diaCorto,
  elegirClase,
  leerFecha,
  leerFechaRegistros,
  leerFormulario,
  leerFormularioComida,
  leerFormularioDeporte,
  leerFormularioPeso,
  leerFormularioTarea,
  leerFormularioTiempo,
  mostrarAviso,
  mostrarBotonAnotar,
  mostrarBotonTareas,
  mostrarErrores,
  mostrarPestana,
  mostrarResultadoTarea,
  mostrarSeccionesDeModulos,
  pestanaActual,
  ponerFecha,
} from './pantalla.js';

// Arranque y conexiones: cada botón llama a la lógica y después se vuelve a dibujar.
// Es el único archivo que conoce a la vez la pantalla y los datos.

const almacen = crearAlmacen();

/** @typedef {'plata' | 'deporte' | 'tiempo' | 'comidas' | 'peso'} ClaseDeAnotar */

/** La clase guardada en el registro para cada opción del menú "Qué". */
const CLASE_DE_REGISTRO = { plata: 'finanza', deporte: 'ejercicio', tiempo: 'tiempo', comidas: 'comida', peso: 'peso' };

/** Estado que vive sólo mientras la app está abierta. */
const estado = {
  /** @type {ClaseDeAnotar | ''} qué formulario se ve en Anotar ('' si no hay ningún módulo para anotar prendido) */
  clase: 'plata',
  /** @type {string | null} el id del registro que se está editando, o null si es uno nuevo */
  editandoId: null,
  /** @type {string} la última actividad anotada, para dejarla elegida en el formulario */
  ultimaActividad: 'correr',
  /** @type {'día' | 'semana' | 'mes' | 'año'} qué se ve en Registros (y qué se copia en Copiar detalle) */
  vista: 'día',
  /** @type {'hoy' | 'semana' | 'sin fecha'} qué se ve en Tareas */
  vistaTareas: 'hoy',
  /** @type {string | null} el lunes de la semana que se mira en Tareas (null: la de hoy) */
  lunesTareas: null,
  /** @type {string | null} la tarea que se está cambiando */
  tareaAbierta: null,
};

/** Lee los registros; si están dañados, avisa y devuelve una lista vacía para no romper la app. */
function leerRegistros() {
  try {
    return almacen.leerTodos();
  } catch (error) {
    avisarError(error);
    return [];
  }
}

/** Lee los guardados; si están dañados, avisa y devuelve una lista vacía. */
function leerGuardados() {
  try {
    return almacen.leerGuardados();
  } catch (error) {
    avisarError(error);
    return [];
  }
}

/** Lee la tabla de alimentos; si está dañada, avisa y devuelve una lista vacía. */
function leerAlimentos() {
  try {
    return almacen.leerAlimentos();
  } catch (error) {
    avisarError(error);
    return [];
  }
}

/** La lista de hábitos; si está dañada, avisa y devuelve una lista vacía. */
function habitos() {
  try {
    return almacen.leerHabitos();
  } catch (error) {
    avisarError(error);
    return [];
  }
}

/** Las tareas (§19); si están dañadas, avisa y devuelve una lista vacía. */
function tareas() {
  try {
    return almacen.leerTareas();
  } catch (error) {
    avisarError(error);
    return [];
  }
}

/**
 * Qué módulos están prendidos (§19). Si nunca se eligieron, los de por defecto más los que ya tienen
 * datos (así, al llegar la versión con módulos, nadie pierde de vista lo que venía anotando).
 */
function modulos() {
  try {
    const guardados = almacen.leerModulos();
    // Lo que ya se usa decide los módulos que todavía no se eligieron (todos, si nunca se tocó nada).
    const usados = modulosUsados(
      { registros: leerRegistros(), objetivos: objetivos(), habitos: habitos(), alimentos: leerAlimentos().length, tareas: tareas().length },
      OBJETIVOS,
    );
    return completarModulos(guardados, usados);
  } catch (error) {
    avisarError(error);
    return completarModulos(null);
  }
}

/** Los registros que se ven: los de los módulos prendidos. Apagar un módulo no borra nada. */
function registrosQueSeVen() {
  const m = modulos();
  return leerRegistros().filter((r) => seVeLaClase(m, r.clase));
}

/** Muestra un error en rojo, sin que se vaya solo. */
function avisarError(/** @type {unknown} */ error) {
  const mensaje = error instanceof Error ? error.message : String(error);
  mostrarAviso(mensaje, { error: true, persistente: true, accion: { texto: 'Cerrar', alTocar: () => {} } });
}

/** 3.5 → "3,5", como se escribe en el formulario. null → "". */
function aTexto(/** @type {number | null | undefined} */ numero) {
  return numero === null || numero === undefined ? '' : String(numero).replace('.', ',');
}

/** El registro que se está editando, o null si se está anotando uno nuevo. */
function registroEditado() {
  return estado.editandoId ? (leerRegistros().find((r) => r.id === estado.editandoId) ?? null) : null;
}

/**
 * Un número opcional escrito a la argentina (km, kg): vacío es null. Si se escribió algo que no
 * se puede leer, da NaN, para que la validación lo marque en vez de tomarlo como vacío.
 */
function numeroOpcional(/** @type {string} */ texto) {
  return texto.trim() === '' ? null : (leerMonto(texto) ?? NaN);
}

/**
 * Un decimal opcional de una comida (porciones, kcal, macros): acepta 0 y coma o punto decimal.
 * Vacío es null; algo que no se puede leer, NaN.
 */
function decimalOpcional(/** @type {string} */ texto) {
  return texto.trim() === '' ? null : (leerDecimal(texto) ?? NaN);
}

// ---------- Qué se anota ----------

/** Deja los cuatro formularios vacíos (y sin edición en curso). */
function formulariosNuevos() {
  formularioNuevo();
  formularioDeporteNuevo();
  formularioTiempoNuevo();
  formularioComidaNuevo();
  formularioPesoNuevo();
}

/** Cambia el formulario que se ve. Si se estaba editando algo, se cancela la edición. */
function alCambiarClase(/** @type {ClaseDeAnotar} */ clase) {
  estado.clase = clase;
  if (estado.editandoId) {
    formulariosNuevos();
    ponerFecha(hoyLocal());
  }
  elegirClase(clase);
}

// ---------- Módulos (§19) ----------

/**
 * Anotar según los módulos prendidos: el menú sólo con los suyos, la franja de hábitos y, si no hay
 * nada para anotar ni hábitos, sin la pestaña Anotar.
 */
function aplicarModulos() {
  const m = modulos();
  const opciones = opcionesDeAnotar(m);
  dibujarMenuClase(opciones.map((valor) => ({ valor, nombre: MODULOS.find((x) => x.anotar === valor)?.nombre ?? valor })));
  if (!opciones.includes(estado.clase)) {
    estado.clase = /** @type {ClaseDeAnotar | ''} */ (opciones[0] ?? '');
    if (estado.editandoId) formulariosNuevos();
  }
  elegirClase(estado.clase);
  const hayAnotar = opciones.length > 0 || m.habitos;
  mostrarBotonAnotar(hayAnotar);
  mostrarBotonTareas(m.tareas);
  // Si la pestaña que se ve se apagó, se pasa a otra que esté.
  const actual = pestanaActual();
  if ((actual === 'anotar' && !hayAnotar) || (actual === 'tareas' && !m.tareas)) {
    mostrarPestana(hayAnotar ? 'anotar' : m.tareas ? 'tareas' : 'registros');
  }
  redibujarFranja();
}

/** Prender o apagar un módulo en Qué llevás. */
function alCambiarModulo(/** @type {string} */ clave, /** @type {boolean} */ prendido) {
  const { modulos: nuevos, error } = cambiarModulo(modulos(), clave, prendido);
  if (error) return error;
  try {
    almacen.guardarModulos(nuevos);
  } catch (e) {
    return e instanceof Error ? e.message : String(e);
  }
  redibujarModulosEnAjustes();
  aplicarModulos();
  refrescar();
  return '';
}

/** Los interruptores de Qué llevás y las secciones de los módulos prendidos. */
function redibujarModulosEnAjustes() {
  const m = modulos();
  dibujarInterruptores(MODULOS.map(({ clave, nombre }) => ({ clave, nombre, prendido: m[clave] })), alCambiarModulo);
  mostrarSeccionesDeModulos(m);
}

// ---------- Tareas (§19) ----------

/**
 * "Cuándo" va en el menú como texto: "dia:2026-12-14", "semana:2026-12-14", "sin fecha" u "otro"
 * (el día del campo de fecha). Esto lo traduce a lo que entiende tareas.js.
 *
 * @param {string} valor
 * @param {string} otroDia
 * @returns {{cuando: import('./tareas.js').Cuando, fecha: string | null}}
 */
function lugarDeTarea(valor, otroDia) {
  if (valor === 'otro') return { cuando: 'dia', fecha: otroDia };
  const [cuando, fecha] = valor.split(':');
  if (cuando === 'dia' || cuando === 'semana') return { cuando, fecha };
  return { cuando: 'sin fecha', fecha: null };
}

/** Las opciones de cuándo que valen en cualquier vista. */
function cuandosComunes(/** @type {string} */ hoy) {
  return [
    { valor: `dia:${hoy}`, nombre: 'Hoy' },
    { valor: `dia:${sumarDias(hoy, 1)}`, nombre: 'Mañana' },
    { valor: `semana:${lunesDe(hoy)}`, nombre: 'Esta semana' },
    { valor: 'sin fecha', nombre: 'Sin fecha' },
  ];
}

/** El lunes de la semana que se mira en Tareas. */
const lunesDeTareas = () => estado.lunesTareas ?? lunesDe(hoyLocal());

/**
 * El menú de cuándo para agregar: por defecto, lo que se está mirando. En Semana, cada día de esa
 * semana. Se arma al cambiar de vista (no al agregar: si elegiste "Mañana", queda para la siguiente).
 */
function dibujarCuandoDeLaVista() {
  const hoy = hoyLocal();
  if (estado.vistaTareas === 'semana') {
    const lunes = lunesDeTareas();
    const dias = Array.from({ length: 7 }, (_, i) => sumarDias(lunes, i));
    dibujarCuandoTarea(
      [
        { valor: `semana:${lunes}`, nombre: 'La semana' },
        ...dias.map((f) => ({ valor: `dia:${f}`, nombre: f === hoy ? `${diaCorto(f)} (hoy)` : diaCorto(f) })),
        { valor: 'sin fecha', nombre: 'Sin fecha' },
      ],
      `semana:${lunes}`,
    );
  } else {
    dibujarCuandoTarea(cuandosComunes(hoy), estado.vistaTareas === 'hoy' ? `dia:${hoy}` : 'sin fecha');
  }
}

/** Vuelve a dibujar la lista de tareas con lo guardado. */
function redibujarTareas() {
  const hoy = hoyLocal();
  const lista = tareas();
  const lunes = lunesDeTareas();
  dibujarTareas(
    {
      vista: estado.vistaTareas,
      hoy,
      lunes,
      atrasadas: atrasadas(lista, hoy),
      delDia: tareasDelDia(lista, hoy),
      deLaSemana: tareasDeLaSemana(lista, estado.vistaTareas === 'semana' ? lunes : hoy),
      dias: Array.from({ length: 7 }, (_, i) => {
        const fecha = sumarDias(lunes, i);
        return { fecha, tareas: tareasDelDia(lista, fecha) };
      }),
      bandeja: tareasSinFecha(lista, hoy),
      abierta: estado.tareaAbierta,
      opcionesDeCambio: [...cuandosComunes(hoy), { valor: 'otro', nombre: 'Otro día…' }],
    },
    {
      alTildar: (id) => guardarTareas(tildarTarea(tareas(), id, hoyLocal())),
      alAbrir: (id) => {
        estado.tareaAbierta = id;
        redibujarTareas();
      },
      alCambiar: alCambiarTarea,
      alBorrar: alBorrarTarea,
      alPasarAHoy,
    },
  );
}

/**
 * Guarda la lista entera de tareas y vuelve a dibujar.
 *
 * @param {import('./tareas.js').Tarea[]} lista
 * @returns {boolean} si se guardó
 */
function guardarTareas(lista) {
  try {
    almacen.guardarTareas(lista);
  } catch (error) {
    avisarError(error);
    return false;
  }
  redibujarTareas();
  return true;
}

/** Si una tarea en ese lugar se ve en la vista actual (si no, se avisa dónde quedó). */
function seVeEnLaVista(/** @type {{cuando: string, fecha: string | null}} */ lugar) {
  const hoy = hoyLocal();
  if (estado.vistaTareas === 'sin fecha') return lugar.cuando === 'sin fecha';
  if (estado.vistaTareas === 'hoy') return (lugar.cuando === 'dia' && lugar.fecha === hoy) || (lugar.cuando === 'semana' && lugar.fecha === lunesDe(hoy));
  return lugar.fecha !== null && lunesDe(lugar.fecha) === lunesDeTareas();
}

/** Agregar: Enter o "+". El campo queda vacío y con el foco, listo para la siguiente. */
function alAgregarTarea(/** @type {SubmitEvent} */ evento) {
  evento.preventDefault();
  const { texto, cuando } = leerFormularioTarea();
  const lugar = lugarDeTarea(cuando, '');
  const { tareas: nuevas, error } = agregarTarea(tareas(), { texto, ...lugar }, momentoLocal());
  if (error) return mostrarResultadoTarea(error);
  if (!guardarTareas(nuevas)) return;
  mostrarResultadoTarea('');
  if (!seVeEnLaVista(lugar)) {
    const donde = lugar.cuando === 'sin fecha' ? 'sin fecha' : lugar.cuando === 'semana' ? `para la semana del ${diaCorto(/** @type {string} */ (lugar.fecha))}` : `para el ${diaCorto(/** @type {string} */ (lugar.fecha))}`;
    mostrarAviso(`Agregada ${donde}.`);
  }
}

/**
 * Guardar el cambio de una tarea abierta.
 *
 * @param {string} id
 * @param {string} texto
 * @param {string} cuando
 * @param {string} otroDia
 * @returns {string} el error, o ''
 */
function alCambiarTarea(id, texto, cuando, otroDia) {
  const { tareas: nuevas, error } = cambiarTarea(tareas(), id, { texto, ...lugarDeTarea(cuando, otroDia) });
  if (error) return error;
  estado.tareaAbierta = null;
  guardarTareas(nuevas);
  return '';
}

/** Borrar una tarea, preguntando antes. */
function alBorrarTarea(/** @type {string} */ id) {
  const tarea = tareas().find((t) => t.id === id);
  if (!tarea || !confirm(`¿Borrar «${tarea.texto}»?`)) return;
  estado.tareaAbierta = null;
  guardarTareas(borrarTarea(tareas(), id));
}

/** "Pasar todas a hoy": las atrasadas pasan al día de hoy. */
function alPasarAHoy() {
  const hoy = hoyLocal();
  const cuantas = atrasadas(tareas(), hoy).length;
  if (guardarTareas(pasarAHoy(tareas(), hoy))) mostrarAviso(cuantas === 1 ? 'Pasó a hoy.' : `${cuantas} pasaron a hoy.`);
}

/** Hoy | Semana | Sin fecha. */
function alCambiarVistaTareas(/** @type {'hoy' | 'semana' | 'sin fecha'} */ vista) {
  estado.vistaTareas = vista;
  estado.tareaAbierta = null;
  dibujarCuandoDeLaVista();
  redibujarTareas();
}

/** Las flechas de la semana: −1 la anterior, +1 la siguiente. */
function alMoverSemana(/** @type {number} */ cuantas) {
  estado.lunesTareas = sumarDias(lunesDeTareas(), 7 * cuantas);
  estado.tareaAbierta = null;
  dibujarCuandoDeLaVista();
  redibujarTareas();
}

// ---------- Hábitos (§18) ----------

/** La franja de hábitos arriba de Anotar, con lo hecho en la fecha de arriba. Con Hábitos apagado, no aparece. */
function redibujarFranja() {
  const fecha = leerFecha() || hoyLocal();
  const registros = leerRegistros();
  const lista = modulos().habitos ? habitos() : [];
  dibujarFranjaHabitos(
    lista.map((h) => ({ nombre: h.nombre, hecho: Boolean(buscarHecho(registros, h.nombre, fecha)) })),
    alTocarHabito,
  );
}

/** Un toque en un hábito: si ese día estaba hecho, lo desmarca (borra el registro); si no, lo marca. */
function alTocarHabito(/** @type {string} */ nombre) {
  const fecha = leerFecha();
  const registros = leerRegistros();
  const hecho = buscarHecho(registros, nombre, fecha);
  try {
    if (hecho) {
      almacen.borrar(hecho.id);
    } else {
      const registro = { fecha, datos: { habito: nombre } };
      const errores = validarHabito(registro, hoyLocal(), habitos(), registros);
      if (errores.length > 0) return avisarError(new Error(errores[0].mensaje));
      almacen.agregar({ clase: 'habito', ...registro });
    }
  } catch (error) {
    avisarError(error);
  }
  refrescar();
}

// ---------- Plata ----------

/** Las categorías y los medios de los ajustes (o los de por defecto si nunca se cambiaron). */
function listas() {
  try {
    return completarListas(almacen.leerListas());
  } catch (error) {
    avisarError(error);
    return completarListas(null);
  }
}

/**
 * Las listas para el formulario de plata. Al editar un registro viejo, su categoría y su medio se
 * suman aunque ya no estén en los ajustes, para poder guardarlo sin cambiarlos.
 *
 * @param {import('./tipos.js').Registro | null} original
 */
function listasDelFormulario(original) {
  const l = listas();
  if (!original || original.clase !== 'finanza') return l;
  const { tipo, categoria, medio } = original.datos;
  return {
    egreso: tipo === 'egreso' ? conValor(l.egreso, categoria) : l.egreso,
    ingreso: tipo === 'ingreso' ? conValor(l.ingreso, categoria) : l.ingreso,
    medios: conValor(l.medios, medio),
  };
}

/** Deja el formulario de plata listo para anotar uno nuevo. */
function formularioNuevo() {
  estado.editandoId = null;
  const l = listas();
  // El medio del último registro, si todavía está en la lista; si no, el primero.
  const ultimo = ultimoMedio(leerRegistros());
  const medio = l.medios.includes(ultimo) ? ultimo : l.medios[0];
  dibujarFormulario({ tipo: 'egreso', categoria: '', medio, monto: '', detalle: '', editando: false, listas: l });
}

/** Guardar plata: convertir el monto, validar y, si no hay errores, agregar o editar. */
function alGuardar(/** @type {SubmitEvent} */ evento) {
  evento.preventDefault(); // que el formulario no recargue la página
  const { montoTexto, datos } = leerFormulario();
  const original = registroEditado();
  const registro = {
    fecha: leerFecha(),
    datos: {
      ...datos,
      monto: leerMonto(montoTexto),
      moneda: 'ARS', // desde el 14/11/2026 todo se anota en pesos
      proyecto: original?.datos.proyecto ?? '', // ya no se pregunta; al editar, se conserva
    },
  };
  const errores = validarFinanza(registro, hoyLocal(), listasDelFormulario(original));
  if (errores.length > 0) return mostrarErrores(errores, 'formulario');
  if (guardar('finanza', registro)) formularioNuevo();
}

// ---------- Deporte ----------

/** Los datos de deporte como texto, para el formulario (de un registro o de un guardado). */
function deporteATexto(/** @type {any} */ datos) {
  return {
    actividad: datos.actividad,
    km: aTexto(datos.km),
    minutos: String(datos.minutos ?? ''),
    detalle: datos.detalle ?? '',
    ejercicios: (datos.ejercicios ?? []).map((/** @type {import('./tipos.js').Ejercicio} */ e) => ({
      nombre: e.nombre,
      series: String(e.series ?? ''),
      repeticiones: String(e.repeticiones ?? ''),
      kg: aTexto(e.kg),
    })),
  };
}

/** Deja el formulario de deporte listo para anotar una sesión nueva. */
function formularioDeporteNuevo() {
  estado.editandoId = null;
  dibujarFormularioDeporte(
    { actividad: estado.ultimaActividad, km: '', minutos: '', detalle: '', ejercicios: [], nombres: nombresDeEjercicios(leerRegistros()), editando: false },
    textoDeRitmo,
  );
  redibujarGuardados('deporte');
}

/** El ritmo mientras se escribe: "Ritmo: 10:00 min/km", o '' si todavía no se puede calcular. */
function textoDeRitmo(/** @type {string} */ kmTexto, /** @type {string} */ minutosTexto) {
  const km = leerMonto(kmTexto);
  const minutos = leerEntero(minutosTexto);
  if (km === null || !minutos) return '';
  const segundos = segundosPorKm(minutos, km);
  return segundos === null ? '' : `Ritmo: ${formatearRitmo(segundos)}`;
}

/** Los datos de deporte del formulario, ya convertidos (para guardar o para un guardado). */
function datosDeDeporte() {
  const f = leerFormularioDeporte();
  const esFuerza = f.actividad === 'fuerza';
  return {
    actividad: f.actividad,
    minutos: leerEntero(f.minutosTexto),
    km: esFuerza ? null : numeroOpcional(f.kmTexto),
    detalle: f.detalle,
    ejercicios: esFuerza
      ? f.ejercicios.map((e) => ({
          nombre: e.nombre,
          series: leerEntero(e.series),
          repeticiones: leerEntero(e.repeticiones),
          kg: numeroOpcional(e.kg),
        }))
      : [],
  };
}

/** Guardar deporte: convertir los números, validar y, si no hay errores, agregar o editar. */
function alGuardarDeporte(/** @type {SubmitEvent} */ evento) {
  evento.preventDefault();
  const original = registroEditado();
  const datos = { ...datosDeDeporte(), nota: original?.datos.nota ?? '' }; // la nota ya no se pregunta; al editar, se conserva
  const registro = { fecha: leerFecha(), datos };
  const errores = validarEjercicio(registro);
  if (errores.length > 0) return mostrarErrores(errores, 'formulario-deporte');
  estado.ultimaActividad = datos.actividad;
  if (guardar('ejercicio', registro)) formularioDeporteNuevo();
}

/** Repetir la última sesión: copia los ejercicios de la última fuerza al formulario. */
function alRepetir() {
  const ejercicios = ultimaSesionDeFuerza(leerRegistros());
  if (ejercicios.length === 0) {
    mostrarAviso('Todavía no hay una sesión de fuerza con ejercicios para repetir.');
    return;
  }
  cargarEjercicios(deporteATexto({ ejercicios }).ejercicios);
}

// ---------- Tiempo ----------

/** Deja el formulario de tiempo listo para anotar uno nuevo. */
function formularioTiempoNuevo() {
  estado.editandoId = null;
  dibujarFormularioTiempo({ minutos: '', que: '', temas: temasDeTiempo(leerRegistros()), editando: false });
}

/** Guardar tiempo: validar y, si no hay errores, agregar o editar. */
function alGuardarTiempo(/** @type {SubmitEvent} */ evento) {
  evento.preventDefault();
  const f = leerFormularioTiempo();
  const registro = { fecha: leerFecha(), datos: { minutos: leerEntero(f.minutosTexto), que: f.que } };
  const errores = validarTiempo(registro);
  if (errores.length > 0) return mostrarErrores(errores, 'formulario-tiempo');
  if (guardar('tiempo', registro)) formularioTiempoNuevo();
}

// ---------- Peso (§19) ----------

/** El último peso anotado, para tenerlo a la vista en el formulario. */
const ultimoPeso = () => pesosAnotados(leerRegistros()).at(-1) ?? null;

/** Deja el formulario de peso listo para anotar uno nuevo. */
function formularioPesoNuevo() {
  estado.editandoId = null;
  dibujarFormularioPeso({ kg: '', ultimo: ultimoPeso(), editando: false });
}

/** Guardar peso: uno por día; validar y, si no hay errores, agregar o editar. */
function alGuardarPeso(/** @type {SubmitEvent} */ evento) {
  evento.preventDefault();
  // Con coma o con punto decimal: "72,5" y "72.5" son lo mismo (un peso no lleva separador de miles).
  const registro = { fecha: leerFecha(), datos: { kg: decimalOpcional(leerFormularioPeso().kgTexto) } };
  const errores = validarPeso(registro, hoyLocal(), leerRegistros(), estado.editandoId);
  if (errores.length > 0) return mostrarErrores(errores, 'formulario-peso');
  if (guardar('peso', registro)) formularioPesoNuevo();
}

// ---------- Comidas ----------

/** Los datos de una comida como texto, para el formulario (de un registro o de un guardado). */
function comidaATexto(/** @type {any} */ datos) {
  return {
    momento: datos.momento,
    detalle: datos.detalle ?? '',
    items: (datos.items ?? []).map((/** @type {any} */ i) => ({
      alimento: i.alimento,
      porciones: aTexto(i.porciones),
      kcal: aTexto(i.kcal),
      proteinas: aTexto(i.proteinas),
      carbohidratos: aTexto(i.carbohidratos),
      grasas: aTexto(i.grasas),
    })),
  };
}

/** Los items de una comida, ya convertidos de texto a números. */
function itemsDeTexto(/** @type {import('./pantalla.js').ItemTexto[]} */ items) {
  return items.map((i) => ({
    alimento: i.alimento,
    porciones: decimalOpcional(i.porciones),
    kcal: decimalOpcional(i.kcal),
    proteinas: decimalOpcional(i.proteinas),
    carbohidratos: decimalOpcional(i.carbohidratos),
    grasas: decimalOpcional(i.grasas),
  }));
}

/** Lo que el formulario de comidas necesita para ayudar: la tabla y los totales. */
const ayudaComidas = {
  /** Si el alimento está en la tabla, sus valores para esas porciones (como texto). */
  buscarEnTabla(/** @type {string} */ alimento, /** @type {string} */ porcionesTexto) {
    const encontrado = buscarAlimento(leerAlimentos(), alimento);
    const porciones = leerDecimal(porcionesTexto);
    if (!encontrado || porciones === null) return null;
    const v = valoresPorPorciones(encontrado, porciones);
    return {
      valores: { kcal: aTexto(v.kcal), proteinas: aTexto(v.proteinas), carbohidratos: aTexto(v.carbohidratos), grasas: aTexto(v.grasas) },
      porcion: encontrado.porcion,
    };
  },
  /** La línea de totales de la comida, mientras se escribe. */
  totalDeItems(/** @type {import('./pantalla.js').ItemTexto[]} */ items) {
    const conNumeros = itemsDeTexto(items).map((i) => ({
      ...i,
      // lo que todavía no se puede leer cuenta como vacío en el total (la validación lo marca al guardar)
      kcal: Number.isFinite(i.kcal) ? i.kcal : null,
      proteinas: Number.isFinite(i.proteinas) ? i.proteinas : null,
      carbohidratos: Number.isFinite(i.carbohidratos) ? i.carbohidratos : null,
      grasas: Number.isFinite(i.grasas) ? i.grasas : null,
    }));
    if (conNumeros.length === 0) return '';
    const t = totalesDeComida(conNumeros);
    const f = (/** @type {number} */ n) => new Intl.NumberFormat('es-AR', { maximumFractionDigits: 1 }).format(n);
    const faltan = t.sinValores > 0 ? ` (${t.sinValores} sin kcal)` : '';
    return `Total: ${f(t.kcal)} kcal · P ${f(t.proteinas)} g · C ${f(t.carbohidratos)} g · G ${f(t.grasas)} g${faltan}`;
  },
};

/** Los alimentos para sugerir: los de la tabla y los ya anotados, sin repetir. */
function alimentosParaSugerir() {
  const nombres = new Map();
  for (const nombre of [...leerAlimentos().map((a) => a.alimento), ...alimentosAnotados(leerRegistros())]) {
    nombres.set(nombre.toLowerCase(), nombre);
  }
  return [...nombres.values()].sort((a, b) => a.localeCompare(b, 'es'));
}

/** Deja el formulario de comidas listo para anotar una nueva, con un alimento vacío. */
function formularioComidaNuevo() {
  estado.editandoId = null;
  dibujarFormularioComida(
    {
      momento: '',
      items: [{ alimento: '', porciones: '1', kcal: '', proteinas: '', carbohidratos: '', grasas: '' }],
      detalle: '',
      alimentos: alimentosParaSugerir(),
      editando: false,
    },
    ayudaComidas,
  );
  redibujarGuardados('comidas');
}

/** Los datos de la comida del formulario, ya convertidos. */
function datosDeComida() {
  const f = leerFormularioComida();
  return { momento: f.momento, items: itemsDeTexto(f.items), detalle: f.detalle };
}

/** Guardar comida: validar y, si no hay errores, agregar o editar. */
function alGuardarComida(/** @type {SubmitEvent} */ evento) {
  evento.preventDefault();
  const registro = { fecha: leerFecha(), datos: datosDeComida() };
  const errores = validarComida(registro);
  if (errores.length > 0) return mostrarErrores(errores, 'formulario-comidas');
  if (guardar('comida', registro)) formularioComidaNuevo();
}

// ---------- Guardados (deporte y comidas) ----------

/** @typedef {'deporte' | 'comidas'} DondeGuardados */

/** Vuelve a llenar el menú de guardados de un formulario. */
function redibujarGuardados(/** @type {DondeGuardados} */ donde, elegido = '') {
  dibujarGuardados(donde, guardadosDe(leerGuardados(), CLASE_DE_REGISTRO[donde]), elegido);
}

/** Elegir un guardado: completa el formulario. No guarda nada. */
function alElegirGuardado(/** @type {DondeGuardados} */ donde, /** @type {string} */ id) {
  const guardado = leerGuardados().find((g) => g.id === id);
  if (!guardado) return;
  if (donde === 'deporte') {
    dibujarFormularioDeporte(
      { ...deporteATexto(guardado.datos), nombres: nombresDeEjercicios(leerRegistros()), editando: estado.editandoId !== null },
      textoDeRitmo,
    );
  } else {
    dibujarFormularioComida(
      { ...comidaATexto(guardado.datos), alimentos: alimentosParaSugerir(), editando: estado.editandoId !== null },
      ayudaComidas,
    );
  }
  redibujarGuardados(donde, id);
  mostrarAviso(`Se completó con «${guardado.nombre}». Revisá y tocá Guardar.`);
}

/**
 * Guardar como…: guarda lo que está en el formulario con un nombre. Pasa por la misma validación
 * que un registro (con la fecha de hoy, que no se guarda), así un guardado nunca queda a medias.
 */
function alGuardarComo(/** @type {DondeGuardados} */ donde) {
  const esDeporte = donde === 'deporte';
  const datos = esDeporte ? datosDeDeporte() : datosDeComida();
  const errores = esDeporte ? validarEjercicio({ fecha: hoyLocal(), datos: { ...datos, nota: '' } }) : validarComida({ fecha: hoyLocal(), datos });
  if (errores.length > 0) {
    mostrarErrores(errores, esDeporte ? 'formulario-deporte' : 'formulario-comidas');
    mostrarAviso('Completá el formulario antes de guardarlo.');
    return;
  }
  const nombre = prompt(esDeporte ? 'Nombre del guardado (por ejemplo, Run easy):' : 'Nombre del guardado (por ejemplo, Desayuno de siempre):');
  if (!nombre || !nombre.trim()) return;
  const clase = CLASE_DE_REGISTRO[donde];
  if (buscarGuardado(leerGuardados(), clase, nombre) && !confirm(`Ya hay un guardado «${nombre.trim()}». ¿Reemplazarlo?`)) return;
  try {
    const guardado = almacen.agregarGuardado({ clase, nombre, datos });
    redibujarGuardados(donde, guardado.id);
    mostrarAviso(`Guardado como «${guardado.nombre}».`);
  } catch (error) {
    avisarError(error);
  }
}

/** Borrar un guardado (no toca los registros que se anotaron con él). */
function alBorrarGuardado(/** @type {DondeGuardados} */ donde, /** @type {string} */ id) {
  const guardado = leerGuardados().find((g) => g.id === id);
  if (!guardado || !confirm(`¿Borrar el guardado «${guardado.nombre}»? Lo ya anotado no cambia.`)) return;
  try {
    almacen.borrarGuardado(id);
    redibujarGuardados(donde);
  } catch (error) {
    avisarError(error);
  }
}

// ---------- Guardar, editar y borrar (todas las clases) ----------

/**
 * Agrega o edita un registro ya validado y vuelve a dibujar.
 *
 * @param {string} clase "finanza", "ejercicio", "tiempo" o "comida"
 * @param {{fecha: string, datos: object}} registro
 * @returns {boolean} true si se guardó (si no, el formulario queda como está para no perder lo escrito)
 */
function guardar(clase, registro) {
  let guardado = false;
  try {
    if (estado.editandoId) {
      almacen.editar(estado.editandoId, registro);
      mostrarAviso('Cambios guardados.');
      ponerFecha(hoyLocal()); // terminada la edición, la fecha vuelve a hoy
      mostrarPestana('registros');
    } else {
      // La fecha queda como está: si estás cargando varias cosas de ayer, no hay que volver a
      // elegirla cada vez. Al abrir la app vuelve a hoy.
      almacen.agregar({ clase, ...registro });
      mostrarAviso('Guardado.');
    }
    guardado = true;
  } catch (error) {
    avisarError(error);
  }
  refrescar();
  return guardado;
}

/** Editar: carga el registro en su formulario, con su fecha arriba, y va a Anotar. */
function alEditar(/** @type {string} */ id) {
  const registro = leerRegistros().find((r) => r.id === id);
  // Un hábito no se edita: se marca o se desmarca (la lista no muestra Editar).
  if (!registro || registro.clase === 'habito') return;
  const { datos } = registro;

  if (registro.clase === 'ejercicio') {
    estado.clase = 'deporte';
    dibujarFormularioDeporte({ ...deporteATexto(datos), nombres: nombresDeEjercicios(leerRegistros()), editando: true }, textoDeRitmo);
  } else if (registro.clase === 'tiempo') {
    estado.clase = 'tiempo';
    dibujarFormularioTiempo({ minutos: String(datos.minutos ?? ''), que: datos.que, temas: temasDeTiempo(leerRegistros()), editando: true });
  } else if (registro.clase === 'comida') {
    estado.clase = 'comidas';
    dibujarFormularioComida({ ...comidaATexto(datos), alimentos: alimentosParaSugerir(), editando: true }, ayudaComidas);
  } else if (registro.clase === 'peso') {
    estado.clase = 'peso';
    dibujarFormularioPeso({ kg: aTexto(datos.kg), ultimo: ultimoPeso(), editando: true });
  } else {
    estado.clase = 'plata';
    dibujarFormulario({
      tipo: datos.tipo,
      categoria: datos.categoria,
      medio: datos.medio,
      monto: aTexto(datos.monto), // 3500.5 → "3500,5", como lo lee leerMonto
      detalle: datos.detalle,
      editando: true,
      listas: listasDelFormulario(registro),
    });
  }
  elegirClase(estado.clase);
  ponerFecha(registro.fecha);
  // Se marca después de dibujar, porque dibujar un formulario nuevo deja editandoId en null.
  estado.editandoId = id;
  mostrarPestana('anotar');
  redibujarFranja(); // la fecha de arriba cambió
}

/** Cancelar una edición: vuelve a Registros con los formularios vacíos y la fecha de hoy. */
function alCancelar() {
  formulariosNuevos();
  ponerFecha(hoyLocal());
  mostrarPestana('registros');
  redibujarFranja();
}

/** Cómo se nombra un registro en la pregunta de Borrar. */
function nombreDe(/** @type {import('./tipos.js').Registro} */ registro) {
  if (registro.clase === 'ejercicio') return resumenDeSesion(registro.datos, { corto: true });
  if (registro.clase === 'tiempo') return resumenDeTiempo(registro.datos);
  if (registro.clase === 'comida') return resumenDeComida(registro.datos);
  if (registro.clase === 'habito') return `${registro.datos.habito} (hecho)`;
  if (registro.clase === 'peso') return `peso de ${aTexto(registro.datos.kg)} kg`;
  return registro.datos.detalle || registro.datos.categoria;
}

/** Borrar: pide confirmación y lo saca. */
function alBorrar(/** @type {string} */ id) {
  const registro = leerRegistros().find((r) => r.id === id);
  if (!registro || !confirm(`¿Borrar «${nombreDe(registro)}»?`)) return;
  try {
    almacen.borrar(id);
  } catch (error) {
    avisarError(error);
  }
  refrescar();
}

// ---------- Configuración ----------

/** El formato de Copiar detalle guardado (§21): resumen, si nunca se eligió. */
function preferencias() {
  try {
    return completarPreferencias(almacen.leerPreferencias());
  } catch (error) {
    avisarError(error);
    return completarPreferencias(null);
  }
}

/** Elegir el formato de Copiar detalle en los ajustes: se guarda al tocarlo. */
function alCambiarFormatoCopia(/** @type {string} */ formato) {
  try {
    almacen.guardarPreferencias(completarPreferencias({ ...preferencias(), formatoCopia: formato }));
  } catch (error) {
    avisarError(error);
  }
  refrescar();
}

/**
 * El texto de Copiar detalle, en el formato elegido, de lo que se mira en Registros.
 *
 * @param {ReturnType<typeof datosDelPanel>} datos
 */
function textoDeCopia(datos) {
  if (preferencias().formatoCopia === 'resumen') return textoDeResumen(datos);
  return textoDeDetalle(registrosQueSeVen(), datos.desde, datos.hasta, momentoLocal(), modulos().tareas ? tareas() : []);
}

/** Copiar detalle: copia lo del período que se mira, de los módulos prendidos. */
async function alCopiar() {
  const texto = textoDeCopia(datosDelPanel());
  try {
    await navigator.clipboard.writeText(texto);
    mostrarAviso('Copiado.');
  } catch {
    avisarError(new Error('No se pudo copiar. Abrí «Ver el texto» y copialo a mano.'));
  }
}

/** Descargar respaldo (registros, guardados y tabla) y anotar la fecha. */
function alDescargar() {
  try {
    descargarRespaldo(almacen.leerTodos(), {
      guardados: almacen.leerGuardados(),
      alimentos: almacen.leerAlimentos(),
      objetivos: almacen.leerObjetivos(),
      listas: almacen.leerListas(),
      habitos: almacen.leerHabitos(),
      modulos: almacen.leerModulos(),
      tareas: almacen.leerTareas(),
      preferencias: almacen.leerPreferencias(),
    });
    almacen.guardarUltimoRespaldo();
  } catch (error) {
    avisarError(error);
  }
  refrescar();
  refrescarAjustes();
}

/** Descargar toda la plata en CSV, para una hoja de cálculo (§21). */
function alDescargarCSV() {
  const plata = leerRegistros().filter((r) => r.clase === 'finanza' && !r.anulado);
  if (plata.length === 0) {
    avisarError(new Error('Todavía no hay plata anotada.'));
    return;
  }
  // La marca BOM al principio hace que Excel lea bien los acentos.
  descargarArchivo('\uFEFF' + csvDePlata(plata), nombreDelCSV(momentoLocal()), 'text/csv');
}

/** Importar respaldo: une el archivo elegido con lo guardado. */
async function alImportar(/** @type {Event} */ evento) {
  const entrada = /** @type {HTMLInputElement} */ (evento.target);
  const archivo = entrada.files?.[0];
  entrada.value = ''; // para poder elegir el mismo archivo otra vez
  if (!archivo) return;
  try {
    const r = await importarRespaldo(archivo, almacen);
    const extras = [r.guardados > 0 ? `${r.guardados} guardados` : '', r.tabla ? 'la tabla de comidas' : '', r.objetivos ? 'los objetivos' : '', r.listas ? 'las categorías y los medios' : '', r.habitos ? 'los hábitos' : '', r.modulos ? 'los módulos' : '', r.preferencias ? 'el formato de copia' : '', r.tareas > 0 ? `${r.tareas} ${r.tareas === 1 ? 'tarea' : 'tareas'}` : ''].filter(Boolean);
    mostrarAviso(
      `Importado: ${r.agregados} nuevos, ${r.actualizados} actualizados, ${r.sin_cambios} sin cambios` +
        (extras.length > 0 ? `, y ${extras.join(' y ')}.` : '.'),
    );
    formulariosNuevos();
    aplicarModulos();
    redibujarModulosEnAjustes();
  } catch (error) {
    avisarError(error);
  }
  refrescar();
  refrescarAjustes();
}

/** Cargar la tabla de comidas desde un CSV. Si tiene errores, no se carga nada. */
async function alCargarTabla(/** @type {Event} */ evento) {
  const entrada = /** @type {HTMLInputElement} */ (evento.target);
  const archivo = entrada.files?.[0];
  entrada.value = '';
  if (!archivo) return;
  // Se lee en cualquier codificación: el CSV que guarda Excel en Windows no es UTF-8.
  const { alimentos, errores } = leerTablaCSV(leerTextoDeArchivo(new Uint8Array(await archivo.arrayBuffer())));
  if (errores.length > 0) {
    const primeros = errores.slice(0, 3).join(' ');
    const mas = errores.length > 3 ? ` Y ${errores.length - 3} más.` : '';
    avisarError(new Error(`No se cargó la tabla. ${primeros}${mas}`));
    return;
  }
  if (leerAlimentos().length > 0 && !confirm(`¿Reemplazar la tabla actual por esta, con ${alimentos.length} alimentos?`)) return;
  try {
    almacen.guardarAlimentos(alimentos);
    mostrarAviso(`Se cargaron ${alimentos.length} alimentos.`);
    formularioComidaNuevo();
  } catch (error) {
    avisarError(error);
  }
  refrescar();
  refrescarAjustes();
}

/** Borrar la tabla de comidas (las comidas ya anotadas no cambian). */
function alBorrarTabla() {
  if (!confirm('¿Borrar la tabla de comidas? Las comidas ya anotadas no cambian.')) return;
  try {
    almacen.guardarAlimentos([]);
    formularioComidaNuevo();
  } catch (error) {
    avisarError(error);
  }
  refrescar();
  refrescarAjustes();
}

// ---------- Dibujar ----------

const acciones = { alEditar, alBorrar };

/** Cómo se describe cada clase en las listas. */
const resumir = {
  sesion: (/** @type {any} */ datos) => resumenDeSesion(datos, { corto: true }),
  comida: (/** @type {any} */ datos) => resumenDeComida(datos),
};

/** Los objetivos guardados (vacíos si nunca se guardaron). */
function objetivos() {
  try {
    return completarObjetivos(almacen.leerObjetivos());
  } catch (error) {
    avisarError(error);
    return completarObjetivos(null);
  }
}

/** Vuelve a dibujar Registros (los gráficos, la lista y el texto de Copiar detalle). */
function refrescar() {
  const datos = datosDelPanel();
  dibujarPanel(datos);
  dibujarDetalle(estado.vista, datos.registros, resumir, acciones);
  dibujarCopiarDetalle(estado.vista, textoDeCopia(datos), datos.desde, datos.hasta);
  redibujarFranja();
}

/**
 * Todo lo que muestra Registros para el período que se mira: lo usan las tarjetas y el resumen de
 * Copiar detalle (§21), así los dos dicen lo mismo.
 */
function datosDelPanel() {
  const m = modulos();
  // Lo de los módulos apagados no se ve (ni se copia), pero sigue guardado.
  const registros = registrosQueSeVen();
  const listaDeTareas = m.tareas ? tareas() : [];
  const hoy = hoyLocal();
  const fecha = leerFechaRegistros() || hoy;
  const periodo = periodoDe(estado.vista, fecha);
  const resumen = resumenDelPeriodo(registros, periodo.desde, periodo.hasta);

  // El deporte, el tiempo y los hábitos tienen objetivos por semana: en la vista de día se ve la
  // semana de ese día.
  const periodoSemanal = estado.vista === 'día' ? periodoDe('semana', fecha) : periodo;
  const semanal = estado.vista === 'día' ? resumenDelPeriodo(registros, periodoSemanal.desde, periodoSemanal.hasta) : resumen;
  // En el año se compara con lo que va: del 01/01 a hoy (§18).
  const anio = estado.vista === 'año' ? resumenDelAnio(registros, fecha, hoy) : null;
  // El tope de egresos es por mes: siempre se mira el mes de la fecha elegida.
  const mes = periodoDe('mes', fecha);
  const egresosDelMes = estado.vista === 'mes' ? resumen.plata.egresos : resumenDelPeriodo(registros, mes.desde, mes.hasta).plata.egresos;

  const o = objetivos();
  /** @type {Record<string, number | null>} */
  const metas = {};
  for (const { clave, por, tipo, sinPeriodo } of OBJETIVOS) {
    // Comidas: el objetivo es por día y se compara con el día o con el promedio por día.
    // Deporte y tiempo: la semana entera, o el mes llevado a sus días. Plata: el mes. El peso, tal cual.
    const meta = por === 'semana' && !sinPeriodo ? metaDelPeriodo(o[clave], 'semana', periodoSemanal.dias) : o[clave];
    // Las sesiones se cuentan enteras: 4 corridas por semana son 18 en un mes de 31 días, no 17,7.
    metas[clave] = meta !== null && tipo === 'entero' ? Math.max(Math.round(meta), 1) : meta;
  }

  // Los hábitos: en el año, el promedio va sobre los días transcurridos; en el resto, sobre el período.
  const diasQueVan = anio ? anio.transcurridos : periodoSemanal.dias;
  const nombreSemanal = `semana del ${periodoSemanal.desde.slice(8, 10)}/${periodoSemanal.desde.slice(5, 7)}`;
  const listaDeHabitos = resumenDeHabitos(registros, habitos(), periodoSemanal.desde, periodoSemanal.hasta, diasQueVan).map((h) => ({
    ...h,
    metaPeriodo: Math.round(/** @type {number} */ (metaDelPeriodo(h.meta, 'semana', periodoSemanal.dias))),
  }));

  // Lo que hace falta para la tarjeta del año: el objetivo de días llevado al año y por dónde habría que ir hoy.
  const redondo = (/** @type {number | null} */ x) => (x === null ? null : Math.round(x));
  const datosDelAnio = anio && {
    resumen: anio,
    diasPorSemana: o.diasEntrenados,
    diasDelAnio: redondo(metaDelPeriodo(o.diasEntrenados, 'semana', anio.dias)),
    diasAlDia: redondo(metaDelPeriodo(o.diasEntrenados, 'semana', anio.transcurridos)),
    kmAlDia: metaDelPeriodo(o.kmAnio, 'año', anio.transcurridos, anio.dias),
  };

  const comidas = estado.vista === 'día' ? resumen.comidas.total : resumen.comidas.promedio;
  return {
    vista: estado.vista,
    desde: periodo.desde,
    hasta: periodo.hasta,
    hoy,
    comidas: resumen.comidas,
    reparto: repartoDeMacros(comidas),
    plata: resumen.plata,
    mes: { egresos: egresosDelMes, desde: mes.desde },
    deporte: semanal.deporte,
    tiempo: semanal.tiempo,
    periodoDeporte: estado.vista === 'mes' ? 'en el mes' : estado.vista === 'año' ? 'en el año' : nombreSemanal,
    metas,
    habitos: {
      lista: listaDeHabitos,
      dias: diasEntre(periodoSemanal.desde, periodoSemanal.hasta),
      periodo: estado.vista === 'mes' ? 'en el mes' : estado.vista === 'año' ? 'promedio por semana en el año' : nombreSemanal,
    },
    anio: datosDelAnio,
    modulos: m,
    peso: resumenDePeso(registros, periodo.desde, periodo.hasta, { desde: o.pesoObjetivo, hasta: o.pesoObjetivoHasta, ritmo: o.ritmoPeso }),
    tareas: resumenDeTareas(listaDeTareas, periodo.desde, periodo.hasta),
    registros: resumen.registros,
  };
}

/** Día | Semana | Mes | Año en Registros. */
function alCambiarVista(/** @type {'día' | 'semana' | 'mes' | 'año'} */ vista) {
  estado.vista = vista;
  refrescar();
}

/** Día | Semana | Mes | Año en Ajustes → Copiar detalle: cambia también la vista de Registros. */
function alCambiarPeriodoCopia(/** @type {'día' | 'semana' | 'mes' | 'año'} */ vista) {
  estado.vista = vista;
  dibujarVistaRegistros(vista, leerFechaRegistros() || hoyLocal(), alCambiarVista);
  refrescar();
}

// ---------- Ajustes ----------

/** Todos los datos guardados con textos (registros, guardados y tabla), para revisar los acentos. */
function datosConTexto() {
  return { registros: leerRegistros(), guardados: leerGuardados(), alimentos: leerAlimentos() };
}

/** Vuelve a dibujar lo de adentro de los ajustes (tabla, respaldo, acentos). */
function refrescarAjustes() {
  dibujarConfiguracion({
    ultimoRespaldo: almacen.leerUltimoRespaldo(),
    alimentosEnTabla: leerAlimentos().length,
    acentosRotos: repararAcentosEnDatos(datosConTexto()).cambios,
  });
  dibujarFormatoCopia(preferencias().formatoCopia, alCambiarFormatoCopia);
  dibujarPeriodoCopia(estado.vista, alCambiarPeriodoCopia);
}

/** Las categorías y los medios en los ajustes, con sus botones de agregar y quitar. */
function redibujarListas() {
  dibujarListasEditables(listas(), { alAgregar: alAgregarALista, alQuitar: alQuitarDeLista });
}

/**
 * Cambia una de las listas y la guarda; el formulario de plata se vuelve a dibujar con ella.
 *
 * @param {keyof import('./categorias.js').Listas} clave
 * @param {(lista: string[]) => {lista: string[], error: string}} cambio
 * @returns {string} el error, o '' si se guardó
 */
function cambiarLista(clave, cambio) {
  const actuales = listas();
  const { lista, error } = cambio(actuales[clave]);
  if (error) return error;
  try {
    almacen.guardarListas({ ...actuales, [clave]: lista });
  } catch (e) {
    return e instanceof Error ? e.message : String(e);
  }
  redibujarListas();
  if (!estado.editandoId) formularioNuevo();
  return '';
}

/** Agregar una categoría o un medio. */
const alAgregarALista = (/** @type {keyof import('./categorias.js').Listas} */ clave, /** @type {string} */ texto) =>
  cambiarLista(clave, (lista) => agregarALista(lista, texto));

/** Quitar una categoría o un medio (lo ya anotado no cambia). */
const alQuitarDeLista = (/** @type {keyof import('./categorias.js').Listas} */ clave, /** @type {string} */ nombre) =>
  cambiarLista(clave, (lista) => quitarDeLista(lista, nombre));

/** Los hábitos en los ajustes, con sus botones de agregar, cambiar la meta y quitar. */
function redibujarHabitos() {
  dibujarHabitosEditables(habitos(), { alAgregar: alAgregarHabito, alCambiarMeta, alQuitar: alQuitarHabito });
}

/**
 * Cambia la lista de hábitos y la guarda; la franja y los gráficos se redibujan.
 *
 * @param {(habitos: import('./habitos.js').Habito[]) => {habitos: import('./habitos.js').Habito[], error: string}} cambio
 * @returns {string} el error, o '' si se guardó
 */
function cambiarHabitos(cambio) {
  const { habitos: nuevos, error } = cambio(habitos());
  if (error) return error;
  try {
    almacen.guardarHabitos(nuevos);
  } catch (e) {
    return e instanceof Error ? e.message : String(e);
  }
  redibujarHabitos();
  refrescar();
  return '';
}

/** Agregar un hábito. */
const alAgregarHabito = (/** @type {string} */ nombre, /** @type {string} */ meta) => cambiarHabitos((lista) => agregarHabito(lista, nombre, meta));

/** Cambiar la meta de un hábito. */
const alCambiarMeta = (/** @type {string} */ nombre, /** @type {string} */ meta) => cambiarHabitos((lista) => cambiarMeta(lista, nombre, meta));

/** Quitar un hábito: los días ya marcados quedan guardados (y en el respaldo), sólo dejan de verse. */
function alQuitarHabito(/** @type {string} */ nombre) {
  if (!confirm(`¿Quitar «${nombre}»? Los días ya marcados quedan guardados.`)) return;
  cambiarHabitos((lista) => ({ habitos: quitarHabito(lista, nombre), error: '' }));
}

/** Al abrir los ajustes: los módulos, los objetivos y las listas como están guardados, y lo demás al día. */
function alAbrirAjustes() {
  redibujarModulosEnAjustes();
  redibujarListas();
  redibujarHabitos();
  dibujarObjetivos(objetivos(), alCambiarObjetivo);
  refrescarAjustes();
}

/**
 * Un objetivo se guarda solo al salir de su campo (§19): se valida y, si está bien, se guarda y los
 * gráficos se redibujan. Si está mal, no se guarda y el error queda debajo del campo.
 *
 * @returns {string} el error, o '' si se guardó
 */
function alCambiarObjetivo(/** @type {string} */ clave, /** @type {string} */ texto) {
  const { valor, error } = leerObjetivo(clave, texto);
  if (error) return error;
  const actuales = objetivos();
  if (actuales[clave] === valor) return '';
  try {
    almacen.guardarObjetivos({ ...actuales, [clave]: valor });
    mostrarAviso('Guardado.');
  } catch (e) {
    return e instanceof Error ? e.message : String(e);
  }
  refrescar();
  return '';
}

/**
 * Arreglar acentos: los textos guardados con "comÃºn" pasan a "común" (registros, guardados y
 * tabla). Pregunta antes, porque cambia datos guardados.
 */
function alArreglarAcentos() {
  const { valor, cambios } = repararAcentosEnDatos(datosConTexto());
  if (cambios === 0 || !confirm(`¿Arreglar los acentos de ${cambios} ${cambios === 1 ? 'texto' : 'textos'}? Conviene descargar un respaldo antes.`)) return;
  try {
    almacen.guardarTodos(valor.registros);
    almacen.guardarGuardados(valor.guardados);
    almacen.guardarAlimentos(valor.alimentos);
    mostrarAviso('Acentos arreglados.');
    formulariosNuevos();
  } catch (error) {
    avisarError(error);
  }
  refrescar();
  refrescarAjustes();
}

// ---------- Versión nueva (service worker) ----------

/** Registra el service worker y avisa cuando hay una versión nueva para recargar. */
function registrarServiceWorker() {
  if (!('serviceWorker' in navigator)) return;

  /** @param {ServiceWorker} nuevo */
  const avisarVersionNueva = (nuevo) =>
    mostrarAviso('Hay una versión nueva de la app.', {
      persistente: true,
      accion: { texto: 'Recargar', alTocar: () => nuevo.postMessage('activar') },
    });

  navigator.serviceWorker.register('./sw.js').then((registro) => {
    // Una versión nueva que quedó esperando de antes.
    if (registro.waiting && navigator.serviceWorker.controller) avisarVersionNueva(registro.waiting);
    // Una versión nueva que se baja ahora.
    registro.addEventListener('updatefound', () => {
      const nuevo = registro.installing;
      nuevo?.addEventListener('statechange', () => {
        if (nuevo.state === 'installed' && navigator.serviceWorker.controller) avisarVersionNueva(nuevo);
      });
    });
  });

  // Cuando la versión nueva toma el control, se recarga la página una sola vez.
  let recargando = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (recargando) return;
    recargando = true;
    location.reload();
  });
}

// ---------- Arranque ----------

function iniciar() {
  const hoy = hoyLocal();
  ponerFecha(hoy);
  dibujarVistaRegistros(estado.vista, hoy, alCambiarVista);
  conectarMenuClase(alCambiarClase);
  conectarFormularioDeporte();
  for (const donde of /** @type {const} */ (['deporte', 'comidas'])) {
    conectarGuardados(donde, {
      alElegir: (id) => alElegirGuardado(donde, id),
      alGuardarComo: () => alGuardarComo(donde),
      alBorrar: (id) => alBorrarGuardado(donde, id),
    });
  }
  formulariosNuevos();
  aplicarModulos(); // el menú de Anotar con los módulos prendidos, y el formulario que corresponde
  refrescar();
  dibujarVistaTareas(estado.vistaTareas, alCambiarVistaTareas);
  dibujarCuandoDeLaVista();
  redibujarTareas();

  /** @param {string} id @param {string} evento @param {(e: any) => void} accion */
  const conectar = (id, evento, accion) => document.getElementById(id)?.addEventListener(evento, accion);
  conectar('formulario', 'submit', alGuardar);
  conectar('formulario-deporte', 'submit', alGuardarDeporte);
  conectar('formulario-tiempo', 'submit', alGuardarTiempo);
  conectar('formulario-comidas', 'submit', alGuardarComida);
  conectar('formulario-peso', 'submit', alGuardarPeso);
  conectar('formulario-tarea', 'submit', alAgregarTarea);
  conectar('semana-anterior', 'click', () => alMoverSemana(-1));
  conectar('semana-siguiente', 'click', () => alMoverSemana(1));
  for (const id of ['boton-cancelar', 'boton-cancelar-deporte', 'boton-cancelar-tiempo', 'boton-cancelar-comidas', 'boton-cancelar-peso']) {
    conectar(id, 'click', alCancelar);
  }
  conectar('boton-agregar-ejercicio', 'click', agregarEjercicio);
  conectar('boton-repetir', 'click', alRepetir);
  conectar('boton-agregar-item', 'click', agregarItemComida);
  conectar('dia', 'change', refrescar);
  conectar('fecha-registro', 'change', redibujarFranja);
  conectar('boton-acentos', 'click', alArreglarAcentos);
  conectarAjustes(alAbrirAjustes);
  conectar('boton-copiar', 'click', alCopiar);
  conectar('boton-copiar-ajustes', 'click', alCopiar);
  conectar('boton-descargar', 'click', alDescargar);
  conectar('boton-csv-plata', 'click', alDescargarCSV);
  conectar('archivo-respaldo', 'change', alImportar);
  conectar('archivo-tabla', 'change', alCargarTabla);
  conectar('boton-borrar-tabla', 'click', alBorrarTabla);
  for (const boton of document.querySelectorAll('[data-ir]')) {
    boton.addEventListener('click', () => {
      const destino = /** @type {'anotar' | 'tareas' | 'registros'} */ (/** @type {HTMLElement} */ (boton).dataset.ir);
      mostrarPestana(destino);
      if (destino === 'tareas') redibujarTareas();
      else refrescar();
    });
  }

  // El respaldo ya no se recuerda con un aviso (pedido del usuario, 07/12/2026): está en los
  // ajustes, con la fecha del último, para hacerlo cuando quiera.

  pedirPersistencia();
  registrarServiceWorker();
}

iniciar();
