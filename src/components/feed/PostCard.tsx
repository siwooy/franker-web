import { useRef, type MouseEvent } from 'react';
import { Dropdown } from '@/components/primitives/Dropdown';
import { RichText } from '@/components/primitives/RichText';
import { useMentions } from '@/components/primitives/MentionBox';
import { Icon } from '@/components/icons/Icon';
import { Avatar } from '@/components/primitives/Avatar';
import { Count } from '@/components/primitives/Count';
import { Reveal } from '@/components/primitives/Reveal';
import type { MediaRef, Post, PostItem } from '@/data/types';
import { downloadFile } from '@/lib/files';
import { bytes, fileKind, names, safeHref, since, stamp } from '@/lib/format';
import { Hover } from '@/lib/hover';
import { clubById, me, personById, useFranker } from '@/state/store';
import { postLink } from '@/lib/route';
import { isMemberOf } from '@/lib/derive';
import { arm, armMedia, closeSlot, pop, useArrival } from '@/lib/motion';
import { C, EASE, T } from '@/styles/theme';
import { KindBadge, PhotoFill, VideoStage } from './Media';
import { LinkCard } from './LinkCard';
import { firstLink } from '@/lib/links';

export function PostCard({ post: p }: { post: Post }) {
  const { data, ui, actions, props, replyRef, vw } = useFranker();
  const detail = ui.screen === 'post';
  /* On a phone the fixed 22px gutters plus a 46px avatar and its gap ate 104px
     of a 390px screen before a word of the post appeared. The type stays at the
     system's sizes; the chrome around it gives way instead. */
  const narrow = vw < 560;
  const pad = narrow ? 12 : 22;
  const av = narrow ? 34 : 46;
  const colGap = narrow ? 9 : 14;
  /* a phone gets one size down on the two big text runs, so more of the post
     is on screen at once. the action row keeps its 44px targets regardless. */
  const bodyText = narrow ? 16 : 17;
  const counts = props.showEngagementCounts !== false;
  const club = clubById(data, p.clubId);
  const clubName = club?.name || 'a club';
  const follows = data.follows.includes(p.clubId);
  const people = p.personIds.map((id) => personById(data, id)).filter(Boolean);
  const media = p.items.filter(isMedia);
  const mediaCount = media.length;
  const mediaHeight = narrow ? (mediaCount > 1 ? 160 : 205) : mediaCount > 1 ? 190 : 240;
  const my = data.meId || '';
  const liked = p.likes.includes(my);
  const boosted = p.boosts.includes(my);
  const saved = data.saved.includes(p.id);
  /* the poster deletes; on a server that is also the only person allowed to */
  const ownPost = !!my && p.personIds[0] === my;
  const you = me(data);
  const menuBtn = useRef<HTMLElement>(null);
  const hatBtn = useRef<HTMLElement>(null);
  const cardRef = useRef<HTMLElement>(null);
  const textRef = useRef<HTMLDivElement>(null);
  /* a post you just wrote arrives as your own words, flying in from the
     composer; one somebody else just wrote opens a slot at the top */
  useArrival(p.id, cardRef, { kind: 'post', text: () => textRef.current });
  const sendReply = () => {
    arm(`comment:${p.id}`, replyRef.current);
    actions.sendReply(p.id);
  };
  const reply = useMentions(replyRef, ui.replyDraft, (next) => actions.setUi({ replyDraft: next }));
  /* the clubs you could speak for, and the one you currently are */
  const myClubs = data.clubs.filter((c) => !c.general && isMemberOf(data, c.id));
  const hat = ui.actingAs ? myClubs.find((c) => c.id === ui.actingAs) : undefined;
  /* the comment this reply answers, when it answers one */
  const answering = ui.replyTo ? p.comments.find((k) => k.id === ui.replyTo) : undefined;
  const answeringWho = answering
    ? (answering.asClubId && clubById(data, answering.asClubId)?.name) ||
      personById(data, answering.personId)?.name ||
      'someone'
    : '';

  const openClub = (e: MouseEvent) => {
    e.stopPropagation();
    actions.openProfile(p.clubId, true);
  };

  const openPost = (e: MouseEvent) => {
    if (detail) return;
    const t = e.target as HTMLElement | null;
    if (t?.closest?.('button, input, textarea, a, video, [data-club-menu], [data-post-menu]')) return;
    actions.openPost(p.id);
  };

  const clubAvatar = (
    <Avatar
      name={clubName}
      club
      fileId={club?.avatarId}
      size={av}
      radius="15px 11px 14px 12px"
      title={clubName}
      onClick={openClub}
    />
  );

  const copyLink = () => {
    navigator.clipboard?.writeText(postLink(p.id)).catch(() => undefined);
    actions.setUi({ postMenu: null });
    actions.flash('link copied');
  };

  const menuActions = [
    { label: `open ${clubName}`, run: () => { actions.setUi({ postMenu: null }); actions.openProfile(p.clubId, true); } },
    {
      label: `${follows ? 'unfollow ' : 'follow '}${clubName}`,
      run: () => { actions.toggleFollow(p.clubId); actions.setUi({ postMenu: null }); },
    },
    { label: 'copy link', run: copyLink },
    { label: saved ? 'remove from saved' : 'save post', run: () => { actions.setUi({ postMenu: null }); actions.toggleSave(p.id); } },
    ...(ownPost
      ? [
          {
            label: 'delete post',
            run: () => {
              actions.setUi({ postMenu: null });
              /* in a list it folds away first; on its own page the page goes */
              if (detail) actions.deletePost(p.id);
              else closeSlot(cardRef.current).then(() => actions.deletePost(p.id));
            },
          },
        ]
      : []),
  ];

  return (
    <Hover
      as="article"
      ref={cardRef}
      onClick={openPost}
      style={{
        display: 'grid',
        gridTemplateColumns: detail ? '1fr' : `${av}px 1fr`,
        gap: colGap,
        padding: `${narrow ? 13 : 22}px ${pad}px`,
        borderBottom: `1px solid ${C.hairline}`,
        overflow: 'hidden',
        cursor: detail ? 'default' : 'pointer',
        transition: `background .35s ${EASE.scribble}`,
      }}
      hoverStyle={detail ? undefined : { background: C.tint1 }}
    >
      <div style={{ display: detail ? 'none' : 'block', position: 'relative', width: av, height: av }}>
        {clubAvatar}
      </div>

      <div style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
          {detail && clubAvatar}
          <div style={{ minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <Hover
                as="button"
                type="button"
                onClick={openClub}
                style={{
                  border: 'none',
                  background: 'none',
                  padding: 0,
                  fontFamily: 'inherit',
                  fontSize: bodyText,
                  fontWeight: 800,
                  color: C.ink,
                  cursor: 'pointer',
                  transition: `color .35s ${EASE.scribble}`,
                }}
                hoverStyle={{ color: C.soft }}
              >
                {clubName}
              </Hover>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  actions.toggleFollow(p.clubId);
                }}
                style={{
                  border: `1.5px solid ${C.ink}`,
                  background: follows ? 'none' : C.ink,
                  color: follows ? C.ink : C.page,
                  fontSize: 12,
                  fontWeight: 800,
                  padding: '4px 10px',
                  borderRadius: '10px 7px 9px 8px',
                  cursor: 'pointer',
                  transition: T,
                }}
              >
                {follows ? 'following' : 'follow'}
              </button>
              <span style={{ fontSize: 14, color: C.quietText }}>·</span>
              <span style={{ fontSize: 14, color: C.quietText }}>{since(p.createdAt)}</span>
            </div>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                actions.toggleContributorsPanel(p.id);
              }}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 7,
                marginTop: 3,
                border: 'none',
                background: 'none',
                padding: 0,
                cursor: 'pointer',
                textAlign: 'left',
                minWidth: 0,
              }}
            >
              <div style={{ display: 'flex', paddingLeft: 7, flex: 'none' }}>
                {people.slice(0, 2).map((who) => (
                  <Avatar
                    key={who!.id}
                    name={who!.name}
                    fileId={who!.avatarId}
                    size={22}
                    radius="9px 7px 10px 8px"
                    border={`2px solid ${C.page}`}
                    style={{ marginLeft: -7 }}
                  />
                ))}
                {people.length > 2 && (
                  <span
                    style={{
                      width: 22,
                      height: 22,
                      marginLeft: -7,
                      flex: 'none',
                      background: ui.openContribs === p.id ? C.ink : C.quiet,
                      color: C.page,
                      border: `2px solid ${C.page}`,
                      borderRadius: '9px 7px 10px 8px',
                      display: 'grid',
                      placeItems: 'center',
                    }}
                  >
                    <Icon name="dots" size={13} dotRadius={2} />
                  </span>
                )}
              </div>
              <span
                style={{
                  fontSize: 13,
                  color: C.soft,
                  minWidth: 0,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {names(people.slice(0, 2).map((x) => x!.name), Math.max(0, people.length - 2))}
              </span>
            </button>

            <Reveal open={ui.openContribs === p.id}>
              <div
                style={{
                  marginTop: 9,
                  border: `1.5px solid ${C.quiet}`,
                  borderRadius: '15px 11px 14px 12px',
                  background: 'rgba(255,255,255,.55)',
                  padding: 7,
                }}
              >
                <div style={{ padding: '7px 10px 6px', fontSize: 12, fontWeight: 700, color: C.quietText }}>
                  everyone who worked on this
                </div>
                {people.map((who) => {
                  const f = data.follows.includes(who!.id);
                  const isMe = who!.id === my;
                  return (
                    <div
                      key={who!.id}
                      style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '7px 10px' }}
                    >
                      <Avatar
                        name={who!.name}
                        fileId={who!.avatarId}
                        size={26}
                        radius="10px 8px 11px 9px"
                        title={who!.name}
                        onClick={(e) => {
                          e.stopPropagation();
                          actions.openProfile(who!.id);
                        }}
                      />
                      <Hover
                        as="button"
                        type="button"
                        onClick={(e: MouseEvent) => {
                          e.stopPropagation();
                          actions.openProfile(who!.id);
                        }}
                        style={{
                          flex: 1,
                          minWidth: 0,
                          textAlign: 'left',
                          border: 'none',
                          background: 'none',
                          padding: 0,
                          fontFamily: 'inherit',
                          fontSize: 14,
                          fontWeight: 700,
                          color: C.ink,
                          cursor: 'pointer',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                          transition: `color .35s ${EASE.scribble}`,
                        }}
                        hoverStyle={{ color: C.soft }}
                      >
                        {who!.name}
                      </Hover>
                      {!isMe && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            actions.toggleFollow(who!.id);
                          }}
                          style={{
                            flex: 'none',
                            border: `1.5px solid ${C.ink}`,
                            background: f ? 'none' : C.ink,
                            color: f ? C.ink : C.page,
                            fontSize: 12,
                            fontWeight: 800,
                            padding: '5px 11px',
                            borderRadius: '10px 7px 9px 8px',
                            cursor: 'pointer',
                            transition: T,
                          }}
                        >
                          {f ? 'following' : 'follow'}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </Reveal>
          </div>

          <div data-post-menu="1" style={{ position: 'relative', marginLeft: 'auto', flex: 'none' }}>
            <Hover
              as="button"
              type="button"
              ref={menuBtn}
              onClick={(e: MouseEvent) => {
                e.stopPropagation();
                actions.togglePostMenu(p.id);
              }}
              style={{
                border: 'none',
                background: ui.postMenu === p.id ? 'rgba(255,255,255,.7)' : 'none',
                color: ui.postMenu === p.id ? C.ink : C.quietText,
                padding: 5,
                borderRadius: '9px 7px 10px 8px',
                cursor: 'pointer',
                transition: T,
              }}
              hoverStyle={{ color: C.ink, background: 'rgba(255,255,255,.7)' }}
            >
              <Icon name="dots" size={18} />
            </Hover>
            <Dropdown
              open={ui.postMenu === p.id}
              onClose={() => actions.setUi({ postMenu: null })}
              anchorRef={menuBtn}
            >
              {menuActions.map((a) => (
                <Hover
                  key={a.label}
                  as="button"
                  type="button"
                  role="menuitem"
                  onClick={(e: MouseEvent) => {
                    e.stopPropagation();
                    a.run();
                  }}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 10,
                    minHeight: 44,
                    textAlign: 'left',
                    border: 'none',
                    background: 'none',
                    color: C.ink,
                    fontFamily: 'inherit',
                    fontSize: 14,
                    fontWeight: 600,
                    padding: '9px 10px',
                    borderRadius: '11px 8px 10px 9px',
                    cursor: 'pointer',
                    transition: `background .3s ${EASE.scribble}`,
                  }}
                  hoverStyle={{ background: C.tint4 }}
                >
                  {a.label}
                </Hover>
              ))}
            </Dropdown>
          </div>
        </div>

        {!!p.text && (
          <div
            ref={textRef}
            style={{
              fontSize: detail ? 19 : bodyText,
              lineHeight: 1.5,
              textWrap: 'pretty',
              whiteSpace: 'pre-wrap',
            }}
          >
            <RichText text={p.text} />
          </div>
        )}

        {/* the first link written in the post, shown as what it points at —
            unless the post already carries a link of its own */}
        {!p.items.some((x) => x.kind === 'link') && !!firstLink(p.text) && <LinkCard url={firstLink(p.text)!} />}

        {p.items.map((it) => {
          if (media.length > 1 && isMedia(it)) {
            return it.id === media[0].id ? <MediaStrip key="strip" post={p} items={media} narrow={narrow} bleed={detail ? 0 : pad} /> : null;
          }
          return <ItemView key={it.id} post={p} it={it} mediaHeight={mediaHeight} />;
        })}

        {detail && (
          <div style={{ fontSize: 14, color: C.quietText, padding: '6px 0 2px' }}>{stamp(p.createdAt)}</div>
        )}

        <div
          style={{
            display: 'flex',
            gap: 4,
            marginTop: 2,
            flexWrap: 'wrap',
            justifyContent: detail ? 'space-between' : 'flex-start',
            borderTop: detail ? '1px solid rgba(173,173,173,.5)' : 'none',
            borderBottom: detail ? '1px solid rgba(173,173,173,.5)' : 'none',
            padding: detail ? '7px 0' : 0,
          }}
        >
          {/* the heart leads: liking is the one thing almost everybody does */}
          <Hover
            as="button"
            type="button"
            onClick={(e: MouseEvent) => {
              e.stopPropagation();
              if (!liked) pop((e.currentTarget as HTMLElement).querySelector('svg'));
              actions.toggleLike(p.id);
            }}
            style={{
              ...actionBtn,
              background: liked ? C.wash : 'none',
              color: liked ? C.ink : C.quietText,
              borderRadius: '11px 9px 8px 10px',
            }}
            hoverStyle={{ color: C.ink }}
          >
            <Icon name="like" size={17} fill={liked ? C.ink : 'none'} />
            {counts ? <Count n={p.likes.length} /> : 'like'}
          </Hover>

          <Hover
            as="button"
            type="button"
            onClick={(e: MouseEvent) => {
              e.stopPropagation();
              if (!detail) actions.openPost(p.id);
              else replyRef.current?.focus();
            }}
            style={{ ...actionBtn, color: C.quietText, borderRadius: '10px 8px 9px 11px' }}
            hoverStyle={{ color: C.ink }}
          >
            <Icon name="reply" size={17} />
            {counts ? <Count n={p.comments.length} /> : 'reply'}
          </Hover>

          <Hover
            as="button"
            type="button"
            title={hat ? `share in as ${hat.name}` : boosted ? 'undo share' : 'share in'}
            onClick={(e: MouseEvent) => {
              e.stopPropagation();
              if (!boosted) pop((e.currentTarget as HTMLElement).querySelector('svg'));
              actions.toggleBoost(p.id);
            }}
            style={{
              ...actionBtn,
              background: boosted ? C.wash : 'none',
              color: boosted ? C.ink : C.quietText,
              borderRadius: '8px 11px 10px 9px',
            }}
            hoverStyle={{ color: C.ink }}
          >
            <Icon name="boost" size={17} />
            {counts ? <Count n={p.boosts.length} /> : 'share in'}
          </Hover>

          {/* the glyph carries this one, the way the bookmark beside it does */}
          <Hover
            as="button"
            type="button"
            aria-label="share"
            title="share"
            onClick={(e: MouseEvent) => {
              e.stopPropagation();
              actions.openShare(p.id);
            }}
            style={{ ...actionBtn, color: C.quietText, borderRadius: '9px 10px 11px 8px' }}
            hoverStyle={{ color: C.ink }}
          >
            <Icon name="share" size={17} />
          </Hover>

          <Hover
            as="button"
            type="button"
            aria-label={saved ? 'remove from saved' : 'save'}
            title={saved ? 'remove from saved' : 'save'}
            onClick={(e: MouseEvent) => {
              e.stopPropagation();
              if (!saved) pop((e.currentTarget as HTMLElement).querySelector('svg'));
              actions.toggleSave(p.id);
            }}
            style={{
              ...actionBtn,
              marginLeft: detail ? 0 : 'auto',
              background: saved ? C.wash : 'none',
              color: saved ? C.ink : C.quietText,
              borderRadius: '10px 8px 11px 9px',
            }}
            hoverStyle={{ color: C.ink }}
          >
            <Icon name="bookmark" size={17} fill={saved ? C.ink : 'none'} />
            {detail ? (saved ? 'saved' : 'save') : ''}
          </Hover>
        </div>

        {detail && (
          <div style={{ padding: '14px 0 4px' }}>
            {/* what this reply is aimed at, and the way out of aiming it */}
            <Reveal open={!!answering}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  fontSize: 13,
                  fontWeight: 700,
                  color: C.quietText,
                  paddingBottom: 8,
                }}
              >
                replying to {answeringWho}
                <Hover
                  as="button"
                  type="button"
                  aria-label="reply to the post instead"
                  onClick={() => actions.replyToComment(null)}
                  style={{
                    display: 'grid',
                    placeItems: 'center',
                    width: 24,
                    height: 24,
                    border: 'none',
                    background: C.wash,
                    color: C.ink,
                    borderRadius: '9px 7px 8px 6px',
                    cursor: 'pointer',
                    transition: T,
                  }}
                  hoverStyle={{ background: 'rgba(255,255,255,.9)' }}
                >
                  <Icon name="plus" size={14} style={{ transform: 'rotate(45deg)' }} />
                </Hover>
              </div>
            </Reveal>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: '36px 1fr auto',
                gap: 12,
                alignItems: 'center',
              }}
            >
            {/* who is about to speak. one club, one tap; more than one, a menu.
                the setting sticks, so a boost made afterwards carries it too. */}
            <Hover
              ref={hatBtn}
              as="button"
              type="button"
              aria-label={hat ? `speaking as ${hat.name}` : 'speaking as you'}
              title={hat ? `speaking as ${hat.name}` : 'speaking as you'}
              disabled={!myClubs.length}
              onClick={() => {
                if (myClubs.length === 1) actions.setActingAs(hat ? null : myClubs[0].id);
                else actions.setUi({ hatMenu: !ui.hatMenu });
              }}
              style={{
                border: 'none',
                background: 'none',
                padding: 0,
                cursor: myClubs.length ? 'pointer' : 'default',
              }}
            >
              <Avatar
                name={hat?.name || you?.name || 'you'}
                club={!!hat}
                fileId={hat?.avatarId || you?.avatarId}
                size={36}
                radius="13px 10px 12px 11px"
                bg={C.ink}
              />
            </Hover>
            <Dropdown
              open={!!ui.hatMenu}
              onClose={() => actions.setUi({ hatMenu: false })}
              anchorRef={hatBtn}
              align="left"
            >
              {[{ id: '', name: you?.name || 'you' }, ...myClubs].map((o) => (
                <Hover
                  key={o.id || 'me'}
                  as="button"
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    actions.setActingAs(o.id || null);
                    actions.setUi({ hatMenu: false });
                  }}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 10,
                    minHeight: 44,
                    textAlign: 'left',
                    border: 'none',
                    background: 'none',
                    color: C.ink,
                    fontFamily: 'inherit',
                    fontSize: 14,
                    fontWeight: (ui.actingAs || '') === o.id ? 800 : 600,
                    padding: '9px 10px',
                    borderRadius: '11px 8px 10px 9px',
                    cursor: 'pointer',
                    transition: `background .3s ${EASE.scribble}`,
                  }}
                  hoverStyle={{ background: C.tint4 }}
                >
                  {o.id ? `as ${o.name}` : 'as yourself'}
                </Hover>
              ))}
            </Dropdown>
            <input
              type="text"
              ref={replyRef}
              value={ui.replyDraft}
              onChange={(e) => {
                actions.setUi({ replyDraft: e.target.value });
                reply.look();
              }}
              onKeyUp={reply.look}
              onClick={reply.look}
              onBlur={reply.close}
              onKeyDown={(e) => {
                if (reply.onKeyDown(e)) return;
                if (e.key === 'Enter') sendReply();
              }}
              placeholder={answering ? `reply to ${answeringWho}` : `reply to ${clubName}`}
              style={{
                minWidth: 0,
                border: 'none',
                background: 'none',
                padding: '8px 0',
                fontFamily: 'inherit',
                fontSize: 17,
                color: C.ink,
                outline: 'none',
              }}
            />
            <button
              type="button"
              onClick={sendReply}
              style={{
                flex: 'none',
                border: `1.5px solid ${C.ink}`,
                background: ui.replyDraft.trim() ? C.ink : 'none',
                color: ui.replyDraft.trim() ? C.page : C.ink,
                opacity: ui.replyDraft.trim() ? 1 : 0.5,
                fontSize: 14,
                fontWeight: 800,
                padding: '10px 17px',
                borderRadius: '13px 10px 12px 11px',
                cursor: 'pointer',
                transition: T,
              }}
            >
              reply
            </button>
            </div>
          </div>
        )}
      </div>
    </Hover>
  );
}

