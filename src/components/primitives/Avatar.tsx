import type { CSSProperties, MouseEvent } from 'react';
import type { ID } from '@/data/types';
import { usePicture } from '@/lib/images';
import { clubIni, ini, url } from '@/lib/format';
import { C } from '@/styles/theme';

interface AvatarProps {
  /** shown as a lowercase initial until a picture is set */
  name: string;
  club?: boolean;
  /** key into the file store */
  fileId?: ID;
  size: number;
  /** four-value hand radius; never symmetric */
  radius: string;
  bg?: string;
  border?: string;
  title?: string;
  onClick?: (e: MouseEvent) => void;
  style?: CSSProperties;
}

/** a squarish blob with uneven radii — franker has no circular avatars */
export function Avatar({
  name,
  club = false,
  fileId,
  size,
  radius,
  bg,
  border,
  title,
  onClick,
  style,
}: AvatarProps) {
  /* drawn at 22 to 96 css pixels: a copy a few times that, never the upload.
     Three sizes rather than one per size, so one copy serves every place a
     face appears at about that size. */
  const src = usePicture(fileId, size <= 48 ? 160 : size <= 120 ? 360 : 720);
  const label = club ? clubIni(name) : ini(name);

  return (
    <span
      title={title}
      onClick={onClick}
      style={{
        display: 'grid',
        placeItems: 'center',
        width: size,
        height: size,
        flex: 'none',
        /* A person's initial is #E9E9E9 on this fill. #ADADAD put it at 1.85:1
           and the contributor stack was a row of faint smudges. #606060 reads
           at 5.18:1 and still sits clearly lighter than a club's #444444, so
           person and club avatars stay tellable apart at a glance. */
        background: bg ?? (club ? C.ink : C.soft),
        backgroundImage: url(src),
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        borderRadius: radius,
        border,
        cursor: onClick ? 'pointer' : undefined,
        color: C.page,
        /* 11px floor: the type scale bottoms out at 12px micro, and a 22px
           contributor avatar was rendering its initial at 9px. */
        fontSize: Math.max(11, Math.round(size * 0.42)),
        fontWeight: 800,
        lineHeight: 1,
        userSelect: 'none',
        overflow: 'hidden',
        ...style,
      }}
    >
      {!src && label}
    </span>
  );
}
