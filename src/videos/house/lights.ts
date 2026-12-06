// Light presets (bridge/noons machinery). The "sun" is the key light, CAMERA-RELATIVE and frozen per shot (world.ts):
// az = degrees from the camera's forward axis (0 = backlight, +90 = screen right, 180 = behind camera), el = elevation.
// day = ocean surface / hatch daylight, cabin = the sphere's own white lamps, red = emergency lamp, deep = sea floor
// (blue downwelling light). lit/shade/lift are LINEAR multipliers for shade.ts.
type C3 = [number, number, number];
export type LightName = "day" | "golden" | "cabin" | "red" | "deep" | "fog" | "shaft" | "dim" | "dust";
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
  day,
  golden: { ...day, az: 6, el: 7, lit: [1.5, 0.68, 0.24], shade: [0.15, 0.15, 0.3], charTint: [1.0, 0.78, 0.56] },
  cabin: {
    ...day, az: 150, el: 55,
    lit: [1.55, 1.32, 0.98], shade: [0.3, 0.22, 0.3], lift: [0.05, 0.04, 0.08], term: 0.25,
    charTint: [1.0, 0.93, 0.84], charShade: 0.84, fog: "#2a1e18",
  },
  red: {
    ...day, az: 140, el: 42,
    lit: [1.75, 0.42, 0.34], shade: [0.1, 0.06, 0.18], lift: [0.03, 0.01, 0.08], lambert: 0.45, term: 0.18,
    charTint: [1.0, 0.5, 0.46], charShade: 0.72, charGrad: 0.12, bodyGrad: 0.3, sideTint: [0.62, 0.6, 0.95],
    fog: "#1a0608",
  },
  deep: {
    ...day, az: 100, el: 70,
    lit: [0.62, 1.02, 1.28], shade: [0.07, 0.13, 0.25], lift: [0.02, 0.05, 0.1], lambert: 0.4, term: 0.22,
    charTint: [0.78, 0.95, 1.05], charShade: 0.8, sideTint: [0.7, 0.8, 1.0],
    fog: "#0b2a4a",
  },
  fog: {
    ...day, az: 70, el: 38,
    lit: [1.22, 1.22, 1.26], shade: [0.42, 0.43, 0.52], lift: [0.06, 0.07, 0.1], lambert: 0.3, term: 0.25,
    charTint: [0.95, 0.95, 0.98], charShade: 0.86, fog: "#aab0b8",
  },
  shaft: {
    ...day, az: 160, el: 70,
    lit: [1.1, 1.0, 0.85], shade: [0.05, 0.05, 0.1], lift: [0.02, 0.02, 0.05], lambert: 0.45, term: 0.2,
    charTint: [1.0, 0.92, 0.82], charShade: 0.75, fog: "#07080c",
  },
  dim: {
    ...day, az: 150, el: 60,
    lit: [0.62, 0.6, 0.72], shade: [0.05, 0.05, 0.09], lift: [0.02, 0.02, 0.05], lambert: 0.45, term: 0.2,
    charTint: [0.7, 0.7, 0.82], charShade: 0.7, sideTint: [0.7, 0.72, 0.95], fog: "#07080c",
  },
  dust: {
    ...day, az: 120, el: 40,
    lit: [1.45, 1.1, 0.78], shade: [0.24, 0.19, 0.26], lift: [0.05, 0.04, 0.07], lambert: 0.4, term: 0.22,
    charTint: [1.0, 0.88, 0.74], charShade: 0.8, fog: "#8f7d6a",
  },
};

/** world look per light: sky stops (on-screen colours, untoned in world.ts) */
export type WorldLook = { sky: { c: string[]; e: number[] }; bounce: C3; sat: number; cloud: { lit: string; mid: string; shade: string } };
const dayLook: WorldLook = {
  sky: { c: ["#b8d0ec", "#9cbfea", "#6a9fe0", "#4f8cdb", "#3373cc"], e: [0, 3, 8, 16, 40] },
  cloud: { lit: "#fbf8f1", mid: "#e1e5f3", shade: "#c3cbe9" }, bounce: [0, 0, 0], sat: 1.08,
};
export const LOOK: Record<LightName, WorldLook> = {
  day: dayLook, golden: dayLook, cabin: dayLook, red: dayLook,
  fog: { ...dayLook, sky: { c: ["#b9bec4", "#adb3ba", "#9ea5ae", "#8f97a2", "#7f8894"], e: [0, 4, 12, 25, 60] }, sat: 0.95 },
  shaft: { ...dayLook, sky: { c: ["#07080c", "#07080c", "#07080c", "#07080c", "#07080c"], e: [0, 5, 10, 20, 40] } },
  dim: { ...dayLook, sky: { c: ["#07080c", "#07080c", "#07080c", "#07080c", "#07080c"], e: [0, 5, 10, 20, 40] } },
  dust: dayLook,
  deep: { ...dayLook, sky: { c: ["#0b2a4a", "#0e3458", "#134a72", "#1d6290", "#2a80ad"], e: [0, 8, 20, 40, 75] }, sat: 1.1 },
};

// house v2: soft cel shading. Shadows are the same hue ~25-35 % darker on screen (~0.46-0.5 x lit in linear), so every
// preset's shade is raised toward that, and the camera-facing lift is a little stronger.
for (const k of Object.keys(LIGHTS) as LightName[]) {
  const L = LIGHTS[k];
  L.shade = [Math.max(L.shade[0], L.lit[0] * 0.48), Math.max(L.shade[1], L.lit[1] * 0.48), Math.max(L.shade[2], L.lit[2] * 0.5)];
  L.charShade = Math.max(L.charShade, 0.9);
}
for (const k of Object.keys(LOOK) as LightName[]) LOOK[k] = { ...LOOK[k], sat: Math.min(LOOK[k].sat, 0.8) };
