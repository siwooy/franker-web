import { useLayoutEffect, useRef, useState } from 'react';
import { Icon } from '@/components/icons/Icon';
import { KindBadge, PhotoFill, VideoPoster } from '@/components/feed/Media';
import { PostCard } from '@/components/feed/PostCard';
import { Avatar } from '@/components/primitives/Avatar';
import { Btn, EmptyCard, Field, FormCard, Label, TextButton } from '@/components/primitives/Controls';
import { Dropdown } from '@/components/primitives/Dropdown';
import { JoinButton } from '@/components/primitives/JoinButton';
import { BANNER_PRESETS, Banner, BannerArt } from '@/components/primitives/Banner';
import type { ID, PostItem, ProfileTab } from '@/data/types';
import { isAdminOf, pendingInvitesOf, pendingRequestsOf } from '@/lib/derive';
import { IMAGE_ACCEPT, pickFiles, putFile, shrinkImage } from '@/lib/files';
import { EDGE } from '@/lib/images';
import {
  USERNAME_RULE,
  bytes,
  fileKind,
  handleFor,
  handleForClub,
  names,
  plural,
  since,
  usernameOf,
} from '@/lib/format';
import { Hover } from '@/lib/hover';
import { armMedia, rise } from '@/lib/motion';
import { Tabs } from '@/components/primitives/Tabs';
import {
  clubById,
  flat,
  followersOf,
  followingCount,
  isMe as isMeOf,
  me as meOf,
  personById,
  postsOf,
  useFranker,
} from '@/state/store';
import { C, EASE, T } from '@/styles/theme';

const TABS: { key: ProfileTab; label: string }[] = [
  { key: 'posts', label: 'posts' },
  { key: 'replies', label: 'replies' },
  { key: 'reposts', label: 'reposts' },
  { key: 'media', label: 'media' },
];

