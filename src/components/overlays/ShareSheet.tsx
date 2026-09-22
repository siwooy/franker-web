import { Avatar } from '@/components/primitives/Avatar';
import { plural, since } from '@/lib/format';
import { Hover } from '@/lib/hover';
import { commentLink, postLink } from '@/lib/route';
import { clubById, personById, threadTitleId, useFranker } from '@/state/store';
import { C, EASE, T } from '@/styles/theme';

/** send a post into a dm or a club room */
export function ShareSheet() {
  const { data, ui, actions } = useFranker();
  if (ui.shareOf === null) return null;
  const post = data.posts.find((p) => p.id === ui.shareOf);
  const club = post ? clubById(data, post.clubId) : null;
  const comment = post?.comments.find((k) => k.id === ui.shareComment);
  const link = post ? (comment ? commentLink(post.id, comment.id) : postLink(post.id)) : '';

  return (
    <div
      onClick={actions.closeShare}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 65,
        background: 'rgba(68,68,68,.72)',
        backdropFilter: 'blur(5px)',
        display: 'grid',
        placeItems: 'center',
        padding: 28,
        cursor: 'pointer',
        animation: `frankerFadeIn .22s ${EASE.settle} both`,
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: 420,
          maxHeight: '78vh',
          overflow: 'auto',
          background: C.page,
          border: `1.5px solid ${C.ink}`,
          borderRadius: '19px 14px 17px 15px',
          padding: 16,
          cursor: 'default',
          display: 'flex',
          flexDirection: 'column',
          gap: 12,
        }}
      >
        <div>
          <div style={{ fontSize: 17, fontWeight: 800 }}>
            {comment ? 'send this comment' : 'send to a chat'}
          </div>
          <div style={{ fontSize: 13, color: C.quietText, marginTop: 2 }}>
            {post ? `${club?.name || 'a club'} · ${since(post.createdAt)}` : ''}
          </div>
        </div>

        {data.threads.length === 0 ? (
          <div style={{ fontSize: 13, color: C.quietText, lineHeight: 1.5 }}>
            no chats yet — open one from messages first.
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            {data.threads.map((t) => {
              const room = t.kind === 'room';
              const subject = threadTitleId(t);
              const c = room ? clubById(data, subject) : undefined;
              const p = room ? undefined : personById(data, subject);
              const name = c?.name || p?.name || 'someone';
              const sent = !!ui.sentTo[t.id];
              return (
                <Hover
                  key={t.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 11,
                    padding: '9px 10px',
                    borderRadius: '12px 9px 11px 10px',
                    transition: `background .35s ${EASE.scribble}`,
                  }}
                  hoverStyle={{ background: C.tint3 }}
                >
                  <Avatar
                    name={name}
                    club={room}
                    fileId={c?.avatarId || p?.avatarId}
                    size={36}
                    radius={room ? '13px 10px 12px 11px' : '12px 10px 13px 11px'}
                  />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'baseline', gap: 7 }}>
                      <span
                        style={{
                          fontSize: 15,
                          fontWeight: 800,
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {name}
                      </span>
                      {room && (
                        <span
                          style={{
                            flex: 'none',
                            fontSize: 11,
                            fontWeight: 800,
                            color: C.soft,
                            border: `1.5px solid ${C.hairline}`,
                            padding: '1px 6px',
                            borderRadius: '8px 6px 9px 7px',
                          }}
                        >
                          club
                        </span>
                      )}
                    </div>
                    <div
                      style={{
                        fontSize: 12,
                        color: C.quietText,
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {room
                        ? `${plural(t.msgs.length, 'message', 'messages')} · club room`
                        : p?.role || 'club member'}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      if (!sent && post) actions.shareTo(t.id, post.id);
                    }}
                    style={{
                      flex: 'none',
                      border: `1.5px solid ${C.ink}`,
                      background: sent ? 'none' : C.ink,
                      color: sent ? C.ink : C.page,
                      fontFamily: 'inherit',
                      fontSize: 13,
                      fontWeight: 800,
                      padding: '8px 14px',
                      borderRadius: '11px 8px 10px 9px',
                      cursor: 'pointer',
                      transition: T,
                    }}
                  >
                    {sent ? 'sent' : 'send'}
                  </button>
                </Hover>
              );
            })}
          </div>
        )}

        <div style={{ display: 'flex', gap: 8, borderTop: '1px solid rgba(173,173,173,.5)', paddingTop: 12 }}>
          <Hover
            as="button"
            type="button"
            onClick={() => {
              if (link) navigator.clipboard?.writeText(link).catch(() => undefined);
              actions.closeShare();
              actions.flash('link copied');
            }}
            style={{
              flex: 1,
              border: `1.5px solid ${C.quiet}`,
              background: 'none',
              color: C.ink,
              fontFamily: 'inherit',
              fontSize: 14,
              fontWeight: 800,
              padding: '11px 14px',
              borderRadius: '13px 10px 12px 11px',
              cursor: 'pointer',
              transition: T,
            }}
            hoverStyle={{ border: `1.5px solid ${C.ink}`, background: 'rgba(255,255,255,.7)' }}
          >
            copy link
          </Hover>
          <button
            type="button"
            onClick={actions.closeShare}
            style={{
              flex: 'none',
              border: 'none',
              background: 'none',
              color: C.quietText,
              fontFamily: 'inherit',
              fontSize: 14,
              fontWeight: 700,
              padding: '11px 14px',
              borderRadius: 12,
              cursor: 'pointer',
            }}
          >
            done
          </button>
        </div>
      </div>
    </div>
  );
}

/** one line, explosive gray, gone in 2.1s */
export function Toast() {
  const { ui } = useFranker();
  if (!ui.toast) return null;
  return (
    <div
      style={{
        position: 'fixed',
        zIndex: 60,
        left: '50%',
        bottom: 34,
        transform: 'translateX(-50%)',
        display: 'flex',
        alignItems: 'center',
        gap: 10,
        border: `2px solid ${C.ink}`,
        background: C.ink,
        color: C.page,
        fontSize: 14,
        fontWeight: 800,
        padding: '12px 18px',
        borderRadius: '15px 11px 14px 12px',
        animation: `frankerFadeIn .3s ${EASE.settle} both`,
      }}
    >
      {ui.toast}
    </div>
  );
}
