// Conservar el toque y el scroll, sin activar el menú ni el arrastre del enlace.
const controles = 'a[href], button, summary';

function protegerControl(evento) {
  if (evento.type === 'contextmenu' && evento.pointerType === 'mouse') return;
  if (evento.target?.closest?.(controles)) evento.preventDefault();
}

window.addEventListener('contextmenu', protegerControl, { capture: true });
window.addEventListener('dragstart', protegerControl, { capture: true });
