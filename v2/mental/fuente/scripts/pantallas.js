import { readFileSync } from 'node:fs'

// Medidas de pantalla en puntos y escala, incluidas las vistas ampliadas.
// iOS utiliza las dimensiones verticales también en las consultas apaisadas.
export const equipos = [
  [440, 956, 3],
  [430, 932, 3],
  [420, 912, 3],
  [402, 874, 3],
  [393, 852, 3],
  [428, 926, 3],
  [390, 844, 3],
  [375, 812, 3],
  [414, 896, 3],
  [414, 896, 2],
  [375, 667, 2],
  [414, 736, 3],
  [320, 568, 2],
  [320, 693, 3],
  [320, 694, 3],
  [375, 667, 3],
  [375, 812, 2],
  [820, 1180, 2],
  [834, 1194, 2],
  [1024, 1366, 2],
  [810, 1080, 2],
  [744, 1133, 2],
  [768, 1024, 2],
  [834, 1112, 2],
  [834, 1210, 2],
  [1032, 1376, 2],
]
export const pantallas = equipos.flatMap(([w, h, dpr]) =>
  ['portrait', 'landscape'].map((orientacion) => {
    const vertical = orientacion === 'portrait'
    const ancho = (vertical ? w : h) * dpr
    const alto = (vertical ? h : w) * dpr
    return {
      ancho,
      alto,
      dpr,
      archivo: 'arranque/bosque-' + ancho + 'x' + alto + '.png',
      media:
        'screen and (device-width:' +
        w +
        'px) and (device-height:' +
        h +
        'px) and (-webkit-device-pixel-ratio:' +
        dpr +
        ') and (orientation:' +
        orientacion +
        ')',
    }
  }),
)

function contenido(ruta) {
  const svg = readFileSync(new URL(ruta, import.meta.url), 'utf8')
  return svg.slice(svg.indexOf('>') + 1, svg.lastIndexOf('</svg>')).trim()
}
const trazo =
  '<g fill="none" stroke-linecap="round" stroke-linejoin="round">' +
  contenido('../public/simbolo.svg') +
  '</g>'
export const marca =
  '<g transform="translate(239.6 -5.5) scale(3.45)">' + trazo + '</g>' + contenido('nombre.svg')
export const vector =
  '<svg viewBox="0 0 700 328" aria-hidden="true" focusable="false">' + marca + '</svg>'

export function arranque({ ancho, alto, dpr }) {
  const lado = Math.min(Math.min(ancho, alto) * 0.7, 392 * dpr)
  return (
    '<svg xmlns="http://www.w3.org/2000/svg" width="' +
    ancho +
    '" height="' +
    alto +
    '">' +
    '<rect width="100%" height="100%" fill="#fff"/>' +
    '<g transform="translate(' +
    ancho / 2 +
    ' ' +
    alto / 2 +
    ') scale(' +
    lado / 700 +
    ') translate(-350 -164)">' +
    marca +
    '</g></svg>'
  )
}

// Símbolo blanco sobre el color de la app, sin nombre.
export function icono(lado, seguro = false) {
  const escala = seguro ? 0.785 : 1
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${lado}" height="${lado}" viewBox="0 0 92 92">
<defs><radialGradient id="fondo" cx="28%" cy="18%" r="105%"><stop stop-color="#6d9a7f"/><stop offset=".5" stop-color="#2f6048"/><stop offset="1" stop-color="#193a2a"/></radialGradient></defs>
<rect width="92" height="92" fill="url(#fondo)"/>
<g transform="translate(46 46) scale(${escala * 0.872}) translate(-32 -32.6)" fill="none" stroke="#fff" stroke-linecap="round" stroke-linejoin="round">
<path d="M32 3.5c-4.6 5.9-5.9 10.5-3.3 14.4 1.4 2 5.2 2 6.6 0 2.6-3.9 1.3-8.5-3.3-14.4Z" fill="#f2c46c" stroke="none"/>
<path d="M32 19.5v4" stroke-width="3"/><rect x="22.8" y="25" width="18.4" height="29" rx="4" stroke-width="5.4"/><path d="M16.4 59.3h31.2" stroke-width="5.4"/></g></svg>`
}
export const enlaces = pantallas
  .map(
    ({ archivo, media }) =>
      '<link rel="apple-touch-startup-image" media="' + media + '" href="./' + archivo + '">',
  )
  .join('\n    ')
