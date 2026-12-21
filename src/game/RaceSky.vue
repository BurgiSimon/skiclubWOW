<script setup>
// The evening sky above the slope: sun, three ridges in the back light and the snow the race
// starts on. Also defines the firs that RaceStill.vue reuses.
</script>

<template>
  <svg
    class="race-sky"
    viewBox="0 0 1440 360"
    preserveAspectRatio="xMidYMax slice"
    aria-hidden="true"
    focusable="false"
  >
    <defs>
      <g id="race-fir-a">
        <path fill="#5a3a35" d="M-4 -14L4 -14L4 2L-4 2z" />
        <path fill="#3a2632" d="M0 -14L4 -14L4 2L0 2z" />
        <path fill="#2d6d60" d="M0 -45.4L-31 -6L-22.3 -8.3L-14.3 -4.3L-6.2 -8L0 -3.1z" />
        <path fill="#173f45" d="M0 -45.4L31 -6L21.7 -10.6L13 -3.9L5.6 -8.4L0 -3.1z" />
        <path
          fill="#ffffff"
          d="M0 -45.4L0 -42.4L-19.2 -22.4L-11.9 -27.4L-6.9 -18.6L-2.3 -26.4L0 -20.4z"
        />
        <path
          fill="#c6d6f2"
          d="M0 -45.4L0 -42.4L19.2 -22.4L12.7 -28.4L7.7 -21.1L3.1 -27.4L0 -20.4z"
        />
        <path fill="#2d6d60" d="M0 -65.6L-25.4 -26.2L-18.3 -28.4L-11.7 -24.6L-5.1 -28.2L0 -23.3z" />
        <path fill="#173f45" d="M0 -65.6L25.4 -26.2L17.8 -29.1L10.7 -24.2L4.6 -28.6L0 -23.3z" />
        <path
          fill="#ffffff"
          d="M0 -65.6L0 -62.6L-15.8 -42.7L-9.8 -47.7L-5.7 -38.7L-1.9 -46.7L0 -40.7z"
        />
        <path
          fill="#c6d6f2"
          d="M0 -65.6L0 -62.6L15.8 -42.7L10.4 -48.7L6.3 -41L2.5 -47.7L0 -40.7z"
        />
        <path fill="#2d6d60" d="M0 -85.8L-19.8 -46.4L-14.3 -50.6L-9.1 -44.8L-4 -48.4L0 -43.6z" />
        <path fill="#173f45" d="M0 -85.8L19.8 -46.4L13.9 -49L8.3 -44.4L3.6 -48.8L0 -43.6z" />
        <path
          fill="#ffffff"
          d="M0 -85.8L0 -82.8L-12.3 -62.9L-7.6 -67.9L-4.4 -60.1L-1.5 -66.9L0 -60.9z"
        />
        <path fill="#c6d6f2" d="M0 -85.8L0 -82.8L12.3 -62.9L8.1 -68.9L4.9 -61.6L2 -67.9L0 -60.9z" />
        <path fill="#2d6d60" d="M0 -104L-14.3 -66.6L-10.3 -69L-6.6 -65L-2.9 -68.6L0 -63.8z" />
        <path fill="#173f45" d="M0 -104L14.3 -66.6L10 -69.5L6 -64.6L2.6 -69L0 -63.8z" />
        <path fill="#ffffff" d="M0 -94L-4.7 -91L-11.1 -77L-6.9 -82L-4 -71.8L-1.3 -81L0 -75z" />
        <path fill="#c6d6f2" d="M0 -94L4.7 -91L11.1 -77L7.3 -83L4.4 -72.5L1.8 -82L0 -75z" />
      </g>
      <g id="race-fir-b">
        <path fill="#5a3a35" d="M-4 -14L4 -14L4 2L-4 2z" />
        <path fill="#3a2632" d="M0 -14L4 -14L4 2L0 2z" />
        <path fill="#2d6d60" d="M0 -47.5L-33 -5.7L-23.8 -8.4L-15.2 -4L-6.6 -7.9L0 -2.7z" />
        <path fill="#173f45" d="M0 -47.5L33 -5.7L23.1 -7.6L13.9 -3.6L5.9 -8.3L0 -2.7z" />
        <path
          fill="#ffffff"
          d="M0 -47.5L0 -44.5L-20.5 -23.2L-12.7 -28.2L-7.4 -20.4L-2.5 -27.2L0 -21.2z"
        />
        <path
          fill="#c6d6f2"
          d="M0 -47.5L0 -44.5L20.5 -23.2L13.5 -29.2L8.2 -19.7L3.3 -28.2L0 -21.2z"
        />
        <path fill="#2d6d60" d="M0 -68.9L-25.1 -27.1L-18.1 -32.2L-11.5 -25.4L-5 -29.3L0 -24.1z" />
        <path fill="#173f45" d="M0 -68.9L25.1 -27.1L17.6 -29.8L10.5 -25L4.5 -29.7L0 -24.1z" />
        <path
          fill="#ffffff"
          d="M0 -68.9L0 -65.9L-15.5 -44.6L-9.6 -49.6L-5.6 -39.8L-1.9 -48.6L0 -42.6z"
        />
        <path
          fill="#c6d6f2"
          d="M0 -68.9L0 -65.9L15.5 -44.6L10.3 -50.6L6.2 -41.8L2.5 -49.6L0 -42.6z"
        />
        <path fill="#2d6d60" d="M0 -88L-17.2 -48.5L-12.4 -50.3L-7.9 -46.8L-3.4 -50.7L0 -45.5z" />
        <path fill="#173f45" d="M0 -88L17.2 -48.5L12 -52.6L7.2 -46.4L3.1 -51.1L0 -45.5z" />
        <path
          fill="#ffffff"
          d="M0 -77.4L-5.6 -74.4L-13.4 -59.6L-8.3 -64.6L-4.8 -54.4L-1.6 -63.6L0 -57.6z"
        />
        <path
          fill="#c6d6f2"
          d="M0 -77.4L5.6 -74.4L13.4 -59.6L8.8 -65.6L5.4 -55.6L2.1 -64.6L0 -57.6z"
        />
      </g>
      <g id="race-rock">
        <path fill="#7f89a6" d="M-24 4L-20 -14L-7 -27L3 -10L-2 8z" />
        <path fill="#59627f" d="M-2 8L3 -10L-7 -27L10 -24L21 -9L24 3L12 9z" />
        <path fill="#434b69" d="M3 -10L21 -9L24 3L12 9L-2 8z" />
        <path fill="#ffffff" d="M-20 -14L-7 -29L10 -26L17 -15L8 -17L3 -11L-4 -18L-11 -12z" />
        <path fill="#c6d6f2" d="M10 -26L17 -15L8 -17L3 -20z" />
        <path fill="#ffffff" d="M-28 8L-16 2L-4 9L10 8L20 3L29 7L14 12L-12 12z" />
      </g>
      <g id="race-cross" fill="none">
        <path fill="#7f89a6" d="M-34 6L-20 -14L0 -20L4 8z" />
        <path fill="#59627f" d="M4 8L0 -20L20 -14L36 6z" />
        <path fill="#ffffff" d="M-22 -12L-2 -24L20 -14L8 -13L0 -7L-10 -11z" />
        <path stroke="#8a5a3c" stroke-width="6" d="M0 -16L0 -112" />
        <path stroke="#5e3d36" stroke-width="2" d="M2 -16L2 -112" />
        <path stroke="#8a5a3c" stroke-width="6" d="M-24 -88L24 -88" />
        <path fill="#ffffff" d="M-24 -91L-10 -95L20 -94L24 -91z" />
      </g>
    </defs>

    <circle cx="930" cy="176" r="118" fill="#ffd9a8" />
    <circle cx="930" cy="176" r="88" fill="#fff1d6" />

    <path
      fill="#f79a6c"
      d="M0 214 74 170l52 26 88-78 62 52 40-24 96 72 74-40 60 34 112-96 58 44 42-22 94 74 70-34 66 40 96-86 50 38 66-52 104 82 60-30 76 48V360H0z"
    />
    <path
      fill="#ee7f5c"
      d="M214 118 276 170 262 196 292 232 250 214 236 176zM658 116l58 44-20 34 34 40-52-22-12-46zM1066 146l50 38-14 26 30 30-46-18-14-40z"
    />
    <path
      fill="#c9566a"
      d="M0 262 60 228l44 18 102-74 56 44 34-14 90 70 86-44 52 26 60-30 88 60 108-34 86 40 92-58 62 34 84-76 70 58 56-26 92 64 118-40V360H0z"
    />
    <path
      fill="#ae4668"
      d="M206 172l56 44-18 30 32 36-54-26-10-44zM1104 192l70 58-22 24 34 32-58-22-20-46z"
    />
    <path
      fill="#7b4390"
      d="M0 306 110 268l70 24 104-52 74 38 92-20 98 44 120-34 104 28 130-42 96 40 108-54 86 40 96-26 152 48V360H0z"
    />

    <!-- the summit: from here on it is snow, and the canvas takes over -->
    <path fill="#a9b4ea" d="M0 338C190 306 380 322 560 312s300-24 480-10 280 30 400 18v40H0z" />
    <path
      class="race-sky__snow"
      d="M0 346C180 318 372 330 548 320s318-20 500-8 270 34 392 24v26H0z"
    />
    <g fill="#9fa8e4">
      <path
        d="m286 336 124 14-60 3zM372 330l150 18-74 4zM1118 326l170 24-90 3zM1236 334l120 15-58 2z"
      />
    </g>
    <use href="#race-fir-a" transform="translate(280 336)" />
    <use href="#race-fir-b" transform="translate(238 342) scale(.8)" />
    <use href="#race-fir-b" transform="translate(366 331)" />
    <use href="#race-cross" transform="translate(596 326) scale(.86)" />
    <use href="#race-fir-a" transform="translate(1108 326) scale(1.05)" />
    <use href="#race-fir-b" transform="translate(1154 332) scale(.78)" />
    <use href="#race-fir-a" transform="translate(1230 336) scale(.86)" />
    <use href="#race-rock" transform="translate(470 334) scale(.9)" />
  </svg>
</template>

<style scoped>
.race-sky {
  display: block;
  width: 100%;
  height: 100%;
}

.race-sky__snow {
  fill: var(--race-snow);
}
</style>
