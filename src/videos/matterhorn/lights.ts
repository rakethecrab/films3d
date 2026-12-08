// Light presets (bridge/noons machinery). The "sun" is the key light, CAMERA-RELATIVE and frozen per shot (world.ts):
// az = degrees from the camera's forward axis (0 = backlight, +90 = screen right, 180 = behind camera), el = elevation.
// day = ocean surface / hatch daylight, cabin = the sphere's own white lamps, red = emergency lamp, deep = sea floor
// (blue downwelling light). lit/shade/lift are LINEAR multipliers for shade.ts.
type C3 = [number, number, number];
export type LightName = "day" | "afternoon" | "grey" | "evening" | "dusk" | "night" | "candle" | "inquiry" | "harbour" | "museum";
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
  day,                                                                                                       // the summit at noon
  afternoon: { ...day, az: 70, el: 22, lit: [1.68, 1.48, 1.24], shade: [0.42, 0.5, 0.86], lift: [0.06, 0.08, 0.16], charTint: [1.0, 0.95, 0.9], sideTint: [0.84, 0.88, 1.0], fog: "#c4d4ec" }, // the face: slanting sun, cold blue shadow
  grey: { ...day, az: 100, el: 40, lit: [1.3, 1.34, 1.42], shade: [0.6, 0.64, 0.78], charTint: [0.96, 0.97, 1.0], fog: "#b4bccc" },           // the sun goes in (shot 8)
  evening: { ...day, az: 40, el: 10, lit: [1.74, 1.3, 0.96], shade: [0.46, 0.44, 0.7], lift: [0.07, 0.06, 0.12], charTint: [1.0, 0.9, 0.82], sideTint: [0.82, 0.82, 1.0], fog: "#e8a878" }, // Zermatt, orange evening
  dusk: { ...day, az: 120, el: 12, lit: [1.3, 1.08, 1.14], shade: [0.42, 0.42, 0.66], lift: [0.06, 0.06, 0.13], charTint: [0.96, 0.9, 0.94], sideTint: [0.8, 0.82, 1.0], fog: "#7a6a94" }, // the lane at dusk: purple, lamps on
  night: { ...day, az: 140, el: 38, lit: [0.98, 1.12, 1.5], shade: [0.3, 0.36, 0.62], lift: [0.05, 0.07, 0.15], charTint: [0.9, 0.95, 1.06], charShade: 0.86, sideTint: [0.7, 0.8, 1.0], fog: "#2a3a64" },
  candle: { ...day, az: 110, el: 30, lit: [1.7, 1.3, 0.86], shade: [0.42, 0.34, 0.34], charTint: [1.0, 0.9, 0.78], fog: "#3a2a20" },          // the hotel room by candlelight
  inquiry: { ...day, az: 120, el: 45, lit: [1.6, 1.5, 1.32], shade: [0.6, 0.56, 0.54], charTint: [1.0, 0.97, 0.92], fog: "#d8d0c0" },       // whitewashed inquiry room
  harbour: { ...day, az: 100, el: 50, lit: [1.38, 1.42, 1.46], shade: [0.62, 0.66, 0.72], charTint: [0.97, 0.97, 1.0], fog: "#9aa8b4" },      // grey port
  museum: { ...day, az: 160, el: 60, lit: [1.8, 1.5, 1.1], shade: [0.3, 0.28, 0.3], lift: [0.03, 0.03, 0.04], charTint: [1.0, 0.94, 0.86], fog: "#1c1f24" }, // a single warm spotlight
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
  day: { ...dayLook, sky: sk(["#eef4fa", "#bcd8f4", "#7cb0ea", "#4a86dc", "#2558bf"], [0, 6, 20, 42, 80]) }, // haze at the horizon -> deep blue overhead
  afternoon: { ...dayLook, sky: sk(["#f6e4d2", "#cddcf0", "#8ab2e8", "#4a80d6", "#2350b4"], [0, 6, 20, 42, 80]), cloud: { lit: "#fff6e8", mid: "#e3e8ef", shade: "#c0cbe2" } },
  grey: { ...dayLook, sky: sk(["#d2d6dc", "#b8bfca", "#9ea8b8", "#86919f", "#6a7486"], [0, 6, 20, 42, 80]), sat: 0.7, cloud: { lit: "#d8dce2", mid: "#b8bec6", shade: "#9aa0aa" } },
  evening: { ...dayLook, sky: sk(["#ffc890", "#F29D4B", "#d88a7a", "#8a6a9a", "#4a3e6e"], [0, 3, 9, 22, 55]), cloud: { lit: "#ffd2a8", mid: "#f2a08f", shade: "#a98fc4" } },
  dusk: { ...dayLook, sky: sk(["#e89a7a", "#b07a92", "#6e5e8e", "#3e3a68", "#1f2048"], [0, 3, 9, 22, 55]), cloud: { lit: "#f6c4a8", mid: "#b49ab8", shade: "#6e7098" } },
  night: { ...dayLook, sky: sk(["#34447a", "#26356a", "#1c2a58", "#152048", "#0f1838"]), sat: 0.9 },
  candle: { ...dayLook, sky: flatSky("#3a2a20") },
  inquiry: { ...dayLook, sky: flatSky("#d8d0c0") },
  harbour: { ...dayLook, sky: sk(["#c4ccd4", "#b0bac4", "#9aa6b2", "#8894a2", "#7a8694"]), sat: 0.75, cloud: { lit: "#e4e8ec", mid: "#c4cad2", shade: "#a4acb6" } },
  museum: { ...dayLook, sky: flatSky("#1c1f24") },
};
// house v2: soft cel shading. Shadows are the same hue ~25-35 % darker on screen (~0.46-0.5 x lit in linear), so every
// preset's shade is raised toward that, and the camera-facing lift is a little stronger.
for (const k of Object.keys(LIGHTS) as LightName[]) {
  if (k === "night" || k === "museum") continue; // the night keeps its indigo shadows (lantern pools vs cool blue)
  const L = LIGHTS[k];
  L.shade = [Math.max(L.shade[0], L.lit[0] * 0.48), Math.max(L.shade[1], L.lit[1] * 0.48), Math.max(L.shade[2], L.lit[2] * 0.5)];
  L.charShade = Math.max(L.charShade, 0.9);
}
for (const k of Object.keys(LOOK) as LightName[]) LOOK[k] = { ...LOOK[k], sat: Math.min(LOOK[k].sat, 0.95) };
