<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import AppIcon from '@/components/AppIcon.vue'
import SkiPass from '@/components/SkiPass.vue'
import { useNow } from '@/composables/useNow.js'
import { club, contactLink } from '@/data/club.js'
import { events } from '@/data/events.js'
import { byId, KINDS, PLACE } from '@/pass/options.js'
import PassForm from '@/pass/PassForm.vue'
import { usePass } from '@/pass/usePass.js'
import { dateParts, splitByDate } from '@/utils/date.js'

const { pass } = usePass()
const now = useNow()

const direct = contactLink('Frage an den Skiclub Kestenholz')
const directLabel = {
  mail: club.contact.email,
  instagram: `@${club.contact.instagram}`,
}[direct.kind]
const newTab = direct.kind === 'instagram'

/** Where to find us in person: the next event everybody can come to */
const nextPublic = computed(() => splitByDate(events, now.value).upcoming.find((e) => e.public))
const nextPublicDate = computed(() => nextPublic.value && dateParts(nextPublic.value.date).long)

const board = computed(() => {
  if (pass.sent) return 'Jetz no abschicke'
  return pass.stamped ? 'No nid gschickt' : byId(KINDS, pass.kind).led
})

const showFootnote = KINDS.some((kind) => kind.perks.some((perk) => perk.endsWith('*')))

/* --- Tariff list → form ------------------------------------------------------ */

function choose(id) {
  pass.kind = id
  // The link itself scrolls to the form. Bring the keyboard along – after the jump, which would
  // take the focus away again.
  setTimeout(() => {
    document.querySelector(`#pass-formular input[value="${id}"]`)?.focus({ preventScroll: true })
  })
}

/* --- The pass swings once when it comes into view ------------------------------ */

const stage = ref(null)
const swinging = ref(false)
let observer = null

onMounted(() => {
  observer = new IntersectionObserver(
    (entries) => {
      if (!entries.at(-1).isIntersecting) return
      swinging.value = true
      observer.disconnect()
    },
    { threshold: 0.4 },
  )
  observer.observe(stage.value)
})

onBeforeUnmount(() => observer?.disconnect())
</script>

