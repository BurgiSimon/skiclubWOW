// All photos live in src/assets/photos. At build time vite-imagetools turns every file into
// responsive AVIF + WebP variants (metadata stripped) plus a tiny blurred placeholder.
// To add a photo: drop the .jpg into the folder and add an entry to `gallery` below. The layout
// (utils/mosaic.js) arranges itself around it.

const pictures = import.meta.glob('../assets/photos/*.jpg', {
  eager: true,
  import: 'default',
  query: '?w=480;800;1200;1600;2000&format=avif;webp&as=picture',
})

const placeholders = import.meta.glob('../assets/photos/*.jpg', {
  eager: true,
  import: 'default',
  query: '?w=24&format=webp&quality=40&inline',
})

// Photos narrower than the largest sizes come out twice at their original width; list them once.
function dedupe(picture) {
  const sources = Object.fromEntries(
    Object.entries(picture.sources).map(([format, srcset]) => {
      const byWidth = new Map(srcset.split(', ').map((entry) => [entry.split(' ')[1], entry]))
      return [format, [...byWidth.values()].join(', ')]
    }),
  )
  return { ...picture, sources }
}

/** Returns `{ picture, placeholder }` for a file name in src/assets/photos. */
export function photo(name) {
  const key = `../assets/photos/${name}.jpg`
  if (!pictures[key]) throw new Error(`Foto nicht gefunden: ${name}.jpg`)
  return { picture: dedupe(pictures[key]), placeholder: placeholders[key] }
}

export const GALLERY_FILTERS = [
  { id: 'alle', label: 'Alle' },
  { id: 'pischte', label: 'Pischte' },
  { id: 'feschte', label: 'Feschte' },
  { id: 'chestehouz', label: 'Chestehouz' },
]

/**
 * The slides in showing order. It tells two days, each from the slope through the village to the
 * feast and the fire at night; photos of the same scene are half the show apart. The order also
 * decides how large a photo gets on the wall (utils/mosaic.js). Besides file, category, alt and
 * caption:
 *  - `focus` where to look ('x% y%'): Ken Burns target and crop centre
 *  - `wide`  aspect ratio this photo can be cropped to when it carries a whole row
 */
export const gallery = [
  {
    file: 'skitag-wolken',
    category: 'pischte',
    alt: 'Drei Skifahrer unter einer dichten Wolkendecke im Hochgebirge',
    caption: 'Wolkendecke? Pischte isch Pischte.',
    focus: '35% 58%',
  },
  {
    file: 'skitag-grat',
    category: 'pischte',
    alt: 'Skiclub-Mitglieder auf einem verschneiten Grat mit Bergpanorama',
    caption: 'Gratwanderung – aber mit Ski.',
    focus: '42% 55%',
  },
  {
    file: 'skibrille',
    category: 'pischte',
    alt: 'Blick durch eine Skibrille mit Skiclub-Sticker auf verschneite Berge',
    caption: 'Durchblick mit Club-Sticker.',
    focus: '78% 22%',
  },
  {
    file: 'skitag-zwerge',
    category: 'pischte',
    alt: 'Gruppenfoto auf der Piste zwischen bunten Zwergen-Figuren',
    caption: 'Sieben Aufnahmegesuche. Leider alle zu klein.',
    focus: '52% 58%',
    wide: 2.2,
  },
  {
    file: 'chestehouz-schanzenbau',
    category: 'chestehouz',
    alt: 'Zwei Mitglieder schaufeln im Neuschnee eine Schanze',
    caption: 'Schanzenbau, Chestehouzer Art.',
    focus: '55% 45%',
  },
  {
    file: 'paradisli-aussicht',
    category: 'feschte',
    alt: 'Festgäste vor der Paradisli-Hütte unter grossen Eichen, im Hintergrund der Jura',
    caption: 'Das Paradisli: Eiche, Hütte, Jura-Blick.',
    focus: '60% 68%',
  },
  {
    file: 'herbst-feuer',
    category: 'feschte',
    alt: 'Herbstabend mit Feuerstelle, Festbänken und Mitgliedern im Wald',
    caption: 'Herbst-Höck am Feuer.',
    focus: '38% 55%',
  },
  {
    file: 'skitag-doert',
    category: 'pischte',
    alt: 'Sechs Skifahrer am Pistenrand schauen in dieselbe Richtung, zwei davon zeigen dramatisch dorthin',
    caption: '«Dört!» – Was genau, weiss heute niemand mehr.',
    focus: '40% 55%',
  },
  {
    file: 'skitag-sessellift',
    category: 'pischte',
    alt: 'Skifahrer bei einer Pause neben dem Sessellift, Sonne und Bergpanorama',
    caption: 'Kurze Lagebesprechung vor der nächsten Abfahrt.',
    focus: '62% 60%',
  },
  {
    file: 'chestehouz-feuer',
    category: 'chestehouz',
    alt: 'Gruppe am Feuer im verschneiten Kestenholz',
    caption: 'Après-Ski in Chestehouz: Feuer statt Hütte.',
    focus: '52% 55%',
  },
  {
    file: 'flyer-season-end-2025',
    category: 'feschte',
    alt: 'Flyer der Season End Party 2025 mit Gondel und Skifahrer',
    caption: 'Flyer Season End Party 2025 – Karfreitag im Schlachthaus.',
    focus: '50% 30%',
  },
  {
    file: 'paradisli-brunnen',
    category: 'feschte',
    alt: 'Brunnentrog voller Eis und Getränkedosen',
    caption: 'Kühlsystem: Brunnentrog plus Eis. Swiss Engineering.',
    focus: '45% 72%',
  },
  {
    file: 'paradisli-fest',
    category: 'feschte',
    alt: 'Volle Festbänke am Paradislifest vor der Holzhütte mit alten Ski an der Wand',
    caption: 'Paradislifest: volle Bänke, volle Teller.',
    focus: '55% 70%',
  },
  {
    file: 'herbst-wald',
    category: 'feschte',
    alt: 'Mitglieder stehen in der Dämmerung zwischen Festbänken unter Herbstbäumen',
    caption: 'Feuer, Bänke, Kollegen. Mehr braucht’s nicht.',
    focus: '25% 55%',
  },
].map((item) => ({ ...item, ...photo(item.file) }))
