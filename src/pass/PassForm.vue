<script setup>
// The «Aufnahmegesuch»: a paper form that comes out of the ticket counter. Filling it in draws
// the pass (SkiPass.vue); at the end it becomes a direct message.
import { computed, nextTick, onMounted, ref, useId } from 'vue'
import AppIcon from '@/components/AppIcon.vue'
import { useReducedMotion } from '@/composables/useReducedMotion.js'
import { useToast } from '@/composables/useUi.js'
import { club, contactLink } from '@/data/club.js'
import { wholeZoom } from './layout.js'
import {
  byId,
  DISCIPLINES,
  KINDS,
  LEVELS,
  NAME_FALLBACK,
  NAME_MAX,
  NICKNAMES,
  PLACE,
} from './options.js'
import { usePass, warmUp } from './usePass.js'

const { pass, busy, message, setPhoto, clearPhoto, save, share, copyNow } = usePass()
const { show } = useToast()
const reducedMotion = useReducedMotion()
const id = useId()

const kind = computed(() => byId(KINDS, pass.kind))

/* --- Name ------------------------------------------------------------------- */

const nameInput = ref(null)
let nickname = -1

function borrowNickname() {
  nickname = (nickname + 1) % NICKNAMES.length
  pass.name = NICKNAMES[nickname]
}

// On phones the pass is stuck above the form. Once the keyboard is up, make sure the field is not
// hidden behind it.
function onNameFocus() {
  warmUp()
  setTimeout(() => {
    const stage = document.getElementById('pass-vorschau')?.getBoundingClientRect()
    const field = nameInput.value?.getBoundingClientRect()
    if (!stage || !field || field.right < stage.left + 40) return // side by side
    const hidden = stage.bottom + 48 - field.top
    if (hidden <= 0) return
    window.scrollBy({ top: -hidden, behavior: reducedMotion.value ? 'auto' : 'smooth' })
  }, 380)
}

/* --- Photo ------------------------------------------------------------------ */

const fileInput = ref(null)

async function onFile(event) {
  const [file] = event.target.files
  // Allows choosing the same file again after removing it
  event.target.value = ''
  if (file) await setPhoto(file)
}

const minZoom = computed(() => (pass.photo ? wholeZoom(pass.photo) : 1))

async function removePhoto() {
  clearPhoto()
  await nextTick()
  fileInput.value?.focus()
}

/* --- Sending ------------------------------------------------------------------ */

const link = computed(() => {
  const target = contactLink(kind.value.subject)
  if (target.kind !== 'mail') return target
  return { ...target, href: `${target.href}&body=${encodeURIComponent(message.value)}` }
})

const CTA = {
  mail: ['Per E-Mail schicken', 'Dein Mailprogramm geht auf, der Text steht schon drin.'],
  instagram: [
    'Per Instagram schicken',
    'Wir kopieren dir den Text. Auf Instagram auf «Nachricht» tippen, einfügen, abschicken.',
  ],
  agenda: ['Text kopieren', 'Wir kopieren dir den Text, du sagst ihn am nächsten Anlass auf.'],
}
const cta = computed(() => CTA[link.value.kind])

const manual = ref(false)
const messageBox = ref(null)

function selectMessage() {
  const range = document.createRange()
  range.selectNodeContents(messageBox.value)
  const selection = window.getSelection()
  selection.removeAllRanges()
  selection.addRange(range)
  messageBox.value.focus({ preventScroll: true })
  messageBox.value.scrollIntoView({ block: 'center' })
}

function copied() {
  pass.sent = true
  show('Text kopiert. Jetzt auf «Nachricht» tippen, einfügen, abschicken.', {
    icon: '✓',
    timeout: 6500,
  })
}

// The button is a real link. Copying happens synchronously before the browser follows it; only if
// that fails the navigation is held back to try the other way.
async function send(event) {
  pass.stamped = true
  manual.value = false
  if (link.value.kind === 'mail') {
    pass.sent = true
    return
  }
  if (copyNow(message.value)) return copied()

  event.preventDefault()
  try {
    await navigator.clipboard.writeText(message.value)
    copied()
    window.open(link.value.href, link.value.kind === 'agenda' ? '_self' : '_blank', 'noopener')
  } catch {
    manual.value = true
    await nextTick()
    selectMessage()
  }
}

/* --- Sharing (only where the device can share pictures) ------------------------ */

const canShare = ref(false)
onMounted(() => {
  try {
    const probe = new File([''], 'pass.png', { type: 'image/png' })
    canShare.value = Boolean(navigator.canShare?.({ files: [probe] }))
  } catch {
    canShare.value = false
  }
})
</script>

