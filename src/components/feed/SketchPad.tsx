import { useEffect, useRef, useState } from 'react';
import { Btn, TextButton } from '@/components/primitives/Controls';
import { putFile } from '@/lib/files';
import { CURVE } from '@/lib/motion';
import { C } from '@/styles/theme';

const W = 760;
const H = 460;

/** a marker pad — the same round-cap stroke the rest of the system is drawn with */
export function SketchPad({
  onSave,
  onCancel,
  leaving = false,
}: {
  onSave: (fileId: string) => void;
  onCancel: () => void;
  /** closing: it plays its way out before it unmounts */
  leaving?: boolean;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const ctx = canvas.current?.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = C.page;
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
  }, []);

  const at = (e: React.PointerEvent) => {
    const rect = canvas.current!.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * W,
      y: ((e.clientY - rect.top) / rect.height) * H,
    };
  };

  const start = (e: React.PointerEvent) => {
    const ctx = canvas.current?.getContext('2d');
    if (!ctx) return;
    drawing.current = true;
    setDirty(true);
    const p = at(e);
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    canvas.current?.setPointerCapture(e.pointerId);
  };

  const move = (e: React.PointerEvent) => {
    if (!drawing.current) return;
    const ctx = canvas.current?.getContext('2d');
    if (!ctx) return;
    const p = at(e);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
  };

  const end = () => {
    drawing.current = false;
  };

  const clear = () => {
    const ctx = canvas.current?.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = C.page;
    ctx.fillRect(0, 0, W, H);
    setDirty(false);
  };

  const save = () => {
    const el = canvas.current;
    if (!el || saving) return;
    setSaving(true);
    el.toBlob((blob) => {
      if (!blob) {
        setSaving(false);
        return;
      }
      putFile(blob, 'post').then(onSave);
    }, 'image/png');
  };

  return (
    <div
      onClick={onCancel}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 75,
        background: 'rgba(68,68,68,.72)',
        backdropFilter: 'blur(5px)',
        display: 'grid',
        placeItems: 'center',
        padding: 28,
        pointerEvents: leaving ? 'none' : undefined,
        animation: leaving ? `frankerFadeOut .24s ${CURVE} both` : `frankerFadeIn .3s ${CURVE} both`,
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          animation: leaving ? `frankerCardOut .22s ${CURVE} both` : `frankerCardIn .35s ${CURVE} both`,
          width: '100%',
          maxWidth: 800,
          background: C.page,
          border: `1.5px solid ${C.ink}`,
          borderRadius: '19px 14px 17px 15px',
          padding: 16,
          display: 'flex',
          flexDirection: 'column',
          gap: 12,
        }}
      >
        <div>
          <div style={{ fontSize: 17, fontWeight: 800 }}>sketch</div>
          <div style={{ fontSize: 13, color: C.quietText, marginTop: 2 }}>
            draw it, then attach it like a photo
          </div>
        </div>

        <canvas
          ref={canvas}
          width={W}
          height={H}
          onPointerDown={start}
          onPointerMove={move}
          onPointerUp={end}
          onPointerLeave={end}
          style={{
            width: '100%',
            height: 'auto',
            aspectRatio: `${W} / ${H}`,
            border: `1.5px solid ${C.quiet}`,
            borderRadius: '16px 12px 15px 13px',
            background: C.page,
            touchAction: 'none',
            cursor: 'crosshair',
            display: 'block',
          }}
        />

        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <TextButton onClick={clear}>clear</TextButton>
          <div style={{ marginLeft: 'auto', display: 'flex', gap: 8 }}>
            <TextButton onClick={onCancel}>cancel</TextButton>
            <Btn onClick={save} disabled={!dirty || saving} size="sm">
              attach sketch
            </Btn>
          </div>
        </div>
      </div>
    </div>
  );
}