/** a person or a club — same page, different subject */
export function ProfileScreen() {
  const { data, ui, actions, vw } = useFranker();
  const [editing, setEditing] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [bannerOpen, setBannerOpen] = useState(false);
  const moreBtn = useRef<HTMLElement>(null);
  const bannerBtn = useRef<HTMLElement>(null);

  const isClub = ui.profileKind === 'club';
  const club = isClub ? clubById(data, ui.profileOf) : undefined;
  const person = isClub ? undefined : personById(data, ui.profileOf);
  const isMe = !isClub && isMeOf(data, ui.profileOf);
  /**
   * Who may change this page.
   *
   * These used to be `isMe || isClub` — true for *any* club, so the edit row,
   * the delete row and the avatar picker were offered on a club you had never
   * heard of. The server refuses all of it, so nothing could actually happen;
   * what you got was a control that did nothing, which is worse than no
   * control. A club's page is editable by its administrators and nobody else.
   */
  const canEditClub = !!club && isAdminOf(data, club.id);
  /* the rows the more menu can hold: edit, delete, your own shortcuts, or
     message somebody. on a stranger's club it holds none of them. */
  const hasMenu = isMe || canEditClub || (!isClub && !!person);
  /* on a server only the person who made a club can delete it */
  const canDelete = canEditClub && !!club && (!club.createdBy || club.createdBy === data.meId);
  const name = club?.name || person?.name || '';
  const tab = ui.profileTab;
  const phone = vw < 560;

  /* a change of tab settles the new list up into place, the way a change of
     screen does, instead of swapping it under the bar in one frame */
  const tabBody = useRef<HTMLDivElement>(null);
  const shownTab = useRef(tab);
  useLayoutEffect(() => {
    if (shownTab.current === tab) return;
    shownTab.current = tab;
    rise(tabBody.current, { y: 8, ms: 280 });
  }, [tab]);

  if (!club && !person) {
    return <EmptyCard title="not found" note="that club or member no longer exists." />;
  }

  const onAny = postsOf(data, ui.profileOf, isClub);
  const worksWith = onAny.reduce<string[]>((acc, p) => {
    p.personIds.forEach((id) => {
      if (id !== ui.profileOf && !acc.includes(id)) acc.push(id);
    });
    return acc;
  }, []);
  const theirClubs = [...new Set(onAny.map((p) => p.clubId))];

  const theirReplies = data.posts.flatMap((p) =>
    p.comments
      .filter((k) => k.personId === ui.profileOf)
      .map((k) => ({
        id: k.id,
        text: k.text,
        createdAt: k.createdAt,
        clubId: p.clubId,
        postId: p.id,
        excerpt: p.text.length > 54 ? p.text.slice(0, 52) + '…' : p.text || 'an attachment',
      })),
  );

  const theirReposts = data.posts.filter((p) => p.boosts.includes(ui.profileOf));

  const media = flat(data.posts, ['photo', 'video']);
  const files = flat(data.posts, ['file']);
  const belongs = (postClubId: string, people: string[]) =>
    isClub ? postClubId === ui.profileOf : people.includes(ui.profileOf);
  const theirMedia = media.filter((x) => belongs(x.post.clubId, x.post.personIds));
  const theirFiles = files.filter((x) => belongs(x.post.clubId, x.post.personIds));

  const follows = data.follows.includes(ui.profileOf);
  const clubCount = isClub ? (club?.memberIds.length || 0) : theirClubs.length;
  const followerCount = followersOf(data, ui.profileOf).length;
  const followsCount = isClub ? 0 : followingCount(data, ui.profileOf);
  const showTiles = tab === 'media' && theirMedia.length + theirFiles.length > 0;
  const showReplies = tab === 'replies' && theirReplies.length > 0;
  const listed = tab === 'reposts' ? theirReposts : tab === 'posts' ? onAny : [];
  const showEmpty =
    tab === 'media'
      ? theirMedia.length + theirFiles.length === 0
      : tab === 'replies'
        ? theirReplies.length === 0
        : tab === 'reposts'
          ? theirReposts.length === 0
          : onAny.length === 0;

  const pickAvatar = async () => {
    const [file] = await pickFiles(IMAGE_ACCEPT);
    if (!file) return;
    try {
      const avatarId = await putFile(await shrinkImage(file, EDGE.avatar), 'avatar');
      if (isClub && club) actions.updateClub(club.id, { avatarId });
      else if (isMe) actions.saveProfile({ avatarId });
    } catch (err) {
      actions.flash(err instanceof Error ? err.message.toLowerCase() : "that picture didn't upload");
    }
  };

  /* The banner. Yours to change on your own page, and a club's to change by
     anyone in it — the same rule the avatar beside it already follows. */
  const subject = club || person;
  const canEditBanner = isClub ? canEditClub : isMe;
  const saveBanner = (patch: { banner?: string; bannerId?: ID }) => {
    if (isClub && club) actions.updateClub(club.id, patch);
    else if (isMe) actions.saveProfile(patch);
  };

  return (
    <div>
      <div style={{ position: 'relative' }}>
        <Banner bannerId={subject?.bannerId} preset={subject?.banner} />
        {canEditBanner && (
          <Hover
            as="button"
            type="button"
            ref={bannerBtn}
            onClick={() => setBannerOpen((v) => !v)}
            aria-expanded={bannerOpen}
            style={{
              position: 'absolute',
              right: 12,
              top: 12,
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              minHeight: 44,
              padding: '10px 14px',
              border: `1.5px solid ${C.quiet}`,
              borderRadius: '13px 10px 12px 11px',
              background: C.headerVeil,
              color: C.ink,
              fontFamily: 'inherit',
              fontSize: 13,
              fontWeight: 800,
              cursor: 'pointer',
              transition: T,
            }}
            hoverStyle={{ border: `1.5px solid ${C.ink}` }}
          >
            <Icon name="photo" size={16} stroke={2} />
            banner
          </Hover>
        )}

        {/* a panel rather than a section, for the same reason the `more` menu
            is one: the avatar below hangs 42px up into this banner, so
            anything inserted between the two ends up underneath it */}
        {canEditBanner && bannerOpen && (
          <BannerPicker
            anchorRef={bannerBtn}
            current={subject?.banner}
            hasPicture={!!subject?.bannerId}
            onPreset={(key) => saveBanner({ banner: key, bannerId: undefined })}
            onUpload={async () => {
              const [file] = await pickFiles(IMAGE_ACCEPT);
              if (!file) return;
              try {
                const bannerId = await putFile(await shrinkImage(file), 'avatar');
                saveBanner({ bannerId });
              } catch (err) {
                /* it used to throw into nothing, so a picture the bucket
                   refused simply did not appear and the obvious reading was
                   that the format was wrong */
                actions.flash(err instanceof Error ? err.message.toLowerCase() : "that picture didn't upload");
              }
            }}
            onClear={() => saveBanner({ bannerId: undefined })}
            onDone={() => setBannerOpen(false)}
          />
        )}
      </div>

      <div style={{ padding: phone ? '0 14px 18px' : '0 22px 18px' }}>
        {/* On a phone an 84px avatar, three controls and 'ask to join' do not
           fit one line, and the row used to run off the right edge. It wraps
           now: the avatar keeps its own line and the controls come under it,
           still 44 tall and none of them cut off. */}
        <div
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            gap: 12,
            flexWrap: 'wrap',
          }}
        >
          <div style={{ position: 'relative', zIndex: 1, marginTop: -42, flex: 'none' }}>
            <Avatar
              name={name}
              club={isClub}
              fileId={club?.avatarId || person?.avatarId}
              size={84}
              radius="26px 20px 24px 22px"
              border={`3px solid ${C.page}`}
              bg={isMe || isClub ? C.ink : C.quiet}
              onClick={isMe || canEditClub ? pickAvatar : undefined}
              title={isMe || canEditClub ? 'change the picture' : name}
            />
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              paddingTop: phone ? 0 : 14,
              marginLeft: 'auto',
              flexWrap: 'wrap',
              justifyContent: 'flex-end',
            }}
          >
            {/* nothing to put in it on somebody else's club, and an empty menu
                is worse than no menu */}
            {hasMenu && (
            <div style={{ position: 'relative' }}>
              <QuietSquare
                ref={moreBtn}
                radius="13px 10px 12px 11px"
                label="more"
                onClick={() => setMenuOpen((v) => !v)}
              >
                <Icon name="dots" size={17} />
              </QuietSquare>
              <Dropdown open={menuOpen} onClose={() => setMenuOpen(false)} anchorRef={moreBtn} width={200}>
                  {(isMe || canEditClub) && (
                    <MenuRow
                      onClick={() => {
                        setMenuOpen(false);
                        setEditing(true);
                      }}
                    >
                      {isClub ? 'edit club' : 'edit profile'}
                    </MenuRow>
                  )}
                  {isClub && club && canDelete && (
                    <MenuRow
                      onClick={() => {
                        setMenuOpen(false);
                        actions.deleteClub(club.id);
                      }}
                    >
                      delete club
                    </MenuRow>
                  )}
                  {isMe && (
                    <>
                      <MenuRow
                        onClick={() => {
                          setMenuOpen(false);
                          actions.go('saved');
                        }}
                      >
                        saved posts
                      </MenuRow>
                      <MenuRow
                        onClick={() => {
                          setMenuOpen(false);
                          actions.go('settings');
                        }}
                      >
                        settings
                      </MenuRow>
                    </>
                  )}
                  {!isMe && !isClub && person && (
                    <MenuRow
                      onClick={() => {
                        setMenuOpen(false);
                        actions.threadWith(person.id);
                      }}
                    >
                      message {person.name.split(' ')[0]}
                    </MenuRow>
                  )}
              </Dropdown>
            </div>
            )}

            <QuietSquare
              radius="10px 13px 11px 12px"
              label={isClub ? 'open the club room' : isMe ? 'your messages' : 'message'}
              onClick={() =>
                isClub && club ? actions.threadForClub(club.id) : person && actions.threadWith(person.id)
              }
            >
              <Icon name="reply" size={17} />
            </QuietSquare>

            {isClub && club && <JoinButton clubId={club.id} canAsk />}

            <button
              type="button"
              onClick={() => (isMe ? setEditing(true) : actions.toggleFollow(ui.profileOf))}
              style={{
                border: `1.5px solid ${C.ink}`,
                background: isMe || follows ? 'none' : C.ink,
                color: isMe || follows ? C.ink : C.page,
                fontSize: 14,
                fontWeight: 800,
                padding: '9px 16px',
                borderRadius: '14px 10px 13px 11px',
                cursor: 'pointer',
                transition: T,
              }}
            >
              {isMe ? 'edit profile' : follows ? 'following' : 'follow'}
            </button>
          </div>
        </div>

        {editing ? (
          <div style={{ marginTop: 12 }}>
            {isClub && club ? (
              <ClubForm club={club} onDone={() => setEditing(false)} />
            ) : (
              <ProfileForm onDone={() => setEditing(false)} />
            )}
          </div>
        ) : (
          <div style={{ marginTop: 12, display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div>
              <div style={{ fontSize: 22, fontWeight: 800 }}>{name}</div>
              <div style={{ fontSize: 14, color: C.quietText }}>
                {isClub
                  ? plural(club?.memberIds.length || 0, 'member', 'members')
                  : [person?.handle, person?.role].filter(Boolean).join(' · ')}
              </div>
            </div>

            {!!person?.bio && (
              <div style={{ fontSize: 16, lineHeight: 1.5, maxWidth: 440, textWrap: 'pretty' }}>
                {person.bio}
              </div>
            )}

            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 16,
                flexWrap: 'wrap',
                fontSize: 14,
                color: C.quietText,
              }}
            >
              {!!(club?.where || person?.room) && (
                <span style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                  <Icon name="pin" size={16} stroke={2} style={{ flex: 'none' }} />
                  {club?.where || person?.room}
                </span>
              )}
              <span style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                <Icon name="calendar" size={16} stroke={2} style={{ flex: 'none' }} />
                {club ? `club since ${new Date(club.createdAt).getFullYear()}` : person?.joined}
              </span>
            </div>

            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 18,
                flexWrap: 'wrap',
                fontSize: 14,
                color: C.quietText,
              }}
            >
              <Count
                value={clubCount}
                word={isClub ? (clubCount === 1 ? 'member' : 'members') : clubCount === 1 ? 'club' : 'clubs'}
              />
              {/* the instagram move: the number is the interesting part until
                  you want the names, and then it is the only thing in the way */}
              <Count
                value={followerCount}
                word={followerCount === 1 ? 'follower' : 'followers'}
                onClick={() => actions.openPeople(ui.profileOf, 'followers')}
              />
              {!isClub && (
                <Count
                  value={followsCount}
                  word="following"
                  onClick={() => actions.openPeople(ui.profileOf, 'following')}
                />
              )}
              <Count value={onAny.length} word={onAny.length === 1 ? 'post' : 'posts'} />
              <Count value={theirMedia.length + theirFiles.length} word="media & files" />
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
              <div style={{ display: 'flex', paddingLeft: 6, flex: 'none' }}>
                {worksWith.slice(0, 2).map((id) => {
                  const w = personById(data, id);
                  return (
                    <Avatar
                      key={id}
                      name={w?.name || ''}
                      fileId={w?.avatarId}
                      size={20}
                      radius="8px 6px 9px 7px"
                      border={`2px solid ${C.page}`}
                      title={w?.name}
                      onClick={() => actions.openProfile(id)}
                      style={{ marginLeft: -6 }}
                    />
                  );
                })}
              </div>
              <span style={{ fontSize: 13, color: C.soft }}>
                {worksWith.length
                  ? (isClub ? 'posting here: ' : 'works with ') +
                    names(
                      worksWith.slice(0, 2).map((id) => personById(data, id)?.name || ''),
                      Math.max(0, worksWith.length - 2),
                    )
                  : 'no posts yet'}
              </span>
            </div>

            {isClub && club && <Members clubId={club.id} />}
          </div>
        )}
      </div>

      <Tabs
        tabs={TABS}
        value={tab}
        onChange={(profileTab) => actions.setUi({ profileTab })}
        style={{ borderBottom: `1px solid ${C.hairline}` }}
      />

      <div ref={tabBody}>

      {showReplies && (
        <div>
          {theirReplies.map((k) => {
            const c = clubById(data, k.clubId);
            return (
              <Hover
                key={k.id}
                as="article"
                onClick={() => actions.openPost(k.postId)}
                style={{
                  display: 'grid',
                  gridTemplateColumns: '40px 1fr',
                  gap: 13,
                  padding: '18px 22px',
                  borderBottom: `1px solid ${C.hairline}`,
                  cursor: 'pointer',
                  transition: `background .35s ${EASE.scribble}`,
                }}
                hoverStyle={{ background: C.tint1 }}
              >
                <Avatar
                  name={name}
                  fileId={person?.avatarId}
                  size={40}
                  radius="14px 11px 15px 12px"
                />
                <div style={{ minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, flexWrap: 'wrap' }}>
                    <span style={{ fontSize: 15, fontWeight: 800 }}>{name}</span>
                    <span style={{ fontSize: 14, color: C.quietText }}>· {since(k.createdAt)}</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 7, marginTop: 3 }}>
                    <Avatar
                      name={c?.name || ''}
                      club
                      fileId={c?.avatarId}
                      size={18}
                      radius="7px 5px 8px 6px"
                    />
                    <span
                      style={{
                        fontSize: 13,
                        color: C.quietText,
                        minWidth: 0,
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      replying to {c?.name} · {k.excerpt}
                    </span>
                  </div>
                  <div style={{ fontSize: 16, lineHeight: 1.5, marginTop: 6, textWrap: 'pretty' }}>
                    {k.text}
                  </div>
                </div>
              </Hover>
            );
          })}
        </div>
      )}

      {showTiles && (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr 1fr',
            gap: 3,
            background: C.hairline,
            borderBottom: `1px solid ${C.hairline}`,
          }}
        >
          {theirMedia.concat(theirFiles).map((x, i) => (
            <Tile
              key={x.it.id}
              it={x.it}
              onOpen={() => {
                if (x.it.kind === 'file') {
                  actions.flash(`attachment · ${x.it.fileName}`);
                  return;
                }
                const list = theirMedia.map((y) => ({
                  itemId: y.it.id,
                  postId: y.post.id,
                  clubId: y.post.clubId,
                  kind: y.it.kind as 'photo' | 'video',
                  fileId: y.it.fileId,
                  caption: y.it.caption || '',
                }));
                actions.openLightbox(list, Math.min(i, list.length - 1));
              }}
            />
          ))}
        </div>
      )}

      {showEmpty && (
        <EmptyCard
          title={
            tab === 'media'
              ? 'nothing uploaded yet'
              : tab === 'replies'
                ? 'no replies yet'
                : tab === 'reposts'
                  ? 'nothing shared on yet'
                  : isMe
                    ? "you haven't posted yet this term"
                    : 'nothing posted this term'
          }
          note={
            tab === 'media'
              ? 'photos, clips and attachments show up here'
              : tab === 'replies'
                ? 'comments on club posts show up here'
                : tab === 'reposts'
                  ? 'posts shared on show up here'
                  : 'posts to a club will show up here'
          }
        />
      )}

      {listed.length > 0 && (
        <div>
          {listed.map((p) => (
            <PostCard key={p.id} post={p} />
          ))}
          <div style={{ padding: '26px 22px 60px' }} />
        </div>
      )}
      </div>
    </div>
  );
}

