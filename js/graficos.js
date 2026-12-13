// @ts-check

// Los gráficos de Registros, dibujados con SVG y HTML, sin librerías (decisión de la fase 1: sin
// dependencias). No calculan nada: reciben los números ya hechos (panel.js) y los dibujan.
//
// Cada marca lleva un <title> o un atributo title: al tocarla o pasar el mouse se ve el valor.
// Los colores salen de las variables de estilos.css (--serie-1, --principal…), así el modo
// oscuro cambia en un solo lugar. Los textos van siempre con el color del texto, nunca con el
// de la serie: el color identifica, el texto informa.

const SVG = 'http://www.w3.org/2000/svg';

/**
 * Un elemento SVG con sus atributos y su contenido.
 *
 * @param {string} etiqueta
 * @param {Record<string, string | number>} [atributos]
 * @param {...(Node | string)} hijos
 * @returns {SVGElement}
 */
function s(etiqueta, atributos = {}, ...hijos) {
  const elemento = document.createElementNS(SVG, etiqueta);
  for (const [nombre, valor] of Object.entries(atributos)) elemento.setAttribute(nombre, String(valor));
  elemento.append(...hijos);
  return elemento;
}

/**
 * Un elemento HTML con sus atributos y su contenido (el texto entra como texto, nunca como HTML).
 *
 * @param {string} etiqueta
 * @param {Record<string, string>} [atributos]
 * @param {...(Node | string)} hijos
 * @returns {HTMLElement}
 */
function h(etiqueta, atributos = {}, ...hijos) {
  const elemento = document.createElement(etiqueta);
  for (const [nombre, valor] of Object.entries(atributos)) elemento.setAttribute(nombre, valor);
  elemento.append(...hijos);
  return elemento;
}

/** Un tooltip nativo del SVG. */
const titulo = (/** @type {string} */ texto) => s('title', {}, texto);

/**
 * La dona de las comidas: cada segmento es un macro (su parte de las kcal) y, por fuera, un aro
 * fino con las kcal contra el objetivo. En el centro, las kcal.
 *
 * @param {object} p
 * @param {{nombre: string, parte: number, serie: number, tooltip: string}[]} p.segmentos parte de 0 a 1
 * @param {number | null} p.avance kcal / objetivo (null si no hay objetivo)
 * @param {string} p.centro el número grande ("1.850")
 * @param {string} p.debajo lo que va abajo del número ("de 2.200 kcal")
 * @param {string} p.descripcion para lectores de pantalla
 * @returns {SVGElement}
 */
export function dona({ segmentos, avance, centro, debajo, descripcion }) {
  const radio = 52;
  const vuelta = 2 * Math.PI * radio;
  const hueco = segmentos.filter((g) => g.parte > 0).length > 1 ? 3 : 0; // 2 px de fondo entre segmentos (más el redondeo)
  const grafico = s('svg', { viewBox: '0 0 140 140', class: 'dona', role: 'img', 'aria-label': descripcion });
  grafico.append(s('circle', { cx: 70, cy: 70, r: radio, class: 'dona-pista' }));

  let recorrido = 0;
  for (const g of segmentos) {
    if (g.parte <= 0) continue;
    const largo = g.parte * vuelta;
    grafico.append(
      s(
        'circle',
        {
          cx: 70,
          cy: 70,
          r: radio,
          class: `dona-segmento serie-${g.serie}`,
          'stroke-dasharray': `${Math.max(largo - hueco, 0.5)} ${vuelta}`,
          'stroke-dashoffset': -recorrido,
          transform: 'rotate(-90 70 70)',
        },
        titulo(g.tooltip),
      ),
    );
    recorrido += largo;
  }

  // El aro de afuera: kcal contra el objetivo (lleno si se pasó).
  if (avance !== null) {
    const r2 = 66;
    const vuelta2 = 2 * Math.PI * r2;
    grafico.append(s('circle', { cx: 70, cy: 70, r: r2, class: 'dona-aro-pista' }));
    if (avance > 0) {
      grafico.append(
        s('circle', {
          cx: 70,
          cy: 70,
          r: r2,
          class: `dona-aro${avance > 1 ? ' pasado' : ''}`,
          'stroke-dasharray': `${Math.min(avance, 1) * vuelta2} ${vuelta2}`,
          transform: 'rotate(-90 70 70)',
        }),
      );
    }
  }

  grafico.append(
    s('text', { x: 70, y: 70, class: 'dona-centro', 'text-anchor': 'middle' }, centro),
    s('text', { x: 70, y: 88, class: 'dona-debajo', 'text-anchor': 'middle' }, debajo),
  );
  return grafico;
}

