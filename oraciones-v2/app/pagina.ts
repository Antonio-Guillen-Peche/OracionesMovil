// Lo único que se desplaza en la app es el contenido. La cabecera y los menús quedan fuera.
export const pagina = () => document.getElementById('contenido')!;
export const alInicio = () => { pagina().scrollTop = 0; };
export const alFinal = (margen = 4) => {
  const { scrollTop, clientHeight, scrollHeight } = pagina();
  return scrollTop + clientHeight >= scrollHeight - margen;
};
