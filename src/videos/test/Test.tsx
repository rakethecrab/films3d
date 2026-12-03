import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { ThreeCanvas } from "@remotion/three";
export const Test: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ background: "#333" }}>
      <ThreeCanvas width={1080} height={1920} camera={{ position: [0, 0, 5], fov: 40 }}>
        <ambientLight intensity={1} />
        <mesh rotation={[f / 20, f / 30, 0]}><boxGeometry args={[1, 1, 1]} /><meshStandardMaterial color="red" /></mesh>
      </ThreeCanvas>
    </AbsoluteFill>
  );
};
