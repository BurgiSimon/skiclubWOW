<script setup>
// A Jass table drawn in SVG: slate, chalk and four Swiss-German cards. Own, simplified versions
// of the four suits (Schellen, Schilten, Rosen, Eicheln) – and a «Puur» who came by ski.
import { useId } from 'vue'

defineProps({
  /** Fans the hand out a little further */
  open: { type: Boolean, default: false },
})

const uid = useId()
const href = (name) => `#${uid}-${name}`

const rows = (xs, ys) => ys.flatMap((y) => xs.map((x) => [x, y]))

const CARDS = [
  { id: 'eichel-6', index: '6', suit: 'eichel', size: 62, pips: rows([64, 136], [72, 156, 240]) },
  { id: 'rosen-as', index: 'A', suit: 'rose', size: 142, pips: [[100, 156]] },
  {
    id: 'schellen-9',
    index: '9',
    suit: 'schelle',
    size: 50,
    pips: rows([50, 100, 150], [76, 156, 236]),
  },
  { id: 'schilten-under', suit: 'schilte', court: true },
]
const petals = [0, 72, 144, 216, 288]
// Tally: four strokes and one across
const TALLY = 'M0 0v22M8 1v21M16-1v22M24 0v22M-5 19 29 3'
</script>

<template>
  <div
    class="jass"
    :class="{ 'is-open': open }"
    role="img"
    aria-label="Gezeichnete Jasskarten auf dem Jassteppich: Eichel-Sechs, Rosen-Ass, Schellen-Neun und ein Schilten-Under mit Skibrille und gekreuzten Ski. Daneben eine Jasstafel mit Kreidestrichen."
  >
    <svg width="0" height="0" class="jass__defs" aria-hidden="true">
      <defs>
        <!-- All suits are drawn in a 100×100 box around 0,0 -->
        <symbol :id="`${uid}-schelle`" viewBox="-50 -50 100 100" overflow="visible">
          <g stroke="#12151c" stroke-width="4" stroke-linejoin="round" stroke-linecap="round">
            <circle cy="-40" r="7" fill="none" />
            <circle cy="4" r="38" fill="#ffc21f" />
            <path d="M-37 0c22 9 52 9 74 0v9c-22 9-52 9-74 0z" fill="#e1231a" />
            <path d="M0 18v17" stroke-width="5" />
            <circle cy="18" r="3" fill="#12151c" />
            <circle cx="-15" cy="24" r="3" fill="#12151c" />
            <circle cx="15" cy="24" r="3" fill="#12151c" />
            <path d="M-22-16c4-7 10-10 17-11" stroke="#fff" stroke-width="5" fill="none" />
          </g>
        </symbol>

        <symbol :id="`${uid}-schilte`" viewBox="-50 -50 100 100" overflow="visible">
          <path d="M-38-42h76V4C38 28 20 40 0 48-20 40-38 28-38 4z" fill="#ffc21f" />
          <path d="M0-42h38V4C38 28 20 40 0 48z" fill="#12151c" />
          <path d="M-26-30h14v14h-14zM-26 0h14v14h-14z" fill="#12151c" />
          <path d="M12-30h14v14H12zM12 0h14v14H12z" fill="#ffc21f" />
          <path d="M-38-11h76" stroke="#e1231a" stroke-width="8" />
          <path
            d="M-38-42h76V4C38 28 20 40 0 48-20 40-38 28-38 4z"
            fill="none"
            stroke="#12151c"
            stroke-width="4"
            stroke-linejoin="round"
          />
        </symbol>

        <symbol :id="`${uid}-rose`" viewBox="-50 -50 100 100" overflow="visible">
          <g stroke="#12151c" stroke-width="3" stroke-linejoin="round">
            <path
              v-for="a in petals"
              :key="`l${a}`"
              :transform="`rotate(${a + 36})`"
              d="M-7-24 0-48 7-24z"
              fill="#2f8f4e"
            />
            <path
              v-for="a in petals"
              :key="`p${a}`"
              :transform="`rotate(${a})`"
              d="M0-6C-20-12-26-34-13-42c5-3 9-1 13 3 4-4 8-6 13-3C26-34 20-12 0-6z"
              fill="#e1231a"
            />
            <path
              v-for="a in petals"
              :key="`i${a}`"
              :transform="`rotate(${a}) scale(0.5)`"
              d="M0-6C-20-12-26-34-13-42c5-3 9-1 13 3 4-4 8-6 13-3C26-34 20-12 0-6z"
              fill="#ff8a78"
              stroke-width="5"
            />
            <circle r="9" fill="#ffc21f" />
          </g>
        </symbol>

        <symbol :id="`${uid}-eichel`" viewBox="-50 -50 100 100" overflow="visible">
          <g stroke="#12151c" stroke-width="4" stroke-linejoin="round" stroke-linecap="round">
            <path d="M2-34c2-7 6-11 12-14" fill="none" stroke-width="6" />
            <path
              d="M6-38c14-12 28-8 38-3-4 4-4 8-9 9 1 5-3 7-7 7-8 0-16-4-22-13z"
              fill="#2f8f4e"
            />
            <path d="M-20-10h40C24 16 14 34 0 47-14 34-24 16-20-10z" fill="#ffc21f" />
            <path d="M-9 2c-1 11 1 20 6 28" fill="none" stroke="#fff" stroke-width="5" />
            <path d="M-27-10c-2-17 11-25 27-25s29 8 27 25c-16 6-38 6-54 0z" fill="#2f8f4e" />
            <path d="m-16-30 20 24M0-34l20 24M16-30-4-6M0-34l-20 24" fill="none" stroke-width="2" />
          </g>
        </symbol>

        <!-- Upper half of the Puur; the lower half is the same, turned -->
        <symbol :id="`${uid}-puur`" viewBox="0 0 200 156" overflow="hidden">
          <g stroke="#12151c" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">
            <g
              v-for="side in [-1, 1]"
              :key="side"
              :transform="`translate(100 118) scale(${side} 1)`"
            >
              <path
                transform="rotate(38)"
                d="M-8 60V-104c0-10 4-16 8-16s8 6 8 16V60z"
                fill="#0a5fc8"
              />
              <path transform="rotate(38)" d="M-8-78H8M-8-66H8" stroke="#fff" stroke-width="5" />
            </g>
            <path d="M22 160c0-34 12-50 46-56l32 14 32-14c34 6 46 22 46 56z" fill="#ffc21f" />
            <path d="M100 118l32-14c34 6 46 22 46 56h-78z" fill="#e1231a" />
            <path d="M62 104l12 20 10-12 16 20 16-20 10 12 12-20-20-8h-36z" fill="#fff" />
            <path d="M42 160v-18M158 160v-18" />
            <circle cx="100" cy="146" r="4.5" fill="#12151c" />
            <path d="M78 62h44v26c0 16-10 26-22 26S78 104 78 88z" fill="#f6cfa8" />
            <path d="M77 74c-8-2-9 10 1 12M123 74c8-2 9 10-1 12" fill="#f6cfa8" />
            <path
              d="M100 91c-6-5-15-3-21 5 8 3 15 3 21-1 6 4 13 4 21 1-6-8-15-10-21-5z"
              fill="#12151c"
            />
            <path d="M94 104c4 3 8 3 12 0" fill="none" />
            <path
              d="M74 64h52v10c0 8-6 12-13 12-6 0-9-5-13-5s-7 5-13 5c-7 0-13-4-13-12z"
              fill="#12151c"
            />
            <path
              d="M79 68h42v6c0 5-4 7-8 7-5 0-8-5-13-5s-8 5-13 5c-4 0-8-2-8-7z"
              fill="#ff6a2b"
              stroke="none"
            />
            <path d="M85 77l8-9M91 78l8-9" stroke="#fff" stroke-width="2.5" />
            <path d="M72 58c0-22 12-34 28-34s28 12 28 34z" fill="#e1231a" />
            <path d="M100 25v24M84 31v18M116 31v18" stroke="#b81710" />
            <path d="M69 50h62v14H69z" fill="#fff" />
            <circle cx="100" cy="20" r="10" fill="#fff" />
          </g>
        </symbol>
      </defs>
    </svg>

    <div class="jass__mat" aria-hidden="true">
      <!-- Jasstafel: one Z per team -->
      <svg class="jass__slate" viewBox="0 0 320 236">
        <rect width="320" height="236" rx="9" fill="#8d6239" />
        <path d="M9 0h302a9 9 0 0 1 9 9v3H0V9a9 9 0 0 1 9-9z" fill="#b38452" />
        <rect x="15" y="15" width="290" height="206" rx="3" fill="#22282d" />
        <g class="jass__chalk">
          <path d="M34 52h108L38 184h108M174 52h108L178 184h108" />
          <path :d="TALLY" transform="translate(46 40)" />
          <path d="M94 40v22M102 41v21" />
          <path d="m82 128 14 12M91 116l14 12" />
          <path :d="TALLY" transform="translate(56 173)" />
          <path d="M190 40v22" />
          <path :d="TALLY" transform="translate(192 173)" />
          <path :d="TALLY" transform="translate(236 173)" />
        </g>
      </svg>

      <svg
        v-for="(card, i) in CARDS"
        :key="card.id"
        class="jass__card"
        :style="{ '--i': i - (CARDS.length - 1) / 2 }"
        viewBox="0 0 200 312"
      >
        <rect x="1" y="1" width="198" height="310" rx="13" fill="#fffdf6" stroke="#cfd3d6" />
        <rect
          x="11"
          y="11"
          width="178"
          height="290"
          rx="5"
          fill="none"
          stroke="#12151c"
          stroke-width="2"
        />
        <template v-if="card.court">
          <g v-for="turn in [0, 180]" :key="turn" :transform="`rotate(${turn} 100 156)`">
            <svg x="12" y="12" width="176" height="144" viewBox="12 12 176 144">
              <use :href="href('puur')" width="200" height="156" />
            </svg>
            <use :href="href('schilte')" x="20" y="44" width="42" height="42" />
          </g>
          <path d="M12 156h176" stroke="#12151c" stroke-width="3" />
        </template>
        <use
          v-for="[x, y] in card.pips ?? []"
          :key="`${x}-${y}`"
          :href="href(card.suit)"
          :x="x - card.size / 2"
          :y="y - card.size / 2"
          :width="card.size"
          :height="card.size"
        />
        <g
          v-for="turn in card.index ? [0, 180] : []"
          :key="turn"
          :transform="`rotate(${turn} 100 156)`"
        >
          <text x="29" y="38" class="jass__index">{{ card.index }}</text>
        </g>
      </svg>
    </div>
  </div>