/**
 * Six drawings and a picture. The swatches are the real thing at a fifth of
 * the size, so what you pick is what you get rather than a name for it.
 */
function BannerPicker({
  anchorRef,
  current,
  hasPicture,
  onPreset,
  onUpload,
  onClear,
  onDone,
}: {
  anchorRef: React.RefObject<HTMLElement | null>;
  current?: string;
  hasPicture: boolean;
  onPreset: (key: string) => void;
  onUpload: () => void;
  onClear: () => void;
  onDone: () => void;
}) {
  return (
    <Dropdown open onClose={onDone} anchorRef={anchorRef} width={320} style={{ padding: 14, gap: 12 }}>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
        {BANNER_PRESETS.map((p) => {
          const on = !hasPicture && (current || BANNER_PRESETS[0].key) === p.key;
          return (
            <Hover
              key={p.key}
              as="button"
              type="button"
              onClick={() => onPreset(p.key)}
              aria-pressed={on}
              title={p.label}
              style={{
                height: 46,
                padding: 0,
                overflow: 'hidden',
                border: `1.5px solid ${on ? C.ink : C.quiet}`,
                borderRadius: '13px 10px 12px 11px',
                background: C.page,
                cursor: 'pointer',
                transition: T,
              }}
              hoverStyle={{ border: `1.5px solid ${C.ink}` }}
            >
              <BannerArt preset={p.key} />
            </Hover>
          );
        })}
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
        <Btn size="sm" style={{ minHeight: 44 }} onClick={onUpload}>
          <Icon name="photo" size={15} stroke={2} />
          {hasPicture ? 'change picture' : 'upload a picture'}
        </Btn>
        {hasPicture && <TextButton onClick={onClear}>use a drawing instead</TextButton>}
        <div style={{ marginLeft: 'auto' }}>
          <TextButton onClick={onDone}>done</TextButton>
        </div>
      </div>
    </Dropdown>
  );
}

