// What the felt pen writes on the slope. Picked in turn, not at random, so nothing repeats at once.

const NEAR = ['Knapp!', 'Isch gange.', 'Haarscharf.', 'Chli nöcher?', 'Fasch.', 'Gspürt.']

const CRASH = {
  fir: ['Tanne 1, du 0.', 'D’Tanne isch eleiger gsi.', 'Grüessech, Tanne.'],
  bare: ['Dä Baum stoht scho lang do.', 'Grüessech, Baum.'],
  oak: ['Dä Baum stoht scho lang do.'],
  rock: ['Dä Stei isch nöi.', 'Kanteservice fällig.', 'Stei blibt Stei.'],
  cannon: ['Direkt i d’Schneekanone.'],
  groomer: ['Dr Bully het Vortritt.'],
  car: ['Halbe Lift, ganze Rumms.'],
  gate: ['Päng.'],
  house: ['Falsche Iigang.'],
  barn: ['Falsche Iigang.'],
  shoveller: ['Excusez! Mir boue no.'],
  helper: ['Excusez! Mir boue no.'],
  camp: ['Z früeh am Füür.'],
}

const turns = new Map()
function inTurn(list) {
  const i = turns.get(list) ?? 0
  turns.set(list, i + 1)
  return list[i % list.length]
}

const plus = (points) => `+${points}`

/** [text, size, seconds] for an event of the simulation, or null if it stays silent. */
export function noteFor(event) {
  const { type, value, data } = event
  switch (type) {
    case 'start':
      return ['Hü!', 34, 1]
    case 'can':
    case 'gate':
      return [plus(value), 23, 0.75]
    case 'beer':
      return [`Fürobebier! ${plus(value)}`, 27, 1.3]
    case 'beanie':
      return ['E Mütze. E NEUI.', 30, 1.7]
    case 'saved':
      return ['D’Mütze het’s verhebt.', 29, 1.7]
    case 'near':
      return [`${inTurn(NEAR)} ${plus(value)}`, 25, 1.05]
    case 'slalom':
      return [`Suberi Sach! ${plus(value)}`, 31, 1.6]
    case 'gatemiss':
      return ['Dernäbe.', 23, 0.9]
    case 'gnome':
      return [`Gsuech ${data}: z chlii.`, 25, 1.25]
    case 'gnomes':
      return [`Alli sibe abglehnt! ${plus(value)}`, 31, 2]
    case 'gnomehit':
      return ['Excusez!', 26, 1.1]
    case 'land':
      if (data < 0.6) return [plus(value), 23, 0.8]
      return [`${data.toFixed(1)} s Luft ${plus(value)}`, 29, 1.5]
    case 'spin':
      return [`${data > 1 ? 'Zwöimol' : 'Einisch'} ume! ${plus(value)}`, 30, 1.5]
    case 'crash':
      return [inTurn(CRASH[data?.kind] ?? CRASH.gate), 29, 1.7]
    case 'lift':
      return [`Iistiige! ${plus(value)}`, 32, 1.5]
    case 'liftoff':
      return ['Halbe Lift. Rest sälber.', 28, 1.7]
    default:
      return null
  }
}
