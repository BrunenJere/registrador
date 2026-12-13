// @ts-check

import { resumenDeSesion, resumenDeSemana, filaSemanalS03 } from './deporte.js';
import { lunesDe, sumarDias } from './fechas.js';
import { registrosDelPeriodo } from './resumen.js';
import { horas, resumenDeTiempo, tiempoPorTema } from './tiempo.js';
import { resumenDeComida } from './comidas.js';
import { resumenDeTareas } from './tareas.js';

// Arma el texto de "Copiar detalle". Son funciones puras: reciben datos y devuelven texto; no
// tocan la pantalla ni el almacenamiento.
//
// Hay dos formatos (§21), que se eligen en los ajustes:
// - Resumen (por defecto): lo mismo que dicen las tarjetas de Registros, en texto legible.
// - Detallado: todo lo anotado, con la plata en filas CSV y títulos de Markdown, pensado para
//   pasarlo a una bóveda de notas. Se copia el período entero, sin marcar qué ya se había copiado:
//   quien lo recibe lo compara con lo que ya tiene cargado.
//
// Además, la plata entera se puede descargar como CSV para una hoja de cálculo.

/** Los formatos de Copiar detalle (§21). */
export const FORMATOS_DE_COPIA = /** @type {const} */ (['resumen', 'detallado']);

/** @typedef {{formatoCopia: typeof FORMATOS_DE_COPIA[number]}} Preferencias */

/**
 * Las preferencias guardadas (del celular o del respaldo), con lo que falte por defecto.
 *
 * @param {unknown} guardadas
 * @returns {Preferencias}
 */
export function completarPreferencias(guardadas) {
  const base = guardadas && typeof guardadas === 'object' ? /** @type {Record<string, unknown>} */ (guardadas) : {};
  const formato = FORMATOS_DE_COPIA.find((f) => f === base.formatoCopia);
  return { formatoCopia: formato ?? 'resumen' };
}

const ENCABEZADO_CSV = 'fecha,tipo,categoria,detalle,monto,moneda,medio,proyecto';

/**
 * La fila del historial de un registro de plata, en el orden de las columnas.
 *
 * @param {import('./tipos.js').Registro} registro
 * @returns {string} por ejemplo "2026-11-01,egreso,comida,súper,3500,ARS,débito,"
 */
export function aFilaCSV(registro) {
  const { tipo, categoria, detalle, monto, moneda, medio, proyecto } = registro.datos;
  // String(3500.5) da "3500.5": sin separador de miles y con punto decimal, como pide el historial.
  return [registro.fecha, tipo, categoria, detalle, String(monto), moneda, medio, proyecto]
    .map(campoCSV)
    .join(',');
}

/**
 * Un campo de CSV. Si tiene una coma, comillas o un salto de línea, va entre comillas y las
 * comillas internas se duplican: pan, leche → "pan, leche" · dijo "hola" → "dijo ""hola""".
 * Si no, va tal cual.
 *
 * @param {string} valor
 * @returns {string}
 */