/* ---------- editing ---------- */

function ProfileForm({ onDone }: { onDone: () => void }) {
  const { data, actions, mode } = useFranker();
  const me = meOf(data);
  const [name, setName] = useState(me?.name || '');
  const [handle, setHandle] = useState(me?.handle || '');
  const [role, setRole] = useState(me?.role || '');
  const [room, setRoom] = useState(me?.room || '');
  const [bio, setBio] = useState(me?.bio || '');

  const save = () => {
    if (!name.trim()) return;
    actions.saveProfile({
      name: name.trim().toLowerCase(),
      handle: handle.trim() || handleFor(name),
      role: role.trim(),
      room: room.trim(),
      bio: bio.trim(),
    });
    onDone();
  };

  return (
    <FormCard>
      <div style={{ fontSize: 15, fontWeight: 800 }}>edit profile</div>
      <Label>name</Label>
      <Field value={name} onChange={(e) => setName(e.target.value)} placeholder="mira okonjo" />
      {mode === 'local' ? (
        <>
          <Label>handle</Label>
          <Field value={handle} onChange={(e) => setHandle(e.target.value)} placeholder="@mira" />
        </>
      ) : (
        <div style={{ fontSize: 13, color: C.quietText }}>
          you're {me?.handle} · change your username in settings
        </div>
      )}
      <Label>what you do</Label>
      <Field value={role} onChange={(e) => setRole(e.target.value)} placeholder="year 11 · optics team" />
      <Label>where to find you</Label>
      <Field value={room} onChange={(e) => setRoom(e.target.value)} placeholder="lab B · microscope bench" />
      <Label>bio</Label>
      <Field value={bio} onChange={(e) => setBio(e.target.value)} placeholder="what you keep working on" />
      <div style={{ display: 'flex', gap: 8, marginTop: 2 }}>
        <Btn onClick={save} disabled={!name.trim()}>
          save
        </Btn>
        <TextButton onClick={onDone}>cancel</TextButton>
      </div>
    </FormCard>
  );
}

