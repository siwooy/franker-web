import type { CSSProperties } from 'react';
import { splitMentions } from '@/lib/mentions';
import { Hover } from '@/lib/hover';
import { useFranker } from '@/state/store';
import { C, EASE } from '@/styles/theme';

/**
 * Written text, with @mentions as doors.
 *
 * Everything else about the run is left alone — the same `pre-wrap`, the same
 * size, the same colour — because a mention should read as part of the
 * sentence and not as a widget dropped into it. It is bold and it is a link,
 * which is the whole treatment.
 */
export function RichText({ text, style }: { text: string; style?: CSSProperties }) {
  const { data, actions } = useFranker();
  const parts = splitMentions(data, text);

  return (
    <span style={style}>
      {parts.map((part, i) =>
        part.personId || part.clubId ? (
          <Hover
            key={i}
            as="button"
            type="button"
            onClick={(e: React.MouseEvent) => {
              e.stopPropagation();
              actions.openProfile((part.personId || part.clubId)!, !part.personId);
            }}
            style={{
              border: 'none',
              background: 'none',
              padding: 0,
              margin: 0,
              font: 'inherit',
              fontWeight: 800,
              color: C.ink,
              cursor: 'pointer',
              transition: `color .35s ${EASE.scribble}`,
            }}
            hoverStyle={{ color: C.soft }}
          >
            {part.text}
          </Hover>
        ) : (
          <span key={i}>{part.text}</span>
        ),
      )}
    </span>
  );
}
