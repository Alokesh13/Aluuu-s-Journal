import { useEffect, useRef, useState } from "react";

const MAX_EDGE = 800;
const QUALITY = 0.6;
/** Roughly eighty screens: past this the browser starts refusing storage. */
const BUDGET = 3_200_000;

export interface Shots {
  before?: string;
  after?: string;
  note?: string;
}

/** Shrinks a pasted or dropped picture to something storage can hold. */
export async function readImage(file: File): Promise<string | null> {
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(bitmap, 0, 0, width, height);
    bitmap.close?.();
    return canvas.toDataURL("image/jpeg", QUALITY);
  } catch {
    return null;
  }
}

export const bytesOf = (data: string) => Math.round((data.length * 3) / 4);

/** How many more pictures fit before storage runs out. */
export function shotsRoom(trades: { screenshots?: Shots }[]): number {
  let bytes = 0;
  for (const t of trades) {
    for (const data of Object.values(t.screenshots ?? {})) if (data) bytes += bytesOf(data);
  }
  return Math.max(0, Math.floor((BUDGET - bytes) / 40_000));
}

/** A message that explains itself and then gets out of the way. */
export function useNotice() {
  const [text, setText] = useState<string | null>(null);
  const timer = useRef(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  return {
    text,
    show(message: string) {
      window.clearTimeout(timer.current);
      setText(message);
      timer.current = window.setTimeout(() => setText(null), 7000);
    },
  };
}
