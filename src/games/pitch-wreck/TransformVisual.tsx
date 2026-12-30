import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { buildScene, drawVisual, type Scene, type VisualMode } from './transform-canvas';
import type { TransformationModel } from './transformation';
import type { RepairResult } from './types';

const makeCanvas = (width: number, height: number) => {
  const c = document.createElement('canvas');
  c.width = width; c.height = height;
  return c;
};

/** Builds the scene (two spectrograms) once per rescue, after first paint so the page stays responsive. */
export function useScene(result: RepairResult, model: TransformationModel) {
  const [scene, setScene] = useState<Scene>();
  useEffect(() => {
    setScene(undefined);
    const timer = setTimeout(() => setScene(buildScene(result, model, makeCanvas)), 30);
    return () => clearTimeout(timer);
  }, [result, model]);
  return scene;
}

/** One canvas visual drawn at the screen's pixel density. Redraws whenever amount, mode or size changes. */
export function TransformVisual({ scene, mode, amount, width, height, label }: { scene?: Scene; mode: VisualMode; amount: number; width: number; height: number; label: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [dpr, setDpr] = useState(1);
  useLayoutEffect(() => { setDpr(Math.min(3, globalThis.devicePixelRatio || 1)); }, []);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || !scene) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawVisual(mode, ctx, scene, amount, width, height);
  }, [scene, mode, amount, width, height, dpr]);
  return <canvas ref={ref} width={Math.round(width * dpr)} height={Math.round(height * dpr)} role="img" aria-label={label}
    style={{ width: `${width}px`, height: `${height}px`, display: 'block', borderRadius: 12, background: '#070b14' }}/>;
}

/** Renders a 1600 × 900 still of a visual at 2× and downloads it. */
export async function saveVisualPng(scene: Scene, mode: VisualMode, amount: number, fileName: string) {
  const canvas = makeCanvas(3200, 1800), ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('This browser cannot draw images.');
  ctx.scale(2, 2);
  drawVisual(mode, ctx, scene, amount, 1600, 900);
  const png = await new Promise<Blob>((resolve, reject) => canvas.toBlob(b => b ? resolve(b) : reject(new Error('PNG export failed.')), 'image/png'));
  const link = document.createElement('a');
  link.href = URL.createObjectURL(png); link.download = fileName; link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
