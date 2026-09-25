import { useLayoutEffect, useRef, useState } from 'react';
import { Icon, type IconName } from '@/components/icons/Icon';
import { Avatar } from '@/components/primitives/Avatar';
import { Btn, EmptyCard, Field, TextButton } from '@/components/primitives/Controls';
import { Dropdown } from '@/components/primitives/Dropdown';
import { RichText } from '@/components/primitives/RichText';
import { useMentions } from '@/components/primitives/MentionBox';
import type { Data, Message, Thread } from '@/data/types';
import { pickFiles, putFile, putPicture, useFileUrl } from '@/lib/files';
import { prepareImage, usePicture } from '@/lib/images';
import { plural, since, url } from '@/lib/format';
import { Hover } from '@/lib/hover';
import { useBackClose } from '@/lib/backstack';
import { firstLink } from '@/lib/links';
import { LinkCard } from '@/components/feed/LinkCard';
import { arm, play, useArrival } from '@/lib/motion';
import {
  clubById,
  isUnread,
  personById,
  threadName,
  threadOthers,
  threadTitleId,
  useFranker,
} from '@/state/store';
import { C, EASE, T } from '@/styles/theme';

const ATTACH_MENU: { label: string; icon: IconName; accept: string }[] = [
  { label: 'photo', icon: 'photo', accept: 'image/*' },
  { label: 'video', icon: 'video', accept: 'video/*' },
  { label: 'attachment', icon: 'file', accept: '*/*' },
];

/**
 * Dms, club rooms and groups in one list. All three are the same thread with a
 * different subject, so `multi` — more than two people in it — is what the
 * rendering actually turns on: who said this, and whose face is next to it.
 */