/**
 * Una barra de avance: "Proteínas · 82 / 120 g" con la barra abajo. Sin objetivo, sólo el valor.
 *
 * @param {object} p
 * @param {string} p.etiqueta
 * @param {string} [p.nota]    un dato chico al lado de la etiqueta ("19 %")
 * @param {string} p.valor     el valor ya escrito ("82")
 * @param {string} p.meta      el objetivo ya escrito ("120 g"), o '' si no hay
 * @param {string} [p.unidad]  si no hay objetivo, va después del valor ("g")
 * @param {number | null} p.avance valor / objetivo, o null
 * @param {number} [p.serie]   el color de la serie (1 a 3); sin serie, el color principal
 * @param {number | null} [p.marca] dónde habría que estar a la fecha, de 0 a 1 del objetivo (§18):
 *   una raya fina sobre la barra. Sin marca, no se dibuja
 * @returns {HTMLElement}
 */
export function barraDeAvance({ etiqueta, nota = '', valor, meta, unidad = '', avance, serie, marca = null }) {
  const muestra = serie ? h('span', { class: `muestra serie-${serie}`, 'aria-hidden': 'true' }) : '';
  const cifra = meta
    ? h('span', { class: 'avance-cifra' }, h('strong', {}, valor), ` / ${meta}`)
    : h('span', { class: 'avance-cifra' }, h('strong', {}, valor), unidad ? ` ${unidad}` : '');
  const fila = h('div', { class: 'avance' }, h('div', { class: 'avance-texto' }, h('span', { class: 'avance-etiqueta' }, muestra, etiqueta, nota ? h('span', { class: 'avance-nota' }, ` ${nota}`) : ''), cifra));
  if (avance !== null) {
    const porcentaje = Math.round(avance * 100);
    const relleno = h('div', {
      class: `avance-relleno${serie ? ` serie-${serie}` : ''}${avance > 1 ? ' pasado' : ''}`,
      style: `width: ${Math.min(avance, 1) * 100}%`,
    });
    const pista = h('div', { class: 'avance-pista', title: `${porcentaje} % del objetivo` }, relleno);
    if (marca !== null && marca > 0) pista.append(h('div', { class: 'avance-marca', style: `left: ${Math.min(marca, 1) * 100}%`, 'aria-hidden': 'true' }));
    fila.append(pista);
  }
  return fila;
}

/**
 * Barras horizontales de una sola medida (egresos por categoría, horas por tema), de mayor a
 * menor, con el valor escrito al lado de cada una.
 *
 * @param {{etiqueta: string, valor: number, texto: string}[]} items ya ordenados
 * @returns {HTMLElement}
 */
export function barrasHorizontales(items) {
  const maximo = Math.max(...items.map((i) => i.valor), 0);
  return h(
    'div',
    { class: 'barras' },
    ...items.map((i) =>
      h(
        'div',
        { class: 'barra', title: `${i.etiqueta}: ${i.texto}` },
        h('span', { class: 'barra-etiqueta' }, i.etiqueta),
        h('span', { class: 'barra-pista' }, h('span', { class: 'barra-relleno', style: `width: ${maximo > 0 ? (i.valor / maximo) * 100 : 0}%` })),
        h('span', { class: 'barra-valor' }, i.texto),
      ),
    ),
  );
}

