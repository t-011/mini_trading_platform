"use client";

import { useState } from "react";
import { AsciiCanvas } from "@/components/ascii/ascii-canvas";
import { createWaveScene } from "@/components/ascii/scenes";

export function WaveAscii({ className }: { className?: string }) {
  const [scene] = useState(createWaveScene);
  return <AsciiCanvas scene={scene} className={className} fontSize={11} fps={24} />;
}