export function MessagesScreen({ phone }: { phone: boolean }) {
  const { data, ui, actions } = useFranker();
  const threads = [...data.threads].sort((a, b) => lastAt(b) - lastAt(a));
  const active = data.threads.find((t) => t.id === ui.openThread) || null;
  const multi = !!active && active.kind !== 'dm';

  const showList = phone ? !active : true;
  const showBlank = !phone && !active;

  /* Opening a chat on a phone is a step in, closing it a step back out, and
     each slides from the side it came from. On a desktop both panes are
     already on screen, so the conversation just settles into place. */
  const listRef = useRef<HTMLDivElement>(null);
  const paneRef = useRef<HTMLDivElement>(null);
  /* on a phone a chat is a screen of its own, and back returns to the list */
  useBackClose(phone && !!active, actions.closeThread, 'thread');
  const was = useRef(active?.id);
  useLayoutEffect(() => {
    const before = was.current;
    was.current = active?.id;
    if (before === active?.id) return;
    if (!phone) {
      play(paneRef.current, [{ opacity: 0 }, { opacity: 1 }], 220);
      return;
    }
    if (active) play(paneRef.current, [{ opacity: 0, translate: '28px 0' }, { opacity: 1, translate: '0 0' }]);
    else play(listRef.current, [{ opacity: 0, translate: '-28px 0' }, { opacity: 1, translate: '0 0' }]);
  }, [active?.id, phone]);

  return (
    <div style={{ display: 'flex', alignItems: 'stretch', minHeight: 0, flex: 1 }}>
      {showList && (
        <div
          ref={listRef}
          style={{
            width: phone ? '100%' : '30%',
            flex: 'none',
            borderRight: phone ? 'none' : `1px solid ${C.hairline}`,
            overflowY: 'auto',
          }}
        >
          {/* the same shape as every other header in the app: a title at 15/800
              and a control at least 44 tall beside it, not a 12px label and a
              text link */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              minHeight: 60,
              padding: '9px 14px',
              borderBottom: `1px solid ${C.hairline}`,
            }}
          >
            <div style={{ fontSize: 15, fontWeight: 800 }}>
              {threads.length ? plural(threads.length, 'chat', 'chats') : 'chats'}
            </div>
            <Btn
              size="sm"
              variant="secondary"
              style={{ marginLeft: 'auto', minHeight: 44 }}
              onClick={() => actions.setUi({ newChatOpen: !ui.newChatOpen })}
            >
              {ui.newChatOpen ? 'cancel' : 'new chat'}
            </Btn>
          </div>

          {ui.newChatOpen && <NewChat />}

          {threads.map((t) => (
            <ThreadRow key={t.id} thread={t} phone={phone} />
          ))}

          {!threads.length && !ui.newChatOpen && (
            <EmptyCard
              title="no chats yet"
              note="you can message anyone at your school, start a group, or open the room of a club you are in."
              action={<Btn onClick={() => actions.setUi({ newChatOpen: true })}>new chat</Btn>}
            />
          )}
        </div>
      )}

      {showBlank && (
        <div style={{ flex: 1, minWidth: 0, display: 'grid', placeItems: 'center', padding: 40 }}>
          <div style={{ textAlign: 'center', maxWidth: 260 }}>
            <Icon
              name="reply"
              size={46}
              stroke={1.6}
              color={C.quiet}
              style={{ margin: '0 auto 12px' }}
            />
            <div style={{ fontSize: 15, fontWeight: 800 }}>pick a chat</div>
            <div style={{ fontSize: 13, color: C.quietText, marginTop: 4 }}>
              your chats are listed on the left
            </div>
          </div>
        </div>
      )}

      {active && (
        <div ref={paneRef} style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
          <ThreadHeader thread={active} phone={phone} />

          {/* Column-reverse, newest first in the DOM: the browser keeps a
              reversed scroller pinned to its end, so a chat opens at the
              latest message and stays there as new ones push the older ones
              up — no scroll bookkeeping, no jump when a bubble grows in. It
              is keyed by thread so each chat starts at its own bottom. */}
          <div
            key={active.id}
            style={{
              flex: 1,
              overflowY: 'auto',
              overscrollBehavior: 'contain',
              padding: '20px 22px 8px',
              display: 'flex',
              flexDirection: 'column-reverse',
              gap: 2,
            }}
          >
            {active.msgs.length === 0 && (
              <div style={{ fontSize: 13, color: C.quietText, textAlign: 'center', padding: 24 }}>
                no messages yet
              </div>
            )}
            {active.msgs
              .map((m, i) => (
                <Bubble key={m.id} m={m} prev={active.msgs[i - 1]} multi={multi} threadId={active.id} />
              ))
              .reverse()}
          </div>

          <ThreadComposer thread={active} />
        </div>
      )}
    </div>
  );
}

function lastAt(t: Thread): number {
  return t.msgs[t.msgs.length - 1]?.createdAt || 0;
}

/** who spoke last, and what they said */
function lastLine(data: Data, t: Thread): string {
  const last = t.msgs[t.msgs.length - 1];
  if (!last) return 'no messages yet';
  const mine = last.personId === data.meId;
  const prefix =
    t.kind !== 'dm'
      ? mine
        ? 'you: '
        : `${(personById(data, last.personId)?.name || '').split(' ')[0]}: `
      : mine
        ? 'you: '
        : '';
  const body =
    last.text ||
    (last.sharePostId
      ? `shared a post from ${clubById(data, data.posts.find((p) => p.id === last.sharePostId)?.clubId || '')?.name || 'a club'}`
      : '') ||
    (last.media.length
      ? `sent ${last.media.length > 1 ? `${last.media.length} items` : `a ${kindWord(last.media[0].mime)}`}`
      : '');
  return prefix + body;
}

function kindWord(mime: string): string {
  if (mime.startsWith('image/')) return 'photo';
  if (mime.startsWith('video/')) return 'clip';
  return 'file';
}

/**
 * Who to talk to: a club's room, one person, or a group of them.
 *
 * Group mode is the same list of people with the rows selecting instead of
 * opening, because a group is a dm with more than one name on it and there is
 * no reason to make it a different screen.
 */