const actionBtn = {
  display: 'flex',
  alignItems: 'center',
  gap: 8,
  border: 'none',
  /* Without this a <button> keeps the UA's `buttonface`, which on this page
     reads as a white highlight. The controls that toggle — like, boost, save —
     set their own background and never showed it; reply and share did. */
  background: 'none',
  fontFamily: 'inherit',
  fontSize: 13,
  fontWeight: 700,
  padding: '7px 10px',
  /* reply, boost, like and share are the most-tapped controls in the app and
     were 32px tall. The system's floor is 44 — and it is a floor in both
     directions: at 17px of icon plus 20px of padding these measured 37 wide
     on the live page, which is a thumb-sized miss on the axis nobody checked. */
  minHeight: 44,
  minWidth: 44,
  justifyContent: 'center',
  cursor: 'pointer',
  transition: T,
} as const;

/* ---------- photos and clips ---------- */

const isMedia = (x: PostItem) => x.kind === 'photo' || x.kind === 'video';

/** open the viewer on `it`, with the post's other photos and clips either side */
function openMediaOf(p: Post, it: PostItem, e: MouseEvent, open: (list: MediaRef[], at: number) => void) {
  const t = e.target as HTMLElement | null;
  if (t?.closest?.('button, video')) return;
  e.stopPropagation();
  const list: MediaRef[] = p.items.filter(isMedia).map((x) => ({
    itemId: x.id,
    postId: p.id,
    clubId: p.clubId,
    kind: x.kind as 'photo' | 'video',
    fileId: x.fileId,
    caption: x.caption || '',
  }));
  const idx = list.findIndex((x) => x.itemId === it.id);
  /* the picture opens out of this box, and closes back into it */
  armMedia(it.id, e.currentTarget as HTMLElement);
  open(list, idx < 0 ? 0 : idx);
}