<template>
  <section id="mitmachen" class="section section--dark join" aria-labelledby="join-title">
    <div class="shutter" aria-hidden="true">
      <div class="container shutter__inner">
        <p class="shutter__note hand" lang="gsw">Nr. {{ PLACE + 1 }} darf ou cho.</p>
      </div>
    </div>

    <div class="container join__head">
      <h2 id="join-title" v-reveal:title class="section-title" lang="gsw">
        <span>Platz Nr. {{ PLACE }}</span>
        <span>isch no frei.</span>
      </h2>
      <p v-reveal class="section-intro">
        Ob als Mitglied, Gönnerin, Gönner oder Sponsor: Beim Skiclub Kestenholz ist jede Hilfe
        willkommen – und jede Hilfe wird gefeiert.
      </p>
      <p v-if="directLabel" v-reveal="80" class="join__direct">
        Lieber ohne Formular? Schreib uns einfach:
        <a :href="direct.href" v-bind="direct.attrs"
          >{{ directLabel
          }}<span v-if="newTab" class="visually-hidden"> (öffnet in neuem Tab)</span></a
        >
      </p>
    </div>

    <div class="container counter">
      <div id="pass-vorschau" ref="stage" class="stage">
        <div class="hang" :class="{ 'is-swinging': swinging }">
          <div class="lanyard" aria-hidden="true">
            <span v-for="n in 7" :key="n">Skiclub Kestenholz <i /></span>
          </div>
          <SkiPass
            :pass="pass"
            class="hang__pass"
            @move-photo="(centre) => Object.assign(pass.photo, centre)"
          />
          <svg class="hook" viewBox="0 0 100 140" aria-hidden="true">
            <rect
              x="31"
              y="46"
              width="38"
              height="84"
              rx="19"
              fill="none"
              stroke="#0b1020"
              stroke-width="17"
            />
            <rect
              x="31"
              y="46"
              width="38"
              height="84"
              rx="19"
              fill="none"
              stroke="#dfe6ee"
              stroke-width="8"
            />
            <rect
              x="8"
              y="10"
              width="84"
              height="38"
              rx="6"
              fill="#c8d2de"
              stroke="#0b1020"
              stroke-width="5"
            />
          </svg>
        </div>
      </div>

      <div class="desk">
        <div class="desk__board led-board" lang="gsw">
          <p class="led desk__line">Kasse<br />{{ pass.sent ? 'merci!' : 'offe' }}</p>
          <p class="led desk__line desk__status">{{ board }}</p>
          <p class="led desk__number" aria-hidden="true">{{ PLACE }}</p>
        </div>
        <div class="desk__slot" aria-hidden="true" />
        <PassForm class="desk__paper" />
        <div class="desk__tear" aria-hidden="true" />
      </div>
    </div>

    <div class="container tariff">
      <h3 v-reveal class="tariff__title display" lang="gsw">Was isch derbi?</h3>
      <div v-for="kind in KINDS" :key="kind.id" v-reveal class="tariff__row">
        <h4 class="tariff__name display">{{ kind.label }}</h4>
        <div class="tariff__text">
          <p>{{ kind.text }}</p>
          <div class="tariff__actions">
            <a
              class="btn btn--sm btn--light btn--arrow"
              href="#pass-formular"
              @click="choose(kind.id)"
            >
              {{ kind.cta }}
            </a>
            <a
              v-if="directLabel && kind.id !== 'mitglied'"
              class="tariff__direct"
              :href="contactLink(kind.subject).href"
              v-bind="direct.attrs"
              >Direkt schreiben<span v-if="newTab" class="visually-hidden">
                (öffnet in neuem Tab)</span
              ></a
            >
          </div>
        </div>
        <ul class="tariff__perks" role="list">
          <li v-for="perk in kind.perks" :key="perk"><AppIcon name="check" /> {{ perk }}</li>
        </ul>
      </div>
    </div>

    <div class="container join__foot">
      <figure v-if="showFootnote" v-reveal class="quote">
        <blockquote class="quote__text display">
          «Bei zu vielen Gönnern wäre ein Gönner-Apéro die Folge.»
        </blockquote>
        <figcaption>* Kein Witz. Steht so im GV-Protokoll 2026.</figcaption>
      </figure>
      <p v-reveal class="join__contact">
        {{
          { mail: 'Am schnellsten per E-Mail: ', agenda: '' }[direct.kind] ??
          'Am schnellsten per Direktnachricht auf Instagram: '
        }}
        <a v-if="directLabel" :href="direct.href" v-bind="direct.attrs"
          >{{ directLabel
          }}<span v-if="newTab" class="visually-hidden"> (öffnet in neuem Tab)</span></a
        >
        {{ ' ' }}
        <template v-if="nextPublic">
          {{ directLabel ? '– oder persönlich' : 'Sprich uns persönlich an:' }} am nächsten
          öffentlichen Anlass, {{ nextPublic.title }}, {{ nextPublicDate }}.
        </template>
        <template v-else-if="directLabel">– oder persönlich am nächsten Anlass.</template>
        Wir sind die mit den Fleecejacken.
      </p>
    </div>
  </section>
</template>

<style scoped>
.join {
  padding-top: 0;
  background: var(--c-red);
  isolation: isolate;
  /* clip, not hidden: the pass inside is position: sticky */
  overflow: clip;
}

/* --- Roller shutter, half way down --------------------------------------- */

.shutter {
  position: relative;
  z-index: 3;
  height: clamp(6.75rem, 11vw, 9.5rem);
  background: repeating-linear-gradient(
    #8f0f0a 0 2px,
    #c11a12 2px 5px,
    #b2160f 5px 17px,
    #a1120c 17px 22px
  );
  border-bottom: 13px solid var(--c-ink);
  box-shadow: 0 18px 30px -12px rgb(60 4 0 / 0.65);
}

.shutter__inner {
  position: relative;
  height: 100%;
}

.shutter__note {
  position: absolute;
  right: var(--gutter);
  bottom: -1.1rem;
  width: 9.2em;
  padding: 0.95rem 1rem 0.8rem;
  background: #fff;
  color: var(--c-ink);
  font-size: clamp(1.25rem, 2vw, 1.5rem);
  transform: rotate(2.5deg);
  box-shadow: 0 6px 14px -6px rgb(60 4 0 / 0.7);
}

/* Strip of tape */
.shutter__note::before {
  content: '';
  position: absolute;
  top: -0.6rem;
  left: 50%;
  width: 4.6rem;
  height: 1.3rem;
  background: rgb(255 207 26 / 0.85);
  transform: translateX(-50%) rotate(-4deg);
}

/* --- Head ------------------------------------------------------------------ */

.join__head {
  position: relative;
  z-index: 2;
  display: grid;
  gap: 1.3rem;
  padding-block: clamp(3.5rem, 7vw, 6rem) clamp(2.5rem, 5vw, 4.5rem);
}

.section-title span {
  display: block;
  white-space: nowrap;
}

