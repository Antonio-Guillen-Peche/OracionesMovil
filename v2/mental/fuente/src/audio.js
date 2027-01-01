import { useRef, useCallback, useState, useEffect } from 'react'
import { recuperarAudio, memoriaAudio } from './memoriaAudio'
import { crearSesion } from './sesionAudio'
import { tituloFuente } from './canales'
import { guardar, leer } from './almacen'

export function useAudio() {
  const audio = useRef(null)
  const [sesion] = useState(() => crearSesion(navigator))
  // En un arranque nuevo solo mostramos el reproductor. El archivo, los
  // controles del sistema y la sesión de audio esperan al toque en Reproducir.
  const [inicio] = useState(() => recuperarAudio(leer('reproductor', null)))
  const [memoria] = useState(() => memoriaAudio(inicio, guardar))
  const actual = useRef(inicio?.e ?? null)
  const irA = useRef(inicio?.segundo ?? null)
  const intento = useRef(0)
  const [episodio, elegir] = useState(inicio?.e ?? null)
  const [estado, estadoA] = useState('pausa')
  const [posicion, mover] = useState(inicio?.segundo ?? 0)
  const [duracion, dura] = useState(inicio?.duracion ?? 0)
  const [velocidad, ritmo] = useState(() => leer('velocidad', 1))
  const ultimoSegundo = useRef(inicio?.segundo ?? 0)
  const duracionDisponible = useRef(duracion)
  const velocidadPreferida = useRef(velocidad)
  const [progreso, progresar] = useState(() => leer('progreso', {}))
  const tiempos = useRef(progreso)
  const ultimo = useRef(0)
  const cambioDispositivo = useRef(-Infinity)
  const punto = useCallback(a => irA.current ??
    (a.readyState > 0 && !a.error && Number.isFinite(a.currentTime) ? a.currentTime : ultimoSegundo.current), [])
  const informarPosicion = useCallback(() => {
    const a = audio.current
    if (actual.current && a?.getAttribute('src') && a.readyState > 0 && !a.error)
      sesion.posicion(a.duration, punto(a), a.playbackRate)
  }, [punto, sesion])
  const guardarTiempo = useCallback((fin = false) => {
    const a = audio.current,
      e = actual.current
    if (!a || !e) return
    ultimoSegundo.current = fin || a.ended ? 0 : punto(a)
    const segundo = Math.floor(ultimoSegundo.current)
    if (fin || a.ended) memoria.quitar()
    else memoria.registrar(e, segundo, duracionDisponible.current)
    ultimo.current = Date.now()
    if (tiempos.current[e.id] === segundo) return
    const anterior = { ...tiempos.current }
    delete anterior[e.id]
    const siguientes = Object.entries(anterior).slice(-199)
    siguientes.push([e.id, segundo])
    tiempos.current = Object.fromEntries(siguientes)
    progresar(tiempos.current)
    guardar('progreso', tiempos.current)
  }, [memoria, punto])
  const reproducir = useCallback(() => {
    const a = audio.current
    const e = actual.current
    if (!a || !e) return
    const n = ++intento.current
    sesion.preparar()
    // Volver a anunciar la carátula cuando el sistema recupera la sesión de audio.
    if (navigator.mediaSession && window.MediaMetadata) {
      try {
        navigator.mediaSession.metadata = new MediaMetadata({
          title: e.titulo,
          artist: tituloFuente(e),
          album: 'Oración mental',
          artwork: [180, 192, 512].map(tamano => ({
            src: new URL('./bosque-' + tamano + '.png', document.baseURI).href,
            type: 'image/png',
            sizes: tamano + 'x' + tamano,
          })),
        })
      } catch {}
    }
    estadoA('cargando')
    a.play().catch((error) => {
      if (n !== intento.current || !actual.current) return
      guardarTiempo()
      sesion.liberar()
      estadoA(error.name === 'NotAllowedError' || error.name === 'AbortError' ? 'pausa' : 'error')
    })
  }, [guardarTiempo, sesion])
  const empezar = useCallback(
    (e, reintentar = false) => {
      const a = audio.current
      if (!e || !a) return
      const misma = actual.current?.id === e.id
      if (!misma || reintentar || a.error || !a.getAttribute('src')) {
        guardarTiempo()
        ++intento.current
        a.pause()
        const t = misma ? ultimoSegundo.current : tiempos.current[e.id] ?? 0
        if (!misma) duracionDisponible.current = e.duracion || 0
        actual.current = e
        elegir(e)
        irA.current = t
        ultimoSegundo.current = t
        mover(t)
        dura(duracionDisponible.current)
        if (!misma) memoria.registrar(e, t, duracionDisponible.current)
        a.src = e.audio
        a.playbackRate = velocidadPreferida.current
      }
      reproducir()
    },
    [guardarTiempo, reproducir, memoria],
  )
  const pausar = useCallback(() => {
    if (!actual.current || audio.current.ended) return
    ++intento.current
    audio.current.pause()
    sesion.liberar()
    estadoA('pausa')
    guardarTiempo()
  }, [guardarTiempo, sesion])
  const cerrar = useCallback(() => {
    const a = audio.current
    if (!a || !actual.current) return
    // Invalidar primero las promesas de play que puedan terminar más tarde.
    ++intento.current
    guardarTiempo()
    memoria.quitar()
    actual.current = null
    irA.current = null
    ultimoSegundo.current = 0
    duracionDisponible.current = 0
    elegir(null)
    estadoA('pausa')
    mover(0)
    dura(0)
    a.pause()
    a.removeAttribute('src')
    a.load()
    sesion.liberar('none')
    try {
      if (navigator.mediaSession) {
        navigator.mediaSession.metadata = null
      }
    } catch {}
  }, [guardarTiempo, sesion, memoria])
  const alternar = useCallback(
    (e) => {
      const a = audio.current
      const pista = e || actual.current
      if (!a || !pista) return
      // WebKit puede conservar paused=false después de que falle la carga.
      const fallo = !!a.error || estado === 'error'
      if (actual.current?.id === pista.id && !fallo && !a.ended && (!a.paused || estado === 'cargando')) pausar()
      else empezar(pista, fallo)
    },
    [empezar, pausar, estado],
  )
  const saltar = useCallback((t) => {
    const a = audio.current
    if (!a || !actual.current || !Number.isFinite(t)) return
    const destino = Math.min(
      Math.max(0, t),
      duracionDisponible.current || t,
    )
    if (a.readyState < 1) irA.current = destino
    else a.currentTime = destino
    ultimoSegundo.current = destino
    mover(destino)
    guardarTiempo()
    informarPosicion()
  }, [guardarTiempo, informarPosicion])
  // Elegir una pista o mover la onda antes del primer toque en Reproducir
  // no solicita un MP3, ni inicia una sesión de audio en segundo plano.
  function preparar(e, segundo = tiempos.current[e.id] || 0) {
    if (e.id === actual.current?.id) return saltar(segundo)
    cerrar()
    const t = Math.max(0, Math.min(segundo, e.duracion || segundo))
    actual.current = e
    irA.current = t
    ultimoSegundo.current = t
    duracionDisponible.current = e.duracion || 0
    elegir(e)
    mover(t)
    dura(e.duracion)
    memoria.registrar(e, t, e.duracion)
  }
  function cambiarRitmo(n) {
    velocidadPreferida.current = n
    audio.current.playbackRate = n
    ritmo(n)
    guardar('velocidad', n)
    informarPosicion()
  }
  useEffect(() => {
    const a = audio.current
    const recordar = () => guardarTiempo()
    const desconectar = sesion.escuchar(a, reproducir, () => {
      ++intento.current
      recordar()
      if (!a.paused) a.pause()
      estadoA('pausa')
    })
    const duracionReal = () => {
      if (actual.current && Number.isFinite(a.duration) && a.duration > 0) {
        duracionDisponible.current = a.duration
        dura(a.duration)
      }
    }
    const eventos = {
      loadedmetadata: () => {
        if (!actual.current || a.readyState < 1) return
        duracionReal()
        const t = irA.current
        irA.current = null
        if (t && (!Number.isFinite(a.duration) || t < a.duration)) saltar(t)
        else {
          ultimoSegundo.current = 0
          mover(0)
        }
        a.playbackRate = velocidadPreferida.current
        informarPosicion()
      },
      durationchange: duracionReal,
      timeupdate: () => {
        if (!actual.current || irA.current !== null || !Number.isFinite(a.currentTime)) return
        // Los indicadores muestran segundos enteros. Evitar repintar la lista con cada fracción.
        ultimoSegundo.current = a.currentTime
        mover(Math.floor(a.currentTime))
        if (!a.error && !a.ended && a.readyState > 0)
          memoria.registrar(actual.current, a.currentTime, a.duration)
        if (Date.now() - ultimo.current > 5000) {
          recordar()
          informarPosicion()
        }
      },
      seeked: () => { recordar(); informarPosicion() },
      playing: () => {
        if (actual.current && !a.paused) {
          recordar()
          sesion.sonando()
          informarPosicion()
          estadoA('sonando')
        }
      },
      waiting: () => {
        if (actual.current && !a.paused) estadoA('cargando')
      },
      pause: () => {
        if (actual.current && a.paused && !a.ended && !a.error) {
          ++intento.current
          estadoA('pausa')
          recordar()
          informarPosicion()
          if (Date.now() - cambioDispositivo.current < 2000) sesion.liberar()
          else sesion.pausaExterna()
        }
      },
      ended: () => {
        if (!actual.current || !a.ended) return
        sesion.liberar('none')
        estadoA('fin')
        guardarTiempo(true)
      },
      error: () => {
        if (a.error && actual.current) {
          ++intento.current
          recordar()
          sesion.liberar('none')
          estadoA('error')
        }
      },
    }
    for (const [k, v] of Object.entries(eventos)) a.addEventListener(k, v)
    function sincronizar() {
      recordar()
      if (!actual.current || !a.getAttribute('src')) return
      if (a.error) estadoA('error')
      else if (a.ended) estadoA('fin')
      else if (a.paused) estadoA('pausa')
      else if (a.readyState >= 3) estadoA('sonando')
      informarPosicion()
    }
    window.addEventListener('pagehide', recordar)
    window.addEventListener('pageshow', sincronizar)
    document.addEventListener('visibilitychange', sincronizar)
    const cambioSalida = () => {
      cambioDispositivo.current = Date.now()
      if (a.paused) sesion.liberar()
    }
    navigator.mediaDevices?.addEventListener?.('devicechange', cambioSalida)
    const acciones = {
      play: () => empezar(actual.current),
      pause: pausar,
      // Una orden de detener del sistema debe parar el sonido sin borrar la
      // pista que el usuario dejó abierta. Solo la X descarta el reproductor.
      stop: pausar,
      seekbackward: (detail) => saltar(punto(a) - (detail?.seekOffset || 15)),
      seekforward: (detail) => saltar(punto(a) + (detail?.seekOffset || 15)),
      seekto: (detail) => saltar(detail.seekTime),
    }
    for (const [k, v] of Object.entries(acciones))
      try {
        navigator.mediaSession?.setActionHandler(k, v)
      } catch {}
    return () => {
      desconectar()
      for (const [k, v] of Object.entries(eventos)) a.removeEventListener(k, v)
      window.removeEventListener('pagehide', recordar)
      window.removeEventListener('pageshow', sincronizar)
      document.removeEventListener('visibilitychange', sincronizar)
      navigator.mediaDevices?.removeEventListener?.('devicechange', cambioSalida)
      for (const k of Object.keys(acciones))
        try {
          navigator.mediaSession?.setActionHandler(k, null)
        } catch {}
    }
  }, [empezar, guardarTiempo, pausar, saltar, memoria, reproducir, sesion, punto, informarPosicion])
  useEffect(() => () => sesion.liberar('none'), [sesion])
  return {
    audio,
    episodio,
    estado,
    activo: estado === 'sonando' || estado === 'cargando',
    posicion,
    duracion,
    velocidad,
    progreso,
    alternar,
    preparar,
    cerrar,
    empezar,
    saltar,
    cambiarRitmo,
  }
}
