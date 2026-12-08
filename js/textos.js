// @ts-check

/**
 * Un texto listo para comparar: sin espacios en los bordes, en minúsculas y sin tildes.
 * Así "GCI", "gci " y "Gcí" cuentan como lo mismo.
 *
 * Cómo saca las tildes: normalize('NFD') separa cada letra de su tilde ("á" pasa a "a" + "´"), y
 * la expresión regular borra esas marcas sueltas (el rango ̀-ͯ son las tildes y
 * diéresis). La ñ también se separa en "n" + "~": por eso se vuelve a armar antes.
 *
 * @param {string} texto
 * @returns {string}
 */
export function normalizar(texto) {
  return String(texto)
    .trim()
    .toLowerCase()
    .replaceAll('ñ', '\u0000') // se guarda la ñ…
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replaceAll('\u0000', 'ñ') // …y se devuelve
    .replace(/\s+/g, ' '); // varios espacios seguidos cuentan como uno
}

// ---------- Acentos ----------
//
// Por qué se rompen los acentos: una letra con tilde ocupa 2 bytes en UTF-8 ("ú" = C3 BA). Si un
// programa lee esos bytes como Windows-1252 (lo que hace Excel en Windows con un CSV sin la marca
// BOM), muestra cada byte como una letra: "común" pasa a "comÃºn". Si después se guarda, el
// archivo queda así para siempre. Y al revés: un CSV guardado por Excel en Windows-1252, leído
// como UTF-8, muestra "com�n".

/** Los caracteres de Windows-1252 que no coinciden con su número de byte (0x80 a 0x9F). */
const BYTE_DE_WINDOWS_1252 = new Map([
  [0x20ac, 0x80], [0x201a, 0x82], [0x0192, 0x83], [0x201e, 0x84], [0x2026, 0x85], [0x2020, 0x86],
  [0x2021, 0x87], [0x02c6, 0x88], [0x2030, 0x89], [0x0160, 0x8a], [0x2039, 0x8b], [0x0152, 0x8c],
  [0x017d, 0x8e], [0x2018, 0x91], [0x2019, 0x92], [0x201c, 0x93], [0x201d, 0x94], [0x2022, 0x95],
  [0x2013, 0x96], [0x2014, 0x97], [0x02dc, 0x98], [0x2122, 0x99], [0x0161, 0x9a], [0x203a, 0x9b],
  [0x0153, 0x9c], [0x017e, 0x9e], [0x0178, 0x9f],
]);

/** Lo que queda de una letra con tilde leída mal: "Ã" o "Â" seguida de uno o más de esos bytes. */
const ACENTO_ROTO = /[\u00c2-\u00f4][\u0080-\u00bf\u0152\u0153\u0160\u0161\u0178\u017d\u017e\u0192\u02c6\u02dc\u2013\u2014\u2018-\u201e\u2020-\u2022\u2026\u2030\u2039\u203a\u20ac\u2122]+/g;

/**
 * Arregla los acentos rotos: "comÃºn" → "común", "Ã±" → "ñ". Cada trozo sospechoso se vuelve a
 * sus bytes y se lee como UTF-8; si no da un texto válido, se deja como estaba. Lo que ya está
 * bien no cambia.
 *
 * @param {string} texto
 * @returns {string}
 */
export function repararAcentos(texto) {
  const utf8 = new TextDecoder('utf-8', { fatal: true });
  return texto.replace(ACENTO_ROTO, (trozo) => {
    const bytes = [];
    for (const letra of trozo) {
      const codigo = /** @type {number} */ (letra.codePointAt(0));
      bytes.push(codigo <= 0xff ? codigo : (BYTE_DE_WINDOWS_1252.get(codigo) ?? -1));
    }
    if (bytes.includes(-1)) return trozo;
    try {
      return utf8.decode(new Uint8Array(bytes));
    } catch {
      return trozo; // no eran bytes de UTF-8: era texto de verdad
    }
  });
}

/**
 * Lee el contenido de un archivo como texto, sea cual sea la codificación con que se guardó:
 * UTF-8 (con o sin la marca BOM) o Windows-1252 (el "CSV" de Excel en Windows). Además arregla
 * los acentos que ya venían rotos dentro del archivo.
 *
 * @param {Uint8Array} bytes
 * @returns {string}
 */
export function leerTextoDeArchivo(bytes) {
  let texto;
  try {
    texto = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    texto = new TextDecoder('windows-1252').decode(bytes);
  }
  return repararAcentos(texto.replace(/^\uFEFF/, ''));
}

/**
 * Arregla los acentos rotos en todos los textos de unos datos guardados (listas y objetos, a
 * cualquier profundidad). No cambia lo que recibe: devuelve una copia y cuántos textos cambiaron.
 *
 * @template T
 * @param {T} valor
 * @returns {{valor: T, cambios: number}}
 */
export function repararAcentosEnDatos(valor) {
  let cambios = 0;
  /** @param {any} v @returns {any} */
  const recorrer = (v) => {
    if (typeof v === 'string') {
      const arreglado = repararAcentos(v);
      if (arreglado !== v) cambios++;
      return arreglado;
    }
    if (Array.isArray(v)) return v.map(recorrer);
    if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, recorrer(x)]));
    return v;
  };
  const copia = recorrer(valor);
  return { valor: copia, cambios };
}