/**
 * Several photos and clips, side by side — the way Threads lays them out —
 * instead of one stacked under the other down the card. Two share the width;
 * three or more run off the right edge of the card in a strip you swipe
 * sideways, each snapping into place, so the post stays one screen tall
 * however many pictures it carries.
 */
function MediaStrip({ post: p, items, narrow, bleed }: { post: Post; items: PostItem[]; narrow: boolean; bleed: number }) {
  const { actions } = useFranker();
  const two = items.length === 2;
  const height = narrow ? 236 : 280;
  return (
    <div
      className="franker-strip"
      style={{
        display: 'flex',
        gap: 6,
        overflowX: two ? 'visible' : 'auto',
        scrollSnapType: two ? undefined : 'x mandatory',
        overscrollBehaviorX: 'contain',
        /* out to the card's edge, so the next picture visibly carries on */
        marginRight: two ? 0 : -bleed,
        paddingRight: two ? 0 : bleed,
        scrollPaddingLeft: 0,
      }}
    >
      {items.map((it) => (
        <div
          key={it.id}
          onClick={(e: MouseEvent) => openMediaOf(p, it, e, actions.openLightbox)}
          data-media={it.id}
          style={{
            position: 'relative',
            flex: two ? '1 1 0' : '0 0 calc((100% - 12px) / 2.3)',
            minWidth: 0,
            height,
            border: `1.5px solid ${C.quiet}`,
            borderRadius: '16px 12px 15px 13px',
            overflow: 'hidden',
            scrollSnapAlign: 'start',
            cursor: it.kind === 'photo' ? 'zoom-in' : 'default',
          }}
        >
          {it.kind === 'photo' ? <PhotoFill fileId={it.fileId} label={it.caption} /> : <VideoStage fileId={it.fileId} label={it.caption} />}
          {it.kind === 'video' && (
            <KindBadge kind="video" style={{ right: 10, bottom: 10, width: 28, height: 28, borderRadius: '10px 8px 11px 9px' }} />
          )}
        </div>
      ))}
    </div>
  );
}