.join__direct,
.join__contact {
  font-weight: 650;
}

.join a:not(.btn) {
  text-decoration-thickness: 2px;
  text-underline-offset: 4px;
}

/* On a line of its own on phones: a target for thumbs */
.join__direct a {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
}

/* --- Counter: paper on the left, the pass on its lanyard on the right ------- */

.counter {
  position: relative;
  display: grid;
  grid-template-columns: minmax(0, 5fr) minmax(0, 6fr);
  align-items: start;
  gap: clamp(2rem, 4.5vw, 5rem);
}

.desk {
  grid-area: 1 / 1;
  container: counter / inline-size;
}

.desk__board {
  display: grid;
  grid-template-columns: auto 1fr auto;
  align-items: center;
  gap: 1rem;
  padding: 0.7rem 1rem;
}

.desk__line {
  font-size: clamp(0.95rem, 4.3cqi, 1.25rem);
}

.desk__status {
  padding-left: 1rem;
  border-left: 1px solid rgb(255 255 255 / 0.16);
}

.desk__number {
  font-size: clamp(2.5rem, 11cqi, 3.2rem);
  line-height: 0.9;
}

/* Where the paper comes out */
.desk__slot {
  position: relative;
  z-index: 1;
  height: 14px;
  margin-top: 10px;
  border-radius: 7px;
  background: #3a0502;
  box-shadow:
    inset 0 3px 5px rgb(0 0 0 / 0.8),
    0 1px 0 rgb(255 255 255 / 0.25);
}

.desk__paper {
  margin: -7px 10px 0;
  /* the slot throws its shade on the first centimetre */
  background-image: linear-gradient(rgb(11 16 32 / 0.28), rgb(11 16 32 / 0) 16px);
}

/* Torn off along the perforation */
.desk__tear {
  height: 7px;
  margin-inline: 10px;
  background: conic-gradient(from 135deg at 50% 0, #0000, #fff 1deg 89deg, #0000 90deg) 0 0 / 14px
    100%;
  transform: scaleY(-1);
  filter: drop-shadow(0 -8px 8px rgb(60 4 0 / 0.5));
}

.stage {
  grid-area: 1 / 2;
  position: sticky;
  top: max(calc(var(--header-h) + 3.5rem), calc(50vh - 15rem));
  z-index: 1;
  /* beyond the grid on wide screens, but never as far as the rail (AltimeterRail.vue) */
  margin-right: clamp(-5rem, (1440px - 100vw) / 2, 1.5rem);
}

.hang {
  position: relative;
  --rest: -2.4deg;
  /* how far it swings: only as wide as the window has room next to it */
  --swing: 0.3;
  transform: rotate(var(--rest));
  transform-origin: 50% -26rem;
}

.hang.is-swinging {
  animation: swing 3.2s ease-in-out;
}

@keyframes swing {
  0% {
    transform: rotate(calc(var(--rest) - 6.5deg * var(--swing)));
  }
  22% {
    transform: rotate(calc(var(--rest) + 5deg * var(--swing)));
  }
  44% {
    transform: rotate(calc(var(--rest) - 3.4deg * var(--swing)));
  }
  64% {
    transform: rotate(calc(var(--rest) + 2deg * var(--swing)));
  }
  82% {
    transform: rotate(calc(var(--rest) - 1deg * var(--swing)));
  }
  100% {
    transform: rotate(var(--rest));
  }
}

.lanyard {
  position: absolute;
  bottom: calc(100% + 1.1rem);
  left: 50%;
  display: flex;
  align-items: center;
  justify-content: flex-end;
  width: 2.7rem;
  height: 110rem;
  margin-left: -1.35rem;
  background: var(--c-ink);
  color: #fff;
  writing-mode: vertical-rl;
  font-size: 1.1rem;
  font-weight: 750;
  line-height: 1;
  white-space: nowrap;
  box-shadow: 0.6rem 0 0 rgb(90 8 2 / 0.3);
}

.lanyard span {
  display: flex;
  align-items: center;
  gap: 1.1rem;
  padding-bottom: 1.6rem;
}

.lanyard i {
  width: 1.5rem;
  height: 1.5rem;
  background: currentColor;
  -webkit-mask: url('../assets/brand/boot.svg') center / contain no-repeat;
  mask: url('../assets/brand/boot.svg') center / contain no-repeat;
}

.hook {
  position: absolute;
  top: -3.1%;
  left: 50%;
  width: 11%;
  transform: translate(-50%, -52%);
  pointer-events: none;
}

/* --- What you get --------------------------------------------------------- */

.tariff {
  padding-top: clamp(5rem, 10vw, 9rem);
}

.tariff__title {
  margin-bottom: 1.6rem;
  font-size: clamp(1.4rem, 2.6vw, 2.1rem);
}

.tariff__row {
  display: grid;
  grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr) minmax(0, 1fr);
  gap: 1.25rem clamp(1.5rem, 4vw, 3.5rem);
  padding-block: 1.7rem 2.2rem;
  border-top: 4px solid #fff;
}