function NewChat() {
  const { data, actions } = useFranker();
  const people = data.people.filter((p) => p.id !== data.meId);
  const clubs = data.clubs;
  const [group, setGroup] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  const [title, setTitle] = useState('');

  const toggle = (id: string) =>
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));

  if (!people.length && !clubs.length) {
    return (
      <div style={{ padding: '14px 16px', fontSize: 13, color: C.quietText, lineHeight: 1.5 }}>
        there is nobody to message yet. anyone who signs up at your school shows up here.
      </div>
    );
  }

  return (
    <div style={{ padding: '10px 12px', borderBottom: `1px solid ${C.hairline}` }}>
      {people.length > 1 && (
        <div style={{ display: 'flex', gap: 8, padding: '2px 2px 8px' }}>
          <Btn
            size="sm"
            variant={group ? 'primary' : 'secondary'}
            style={{ minHeight: 44 }}
            onClick={() => {
              setGroup(!group);
              setPicked([]);
              setTitle('');
            }}
          >
            {group ? 'one person at a time' : 'new group'}
          </Btn>
        </div>
      )}

      {group ? (
        <>
          <PickerLabel>who is in it</PickerLabel>
          {people.map((p) => (
            <PickerRow
              key={p.id}
              name={p.name}
              fileId={p.avatarId}
              picked={picked.includes(p.id)}
              onClick={() => toggle(p.id)}
            />
          ))}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, padding: '10px 2px 4px' }}>
            <Field
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="name it (optional)"
              style={{ padding: '10px 13px' }}
            />
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <Btn
                disabled={picked.length < 2}
                onClick={() => {
                  actions.threadWithPeople(picked, title);
                  setGroup(false);
                  setPicked([]);
                  setTitle('');
                }}
              >
                start
              </Btn>
              <span style={{ fontSize: 12, fontWeight: 700, color: C.quietText }}>
                {picked.length < 2 ? 'pick at least two' : plural(picked.length, 'person', 'people')}
              </span>
            </div>
          </div>
        </>
      ) : (
        <>
          {clubs.length > 0 && <PickerLabel>club rooms</PickerLabel>}
          {clubs.map((c) => (
            <PickerRow
              key={c.id}
              name={c.name}
              club
              fileId={c.avatarId}
              onClick={() => actions.threadForClub(c.id)}
            />
          ))}
          {people.length > 0 && <PickerLabel>people</PickerLabel>}
          {people.map((p) => (
            <PickerRow
              key={p.id}
              name={p.name}
              fileId={p.avatarId}
              onClick={() => actions.threadWith(p.id)}
            />
          ))}
        </>
      )}
    </div>
  );
}

function PickerLabel({ children }: { children: React.ReactNode }) {
  return (
    <div style={{ padding: '7px 6px 5px', fontSize: 12, fontWeight: 700, color: C.quietText }}>
      {children}
    </div>
  );
}

function PickerRow({
  name,
  club = false,
  fileId,
  picked,
  onClick,
}: {
  name: string;
  club?: boolean;
  fileId?: string;
  /** undefined means this row opens something; a boolean means it selects */
  picked?: boolean;
  onClick: () => void;
}) {
  return (
    <Hover
      as="button"
      type="button"
      onClick={onClick}
      aria-pressed={picked}
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 10,
        width: '100%',
        minHeight: 44,
        textAlign: 'left',
        border: 'none',
        background: picked ? C.tint3 : 'none',
        color: C.ink,
        fontFamily: 'inherit',
        fontSize: 14,
        fontWeight: 700,
        padding: '8px 6px',
        borderRadius: '11px 8px 10px 9px',
        cursor: 'pointer',
        transition: `background .3s ${EASE.scribble}`,
      }}
      hoverStyle={{ background: C.tint2 }}
    >
      <Avatar name={name} club={club} fileId={fileId} size={30} radius="11px 8px 12px 9px" />
      <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis' }}>{name}</span>
      {picked !== undefined && (
        <span
          style={{
            flex: 'none',
            display: 'grid',
            placeItems: 'center',
            width: 22,
            height: 22,
            border: `1.5px solid ${picked ? C.ink : C.quiet}`,
            background: picked ? C.ink : 'none',
            color: C.page,
            borderRadius: '8px 6px 9px 7px',
            transition: T,
          }}
        >
          {picked && <Icon name="check" size={14} stroke={2.4} color={C.page} />}
        </span>
      )}
    </Hover>
  );
}