function ClubForm({
  club,
  onDone,
}: {
  club: { id: string; name: string; where: string; handle?: string };
  onDone: () => void;
}) {
  const { actions } = useFranker();
  const [name, setName] = useState(club.name);
  const [where, setWhere] = useState(club.where);
  const [handle, setHandle] = useState((club.handle || '').replace(/^@/, ''));

  const tag = usernameOf(handle) || handleForClub(name);
  const badTag = !USERNAME_RULE.test(tag);

  const save = () => {
    if (!name.trim() || badTag) return;
    actions.updateClub(club.id, {
      name: name.trim().toLowerCase(),
      where: where.trim(),
      handle: tag,
    });
    onDone();
  };

  return (
    <FormCard>
      <div style={{ fontSize: 15, fontWeight: 800 }}>edit club</div>
      <Label>name</Label>
      <Field value={name} onChange={(e) => setName(e.target.value)} />
      <Label>tag · how people write about it</Label>
      <Field
        value={handle}
        onChange={(e) => setHandle(e.target.value)}
        placeholder={handleForClub(name)}
        autoCapitalize="none"
        spellCheck={false}
      />
      <div style={{ fontSize: 12, fontWeight: 700, color: badTag ? C.ink : C.quietText, paddingLeft: 2 }}>
        {badTag ? '3 to 20 of a-z, 0-9 or _' : `@${tag}`}
      </div>
      <Label>where and when it meets</Label>
      <Field value={where} onChange={(e) => setWhere(e.target.value)} />
      <div style={{ display: 'flex', gap: 8, marginTop: 2 }}>
        <Btn onClick={save} disabled={!name.trim() || badTag}>
          save
        </Btn>
        <TextButton onClick={onDone}>cancel</TextButton>
      </div>
    </FormCard>
  );
}

