// "Betty Lou Oliver": ~37 s short in the flat-characters-in-a-3D-toon-world style (bridge/noons pipeline).
// Post chain as the bridge: InkPass -> lens blur pre + main -> bloom -> NEUTRAL tone map -> grade (MSAA 4).
// On top: one-word captions keyed to the narration (words.json) and the final mix.
import React, { useEffect, useMemo, useState } from "react";
import * as THREE from "three";
import { AbsoluteFill, Audio, continueRender, delayRender, getInputProps, staticFile, useCurrentFrame } from "remotion";

/** Headless Chromium fix: the EffectComposer attaches its passes in an effect after Remotion's first advance(),
 *  so that frame is captured empty. Re-advance once the passes are in, then release the frame. */
const Readvance: React.FC = () => {
  const f = useCurrentFrame();
  const { advance } = useThree();
  useEffect(() => {
    const h = delayRender("readvance");
    const r = requestAnimationFrame(() => requestAnimationFrame(() => { advance(performance.now()); continueRender(h); }));
    return () => { cancelAnimationFrame(r); continueRender(h); };
  }, [f, advance]);
  return null;
};
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import { EffectComposer } from "@react-three/postprocessing";
import { BlendFunction, BloomEffect, ToneMappingEffect, ToneMappingMode } from "postprocessing";
import { World } from "./world";
import { InkPass, noInkFallback } from "./ink";
import { LensBlur, GrainEffect } from "./lensblur";
import { GradeEffect, GRADES, GRADE_STRENGTH, gradeFor } from "./grade";
import { TOTAL, SHOTS, layersAt, dofAt, WS, FPS, darkAt, dreamAt } from "./story";

export const WOJTEK_FRAMES = TOTAL;

/** A/B switches for test stills only (Remotion inputProps `{ post: { ink: false, ... } }`); everything is on by default. */
type PostToggles = { ink: boolean; lens: boolean; pre: boolean; bloom: boolean; grade: boolean; grain: boolean };
const toggles = (): PostToggles => ({ ink: true, lens: false, pre: false, bloom: false, grade: true, grain: false, // house v2: no DOF, no bloom
   ...((getInputProps() as { post?: Partial<PostToggles> }).post ?? {}) });

/** Bloom for emissive sources only (depth.md 6.4). Its MIP chain always starts at 540x960 (half of 1080x1920),
 *  whatever the output size, so the glow keeps the same size relative to the frame (e-fold ~30 px at 1080p,
 *  ~1.5 % of the frame height) at 540, 1080 and 1440 widths. ADD blend: HDR-safe (SCREEN darkens values > 1). */
const makeBloom = () => {
  const b = new BloomEffect({ blendFunction: BlendFunction.ADD, intensity: 0.5, luminanceThreshold: 1.0, luminanceSmoothing: 0.2, mipmapBlur: true, levels: 6, radius: 0.6 });
  const mip = b.mipmapBlurPass;
  const setSize = mip.setSize.bind(mip);
  mip.setSize = (w: number, h: number) => setSize(Math.round((1920 * w) / Math.max(h, 1)), 1920);
  return b;
};

const fwd = new THREE.Vector3(), fpt = new THREE.Vector3();


