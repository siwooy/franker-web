/**
 * Decode a picture once and write it back out at the sizes asked for.
 *
 * Shared by the image worker and its main-thread fallback, so it imports
 * nothing and touches no DOM: `createImageBitmap` decodes (and turns the
 * picture the right way up from its EXIF, which is the default now), an
 * OffscreenCanvas scales, and the canvas encodes. WebP where the browser can
 * write it — about a third smaller than JPEG at the same look — and JPEG where
 * it cannot, which is older Safari.
 */

export type ResizeJob = {
  blob: Blob;
  /** the longest edge of each output */
  edges: number[];
  /** 0 to 1 */
  quality: number;
  /** a picture already near an edge is still rewritten if it is heavier than this */
  maxBytes?: number;
};

export type ResizeResult = {
  width: number;
  height: number;
  /** one per edge; null where the original is already about that size */
  outs: (Blob | null)[];
};

type Surface = { draw: (bmp: ImageBitmap, w: number, h: number) => void; encode: (type: string, q: number) => Promise<Blob | null> };

function surface(w: number, h: number): Surface | null {
  if (typeof OffscreenCanvas !== 'undefined') {
    const c = new OffscreenCanvas(w, h);
    const ctx = c.getContext('2d');
    if (!ctx) return null;
    return {
      draw: (bmp) => {
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(bmp, 0, 0, w, h);
      },
      encode: (type, quality) => c.convertToBlob({ type, quality }).catch(() => null),
    };
  }
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  return {
    draw: (bmp) => {
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(bmp, 0, 0, w, h);
    },
    encode: (type, quality) => new Promise((ok) => c.toBlob(ok, type, quality)),
  };
}

/* a canvas asked for a type it cannot write hands back png instead, silently */
async function encode(s: Surface, quality: number): Promise<Blob | null> {
  const webp = await s.encode('image/webp', quality);
  if (webp && webp.type === 'image/webp') return webp;
  return s.encode('image/jpeg', quality);
}

export async function resize({ blob, edges, quality, maxBytes = Infinity }: ResizeJob): Promise<ResizeResult> {
  const bmp = await createImageBitmap(blob);
  try {
    const { width, height } = bmp;
    const longest = Math.max(width, height) || 1;
    const outs: (Blob | null)[] = [];
    for (const edge of edges) {
      const scale = Math.min(1, edge / longest);
      /* within 15% of the size asked for, and not heavy: re-encoding would cost
         quality and buy nothing */
      if (scale > 0.85 && blob.size <= maxBytes) {
        outs.push(null);
        continue;
      }
      const w = Math.max(1, Math.round(width * scale));
      const h = Math.max(1, Math.round(height * scale));
      const s = surface(w, h);
      if (!s) {
        outs.push(null);
        continue;
      }
      s.draw(bmp, w, h);
      outs.push(await encode(s, quality));
    }
    return { width, height, outs };
  } finally {
    bmp.close();
  }
}
