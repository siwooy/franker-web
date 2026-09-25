import type { CSSProperties, MouseEvent } from 'react';
import { homePath, splitLinks, shortLink } from '@/lib/links';
import { routeOf } from '@/lib/route';
import { splitMentions } from '@/lib/mentions';
import { Hover } from '@/lib/hover';
import { useFranker } from '@/state/store';
import { C, EASE } from '@/styles/theme';

/**
 * Written text, with @mentions and links as doors.
 *
 * Everything else about the run is left alone — the same `pre-wrap`, the same
 * size, the same colour — because a mention or a link should read as part of
 * the sentence and not as a widget dropped into it. A mention is bold; a link
 * is bold and underlined, shortened to its site and path, and opens in a new
 * tab. Links are found first, so an @ inside one (medium.com/@someone) stays
 * part of the link.
 */
export function RichText({ text, style }: { text: string; style?: CSSProperties }) {
  const { data, actions } = useFranker();

  return (
    <span style={style}>
      {splitLinks(text).map((run, r) =>
        run.href ? (
          <a
            key={`l${r}`}
            href={run.href}
            target="_blank"
            rel="noopener noreferrer nofollow"
            title={run.href}
            onClick={(e: MouseEvent) => {
              e.stopPropagation();
              /* a link into franker opens here, not in another tab */
              const path = homePath(run.href!);
              const to = path ? routeOf(path, data) : null;
              if (!to) return;
              e.preventDefault();
              if (to.screen === 'post' && to.openPost) actions.openPost(to.openPost);
              else if (to.screen === 'profile' && to.profileOf) actions.openProfile(to.profileOf, to.profileKind === 'club');
              else if (to.screen) actions.go(to.screen);
            }}
            style={{
              color: 'inherit',
              fontWeight: 700,
              textDecoration: 'underline',
              textDecorationThickness: '1.5px',
              textUnderlineOffset: '2px',
              wordBreak: 'break-word',
            }}
          >
            {shortLink(run.href)}
          </a>
        ) : (
          splitMentions(data, run.text).map((part, i) =>
            part.personId || part.clubId ? (
              <Hover
                key={`${r}-${i}`}
                as="button"
                type="button"
                onClick={(e: MouseEvent) => {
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
              <span key={`${r}-${i}`}>{part.text}</span>
            ),
          )
        ),
      )}
    </span>
  );
}
