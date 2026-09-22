import { useEffect, useRef, useState, type RefObject } from 'react';
import { Avatar } from '@/components/primitives/Avatar';
import { Dropdown } from '@/components/primitives/Dropdown';
import { completeMention, mentionAtCaret, mentionMatches } from '@/lib/mentions';
import { Hover } from '@/lib/hover';
import { useFranker } from '@/state/store';
import { C, EASE } from '@/styles/theme';

/**
 * The list that appears while you are typing an @.
 *
 * It hangs off the field rather than the caret. Following the caret is what
 * instagram does and it needs the field's text measured into a mirror element
 * to find out where the caret actually is on screen — a lot of machinery for a
 * list that is legible anywhere near the box it belongs to.
 *
 * Enter and Tab take the highlighted name, arrows move, Escape gives up and
 * leaves the @ you typed alone. Those four are the whole contract: a mention
 * you started and abandoned is just text, which is what it looks like.
 */
export function useMentions(
  ref: RefObject<HTMLTextAreaElement | HTMLInputElement | null>,
  value: string,
  onChange: (next: string) => void,
) {
  const { data } = useFranker();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [at, setAt] = useState(0);
  const caretAfter = useRef<number | null>(null);

  const people = open ? mentionMatches(data, query) : [];

  /* the caret has to be put back after react rewrites the value, or it jumps
     to the end of the field on every completion */
  useEffect(() => {
    if (caretAfter.current === null) return;
    const el = ref.current;
    const to = caretAfter.current;
    caretAfter.current = null;
    if (el) {
      el.focus();
      el.setSelectionRange(to, to);
    }
  }, [value, ref]);

  const look = () => {
    const el = ref.current;
    if (!el) return;
    const here = mentionAtCaret(el.value, el.selectionStart ?? el.value.length);
    if (!here) {
      setOpen(false);
      return;
    }
    setQuery(here.query);
    setAt(0);
    setOpen(true);
  };

  const take = (handle: string) => {
    const el = ref.current;
    if (!el) return;
    const next = completeMention(el.value, el.selectionStart ?? el.value.length, handle);
    caretAfter.current = next.caret;
    onChange(next.value);
    setOpen(false);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (!open || !people.length) return false;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setAt((i) => (i + 1) % people.length);
      return true;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      setAt((i) => (i - 1 + people.length) % people.length);
      return true;
    }
    if (e.key === 'Enter' || e.key === 'Tab') {
      e.preventDefault();
      take(people[at].handle);
      return true;
    }
    if (e.key === 'Escape') {
      e.preventDefault();
      setOpen(false);
      return true;
    }
    return false;
  };

  const list = (
    <Dropdown
      open={open && people.length > 0}
      onClose={() => setOpen(false)}
      anchorRef={ref}
      align="left"
      width={248}
    >
      {people.map((p, i) => (
        <Hover
          key={p.id}
          as="button"
          type="button"
          /* pointerdown, not click: the field must not lose focus first */
          onPointerDown={(e: React.PointerEvent) => {
            e.preventDefault();
            take(p.handle);
          }}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            width: '100%',
            minHeight: 44,
            textAlign: 'left',
            border: 'none',
            background: i === at ? C.tint4 : 'none',
            color: C.ink,
            fontFamily: 'inherit',
            padding: '7px 9px',
            borderRadius: '11px 8px 10px 9px',
            cursor: 'pointer',
            transition: `background .2s ${EASE.scribble}`,
          }}
          hoverStyle={{ background: C.tint4 }}
        >
          <Avatar
            name={p.name}
            club={p.club}
            fileId={p.avatarId}
            size={30}
            radius={p.club ? '12px 9px 11px 10px' : '11px 8px 12px 9px'}
          />
          <span style={{ minWidth: 0 }}>
            <span
              style={{
                display: 'block',
                fontSize: 14,
                fontWeight: 800,
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              {p.name}
            </span>
            <span style={{ display: 'block', fontSize: 12.5, color: C.quietText }}>{p.handle}</span>
          </span>
        </Hover>
      ))}
    </Dropdown>
  );

  return { list, onKeyDown, look, close: () => setOpen(false) };
}
