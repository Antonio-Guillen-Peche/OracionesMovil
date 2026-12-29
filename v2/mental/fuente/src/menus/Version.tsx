import { useEffect, useRef } from 'react';
import { version } from '../../package.json';
import { abrirActualizaciones } from '../../../../../actualizaciones.js';

export function VersionElegida({ cerrar, ocupada=false }: { cerrar:()=>void; ocupada?:boolean }) {
  const actual = useRef({ cerrar, ocupada });
  actual.current = { cerrar, ocupada };
  useEffect(() => abrirActualizaciones({
    nombre: 'Oración mental', version, ocupada: () => actual.current.ocupada,
  }, () => actual.current.cerrar()), []);
  return null;
}
