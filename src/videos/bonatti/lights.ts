// Light presets (bridge/noons machinery). The "sun" is the key light, CAMERA-RELATIVE and frozen per shot (world.ts):
// az = degrees from the camera's forward axis (0 = backlight, +90 = screen right, 180 = behind camera), el = elevation.
// day = ocean surface / hatch daylight, cabin = the sphere's own white lamps, red = emergency lamp, deep = sea floor
// (blue downwelling light). lit/shade/lift are LINEAR multipliers for shade.ts.
type C3 = [number, number, number];
export type LightName = "day" | "snow" | "dusk" | "night" | "sunrise" | "overcast" | "court" | "study" | "press" | "flash" | "beach";
export type LightPreset = {
  az: number; el: number;
  lit: C3; shade: C3; lift: C3; lambert: number; sideK: number; term: number;
  charTint: C3; charShade: number; charGrad: number; bodyGrad: number; sideTint: C3;
  blob: C3; actorShadow: boolean;
  fog: string; sunDisc: string;
  sunCol: string; sunI: number; sky: string; ground: string; hemiI: number;
  bias: number; normalBias: number;
};
const day: LightPreset = {
  az: 75, el: 48,
  lit: [1.58, 1.5, 1.33], shade: [0.3, 0.29, 0.36], lift: [0.05, 0.06, 0.11], lambert: 0.35, sideK: 0.84, term: 0.2,
  charTint: [1.0, 0.94, 0.92], charShade: 0.86, charGrad: 0.07, bodyGrad: 0.2, sideTint: [0.92, 0.90, 0.96],
  blob: [0.62, 0.58, 0.58], actorShadow: false,
  fog: "#b8d0ec", sunDisc: "#000000",
  sunCol: "#fff3e0", sunI: 2.8, sky: "#dcecff", ground: "#b49a78", hemiI: 0.55,
  bias: -0.00025, normalBias: 0.015,
};
export const LIGHTS: Record<LightName, LightPreset> = {
  day,                                                                                       // base camp noon
  beach: { ...day, az: 70, el: 55, lit: [1.62, 1.52, 1.3], fog: "#cfe6f4" },                 // split screen: sea level
  snow: { ...day, az: 60, el: 30, lit: [1.58, 1.52, 1.44], shade: [0.5, 0.6, 0.9], lift: [0.06, 0.08, 0.15], charTint: [0.98, 0.98, 1.0], fog: "#cfe0f2" }, // K2 by day
  dusk: { ...day, az: 35, el: 9, lit: [1.66, 1.24, 1.0], shade: [0.42, 0.48, 0.82], lift: [0.06, 0.07, 0.16], charTint: [1.0, 0.9, 0.86], sideTint: [0.8, 0.84, 1.0], fog: "#b8a8c8" }, // K2 at dusk: peach key, blue snow
  night: { ...day, az: 140, el: 38, lit: [0.98, 1.12, 1.5], shade: [0.3, 0.36, 0.62], lift: [0.05, 0.07, 0.15], charTint: [0.9, 0.95, 1.06], charShade: 0.86, sideTint: [0.7, 0.8, 1.0], fog: "#2a3a64" }, // moonlit bivouac
  flash: { ...day, az: 140, el: 38, lit: [1.1, 1.16, 1.36], shade: [0.42, 0.46, 0.62], lift: [0.06, 0.07, 0.12], charTint: [0.94, 0.96, 1.02], fog: "#3a4766" }, // the flashback valve
  sunrise: { ...day, az: 20, el: 8, lit: [1.72, 1.24, 0.9], shade: [0.44, 0.44, 0.7], charTint: [1.0, 0.9, 0.8], fog: "#f2c49c" },
  overcast: { ...day, az: 100, el: 60, lit: [1.42, 1.42, 1.42], shade: [0.66, 0.68, 0.74], charTint: [0.97, 0.97, 0.98], fog: "#aab1ba" }, // 1964 piazza
  court: { ...day, az: 120, el: 40, lit: [1.66, 1.42, 1.08], shade: [0.46, 0.38, 0.34], charTint: [1.0, 0.94, 0.84], fog: "#5B3A29" },
  study: { ...day, az: 110, el: 35, lit: [1.68, 1.36, 0.96], shade: [0.44, 0.36, 0.32], charTint: [1.0, 0.92, 0.8], fog: "#4a3424" },
  press: { ...day, az: 140, el: 55, lit: [1.5, 1.44, 1.3], shade: [0.4, 0.4, 0.44], charTint: [0.98, 0.96, 0.92], fog: "#3a3634" },
};