<template>
  <form
    id="pass-formular"
    class="form"
    :aria-labelledby="`${id}-title`"
    @submit.prevent="nameInput.blur()"
    @pointerenter.once="warmUp"
  >
    <header class="form__head">
      <h3 :id="`${id}-title`" class="form__title display" lang="gsw">Stell dir di Pass us.</h3>
      <p class="form__sub">{{ kind.form }}</p>
    </header>

    <div class="field">
      <label class="field__label" :for="`${id}-name`">Name oder Übername</label>
      <div class="name">
        <input
          :id="`${id}-name`"
          ref="nameInput"
          v-model="pass.name"
          class="name__input hand"
          type="text"
          :maxlength="NAME_MAX"
          :placeholder="NAME_FALLBACK"
          autocomplete="nickname"
          autocapitalize="words"
          enterkeyhint="done"
          spellcheck="false"
          @focus="onNameFocus"
        />
        <button type="button" class="link name__dice" @click="borrowNickname">
          Übernamen ausleihen
        </button>
      </div>
    </div>

    <fieldset class="field">
      <legend class="field__label" lang="gsw">I chume als</legend>
      <div class="options options--kinds">
        <label v-for="option in KINDS" :key="option.id" class="option">
          <input v-model="pass.kind" type="radio" :name="`${id}-kind`" :value="option.id" />
          <span class="option__box" aria-hidden="true">
            <svg viewBox="0 0 24 24">
              <path pathLength="1" d="M4 5c5 4 10 9 16 15" />
              <path pathLength="1" d="M20 3C15 8 9 14 3 21" />
            </svg>
          </span>
          <span class="option__name">{{ option.label }}</span>
        </label>
      </div>
      <p class="field__note">{{ kind.short }}.</p>
    </fieldset>

    <fieldset class="field">
      <legend class="field__label" lang="gsw">Wie fahrsch?</legend>
      <div class="options options--levels">
        <label v-for="option in LEVELS" :key="option.id" class="option option--level">
          <input v-model="pass.level" type="radio" :name="`${id}-level`" :value="option.id" />
          <span class="option__box" aria-hidden="true">
            <svg viewBox="0 0 24 24">
              <path pathLength="1" d="M4 5c5 4 10 9 16 15" />
              <path pathLength="1" d="M20 3C15 8 9 14 3 21" />
            </svg>
          </span>
          <span>
            <span class="option__name">
              <span class="marker" :class="`marker--${option.id}`" aria-hidden="true" />
              {{ option.label }}
            </span>
            <span class="option__note" lang="gsw">{{ option.note }}</span>
          </span>
        </label>
      </div>
    </fieldset>

    <fieldset class="field">
      <legend class="field__label">Spezialdisziplin</legend>
      <div class="options options--row">
        <label v-for="option in DISCIPLINES" :key="option.id" class="option">
          <input v-model="pass.discipline" type="radio" :name="`${id}-disc`" :value="option.id" />
          <span class="option__box" aria-hidden="true">
            <svg viewBox="0 0 24 24">
              <path pathLength="1" d="M4 5c5 4 10 9 16 15" />
              <path pathLength="1" d="M20 3C15 8 9 14 3 21" />
            </svg>
          </span>
          <span class="option__name" lang="gsw">{{ option.label }}</span>
        </label>
      </div>
    </fieldset>

    <div class="field">
      <p :id="`${id}-photo`" class="field__label">
        {{ kind.id === 'sponsor' ? 'Logo oder Foti' : 'Foti' }}
        <span class="field__optional">freiwillig</span>
      </p>
      <div class="photo">
        <label class="photo__pick btn btn--sm btn--ghost-dark" :class="{ 'is-busy': busy }">
          <input
            ref="fileInput"
            class="visually-hidden"
            type="file"
            accept="image/*"
            :aria-describedby="`${id}-privacy`"
            @change="onFile"
          />
          {{ pass.photo ? 'Anderes Bild nehmen' : 'Bild auswählen' }}
        </label>
        <button v-if="pass.photo" type="button" class="link" @click="removePhoto">
          Bild entfernen
        </button>
      </div>
      <div v-if="pass.photo" class="photo__zoom">
        <label :for="`${id}-zoom`">Grösse</label>
        <input
          :id="`${id}-zoom`"
          v-model.number="pass.photo.zoom"
          type="range"
          :min="minZoom"
          max="3"
          step="0.01"
        />
        <p class="field__note">
          Zieh das Bild auf dem Pass zurecht – oder tippe auf die Stelle, die in die Mitte soll.
        </p>
      </div>
      <p :id="`${id}-privacy`" class="field__note">
        Das Bild bleibt auf deinem Gerät. Es wird nirgends hochgeladen.
      </p>
    </div>

    <div class="send">
      <p :id="`${id}-message`" class="field__label" lang="gsw">Das schicksch üs</p>
      <p
        ref="messageBox"
        class="send__message"
        role="group"
        :lang="kind.id === 'sponsor' ? undefined : 'gsw'"
        :aria-labelledby="`${id}-message`"
        tabindex="-1"
      >
        {{ message }}
      </p>
      <p v-if="manual" class="send__manual" role="alert">
        Kopieren hat nicht geklappt. Der Text ist markiert: von Hand kopieren, dann
        <a :href="link.href" v-bind="link.attrs"
          >weiter zu Instagram<span class="visually-hidden"> (öffnet in neuem Tab)</span></a
        >.
      </p>
      <a
        class="btn btn--red btn--arrow send__cta"
        :href="link.href"
        v-bind="link.attrs"
        :aria-describedby="`${id}-how`"
        @click="send"
      >
        <AppIcon v-if="link.kind !== 'agenda'" :name="link.kind" />
        {{ cta[0] }}
        <span v-if="link.kind === 'instagram'" class="visually-hidden">(öffnet in neuem Tab)</span>
      </a>
      <p :id="`${id}-how`" class="field__note">{{ cta[1] }}</p>
    </div>

    <div class="keep">
      <p class="field__label" lang="gsw">Oder zersch no aagäh dermit</p>
      <div class="keep__actions">
        <button
          type="button"
          class="btn btn--sm btn--ghost-dark"
          :disabled="busy"
          @click="save('pass')"
        >
          Pass speichern
        </button>
        <button
          type="button"
          class="btn btn--sm btn--ghost-dark"
          :disabled="busy"
          @click="save('story')"
        >
          Story-Bild speichern
        </button>
        <button
          v-if="canShare"
          type="button"
          class="btn btn--sm btn--ghost-dark"
          :disabled="busy"
          @click="share"
        >
          <AppIcon name="share" />
          Teilen
        </button>
      </div>
    </div>

    <p class="form__small">
      Formular SCK-{{ PLACE }}, Saison {{ club.season }}. Läuft nur in deinem Browser: Gespeichert
      oder verschickt wird erst etwas, wenn du es selber tust.
    </p>
  </form>