function ThreadRow({ thread: t, phone }: { thread: Thread; phone: boolean }) {
  const { data, actions } = useFranker();
  const room = t.kind === 'room';
  const group = t.kind === 'group';
  const subject = threadTitleId(t);
  const club = room ? clubById(data, subject) : undefined;
  const person = t.kind === 'dm' ? personById(data, subject) : undefined;
  const name = threadName(data, t);
  const unread = isUnread(data, t);
  const last = t.msgs[t.msgs.length - 1];

  return (
    <Hover
      as="button"
      type="button"
      onClick={() => actions.openThread(t.id)}
      style={{
        display: 'grid',
        width: '100%',
        gridTemplateColumns: phone ? '44px 1fr' : '38px 1fr',
        gap: 12,
        textAlign: 'left',
        border: 'none',
        borderBottom: `1px solid ${C.hairline}`,
        background: unread ? 'rgba(255,255,255,.4)' : 'none',
        padding: phone ? '16px 18px' : '14px 16px',
        cursor: 'pointer',
        fontFamily: 'inherit',
        transition: `background .35s ${EASE.scribble}`,
      }}
      hoverStyle={{ background: 'rgba(255,255,255,.55)' }}
    >
      <Avatar
        name={name}
        club={room}
        fileId={club?.avatarId || person?.avatarId}
        size={phone ? 44 : 38}
        radius={room ? '15px 11px 14px 12px' : '14px 11px 15px 12px'}
        title={name}
        /* a group is about nobody in particular, so its avatar is not a door */
        onClick={
          group
            ? undefined
            : (e) => {
                e.stopPropagation();
                actions.openProfile(subject, room);
              }
        }
      />
      <span style={{ minWidth: 0, display: 'block' }}>
        <span style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
          <span
            style={{
              fontSize: 15,
              fontWeight: 800,
              color: C.ink,
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            {name}
          </span>
          {(room || group) && (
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
              {room ? 'club' : 'group'}
            </span>
          )}
          <span style={{ fontSize: 13, color: C.quietText, marginLeft: 'auto', flex: 'none' }}>
            {last ? since(last.createdAt) : ''}
          </span>
          {unread && (
            <span
              style={{
                width: 9,
                height: 9,
                flex: 'none',
                background: C.ink,
                borderRadius: '4px 3px 4px 3px',
              }}
            />
          )}
        </span>
        <span
          style={{
            display: 'block',
            fontSize: 14,
            lineHeight: 1.5,
            color: unread ? C.ink : C.soft,
            fontWeight: unread ? 700 : 400,
            marginTop: 3,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
        >
          {lastLine(data, t)}
        </span>
        <span
          style={{
            display: phone ? 'block' : 'none',
            fontSize: 12,
            fontWeight: 700,
            color: C.quietText,
            marginTop: 5,
          }}
        >
          {room
            ? `${plural(t.msgs.length, 'message', 'messages')} · club room`
            : group
              ? plural(t.memberIds.length, 'person', 'people')
              : person?.role || ''}
        </span>
      </span>
    </Hover>
  );
}

function ThreadHeader({ thread: t, phone }: { thread: Thread; phone: boolean }) {
  const { data, actions } = useFranker();
  const room = t.kind === 'room';
  const group = t.kind === 'group';
  const subject = threadTitleId(t);
  const club = room ? clubById(data, subject) : undefined;
  const person = t.kind === 'dm' ? personById(data, subject) : undefined;
  const name = threadName(data, t);
  const [renaming, setRenaming] = useState(false);
  const [draft, setDraft] = useState('');

  const sub = room
    ? `${plural(t.msgs.length, 'message', 'messages')} · everyone in the club`
    : group
      ? threadOthers(data, t)
          .map((p) => p.name.split(' ')[0])
          .join(', ') || plural(t.memberIds.length, 'person', 'people')
      : person?.role || '';

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 12,
        padding: '14px 22px',
        borderBottom: `1px solid ${C.hairline}`,
        flex: 'none',
      }}
    >
      <Hover
        as="button"
        type="button"
        onClick={actions.closeThread}
        style={{
          flex: 'none',
          display: phone ? 'grid' : 'none',
          placeItems: 'center',
          width: 34,
          height: 34,
          border: 'none',
          background: 'none',
          color: C.ink,
          borderRadius: '12px 9px 11px 10px',
          cursor: 'pointer',
          transition: `background .35s ${EASE.scribble}`,
        }}
        hoverStyle={{ background: 'rgba(255,255,255,.7)' }}
      >
        <Icon name="back" size={20} stroke={2.1} />
      </Hover>
      <Avatar
        name={name}
        club={room}
        fileId={club?.avatarId || person?.avatarId}
        size={36}
        radius={room ? '13px 10px 12px 11px' : '12px 10px 13px 11px'}
        title={name}
        onClick={group ? undefined : () => actions.openProfile(subject, room)}
      />

      {renaming ? (
        <div style={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
          <Field
            autoFocus
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                actions.renameThread(t.id, draft);
                setRenaming(false);
              }
              if (e.key === 'Escape') setRenaming(false);
            }}
            placeholder="name this group"
            style={{ padding: '9px 12px' }}
          />
          <Btn
            size="sm"
            style={{ minHeight: 44 }}
            onClick={() => {
              actions.renameThread(t.id, draft);
              setRenaming(false);
            }}
          >
            save
          </Btn>
          <TextButton onClick={() => setRenaming(false)}>cancel</TextButton>
        </div>
      ) : (
        <>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div
              style={{
                fontSize: 16,
                fontWeight: 800,
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              {name}
            </div>
            {!!sub && (
              <div
                style={{
                  fontSize: 12,
                  fontWeight: 700,
                  color: C.quietText,
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                {sub}
              </div>
            )}
          </div>
          {group && (
            <Btn
              size="sm"
              variant="secondary"
              style={{ minHeight: 44 }}
              onClick={() => {
                setDraft(t.title || '');
                setRenaming(true);
              }}
            >
              {t.title ? 'rename' : 'name it'}
            </Btn>
          )}
        </>
      )}
    </div>
  );
}

function Bubble({ m, prev, multi, threadId }: { m: Message; prev?: Message; multi: boolean; threadId: string }) {
  const { data, actions } = useFranker();
  const rowRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLDivElement>(null);
  const bubbleRef = useRef<HTMLDivElement>(null);
  /* what you sent leaves the box you typed it in and becomes a bubble on the
     way: it is the bubble that flies, so light words never cross the thread
     without the ink behind them */
  useArrival(m.id, rowRef, {
    kind: `msg:${threadId}`,
    text: () => (textRef.current ? bubbleRef.current : null),
    type: () => textRef.current,
  });
  const mine = m.personId === data.meId;
  const who = personById(data, m.personId);
  const shared = m.sharePostId ? data.posts.find((p) => p.id === m.sharePostId) : null;
  const sharedClub = shared ? clubById(data, shared.clubId) : null;
  const sharedImg = shared ? shared.items.find((x) => x.kind === 'photo' && x.fileId) : null;
  const newSender = !prev || prev.personId !== m.personId;
  const showAvatar = multi && !mine && newSender;
  const spacer = multi && !mine && !newSender;
  const groupGap = !prev || prev.personId !== m.personId ? 10 : 2;

  const time = (
    <span
      style={{
        flex: 'none',
        fontSize: 11,
        fontWeight: 700,
        color: C.quietText,
        paddingBottom: 4,
        whiteSpace: 'nowrap',
      }}
    >
      {since(m.createdAt)}
    </span>
  );

  return (
    <div
      ref={rowRef}
      style={{
        display: 'flex',
        alignItems: 'flex-end',
        gap: 9,
        maxWidth: '82%',
        alignSelf: mine ? 'flex-end' : 'flex-start',
        marginTop: groupGap,
      }}
    >
      {mine && time}
      {showAvatar && (
        <Avatar
          name={who?.name || ''}
          fileId={who?.avatarId}
          size={30}
          radius="11px 8px 12px 9px"
          title={who?.name}
          onClick={() => who && actions.openProfile(who.id)}
        />
      )}
      {spacer && <span style={{ width: 30, flex: 'none' }} />}

      <div style={{ minWidth: 0 }}>
        {multi && !mine && newSender && (
          <Hover
            as="button"
            type="button"
            onClick={() => who && actions.openProfile(who.id)}
            style={{
              display: 'block',
              border: 'none',
              background: 'none',
              padding: '0 0 5px 3px',
              fontFamily: 'inherit',
              fontSize: 12,
              fontWeight: 800,
              color: C.soft,
              cursor: 'pointer',
              transition: `color .35s ${EASE.scribble}`,
            }}
            hoverStyle={{ color: C.ink }}
          >
            {who?.name}
          </Hover>
        )}
        {/* Every other surface in franker separates with a flat tint over the
            page and a hairline. These two were the exception: a translucent
            ink and a backdrop blur, which is the one effect the design reserves
            for the sticky header. Solid ink and tint2, like everything else. */}
        <div
          ref={bubbleRef}
          style={{
            minWidth: 0,
            background: mine ? C.ink : C.tint2,
            color: mine ? C.page : C.ink,
            border: `1.5px solid ${mine ? C.ink : C.quiet}`,
            borderRadius: mine ? '17px 14px 7px 16px' : '14px 17px 16px 7px',
            padding: '10px 14px',
          }}
        >
          {shared && (
            <button
              type="button"
              onClick={() => actions.openPost(shared.id)}
              style={{
                display: 'block',
                width: '100%',
                textAlign: 'left',
                border: `1.5px solid ${mine ? 'rgba(233,233,233,.45)' : C.quiet}`,
                background: mine ? 'rgba(233,233,233,.12)' : C.tint2,
                borderRadius: '14px 10px 13px 11px',
                padding: '11px 12px',
                marginBottom: 8,
                cursor: 'pointer',
                fontFamily: 'inherit',
                color: 'inherit',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                <Avatar
                  name={sharedClub?.name || ''}
                  club
                  fileId={sharedClub?.avatarId}
                  size={24}
                  radius="9px 7px 10px 8px"
                  bg={C.soft}
                />
                <span style={{ fontSize: 13, fontWeight: 800 }}>{sharedClub?.name}</span>
                <span style={{ fontSize: 12, opacity: 0.7 }}>· {since(shared.createdAt)}</span>
              </div>
              <div style={{ fontSize: 13, lineHeight: 1.45, marginTop: 6 }}>
                {shared.text.length > 110 ? shared.text.slice(0, 108) + '…' : shared.text}
              </div>
              {sharedImg && <SharedThumb fileId={sharedImg.fileId!} />}
            </button>
          )}

          {m.media.length > 0 && (
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: 7,
                marginBottom: m.text ? 8 : 0,
              }}
            >
              {m.media.map((a) => (
                <MessageAttachment key={a.fileId} media={a} mine={mine} />
              ))}
            </div>
          )}

          {!!m.text && (
            <div ref={textRef} style={{ fontSize: 15, lineHeight: 1.45, textWrap: 'pretty' }}>
              <RichText text={m.text} />
            </div>
          )}
          {!!firstLink(m.text) && (
            <div style={{ marginTop: 8, width: 'min(260px, 62vw)', maxWidth: '100%', color: C.ink }}>
              <LinkCard url={firstLink(m.text)!} inset />
            </div>
          )}
        </div>
      </div>

      {!mine && time}
    </div>
  );
}

function SharedThumb({ fileId }: { fileId: string }) {
  /* drawn 96 tall: a copy that size, not the post's full picture */
  const src = usePicture(fileId, 480);
  return (
    <div
      style={{
        height: 96,
        marginTop: 8,
        borderRadius: '11px 8px 10px 9px',
        background: C.quiet,
        backgroundImage: url(src),
        backgroundSize: 'cover',
        backgroundPosition: 'center',
      }}
    />
  );
}

function MessageAttachment({ media, mine }: { media: { fileId: string; name: string; mime: string }; mine: boolean }) {
  const picture = media.mime.startsWith('image/');
  /* a picture is drawn at 190 by 126, so it is fetched about that size */
  const small = usePicture(picture ? media.fileId : undefined, 480);
  const src = useFileUrl(picture ? undefined : media.fileId);

  if (picture) {
    return (
      <div
        role="img"
        aria-label={media.name}
        style={{
          width: 190,
          height: 126,
          borderRadius: '12px 9px 11px 10px',
          background: C.quiet,
          backgroundImage: url(small),
          backgroundSize: 'cover',
          backgroundPosition: 'center',
        }}
      />
    );
  }

  if (media.mime.startsWith('video/')) {
    return src ? (
      <video
        src={src}
        controls
        playsInline
        style={{ width: 220, borderRadius: '12px 9px 11px 10px', display: 'block' }}
      />
    ) : null;
  }

  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 8,
        border: `1.5px solid ${mine ? 'rgba(233,233,233,.45)' : C.quiet}`,
        borderRadius: '11px 8px 10px 9px',
        padding: '8px 11px',
        fontSize: 13,
        fontWeight: 800,
      }}
    >
      <Icon name="file" size={16} stroke={2} />
      {media.name}
    </span>
  );
}

