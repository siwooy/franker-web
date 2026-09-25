import { useRef, useState, type MouseEvent } from 'react';
import { Icon } from '@/components/icons/Icon';
import { useNear } from '@/lib/images';
import { Avatar } from '@/components/primitives/Avatar';
import type { Post } from '@/data/types';
import { since } from '@/lib/format';
import { embedOf, homePath, hostOf, usePreview, type Embed } from '@/lib/links';
import { routeOf } from '@/lib/route';
import { clubById, personById, useFranker } from '@/state/store';
import { PhotoFill } from './Media';
import { CURVE } from '@/lib/motion';
import { C } from '@/styles/theme';

/**
 * A link, shown as what it points at.
 *
 * YouTube, Vimeo and Spotify play right here: a video shows its still with a
 * play button and becomes the player when tapped (loading a video player for
 * every link in a feed would cost more than the whole feed), a Spotify link
 * is its own small player. Anything else is a card — the page's picture, its
 * site, its title and a line of its description — and the whole card opens
 * the page. Until the details arrive, and for a page that has none, it is the
 * plain row the composer has always drawn: an icon, the site, the link.
 *
 * `inset` is the version for inside a chat bubble: smaller, and without the
 * description.
 */
export function LinkCard({ url, inset = false }: { url: string; inset?: boolean }) {
  const { data } = useFranker();
  const box = useRef<HTMLDivElement>(null);
  /* a link into franker is shown as the thing itself — the post, the person,
     the club — from what is already loaded, with nothing to fetch */
  const path = homePath(url);
  const route = path ? routeOf(path, data) : null;
  const quoted = route?.screen === 'post' ? data.posts.find((p) => p.id === route.openPost) : undefined;
  const who = route?.screen === 'profile' ? route : null;
  const near = useNear(box);
  const embed = path ? null : embedOf(url);
  const preview = usePreview(path ? undefined : url, near);
  const stop = (e: MouseEvent) => e.stopPropagation();

  if (quoted) return <QuotedPost post={quoted} inset={inset} />;
  if (who?.profileOf) return <Someone id={who.profileOf} club={who.profileKind === 'club'} inset={inset} />;

  return (
    <div ref={box} onClick={stop} style={{ minWidth: 0 }}>
      {embed ? (
        <Player embed={embed} url={url} title={preview?.title} image={preview?.image} inset={inset} active={near} />
      ) : preview ? (
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer nofollow"
          style={{
            display: 'block',
            color: C.ink,
            textDecoration: 'none',
            border: `1.5px solid ${C.quiet}`,
            borderRadius: '15px 11px 14px 12px',
            overflow: 'hidden',
            background: C.tint2,
          }}
        >
          {preview.image && <Still src={preview.image} ratio={inset ? 1.91 : 1.91} max={inset ? 130 : 230} />}
          <div style={{ padding: inset ? '9px 11px 10px' : '11px 14px 13px', display: 'grid', gap: 3 }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: C.quietText }}>{preview.site || hostOf(url)}</div>
            {!!preview.title && (
              <div
                style={{
                  fontSize: inset ? 13.5 : 15,
                  fontWeight: 800,
                  lineHeight: 1.3,
                  display: '-webkit-box',
                  WebkitLineClamp: 2,
                  WebkitBoxOrient: 'vertical',
                  overflow: 'hidden',
                }}
              >
                {preview.title}
              </div>
            )}
            {!inset && !!preview.description && (
              <div
                style={{
                  fontSize: 13.5,
                  color: C.soft,
                  lineHeight: 1.4,
                  display: '-webkit-box',
                  WebkitLineClamp: 2,
                  WebkitBoxOrient: 'vertical',
                  overflow: 'hidden',
                }}
              >
                {preview.description}
              </div>
            )}
          </div>
        </a>
      ) : (
        <Plain url={url} inset={inset} waiting={preview === undefined && near} />
      )}
    </div>
  );
}