</template>

<style scoped>
.form {
  --edge: 20px;
  position: relative;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 1.65rem;
  padding: 1.9rem calc(var(--edge) + 0.7rem) 1.8rem;
  background: var(--c-paper);
  color: var(--c-ink);
  scroll-margin-top: 7rem;
}

.form :focus-visible {
  outline-color: var(--c-red);
}

/* Continuous paper: tractor holes and perforation on both sides */
.form::before,
.form::after {
  content: '';
  position: absolute;
  inset-block: 0;
  width: var(--edge);
  background: radial-gradient(circle at 50% 50%, var(--c-red) 0 4.5px, transparent 5px) 50% 0 / 100%
    26px repeat-y;
}

.form::before {
  left: 0;
  border-right: 1px dashed var(--c-line);
}

.form::after {
  right: 0;
  border-left: 1px dashed var(--c-line);
}

.form__title {
  font-size: clamp(1.5rem, 8.2cqi, 2.3rem);
  line-height: 1;
}

.form__sub {
  margin-top: 0.55rem;
  color: var(--c-muted);
  line-height: 1.4;
}

/* --- Fields --- */

.field {
  min-width: 0;
  margin: 0;
  padding: 0;
  border: 0;
}

.field__label {
  display: block;
  padding: 0;
  margin-bottom: 0.45rem;
  font-size: 1.0625rem;
  font-weight: 800;
  font-stretch: 112%;
  line-height: 1.2;
}

.field__optional {
  font-weight: 450;
  font-stretch: 100%;
  color: var(--c-muted);
}

.field__note {
  margin-top: 0.45rem;
  font-size: 0.95rem;
  line-height: 1.4;
  color: var(--c-muted);
}

.link {
  min-height: 44px;
  padding: 0 0.1rem;
  border: 0;
  background: none;
  font-weight: 650;
  text-decoration: underline;
  text-decoration-thickness: 2px;
  text-underline-offset: 4px;
  white-space: nowrap;
}

.link:hover {
  color: var(--c-red-dark);
}

.name {
  display: flex;
  flex-wrap: wrap;
  align-items: end;
  gap: 0 1rem;
}

.name__input {
  flex: 1 1 12rem;
  min-width: 0;
  min-height: 52px;
  padding: 0.1em 0.1em 0;
  border: 0;
  border-bottom: 2px solid var(--c-ink);
  border-radius: 0;
  background: none;
  font-size: 2.1rem;
  line-height: 1.2;
}

.name__input::placeholder {
  color: #5f6e85;
  opacity: 1;
}

