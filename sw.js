'use strict';
const base = self.registration.scope;
const prefix = 'oraciones-movil:' + base + ':';
const name = prefix + 'ba004b1defdff658';
const files = [
  './',
  'actualizaciones.js',
  'gestos.js',
  'datos.js',
  'icono-oraciones2-180.png',
  'icono-oraciones2-192.png',
  'icono-oraciones2-512.png',
  'icono-oraciones2-maskable.png',
  'instalacion.js',
  'lector.css',
  'libro.js',
  'libro.svg',
  'manifest.webmanifest',
  'manrope.woff2',
  'movil.css',
  'movimiento.js',
  'oraciones.js',
  'signos.woff',
  'texto.js',
  'utilidades.js',
  'voz.js',
];
const urls = files.map((f) => new URL(f, base).href);
const versiones = gestionarVersiones(prefix, name, urls);
async function install() {
  const cache = await caches.open(name);
  await cache.addAll(urls.map(url => new Request(url, { cache: 'reload' })));
}
self.addEventListener('install', event => {
  event.waitUntil((async () => {
    await install();
    if (await caches.has(prefix + 'seleccion')) await self.skipWaiting();
  })());
});
self.addEventListener('activate', e => e.waitUntil(versiones.activar()));
self.addEventListener('message', e => {
  if (versiones.mensaje(e) || e.data !== 'ready' || !e.ports[0]) return;
  e.waitUntil(versiones.elegida().then(versiones.completa).catch(() => false).then(ready => e.ports[0].postMessage(ready)));
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(base)) return;
  const url = new URL(e.request.url);
  url.search = '';
  const href = url.href === base + 'index.html' ? base : url.href;
  if (!urls.includes(href) && !/^arranque-\d+x\d+\.png$/.test(href.slice(base.length))) return;
  e.respondWith((async () => {
    const cache = await caches.open((await versiones.elegida()).nombre);
    const local = await cache.match(href);
    if (local) return local;
    const red = await fetch(e.request);
    if (red.ok) await cache.put(href, red.clone()).catch(() => {});
    return red;
  })());
});

function gestionarVersiones(prefijo, nombre, archivos, lector = '') {
  const publicada = { nombre, archivos, lector };
  const registro = prefijo + 'seleccion';
  const clave = self.registration.scope + '__version-local__';
  let seleccion;

  async function guardar(version) {
    const cache = await caches.open(registro);
    await cache.put(clave, new Response(JSON.stringify(version)));
    seleccion = Promise.resolve(version);
    return version;
  }

  async function leer() {
    const cache = await caches.open(registro);
    const guardada = await cache.match(clave);
    if (guardada) {
      const datos = await guardada.json().catch(() => null);
      if (datos?.nombre?.startsWith(prefijo) && Array.isArray(datos.archivos) &&
          (await caches.keys()).includes(datos.nombre)) return datos;
    }
    // Primer uso o almacenamiento eliminado por el dispositivo.
    return guardar(publicada);
  }

  function elegida() {
    if (!seleccion) seleccion = leer().catch((error) => {
      seleccion = null;
      throw error;
    });
    return seleccion;
  }

  async function activar() {
    const anterior = await elegida();
    const conservar = [registro, nombre, lector, anterior.nombre, anterior.lector];
    const obsoletas = (await caches.keys()).filter((k) => k.startsWith(prefijo) && !conservar.includes(k));
    await Promise.all(obsoletas.map((k) => caches.delete(k)));
    await self.clients.claim();
  }

  async function completa(version) {
    const cache = await caches.open(version.nombre);
    const disponibles = new Set((await cache.keys()).map((r) => r.url));
    return version.archivos.every((url) => disponibles.has(url));
  }

  async function responder(datos) {
    const actual = await elegida();
    if (datos.tipo === 'instalar-version') {
      // Una confirmación pendiente no autoriza otra publicación posterior.
      if (datos.version !== nombre || !(await completa(publicada))) return { ok: false };
      await guardar(publicada);
      return { ok: true };
    }
    if (actual.nombre !== nombre && await completa(publicada)) return { version: nombre };
    return {};
  }

  function mensaje(e) {
    if (!['consultar-version', 'instalar-version'].includes(e.data?.tipo) || !e.ports[0]) return false;
    e.waitUntil(responder(e.data).catch(() => ({ ok: false })).then((datos) => e.ports[0].postMessage(datos)));
    return true;
  }
  return { activar, elegida, completa, mensaje };
}