/** world look per light: sky stops (on-screen colours, untoned in world.ts) */
export type WorldLook = { sky: { c: string[]; e: number[] }; bounce: C3; sat: number; cloud: { lit: string; mid: string; shade: string } };
const dayLook: WorldLook = {
  sky: { c: ["#b8d0ec", "#9cbfea", "#6a9fe0", "#4f8cdb", "#3373cc"], e: [0, 3, 8, 16, 40] },
  cloud: { lit: "#fbf8f1", mid: "#e1e5f3", shade: "#c3cbe9" }, bounce: [0, 0, 0], sat: 1.08,
};
const sk = (c: string[], e = [0, 4, 12, 25, 60]) => ({ c, e });
const flatSky = (c: string) => sk([c, c, c, c, c]);
export const LOOK: Record<LightName, WorldLook> = {
  day: { ...dayLook, sky: sk(["#cfe4f4", "#9cc4ec", "#5f97de", "#3c7ad6", "#2F6FD6"]) },
  beach: { ...dayLook, sky: sk(["#d8eef6", "#b4dcf2", "#86c2ec", "#62a8e2", "#4a92d8"]) },
  snow: { ...dayLook, sky: sk(["#e4eef8", "#c6dcf2", "#98bfe8", "#6e9fdc", "#4f84cc"]), cloud: { lit: "#ffffff", mid: "#e4ecf6", shade: "#c4d2e6" } },
  dusk: { ...dayLook, sky: sk(["#f6b27a", "#e89c86", "#9c8ab4", "#4e5a8e", "#1f2c52"], [0, 3, 9, 22, 55]), cloud: { lit: "#f6c4a8", mid: "#b49ab8", shade: "#6e7098" } },
  night: { ...dayLook, sky: sk(["#34447a", "#26356a", "#1c2a58", "#152048", "#0f1838"]), sat: 0.9 },
  flash: { ...dayLook, sky: sk(["#4a5878", "#3c4a6a", "#2e3a5a", "#24304e", "#1c2642"]), sat: 0.5 },
  sunrise: { ...dayLook, sky: sk(["#ffcf9a", "#f8b48a", "#e9a8a2", "#a9bcd6", "#7f9fc8"], [0, 3, 9, 22, 55]), cloud: { lit: "#ffe3b8", mid: "#f2c49c", shade: "#c99a94" } },
  overcast: { ...dayLook, sky: sk(["#b4bac2", "#a8aeb8", "#9aa1aa", "#8e959e", "#848a94"]), sat: 0.7, cloud: { lit: "#d8dce2", mid: "#b8bec6", shade: "#9aa0aa" } },
  court: { ...dayLook, sky: flatSky("#5B3A29") },
  study: { ...dayLook, sky: flatSky("#4a3424") },
  press: { ...dayLook, sky: flatSky("#3a3634") },
};
// house v2: soft cel shading. Shadows are the same hue ~25-35 % darker on screen (~0.46-0.5 x lit in linear), so every
// preset's shade is raised toward that, and the camera-facing lift is a little stronger.
for (const k of Object.keys(LIGHTS) as LightName[]) {
  if (k === "night" || k === "flash") continue; // the night keeps its indigo shadows (lantern pools vs cool blue)
  const L = LIGHTS[k];
  L.shade = [Math.max(L.shade[0], L.lit[0] * 0.48), Math.max(L.shade[1], L.lit[1] * 0.48), Math.max(L.shade[2], L.lit[2] * 0.5)];
  L.charShade = Math.max(L.charShade, 0.9);
}
for (const k of Object.keys(LOOK) as LightName[]) LOOK[k] = { ...LOOK[k], sat: Math.min(LOOK[k].sat, 0.95) };