/**
 * The club's roster, and the door beside it. On this device a member is a name
 * you type, because there is nobody else to ask. On a server nobody is put on a
 * roster without agreeing to it: a member sends an invitation — to an account
 * by @username, or to an email address that has not signed up yet — and the
 * people asking to come in are answered here too.
 */
function Members({ clubId }: { clubId: string }) {
  const { data, actions, mode } = useFranker();
  const club = clubById(data, clubId);
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  if (!club) return null;

  const server = mode === 'server';
  const iAmIn = !!data.meId && club.memberIds.includes(data.meId);
  const iAmAdmin = isAdminOf(data, clubId);
  const invites = pendingInvitesOf(data, clubId);
  const requests = pendingRequestsOf(data, clubId);

  const typed = name.trim().toLowerCase();
  const isEmail = /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(typed);
  const candidates =
    server && typed && !isEmail
      ? data.people
          .filter((p) => !club.memberIds.includes(p.id))
          .filter((p) => !invites.some((i) => i.personId === p.id))
          .filter((p) => `${p.name} ${p.handle}`.toLowerCase().includes(typed))
          .slice(0, 6)
      : [];

  const add = () => {
    if (!typed) return;
    if (server) {
      if (isEmail) {
        actions.inviteToClub(clubId, { email: typed });
        setName('');
        setAdding(false);
        return;
      }
      const exact = candidates.find((p) => p.handle === `@${typed.replace(/^@/, '')}`) || candidates[0];
      if (!exact) return;
      pick(exact.id);
      return;
    }
    actions.requireMe('add a member', () => {
      actions.addMember(clubId, { name: typed });
      setName('');
      setAdding(false);
    });
  };

  const pick = (personId: string) => {
    actions.requireMe(server ? 'invite somebody' : 'add a member', () => {
      if (server) actions.inviteToClub(clubId, { personId });
      else actions.addMember(clubId, { personId });
      setName('');
      setAdding(false);
    });
  };

  return (
    <div
      style={{
        border: `1.5px solid ${C.hairline}`,
        borderRadius: '15px 11px 14px 12px',
        padding: 12,
        display: 'flex',
        flexDirection: 'column',
        gap: 6,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '2px 2px 4px' }}>
        <div style={{ fontSize: 12, fontWeight: 700, color: C.quietText }}>members</div>
        {/* only somebody already inside can open the door */}
        {(!server || iAmIn) && (
          <TextButton style={{ marginLeft: 'auto' }} onClick={() => setAdding((v) => !v)}>
            {adding ? 'cancel' : server ? 'invite' : 'add member'}
          </TextButton>
        )}
      </div>

      {adding && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, paddingBottom: 4 }}>
          <div style={{ display: 'flex', gap: 8 }}>
            <Field
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && add()}
              placeholder={server ? '@username, or an email address' : 'their name'}
              style={{ padding: '9px 12px' }}
            />
            <Btn
              size="sm"
              onClick={add}
              disabled={server ? !isEmail && !candidates.length : !typed}
            >
              {server ? 'invite' : 'add'}
            </Btn>
          </div>
          {server && isEmail && (
            <div style={{ fontSize: 12, color: C.quietText, paddingLeft: 2, lineHeight: 1.5 }}>
              nothing is emailed yet — the invitation waits here until somebody signs up with
              that address, then it is theirs to accept.
            </div>
          )}
          {server && typed && !isEmail && !candidates.length && (
            <div style={{ fontSize: 12, color: C.quietText, paddingLeft: 2 }}>
              nobody by that name has an account — try their email address
            </div>
          )}
          {candidates.map((p) => (
            <Hover
              key={p.id}
              as="button"
              type="button"
              onClick={() => pick(p.id)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                textAlign: 'left',
                border: 'none',
                background: 'none',
                padding: '6px 4px',
                borderRadius: '11px 8px 10px 9px',
                fontFamily: 'inherit',
                fontSize: 14,
                fontWeight: 700,
                color: C.ink,
                cursor: 'pointer',
                minHeight: 44,
                transition: `background .3s ${EASE.scribble}`,
              }}
              hoverStyle={{ background: C.tint3 }}
            >
              <Avatar name={p.name} fileId={p.avatarId} size={26} radius="10px 8px 11px 9px" />
              {p.name}
              <span style={{ color: C.quietText, fontWeight: 400 }}>{p.handle}</span>
            </Hover>
          ))}
        </div>
      )}

      {club.memberIds.map((id) => {
        const m = personById(data, id);
        if (!m) return null;
        const isAdmin = club.adminIds.length ? club.adminIds.includes(id) : club.createdBy === id;
        const lastAdmin = isAdmin && club.adminIds.length <= 1;
        return (
          <div key={id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '5px 2px' }}>
            <Avatar
              name={m.name}
              fileId={m.avatarId}
              size={26}
              radius="10px 8px 11px 9px"
              title={m.name}
              onClick={() => actions.openProfile(m.id)}
            />
            <Hover
              as="button"
              type="button"
              onClick={() => actions.openProfile(m.id)}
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
                transition: `color .35s ${EASE.scribble}`,
              }}
              hoverStyle={{ color: C.soft }}
            >
              {m.name}
              {id === data.meId && <span style={{ color: C.quietText, fontWeight: 400 }}> · you</span>}
            </Hover>

            {isAdmin && (
              <span
                style={{
                  flex: 'none',
                  fontSize: 11,
                  fontWeight: 800,
                  color: C.soft,
                  border: `1.5px solid ${C.hairline}`,
                  padding: '2px 7px',
                  borderRadius: '8px 6px 9px 7px',
                }}
              >
                admin
              </span>
            )}

            {/* Only an administrator takes somebody off a roster, and leaving
                is always your own to do. The last admin cannot step down or be
                removed — 0012 refuses it on the server too, because a club
                with nobody able to administer it has no way back. */}
            {iAmAdmin && id !== data.meId && (
              <TextButton onClick={() => actions.setClubAdmin(clubId, id, !isAdmin)}>
                {isAdmin ? (lastAdmin ? '' : 'not admin') : 'make admin'}
              </TextButton>
            )}
            {id === data.meId ? (
              !lastAdmin && !club.general && (
                <TextButton onClick={() => actions.removeMember(clubId, id)}>leave</TextButton>
              )
            ) : (
              iAmAdmin && <TextButton onClick={() => actions.removeMember(clubId, id)}>remove</TextButton>
            )}
          </div>
        );
      })}

      {/* Sent, and not yet answered. Visible to the club so nobody invites the
          same person three times. */}
      {iAmIn && invites.length > 0 && (
        <>
          <Divider>invited</Divider>
          {invites.map((i) => {
            const who = i.personId ? personById(data, i.personId) : undefined;
            return (
              <div key={i.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '5px 2px' }}>
                <Avatar
                  name={who?.name || i.email || '?'}
                  fileId={who?.avatarId}
                  size={26}
                  radius="10px 8px 11px 9px"
                  bg={C.soft}
                />
                <div
                  style={{
                    flex: 1,
                    minWidth: 0,
                    fontSize: 14,
                    fontWeight: 700,
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {who?.name || i.email}
                  <span style={{ color: C.quietText, fontWeight: 400 }}>
                    {' · '}
                    {who ? 'waiting on them' : 'waiting on an account'}
                  </span>
                </div>
                <TextButton onClick={() => actions.revokeInvite(i.id)}>withdraw</TextButton>
              </div>
            );
          })}
        </>
      )}

      {/* Asked to come in. Only a member sees these — the read policy says so. */}
      {iAmIn && requests.length > 0 && (
        <>
          <Divider>asking to join</Divider>
          {requests.map((r) => {
            const who = personById(data, r.personId);
            return (
              <div key={r.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '5px 2px' }}>
                <Avatar
                  name={who?.name || '?'}
                  fileId={who?.avatarId}
                  size={26}
                  radius="10px 8px 11px 9px"
                  title={who?.name}
                  onClick={() => who && actions.openProfile(who.id)}
                />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 14, fontWeight: 700 }}>{who?.name || 'somebody'}</div>
                  {!!r.note && (
                    <div style={{ fontSize: 12, color: C.quietText, lineHeight: 1.5 }}>{r.note}</div>
                  )}
                </div>
                <Btn size="sm" onClick={() => actions.answerRequest(r.id, true)}>
                  let them in
                </Btn>
                <TextButton onClick={() => actions.answerRequest(r.id, false)}>no</TextButton>
              </div>
            );
          })}
        </>
      )}
    </div>
  );
}