/* ---------- one attachment ---------- */

function ItemView({ post: p, it, mediaHeight }: { post: Post; it: PostItem; mediaHeight: number }) {
  const { data, actions } = useFranker();

  if (it.kind === 'photo' || it.kind === 'video') {
    const openMedia = (e: MouseEvent) => openMediaOf(p, it, e, actions.openLightbox);

    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div
          onClick={openMedia}
          data-media={it.id}
          style={{
            position: 'relative',
            border: `1.5px solid ${C.quiet}`,
            borderRadius: '16px 12px 15px 13px',
            height: mediaHeight,
            display: 'grid',
            placeItems: 'center',
            overflow: 'hidden',
            cursor: it.kind === 'photo' ? 'zoom-in' : 'default',
          }}
        >
          {it.kind === 'photo' ? (
            <PhotoFill fileId={it.fileId} label={it.caption} />
          ) : (
            <VideoStage fileId={it.fileId} label={it.caption} />
          )}
          <KindBadge
            kind={it.kind === 'video' ? 'video' : 'photo'}
            style={{ right: 13, bottom: 13, width: 32, height: 32, borderRadius: '11px 9px 12px 10px' }}
          />
        </div>

        {!!it.caption && (
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8, margin: '-4px 0 6px 5px' }}>
            <Icon name="caption" size={15} stroke={1.7} color={C.quiet} style={{ flex: 'none', marginTop: 2 }} />
            <div style={{ fontSize: 13, color: C.soft, lineHeight: 1.45, minWidth: 0 }}>{it.caption}</div>
          </div>
        )}
      </div>
    );
  }

  if (it.kind === 'log') return <LogCard it={it} />;

  if (it.kind === 'poll') {
    const options = it.pollOptions || [];
    const total = options.reduce((sum, o) => sum + o.votes.length, 0);
    return (
      <div
        style={{
          border: `1.5px solid ${C.quiet}`,
          borderRadius: '17px 12px 16px 13px',
          background: 'rgba(255,255,255,.55)',
          padding: 14,
          display: 'flex',
          flexDirection: 'column',
          gap: 8,
        }}
      >
        {options.map((o) => {
          const mine = !!data.meId && o.votes.includes(data.meId);
          const pct = total ? Math.round((o.votes.length / total) * 100) : 0;
          return (
            <button
              key={o.id}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                actions.vote(p.id, it.id, o.id);
              }}
              style={{
                position: 'relative',
                overflow: 'hidden',
                textAlign: 'left',
                border: `1.5px solid ${mine ? C.ink : C.hairline}`,
                background: 'none',
                borderRadius: '11px 8px 10px 9px',
                padding: '10px 12px',
                cursor: 'pointer',
                fontFamily: 'inherit',
                transition: T,
              }}
            >
              <span
                style={{
                  position: 'absolute',
                  left: 0,
                  top: 0,
                  bottom: 0,
                  width: `${pct}%`,
                  background: C.wash,
                  transition: `width .35s ${EASE.scribble}`,
                }}
              />
              <span
                style={{
                  position: 'relative',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  fontSize: 14,
                  fontWeight: mine ? 800 : 500,
                  color: C.ink,
                }}
              >
                {o.text || 'untitled option'}
                <span style={{ marginLeft: 'auto', fontSize: 13, color: C.soft }}>
                  {o.votes.length}
                </span>
              </span>
            </button>
          );
        })}
        <div style={{ fontSize: 12, fontWeight: 700, color: C.quietText }}>
          {total === 1 ? '1 vote' : `${total} votes`} · anyone in {clubById(data, p.clubId)?.name || 'the club'} can vote
        </div>
      </div>
    );
  }

  if (it.kind === 'link') {
    // Only http(s) survives safeHref. Anything else — javascript:, data: —
    // still shows what was typed, but as text nobody can click.
    const typed = it.url || '';
    const href = safeHref(typed);
    if (href) return <LinkCard url={href} />;
    return (
      <Hover
        as={href ? 'a' : 'div'}
        {...(href ? { href, target: '_blank', rel: 'noreferrer' } : {})}
        onClick={(e: MouseEvent) => e.stopPropagation()}
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 13,
          border: `1.5px solid ${C.quiet}`,
          borderRadius: '15px 11px 14px 12px',
          padding: '14px 16px',
          background: 'rgba(255,255,255,.55)',
          transition: `border-color .35s ${EASE.scribble}`,
          textDecoration: 'none',
          color: C.ink,
        }}
        hoverStyle={{ border: `1.5px solid ${C.ink}` }}
      >
        <Icon name="link" size={24} color={C.ink} style={{ flex: 'none' }} />
        <div style={{ minWidth: 0 }}>
          <div
            style={{
              fontSize: 15,
              fontWeight: 800,
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            {href ? hostOf(href) : "that isn't a link"}
          </div>
          <div
            style={{
              fontSize: 13,
              color: C.quietText,
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            {typed}
          </div>
        </div>
      </Hover>
    );
  }

  return <FileRow it={it} />;
}

function hostOf(href: string): string {
  try {
    return new URL(href).host.replace(/^www\./, '');
  } catch {
    return href || 'add a link';
  }
}

/** an attachment row — "get" writes the real file to disk */
export function FileRow({ it }: { it: PostItem }) {
  const { actions } = useFranker();
  return (
    <Hover
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 13,
        border: `1.5px solid ${C.quiet}`,
        borderRadius: '15px 11px 14px 12px',
        padding: '14px 16px',
        background: 'rgba(255,255,255,.55)',
        transition: `border-color .35s ${EASE.scribble}`,
      }}
      hoverStyle={{ border: `1.5px solid ${C.ink}` }}
    >
      <Icon name="file" size={24} color={C.ink} style={{ flex: 'none' }} />
      <div style={{ minWidth: 0 }}>
        <div
          style={{
            fontSize: 15,
            fontWeight: 800,
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
          }}
        >
          {it.fileName}
        </div>
        <div style={{ fontSize: 13, color: C.quietText }}>
          {fileKind(it.fileName || '', it.mime)}
          {it.fileSize ? ` · ${bytes(it.fileSize)}` : ''}
        </div>
      </div>
      <Hover
        as="button"
        type="button"
        onClick={(e: MouseEvent) => {
          e.stopPropagation();
          if (it.fileId) {
            downloadFile(it.fileId, it.fileName || 'attachment').then(
              (ok) => !ok && actions.flash('that file is gone'),
            );
          }
        }}
        style={{
          marginLeft: 'auto',
          flex: 'none',
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          border: `1.5px solid ${C.ink}`,
          background: 'none',
          color: C.ink,
          fontSize: 13,
          fontWeight: 800,
          padding: '8px 13px',
          borderRadius: '11px 8px 10px 9px',
          cursor: 'pointer',
          transition: T,
        }}
        hoverStyle={{ background: C.ink, color: C.page }}
      >
        <Icon name="download" size={15} />
        get
      </Hover>
    </Hover>
  );
}