function campoCSV(valor) {
  if (/[",\r\n]/.test(valor)) {
    return `"${valor.replaceAll('"', '""')}"`;
  }
  return valor;
}

/**
 * La línea de un registro según su clase:
 * - plata: la fila CSV del historial;
 * - deporte: "2026-11-02 · correr · 3,2 km · 32 min · 10:00 min/km";
 * - tiempo: "2026-11-14 · 90 min · GCI";
 * - comida: "2026-11-14 · almuerzo · milanesa x1 · 850 kcal";
 * - hábito: "2026-12-14 · Lectura: hecho";
 * - peso: "2027-01-04 · 72,5 kg".
 *
 * @param {import('./tipos.js').Registro} registro
 * @returns {string}
 */
export function lineaDeRegistro(registro) {
  if (registro.clase === 'habito') return `${registro.fecha} · ${registro.datos.habito}: hecho`;
  if (registro.clase === 'peso') return `${registro.fecha} · ${String(registro.datos.kg).replace('.', ',')} kg`;
  if (registro.clase === 'ejercicio') return `${registro.fecha} · ${resumenDeSesion(registro.datos)}`;
  if (registro.clase === 'tiempo') return `${registro.fecha} · ${resumenDeTiempo(registro.datos)}`;
  if (registro.clase === 'comida') return `${registro.fecha} · ${resumenDeComida(registro.datos)}`;
  return aFilaCSV(registro);
}

/**
 * El texto de "Copiar detalle" para un período: la plata como filas del historial, el deporte
 * en una línea por sesión y, si el período es una semana entera (de lunes a domingo) con
 * deporte, la fila de Métricas de S03. Las secciones vacías no aparecen.
 *
 * @param {import('./tipos.js').Registro[]} registros todos los guardados
 * @param {string} desde "aaaa-mm-dd"
 * @param {string} hasta "aaaa-mm-dd" (igual a desde para un día)
 * @param {string} momento cuándo se copia, como lo da momentoLocal()
 * @param {import('./tareas.js').Tarea[]} [tareas] todas las tareas (§19); con Tareas apagado, []
 * @returns {string}
 */
export function textoDeDetalle(registros, desde, hasta, momento, tareas = []) {
  const delPeriodo = registrosDelPeriodo(registros, desde, hasta);
  const plata = delPeriodo.filter((r) => r.clase === 'finanza');
  const deporte = delPeriodo.filter((r) => r.clase === 'ejercicio');
  const esSemana = desde === lunesDe(desde) && hasta === sumarDias(desde, 6);

  // Desde §19 se copia lo que se mira en Registros: también un mes o un año.
  const periodo =
    desde === hasta
      ? `día ${fechaLegible(desde)}`
      : `${esSemana ? 'semana del' : 'del'} ${fechaLegible(desde)} al ${fechaLegible(hasta)}`;
  const lineas = [`HAVEIT · ${periodo} · copiado el ${fechaHoraLegible(momento)}`];

  if (plata.length > 0) {
    lineas.push('', '## Plata (filas para el historial)', ENCABEZADO_CSV, ...plata.map(aFilaCSV));
  }
  if (deporte.length > 0) {
    lineas.push('', '## Deporte', ...deporte.map(lineaDeRegistro));
    if (esSemana) {
      lineas.push('', '## Deporte de la semana', filaSemanalS03(resumenDeSemana(registros, desde), desde));
    }
  }
  const tiempo = delPeriodo.filter((r) => r.clase === 'tiempo');
  if (tiempo.length > 0) {
    lineas.push('', '## Tiempo', ...tiempo.map(lineaDeRegistro));
    if (esSemana) {
      lineas.push('', '## Horas por tema en la semana', ...tiempoPorTema(tiempo).map((t) => `- ${t.que}: ${horas(t.minutos)}`));
    }
  }
  const comidas = delPeriodo.filter((r) => r.clase === 'comida');
  if (comidas.length > 0) {
    lineas.push('', '## Comidas', ...comidas.map(lineaDeRegistro));
  }
  const pesos = delPeriodo.filter((r) => r.clase === 'peso');
  if (pesos.length > 0) {
    lineas.push('', '## Peso', ...pesos.map(lineaDeRegistro));
  }
  const deTareas = resumenDeTareas(tareas, desde, hasta);
  if (deTareas.total > 0) {
    lineas.push('', `## Tareas (${deTareas.hechas} de ${deTareas.total} hechas)`, ...deTareas.tareas.map(lineaDeTarea));
  }
  if (delPeriodo.length === 0 && deTareas.total === 0) {
    lineas.push('', 'No hay registros en este período.');
  }

  return lineas.join('\n');
}

/**
 * Una tarea como casilla de la bóveda: "- [x] Llamar al contador · 14/12/2026" o
 * "- [ ] Ordenar el placard · semana del 14/12/2026".
 *
 * @param {import('./tareas.js').Tarea} tarea
 */
function lineaDeTarea(tarea) {
  const cuando = tarea.cuando === 'semana' ? `semana del ${fechaLegible(/** @type {string} */ (tarea.fecha))}` : fechaLegible(/** @type {string} */ (tarea.fecha));
  return `- [${tarea.hecha ? 'x' : ' '}] ${tarea.texto} · ${cuando}`;
}

/** "2026-11-09" → "09/11/2026", el formato de fechas de la bóveda. */
function fechaLegible(/** @type {string} */ fecha) {
  const [anio, mes, dia] = fecha.split('-');
  return `${dia}/${mes}/${anio}`;
}

/**
 * "2026-11-01T22:10:05-03:00" → "01/11/2026 22:10".
 *
 * @param {string} momento
 * @returns {string}
 */
function fechaHoraLegible(momento) {
  return `${fechaLegible(momento.slice(0, 10))} ${momento.slice(11, 16)}`;
}

// ---------- Resumen (§21) ----------

const PESOS = new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', minimumFractionDigits: 0, maximumFractionDigits: 2 });
const NUMERO = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 1 });
const KG = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 2 });
const NOMBRE_DEL_MES = new Intl.DateTimeFormat('es-AR', { month: 'long', year: 'numeric', timeZone: 'UTC' });