/** a labelled hairline inside the roster card */
function Divider({ children }: { children: React.ReactNode }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 2px 2px' }}>
      <div style={{ fontSize: 12, fontWeight: 700, color: C.quietText }}>{children}</div>
      <div style={{ flex: 1, height: 1, background: C.hairline }} />
    </div>
  );
}

/* ---------- bits ---------- */

/**
 * A number and what it counts. Given an `onClick` it is a button — same type,
 * same baseline, so a row of counts reads as one line whether or not the
 * individual numbers happen to lead anywhere.
 */
function Count({ value, word, onClick }: { value: number; word: string; onClick?: () => void }) {
  const inner = (
    <>
      <strong style={{ color: C.ink, fontWeight: 800 }}>{value}</strong> {word}
    </>
  );
  if (!onClick) return <span style={{ whiteSpace: 'nowrap' }}>{inner}</span>;
  return (
    <Hover
      as="button"
      type="button"
      onClick={onClick}
      style={{
        whiteSpace: 'nowrap',
        border: 'none',
        background: 'none',
        padding: 0,
        margin: 0,
        fontFamily: 'inherit',
        fontSize: 'inherit',
        color: C.quietText,
        cursor: 'pointer',
        transition: T,
      }}
      hoverStyle={{ color: C.ink }}
    >
      {inner}
    </Hover>
  );
}

