import React from 'react';
import { Icon } from '../icons/Icon.jsx';
import { Avatar } from '../core/Avatar.jsx';

export function Dropdown({
  value, options = [], onChange, label, groupLabel, avatars = false,
  align = 'bottom', style
}) {
  const [open, setOpen] = React.useState(false);
  const ref = React.useRef(null);
  React.useEffect(() => {
    const onDoc = e => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('click', onDoc, true);
    return () => document.removeEventListener('click', onDoc, true);
  }, []);

  return (
    <div ref={ref} style={{ position: 'relative', display: 'inline-block', ...style }}>
      {label && <span style={{ fontSize: 'var(--text-meta)', fontWeight: 700, color: 'var(--text-muted)', marginRight: 10 }}>{label}</span>}
      <button type="button" onClick={() => setOpen(o => !o)}
        style={{
          display: 'inline-flex', alignItems: 'center', gap: 10,
          border: '1.5px solid ' + (open ? 'var(--border-strong)' : 'var(--border-quiet)'),
          background: 'var(--surface-raised)', color: 'var(--text-strong)',
          fontFamily: 'var(--font-sans)', fontSize: 'var(--text-body-sm)', fontWeight: 800,
          padding: '8px 12px 8px 13px', borderRadius: 'var(--radius-hand-a)', cursor: 'pointer',
          transition: 'border-color var(--dur-hover) var(--ease-scribble)'
        }}>
        {avatars && <Avatar kind="club" name={value || ''} size={20} style={{ fontSize: 10, borderRadius: '8px 6px 9px 7px' }} />}
        {value}
        <Icon name="chevron" size={15} stroke={2.2}
          style={{ transform: 'rotate(' + (open ? 180 : 0) + 'deg)', transition: 'transform var(--dur-hover) var(--ease-scribble)' }} />
      </button>
      {open && (
        <div style={{
          position: 'absolute', zIndex: 20, left: 0, minWidth: 230,
          [align === 'top' ? 'bottom' : 'top']: 'calc(100% + 7px)',
          border: 'var(--outline-menu)', background: 'var(--page)',
          borderRadius: 'var(--radius-hand-md)', padding: 7,
          display: 'flex', flexDirection: 'column', gap: 2
        }}>
          {groupLabel && <div style={{ padding: '7px 10px 5px', fontSize: 'var(--text-micro)', fontWeight: 700, color: 'var(--text-muted)' }}>{groupLabel}</div>}
          {options.map(opt => {
            const selected = opt === value;
            return (
              <button key={opt} type="button"
                onClick={() => { onChange && onChange(opt); setOpen(false); }}
                style={{
                  display: 'flex', alignItems: 'center', gap: 10, textAlign: 'left', border: 'none',
                  background: selected ? 'var(--surface-hover)' : 'none', color: 'var(--text-strong)',
                  fontFamily: 'var(--font-sans)', fontSize: 'var(--text-body-sm)',
                  fontWeight: selected ? 800 : 500, padding: '9px 10px',
                  borderRadius: 'var(--radius-pill)', cursor: 'pointer',
                  transition: 'background .3s var(--ease-scribble)'
                }}
                onMouseEnter={e => { e.currentTarget.style.background = 'var(--tint-4)'; }}
                onMouseLeave={e => { e.currentTarget.style.background = selected ? 'var(--surface-hover)' : 'none'; }}>
                {avatars && <Avatar kind="club" name={opt} size={24} style={{ fontSize: 11, background: 'var(--alpine-grey)' }} />}
                <span style={{ flex: 1 }}>{opt}</span>
                {selected && <Icon name="check" size={16} stroke={2.3} />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