/** 3500 → "$ 3.500". */
const pesos = (/** @type {number} */ monto) => PESOS.format(monto);
/** 1850.5 → "1.850,5". */
const n = (/** @type {number} */ numero) => NUMERO.format(numero);
/** 81.25 → "81,25 kg". */
const kg = (/** @type {number} */ numero) => `${KG.format(numero)} kg`;
/** "−0,6 kg" / "+0,4 kg" / "0 kg". */
const kgConSigno = (/** @type {number} */ valor) => `${valor > 0 ? '+' : valor < 0 ? '−' : ''}${kg(Math.abs(valor))}`;
/** "5" o "5 de 7", según haya objetivo. */
const contra = (/** @type {string} */ valor, /** @type {string} */ meta) => (meta ? `${valor} de ${meta}` : valor);

/**
 * Lo que necesita el resumen: lo mismo que dibuja Registros (pantalla.js, DatosDelPanel), más los
 * registros del período (para la vista Día) y las tareas del período.
 *
 * @typedef {object} DatosDelResumen
 * @property {'día' | 'semana' | 'mes' | 'año'} vista
 * @property {string} desde
 * @property {string} hasta
 * @property {Record<string, boolean>} modulos
 * @property {ReturnType<typeof import('./panel.js').resumenDePlata>} plata
 * @property {{egresos: number, desde: string}} mes los egresos del mes de la fecha elegida, para el tope
 * @property {ReturnType<typeof import('./panel.js').resumenDeDeporte>} deporte
 * @property {{minutos: number, porTema: {que: string, minutos: number}[]}} tiempo
 * @property {string} periodoDeporte
 * @property {ReturnType<typeof import('./panel.js').resumenDeComidas>} comidas
 * @property {Record<string, number | null>} metas
 * @property {{lista: {nombre: string, meta: number, hechos: number, metaPeriodo: number, promedioPorSemana: number}[], periodo: string}} habitos
 * @property {{resumen: ReturnType<typeof import('./panel.js').resumenDelAnio>, diasPorSemana: number | null, diasDelAnio: number | null, diasAlDia: number | null, kmAlDia: number | null} | null} anio
 * @property {ReturnType<typeof import('./peso.js').resumenDePeso>} peso
 * @property {{tareas: import('./tareas.js').Tarea[], total: number, hechas: number}} tareas
 * @property {import('./tipos.js').Registro[]} registros los del período
 */

/**
 * El Copiar detalle en formato Resumen: lo que dicen las tarjetas de Registros, en texto. Sólo los
 * módulos prendidos y con datos; en la vista Día, además, una línea por registro.
 *
 * @param {DatosDelResumen} d
 * @returns {string}
 */