.name__input:focus {
  outline: none;
  border-bottom-color: var(--c-red);
  box-shadow: 0 2px 0 var(--c-red);
}

/* --- Checkboxes, crossed with a felt pen --- */

.options {
  display: grid;
  gap: 0 1rem;
}

.options--row,
.options--kinds {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

.option {
  position: relative;
  display: flex;
  align-items: center;
  gap: 0.65rem;
  min-height: 44px;
  cursor: pointer;
}

.option input {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  margin: 0;
  opacity: 0;
  cursor: pointer;
}

.option__box {
  position: relative;
  flex: none;
  width: 1.3rem;
  height: 1.3rem;
  border: 2px solid var(--c-ink);
  background: #fff;
  transition: background-color 0.15s;
}

.option:hover .option__box {
  background: var(--c-ice);
}

.option__box svg {
  position: absolute;
  inset: -0.42rem -0.5rem -0.36rem -0.36rem;
  overflow: visible;
  fill: none;
  stroke: var(--c-red);
  stroke-width: 3.4;
  stroke-linecap: round;
}

.option__box path {
  stroke-dasharray: 1;
  stroke-dashoffset: 1;
  opacity: 0;
}

.option input:checked + .option__box path {
  opacity: 1;
  stroke-dashoffset: 0;
  transition: stroke-dashoffset 0.16s ease-out;
}

.option input:checked + .option__box path + path {
  transition-delay: 0.14s;
}

.option input:focus-visible ~ .option__box {
  outline: 3px solid var(--c-red);
  outline-offset: 4px;
}

.option__name {
  display: flex;
  align-items: center;
  gap: 0.45rem;
  font-weight: 650;
  line-height: 1.2;
}

.option--level {
  align-items: start;
  padding-block: 0.5rem;
}

.option__note {
  display: block;
  font-size: 0.95rem;
  line-height: 1.35;
  color: var(--c-muted);
}

/* Piste marker, as it stands next to the run */
.marker {
  width: 0.85rem;
  height: 0.85rem;
  border-radius: 50%;
  background: var(--c-blue);
}

.marker--red {
  background: var(--c-red);
}

.marker--black {
  background: var(--c-black);
}

.marker--yellow {
  background: var(--c-yellow);
  box-shadow: inset 0 0 0 1.5px var(--c-ink);
}

/* --- Photo --- */

.photo {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.25rem 1.25rem;
}

.photo__pick {
  cursor: pointer;
}

.photo__pick.is-busy {
  opacity: 0.6;
}

.photo__pick:focus-within {
  outline: 3px solid var(--c-red);
  outline-offset: 3px;
}

.photo__zoom {
  display: grid;
  grid-template-columns: auto 1fr;
  align-items: center;
  gap: 0 0.9rem;
  margin-top: 0.4rem;
  font-weight: 650;
}

.photo__zoom input {
  width: 100%;
  height: 44px;
  margin: 0;
  accent-color: var(--c-red);
}

.photo__zoom .field__note {
  grid-column: 1 / -1;
  margin: 0;
  font-weight: 400;
}

/* --- Sending --- */

.send {
  padding-top: 1.5rem;
  border-top: 2px solid var(--c-ink);
}

.send__message {
  position: relative;
  margin-bottom: 1.1rem;
  padding: 0.85rem 1rem;
  background: var(--c-snow);
  border-left: 5px solid var(--c-red);
  font-size: 1rem;
  line-height: 1.45;
  white-space: pre-line;
  overflow-wrap: anywhere;
  user-select: text;
}

.send__message:focus {
  outline: 3px solid var(--c-red);
}

.send__manual {
  margin: -0.4rem 0 1rem;
  font-weight: 650;
  line-height: 1.4;
}

.send__cta {
  display: flex;
  min-height: 58px;
  padding-inline: 0.8em 1.4em;
  font-size: clamp(0.9rem, 4.5cqi, 1.05rem);
  white-space: normal;
}

.send .send__cta + .field__note {
  margin-top: 0.7rem;
}

.keep__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.6rem;
}

.form__small {
  font-size: 0.85rem;
  line-height: 1.45;
  color: var(--c-muted);
}

/* The counter (JoinSection.vue) is the container: the paper is narrow on a phone in portrait and
   just as narrow in the two columns of a phone in landscape. */
@container counter (min-width: 440px) {
  .form {
    --edge: 30px;
    padding: 2.2rem calc(var(--edge) + 1.4rem) 2rem;
  }

  .send__cta {
    font-size: 1.15rem;
  }

  .options--levels {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .options--kinds {
    grid-template-columns: repeat(3, auto);
    justify-content: space-between;
  }
}
</style>
