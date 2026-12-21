// GLSL for the mountain. Everything is lit by one sun; `uSun` is its elevation in radians, so the
// same shader does first light on the summit, midday and dusk.

const LIGHT = `
uniform float uSun;
uniform vec2 uSunDir;   // horizontal direction towards the sun
uniform float uMap;     // 0 = landscape, 1 = drawn like a trail map

vec3 sunDirection() { return normalize(vec3(uSunDir.x * cos(uSun), sin(uSun), uSunDir.y * cos(uSun))); }
vec3 sunColour() {
  float day = smoothstep(0.05, 0.6, uSun);
  vec3 c = mix(vec3(1.55, 0.50, 0.26), vec3(1.22, 1.0, 0.82), smoothstep(0.02, 0.30, uSun));
  return mix(c, vec3(1.02, 0.99, 0.95), day);
}
vec3 skyColour() {
  float day = smoothstep(0.02, 0.55, uSun);
  return mix(vec3(0.115, 0.185, 0.42), vec3(0.50, 0.65, 0.90), day);
}
`

export const terrainVertex = `#version 300 es
precision highp float;
layout(location = 0) in vec2 aGrid;
layout(location = 1) in float aHeight;
uniform mat4 uViewProj;
uniform vec3 uEye;
out vec3 vPos;
out float vDist;
void main() {
  vPos = vec3(aGrid.x, aHeight, aGrid.y);
  vDist = distance(vPos, uEye);
  gl_Position = uViewProj * vec4(vPos, 1.0);
}`

