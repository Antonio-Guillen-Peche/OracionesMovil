// Por orden de escucha, sin duplicar la pista ya visible en la barra inferior.
export function pendientes(biblioteca, p) {
  const indice = new Map(biblioteca.map(e => [e.id, e]))
  return Object.keys(p.progreso).reverse().map(id => indice.get(id)).filter(e =>
    e && e.id !== p.episodio?.id && p.progreso[e.id] >= 3 &&
    (!e.duracion || p.progreso[e.id] < e.duracion - 2))
}

export function siguienteEn(lista, e) {
  const i = lista.findIndex(x => x.id === e.id)
  if (i < 0) return {}
  return { anterior: lista[i-1], siguiente: lista[i+1] }
}

// Primero lo más corto. Solo se separan en dos grupos si hay de los dos.
const LARGA = 20 * 60
export function porTiempo(diarias) {
  const orden = [...diarias].sort((a, b) => (a.duracion || Infinity) - (b.duracion || Infinity))
  const cortas = orden.filter((e) => e.duracion && e.duracion < LARGA)
  const largas = orden.filter((e) => !cortas.includes(e))
  return cortas.length && largas.length && orden.every((e) => e.duracion)
    ? [{ nombre: 'Menos de 20 minutos', lista: cortas }, { nombre: 'Más de 20 minutos', lista: largas }]
    : [{ nombre: '', lista: orden }]
}

// Lo que sigue es lo del mismo día, en el orden de Hoy. Después de la última,
// vuelve a las que queden. Una escuchada hasta el final guarda el tiempo a cero.
export function siguienteDelDia(lista, e, progreso = {}) {
  const delDia = porTiempo(lista.filter((x) => x.fecha === e.fecha)).flatMap((g) => g.lista)
  const i = delDia.findIndex((x) => x.id === e.id)
  return [...delDia.slice(i + 1), ...delDia.slice(0, Math.max(0, i))]
    .find((x) => progreso[x.id] === undefined || progreso[x.id] >= 3)
}

// El catálogo llega en orden cronológico inverso. La fecha decide la
// portada, incluso si hay un audio activo de otro día o una serie especial.
export function diaEnPortada(lista, fecha) {
  const diarias = []
  const dias = new Map()
  for (const e of lista) {
    if (!e.fecha || e.fecha > fecha) continue
    if (e.fecha === fecha) diarias.push(e)
    else if (dias.size < 5 || dias.has(e.fecha))
      dias.set(e.fecha, (dias.get(e.fecha) || 0) + 1)
  }
  return { diarias, anteriores: [...dias] }
}