/**
 * Columnas por día (kcal o egresos de cada día de la semana o del mes), con una línea punteada
 * en el objetivo diario si lo hay.
 *
 * @param {object} p
 * @param {{fecha: string, valor: number}[]} p.dias
 * @param {number | null} p.meta por día
 * @param {(valor: number) => string} p.formato
 * @param {string} p.descripcion para lectores de pantalla
 * @param {string} p.hoy "aaaa-mm-dd", para marcarlo
 * @param {(fecha: string) => string} [p.etiquetaDe] el texto debajo de cada columna; si no se pasa,
 *   la inicial del día en una semana o algunos días del mes. En el año, el mes (§18)
 * @param {(fecha: string) => string} [p.nombreDe] cómo se nombra cada columna al tocarla; si no,
 *   "dd/mm"
 * @returns {SVGElement}
 */
export function columnasPorDia({ dias, meta, formato, descripcion, hoy, etiquetaDe, nombreDe }) {
  const ancho = 320;
  const alto = 120;
  const abajo = 18; // lugar para el número de cada día
  const arriba = 14; // lugar para el máximo
  const util = alto - abajo - arriba;
  const maximo = Math.max(...dias.map((d) => d.valor), meta ?? 0, 1);
  const paso = ancho / dias.length;
  const anchoColumna = Math.max(Math.min(paso - 2, 28), 2); // 2 px de fondo entre columnas
  const esSemana = dias.length <= 7;
  const INICIAL = ['D', 'L', 'M', 'M', 'J', 'V', 'S'];

  const grafico = s('svg', { viewBox: `0 0 ${ancho} ${alto}`, class: 'columnas', role: 'img', 'aria-label': descripcion });
  grafico.append(s('line', { x1: 0, x2: ancho, y1: alto - abajo, y2: alto - abajo, class: 'columnas-base' }));

  dias.forEach((d, i) => {
    const x = i * paso + (paso - anchoColumna) / 2;
    const altoColumna = (d.valor / maximo) * util;
    const [anio, mes, dia] = d.fecha.split('-').map(Number);
    const nombre = nombreDe ? nombreDe(d.fecha) : `${String(dia).padStart(2, '0')}/${String(mes).padStart(2, '0')}`;
    const texto = `${nombre}: ${formato(d.valor)}`;
    if (altoColumna > 0) {
      const r = Math.min(4, anchoColumna / 2, altoColumna);
      const y = alto - abajo - altoColumna;
      // Puntas redondeadas arriba y apoyada en la base.
      const camino = `M${x},${alto - abajo} V${y + r} Q${x},${y} ${x + r},${y} H${x + anchoColumna - r} Q${x + anchoColumna},${y} ${x + anchoColumna},${y + r} V${alto - abajo} Z`;
      grafico.append(s('path', { d: camino, class: `columna${d.fecha === hoy ? ' hoy' : ''}` }));
    }
    // Zona para tocar: toda la altura, más grande que la columna.
    grafico.append(s('rect', { x: i * paso, y: 0, width: paso, height: alto - abajo, class: 'columnas-toque' }, titulo(texto)));
    const etiqueta = etiquetaDe
      ? etiquetaDe(d.fecha)
      : esSemana
        ? INICIAL[new Date(Date.UTC(anio, mes - 1, dia)).getUTCDay()]
        : [1, 8, 15, 22, 29].includes(dia)
          ? String(dia)
          : '';
    if (etiqueta) grafico.append(s('text', { x: i * paso + paso / 2, y: alto - 4, class: 'columnas-dia', 'text-anchor': 'middle' }, etiqueta));
  });

  if (meta) {
    const y = alto - abajo - (meta / maximo) * util;
    grafico.append(s('line', { x1: 0, x2: ancho, y1: y, y2: y, class: 'columnas-meta' }, titulo(`Objetivo: ${formato(meta)}`)));
  }
  grafico.append(s('text', { x: 0, y: 10, class: 'columnas-maximo' }, `máx. ${formato(Math.max(...dias.map((d) => d.valor)))}`));
  return grafico;
}

