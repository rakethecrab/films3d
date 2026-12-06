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
import { TOTAL, FLASH_AT, REWIND, SHOTS, layersAt, dofAt, WS, FPS, darkAt } from "./story";

export const HOUSE_FRAMES = TOTAL;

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

/** one word at a time, white heavy sans with a black outline, lower middle, hard swap on each word onset */
const Caption: React.FC = () => {
  const f = useCurrentFrame(), t = f / FPS;
  let i = -1;
  for (let k = 0; k < WS.length; k++) if (t >= WS[k].s - 0.02) i = k;
  if (i < 0 || t > WS[i].e + 0.6) return null;
  const age = t - WS[i].s, pop = age < 0.1 ? 0.86 + 1.4 * age : 1;
  return (
    <AbsoluteFill style={{ justifyContent: "flex-start", alignItems: "center", top: "66.5%" }}>
      <div style={{ fontFamily: "BettyCap", fontSize: 92, color: "#ffffff", WebkitTextStroke: "9px #000000", paintOrder: "stroke fill",
        letterSpacing: 1, transform: `scale(${pop})`, textShadow: "0 5px 0 rgba(0,0,0,0.55)" }}>{WS[i].w}</div>
    </AbsoluteFill>
  );
};
const fontFace = `@font-face { font-family: "BettyCap"; src: url("${staticFile("betty/Inter-ExtraBold.otf")}") format("opentype"); font-weight: 800; }`;
const useFont = () => {
  const [h] = useState(() => delayRender("caption font"));
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const done = () => { setReady(true); continueRender(h); };
    (document as Document & { fonts: FontFaceSet }).fonts.load('800 92px "BettyCap"').then(done, done);
  }, [h]);
  return ready;
};

/** VHS-style rewind: tracking bands rolling up, a grey veil and a big rewind glyph, fading out */
const Rewind: React.FC<{ k: number; n: number }> = ({ k, n }) => {
  const a = 1 - k / n;
  const bands = [0, 1, 2, 3].map((i) => ((i * 0.29 + k * 0.083) % 1) * 100);
  return (
    <AbsoluteFill style={{ opacity: a }}>
      <AbsoluteFill style={{ background: "rgba(40,44,60,0.35)" }} />
      {bands.map((y, i) => <div key={i} style={{ position: "absolute", left: 0, right: 0, top: `${100 - y}%`, height: 26 + 18 * (i % 2), background: "rgba(255,255,255,0.35)" }} />)}
      <div style={{ position: "absolute", top: "12%", width: "100%", textAlign: "center", fontFamily: "BettyCap", fontSize: 150, color: "#ffffff",
        WebkitTextStroke: "10px #000000", paintOrder: "stroke fill" }}>◀◀</div>
    </AbsoluteFill>
  );
};

export const HouseTest: React.FC = () => {
  const f = useCurrentFrame();
  const ready = useFont();
  const dark = darkAt(f);
  const flash = f >= FLASH_AT && f < FLASH_AT + 4 ? [1, 0.75, 0.45, 0.2][f - FLASH_AT] : 0;
  const caps = (getInputProps() as { captions?: boolean }).captions !== false;
  return (
    <AbsoluteFill style={{ background: "#05080c" }}>
      <style>{fontFace}</style>
      {ready && layersAt(f).map((l) => <ShotView key={l.id % 2 ? "odd" : "even"} id={l.id} alpha={l.alpha} x={l.x} blur={l.blur} />)}
      {dark > 0 && <AbsoluteFill style={{ background: "#020203", opacity: dark }} />}
      {flash > 0 && <AbsoluteFill style={{ background: "#ffffff", opacity: flash }} />}
      {f >= REWIND[0] && f < REWIND[1] && <Rewind k={f - REWIND[0]} n={REWIND[1] - REWIND[0]} />}
      {caps && <Caption />}
      <Audio src={staticFile("betty/mix.wav")} />
    </AbsoluteFill>
  );
};