/** the advisor-checked activity log — the reason franker exists */
export function LogCard({ it }: { it: PostItem }) {
  const { vw } = useFranker();
  const narrow = vw < 560;
  const pad = narrow ? 13 : 16;

  return (
    <div
      style={{
        border: `1.5px solid ${C.quiet}`,
        borderRadius: '17px 12px 16px 13px',
        background: 'rgba(255,255,255,.55)',
        overflow: 'hidden',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: narrow ? 'flex-start' : 'center',
          /* the title is the long part. It wraps, and once it does the date
             follows on its own line instead of being crushed into "wed 26 /
             aug" against the card edge. */
          flexWrap: 'wrap',
          gap: narrow ? '2px 10px' : 10,
          padding: `14px ${pad}px`,
          borderBottom: '1.5px solid rgba(173,173,173,.55)',
        }}
      >
        <Icon name="lines" size={18} color={C.ink} style={{ flex: 'none', marginTop: narrow ? 2 : 0 }} />
        <span style={{ fontSize: 15, fontWeight: 800, flex: '1 1 auto', minWidth: 0 }}>
          {it.logTitle || 'activity log'}
        </span>
        <span
          style={{
            fontSize: 13,
            color: C.quietText,
            flex: 'none',
            marginLeft: narrow ? 28 : 'auto',
            flexBasis: narrow ? '100%' : 'auto',
          }}
        >
          {it.logDate}
        </span>
      </div>
      {(it.logRows || [])
        .filter((r) => r.k || r.v)
        .map((r) => (
          <div
            key={r.id}
            style={{
              display: 'flex',
              alignItems: 'baseline',
              gap: narrow ? 10 : 12,
              padding: `11px ${pad}px`,
              borderBottom: `1px solid ${C.hairlineSoft}`,
            }}
          >
            {/* a long reading name wraps rather than shoving the value off */}
            <span
              style={{
                fontSize: 14,
                color: C.quietText,
                flex: `0 1 ${narrow ? '44%' : '38%'}`,
                minWidth: 0,
                wordBreak: 'break-word',
              }}
            >
              {r.k}
            </span>
            <span style={{ fontSize: 15, fontWeight: 700, minWidth: 0, wordBreak: 'break-word' }}>{r.v}</span>
          </div>
        ))}
      {!!it.logSigners && (
        <div style={{ padding: `12px ${pad}px`, fontSize: 13, color: C.quietText }}>{it.logSigners}</div>
      )}
    </div>
  );
}
