import { Icon, type IconName } from '@/components/icons/Icon';
import { Avatar } from '@/components/primitives/Avatar';
import { Btn, EmptyCard, TextButton } from '@/components/primitives/Controls';
import type { Data, Message, Thread } from '@/data/types';
import { pickFiles, putFile, useFileUrl } from '@/lib/files';
import { plural, since, url } from '@/lib/format';
import { Hover } from '@/lib/hover';
import { clubById, isUnread, personById, threadTitleId, useFranker } from '@/state/store';
import { C, EASE, T } from '@/styles/theme';

const ATTACH_MENU: { label: string; icon: IconName; accept: string }[] = [
  { label: 'photo', icon: 'photo', accept: 'image/*' },
  { label: 'video', icon: 'video', accept: 'video/*' },
  { label: 'attachment', icon: 'file', accept: '*/*' },
];

/** dms and club rooms in one list — a club room is a thread with a club on it */
export function MessagesScreen({ phone }: { phone: boolean }) {
  const { data, ui, actions } = useFranker();
  const threads = [...data.threads].sort((a, b) => lastAt(b) - lastAt(a));
  const active = data.threads.find((t) => t.id === ui.openThread) || null;
  const room = active?.kind === 'room';

  const showList = phone ? !active : true;
  const showBlank = !phone && !active;

  return (
    <div style={{ display: 'flex', alignItems: 'stretch', minHeight: 0, flex: 1 }}>
      {showList && (
        <div
          style={{
            width: phone ? '100%' : '30%',
            flex: 'none',
            borderRight: phone ? 'none' : `1px solid ${C.hairline}`,
            overflowY: 'auto',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              padding: '12px 16px',
              borderBottom: `1px solid ${C.hairline}`,
            }}
          >
            <div style={{ fontSize: 12, fontWeight: 700, color: C.quietText }}>
              {threads.length ? plural(threads.length, 'chat', 'chats') : 'no chats yet'}
            </div>
            <TextButton
              style={{ marginLeft: 'auto' }}
              onClick={() => actions.setUi({ newChatOpen: !ui.newChatOpen })}
            >
              {ui.newChatOpen ? 'cancel' : 'new chat'}
            </TextButton>
          </div>

          {ui.newChatOpen && <NewChat />}

          {threads.map((t) => (
            <ThreadRow key={t.id} thread={t} phone={phone} />
          ))}

          {!threads.length && !ui.newChatOpen && (
            <div style={{ padding: '18px 16px', fontSize: 13, color: C.quietText, lineHeight: 1.5 }}>
              start a chat with someone in your clubs, or open a club room.
            </div>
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
              your dms and club rooms are on the left
            </div>
          </div>
        </div>
      )}

      {active && (
        <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
          <ThreadHeader thread={active} phone={phone} />

          <div
            style={{
              flex: 1,
              overflowY: 'auto',
              padding: '20px 22px 8px',
              display: 'flex',
              flexDirection: 'column',
              gap: 2,
            }}
          >
            {active.msgs.length === 0 && (
              <div style={{ fontSize: 13, color: C.quietText, textAlign: 'center', padding: 24 }}>
                nothing said yet.
              </div>
            )}
            {active.msgs.map((m, i) => (
              <Bubble key={m.id} m={m} prev={active.msgs[i - 1]} room={room} />
            ))}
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

/** "lena: sampling rota is up" — who spoke last, and what about */
function lastLine(data: Data, t: Thread): string {
  const last = t.msgs[t.msgs.length - 1];
  if (!last) return 'no messages yet';
  const mine = last.personId === data.meId;
  const prefix =
    t.kind === 'room'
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

function NewChat() {
  const { data, actions } = useFranker();
  const people = data.people.filter((p) => p.id !== data.meId);
  const clubs = data.clubs;

  if (!people.length && !clubs.length) {
    return (
      <div style={{ padding: '14px 16px', fontSize: 13, color: C.quietText, lineHeight: 1.5 }}>
        make a club and add members first — they're who you can message.
      </div>
    );
  }

  return (
    <div style={{ padding: '10px 12px', borderBottom: `1px solid ${C.hairline}` }}>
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
  onClick,
}: {
  name: string;
  club?: boolean;
  fileId?: string;
  onClick: () => void;
}) {
  return (
    <Hover
      as="button"
      type="button"
      onClick={onClick}
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 10,
        width: '100%',
        textAlign: 'left',
        border: 'none',
        background: 'none',
        color: C.ink,
        fontFamily: 'inherit',
        fontSize: 14,
        fontWeight: 700,
        padding: '8px 6px',
        borderRadius: '11px 8px 10px 9px',
        cursor: 'pointer',
        transition: `background .3s ${EASE.scribble}`,
      }}
      hoverStyle={{ background: C.tint3 }}
    >
      <Avatar name={name} club={club} fileId={fileId} size={26} radius="10px 8px 11px 9px" />
      {name}
    </Hover>
  );
}

function ThreadRow({ thread: t, phone }: { thread: Thread; phone: boolean }) {
  const { data, actions } = useFranker();
  const room = t.kind === 'room';
  const subject = threadTitleId(t);
  const club = room ? clubById(data, subject) : undefined;
  const person = room ? undefined : personById(data, subject);
  const name = club?.name || person?.name || 'someone';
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
        onClick={(e) => {
          e.stopPropagation();
          actions.openProfile(subject, room);
        }}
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
          {room && (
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
              club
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
          {room ? `${plural(t.msgs.length, 'message', 'messages')} · club room` : person?.role || 'club member'}
        </span>
      </span>
    </Hover>
  );
}

function ThreadHeader({ thread: t, phone }: { thread: Thread; phone: boolean }) {
  const { data, actions } = useFranker();
  const room = t.kind === 'room';
  const subject = threadTitleId(t);
  const club = room ? clubById(data, subject) : undefined;
  const person = room ? undefined : personById(data, subject);
  const name = club?.name || person?.name || 'someone';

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
        onClick={() => actions.openProfile(subject, room)}
      />
      <div style={{ minWidth: 0 }}>
        <div style={{ fontSize: 16, fontWeight: 800 }}>{name}</div>
        <div style={{ fontSize: 12, fontWeight: 700, color: C.quietText }}>
          {room
            ? `${plural(t.msgs.length, 'message', 'messages')} · everyone in the club`
            : person?.role || 'club member'}
        </div>
      </div>
    </div>
  );
}

function Bubble({ m, prev, room }: { m: Message; prev?: Message; room: boolean }) {
  const { data, actions } = useFranker();
  const mine = m.personId === data.meId;
  const who = personById(data, m.personId);
  const shared = m.sharePostId ? data.posts.find((p) => p.id === m.sharePostId) : null;
  const sharedClub = shared ? clubById(data, shared.clubId) : null;
  const sharedImg = shared ? shared.items.find((x) => x.kind === 'photo' && x.fileId) : null;
  const newSender = !prev || prev.personId !== m.personId;
  const showAvatar = room && !mine && newSender;
  const spacer = room && !mine && !newSender;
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
        {room && !mine && newSender && (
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
        <div
          style={{
            minWidth: 0,
            background: mine ? 'rgba(68,68,68,.82)' : 'rgba(255,255,255,.42)',
            backdropFilter: 'blur(10px)',
            WebkitBackdropFilter: 'blur(10px)',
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

          {!!m.text && <div style={{ fontSize: 15, lineHeight: 1.45, textWrap: 'pretty' }}>{m.text}</div>}
        </div>
      </div>

      {!mine && time}
    </div>
  );
}

function SharedThumb({ fileId }: { fileId: string }) {
  const src = useFileUrl(fileId);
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
  const src = useFileUrl(media.fileId);

  if (media.mime.startsWith('image/')) {
    return (
      <div
        role="img"
        aria-label={media.name}
        style={{
          width: 190,
          height: 126,
          borderRadius: '12px 9px 11px 10px',
          background: C.quiet,
          backgroundImage: url(src),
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
  const live = !!(ui.msgDraft.trim() || ui.msgStaged.length);
  const room = thread.kind === 'room';
  const subject = threadTitleId(thread);
  const name = room
    ? clubById(data, subject)?.name || 'the club'
    : (personById(data, subject)?.name || 'them').split(' ')[0];

  const attach = async (accept: string) => {
    const [file] = await pickFiles(accept);
    if (!file) return;
    const fileId = await putFile(file, 'dm');
    actions.stageMsg({ fileId, name: file.name, mime: file.type });
  };

  return (
    <div
      style={{
        flex: 'none',
        background: 'rgba(233,233,233,.94)',
        backdropFilter: 'blur(8px)',
        padding: '12px 18px 18px',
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
            aria-label="attach"
            onClick={actions.toggleMsgAttach}
            style={{
              display: 'grid',
              placeItems: 'center',
              width: 36,
              height: 36,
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

          {ui.msgAttachOpen && (
            <div
              style={{
                position: 'absolute',
                zIndex: 25,
                bottom: 'calc(100% + 9px)',
                left: 0,
                minWidth: 194,
                border: `1.5px solid ${C.quiet}`,
                background: C.page,
                borderRadius: '16px 12px 15px 13px',
                padding: 7,
                display: 'flex',
                flexDirection: 'column',
                gap: 2,
              }}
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
            </div>
          )}
        </div>

        <input
          type="text"
          value={ui.msgDraft}
          onChange={(e) => actions.setUi({ msgDraft: e.target.value })}
          onKeyDown={(e) => e.key === 'Enter' && actions.sendMsg()}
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
          onClick={actions.sendMsg}
          aria-label="send"
          style={{
            flex: 'none',
            display: 'grid',
            placeItems: 'center',
            width: 38,
            height: 38,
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
      </div>
    </div>
  );
}

/** shown when there is nothing to message yet */
export function MessagesEmpty() {
  const { actions } = useFranker();
  return (
    <EmptyCard
      title="no one to message yet"
      note="make a club and add its members — they're who you can talk to."
      action={<Btn onClick={() => actions.go('clubs')}>new club</Btn>}
    />
  );
}
