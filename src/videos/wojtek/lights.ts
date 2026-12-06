// Light presets (bridge/noons machinery). The "sun" is the key light, CAMERA-RELATIVE and frozen per shot (world.ts):
// az = degrees from the camera's forward axis (0 = backlight, +90 = screen right, 180 = behind camera), el = elevation.
// day = ocean surface / hatch daylight, cabin = the sphere's own white lamps, red = emergency lamp, deep = sea floor
// (blue downwelling light). lit/shade/lift are LINEAR multipliers for shade.ts.
type C3 = [number, number, number];
export type LightName = "day" | "golden" | "tent" | "night" | "morning" | "dream" | "smoke" | "badge" | "zoo" | "zoosun" | "sunset";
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
  day,                                                                     // harbour / camp: crisp midday sun
  golden: { ...day, az: 40, el: 16, lit: [1.62, 1.18, 0.78], shade: [0.42, 0.34, 0.4], charTint: [1.0, 0.9, 0.78], fog: "#e8c89a" }, // Iran road, late afternoon
  tent: { ...day, az: 130, el: 55, lit: [1.6, 1.36, 1.0], shade: [0.5, 0.4, 0.34], charTint: [1.0, 0.94, 0.84], fog: "#d9c49a" },   // sun through canvas / desk lamp
  night: { ...day, az: 150, el: 40, lit: [1.5, 1.0, 0.55], shade: [0.16, 0.2, 0.42], lift: [0.04, 0.05, 0.12], charTint: [0.95, 0.82, 0.7], charShade: 0.8,
    sideTint: [0.6, 0.66, 1.0], fog: "#1e2a4a" },                          // indigo night with warm lantern pools
  morning: { ...day, az: 120, el: 30, lit: [1.62, 1.4, 1.05], shade: [0.46, 0.42, 0.46], charTint: [1.0, 0.95, 0.86], fog: "#e9e0cc" },
  dream: { ...day, lit: [1.0, 1.18, 1.45], shade: [0.42, 0.5, 0.66], charTint: [0.86, 0.92, 1.05], fog: "#9fb6cf" }, // the imagined dock
  smoke: { ...day, az: 10, el: 22, lit: [1.5, 1.08, 0.74], shade: [0.4, 0.36, 0.38], charTint: [1.0, 0.88, 0.76], fog: "#a79583" }, // hazy backlight
  badge: { ...day, az: 160, el: 70, lit: [1.5, 1.4, 1.2], shade: [0.5, 0.48, 0.45], fog: "#1f3b2d" },
  zoo: { ...day, az: 90, el: 60, lit: [1.18, 1.2, 1.24], shade: [0.6, 0.62, 0.68], lift: [0.06, 0.07, 0.08], charTint: [0.94, 0.95, 0.98], fog: "#c9ced3" },
  zoosun: { ...day, az: 70, el: 30, lit: [1.6, 1.4, 1.1], shade: [0.55, 0.52, 0.56], charTint: [1.0, 0.95, 0.88], fog: "#d6d2c8" },
  sunset: { ...day, az: 15, el: 9, lit: [1.62, 1.02, 0.55], shade: [0.36, 0.3, 0.42], charTint: [1.0, 0.82, 0.62], fog: "#f2c27b" },
};

/** world look per light: sky stops (on-screen colours, untoned in world.ts) */
export type WorldLook = { sky: { c: string[]; e: number[] }; bounce: C3; sat: number; cloud: { lit: string; mid: string; shade: string } };
const dayLook: WorldLook = {
  sky: { c: ["#b8d0ec", "#9cbfea", "#6a9fe0", "#4f8cdb", "#3373cc"], e: [0, 3, 8, 16, 40] },
  cloud: { lit: "#fbf8f1", mid: "#e1e5f3", shade: "#c3cbe9" }, bounce: [0, 0, 0], sat: 1.08,
};
const sk = (c: string[], e = [0, 4, 12, 25, 60]) => ({ c, e });
export const LOOK: Record<LightName, WorldLook> = {
  day: { ...dayLook, sky: sk(["#c9e2f2", "#a9cfec", "#7db7e0", "#5fa3d8", "#4a8fcc"]) },
  golden: { ...dayLook, sky: sk(["#f3d9a8", "#e9dcc0", "#cfe0ea", "#bfd9ea", "#a7c8e0"]), cloud: { lit: "#fff3dc", mid: "#f1dcc0", shade: "#d9c3b0" } },
  tent: { ...dayLook, sky: sk(["#dce8ee", "#d4e3ec", "#c4dbe9", "#b4d2e6", "#a2c6e2"]) },
  night: { ...dayLook, sky: sk(["#2d3a5e", "#25325a", "#1e2a4a", "#18223e", "#121a32"]), sat: 0.9 },
  morning: { ...dayLook, sky: sk(["#f4e6c8", "#e6e2d0", "#cfe0ea", "#b8d4ea", "#a0c4e4"]) },
  dream: { ...dayLook, sky: sk(["#b9c9da", "#a9bdd3", "#97b0cb", "#86a2c2", "#7894b8"]), sat: 0.6 },
  smoke: { ...dayLook, sky: sk(["#c9ad8f", "#b9a08a", "#a79583", "#968a80", "#857f7a"]), cloud: { lit: "#d9c8b6", mid: "#b8aa9c", shade: "#988d84" } },
  badge: { ...dayLook, sky: sk(["#1f3b2d", "#1f3b2d", "#1f3b2d", "#1f3b2d", "#1f3b2d"]) },
  zoo: { ...dayLook, sky: sk(["#d6dade", "#cfd3d8", "#c9ced3", "#c2c8ce", "#bac0c8"]), cloud: { lit: "#eef0f2", mid: "#d9dde2", shade: "#c3c8d0" } },
  zoosun: { ...dayLook, sky: sk(["#e9e0cc", "#dcdcd4", "#cfd6dc", "#c0cfdc", "#b0c6dc"]) },
  sunset: { ...dayLook, sky: sk(["#f6c98a", "#f2c27b", "#e9b98a", "#a9bcd6", "#7f9fc8"], [0, 3, 9, 22, 55]), cloud: { lit: "#ffe3b8", mid: "#f2c49c", shade: "#c99a94" } },
};
// house v2: soft cel shading. Shadows are the same hue ~25-35 % darker on screen (~0.46-0.5 x lit in linear), so every
// preset's shade is raised toward that, and the camera-facing lift is a little stronger.
for (const k of Object.keys(LIGHTS) as LightName[]) {
  if (k === "night") continue; // the night keeps its indigo shadows (lantern pools vs cool blue)
  const L = LIGHTS[k];
  L.shade = [Math.max(L.shade[0], L.lit[0] * 0.48), Math.max(L.shade[1], L.lit[1] * 0.48), Math.max(L.shade[2], L.lit[2] * 0.5)];
  L.charShade = Math.max(L.charShade, 0.9);
}
for (const k of Object.keys(LOOK) as LightName[]) LOOK[k] = { ...LOOK[k], sat: Math.min(LOOK[k].sat, 0.95) };