.tariff__name {
  font-size: clamp(2.6rem, 5.4vw, 4.9rem);
  line-height: 0.9;
}

.tariff__text {
  display: grid;
  justify-items: start;
  align-content: start;
  gap: 1.2rem;
}

.tariff__actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem 1.4rem;
}

.tariff__direct {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  font-weight: 650;
}

.tariff__perks {
  display: grid;
  align-content: start;
  gap: 0.6rem;
  font-weight: 700;
  line-height: 1.35;
}

.tariff__perks li {
  display: grid;
  grid-template-columns: 1.6rem 1fr;
}

/* --- Foot -------------------------------------------------------------------- */

.join__foot {
  display: grid;
  gap: clamp(2.5rem, 5vw, 4rem);
}

.quote {
  padding-top: clamp(2.5rem, 5vw, 4rem);
  border-top: 4px solid #fff;
}

.quote__text {
  max-width: 19em;
  text-wrap: balance;
  font-size: clamp(1.6rem, 4vw, 3.4rem);
  line-height: 1.02;
  text-indent: -0.62em;
  padding-left: 0.62em;
}

.quote figcaption {
  margin-top: 1.1rem;
  font-weight: 650;
}

.join__contact {
  max-width: 46rem;
  font-size: clamp(1.1rem, 1.5vw, 1.3rem);
  line-height: 1.5;
}

/* --- Phones and tablets: the pass stays in view above the form --------------- */

@media (max-width: 899px) and (min-height: 521px), (max-width: 699px) {
  .join__head {
    padding-bottom: 1.5rem;
  }

  .counter {
    --pass-h: calc(min(34rem, 100vw - 2 * var(--gutter)) * 0.63);
    grid-template-columns: minmax(0, 1fr);
    gap: 0;
  }

  .stage {
    grid-area: auto;
    top: var(--header-h);
    z-index: 2;
    margin-inline: calc(-1 * var(--gutter));
    padding: 1.4rem var(--gutter) 1rem;
    background: var(--c-red);
    /* the rail the pass hangs from */
    border-top: 7px solid var(--c-ink);
    box-shadow: 0 14px 16px -14px rgb(60 4 0 / 0.7);
    overflow: clip;
  }

  .hang {
    max-width: 34rem;
    margin-inline: auto;
    --rest: 0deg;
  }

  .desk {
    grid-area: auto;
    max-width: 36rem;
    width: 100%;
    margin: 1.25rem auto 0;
  }

  /* «Pass ausstellen» leads here: stop below the stuck pass, with the board still in view */
  .desk__paper {
    scroll-margin-top: calc(var(--pass-h) + 10rem);
  }

  /* The same for the keyboard: no field may have the focus behind the pass */
  .desk :deep(:is(input, button, a, label, [tabindex])) {
    scroll-margin-block: calc(var(--pass-h) + 8rem) 1.5rem;
  }
}

/* Low windows (phones held sideways, 200 % zoom): stuck, it would leave no room for the form */
@media (max-width: 699px) and (max-height: 559px),
  (min-width: 480px) and (max-width: 899px) and (min-height: 521px) and (max-height: 759px) {
  .stage {
    position: static;
  }

  .desk__paper {
    scroll-margin-top: calc(var(--header-h) + 1rem);
  }

  .desk :deep(:is(input, button, a, label, [tabindex])) {
    scroll-margin-block: 1.5rem;
  }
}

@media (min-width: 1380px) {
  .hang {
    --swing: 0.5;
  }
}

@media (min-width: 1680px) {
  .hang {
    --swing: 1;
  }
}

/* Room next to the title: the pass moves up beside the intro */
@media (min-width: 1240px) {
  .stage {
    margin-top: -6.5rem;
  }
}

/* Two narrow columns: keep the intro clear of the lanyard */
@media (min-width: 700px) and (max-width: 1239px) {
  .join__head .section-intro {
    max-width: 31rem;
  }
}

@media (max-width: 899px) {
  .tariff__row {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (prefers-reduced-motion: reduce) {
  .hang.is-swinging {
    animation: none;
  }
}
</style>