const Inner: React.FC<{ id: number }> = ({ id }) => {
  const f = useCurrentFrame();
  const { camera, scene } = useThree();
  const world = useMemo(() => new World(), []);
  const target = useMemo(() => new THREE.Vector3(), []);
  const on = useMemo(toggles, []);
  const fx = useMemo(() => ({
    ink: new InkPass(scene, camera as THREE.PerspectiveCamera),
    lens: new LensBlur({ maxCoC: 24, nearScale: 1.2 }),
    bloom: makeBloom(),
    tone: new ToneMappingEffect({ mode: ToneMappingMode.NEUTRAL }),
    grade: new GradeEffect(GRADES.day, GRADE_STRENGTH.day),
    grain: new GrainEffect({ amount: 0.025, cellPx: 1.5 }), // film grain, OFF by default (inputProps post.grain): the reference measures no grain and it quadruples the file size
  }), [camera, scene]);
  useEffect(() => () => fx.ink.dispose(), [fx]);
  const post = useMemo(() => (
    <EffectComposer multisampling={(getInputProps() as any).msaa ?? 4}>
      {on.ink ? <primitive object={fx.ink} dispose={null} /> : null}
      {on.lens && on.pre ? <primitive object={fx.lens.pre} dispose={null} /> : null}
      {on.lens ? <primitive object={fx.lens.main} dispose={null} /> : null}
      {on.bloom ? <primitive object={fx.bloom} dispose={null} /> : null}
      <primitive object={fx.tone} dispose={null} />
      {on.grade ? <primitive object={fx.grade} dispose={null} /> : null}
      {on.grain ? <primitive object={fx.grain} dispose={null} /> : null}
    </EffectComposer>
  ), [fx, on]);
  const cam = camera as THREE.PerspectiveCamera;
  target.copy(world.update(id, f, cam, scene));
  noInkFallback(world.root);
  // thin-lens focus: distance along the view axis to the shot's focus point (default: the camera's look target)
  const d = dofAt(f);
  cam.getWorldDirection(fwd);
  if (d.focus) fpt.set(...d.focus); else fpt.copy(target);
  fx.lens.focus = Math.max(0.3, fpt.sub(cam.position).dot(fwd));
  fx.lens.cInf = d.cInf;
  gradeFor(fx.grade, SHOTS[id - 1].light);
  fx.grain.seed = f; // deterministic per frame
  return (
    <>
      <primitive object={world.root} dispose={null} />
      {(getInputProps() as any).nopost ? null : post}
    </>
  );
};

/** test stills only: inputProps `{ post: { dpr: 0.5 } }` forces the WebGL buffer size (R3F clamps dpr to >= 1 by default) */
const dprOverride = () => (getInputProps() as { post?: { dpr?: number } }).post?.dpr;
const ShotView: React.FC<{ id: number; alpha: number; x: number; blur: number }> = ({ id, alpha, x, blur }) => (
  <AbsoluteFill style={{ opacity: alpha, transform: x ? `translateX(${x * 100}%)` : undefined, filter: blur > 0.5 ? `blur(${blur}px)` : undefined }}>
    <ThreeCanvas width={1080} height={1920} {...(dprOverride() ? { dpr: dprOverride() } : {})} shadows gl={{ antialias: false, stencil: false, powerPreference: "high-performance", toneMappingExposure: 1.0 }}
      camera={{ fov: 40, near: 0.2, far: 1500 }}>
      <Inner id={id} />
      <Readvance />
    </ThreeCanvas>
  </AbsoluteFill>
);

/** captions (production doc): 3-4 words at a time, bold white with a black outline, keywords in #FFD25A, kept clear
 *  of the bottom 25 % of the frame */