export const terrainFragment = `#version 300 es
precision highp float;
precision highp int;
in vec3 vPos;
in float vDist;
uniform sampler2D uSurface;   // normal.xz, horizon, occlusion
uniform sampler2D uRunIds;    // run index, progress along the run
uniform sampler2D uRunMask;   // line, groomed snow
uniform vec3 uRunColours[8];
uniform float uDrawn;         // 0…1: how much of the runs is drawn
uniform float uSelected;      // −1 = none
uniform float uPulse;
uniform float uHeightScale;
uniform vec3 uFog;
uniform vec2 uFogRange;
uniform float uNight;
out vec4 fragColour;
${LIGHT}
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
// Strokes that run downhill, like hachures. Turning the noise freely with the slope would swirl it
// like wood grain, so it only knows eight directions and blends between the two closest.
float hachures(vec2 p, vec2 down) {
  float a = atan(down.y, down.x) / 0.7853982;
  float k = floor(a);
  float result = 0.0;
  for (int i = 0; i < 2; i++) {
    float t = (k + float(i)) * 0.7853982;
    vec2 d = vec2(cos(t), sin(t));
    vec2 q = vec2(dot(p, vec2(-d.y, d.x)), dot(p, d)) + mod(k + float(i), 8.0) * 3.7;
    float strokes = noise(q * vec2(150.0, 26.0)) * 0.6 + noise(q * vec2(330.0, 60.0)) * 0.4;
    float weight = smoothstep(0.2, 0.8, a - k);
    result += strokes * (i == 0 ? 1.0 - weight : weight);
  }
  return result;
}
void main() {
  vec2 uv = vPos.xz * 0.5 + 0.5;
  vec4 s = texture(uSurface, uv);
  vec2 nxz = s.xy;
  vec3 n = normalize(vec3(nxz.x, sqrt(max(0.02, 1.0 - dot(nxz, nxz))), nxz.y));
  float h = vPos.y / uHeightScale;

  // fine structure the mesh is too coarse for
  float strokes = hachures(vPos.xz, nxz + 1e-4);
  float steep = 1.0 - n.y;

  float rock = smoothstep(0.27, 0.40, steep + (strokes - 0.5) * 0.34) * smoothstep(0.10, 0.30, h);
  vec3 snow = vec3(0.955, 0.975, 1.0);
  vec3 stone = mix(vec3(0.24, 0.29, 0.40), vec3(0.42, 0.46, 0.56), strokes);
  vec3 albedo = mix(snow, stone, rock * mix(0.92, 0.72, uMap));

  // groomed runs
  vec2 mask = texture(uRunMask, uv).rg;
  albedo = mix(albedo, snow, mask.g * 0.85);

  vec3 sun = sunDirection();
  float horizon = s.z * 1.5707963;
  float lit = smoothstep(horizon - 0.035, horizon + 0.05, uSun + 0.012);
  float facing = dot(n, sun);
  float lambert = max(facing, 0.0);
  float wrap = max(facing * 0.6 + 0.4, 0.0);
  float occ = mix(0.35, 1.0, s.w * s.w);

  // low sun: normalise the grazing light so the first rays glow instead of being grey
  float gain = mix(2.3, 1.05, smoothstep(0.05, 0.75, uSun));
  vec3 colour = albedo * (skyColour() * occ * (0.62 + 0.38 * n.y) + sunColour() * lambert * lit * gain * 0.80);
  colour += albedo * sunColour() * 0.07 * wrap * smoothstep(0.0, 0.3, uSun);

  // trail map look: relief shading in glacier blue with contour lines
  float relief = clamp(0.5 + 0.62 * dot(n - vec3(0.0, 1.0, 0.0), vec3(uSunDir.x, 0.25, uSunDir.y)) * 1.35, 0.0, 1.0);
  vec3 mapSnow = mix(vec3(0.46, 0.63, 0.84), vec3(0.985, 0.992, 1.0), smoothstep(0.10, 0.62, relief));
  mapSnow = mix(mapSnow, mix(vec3(0.25, 0.36, 0.55), vec3(0.62, 0.71, 0.84), relief + (strokes - 0.5) * 0.5), rock * (1.0 - mask.g) * 0.85);
  mapSnow *= mix(0.82, 1.0, s.w);
  float level = h * 36.0;
  float width = fwidth(level);
  float line = 1.0 - smoothstep(width * 0.6, width * 1.5, abs(fract(level - 0.5) - 0.5));
  float major = 1.0 - smoothstep(width * 0.9, width * 2.1, abs(fract(level / 6.0 - 0.5) - 0.5) * 6.0);
  float contour = max(line * 0.30, major * 0.60) * step(0.4, level) * (1.0 - smoothstep(0.28, 0.7, width));
  mapSnow = mix(mapSnow, vec3(0.20, 0.42, 0.70), contour * (1.0 - mask.g * 0.75));
  colour = mix(colour, mapSnow, uMap);

  // the runs themselves
  vec2 info = texture(uRunIds, uv).rg;
  int id = int(info.r * 255.0 / 28.0 + 0.5) - 1;
  if (id >= 0 && id < 8) {
    vec3 run = uRunColours[id];
    float visible = 1.0 - smoothstep(uDrawn - 0.015, uDrawn + 0.005, info.g * 0.985);
    float chosen = float(abs(uSelected - float(id)) < 0.5);
    float dim = uSelected < -0.5 ? 1.0 : mix(0.55, 1.0, chosen);
    float runner = chosen * exp(-pow((info.g - uPulse) * 16.0, 2.0));
    vec3 ink = mix(run, vec3(1.0), runner * 0.85);
    ink *= mix(0.75 + 0.35 * lambert * lit, 1.0, max(uMap, 0.4));
    float strength = smoothstep(0.30, 0.62, mask.r + chosen * 0.12) * visible * dim;
    colour = mix(colour, ink, strength);
  }

  colour = mix(colour, colour * vec3(0.16, 0.22, 0.42), uNight);

  float fog = smoothstep(uFogRange.x, uFogRange.y, vDist) * (1.0 - 0.55 * h);
  colour = mix(colour, uFog, fog);

  // melt into the page behind the canvas at the far rim of the map
  vec2 rim = smoothstep(vec2(1.0), vec2(0.86), abs(vPos.xz));
  float alpha = rim.x * mix(rim.y, 1.0, step(0.0, vPos.z) * (1.0 - uMap));
  fragColour = vec4(colour * alpha, alpha);
}`