/**
 * La línea del peso (§19): un punto por cada peso anotado, unidos, y la línea esperada punteada.
 * El eje de los kg se ajusta a los datos (no arranca en 0: lo que importa es cómo se mueve).
 *
 * @param {object} p
 * @param {{fecha: string, kg: number}[]} p.puntos los pesos del período, en orden
 * @param {{fecha: string, kg: number}[]} p.esperada los puntos de la línea esperada (puede ir vacía)
 * @param {string} p.desde "aaaa-mm-dd"
 * @param {string} p.hasta "aaaa-mm-dd"
 * @param {(kg: number) => string} p.formato
 * @param {(fecha: string) => string} p.etiquetaDe el texto debajo del eje para cada día ('' si no lleva)
 * @param {string} p.descripcion para lectores de pantalla
 * @returns {SVGElement}
 */
export function lineaDePeso({ puntos, esperada, desde, hasta, formato, etiquetaDe, descripcion }) {
  const ancho = 320;
  const alto = 130;
  const izquierda = 36; // lugar para los kg
  const abajo = 18;
  const arriba = 8;
  const dia = (/** @type {string} */ f) => {
    const [anio, mes, d] = f.split('-').map(Number);
    return Date.UTC(anio, mes - 1, d) / 86400000;
  };
  const inicio = dia(desde);
  const dias = Math.max(dia(hasta) - inicio, 1);
  const todos = [...puntos, ...esperada].map((p) => p.kg);
  // El eje va en kilos enteros, con al menos 2 kg de alto (si no, cualquier cambio parece enorme).
  let menor = Math.floor(Math.min(...todos));
  let mayor = Math.ceil(Math.max(...todos));
  while (mayor - menor < 2) {
    menor -= 1;
    mayor += 1;
  }
  const x = (/** @type {string} */ f) => izquierda + ((dia(f) - inicio) / dias) * (ancho - izquierda - 4);
  const y = (/** @type {number} */ kg) => arriba + ((mayor - kg) / (mayor - menor)) * (alto - abajo - arriba);
  const recorrido = (/** @type {{fecha: string, kg: number}[]} */ lista) => lista.map((p) => `${x(p.fecha).toFixed(1)},${y(p.kg).toFixed(1)}`).join(' ');

  const grafico = s('svg', { viewBox: `0 0 ${ancho} ${alto}`, class: 'linea-peso', role: 'img', 'aria-label': descripcion });
  grafico.append(
    s('line', { x1: izquierda, x2: ancho, y1: alto - abajo, y2: alto - abajo, class: 'columnas-base' }),
    s('text', { x: izquierda - 4, y: arriba + 4, class: 'columnas-maximo', 'text-anchor': 'end' }, formato(mayor)),
    s('text', { x: izquierda - 4, y: alto - abajo, class: 'columnas-maximo', 'text-anchor': 'end' }, formato(menor)),
  );
  for (let d = inicio; d <= inicio + dias; d++) {
    const fecha = new Date(d * 86400000).toISOString().slice(0, 10);
    const etiqueta = etiquetaDe(fecha);
    if (etiqueta) grafico.append(s('text', { x: x(fecha), y: alto - 4, class: 'columnas-dia', 'text-anchor': 'middle' }, etiqueta));
  }
  if (esperada.length > 1) {
    grafico.append(s('polyline', { points: recorrido(esperada), class: 'peso-esperado' }, titulo('Lo esperado al ritmo elegido')));
  }
  if (puntos.length > 1) grafico.append(s('polyline', { points: recorrido(puntos), class: 'peso-linea' }));
  for (const p of puntos) {
    const [, mes, d] = p.fecha.split('-');
    grafico.append(s('circle', { cx: x(p.fecha), cy: y(p.kg), r: 3.5, class: 'peso-punto' }, titulo(`${d}/${mes}: ${formato(p.kg)}`)));
  }
  return grafico;
}

/**
 * Dos cifras grandes lado a lado (ingresos y egresos).
 *
 * @param {{etiqueta: string, valor: string, clase?: string}[]} cifras
 * @returns {HTMLElement}
 */
export function cifras(cifras) {
  return h(
    'div',
    { class: 'cifras' },
    ...cifras.map((c) => h('div', { class: 'cifra' }, h('span', {}, c.etiqueta), h('strong', { class: c.clase ?? '' }, c.valor))),
  );
}
