// Extrae valores numéricos comparables de los campos de texto de
// data/planets.js (Fase 15). Esos campos están escritos para lectura humana
// (unidades mixtas, texto libre, signo), no para comparar barras -> cada
// métrica define su propio getValue() de conversión.
function parseFirstNumber(text) {
  const match = String(text).replace(/,/g, '').match(/-?\d+(\.\d+)?/)
  return match ? parseFloat(match[0]) : 0
}

// dayLength mezcla "días terrestres" (Mercurio, Venus) y "horas" (el resto):
// sin normalizar a una sola unidad, comparar los números crudos compararía
// escalas distintas (24 horas de la Tierra contra 58.6 "días" de Mercurio,
// que en realidad son 1406.4 horas).
function parseDayLengthHours(text) {
  const value = parseFirstNumber(text)
  return /d[ií]as/i.test(text) ? value * 24 : value
}

// Fase 33 (rediseño visual): frase comparativa dinámica por métrica -NO
// toca getValue/getDisplay de arriba (el cálculo normalizado de las barras
// sigue exactamente igual), es pura generación de texto agregada al lado.
// Cada métrica sabe fraseAR su propia comparación (ratio para las que
// siempre son positivas, diferencia con signo para temperatura, diferencia
// entera con plural correcto para lunas) en vez de un template genérico
// forzado a cubrir los 5 casos con una sola forma gramatical.
function pickExtremes(planets, getVal) {
  let low = planets[0]
  let high = planets[0]
  for (const p of planets) {
    if (getVal(p) < getVal(low)) low = p
    if (getVal(p) > getVal(high)) high = p
  }
  return { low, high }
}

function formatCompact(n) {
  const rounded = Math.round(n * 10) / 10
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1)
}

function ratioSentence(planets, getVal, build) {
  const { low, high } = pickExtremes(planets, getVal)
  if (low === high || getVal(low) <= 0) return null
  const ratio = getVal(high) / getVal(low)
  if (Math.abs(ratio - 1) < 0.02) return `${high.name} y ${low.name} están prácticamente parejos acá.`
  return build(high, low, formatCompact(ratio))
}

export const METRICS = [
  {
    key: 'distanceFromSun',
    label: 'Distancia al Sol',
    getDisplay: (planet) => planet.distanceFromSun,
    getValue: (planet) => parseFirstNumber(planet.distanceFromSun),
    getSentence(planets) {
      return ratioSentence(
        planets,
        this.getValue,
        (far, near, ratio) => `${far.name} está ${ratio}x más lejos del Sol que ${near.name}.`,
      )
    },
  },
  {
    key: 'gravity',
    label: 'Gravedad',
    getDisplay: (planet) => planet.gravity,
    getValue: (planet) => parseFirstNumber(planet.gravity),
    getSentence(planets) {
      return ratioSentence(
        planets,
        this.getValue,
        (strong, weak, ratio) => `${strong.name} tiene ${ratio}x más gravedad que ${weak.name}.`,
      )
    },
  },
  {
    key: 'temperature',
    label: 'Temperatura',
    getDisplay: (planet) => planet.temperature,
    // Magnitud (valor absoluto): con positivos y negativos mezclados (Venus
    // +464 °C, Neptuno -200 °C), "ancho proporcional al valor" solo tiene
    // sentido geométrico como intensidad térmica, no como signo.
    getValue: (planet) => Math.abs(parseFirstNumber(planet.temperature)),
    // La frase SÍ necesita el signo real (para decir "más frío"/"más
    // caliente" correctamente) -por eso usa su propio getter con el valor
    // crudo en vez de this.getValue (que es abs, solo para el ancho de la
    // barra).
    getSentence(planets) {
      const getSigned = (p) => parseFirstNumber(p.temperature)
      const { low: colder, high: hotter } = pickExtremes(planets, getSigned)
      if (colder === hotter) return null
      const diff = formatCompact(getSigned(hotter) - getSigned(colder))
      if (Number(diff) === 0) return `${hotter.name} y ${colder.name} tienen prácticamente la misma temperatura.`
      return `${colder.name} es ${diff}°C más frío que ${hotter.name}.`
    },
  },
  {
    key: 'moons',
    label: 'Lunas',
    getDisplay: (planet) => String(planet.moons),
    getValue: (planet) => planet.moons,
    getSentence(planets) {
      const { low, high } = pickExtremes(planets, this.getValue)
      if (low === high) return null
      const diff = this.getValue(high) - this.getValue(low)
      if (diff === 0) return `${high.name} y ${low.name} tienen la misma cantidad de lunas.`
      const noun = diff === 1 ? 'luna más' : 'lunas más'
      return `${high.name} tiene ${diff} ${noun} que ${low.name}.`
    },
  },
  {
    key: 'dayLength',
    label: 'Duración del día',
    getDisplay: (planet) => planet.dayLength,
    getValue: (planet) => parseDayLengthHours(planet.dayLength),
    getSentence(planets) {
      return ratioSentence(
        planets,
        this.getValue,
        (slow, fast, ratio) => `El día de ${slow.name} dura ${ratio}x más que el de ${fast.name}.`,
      )
    },
  },
]
