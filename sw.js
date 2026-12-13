// Service worker: guarda en el celular una copia de la app para que abra sin internet.
//
// AL PUBLICAR UN CAMBIO hay que subir el número de VERSION. Si no, el celular sigue usando la
// copia vieja. Y si se agrega un archivo a la app, hay que sumarlo a ARCHIVOS.
//
// SI CAMBIA EL ÍCONO, el archivo tiene que cambiar de nombre (07/12/2026: icono-*.png pasó a
// marino-*.png). Chrome en Android guarda el ícono de la app instalada y sólo lo cambia si ve
// en el manifiesto un ícono distinto.

const VERSION = 'registrador-v11';

const ARCHIVOS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/estilos.css',
  './js/alimentos.js',
  './js/almacen.js',
  './js/app.js',
  './js/comidas.js',
  './js/deporte.js',
  './js/exportar.js',
  './js/fechas.js',
  './js/graficos.js',
  './js/guardados.js',
  './js/habitos.js',
  './js/listas.js',
  './js/modulos.js',
  './js/peso.js',
  './js/tareas.js',
  './js/numeros.js',
  './js/objetivos.js',
  './js/categorias.js',
  './js/panel.js',
  './js/pantalla.js',
  './js/respaldo.js',
  './js/resumen.js',
  './js/textos.js',
  './js/tiempo.js',
  './js/validar.js',
  './iconos/marino.svg',
  './iconos/marino-192.png',
  './iconos/marino-512.png',
];

// Al instalarse: guardar la copia de todos los archivos. Se piden con cache: 'reload' para que
// vengan de internet y no de la memoria del navegador: GitHub Pages deja guardar cada archivo
// 10 minutos, y si no, una versión nueva podía quedar con un archivo de la anterior.
self.addEventListener('install', (evento) => {
  evento.waitUntil(
    caches.open(VERSION).then((cache) => cache.addAll(ARCHIVOS.map((archivo) => new Request(archivo, { cache: 'reload' })))),
  );
});

// Al activarse: borrar las copias de versiones viejas. Sólo las de esta app (el prefijo es su nombre viejo), porque todas
// las apps de brunenjere.github.io comparten el mismo lugar.
self.addEventListener('activate', (evento) => {
  evento.waitUntil(
    caches
      .keys()
      .then((nombres) =>
        Promise.all(
          nombres
            .filter((nombre) => nombre.startsWith('registrador-') && nombre !== VERSION)
            .map((nombre) => caches.delete(nombre)),
        ),
      ),
  );
});

// Cada vez que la app pide un archivo: darlo desde la copia y, si no está, buscarlo en internet.
self.addEventListener('fetch', (evento) => {
  if (evento.request.method !== 'GET') return;
  evento.respondWith(
    caches.match(evento.request).then((guardado) => guardado || fetch(evento.request)),
  );
});

// Cuando la app avisa que se tocó "Recargar", la versión nueva deja de esperar y toma el control.
self.addEventListener('message', (evento) => {
  if (evento.data === 'activar') self.skipWaiting();
});
