import type { CSSProperties, MouseEvent } from 'react';
import type { ID } from '@/data/types';
import { useFileUrl } from '@/lib/files';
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
  const src = useFileUrl(fileId);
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
        background: bg ?? (club ? C.ink : C.quiet),
        backgroundImage: url(src),
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        borderRadius: radius,
        border,
        cursor: onClick ? 'pointer' : undefined,
        color: C.page,
        fontSize: Math.max(9, Math.round(size * 0.42)),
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