</template>

<style scoped>
.jass {
  container-type: size;
  position: absolute;
  inset: 0;
}

.jass__defs {
  position: absolute;
}

/* The Jassteppich: woven, with a seam along the edge */
.jass__mat {
  position: absolute;
  inset: 0;
  overflow: hidden;
  background:
    radial-gradient(90% 90% at 60% 35%, rgb(255 255 255 / 0.13), transparent 70%),
    repeating-linear-gradient(45deg, rgb(255 255 255 / 0.035) 0 2px, transparent 2px 4px),
    repeating-linear-gradient(-45deg, rgb(0 0 0 / 0.14) 0 2px, transparent 2px 4px), #14532f;
}

.jass__slate {
  position: absolute;
  top: 6cqh;
  right: 5cqw;
  width: max(44cqw, 62cqh);
  filter: drop-shadow(0 0.8rem 0.9rem rgb(0 0 0 / 0.5));
  transform: rotate(7deg);
}

.jass__chalk {
  fill: none;
  stroke: #eef3f4;
  stroke-width: 3.5;
  stroke-linecap: round;
  opacity: 0.88;
}

.jass__card {
  --w: max(24cqw, 38cqh);
  position: absolute;
  left: 56%;
  top: 34%;
  width: var(--w);
  margin-left: calc(var(--w) / -2);
  overflow: visible;
  filter: drop-shadow(-0.3rem 0.5rem 0.5rem rgb(0 0 0 / 0.42));
  transform: rotate(calc(var(--i) * 13deg));
  transform-origin: 50% 165%;
  transition: transform 0.8s var(--ease-out);
}

.jass.is-open .jass__card {
  transform: rotate(calc(var(--i) * 18deg)) translateY(-3%);
}

.jass__index {
  font-family: var(--font-sans);
  font-size: 24px;
  font-weight: 900;
  text-anchor: middle;
  fill: #12151c;
}
</style>