// Trees, houses, pylons, skiers: small flat-shaded meshes, drawn with instancing
export const propVertex = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in float aPart;      // 0 = main colour, 1 = snow, 2 = accent
layout(location = 3) in vec4 iPlace;      // xyz, turn
layout(location = 4) in vec3 iScale;
layout(location = 5) in vec3 iColour;
layout(location = 6) in vec3 iAccent;
layout(location = 7) in vec2 iLight;      // horizon, occlusion at the foot of the prop
uniform mat4 uViewProj;
uniform vec3 uEye;
uniform vec3 uFog;
uniform vec2 uFogRange;
uniform float uNight;
uniform float uGrow;
out vec3 vColour;
${LIGHT}
void main() {
  float c = cos(iPlace.w), s = sin(iPlace.w);
  vec3 local = aPos * iScale * uGrow;
  vec3 world = vec3(local.x * c + local.z * s, local.y, -local.x * s + local.z * c) + iPlace.xyz;
  vec3 n = normalize(aNormal / iScale);
  n = vec3(n.x * c + n.z * s, n.y, -n.x * s + n.z * c);
  vec3 albedo = aPart < 0.5 ? iColour : (aPart < 1.5 ? vec3(0.955, 0.975, 1.0) : iAccent);
  float lit = smoothstep(iLight.x - 0.05, iLight.x + 0.06, uSun + 0.02);
  float lambert = max(dot(n, sunDirection()), 0.0);
  float gain = mix(2.0, 1.05, smoothstep(0.05, 0.75, uSun));
  vec3 colour = albedo * (skyColour() * (0.62 + 0.38 * n.y) * iLight.y + sunColour() * lambert * lit * gain * 0.8);
  colour = mix(colour, albedo * (0.70 + 0.30 * max(dot(n, normalize(vec3(uSunDir.x, 0.9, uSunDir.y))), 0.0)), uMap);
  vec3 dark = colour * vec3(0.16, 0.22, 0.42);
  // at night the accent parts (windows) glow
  if (aPart > 1.5) dark = iAccent * 1.05;
  colour = mix(colour, dark, uNight);
  float fog = smoothstep(uFogRange.x, uFogRange.y, distance(world, uEye)) * 0.9;
  vColour = mix(colour, uFog, fog);
  gl_Position = uViewProj * vec4(world, 1.0);
}`

export const propFragment = `#version 300 es
precision mediump float;
in vec3 vColour;
out vec4 fragColour;
void main() { fragColour = vec4(vColour, 1.0); }`

// Snowfall inside the scene. Positions come from the vertex index, nothing is uploaded per frame.
export const snowVertex = `#version 300 es
precision highp float;
uniform mat4 uViewProj;
uniform vec3 uEye;
uniform vec3 uCentre;
uniform float uTime;
uniform float uPixels;
out float vAlpha;
float hash(float n) { return fract(sin(n * 127.1) * 43758.5453); }
void main() {
  float id = float(gl_VertexID);
  vec3 seed = vec3(hash(id), hash(id + 0.37), hash(id + 0.71));
  float fall = 0.035 + seed.x * 0.035;
  vec3 p = seed;
  p.y = fract(seed.y - uTime * fall);
  p.x = fract(seed.x + uTime * 0.012 + 0.010 * sin(uTime * (0.6 + seed.z) + id));
  vec3 world = uCentre + (p - vec3(0.5, 0.35, 0.5)) * vec3(2.2, 1.3, 2.2);
  gl_Position = uViewProj * vec4(world, 1.0);
  float d = distance(world, uEye);
  gl_PointSize = clamp((0.0022 + 0.0030 * seed.z) * uPixels / max(d, 0.35), 1.0, 9.0);
  vAlpha = smoothstep(0.25, 0.6, d) * smoothstep(0.0, 0.08, p.y) * smoothstep(1.0, 0.9, p.y) * (0.35 + 0.55 * seed.z);
}`

export const snowFragment = `#version 300 es
precision mediump float;
in float vAlpha;
out vec4 fragColour;
void main() {
  float a = smoothstep(0.5, 0.15, length(gl_PointCoord - 0.5)) * vAlpha;
  fragColour = vec4(vec3(a), a);
}`