const KEY = new Set<number>();
(() => {
  const n = (i: number) => (WS[i]?.w ?? "").toLowerCase().replace(/[^a-z']/g, "");
  WS.forEach((_, i) => {
    if (["bear", "bear's", "corporal", "bronze"].includes(n(i))) KEY.add(i);
    if (n(i) === "no" && n(i + 1) === "animals") { KEY.add(i); KEY.add(i + 1); }
    if (n(i) === "private" && n(i + 1) === "wojtek") { KEY.add(i); KEY.add(i + 1); }
    if (n(i) === "all" && n(i + 1) === "day") { KEY.add(i); KEY.add(i + 1); }
  });
})();
const GROUPS: number[][] = (() => {
  const out: number[][] = []; let cur: number[] = [];
  WS.forEach((w, i) => {
    cur.push(i);
    const stop = /[.,:;!?]$/.test(w.w);
    if (cur.length >= 4 || (stop && cur.length >= 2) || /[.!?]$/.test(w.w) || (stop && i + 1 < WS.length && WS[i + 1].s - w.e > 0.45)) { out.push(cur); cur = []; }
  });
  if (cur.length) out.push(cur);
  for (let g = out.length - 1; g > 0; g--) if (out[g].length === 1 && out[g - 1].length <= 4 && !/[.!?]$/.test(WS[out[g - 1][out[g - 1].length - 1]].w)) { out[g - 1].push(...out[g]); out.splice(g, 1); }
  return out;
})();
const Caption: React.FC = () => {
  const f = useCurrentFrame(), t = f / FPS;
  let gi = -1;
  for (let g = 0; g < GROUPS.length; g++) if (t >= WS[GROUPS[g][0]].s - 0.03) gi = g;
  if (gi < 0) return null;
  const G = GROUPS[gi], end = WS[G[G.length - 1]].e;
  const next = GROUPS[gi + 1] ? WS[GROUPS[gi + 1][0]].s - 0.03 : Infinity;
  if (t > Math.min(end + 0.5, next)) return null;
  const age = t - WS[G[0]].s, pop = age < 0.1 ? 0.88 + 1.2 * age : 1;
  return (
    <AbsoluteFill style={{ justifyContent: "flex-start", alignItems: "center", top: "61%" }}>
      <div style={{ fontFamily: "WojCap", fontSize: 84, lineHeight: 1.08, color: "#ffffff", WebkitTextStroke: "10px #000000", paintOrder: "stroke fill", textAlign: "center",
        letterSpacing: 1, width: "88%", transform: `scale(${pop})`, textShadow: "0 5px 0 rgba(0,0,0,0.55)" }}>
        {G.map((i, k) => <span key={i} style={{ color: KEY.has(i) ? "#FFD25A" : "#ffffff" }}>{(k ? " " : "") + WS[i].w.replace(/[,:;]$/, "").toUpperCase()}</span>)}
      </div>
    </AbsoluteFill>
  );
};
const fontFace = `@font-face { font-family: "WojCap"; src: url("${staticFile("wojtek/Inter-ExtraBold.otf")}") format("opentype"); font-weight: 800 900; }`;
const useFont = () => {
  const [h] = useState(() => delayRender("caption font"));
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const done = () => { setReady(true); continueRender(h); };
    const fs = (document as Document & { fonts: FontFaceSet }).fonts;
    Promise.all([fs.load('800 92px "WojCap"'), fs.load('900 92px "WojCap"')]).then(done, done);
  }, [h]);
  return ready;
};

export const WojtekShort: React.FC = () => {
  const f = useCurrentFrame();
  const ready = useFont();
  const dark = darkAt(f);
  const dr = dreamAt(f);
  const caps = (getInputProps() as { captions?: boolean }).captions !== false;
  return (
    <AbsoluteFill style={{ background: "#05080c" }}>
      <style>{fontFace}</style>
      <AbsoluteFill style={dr.tint > 0 ? { filter: `saturate(${(1 - 0.5 * dr.tint).toFixed(3)})`, transform: dr.wob ? `translateX(${dr.wob}px) skewX(${dr.wob * 0.3}deg)` : undefined } : undefined}>
        {ready && layersAt(f).map((l) => <ShotView key={l.id % 2 ? "odd" : "even"} id={l.id} alpha={l.alpha} x={l.x} blur={l.blur} />)}
        {dr.tint > 0 && <AbsoluteFill style={{ background: "#6f93c8", opacity: 0.28 * dr.tint, mixBlendMode: "multiply" }} />}
      </AbsoluteFill>
      {dark > 0 && <AbsoluteFill style={{ background: "#020203", opacity: dark }} />}
      {caps && <Caption />}
      <Audio src={staticFile("wojtek/mix.wav")} />
    </AbsoluteFill>
  );
};