export function textoDeResumen(d) {
  /** @type {string[][]} */
  const secciones = [];
  const { modulos: m, metas } = d;
  const titulo = (/** @type {string} */ nombre, /** @type {string} */ aclaracion) => (aclaracion ? `${nombre} · ${aclaracion}` : nombre);

  if (m.tareas && d.tareas.total > 0) {
    const pendientes = d.tareas.tareas.filter((t) => !t.hecha).map((t) => t.texto);
    secciones.push([
      'Tareas',
      `${d.tareas.hechas} de ${d.tareas.total} hechas.` + (pendientes.length > 0 ? ` Pendientes: ${pendientes.join(' · ')}` : ''),
    ]);
  }

  if (m.plata && (d.plata.ingresos > 0 || d.plata.egresos > 0)) {
    const { ingresos, egresos, porCategoria } = d.plata;
    const lineas = [`Ingresos: ${pesos(ingresos)} · Egresos: ${pesos(egresos)} · Saldo: ${pesos(ingresos - egresos)}`];
    if (porCategoria.length > 0) lineas.push(`Egresos por categoría: ${porCategoria.map((c) => `${c.categoria} ${pesos(c.monto)}`).join(' · ')}`);
    if (metas.topeEgresos) lineas.push(`Tope de ${NOMBRE_DEL_MES.format(fechaUTC(d.mes.desde))}: ${pesos(d.mes.egresos)} de ${pesos(metas.topeEgresos)}`);
    secciones.push(['Plata', ...lineas]);
  }

  if (m.deporte && d.anio && d.anio.resumen.deporte.sesiones > 0) {
    const { resumen: a } = d.anio;
    const aLaFecha = (/** @type {number | null} */ alDia, /** @type {string} */ unidad) =>
      alDia !== null && a.transcurridos > 0 && a.transcurridos < a.dias ? ` (a la fecha: ${n(alDia)}${unidad})` : '';
    secciones.push([
      titulo('Deporte', 'en el año'),
      `Promedio de días por semana: ${contra(n(a.promedioDiasPorSemana), d.anio.diasPorSemana ? n(d.anio.diasPorSemana) : '')}`,
      `Días entrenados: ${contra(n(a.deporte.dias), d.anio.diasDelAnio ? n(d.anio.diasDelAnio) : '')}${aLaFecha(d.anio.diasAlDia, '')}`,
      `Km corriendo: ${contra(n(a.deporte.km), metas.kmAnio ? n(metas.kmAnio) : '')} km${aLaFecha(d.anio.kmAlDia, ' km')}`,
      `${a.deporte.corridas} corridas · ${a.deporte.fuerza} de fuerza · ${n(a.deporte.minutos / 60)} h de entrenamiento`,
    ]);
  } else if (m.deporte && !d.anio && d.deporte.sesiones > 0) {
    const r = d.deporte;
    // "1 corrida", pero "1 de 4 corridas".
    const cuenta = (/** @type {number} */ valor, /** @type {number | null} */ meta, /** @type {string} */ uno, /** @type {string} */ varios) =>
      `${contra(String(valor), meta ? String(meta) : '')} ${valor === 1 && !meta ? uno : varios}`;
    const partes = [
      cuenta(r.dias, metas.diasEntrenados, 'día entrenado', 'días entrenados'),
      cuenta(r.corridas, metas.corridas, 'corrida', 'corridas'),
      `${contra(String(r.fuerza), metas.fuerza ? String(metas.fuerza) : '')} de fuerza`,
      `${contra(n(r.km), metas.km ? n(metas.km) : '')} km corriendo`,
      `${contra(n(r.minutos / 60), metas.horasDeporte ? n(metas.horasDeporte) : '')} h de entrenamiento`,
    ];
    secciones.push([titulo('Deporte', d.periodoDeporte), partes.join(' · ')]);
  }

  if (m.comidas && d.comidas.diasConComidas > 0) {
    const unDia = d.vista === 'día';
    const v = unDia ? d.comidas.total : d.comidas.promedio;
    const macro = (/** @type {string} */ nombre, /** @type {number} */ gramos, /** @type {string} */ clave) =>
      `${nombre} ${contra(n(gramos), metas[clave] ? n(/** @type {number} */ (metas[clave])) : '')} g`;
    const dias = d.comidas.diasConComidas;
    secciones.push([
      titulo('Comidas', unDia ? 'del día' : `promedio por día · ${dias} ${dias === 1 ? 'día anotado' : 'días anotados'}`),
      [`${contra(n(Math.round(v.kcal)), metas.kcal ? n(metas.kcal) : '')} kcal`, macro('proteínas', v.proteinas, 'proteinas'), macro('carbohidratos', v.carbohidratos, 'carbohidratos'), macro('grasas', v.grasas, 'grasas')].join(' · '),
    ]);
  }

  if (m.peso && d.peso.ultimo) {
    const p = d.peso;
    const aclaracion = d.vista === 'día' ? 'desde el anterior' : d.vista === 'semana' ? 'en la semana' : d.vista === 'mes' ? 'en el mes' : 'en el año';
    const lineas = [`Último: ${kg(p.ultimo.kg)} (${fechaLegible(p.ultimo.fecha).slice(0, 5)})` + (p.cambio === null ? '' : ` · cambio ${aclaracion}: ${kgConSigno(p.cambio)}`)];
    if (p.rango) {
      const objetivo = p.rango.min === p.rango.max ? kg(p.rango.min) : `${KG.format(p.rango.min)} – ${kg(p.rango.max)}`;
      const falta = /** @type {number} */ (p.falta);
      lineas.push(`Objetivo: ${objetivo} · ${falta === 0 ? 'adentro del objetivo' : `faltan ${kg(Math.abs(falta))}`}`);
      if (falta !== 0 && p.diferencia !== null && p.esperado !== null) {
        const donde = p.diferencia === 0 ? 'justo en lo esperado' : `${kg(Math.abs(p.diferencia))} ${p.diferencia > 0 ? 'arriba' : 'abajo'} de lo esperado`;
        lineas.push(`Esperado al ${fechaLegible(p.ultimo.fecha).slice(0, 5)}: ${kg(p.esperado)} · ${donde}`);
      }
    }
    secciones.push(['Peso', ...lineas]);
  }

  if (m.habitos && d.habitos.lista.some((h) => h.hechos > 0)) {
    const { lista, periodo } = d.habitos;
    const linea =
      d.vista === 'año'
        ? lista.map((h) => `${h.nombre}: ${n(h.promedioPorSemana)} de ${h.meta} por semana (${h.hechos} días)`)
        : d.vista === 'mes'
          ? lista.map((h) => `${h.nombre}: ${h.hechos} de ${h.metaPeriodo} días`)
          : lista.map((h) => `${h.nombre}: ${h.hechos} de ${h.meta}`);
    secciones.push([titulo('Hábitos', periodo), linea.join(' · ')]);
  }

  if (m.tiempo && d.tiempo.minutos > 0) {
    const total = `Total: ${contra(n(d.tiempo.minutos / 60), metas.horasTiempo ? n(metas.horasTiempo) : '')} h`;
    const porTema = d.tiempo.porTema.map((t) => `${t.que} ${n(t.minutos / 60)} h`).join(' · ');
    secciones.push([titulo('Tiempo', d.periodoDeporte), `${total} · ${porTema}`]);
  }

  // En el día, además, lo anotado uno por uno (son pocos).
  if (d.vista === 'día') {
    const lineas = d.registros.filter((r) => r.clase !== 'habito').map(lineaLegible);
    if (lineas.length > 0) secciones.push(['Lo anotado', ...lineas.map((l) => `- ${l}`)]);
  }

  const encabezado = `HaveIt · ${nombreDelPeriodo(d.vista, d.desde, d.hasta)}`;
  if (secciones.length === 0) return `${encabezado}\n\nNo hay nada anotado en este período.`;
  return [encabezado, ...secciones.map((s) => s.join('\n'))].join('\n\n');
}

