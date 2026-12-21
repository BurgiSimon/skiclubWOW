// What the run was worth: ranks, formatting, the text to share and the personal best.

export const RANKS = [
  { min: 0, title: 'Sesselilift-Passagier', note: 'Aber d’Ussicht het gstumme.' },
  { min: 1200, title: 'Stemmbogen, diplomiert', note: 'Sicher. Langsam. Sicher langsam.' },
  { min: 2800, title: 'Wadli im Aufbau', note: 'Das chunnt no. Meischtens.' },
  { min: 5000, title: 'Pischte-Kolleg', note: 'So cha me sich im Dorf zeige.' },
  { min: 7500, title: 'Schanzebauer', note: 'Weiss, wo’s ufe goht. Und wie abe.' },
  { min: 10500, title: 'Halbe Skilift', note: 'Ein halber. Das ist hier die Höchstnote.' },
  { min: 14000, title: 'Dr Bärg het Meldig gmacht', note: 'Bitte nächstes Mal etwas weniger.' },
]

export function rankFor(score) {
  let rank = RANKS[0]
  for (const candidate of RANKS) if (score >= candidate.min) rank = candidate
  return rank
}

export function formatTime(seconds) {
  const total = Math.max(0, Math.floor(seconds * 10))
  const minutes = Math.floor(total / 600)
  const rest = String(Math.floor((total % 600) / 10)).padStart(2, '0')
  return `${minutes}:${rest}.${total % 10}`
}

/** 4120 → 4’120, as on every Swiss price tag. */
export const formatPoints = (value) => String(Math.round(value)).replace(/\B(?=(\d{3})+$)/g, '’')

export const toKmh = (speed) => Math.round(speed * 0.155)

export function shareText(result) {
  const lines = [
    `Talabfahrt Chestehouz: ${formatPoints(result.score)} Punkte in ${formatTime(result.time)}.`,
    `Rang: ${result.rank.title}.`,
  ]
  if (result.stats.gnomes === 7) lines.push('Alle sieben Aufnahmegesuche bearbeitet.')
  if (result.stats.crashes === 0) lines.push('Ohne Sturz. Gibt keine Zeugen.')
  return lines.join(' ')
}

const KEY = 'skiclub-talabfahrt'

export function readBest() {
  try {
    const value = JSON.parse(localStorage.getItem(KEY))
    return Number.isFinite(value?.score) ? value : null
  } catch {
    return null
  }
}

/** Stores the result, unless another tab has stored a better one in the meantime. */
export function saveBest({ score, time }) {
  if (readBest()?.score >= score) return
  try {
    localStorage.setItem(KEY, JSON.stringify({ score, time }))
  } catch {
    // private mode: the record then lives as long as the page
  }
}

/* --- Sound: off until somebody asks for it ------------------------------------ */

const PREF = 'skiclub-talabfahrt-ton'

export function readSoundPreference() {
  try {
    return localStorage.getItem(PREF) === 'an'
  } catch {
    return false
  }
}

export function saveSoundPreference(on) {
  try {
    localStorage.setItem(PREF, on ? 'an' : 'aus')
  } catch {
    // then it is off again next time
  }
}
