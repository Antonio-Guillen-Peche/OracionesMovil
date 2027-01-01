import './teclado.css';

const editable = 'textarea,input:not([type]),input:is([type=text],[type=search],[type=email],[type=url],[type=tel],[type=password],[type=number]),[contenteditable=true]';
const campoDeBusqueda = 'input[type="search"],[role="search"] textarea';
const propiedades = ['--em-desfase', '--em-visible', '--em-inferior', '--em-barra', '--em-alto-lista'];

export function adaptarTeclado() {
  const ventana = window.visualViewport;
  if (!ventana) return;

  const raiz = document.documentElement;
  let sesion = null, toque = null, cuadro = 0, altoAnterior = 0;
  let revisar = false, esperaDesfase = 0, bordeAnterior;

  function escribe(campo) {
    return campo?.matches?.(editable) && !campo.readOnly;
  }

  // Fuera de las ventanas, los campos están en el contenido, que es lo único que se desplaza.
  function marco(campo) {
    return campo.closest('dialog') ? null : campo.closest('#contenido');
  }

  function arribaEnPantalla(campo, pagina) {
    const arriba = campo.getBoundingClientRect().top;
    if (!pagina) return arriba;
    const altura = document.getElementById('barra')?.offsetHeight ?? 0;
    return arriba - pagina.getBoundingClientRect().top + altura;
  }

  function quitar() {
    delete raiz.dataset.emTeclado;
    raiz.removeAttribute('data-teclado-en-pagina');
    raiz.removeAttribute('data-campo-tapado');
    for (const nombre of propiedades) raiz.style.removeProperty(nombre);
    altoAnterior = 0;
  }

  function liberarBorde() {
    if (bordeAnterior === undefined) return;
    if (bordeAnterior) raiz.style.setProperty('--top', bordeAnterior);
    else raiz.style.removeProperty('--top');
    bordeAnterior = undefined;
  }

  function desfaseAsentado(sesionActual, y, alto) {
    if (sesionActual.y === y && sesionActual.altoVisible === alto) return sesionActual.asentado;
    sesionActual.y = y;
    sesionActual.altoVisible = alto;
    sesionActual.estable = false;
    sesionActual.revelado = false;
    clearTimeout(esperaDesfase);
    if (!y) sesionActual.asentado = 0;
    // Durante la transición iOS anuncia una posición intermedia antes de pintar la ventana.
    esperaDesfase = setTimeout(() => {
      if (sesion !== sesionActual) return;
      sesion.asentado = y;
      sesion.estable = true;
      pedir();
    }, 190);
    return sesionActual.asentado;
  }

  function descubrirCampo(campo, dialogo, alto, y, barra) {
    const area = campo.closest('.modal-content') || marco(campo);
    const limite = area?.getBoundingClientRect();
    const arriba = limite?.top ?? y + barra;
    // El contenido continúa por detrás del teclado.
    const abajo = Math.min(limite?.bottom ?? Infinity, y + alto);
    const r = campo.getBoundingClientRect();
    const margen = Math.max(0, Math.min(10, (abajo - arriba - r.height) / 2));
    const cambio = r.top < arriba + margen ? r.top - arriba - margen :
      Math.max(0, r.bottom - abajo + margen);
    if (area) area.scrollTop += cambio;
  }

  function seVeEntero(campo, alto, barra) {
    return sesion.arriba >= barra - 1 && sesion.arriba + campo.offsetHeight <= alto - 6;
  }

  function conservarPosicion(campo, alto, barra) {
    // Si apenas cabe el teclado en horizontal, dejar que Safari descubra el campo.
    if (!seVeEntero(campo, alto, barra)) return false;
    if (Math.abs(sesion.pagina.scrollTop - sesion.posicion) > 1) sesion.pagina.scrollTop = sesion.posicion;
    return true;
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
      liberarBorde();
    }
    // Sin un campo en edición no hay teclado, aunque iOS tarde en dar la altura nueva si la página se está moviendo.
    const teclado = editando && Math.max(recorte, sesion.alto - alto) >= 80;
    const dialogo = document.querySelector('dialog[open]');
    const busqueda = sesion.busqueda && !dialogo;
    const barra = document.querySelector('header:is(.bar,#barra,.em-cabecera)')?.offsetHeight ?? 0;
    if (!alto || Math.abs(ventana.scale - 1) > 0.01) { quitar(); return; }
    const anclada = !dialogo && sesion.pagina && sesion.anclar && campo.isConnected && conservarPosicion(campo, alto, barra);
    const desfase = dialogo ? y : desfaseAsentado(sesion, y, alto);
    if (!y && !recorte && !teclado) {
      quitar();
      if (!editando) {
        clearTimeout(esperaDesfase);
        liberarBorde();
        sesion = null;
      }
      revisar = false;
      return;
    }

    raiz.dataset.emTeclado = dialogo ? 'dialogo' : 'pagina';
    raiz.toggleAttribute('data-teclado-en-pagina', !dialogo && teclado);
    raiz.toggleAttribute('data-campo-tapado', !dialogo && teclado && !seVeEntero(campo, alto, barra));
    raiz.style.setProperty('--em-desfase', desfase + 'px');
    raiz.style.setProperty('--em-visible', alto + 'px');
    raiz.style.setProperty('--em-inferior', (editando ? Math.max(0, recorte - y) : 0) + 'px');
    raiz.style.setProperty('--em-barra', barra + 'px');
    const lista = busqueda && campo.closest('[role="search"]')?.querySelector('[data-lista-busqueda]');
    if (lista) {
      const disponible = desfase + alto - lista.getBoundingClientRect().top - 8;
      raiz.style.setProperty('--em-alto-lista', Math.max(50, Math.floor(disponible)) + 'px');
    }

    if (dialogo && editando && (revisar || !altoAnterior || alto < altoAnterior)) {
      descubrirCampo(campo, dialogo, alto, y, barra);
    }
    if (!dialogo && editando && !anclada && !sesion.manual && sesion.estable && !sesion.revelado) {
      sesion.revelado = true;
      descubrirCampo(campo, null, alto, desfase, barra);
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
    toque = null;
    if (evento.pointerType === 'mouse' || !escribe(campo) || campo.closest('dialog')) return;
    const pagina = marco(campo);
    toque = {
      campo, posicion: pagina?.scrollTop ?? 0, arriba: arribaEnPantalla(campo, pagina),
      margen: getComputedStyle(raiz).getPropertyValue('--top').trim(),
      x: evento.clientX, y: evento.clientY, momento: evento.timeStamp,
    };
  }, { capture: true, passive: true });

  document.addEventListener('pointerup', evento => {
    if (evento.target !== toque?.campo || document.activeElement === toque.campo ||
        evento.timeStamp - toque.momento > 500 ||
        Math.hypot(evento.clientX - toque.x, evento.clientY - toque.y) > 8) return;
    // El toque sigue llegando al campo y coloca el cursor donde toca el usuario.
    toque.campo.focus({ preventScroll: true });
  }, true);

  function campoTocado(evento) {
    const tocado = evento.target;
    const pagina = tocado.closest?.('#contenido');
    if (!pagina || tocado.closest('button,a')) return null;
    const delRotulo = tocado.closest('label')?.control;
    if (escribe(delRotulo)) return delRotulo;
    return [...pagina.querySelectorAll('input')].find(campo => {
      const r = campo.getBoundingClientRect();
      return escribe(campo) && evento.clientX >= r.left && evento.clientX <= r.right &&
        evento.clientY >= r.top && evento.clientY <= r.bottom;
    });
  }

  // Activado con preventScroll, el campo no hace que el iPhone desplace la ventana entera.
  function activarCampo(evento) {
    const campo = campoTocado(evento);
    if (!campo || campo === document.activeElement) return;
    evento.preventDefault();
    campo.focus({ preventScroll: true });
    if (campo.matches('input:not([type]),[type=text],[type=search]')) {
      campo.setSelectionRange(campo.value.length, campo.value.length);
    }
  }
  document.addEventListener('click', activarCampo, true);

  document.addEventListener('focusin', evento => {
    if (!escribe(evento.target)) return;
    const campo = evento.target;
    const pagina = marco(campo);
    const busqueda = campo.matches(campoDeBusqueda) && !campo.closest('dialog');
    const pulsado = toque?.campo === campo && evento.timeStamp - toque.momento < 1000;
    const anclar = !campo.closest('dialog') && (pulsado || matchMedia('(pointer:coarse)').matches);
    clearTimeout(esperaDesfase);
    if (anclar && bordeAnterior === undefined) {
      const margen = pulsado ? toque.margen : getComputedStyle(raiz).getPropertyValue('--top').trim();
      if (margen) {
        bordeAnterior = raiz.style.getPropertyValue('--top');
        raiz.style.setProperty('--top', margen);
      }
    } else if (!anclar) liberarBorde();
    sesion = {
      campo,
      pagina,
      busqueda,
      posicion: pulsado ? toque.posicion : pagina?.scrollTop ?? 0,
      arriba: pulsado ? toque.arriba : arribaEnPantalla(campo, pagina),
      alto: Math.max(window.innerHeight, ventana.height),
      ancho: window.innerWidth,
      anclar,
      // Al pasar de un campo a otro el teclado sigue abierto y la ventana, desplazada.
      asentado: sesion?.asentado ?? 0,
    };
    toque = null;
    pedir(evento);
  });

  function dejarMover(evento) {
    if (!sesion || sesion.manual) return;
    if (evento.target?.closest?.('[data-lista-busqueda],input,textarea')) return;
    sesion.anclar = false;
    sesion.manual = true;
    pedir();
  }
  for (const tipo of ['touchmove', 'wheel']) document.addEventListener(tipo, dejarMover, { capture: true, passive: true });
  for (const tipo of ['resize', 'scroll']) ventana.addEventListener(tipo, pedir, { passive: true });
  for (const tipo of ['focusout', 'visibilitychange', 'input']) document.addEventListener(tipo, pedir);
  for (const tipo of ['pageshow', 'resize']) window.addEventListener(tipo, pedir, { passive: true });
  document.addEventListener('scroll', pedir, { capture: true, passive: true });
  window.addEventListener('hashchange', dejarMover, { capture: true });
}
