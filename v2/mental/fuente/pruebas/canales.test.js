import { test } from 'node:test'
import assert from 'node:assert/strict'
import { canales, episodios, combinar, buscar, reloj, tituloFuente } from '../src/canales.js'
import { porTiempo, siguienteDelDia } from '../src/escucha.js'
import { iniciar, restante, pausa } from '../src/tiempo.js'
import inicial from '../src/inicial.json' with { type: 'json' }

const [diez, brage, palabra, rezar] = canales
function crear(c = brage, otros = {}) {
  return {
    kind: 'podcast-episode',
    episodeContentType: 'audio',
    collectionId: c.coleccion,
    trackId: 1234,
    trackName: '2474. San José y la confianza',
    releaseDate: '2026-12-17T23:00:00Z',
    episodeUrl: 'https://' + c.host + '/episodio.mp3',
    trackTimeMillis: 1220000,
    ...otros,
  }
}
const lista = (canal, ...items) => episodios(canal, { results: items })

test('10 Minutos con Jesús usa la fecha de la meditación, incluso si se publica la víspera', () => {
  const [m] = lista(
    diez,
    crear(diez, {
      releaseDate: '2026-12-17T18:00:00Z',
      trackName: '18-12-2026 En la escuela de Jesús - 10 Minutos con Jesús',
    }),
  )
  assert.equal(m.fecha, '2026-12-18')
  assert.equal(m.titulo, 'En la escuela de Jesús')
  assert.equal(m.duracion, 1220)
})
test('Las fechas sin prefijo usan la hora de Madrid en invierno y en verano', () => {
  const [a, b] = lista(brage, crear(), crear(brage, { releaseDate: '2026-06-30T22:15:00Z' }))
  assert.equal(a.fecha, '2026-12-18')
  assert.equal(b.fecha, '2026-07-01')
  assert.equal(a.titulo, 'San José y la confianza')
})
test('Se ocultan los episodios reservados y se rechazan otros canales, enlaces y vídeos', () => {
  const malas = [
    { trackName: 'Episodio exclusivo para mecenas' },
    { description: 'Episodio exclusivo para fans' },
    { trackName: 'Solo para suscriptores' },
    { episodeUrl: 'http://www.ivoox.com/ejemplo.mp3' },
    { episodeUrl: 'https://www.ivoox.com.ejemplo.invalid/falso.mp3' },
    { episodeUrl: 'javascript:alert(1)' },
    { collectionId: 345 },
    { releaseDate: 'ayer' },
    { episodeContentType: 'video' },
    { episodeUrl: null },
  ]
  assert.deepEqual(lista(brage, ...malas.map((x) => crear(brage, x))), [])
})
test('Unir actualizaciones no duplica el catálogo, conserva días previos y ordena los canales', () => {
  const [a] = lista(brage, crear())
  const [b] = lista(diez, crear(diez))
  const [c] = lista(palabra, crear(palabra))
  const viejo = { ...b, titulo: 'Título anterior' }
  const extra = { ...b, id: 'otra', fecha: '2026-12-15' }
  assert.deepEqual(combinar([c, a, b], [viejo, extra]), [b, a, c, extra])
})
test('La búsqueda admite acentos, temas, autor, fecha y palabras en distinto orden', () => {
  const [m] = lista(brage, crear(brage, { shortDescription: 'Contemplar la Navidad' }))
  assert.deepEqual(buscar([m], { texto: 'navidad JOSE' }), [m])
  assert.deepEqual(buscar([m], { texto: 'brage confianza', canal: 'brage', fecha: '2026-12-18' }), [m])
  assert.deepEqual(buscar([m], { canal: 'diez' }), [])
  assert.deepEqual(buscar([m], { fecha: '2026-12-11' }), [])
})
test('Palabra de Vida conserva la fecha y puede buscarse por canal y predicador', () => {
  const [m] = lista(palabra, crear(palabra, {
    trackName: 'Viernes 25 de diciembre - Lucas 2, 1-14. Hoy nos ha nacido un Salvador.',
    releaseDate: '2026-12-25T04:00:00Z',
    trackTimeMillis: 203000,
  }))
  assert.equal(m.fecha, '2026-12-25')
  assert.equal(m.duracion, 203)
  assert.equal(tituloFuente(m), 'Palabra de Vida · D. Jesús Higueras')
  assert.deepEqual(buscar([m], { texto: 'higueras salvador', canal: 'palabra' }), [m])
  assert.deepEqual(buscar([m], { canal: 'brage' }), [])
})
test('Rezar Hoy separa título, sacerdote y tema, y pasa la del domingo a su día', () => {
  const caso = (trackName, releaseDate = '2027-01-01T01:00:00Z') => {
    const [m] = lista(rezar, crear(rezar, { trackName, releaseDate, trackTimeMillis: 434000,
      description: 'Meditaciones y reflexiones para hacer la oración' }))
    return [m.titulo, tituloFuente(m), m.temas, m.fecha]
  }
  assert.deepEqual(caso('Rezar Hoy - El primer paso (Feliz Año Nuevo). By D. Albert Penella (PAZ-VALENTÍA)'),
    ['El primer paso (Feliz Año Nuevo)', 'Rezar Hoy · D. Albert Penella', ['Paz', 'Valentía'], '2027-01-01'])
  assert.deepEqual(caso('Rezar Hoy - KIDS: Cuesta llegar a Belén. By D. Jorge Llop (ESPECIAL KIDS, 8-12 años)').slice(0, 2),
    ['Cuesta llegar a Belén', 'Rezar Hoy para niños · D. Jorge Llop'])
  assert.deepEqual(caso('Jóvenes Católicos - Mirada a lo alto. By D. José Juan Hernández Déniz (DOMINGO)', '2026-12-26T20:59:58Z'),
    ['Mirada a lo alto', 'Rezar Hoy · D. José Juan Hernández Déniz', ['Domingo'], '2026-12-27'])
  assert.deepEqual(caso('Rezar Hoy - Especial de Nochebuena - Vamos a Belén. Equipo de sacerdotes (NAVIDAD)', '2026-12-24T14:00:00Z'),
    ['Especial de Nochebuena - Vamos a Belén', 'Rezar Hoy · Equipo de sacerdotes', ['Navidad'], '2026-12-24'])
  assert.deepEqual(caso('Rezar Hoy – Novena de Navidad (día 9): Es Cristo que pasa. By D. Mariano Almela (NAVIDAD)').slice(0, 2),
    ['Novena de Navidad (día 9): Es Cristo que pasa', 'Rezar Hoy · D. Mariano Almela'])
  assert.equal(caso('Rezar Hoy – Den gracias al Señor... By P. Miguel Ángel Vassallo (ACCIÓN DE GRACIAS)')[0], 'Den gracias al Señor...')
  assert.equal(caso('Rezar Hoy - Sin más datos')[1], 'Rezar Hoy')
})
test('La portada ordena por duración y separa las largas', () => {
  const d = [1810, 434, 612, 205].map((duracion, id) => ({ id, duracion }))
  assert.deepEqual(porTiempo(d).map((g) => g.lista.map((e) => e.duracion)), [[205, 434, 612], [1810]])
  assert.equal(porTiempo(d.slice(1)).length, 1)
})
test('A continuación sigue el orden de Hoy y no pasa a otro día', () => {
  const d = [['larga', 1810], ['media', 612], ['corta', 205]].map(([id, duracion]) => ({ id, duracion, fecha: '2027-01-01' }))
  const todo = [...d, { id: 'ayer', duracion: 700, fecha: '2026-12-31' }]
  const tras = (i, progreso) => siguienteDelDia(todo, d[i], progreso)?.id
  assert.equal(tras(2), 'media')
  assert.equal(tras(1), 'larga')
  assert.equal(tras(0), 'corta')
  assert.equal(tras(0, { corta: 0 }), 'media')
  assert.equal(tras(0, { corta: 0, media: 90 }), 'media')
  assert.equal(tras(0, { corta: 0, media: 0 }), undefined)
  assert.equal(siguienteDelDia(todo, todo[3]), undefined)
})
test('La instalación incluye los tres canales diarios sin audios ni datos personales', () => {
  for (const c of [diez, brage, palabra]) {
    const grupo = inicial.filter((e) => e.canal === c.id)
    assert.ok(grupo.length >= 7)
    for (const e of grupo) {
      assert.equal(new URL(e.audio).hostname, c.host)
      assert.ok(e.titulo && !/mecenas/i.test(e.titulo))
      assert.ok(!e.description && !e.nota)
      assert.equal(new URL(e.origen).hostname, 'podcasts.apple.com')
    }
  }
})
test('El tiempo de oración continúa sin el audio y se calcula también al apagar la pantalla', () => {
  const t = iniciar(30, 0)
  assert.equal(restante(t, 600000), 1200)
  assert.equal(restante(t, 1800000), 0)
  assert.equal(restante(t, 2100000), 0)
  assert.equal(reloj(restante(t, 600000)), '20:00')
})
test('Pausar el reloj y reanudarlo conserva el tiempo de silencio pendiente', () => {
  const p = pausa(iniciar(30, 0), 1200000)
  assert.equal(restante(p, 3000000), 600)
  const r = pausa(p, 3000000)
  assert.equal(restante(r, 3001000), 599)
  assert.equal(reloj(restante(r, 3001000)), '9:59')
})