function ThreadComposer({ thread }: { thread: Thread }) {
  const { data, ui, actions } = useFranker();
  const attachBtn = useRef<HTMLElement>(null);
  const msgBox = useRef<HTMLInputElement>(null);
  const mentions = useMentions(msgBox, ui.msgDraft, (next) => actions.setUi({ msgDraft: next }));
  const live = !!(ui.msgDraft.trim() || ui.msgStaged.length);
  const full = threadName(data, thread);
  const name = thread.kind === 'dm' ? full.split(' ')[0] : full;
  const send = () => {
    arm(`msg:${thread.id}`, msgBox.current);
    actions.sendMsg();
  };

  const attach = async (accept: string) => {
    const [picked] = await pickFiles(accept);
    if (!picked) return;
    const pic = picked.type.startsWith('image/') ? await prepareImage(picked) : null;
    const file = pic ? pic.full : picked;
    const fileId = pic ? await putPicture(pic.full, pic.thumb, 'dm') : await putFile(picked, 'dm');
    actions.stageMsg({ fileId, name: file.name, mime: file.type });
  };

  return (
    <div
      /* flat page and a hairline, the way every other bar in the app sits on
         its content — the blur here was the second place using an effect the
         design gives only to the sticky header */
      style={{
        flex: 'none',
        background: C.page,
        borderTop: `1px solid ${C.hairline}`,
        /* clear of the home indicator, now that nothing sits under it on a phone */
        padding: '12px 18px calc(18px + env(safe-area-inset-bottom, 0px))',
      }}
    >
      {ui.msgStaged.length > 0 && (
        <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap', padding: '0 4px 10px' }}>
          {ui.msgStaged.map((a) => (
            <span
              key={a.fileId}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
                border: `1.5px dashed ${C.quiet}`,
                background: C.tint2,
                color: C.soft,
                fontSize: 12,
                fontWeight: 700,
                padding: '6px 10px',
                borderRadius: '11px 8px 10px 9px',
              }}
            >
              {a.name}
              <button
                type="button"
                onClick={() => actions.unstageMsg(a.fileId)}
                style={{
                  border: 'none',
                  background: 'none',
                  color: C.quietText,
                  fontFamily: 'inherit',
                  fontSize: 12,
                  fontWeight: 700,
                  padding: 0,
                  cursor: 'pointer',
                }}
              >
                remove
              </button>
            </span>
          ))}
        </div>
      )}

      <div
        data-msg-attach="1"
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 6,
          border: `1.5px solid ${C.quiet}`,
          borderRadius: '19px 15px 18px 16px',
          background: C.tint2,
          padding: '5px 7px',
          transition: `border-color .35s ${EASE.scribble}`,
        }}
      >
        <div style={{ position: 'relative', flex: 'none' }}>
          <Hover
            as="button"
            type="button"
            ref={attachBtn}
            aria-label="attach"
            onClick={actions.toggleMsgAttach}
            style={{
              display: 'grid',
              placeItems: 'center',
              width: 44,
              height: 44,
              border: 'none',
              background: ui.msgAttachOpen ? C.tint4 : 'none',
              color: ui.msgAttachOpen ? C.ink : C.quietText,
              borderRadius: '13px 10px 12px 11px',
              cursor: 'pointer',
              transition: T,
            }}
            hoverStyle={{ color: C.ink, background: C.tint4 }}
          >
            <Icon
              name="plus"
              size={20}
              stroke={2.1}
              style={{
                transform: `rotate(${ui.msgAttachOpen ? '135deg' : '0deg'})`,
                transition: `transform .35s ${EASE.scribble}`,
              }}
            />
          </Hover>

          <Dropdown
            open={ui.msgAttachOpen}
            onClose={() => actions.setUi({ msgAttachOpen: false })}
            anchorRef={attachBtn}
            align="left"
            width={194}
            style={{ borderRadius: '16px 12px 15px 13px' }}
          >
              <div style={{ padding: '7px 11px 5px', fontSize: 12, fontWeight: 700, color: C.quietText }}>
                send along
              </div>
              {ATTACH_MENU.map((a) => (
                <Hover
                  key={a.label}
                  as="button"
                  type="button"
                  onClick={() => attach(a.accept)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 11,
                    textAlign: 'left',
                    border: 'none',
                    background: 'none',
                    color: C.ink,
                    fontFamily: 'inherit',
                    fontSize: 14,
                    fontWeight: 600,
                    padding: '9px 11px',
                    borderRadius: '12px 9px 11px 10px',
                    cursor: 'pointer',
                    transition: `background .3s ${EASE.scribble}`,
                  }}
                  hoverStyle={{ background: C.tint4 }}
                >
                  <Icon name={a.icon} size={18} stroke={2} style={{ flex: 'none' }} />
                  {a.label}
                </Hover>
              ))}
          </Dropdown>
        </div>

        <input
          ref={msgBox}
          type="text"
          value={ui.msgDraft}
          onChange={(e) => {
            actions.setUi({ msgDraft: e.target.value });
            mentions.look();
          }}
          onKeyUp={mentions.look}
          onClick={mentions.look}
          onBlur={mentions.close}
          onKeyDown={(e) => {
            if (mentions.onKeyDown(e)) return;
            if (e.key === 'Enter') send();
          }}
          placeholder={`message ${name}`}
          style={{
            flex: 1,
            minWidth: 0,
            border: 'none',
            background: 'none',
            padding: '9px 4px',
            fontFamily: 'inherit',
            fontSize: 15,
            color: C.ink,
            outline: 'none',
          }}
        />

        <button
          type="button"
          onClick={send}
          aria-label="send"
          style={{
            flex: 'none',
            display: 'grid',
            placeItems: 'center',
            width: 44,
            height: 44,
            border: 'none',
            background: live ? C.ink : 'none',
            color: live ? C.page : C.quietText,
            opacity: live ? 1 : 0.5,
            borderRadius: '14px 10px 13px 11px',
            cursor: 'pointer',
            transition: T,
          }}
        >
          <Icon name="plane" size={19} stroke={1.9} />
        </button>
        {mentions.list}
      </div>
    </div>
  );
}
