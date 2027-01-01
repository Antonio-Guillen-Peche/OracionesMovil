import { execFileSync } from 'node:child_process'
import { mkdirSync, copyFileSync } from 'node:fs'
import { arranque, icono, pantallas } from './pantallas.js'

// Cada pantalla y el HTML se componen con el mismo símbolo y los mismos trazados.
function exportar(nombre, svg) {
  const png = execFileSync('rsvg-convert', ['--format=png'], { input: svg, maxBuffer: 1 << 28 })
  // Sin canal alfa: iOS pinta en negro lo transparente.
  execFileSync('convert', ['png:-', '-alpha', 'off', '-strip', '-define', 'png:compression-level=9', 'PNG24:public/' + nombre], { input: png })
}
mkdirSync('public/arranque', { recursive: true })
for (const n of [180, 192, 512]) {
  exportar('bosque-' + n + '.png', icono(n))
  // Las instalaciones anteriores pueden conservar los nombres iniciales.
  copyFileSync('public/bosque-' + n + '.png', 'public/icono-' + n + '.png')
}
exportar('bosque-maskable-512.png', icono(512, true))
for (const perfil of pantallas) exportar(perfil.archivo, arranque(perfil))
console.log('Se han generado 4 iconos y', pantallas.length, 'pantallas de arranque.')