/** the row a link has always been, and what it stays when a page has nothing to show */
function Plain({ url, inset, waiting }: { url: string; inset: boolean; waiting: boolean }) {
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer nofollow"
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 12,
        minHeight: 44,
        border: `1.5px solid ${C.quiet}`,
        borderRadius: '15px 11px 14px 12px',
        padding: inset ? '9px 11px' : '12px 14px',
        background: C.tint2,
        color: C.ink,
        textDecoration: 'none',
        opacity: waiting ? 0.7 : 1,
        transition: `opacity .35s ${CURVE}`,
      }}
    >
      <Icon name="link" size={inset ? 18 : 22} color={C.ink} style={{ flex: 'none' }} />
      <div style={{ minWidth: 0 }}>
        <div style={{ fontSize: inset ? 13 : 15, fontWeight: 800, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
          {hostOf(url)}
        </div>
        <div style={{ fontSize: 12.5, color: C.quietText, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
          {url.replace(/^https?:\/\//, '')}
        </div>
      </div>
    </a>
  );
}

/** a picture from somebody else's site: fades up when it arrives, gone if it never does */
function Still({ src, ratio, max }: { src: string; ratio: number; max: number }) {
  const [state, setState] = useState<'wait' | 'ok' | 'gone'>('wait');
  if (state === 'gone') return null;
  return (
    <div style={{ position: 'relative', aspectRatio: String(ratio), maxHeight: max, width: '100%', background: C.tint1, overflow: 'hidden' }}>
      <img
        src={src}
        alt=""
        decoding="async"
        referrerPolicy="no-referrer"
        onLoad={() => setState('ok')}
        onError={() => setState('gone')}
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          opacity: state === 'ok' ? 1 : 0,
          transition: `opacity .25s ${CURVE}`,
        }}
      />
    </div>
  );
}

function Player({
  embed,
  url,
  title,
  image,
  inset,
  active,
}: {
  embed: Embed;
  url: string;
  title?: string;
  image?: string;
  inset: boolean;
  active: boolean;
}) {
  const [playing, setPlaying] = useState(false);
  const radius = '15px 11px 14px 12px';

  if (embed.kind === 'spotify') {
    /* spotify's own player is small and light: it simply is the card */
    return active ? (
      <iframe
        title={title || 'spotify'}
        src={`https://open.spotify.com/embed/${embed.path}?utm_source=franker`}
        loading="lazy"
        allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
        style={{ display: 'block', width: '100%', height: embed.tall && !inset ? 352 : 152, border: 0, borderRadius: radius }}
      />
    ) : (
      <div style={{ height: embed.tall && !inset ? 352 : 152, borderRadius: radius, background: C.tint2 }} />
    );
  }

  const player =
    embed.kind === 'youtube'
      ? `https://www.youtube-nocookie.com/embed/${embed.id}?autoplay=1&playsinline=1&rel=0${embed.start ? `&start=${embed.start}` : ''}`
      : `https://player.vimeo.com/video/${embed.id}?autoplay=1&dnt=1`;
  const still = embed.kind === 'youtube' ? `https://i.ytimg.com/vi/${embed.id}/hqdefault.jpg` : image;

  return (
    <div
      style={{
        position: 'relative',
        aspectRatio: '16 / 9',
        width: '100%',
        borderRadius: radius,
        overflow: 'hidden',
        background: C.ink,
        border: `1.5px solid ${C.quiet}`,
      }}
    >
      {playing ? (
        <iframe
          title={title || 'video'}
          src={player}
          allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
          allowFullScreen
          style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', border: 0 }}
        />
      ) : (
        <button
          type="button"
          aria-label={title ? `play ${title}` : 'play'}
          onClick={() => setPlaying(true)}
          style={{ position: 'absolute', inset: 0, border: 'none', padding: 0, background: 'none', cursor: 'pointer' }}
        >
          {active && still && (
            <img
              src={still}
              alt=""
              decoding="async"
              referrerPolicy="no-referrer"
              style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }}
            />
          )}
          {/* the title over the still, for the moment before it plays */}
          {!!title && (
            <span
              style={{
                position: 'absolute',
                left: 0,
                right: 0,
                top: 0,
                padding: inset ? '8px 10px 18px' : '10px 13px 22px',
                background: 'linear-gradient(to bottom, rgba(0,0,0,.6), rgba(0,0,0,0))',
                color: C.page,
                fontSize: inset ? 12.5 : 14,
                fontWeight: 800,
                textAlign: 'left',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              {title}
            </span>
          )}
          <span
            style={{
              position: 'absolute',
              left: '50%',
              top: '50%',
              width: inset ? 46 : 60,
              height: inset ? 46 : 60,
              marginLeft: inset ? -23 : -30,
              marginTop: inset ? -23 : -30,
              display: 'grid',
              placeItems: 'center',
              background: 'rgba(233,233,233,.92)',
              color: C.ink,
              borderRadius: '20px 15px 19px 16px',
            }}
          >
            <Icon name="play" size={inset ? 20 : 26} fill={C.ink} />
          </span>
          <span
            style={{
              position: 'absolute',
              right: 10,
              bottom: 9,
              fontSize: 11.5,
              fontWeight: 800,
              color: C.page,
              padding: '3px 8px',
              borderRadius: '8px 6px 8px 7px',
              background: 'rgba(0,0,0,.55)',
            }}
          >
            {hostOf(url)}
          </span>
        </button>
      )}
    </div>
  );
}

/** a franker post, quoted where its link was pasted */
function QuotedPost({ post: p, inset }: { post: Post; inset: boolean }) {
  const { data, actions } = useFranker();
  const club = clubById(data, p.clubId);
  const author = personById(data, p.personIds[0]);
  const pic = p.items.find((x) => x.kind === 'photo' && x.fileId);
  return (
    <button
      type="button"
      onClick={(e: MouseEvent) => {
        e.stopPropagation();
        actions.openPost(p.id);
      }}
      style={{
        display: 'flex',
        gap: 11,
        width: '100%',
        textAlign: 'left',
        border: `1.5px solid ${C.quiet}`,
        borderRadius: '15px 11px 14px 12px',
        background: C.tint2,
        color: C.ink,
        padding: inset ? '9px 10px' : '11px 13px',
        fontFamily: 'inherit',
        cursor: 'pointer',
      }}
    >
      <span style={{ minWidth: 0, flex: 1, display: 'block' }}>
        <span style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
          <Avatar name={club?.name || ''} club fileId={club?.avatarId} size={20} radius="8px 6px 9px 7px" />
          <span style={{ fontSize: 13.5, fontWeight: 800, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {club?.name || 'a club'}
          </span>
          <span style={{ fontSize: 12.5, color: C.quietText, whiteSpace: 'nowrap' }}>
            {author ? `${author.name} · ` : ''}
            {since(p.createdAt)}
          </span>
        </span>
        {!!p.text && (
          <span
            style={{
              marginTop: 5,
              fontSize: inset ? 13.5 : 14.5,
              lineHeight: 1.4,
              display: '-webkit-box',
              WebkitLineClamp: 3,
              WebkitBoxOrient: 'vertical',
              overflow: 'hidden',
            }}
          >
            {p.text}
          </span>
        )}
      </span>
      {pic && (
        <span
          style={{
            position: 'relative',
            flex: 'none',
            width: inset ? 54 : 70,
            height: inset ? 54 : 70,
            borderRadius: '12px 9px 11px 10px',
            overflow: 'hidden',
          }}
        >
          <PhotoFill fileId={pic.fileId} />
        </span>
      )}
    </button>
  );
}

/** a person or a club, where a link to their page was pasted */
function Someone({ id, club, inset }: { id: string; club: boolean; inset: boolean }) {
  const { data, actions } = useFranker();
  const c = club ? clubById(data, id) : undefined;
  const p = club ? undefined : personById(data, id);
  const name = c?.name || p?.name || '';
  const handle = c?.handle || p?.handle || '';
  return (
    <button
      type="button"
      onClick={(e: MouseEvent) => {
        e.stopPropagation();
        actions.openProfile(id, club);
      }}
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 11,
        width: '100%',
        minHeight: 44,
        textAlign: 'left',
        border: `1.5px solid ${C.quiet}`,
        borderRadius: '15px 11px 14px 12px',
        background: C.tint2,
        color: C.ink,
        padding: inset ? '8px 10px' : '10px 13px',
        fontFamily: 'inherit',
        cursor: 'pointer',
      }}
    >
      <Avatar name={name} club={club} fileId={c?.avatarId || p?.avatarId} size={inset ? 30 : 36} radius="12px 9px 13px 10px" />
      <span style={{ minWidth: 0 }}>
        <span style={{ display: 'block', fontSize: 14.5, fontWeight: 800 }}>{name}</span>
        <span style={{ display: 'block', fontSize: 12.5, color: C.quietText }}>
          {handle}
          {club ? ` · ${c?.memberIds.length || 0} members` : p?.role ? ` · ${p.role}` : ''}
        </span>
      </span>
    </button>
  );
}
