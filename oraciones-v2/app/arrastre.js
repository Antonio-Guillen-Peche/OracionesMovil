// Con el teclado abierto, el iPhone mueve la ventana entera en vez de la lista y parece atascada.
// Como en las apps del sistema: al arrastrar, el buscador o el formulario de intenciones suelta el teclado.
const cierraAlArrastrar = e => e?.matches?.('input,textarea') &&
  (e.type === 'search' || e.enterKeyHint === 'search' || !!e.closest('[role=search],main[data-intenciones]'));
let inicio = null;
addEventListener('touchstart', e => {
  const campo = document.activeElement, t = e.touches[0];
  const enLista = e.target?.closest?.('[data-lista-busqueda]');
  inicio = e.touches.length === 1 && cierraAlArrastrar(campo) && !enLista ? { x: t.clientX, y: t.clientY, dentro: e.target === campo } : null;
}, { capture: true, passive: true });
addEventListener('touchmove', e => {
  if (!inicio) return;
  const t = e.touches[0], dx = Math.abs(t.clientX - inicio.x), dy = Math.abs(t.clientY - inicio.y);
  if (Math.max(dx, dy) < 9) return;
  // El campo y las sugerencias conservan su propio desplazamiento.
  const cerrar = dy > dx && !inicio.dentro;
  inicio = null;
  if (cerrar && cierraAlArrastrar(document.activeElement)) document.activeElement.blur();
}, { capture: true, passive: true });

// Con una ventana o un buscador abiertos, la página de detrás no se mueve. Tampoco la ventana en intenciones. El iPhone le pasa
// el gesto cuando lo que se toca no puede desplazarse más en ese sentido.
const CAPAS = 'dialog[open],.pantalla-busqueda,.bq-activa,#misal,main[data-intenciones]';
const capaAbierta = nodo => {
  const capas = [...document.querySelectorAll(CAPAS)].filter(c => c.getClientRects().length);
  // La última ventana modal queda por encima de todo lo demás.
  return capas.filter(c => c.matches('dialog')).pop() || capas.find(c => c.contains(nodo));
};
function puedeMoverse(nodo, capa, dx, dy) {
  const vertical = Math.abs(dy) >= Math.abs(dx), d = vertical ? dy : dx;
  for (let n = nodo; n && capa.contains(n); n = n.parentElement) {
    const queda = vertical ? n.scrollHeight - n.clientHeight : n.scrollWidth - n.clientWidth;
    if (queda < 2) continue;
    const e = getComputedStyle(n);
    if (!/auto|scroll/.test(vertical ? e.overflowY : e.overflowX)) continue;
    const s = vertical ? n.scrollTop : n.scrollLeft;
    if (d > 0 ? s > 0 : s < queda - 1) return true;
  }
  return false;
}
let gesto = null;
addEventListener('touchstart', e => {
  const t = e.touches[0], nodo = e.target, capa = e.touches.length === 1 && nodo.closest && capaAbierta(nodo);
  gesto = capa && !nodo.closest('input[type=range]')
    ? { x: t.clientX, y: t.clientY, a: e.timeStamp, nodo, capa, campo: nodo === document.activeElement && nodo.matches('input,textarea') } : null;
}, { capture: true, passive: true });
addEventListener('touchmove', e => {
  if (!gesto) return;
  const t = e.touches[0], dx = t.clientX - gesto.x, dy = t.clientY - gesto.y;
  if (!dx && !dy) return;
  // Mantener pulsado el campo mueve el cursor.
  if (gesto.campo && e.timeStamp - gesto.a > 350 || puedeMoverse(gesto.nodo, gesto.capa, dx, dy)) gesto = null;
  else if (e.cancelable) e.preventDefault();
}, { capture: true, passive: false });
