import type { CSSProperties, InputHTMLAttributes, MouseEvent, ReactNode, Ref } from 'react';
import { Hover } from '@/lib/hover';
import { C, EASE, T } from '@/styles/theme';

/** outlined input on a white tint — the only input shape in the system */
export function Field({
  style,
  ...rest
  /* react 19 hands a function component its ref like any other prop; it is
     declared here so the sign-in form can read what the browser filled in */
}: InputHTMLAttributes<HTMLInputElement> & { style?: CSSProperties; ref?: Ref<HTMLInputElement> }) {
  return (
    <input
      {...rest}
      style={{
        flex: 1,
        minWidth: 0,
        border: `1.5px solid ${C.quiet}`,
        borderRadius: '15px 11px 14px 12px',
        background: C.tint2,
        padding: '12px 15px',
        fontFamily: 'inherit',
        fontSize: 15,
        color: C.ink,
        outline: 'none',
        ...style,
      }}
    />
  );
}

type BtnVariant = 'primary' | 'secondary' | 'quiet';

interface BtnProps {
  children: ReactNode;
  onClick?: () => void;
  variant?: BtnVariant;
  disabled?: boolean;
  radius?: string;
  size?: 'sm' | 'md';
  style?: CSSProperties;
  title?: string;
}

/** primary fills, secondary outlines in ink, quiet outlines in alpine grey */
export function Btn({
  children,
  onClick,
  variant = 'primary',
  disabled = false,
  radius = '14px 10px 13px 11px',
  size = 'md',
  style,
  title,
}: BtnProps) {
  const skin: Record<BtnVariant, { style: CSSProperties; hover: CSSProperties }> = {
    primary: {
      style: { border: `2px solid ${C.ink}`, background: C.ink, color: C.page },
      hover: { background: C.page, color: C.ink },
    },
    secondary: {
      style: { border: `1.5px solid ${C.ink}`, background: 'none', color: C.ink },
      hover: { background: C.ink, color: C.page },
    },
    quiet: {
      style: { border: `1.5px solid ${C.quietText}`, background: 'none', color: C.quietText },
      hover: { border: `1.5px solid ${C.ink}`, color: C.ink },
    },
  };

  return (
    <Hover
      as="button"
      type="button"
      title={title}
      disabled={disabled}
      onClick={onClick}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        flex: 'none',
        fontFamily: 'inherit',
        fontSize: size === 'sm' ? 13 : 14,
        fontWeight: 800,
        padding: size === 'sm' ? '8px 13px' : '11px 18px',
        borderRadius: radius,
        cursor: disabled ? 'default' : 'pointer',
        opacity: disabled ? 0.5 : 1,
        transition: T,
        ...skin[variant].style,
        ...style,
      }}
      hoverStyle={disabled ? undefined : skin[variant].hover}
    >
      {children}
    </Hover>
  );
}

/** the dashed plate every empty state uses */
export function EmptyCard({
  title,
  note,
  action,
}: {
  title: string;
  note: string;
  action?: ReactNode;
}) {
  return (
    <div style={{ padding: 22 }}>
      <div
        style={{
          border: `1.5px dashed ${C.quiet}`,
          borderRadius: '16px 12px 15px 13px',
          padding: 26,
          textAlign: 'center',
        }}
      >
        <div style={{ fontSize: 15, fontWeight: 800 }}>{title}</div>
        <div style={{ fontSize: 13, color: C.quietText, marginTop: 4, lineHeight: 1.5 }}>{note}</div>
        {action && (
          <div style={{ marginTop: 14, display: 'flex', justifyContent: 'center' }}>{action}</div>
        )}
      </div>
    </div>
  );
}

/** a form plate: dashed while it is being filled in */
export function FormCard({ children }: { children: ReactNode }) {
  return (
    <div
      style={{
        border: `1.5px dashed ${C.quiet}`,
        borderRadius: '16px 12px 15px 13px',
        padding: 18,
        display: 'flex',
        flexDirection: 'column',
        gap: 10,
        background: 'rgba(255,255,255,.4)',
      }}
    >
      {children}
    </div>
  );
}

export function Label({ children }: { children: ReactNode }) {
  return (
    <div style={{ fontSize: 12, fontWeight: 700, color: C.quietText, paddingLeft: 2 }}>{children}</div>
  );
}

/** the small grey text button used for remove / cancel */
export function TextButton({
  children,
  onClick,
  style,
}: {
  children: ReactNode;
  /** the event is passed through, for the ones sitting inside something clickable */
  onClick?: (e: MouseEvent) => void;
  style?: CSSProperties;
}) {
  return (
    <Hover
      as="button"
      type="button"
      onClick={onClick}
      style={{
        border: 'none',
        background: 'none',
        color: C.quietText,
        fontFamily: 'inherit',
        fontSize: 13,
        fontWeight: 700,
        padding: '4px 6px',
        borderRadius: 8,
        cursor: 'pointer',
        transition: `color .35s ${EASE.scribble}`,
        ...style,
      }}
      hoverStyle={{ color: C.ink }}
    >
      {children}
    </Hover>
  );
}
