import React from 'react';
import { Icon } from '../icons/Icon.jsx';

export function SearchInput({ placeholder = 'search clubs, logs, people', value, onChange, style }) {
  const [focus, setFocus] = React.useState(false);
  return (
    <label style={{
      display: 'flex', alignItems: 'center', gap: 10,
      border: '1.5px solid ' + (focus ? 'var(--border-strong)' : 'var(--border-quiet)'),
      borderRadius: 'var(--radius-hand-md)', padding: '11px 14px',
      background: 'var(--surface-raised)',
      transition: 'border-color var(--dur-hover) var(--ease-scribble)', ...style
    }}>
      <Icon name="search" size={17} stroke={2} color="var(--alpine-grey)" />
      <input type="text" placeholder={placeholder} value={value}
        onChange={e => onChange && onChange(e.target.value)}
        onFocus={() => setFocus(true)} onBlur={() => setFocus(false)}
        style={{
          border: 'none', outline: 'none', background: 'none', width: '100%',
          fontFamily: 'var(--font-sans)', fontSize: 'var(--text-body-md)', color: 'var(--text-body)'
        }} />
    </label>
  );
}
