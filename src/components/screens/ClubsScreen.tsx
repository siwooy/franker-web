import { useState } from 'react';
import { Icon } from '@/components/icons/Icon';
import { Avatar } from '@/components/primitives/Avatar';
import { Btn, EmptyCard, Field, FormCard, Label, TextButton } from '@/components/primitives/Controls';
import { JoinButton } from '@/components/primitives/JoinButton';
import type { Club } from '@/data/types';
import { IMAGE_ACCEPT, pickFiles, putFile, shrinkImage } from '@/lib/files';
import { EDGE } from '@/lib/images';
import { plural, rad, since } from '@/lib/format';
import { Hover } from '@/lib/hover';
import { flat, useFranker } from '@/state/store';
import { C, EASE, T } from '@/styles/theme';

export function ClubsScreen() {
  const { data } = useFranker();
  const [making, setMaking] = useState(false);
  const mine = data.clubs.filter((c) => data.follows.includes(c.id));
  const others = data.clubs.filter((c) => !data.follows.includes(c.id));

  if (!data.clubs.length && !making) {
    return (
      <EmptyCard
        title="no clubs yet"
        note="posts are made to a club. create one to start."
        action={<Btn onClick={() => setMaking(true)}>new club</Btn>}
      />
    );
  }

  return (
    <div style={{ padding: 22, display: 'flex', flexDirection: 'column', gap: 14 }}>
      {making ? (
        <NewClubForm onDone={() => setMaking(false)} />
      ) : (
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{ fontSize: 17, fontWeight: 800 }}>your clubs</div>
          <Btn size="sm" style={{ marginLeft: 'auto' }} onClick={() => setMaking(true)}>
            <Icon name="plus" size={15} stroke={2.2} />
            new club
          </Btn>
        </div>
      )}

      {mine.map((c, i) => (
        <ClubCard key={c.id} club={c} index={i} />
      ))}
      {!mine.length && !making && (
        <div style={{ fontSize: 13, color: C.quietText, lineHeight: 1.5 }}>
          you don't follow any of your clubs — follow one to see it in the feed.
        </div>
      )}

      {others.length > 0 && (
        <>
          <div style={{ fontSize: 17, fontWeight: 800, marginTop: 12 }}>explore clubs</div>
          {others.map((c, i) => (
            <ClubCard key={c.id} club={c} index={i + 1} quiet />
          ))}
        </>
      )}
    </div>
  );
}

function NewClubForm({ onDone }: { onDone: () => void }) {
  const { actions } = useFranker();
  const [name, setName] = useState('');
  const [where, setWhere] = useState('');
  const [avatarId, setAvatarId] = useState<string | undefined>();

  const pickAvatar = async () => {
    const [file] = await pickFiles(IMAGE_ACCEPT);
    if (file) setAvatarId(await putFile(await shrinkImage(file, EDGE.avatar), 'avatar'));
  };

  const create = () => {
    const trimmed = name.trim();
    if (!trimmed) return;
    /* the form stays open, with what you typed, until this actually runs */
    actions.requireMe('make a club', () => {
      actions.createClub({ name: trimmed.toLowerCase(), where: where.trim(), avatarId });
      onDone();
    });
  };

  return (
    <FormCard>
      <div style={{ fontSize: 15, fontWeight: 800 }}>new club</div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <Avatar name={name || '?'} club fileId={avatarId} size={46} radius="15px 11px 14px 12px" />
        <TextButton onClick={pickAvatar}>{avatarId ? 'change picture' : 'add a picture'}</TextButton>
      </div>
      <Label>name</Label>
      <Field
        value={name}
        autoFocus
        onChange={(e) => setName(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && create()}
        placeholder="water watch"
      />
      <Label>where and when it meets</Label>
      <Field
        value={where}
        onChange={(e) => setWhere(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && create()}
        placeholder="millbrook creek · saturdays"
      />
      <div style={{ display: 'flex', gap: 8, marginTop: 2 }}>
        <Btn onClick={create} disabled={!name.trim()}>
          make it
        </Btn>
        <TextButton onClick={onDone}>cancel</TextButton>
      </div>
    </FormCard>
  );
}

function ClubCard({ club, index, quiet = false }: { club: Club; index: number; quiet?: boolean }) {
  const { data, actions } = useFranker();
  const posts = data.posts.filter((p) => p.clubId === club.id);
  const countIn = (kinds: Parameters<typeof flat>[1]) =>
    flat(data.posts, kinds).filter((x) => x.post.clubId === club.id).length;
  const latest = posts[0] ? `${since(posts[0].createdAt)} · ${posts[0].text || 'an attachment'}` : 'nothing posted yet';
  const follows = data.follows.includes(club.id);

  return (
    <Hover
      onClick={() => actions.openProfile(club.id, true)}
      style={{
        border: `1.5px solid ${C.quiet}`,
        borderRadius: rad(index),
        background: quiet ? 'none' : 'rgba(255,255,255,.5)',
        padding: 18,
        display: 'grid',
        gridTemplateColumns: '46px 1fr',
        gap: 14,
        cursor: 'pointer',
        transition: `border-color .35s ${EASE.scribble}`,
      }}
      hoverStyle={{ border: `1.5px solid ${C.ink}` }}
    >
      <Avatar
        name={club.name}
        club
        fileId={club.avatarId}
        size={46}
        radius={quiet ? '14px 11px 15px 12px' : '15px 11px 14px 12px'}
        bg={quiet ? C.quiet : C.ink}
      />
      <div style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 17, fontWeight: 800 }}>{club.name}</div>
            <div style={{ fontSize: 13, color: C.quietText }}>
              {plural(club.memberIds.length, 'member', 'members')}
              {club.where ? ` · ${club.where}` : ''}
            </div>
          </div>
          <span style={{ display: 'flex', alignItems: 'center', gap: 8, flex: 'none' }}>
            <JoinButton clubId={club.id} size="sm" />
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                actions.toggleFollow(club.id);
              }}
              style={{
                flex: 'none',
                border: `1.5px solid ${C.ink}`,
                background: follows ? 'none' : C.ink,
                color: follows ? C.ink : C.page,
                fontSize: 13,
                fontWeight: 800,
                padding: '7px 13px',
                borderRadius: '11px 8px 10px 9px',
                minHeight: 44,
                cursor: 'pointer',
                transition: T,
              }}
            >
              {follows ? 'following' : 'follow'}
            </button>
          </span>
        </div>
        {!quiet && (
          <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap' }}>
            <Pill radius="10px 7px 9px 8px">{plural(posts.length, 'post', 'posts')}</Pill>
            <Pill radius="8px 10px 7px 9px">{plural(countIn(['log']), 'log', 'logs')}</Pill>
            <Pill radius="9px 8px 10px 7px">
              {plural(countIn(['file']), 'attachment', 'attachments')}
            </Pill>
          </div>
        )}
        <div style={{ fontSize: 13, color: C.soft, lineHeight: 1.5 }}>{latest}</div>
      </div>
    </Hover>
  );
}

function Pill({ children, radius }: { children: React.ReactNode; radius: string }) {
  return (
    <span
      style={{
        fontSize: 12,
        fontWeight: 700,
        color: C.soft,
        border: `1.5px solid ${C.hairline}`,
        padding: '5px 10px',
        borderRadius: radius,
      }}
    >
      {children}
    </span>
  );
}
