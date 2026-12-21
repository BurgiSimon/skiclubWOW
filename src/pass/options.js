// What can be chosen on the application form, and the texts built from it.
import { PISTES } from '@/data/events.js'
import { club } from '@/data/club.js'

/** The next free seat in the club – the whole section turns around this number. */
export const PLACE = club.members + 1
export const NAME_MAX = 26
export const NAME_FALLBACK = 'Du'

export const KINDS = [
  {
    id: 'mitglied',
    label: 'Mitglied',
    short: `${club.minAge}+ und gern dabei`,
    /** What slides down the slope on the pass */
    mark: String(PLACE),
    led: 'Freii Plätz:\u00a01',
    form: `Aufnahmegesuch für Platz Nr. ${PLACE}. Bitte in Handschuhen ausfüllen.`,
    text: `Du bist ${club.minAge}+, fährst gern Ski – oder zumindest gern mit – und hast Lust auf Feste, Jass und gute Gesellschaft? Dann komm an einen Anlass und lern uns kennen.`,
    perks: [
      'Eine Mütze. Eine NEUE. (GV-Beschluss 2026)',
      'Skitage, Feste und Vereinsreise',
      `${club.members} neue Kollegen auf einen Schlag`,
    ],
    cta: 'Mitglied-Pass ausstellen',
    subject: 'Mitglied werden beim Skiclub Kestenholz',
    wish: `I ha ghört, Platz Nr. ${PLACE} isch no frei. Dä nähm i gärn.`,
    question: 'Wenn isch dr nächscht Alass?',
    story: [`Platz Nr. ${PLACE}?`, 'Dä näh i.'],
  },
  {
    id: 'goenner',
    label: 'Gönner',
    short: 'Stärkt uns den Rücken',
    mark: '∞',
    led: 'Apéro-Gfohr: höch',
    form: 'Antrag auf ewige Dankbarkeit. Bitte in Handschuhen ausfüllen.',
    text: 'Der Skiclub soll auf eigenen Beinen stehen und finanziert sich über seine Anlässe – und über Gönnerinnen und Gönner, die uns den Rücken stärken.',
    perks: [
      'Ewige Dankbarkeit (mindestens bis zur nächsten GV)',
      'Ein Prost auf dich am nächsten Anlass',
      'Achtung: Bei zu vielen Gönnern droht ein Gönner-Apéro.*',
    ],
    cta: 'Gönner-Pass ausstellen',
    subject: 'Gönner werden beim Skiclub Kestenholz',
    wish: 'I wett Gönner wärde. Ewigi Dankbarkeit längt mir – mindeschtens bis zur nächschte GV.',
    question: 'Wie goht’s witer?',
    story: ['Dankbarkeit?', 'Ewig, bitte.'],
  },
  {
    id: 'sponsor',
    label: 'Sponsor',
    short: 'Dein Logo fährt mit',
    mark: 'Logo',
    led: 'Jacke: no Platz',
    form: 'Antrag auf einen Platz auf der Club-Skijacke. Bitte in Handschuhen ausfüllen.',
    text: 'Für unsere neuen Club-Skijacken suchen wir noch einen Sponsor. Dein Logo fährt mit – auf jeder Piste, an jedem Fest, in jedem Gruppenfoto.',
    perks: [
      'Sichtbarkeit auf Jacken und Pisten',
      'Erwähnung hier auf der Website',
      'Sympathiepunkte im ganzen Gäu',
    ],
    cta: 'Sponsor-Pass ausstellen',
    subject: 'Sponsoring Skiclub Kestenholz',
    // The one message somebody writes on behalf of a company
    wish: 'Ich interessiere mich für das Sponsoring eurer neuen Club-Skijacken.',
    question: 'Wie geht es weiter?',
    story: ['Mis Logo', 'fahrt mit.'],
  },
]

/** «Wie fahrsch?» – the piste colours, as self-assessment. */
export const LEVELS = [
  { id: 'blue', note: 'Gmüetlich. Pause zellt als Abfahrt.' },
  { id: 'red', note: 'Meischtens uf de Ski.' },
  { id: 'black', note: 'Chunnt immer aa. Frog nid, wie.' },
  { id: 'yellow', note: 'Näb dr Pischte. Nid immer mit Absicht.' },
].map((level) => ({ ...level, ...PISTES[level.id] }))

export const DISCIPLINES = [
  { id: 'ski', label: 'Skifahre' },
  { id: 'fest', label: 'Feschte' },
  { id: 'jass', label: 'Jasse' },
  { id: 'zaeme', label: 'Zäme sii' },
]

/** For everybody who can't think of a name for themselves. */
export const NICKNAMES = [
  'Stemmboge',
  'Sulzschnee',
  'Murmeli',
  'Bügellift',
  'Eichehrschwung',
  'Pischtebully',
  'Schneepfluug',
]

export const byId = (list, id) => list.find((item) => item.id === id) ?? list[0]

/**
 * Free text → something that can safely be drawn: one line, no control or bidi-override
 * characters, no halved emoji, no stacks of combining marks climbing out of the card.
 */
export function cleanName(raw) {
  return String(raw ?? '')
    .normalize('NFC')
    .replace(/[\p{Cc}\p{Zl}\p{Zp}]/gu, ' ')
    .replace(/[\u061C\u200B\u200E\u200F\u202A-\u202E\u2060-\u206F\uFEFF\uFFF9-\uFFFB]/gu, '')
    .replace(/\p{Cs}/gu, '')
    .replace(/(\p{M}{2})\p{M}+/gu, '$1')
    .replace(/\s+/g, ' ')
    .trim()
}

/** The direct message that ends up in the clipboard. */
export function buildMessage({ name, kind, level, discipline }) {
  const k = byId(KINDS, kind)
  const l = byId(LEVELS, level)
  const clean = cleanName(name)
  const [hello, introduction] =
    k.id === 'sponsor' ? ['Hallo Skiclub', ', hier ist'] : ['Hoi Skiclub', '! Do isch']
  const style = [
    `Fahrstil: ${l.label}. ${l.note}`,
    `Spezialdisziplin: ${byId(DISCIPLINES, discipline).label}.`,
    '',
  ]
  return [
    clean ? `${hello}${introduction} ${clean}.` : `${hello}!`,
    k.wish,
    '',
    ...(k.id === 'mitglied' ? style : []),
    k.question,
  ].join('\n')
}

/** What the picture of the pass says, for screen readers. */
export function describePass({ name, kind, level, discipline }) {
  const k = byId(KINDS, kind)
  const l = byId(LEVELS, level)
  const place = k.id === 'mitglied' ? `, Platz Nr. ${PLACE}` : ''
  return (
    `Vorschau: Skiclub-Pass Saison ${club.season} für ${cleanName(name) || NAME_FALLBACK}, ` +
    `${k.label}${place}, Piste ${l.label.toLowerCase()}, ` +
    `Spezialdisziplin ${byId(DISCIPLINES, discipline).label}, gültig ab nächstem Anlass.`
  )
}