function MenuRow({ children, onClick }: { children: React.ReactNode; onClick: () => void }) {
  return (
    <Hover
      as="button"
      type="button"
      onClick={onClick}
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 10,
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
      {children}
    </Hover>
  );
}

function QuietSquare({
  children,
  radius,
  label,
  onClick,
  ref,
}: {
  children: React.ReactNode;
  radius: string;
  label: string;
  onClick?: () => void;
  /** so a menu can measure the button it hangs off */
  ref?: React.Ref<HTMLElement>;
}) {
  return (
    <Hover
      as="button"
      type="button"
      ref={ref}
      aria-label={label}
      title={label}
      onClick={onClick}
      style={{
        display: 'grid',
        placeItems: 'center',
        /* the system's floor is 44px; these two sat at 36 */
        width: 44,
        height: 44,
        border: `1.5px solid ${C.quiet}`,
        background: 'none',
        color: C.quietText,
        borderRadius: radius,
        cursor: 'pointer',
        transition: T,
      }}
      hoverStyle={{ border: `1.5px solid ${C.ink}`, color: C.ink }}
    >
      {children}
    </Hover>
  );
}

function Tile({ it, onOpen }: { it: PostItem; onOpen: () => void }) {
  const label = it.kind === 'file' ? it.fileName : it.caption;
  return (
    <Hover
      data-media={it.id}
      onClick={(e: React.MouseEvent) => {
        armMedia(it.id, e.currentTarget as HTMLElement);
        onOpen();
      }}
      title={label}
      style={{
        position: 'relative',
        height: 172,
        background: C.page,
        overflow: 'hidden',
        display: 'grid',
        placeItems: 'center',
        cursor: 'pointer',
        transition: `opacity .35s ${EASE.scribble}`,
      }}
      hoverStyle={{ opacity: 0.84 }}
    >
      {it.kind === 'photo' && <PhotoFill fileId={it.fileId} label={label} />}
      {it.kind === 'video' && <VideoPoster fileId={it.fileId} label={label} />}

      {it.kind === 'file' && (
        <div
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            width: '100%',
            height: '100%',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 9,
            padding: 16,
            background: 'rgba(255,255,255,.5)',
          }}
        >
          <Icon name="file" size={30} stroke={1.9} color={C.ink} />
          <div
            style={{
              fontSize: 13,
              fontWeight: 800,
              color: C.ink,
              textAlign: 'center',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
              maxWidth: '100%',
            }}
          >
            {it.fileName}
          </div>
          <div style={{ fontSize: 11, fontWeight: 700, color: C.quietText, textAlign: 'center' }}>
            {fileKind(it.fileName || '', it.mime)}
            {it.fileSize ? ` · ${bytes(it.fileSize)}` : ''}
          </div>
        </div>
      )}

      {it.kind === 'video' && (
        <div
          style={{
            position: 'relative',
            width: 48,
            height: 48,
            border: `2.5px solid ${C.ink}`,
            borderRadius: '26px 22px 25px 23px',
            background: C.page,
            display: 'grid',
            placeItems: 'center',
          }}
        >
          <Icon name="play" size={20} stroke={1.9} color={C.ink} />
        </div>
      )}

      {it.kind !== 'file' && <KindBadge kind={it.kind === 'video' ? 'video' : 'photo'} />}
    </Hover>
  );
}
