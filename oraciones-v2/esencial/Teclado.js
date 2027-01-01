import './teclado.css';

const editable = 'textarea,input:not([type]),input:is([type=text],[type=search],[type=email],[type=url],[type=tel],[type=password],[type=number]),[contenteditable=true]';
const campoDeBusqueda = 'input[type="search"],[role="search"] textarea';
const propiedades = ['--em-desfase', '--em-visible', '--em-inferior', '--em-barra', '--em-pan-busqueda', '--em-alto-lista'];

export function adaptarTeclado() {
  const ventana = window.visualViewport;
  if (!ventana) return;

  const raiz = document.documentElement;
  let sesion = null, toque = null, cuadro = 0, altoAnterior = 0;
  let revisar = false;

  function escribe(campo) {
    return campo?.matches?.(editable) && !campo.readOnly;
  }

  function quitar() {
    delete raiz.dataset.emTeclado;
    raiz.removeAttribute('data-teclado-busqueda');
    for (const nombre of propiedades) raiz.style.removeProperty(nombre);
    altoAnterior = 0;
  }

  function descubrirCampo(campo, dialogo, alto, y, barra) {
    const area = campo.closest('.modal-content');
    const limite = area?.getBoundingClientRect();
    const arriba = limite?.top ?? y + barra;
    const abajo = limite?.bottom ?? y + alto;
    const r = campo.getBoundingClientRect();
    const margen = Math.max(0, Math.min(10, (abajo - arriba - r.height) / 2));
    const cambio = r.top < arriba + margen ? r.top - arriba - margen :
      Math.max(0, r.bottom - abajo + margen);
    if (area) area.scrollTop += cambio;
    else if (cambio && !dialogo) window.scrollBy(0, cambio);
  }

  function conservarPosicion(campo, alto, y, barra) {
    const desplazamiento = window.scrollY - sesion.posicion;
    // Si apenas cabe el teclado en horizontal, dejar que Safari descubra el campo.
    const cabe = sesion.arriba >= barra - 1 && sesion.arriba + campo.offsetHeight <= alto - 6;
    if (!cabe) return raiz.style.removeProperty('--em-pan-busqueda');
    raiz.style.setProperty('--em-pan-busqueda', y + 'px');
    // La primera panorámica del teclado puede cambiar la página y la ventana visible por separado.
    if (Math.abs(desplazamiento) > 1) window.scrollTo({ top: sesion.posicion, behavior: 'instant' });
  }

  function ajustar() {
    cuadro = 0;
    if (!sesion) return;
    const campo = sesion.campo;
    const editando = campo === document.activeElement;
    const alto = Math.round(ventana.height);
    const y = Math.max(0, Math.round(ventana.offsetTop));
    const recorte = Math.max(0, window.innerHeight - alto);
    if (sesion.ancho !== window.innerWidth) {
      // Una orientación nueva tiene una posición y una altura propias.
      sesion.anclar = false;
      sesion.ancho = window.innerWidth;
      sesion.alto = window.innerHeight;
    }
    const teclado = Math.max(recorte, sesion.alto - alto) >= 80;
    const dialogo = document.querySelector('dialog[open]');
    const busqueda = sesion.busqueda && !dialogo;
    const barra = document.querySelector('header:is(.bar,#barra,.em-cabecera)')?.offsetHeight ?? 0;
    if (!alto || Math.abs(ventana.scale - 1) > 0.01) { quitar(); return; }
    if (busqueda && sesion.anclar && campo.isConnected) conservarPosicion(campo, alto, y, barra);
    else raiz.style.removeProperty('--em-pan-busqueda');
    if (!y && !recorte && !teclado) {
      quitar();
      if (!editando) sesion = null;
      revisar = false;
      return;
    }

    raiz.dataset.emTeclado = dialogo ? 'dialogo' : busqueda ? 'busqueda' : 'pagina';
    raiz.toggleAttribute('data-teclado-busqueda', busqueda && teclado);
    raiz.style.setProperty('--em-desfase', y + 'px');
    raiz.style.setProperty('--em-visible', alto + 'px');
    raiz.style.setProperty('--em-inferior', Math.max(0, recorte - y) + 'px');
    raiz.style.setProperty('--em-barra', barra + 'px');
    const lista = busqueda && campo.closest('[role="search"]')?.querySelector('[data-lista-busqueda]');
    if (lista) {
      const disponible = y + alto - lista.getBoundingClientRect().top - 8;
      raiz.style.setProperty('--em-alto-lista', Math.max(50, Math.floor(disponible)) + 'px');
    }

    if (!busqueda && editando && (revisar || !altoAnterior || alto < altoAnterior)) {
      descubrirCampo(campo, dialogo, alto, y, barra);
    }
    revisar = false;
    altoAnterior = alto;
  }

  function pedir(evento) {
    if (!sesion || cuadro) return;
    if (evento?.type === 'focusin' || evento?.type === 'resize') revisar = true;
    cuadro = requestAnimationFrame(ajustar);
  }

  document.addEventListener('pointerdown', evento => {
    const campo = evento.target;
    toque = evento.pointerType !== 'mouse' && campo?.matches?.(campoDeBusqueda)
      ? { campo, posicion: window.scrollY, arriba: campo.getBoundingClientRect().top, momento: evento.timeStamp } : null;
  }, { capture: true, passive: true });

  document.addEventListener('focusin', evento => {
    if (!escribe(evento.target)) return;
    const campo = evento.target;
    const busqueda = campo.matches(campoDeBusqueda);
    const pulsado = toque?.campo === campo && evento.timeStamp - toque.momento < 1000;
    sesion = {
      campo,
      busqueda,
      posicion: pulsado ? toque.posicion : window.scrollY,
      arriba: pulsado ? toque.arriba : campo.getBoundingClientRect().top,
      alto: Math.max(window.innerHeight, ventana.height),
      ancho: window.innerWidth,
      anclar: busqueda && (pulsado || matchMedia('(pointer:coarse)').matches),
    };
    toque = null;
    pedir(evento);
  });

  function dejarMover(evento) {
    if (!sesion?.anclar) return;
    if (evento.target?.closest?.('[data-lista-busqueda],input,textarea')) return;
    sesion.anclar = false;
    pedir();
  }
  for (const tipo of ['touchmove', 'wheel']) document.addEventListener(tipo, dejarMover, { capture: true, passive: true });
  for (const tipo of ['resize', 'scroll']) ventana.addEventListener(tipo, pedir, { passive: true });
  for (const tipo of ['focusout', 'visibilitychange', 'input']) document.addEventListener(tipo, pedir);
  for (const tipo of ['pageshow', 'resize', 'scroll']) window.addEventListener(tipo, pedir, { passive: true });
  window.addEventListener('hashchange', dejarMover, { capture: true });
}