/**
 * Un registro en una línea legible, sin la fecha: la plata como "egreso · $ 3.500 · comida ·
 * súper · débito"; el resto, como en el detallado.
 *
 * @param {import('./tipos.js').Registro} registro
 */
function lineaLegible(registro) {
  if (registro.clase === 'finanza') {
    const { tipo, categoria, detalle, monto, moneda, medio } = registro.datos;
    const importe = moneda === 'USD' ? `US$ ${n(monto)}` : pesos(monto);
    return [tipo, importe, categoria, detalle, medio].filter(Boolean).join(' · ');
  }
  return lineaDeRegistro(registro).slice(registro.fecha.length + 3); // sin "aaaa-mm-dd · "
}

/** "semana del 14/12/2026 al 20/12/2026", "día 14/12/2026", "diciembre de 2026", "año 2027". */
function nombreDelPeriodo(/** @type {string} */ vista, /** @type {string} */ desde, /** @type {string} */ hasta) {
  if (vista === 'día') return `día ${fechaLegible(desde)}`;
  if (vista === 'semana') return `semana del ${fechaLegible(desde)} al ${fechaLegible(hasta)}`;
  if (vista === 'mes') return NOMBRE_DEL_MES.format(fechaUTC(desde));
  return `año ${desde.slice(0, 4)}`;
}

/** "2026-12-14" → la fecha a medianoche UTC (para nombrar el mes sin que la zona horaria lo mueva). */
function fechaUTC(/** @type {string} */ fecha) {
  const [anio, mes, dia] = fecha.split('-').map(Number);
  return new Date(Date.UTC(anio, mes - 1, dia));
}

// ---------- CSV de la plata (§21) ----------

/**
 * Toda la plata anotada (sin lo borrado), en CSV para una hoja de cálculo, ordenada por fecha.
 * Sin la columna `proyecto`, que es de la bóveda.
 *
 * @param {import('./tipos.js').Registro[]} registros todos
 * @returns {string}
 */
export function csvDePlata(registros) {
  const plata = registros
    .filter((r) => r.clase === 'finanza' && !r.anulado)
    .sort((a, b) => a.fecha.localeCompare(b.fecha));
  const filas = plata.map((r) => {
    const { tipo, categoria, detalle, monto, moneda, medio } = r.datos;
    return [r.fecha, tipo, categoria, detalle, String(monto), moneda, medio].map(campoCSV).join(',');
  });
  return ['fecha,tipo,categoria,detalle,monto,moneda,medio', ...filas].join('\n') + '\n';
}

/** "haveit-plata-2026-12-13.csv". */
export function nombreDelCSV(/** @type {string} */ momento) {
  return `haveit-plata-${momento.slice(0, 10)}.csv`;
}