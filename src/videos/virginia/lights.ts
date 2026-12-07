// Light presets (bridge/noons machinery). The "sun" is the key light, CAMERA-RELATIVE and frozen per shot (world.ts):
// az = degrees from the camera's forward axis (0 = backlight, +90 = screen right, 180 = behind camera), el = elevation.
// day = ocean surface / hatch daylight, cabin = the sphere's own white lamps, red = emergency lamp, deep = sea floor
// (blue downwelling light). lit/shade/lift are LINEAR multipliers for shade.ts.
type C3 = [number, number, number];
export type LightName = "day" | "night" | "nightw" | "sepia" | "lamp" | "harsh" | "candle" | "snow" | "dusk" | "radio" | "sunrise" | "morning" | "barn" | "dusty" | "spot";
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
  day,                                                                     // Lyon market: crisp spring sun
  night: { ...day, az: 150, el: 40, lit: [1.5, 1.1, 0.62], shade: [0.18, 0.22, 0.44], lift: [0.05, 0.06, 0.14], charTint: [0.98, 0.88, 0.74], charShade: 0.8,
    sideTint: [0.62, 0.7, 1.0], fog: "#1e2742" },
  nightw: { ...day, az: 150, el: 40, lit: [1.55, 1.3, 0.95], shade: [0.34, 0.3, 0.27], lift: [0.06, 0.055, 0.05], charTint: [1.0, 0.92, 0.82], charShade: 0.85,
    sideTint: [1.0, 0.94, 0.86], fog: "#2a241e" },                         // user: Lyon night with no blue at all, warm lamplight on neutral dark                          // lamplit rainy night: warm pools vs cold blue
  sepia: { ...day, az: 40, el: 20, lit: [1.5, 1.3, 1.0], shade: [0.6, 0.52, 0.42], charTint: [1.0, 0.92, 0.8], fog: "#d8c4a0" }, // the memory
  lamp: { ...day, az: 120, el: 45, lit: [1.62, 1.32, 0.92], shade: [0.42, 0.33, 0.3], charTint: [1.0, 0.92, 0.8], fog: "#5a3a28" }, // State Dept lamplight
  harsh: { ...day, az: 160, el: 75, lit: [1.5, 1.52, 1.46], shade: [0.36, 0.42, 0.42], charTint: [0.96, 0.98, 0.96], fog: "#4c5a52" }, // bare white bulb
  candle: { ...day, az: 110, el: 35, lit: [1.68, 1.25, 0.78], shade: [0.42, 0.3, 0.3], charTint: [1.0, 0.9, 0.76], fog: "#6b4a35" }, // cafe / hut fire
  snow: { ...day, az: 60, el: 18, lit: [1.55, 1.48, 1.38], shade: [0.5, 0.6, 0.86], lift: [0.06, 0.08, 0.14], charTint: [0.96, 0.97, 1.0], fog: "#cfe3f2" }, // low cold sun
  dusk: { ...day, az: 40, el: 8, lit: [1.3, 1.2, 1.4], shade: [0.36, 0.42, 0.7], lift: [0.05, 0.06, 0.14], charTint: [0.9, 0.92, 1.04], fog: "#8a9cc4" }, // blue dusk
  radio: { ...day, az: 140, el: 40, lit: [1.3, 1.5, 1.3], shade: [0.3, 0.36, 0.4], charTint: [0.92, 1.0, 0.94], fog: "#2b2f36" },   // dim, dials glowing
  sunrise: { ...day, az: 25, el: 9, lit: [1.68, 1.18, 0.82], shade: [0.42, 0.4, 0.6], charTint: [1.0, 0.88, 0.74], fog: "#f2c49c" },
  morning: { ...day, az: 110, el: 30, lit: [1.64, 1.46, 1.12], shade: [0.48, 0.46, 0.5], charTint: [1.0, 0.96, 0.88], fog: "#dfe8ee" }, // French farm
  barn: { ...day, az: 120, el: 50, lit: [1.6, 1.36, 0.95], shade: [0.42, 0.36, 0.32], charTint: [1.0, 0.93, 0.82], fog: "#8a6a44" },
  dusty: { ...day, az: 100, el: 40, lit: [1.5, 1.36, 1.1], shade: [0.48, 0.42, 0.38], charTint: [1.0, 0.94, 0.86], fog: "#5a3a28" },
  spot: { ...day, az: 175, el: 78, lit: [1.7, 1.56, 1.3], shade: [0.2, 0.22, 0.34], charTint: [1.0, 0.95, 0.88], fog: "#141e33" }, // one spotlight from above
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
  day: { ...dayLook, sky: sk(["#d4e6f0", "#b4d6ec", "#8cc0e4", "#6eaadc", "#5a96d0"]) },
  nightw: { ...dayLook, sky: sk(["#3e3830", "#332e28", "#2a2622", "#221f1c", "#1c1a18"]), sat: 0.9, cloud: { lit: "#6a6058", mid: "#4a443e", shade: "#3a3632" } },
  night: { ...dayLook, sky: sk(["#3a4366", "#2c355a", "#20294a", "#18203e", "#141a2e"]), sat: 0.9 },
  sepia: { ...dayLook, sky: sk(["#ecdcb8", "#e6d4ae", "#dccaa2", "#d2c098", "#c8b68e"]), sat: 0.35 },
  lamp: { ...dayLook, sky: flatSky("#5a3a28") },
  harsh: { ...dayLook, sky: flatSky("#4c5a52"), sat: 0.85 },
  candle: { ...dayLook, sky: sk(["#2a3150", "#232a48", "#1e2440", "#1a2038", "#161b30"]) },
  snow: { ...dayLook, sky: sk(["#e8f1f8", "#d6e8f4", "#bcd8ee", "#a2c6e6", "#88b2dc"]), cloud: { lit: "#ffffff", mid: "#e4ecf6", shade: "#c4d2e6" } },
  dusk: { ...dayLook, sky: sk(["#e8b49a", "#b49ab4", "#7d86b0", "#4e5c8e", "#2e3a66"], [0, 3, 9, 22, 55]), cloud: { lit: "#f2c4b0", mid: "#a89ab8", shade: "#6e7098" } },
  radio: { ...dayLook, sky: flatSky("#2b2f36") },
  sunrise: { ...dayLook, sky: sk(["#ffcf9a", "#f8c49a", "#e9b9a2", "#a9bcd6", "#7f9fc8"], [0, 3, 9, 22, 55]), cloud: { lit: "#ffe3b8", mid: "#f2c49c", shade: "#c99a94" } },
  morning: { ...dayLook, sky: sk(["#e8f0f2", "#cde2ee", "#b0d2ea", "#94c0e2", "#7cb0dc"]) },
  barn: { ...dayLook, sky: flatSky("#8a6a44") },
  dusty: { ...dayLook, sky: flatSky("#5a3a28"), sat: 0.75 },
  spot: { ...dayLook, sky: flatSky("#141e33") },
};
// house v2: soft cel shading. Shadows are the same hue ~25-35 % darker on screen (~0.46-0.5 x lit in linear), so every
// preset's shade is raised toward that, and the camera-facing lift is a little stronger.
for (const k of Object.keys(LIGHTS) as LightName[]) {
  if (k === "night" || k === "nightw" || k === "spot") continue; // the night keeps its indigo shadows (lantern pools vs cool blue)
  const L = LIGHTS[k];
  L.shade = [Math.max(L.shade[0], L.lit[0] * 0.48), Math.max(L.shade[1], L.lit[1] * 0.48), Math.max(L.shade[2], L.lit[2] * 0.5)];
  L.charShade = Math.max(L.charShade, 0.9);
}
for (const k of Object.keys(LOOK) as LightName[]) LOOK[k] = { ...LOOK[k], sat: Math.min(LOOK[k].sat, 0.95) };
