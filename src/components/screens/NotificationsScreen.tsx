import { useEffect } from 'react';
import { Icon, type IconName } from '@/components/icons/Icon';
import { Avatar } from '@/components/primitives/Avatar';
import { Btn, EmptyCard, TextButton } from '@/components/primitives/Controls';
import type { Notice } from '@/data/types';
import { since } from '@/lib/format';
import { Hover } from '@/lib/hover';
import { clubById, personById, useFranker } from '@/state/store';
import { C, EASE } from '@/styles/theme';

const ICON: Record<Notice['kind'], IconName> = {
  like: 'like',
  boost: 'boost',
  reply: 'reply',
  vote: 'lines',
  follow: 'person',
  member: 'personPlus',
  invite: 'personPlus',
  request: 'personPlus',
};

/**
 * What other people did to your posts and clubs, newest first — x's
 * notifications tab, without the "verified" and "mentions" splits, because
 * franker has neither. Everything above the line is new since you last
 * looked; opening the screen draws the line.
 */
export function NotificationsScreen() {
  const { data, actions, mode } = useFranker();
  const seenAt = data.noticesSeenAt;

  /* seen once they have been on screen a moment, not on arrival, so the dot
     and the tint are there to be noticed first */
  useEffect(() => {
    const t = window.setTimeout(() => actions.markNoticesSeen(), 1400);
    return () => window.clearTimeout(t);
  }, [actions, data.notices.length]);

  if (mode === 'server' && !data.meId) {
    return (
      <EmptyCard
        title="you're looking around"
        note="sign in and anything people do with your posts lands here."
        action={<Btn onClick={actions.openMe}>say who you are</Btn>}
      />
    );
  }

  if (!data.notices.length) {
    return (
      <EmptyCard
        title="nothing yet"
        note={
          mode === 'server'
            ? 'when someone likes, boosts or replies to a post you worked on, or adds you to a club, it lands here.'
            : 'on this device there is nobody else to like your posts. with a server, what other people do lands here.'
        }
      />
    );
  }

  return (
    <div>
      {data.notices.map((n) => {
        const who = personById(data, n.personId);
        const post = n.postId ? data.posts.find((p) => p.id === n.postId) : undefined;
        const club = clubById(data, n.clubId || post?.clubId);
        const fresh = n.createdAt > seenAt;
        const open = () => {
          if (post) actions.openPost(post.id);
          else if ((n.kind === 'member' || n.kind === 'invite' || n.kind === 'request') && club)
            actions.openProfile(club.id, true);
          else if (who) actions.openProfile(who.id);
        };
        const line = describe(n, who?.name || 'someone', club?.name);
        const excerpt = post ? post.text || 'an attachment' : '';

        return (
          <Hover
            key={n.id}
            as="article"
            onClick={open}
            style={{
              display: 'grid',
              gridTemplateColumns: '28px 40px 1fr',
              gap: 12,
              alignItems: 'start',
              padding: '16px 22px',
              borderBottom: `1px solid ${C.hairline}`,
              background: fresh ? 'rgba(255,255,255,.42)' : 'none',
              cursor: 'pointer',
              transition: `background .35s ${EASE.scribble}`,
            }}
            hoverStyle={{ background: C.tint3 }}
          >
            <span style={{ display: 'grid', placeItems: 'center', height: 40, color: fresh ? C.ink : C.quiet }}>
              <Icon name={ICON[n.kind]} size={20} fill={n.kind === 'like' && fresh ? C.ink : 'none'} />
            </span>
            <Avatar
              name={who?.name || ''}
              fileId={who?.avatarId}
              size={40}
              radius="14px 11px 15px 12px"
              title={who?.name}
              onClick={(e) => {
                e.stopPropagation();
                if (who) actions.openProfile(who.id);
              }}
            />
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: 15, lineHeight: 1.45, fontWeight: fresh ? 700 : 400, textWrap: 'pretty' }}>
                {line}
                <span style={{ color: C.quietText, fontWeight: 400 }}> · {since(n.createdAt)}</span>
              </div>
              {!!excerpt && (
                <div
                  style={{
                    fontSize: 14,
                    color: C.soft,
                    marginTop: 4,
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {excerpt}
                </div>
              )}

              {/* The two notices that are a question rather than news. Answering
                  from here is the whole point — you should not have to go and
                  find the club to say yes. */}
              {n.refId && (n.kind === 'invite' || n.kind === 'request') && (
                <div
                  style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 10 }}
                  onClick={(e) => e.stopPropagation()}
                >
                  <Btn
                    size="sm"
                    onClick={() =>
                      n.kind === 'invite'
                        ? actions.answerInvite(n.refId as string, true)
                        : actions.answerRequest(n.refId as string, true)
                    }
                  >
                    {n.kind === 'invite' ? 'join' : 'let them in'}
                  </Btn>
                  <TextButton
                    onClick={() =>
                      n.kind === 'invite'
                        ? actions.answerInvite(n.refId as string, false)
                        : actions.answerRequest(n.refId as string, false)
                    }
                  >
                    no thanks
                  </TextButton>
                </div>
              )}
            </div>
          </Hover>
        );
      })}
      <div style={{ padding: '26px 22px 60px', textAlign: 'center', fontSize: 13, fontWeight: 700, color: C.quietText }}>
        that's everything
      </div>
    </div>
  );
}

function describe(n: Notice, who: string, club?: string): string {
  const where = club ? ` in ${club}` : '';
  switch (n.kind) {
    case 'like':
      return `${who} liked your post${where}`;
    case 'boost':
      return `${who} boosted your post${where}`;
    case 'reply':
      return `${who} replied to your post${where}`;
    case 'vote':
      return `${who} voted in your poll${where}`;
    case 'follow':
      return `${who} followed you`;
    case 'member':
      return `${who} added you to ${club || 'a club'}`;
    case 'invite':
      return `${who} invited you to ${club || 'a club'}`;
    case 'request':
      return `${who} asked to join ${club || 'a club'}`;
  }
}
