// State of the application form, shared by the form, the preview and the tariff list.
import { computed, markRaw, reactive, ref, watch } from 'vue'
import { useToast } from '@/composables/useUi.js'
import { wholeZoom } from './layout.js'
import { buildMessage } from './options.js'

const pass = reactive({
  name: '',
  kind: 'mitglied',
  level: 'blue',
  discipline: 'ski',
  /** { url, source, width, height, zoom, cx, cy } */
  photo: null,
  /** «Pendent»: set by saving, sharing or sending, gone again with the next change */
  stamped: false,
  /** The message is copied or open in the mail program – the club has not received it yet */
  sent: false,
})

const busy = ref(false)
const message = computed(() => buildMessage(pass))

/** Everything that changes the picture, as a string */
const fingerprint = () => {
  const { name, kind, level, discipline, photo } = pass
  return JSON.stringify([
    name,
    kind,
    level,
    discipline,
    photo && [photo.url, photo.zoom, photo.cx, photo.cy],
  ])
}

watch(fingerprint, () => {
  pass.stamped = false
  pass.sent = false
})

// The last picture of each format: a second tap on «Teilen» then works without waiting, which
// some browsers insist on (sharing is only allowed right after a tap).
const rendered = new Map()

async function render(format) {
  const print = fingerprint()
  const cached = rendered.get(format)
  if (cached?.print === print) return cached.file
  const { renderPass } = await import('./render.js')
  const file = await renderPass({ ...pass, stamped: true }, format)
  rendered.set(format, { print, file })
  return file
}

/** Copies synchronously, i.e. before a click on a link opens the next tab. */
function copyNow(text) {
  const active = document.activeElement
  const field = document.createElement('textarea')
  field.value = text
  field.readOnly = true
  field.style.cssText = 'position:fixed;top:0;left:0;opacity:0;font-size:16px'
  document.body.append(field)
  field.select()
  field.setSelectionRange(0, text.length)
  try {
    return document.execCommand('copy')
  } catch {
    return false
  } finally {
    field.remove()
    active?.focus?.({ preventScroll: true })
  }
}

/** Counts the choices: a big photo can take longer than the smaller one chosen after it. */
let choice = 0

function dropPhoto() {
  if (pass.photo) URL.revokeObjectURL(pass.photo.url)
  pass.photo = null
}

export function usePass() {
  const { show } = useToast()

  async function setPhoto(file) {
    const mine = ++choice
    busy.value = true
    try {
      const { loadPhoto } = await import('./photo.js')
      const photo = await loadPhoto(file)
      if (mine !== choice) return URL.revokeObjectURL(photo.url)
      dropPhoto()
      pass.photo = {
        ...photo,
        source: markRaw(photo.source),
        // Faces fill the field, logos want to be seen whole
        zoom: pass.kind === 'sponsor' ? wholeZoom(photo) : 1,
        cx: 0.5,
        cy: 0.42,
      }
    } catch {
      if (mine !== choice) return
      show('Dieses Bild kann der Browser nicht lesen. Versuch es mit einem JPG oder PNG.', {
        icon: '✕',
        timeout: 6000,
      })
    } finally {
      if (mine === choice) busy.value = false
    }
  }

  function clearPhoto() {
    choice++
    busy.value = false
    dropPhoto()
  }

  async function save(format) {
    if (busy.value) return
    busy.value = true
    pass.stamped = true
    try {
      const file = await render(format)
      const url = URL.createObjectURL(file)
      const link = document.createElement('a')
      link.href = url
      link.download = file.name
      document.body.append(link)
      link.click()
      link.remove()
      setTimeout(() => URL.revokeObjectURL(url), 30_000)
      if (format === 'story') {
        show('Story-Bild gespeichert. Vergiss nicht, uns zu markieren.', { icon: '✓' })
      } else {
        show('Pass gspeicheret. Gültig isch er no nid – aber schön.', { icon: '✓', lang: 'gsw' })
      }
    } catch {
      show('Der Drucker streikt: Das Bild lässt sich nicht erstellen. Mach einen Screenshot.', {
        icon: '✕',
        timeout: 6000,
      })
    } finally {
      busy.value = false
    }
  }

  async function share() {
    if (busy.value) return
    busy.value = true
    pass.stamped = true
    try {
      const file = await render('story')
      await navigator.share({ files: [file] })
    } catch (error) {
      if (error?.name === 'NotAllowedError') {
        show('Das Bild ist bereit. Tipp nochmals auf «Teilen».', { icon: '✓' })
      } else if (error?.name !== 'AbortError') {
        show('Teilen hat nicht geklappt. Speichere das Bild und schick es von Hand.', { icon: '✕' })
      }
    } finally {
      busy.value = false
    }
  }

  return { pass, busy, message, setPhoto, clearPhoto, save, share, copyNow }
}

/** Fetches the renderer ahead of time, so that saving and sharing react at once. */
export const warmUp = () => import('./render.js').catch(() => {})
