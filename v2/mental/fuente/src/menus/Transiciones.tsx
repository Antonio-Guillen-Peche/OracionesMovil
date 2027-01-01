import { useLayoutEffect, useRef, type RefObject } from 'react';
import './menus.css';

// tab: cambio de pestaña. forward y back: entrar y volver. open y close: abrir y cerrar el reproductor.
export type Paso = 'tab' | 'forward' | 'back' | 'open' | 'close';

interface Pantalla { elemento: HTMLElement; arriba: number }

// React ya ha retirado la pantalla anterior. Vuelve un instante, sin foco ni toques,
// al mismo sitio en que estaba, y se borra al terminar de desvanecerse.
function despedir({ elemento, arriba }: Pantalla, siguiente: HTMLElement, paso: Paso) {
  document.querySelector('[data-em-sale]')?.remove();
  delete elemento.dataset.emPaso;
  elemento.dataset.emSale = paso;
  elemento.inert = true;
  elemento.style.top = arriba + 'px';
  siguiente.before(elemento);
  Promise.allSettled(elemento.getAnimations().map(a => a.finished)).then(() => elemento.remove());
}

// Cada ruta monta su propio contenido con key. Las barras no se animan y la pantalla
// nueva responde desde el primer momento. «recordar» se llama justo antes de cambiar de ruta.
export function usePaso<R>(
  ref: RefObject<HTMLElement | null>, ruta: R, sentido: (desde: R, hasta: R) => Paso | null,
) {
  const anterior = useRef(ruta);
  const pantalla = useRef<Pantalla | null>(null);
  useLayoutEffect(() => {
    const desde = anterior.current;
    const saliente = pantalla.current;
    anterior.current = ruta;
    pantalla.current = null;
    if (desde === ruta || !ref.current || document.hidden) return;
    const paso = sentido(desde, ruta);
    if (!paso) return;
    ref.current.dataset.emPaso = paso;
    if (saliente && saliente.elemento !== ref.current) despedir(saliente, ref.current, paso);
  }, [ref, ruta, sentido]);
  return function recordar() {
    const elemento = ref.current;
    if (elemento) pantalla.current = { elemento, arriba: elemento.getBoundingClientRect().top };
  };
}

// La posición y el ancho se ajustan a las columnas de cada aplicación.
export function Indicador({ desplazamiento, tab }: { desplazamiento: string; tab?: string }) {
  return <span aria-hidden="true" className="indicador em-indicador" data-tab={tab}
    style={{ transform: 'translateX(' + desplazamiento + ')' }} />;
}
