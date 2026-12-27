import test from 'node:test'
import assert from 'node:assert/strict'
import { crearSesion } from '../src/sesionAudio.js'

function caso() {
  const sistema = Object.assign(new EventTarget(), { type: 'auto', state: 'inactive' })
  const panel = { playbackState: 'none' }
  const audio = { paused: true, ended: false, error: null, getAttribute: () => 'pista.mp3' }
  const control = crearSesion({ audioSession: sistema, mediaSession: panel })
  const cambios = []
  const desconectar = control.escuchar(audio, () => cambios.push('play'))
  const estado = (e) => {
    sistema.state = e
    sistema.dispatchEvent(new Event('statechange'))
  }
  return { sistema, panel, audio, control, cambios, estado, desconectar }
}

test('El audio se solicita al reproducir y se libera al pausar y cerrar', () => {
  const { sistema, panel, control } = caso()
  assert.equal(sistema.type, 'auto')
  assert.equal(panel.playbackState, 'none')
  control.preparar()
  control.sonando()
  assert.equal(sistema.type, 'playback')
  assert.equal(panel.playbackState, 'playing')
  control.liberar()
  assert.equal(sistema.type, 'auto')
  assert.equal(panel.playbackState, 'paused')
  control.preparar()
  control.liberar('none')
  assert.equal(panel.playbackState, 'none')
  assert.equal(sistema.type, 'auto')
})

test('Un corte comunicado por el sistema permite un solo intento cuando vuelve el audio', () => {
  const { control, estado, cambios } = caso()
  control.preparar()
  control.sonando()
  estado('interrupted')
  control.pausaExterna()
  estado('inactive')
  assert.deepEqual(cambios, [])
  estado('active')
  estado('active')
  assert.deepEqual(cambios, ['play'])
})

test('Respeta una pausa manual, el cierre y una pausa normal del sistema', () => {
  for (const motivo of ['pausa', 'cierre', 'externa', 'desmontaje']) {
    const { control, estado, cambios, desconectar } = caso()
    control.preparar()
    control.sonando()
    estado(motivo === 'externa' ? 'inactive' : 'interrupted')
    control.pausaExterna()
    if (motivo === 'pausa') control.liberar()
    if (motivo === 'cierre') control.liberar('none')
    if (motivo === 'desmontaje') desconectar()
    estado('active')
    assert.deepEqual(cambios, [], motivo)
  }
})

test('Sin reintentos si ya ha vuelto a sonar, terminó, falló o se quitó la pista', () => {
  for (const cambio of [{ paused: false }, { ended: true }, { error: {} }, { getAttribute: () => null }]) {
    const { control, estado, cambios, audio } = caso()
    control.preparar()
    control.sonando()
    estado('interrupted')
    control.pausaExterna()
    Object.assign(audio, cambio)
    estado('active')
    assert.deepEqual(cambios, [])
  }
})

test('El aviso de interrupción actualiza la pausa aunque el elemento aún indique que está sonando', () => {
  const { control, estado, audio, panel, desconectar } = caso()
  desconectar()
  const eventos = []
  control.escuchar(audio, () => eventos.push('reanudar'), () => {
    eventos.push('interrumpir')
    audio.paused = true
  })
  audio.paused = false
  control.preparar()
  control.sonando()
  estado('interrupted')
  estado('interrupted')
  assert.equal(panel.playbackState, 'paused')
  assert.deepEqual(eventos, ['interrumpir'])
  estado('active')
  estado('active')
  assert.deepEqual(eventos, ['interrumpir', 'reanudar'])
})

test('Los controles del sistema reciben una posición válida y se limpian al cerrar', () => {
  const posiciones = []
  const control = crearSesion({ mediaSession: { setPositionState: p => posiciones.push(p) } })
  control.posicion(NaN, 15, 1)
  control.posicion(100, 160, 1.25)
  control.posicion(100, -1, 0.75)
  control.liberar('none')
  assert.deepEqual(posiciones, [
    { duration:100, position:100, playbackRate:1.25 },
    { duration:100, position:0, playbackRate:0.75 },
    undefined,
  ])
})

test('Funciona sin las API de sesión y conserva una sesión preexistente', () => {
  for (const entorno of [{}, { get audioSession() { throw new Error('No disponible') } },
    { audioSession: { type: 'play-and-record' } }]) {
    const c = crearSesion(entorno)
    const quitar = c.escuchar({}, () => assert.fail())
    c.preparar()
    c.sonando()
    c.pausaExterna()
    c.liberar()
    quitar()
    if (Object.hasOwn(entorno, 'audioSession') && !Object.getOwnPropertyDescriptor(entorno, 'audioSession').get)
      assert.equal(entorno.audioSession.type, 'play-and-record')
  }
})

test('Si la pausa llega antes del aviso de interrupción, reanuda una sola vez al volver', () => {
  const { control, estado, cambios } = caso()
  control.preparar()
  control.sonando()
  estado('active')
  control.pausaExterna()
  estado('interrupted')
  estado('inactive')
  assert.deepEqual(cambios, [])
  estado('active')
  estado('active')
  assert.deepEqual(cambios, ['play'])
})

test('Sin aviso de interrupción no se reanuda después de la pausa', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const { control, estado, cambios, sistema } = caso()
  control.preparar()
  control.sonando()
  estado('active')
  control.pausaExterna()
  t.mock.timers.tick(1000)
  assert.equal(sistema.type, 'auto')
  estado('interrupted')
  estado('active')
  assert.deepEqual(cambios, [])
})

test('La pausa manual y el cierre invalidan un aviso tardío de interrupción', () => {
  for (const salida of ['paused', 'none']) {
    const { control, estado, cambios, panel } = caso()
    control.preparar()
    control.sonando()
    control.pausaExterna()
    control.liberar(salida)
    estado('interrupted')
    estado('active')
    assert.deepEqual(cambios, [])
    assert.equal(panel.playbackState, salida)
  }
})
