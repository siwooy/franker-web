import { useEffect, useRef, useState } from 'react';
import { Dropdown } from '@/components/primitives/Dropdown';
import { useMentions } from '@/components/primitives/MentionBox';
import { Icon, type IconName } from '@/components/icons/Icon';
import { Avatar } from '@/components/primitives/Avatar';
import { Btn, EmptyCard, TextButton } from '@/components/primitives/Controls';
import type { ItemKind, PostItem } from '@/data/types';
import { pickFiles, putFile } from '@/lib/files';
import { bytes, fileKind, logStamp, names, safeHref, uid } from '@/lib/format';
import { Hover } from '@/lib/hover';
import { isMemberOf } from '@/lib/derive';
import { clubMembers, me, personById, useFranker } from '@/state/store';
import { C, EASE, T } from '@/styles/theme';
import { PhotoFill, VideoPoster } from './Media';
import { SketchPad } from './SketchPad';

const MORE_ITEMS: { kind: 'sketch' | 'link' | 'poll'; label: string; icon: IconName; radius: string }[] = [
  { kind: 'sketch', label: 'sketch', icon: 'pen', radius: '11px 8px 10px 9px' },
  { kind: 'link', label: 'link', icon: 'link', radius: '9px 11px 8px 10px' },
  { kind: 'poll', label: 'poll', icon: 'lines', radius: '11px 9px 8px 10px' },
];

/** the pen stroke the button window pans along while a post takes off */
const PEN_STROKE =
  'M4 12.4 C11 3.1, 21.5 1.5, 29 11.6 C36.5 21.4, 46.5 22.7, 54.5 12.2 C62 4.4, 71 2.1, 81 12.7 C89.5 20.2, 98.5 21.5, 107.5 11.7 C116 6, 125 3.8, 136 12.5 C145 18.3, 154.5 19.6, 165.5 11.8 C175 7.8, 185.5 5.8, 196.5 12.6 C206 16.3, 217 17.2, 228.5 11.7 C239.5 9.3, 250.5 7.8, 263 12.4 C275 14.7, 287.5 15.5, 299.5 11.8 C312.5 10.6, 327 13.1, 341 11.5 C355 12.9, 370.5 11.2, 396 12.1';

const MASK = 'linear-gradient(90deg, rgba(0,0,0,0) 0, #000 9px, #000 calc(100% - 9px), rgba(0,0,0,0) 100%)';

export function Composer() {
  const { data, ui, actions, composerRef, vw, mode } = useFranker();
  const clubBtn = useRef<HTMLElement>(null);
  const contribBtn = useRef<HTMLElement>(null);
  const moreBtn = useRef<HTMLElement>(null);
  const you = me(data);
  /* same gutters as PostCard, so the composer and the first post line up */
  const narrow = vw < 560;

  /* The text is local on purpose. It used to live in the shared ui, which
     meant every keystroke re-rendered everything reading that context —
     every post on screen, with its photos. On a phone that is the whole
     feed rebuilt per character. */
  const [draft, setDraft] = useState('');
  const mentions = useMentions(composerRef, draft, setDraft);
  /* `posting` flips exactly when a post is accepted, so it is the signal to
     clear. Clearing on click instead would lose the text when publish is
     refused, or empty the box while the "who are you?" sheet is still up
     holding the queued post. */
  useEffect(() => {
    if (ui.posting) setDraft('');
  }, [ui.posting]);

  const left = 280 - draft.length;

  /* Only clubs you are in. The menu used to list `data.clubs` — every club in
     the school — under a label reading "your clubs", so you could aim a post
     at a club you had never joined, write it, and watch the server refuse the
     insert after the fact. `posts_insert` has always required
     is_club_member(club_id); this is the picker catching up with it. */
  const mine = data.clubs.filter((c) => isMemberOf(data, c.id));
  /* postTo can still be pointing at a club you have since left, or one that
     was picked before this rule existed */
  const club = mine.find((c) => c.id === data.postTo);
  const members = clubMembers(data, club?.id || null);
  const can = !!club && (draft.trim().length > 0 || ui.attachments.length > 0) && left >= 0;
  const live = can || ui.posting;

  /* A visitor gets one quiet line, not a plate.
     This used to be a full dashed EmptyCard, which made sense when the feed
     under it was empty and the card was the only thing on screen. Since 0007
     there are real posts below, and a big dashed box shouting at the top of
     them is just something to scroll past. One line, one button, a hairline,
     and the feed starts. */
  /* space-between plus flex-wrap dropped the button onto a second row hanging
     off the left edge at phone width — a wrap, not a layout. On a phone it
     stacks deliberately and the button goes full width; from tablet up it is
     the one row it was meant to be. */
  if (mode === 'server' && !data.meId) {
    return (
      <div
        style={{
          display: 'flex',
          alignItems: narrow ? 'stretch' : 'center',
          flexDirection: narrow ? 'column' : 'row',
          justifyContent: 'space-between',
          gap: narrow ? 9 : 12,
          padding: `${narrow ? 12 : 13}px ${narrow ? 12 : 22}px`,
          borderBottom: `1px solid ${C.hairline}`,
        }}
      >
        <span style={{ fontSize: 13.5, color: C.quietText, minWidth: 0 }}>
          you are not signed in
        </span>
        {/* still 44 tall: the bar around it gets slimmer, the tap target does not */}
        <Btn size="sm" variant="secondary" onClick={actions.openMe} style={{ minHeight: 44 }}>
          sign in to post
        </Btn>
      </div>
    );
  }

  if (!data.clubs.length) {
    return (
      <EmptyCard
        title="no clubs yet"
        note="posts are made to a club. create one to start posting."
        action={<Btn onClick={() => actions.go('clubs')}>new club</Btn>}
      />
    );
  }

  /* clubs exist, none of them yours — an empty picker would be a dead end */
  if (!mine.length) {
    return (
      <EmptyCard
        title="you are not in a club yet"
        note="join a club from its page, or create your own."
        action={<Btn onClick={() => actions.go('explore')}>find a club</Btn>}
      />
    );
  }

  const attachFile = async (kind: ItemKind, accept: string) => {
    const [file] = await pickFiles(accept);
    if (!file) return;
    const fileId = await putFile(file, 'post');
    actions.addAttachment({
      id: uid(),
      kind,
      fileId,
      fileName: file.name,
      fileSize: file.size,
      mime: file.type,
      caption: '',
    });
  };

  const addLog = () =>
    actions.addAttachment({
      id: uid(),
      kind: 'log',
      logTitle: '',
      logDate: logStamp(Date.now()),
      logSigners: '',
      logRows: [
        { id: uid(), k: '', v: '' },
        { id: uid(), k: '', v: '' },
      ],
    });

  const addPoll = () =>
    actions.addAttachment({
      id: uid(),
      kind: 'poll',
      pollOptions: [
        { id: uid(), text: '', votes: [] },
        { id: uid(), text: '', votes: [] },
      ],
    });

  const more = (kind: 'sketch' | 'link' | 'poll') => {
    if (kind === 'sketch') actions.setUi({ sketchOpen: true, moreMenu: false });
    else if (kind === 'link')
      actions.addAttachment({ id: uid(), kind: 'link', url: '' });
    else addPoll();
  };

  return (
    <section
      style={{
        display: 'grid',
        gridTemplateColumns: narrow ? '34px 1fr' : '44px 1fr',
        gap: narrow ? 9 : 14,
        padding: `${narrow ? 13 : 22}px ${narrow ? 12 : 22}px`,
        borderBottom: `1px solid ${C.hairline}`,
      }}
    >
      <Avatar
        name={you?.name || 'you'}
        fileId={you?.avatarId}
        size={narrow ? 34 : 44}
        radius="15px 11px 14px 12px"
        bg={C.ink}
        onClick={actions.openMe}
      />

      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <span style={{ fontSize: 13, fontWeight: 700, color: C.quietText }}>posting to</span>

          <div data-club-menu="1" style={{ position: 'relative' }}>
            <Hover
              as="button"
              type="button"
              ref={clubBtn}
              onClick={() => actions.setUi({ clubMenu: !ui.clubMenu })}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                border: `1.5px solid ${ui.clubMenu ? C.ink : C.quiet}`,
                background: C.tint2,
                color: C.ink,
                fontSize: 14,
                fontWeight: 800,
                padding: '8px 12px 8px 13px',
                borderRadius: '12px 9px 11px 10px',
                cursor: 'pointer',
                transition: `border-color .35s ${EASE.scribble}`,
              }}
              hoverStyle={{ border: `1.5px solid ${C.ink}` }}
            >
              {club && (
                <Avatar name={club.name} club fileId={club.avatarId} size={20} radius="8px 6px 9px 7px" />
              )}
              {club?.name || 'pick a club'}
              <Icon
                name="chevron"
                size={15}
                stroke={2.2}
                color={C.ink}
                style={{
                  transform: `rotate(${ui.clubMenu ? '180deg' : '0deg'})`,
                  transition: `transform .35s ${EASE.scribble}`,
                }}
              />
            </Hover>

            {(
              <Menu
                open={ui.clubMenu}
                onClose={() => actions.setUi({ clubMenu: false })}
                anchorRef={clubBtn}
                align="left"
                width={230}
                style={{ borderRadius: '16px 11px 15px 12px' }}
              >
                <MenuLabel>your clubs</MenuLabel>
                {mine.map((c) => {
                  const on = data.postTo === c.id;
                  return (
                    <Hover
                      key={c.id}
                      as="button"
                      type="button"
                      onClick={() => actions.setPostTo(c.id)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 10,
                        textAlign: 'left',
                        border: 'none',
                        background: on ? C.tint3 : 'none',
                        color: C.ink,
                        fontSize: 14,
                        fontWeight: on ? 800 : 500,
                        padding: '9px 10px',
                        borderRadius: '11px 8px 10px 9px',
                        cursor: 'pointer',
                        transition: `background .3s ${EASE.scribble}`,
                      }}
                      hoverStyle={{ background: C.tint4 }}
                    >
                      <Avatar name={c.name} club fileId={c.avatarId} size={24} radius="9px 7px 10px 8px" bg={C.soft} />
                      <span style={{ flex: 1 }}>{c.name}</span>
                      {on && <Icon name="check" size={16} stroke={2.3} color={C.ink} style={{ flex: 'none' }} />}
                    </Hover>
                  );
                })}
              </Menu>
            )}
          </div>

          <div data-contrib-menu="1" style={{ position: 'relative' }}>
            <Hover
              as="button"
              type="button"
              ref={contribBtn}
              onClick={() => actions.setUi({ contribMenu: !ui.contribMenu })}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                border: `1.5px solid ${ui.contribMenu || ui.contributors.length ? C.ink : C.quiet}`,
                background: 'none',
                color: ui.contribMenu || ui.contributors.length ? C.ink : C.quietText,
                fontSize: 13,
                fontWeight: 700,
                padding: '8px 12px',
                borderRadius: '10px 12px 9px 11px',
                cursor: 'pointer',
                transition: T,
              }}
              hoverStyle={{ border: `1.5px solid ${C.ink}`, color: C.ink }}
            >
              <Icon name="personPlus" size={16} />
              {ui.contributors.length ? `${ui.contributors.length} contributors` : 'add contributors'}
            </Hover>

            {(
              <Menu
                open={ui.contribMenu}
                onClose={() => actions.setUi({ contribMenu: false })}
                anchorRef={contribBtn}
                align="left"
                width={236}
                style={{ maxHeight: 268, overflow: 'auto', borderRadius: '15px 11px 14px 12px' }}
              >
                <MenuLabel>who worked on this</MenuLabel>
                {members.length === 0 && (
                  <div style={{ padding: '4px 10px 10px', fontSize: 13, color: C.quietText, lineHeight: 1.5 }}>
                    no other members yet — add them on the club page.
                  </div>
                )}
                {members.map((m) => {
                  const picked = ui.contributors.includes(m.id);
                  return (
                    <Hover
                      key={m.id}
                      as="button"
                      type="button"
                      onClick={() => actions.toggleContributor(m.id)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 10,
                        textAlign: 'left',
                        border: 'none',
                        background: picked ? C.tint3 : 'none',
                        color: C.ink,
                        fontSize: 14,
                        fontWeight: picked ? 800 : 500,
                        padding: '8px 10px',
                        borderRadius: '11px 8px 10px 9px',
                        cursor: 'pointer',
                        transition: `background .3s ${EASE.scribble}`,
                      }}
                      hoverStyle={{ background: C.tint4 }}
                    >
                      <Avatar name={m.name} fileId={m.avatarId} size={24} radius="9px 7px 10px 8px" />
                      <span style={{ flex: 1 }}>{m.name}</span>
                      {picked && <Icon name="check" size={16} stroke={2.3} color={C.ink} style={{ flex: 'none' }} />}
                    </Hover>
                  );
                })}
              </Menu>
            )}
          </div>
        </div>

        {ui.contributors.length > 0 && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 7, marginTop: -3 }}>
            <div style={{ display: 'flex', paddingLeft: 7, flex: 'none' }}>
              {ui.contributors.map((id) => {
                const p = personById(data, id);
                return (
                  <Avatar
                    key={id}
                    name={p?.name || ''}
                    fileId={p?.avatarId}
                    size={22}
                    radius="9px 7px 10px 8px"
                    border={`2px solid ${C.page}`}
                    style={{ marginLeft: -7 }}
                  />
                );
              })}
            </div>
            <span style={{ fontSize: 13, color: C.soft }}>
              with {names(ui.contributors.map((id) => personById(data, id)?.name || ''))}
            </span>
          </div>
        )}

        <textarea
          ref={composerRef}
          value={draft}
          onChange={(e) => {
            setDraft(e.target.value);
            mentions.look();
          }}
          onKeyUp={mentions.look}
          onClick={mentions.look}
          onKeyDown={mentions.onKeyDown}
          onBlur={mentions.close}
          rows={2}
          placeholder="write a post"
          style={{
            width: '100%',
            resize: 'none',
            border: 'none',
            outline: 'none',
            background: 'none',
            fontSize: 20,
            fontWeight: 400,
            lineHeight: 1.35,
            color: C.ink,
            minHeight: 64,
          }}
        />
        {mentions.list}

        {ui.attachments.length > 0 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
            {ui.attachments.map((a) => (
              <AttachmentEditor key={a.id} item={a} />
            ))}
            <div style={{ fontSize: 12, fontWeight: 700, color: C.quietText, paddingLeft: 2 }}>
              {ui.attachments.length}
              {ui.attachments.length === 1 ? ' item attached' : ' items attached'} · they post together
            </div>
          </div>
        )}

        <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <AttachButton icon="photo" label="photo" radius="11px 8px 10px 9px" onClick={() => attachFile('photo', 'image/*')} />
            <AttachButton icon="video" label="video" radius="9px 10px 8px 11px" onClick={() => attachFile('video', 'video/*')} />
            <AttachButton icon="lines" label="activity log" radius="10px 9px 11px 8px" onClick={addLog} />
            <AttachButton icon="file" label="attachment" radius="11px 9px 8px 10px" onClick={() => attachFile('file', '*/*')} />

            <div data-more-menu="1" style={{ position: 'relative' }}>
              <Hover
                as="button"
                type="button"
                ref={moreBtn}
                onClick={() => actions.setUi({ moreMenu: !ui.moreMenu })}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 7,
                  border: `1.5px solid ${ui.moreMenu ? C.ink : C.quiet}`,
                  background: 'none',
                  color: ui.moreMenu ? C.ink : C.quietText,
                  fontSize: 13,
                  fontWeight: 700,
                  padding: '7px 11px',
                  minHeight: 44,
                  borderRadius: '9px 11px 10px 8px',
                  cursor: 'pointer',
                  transition: T,
                }}
                hoverStyle={{ border: `1.5px solid ${C.ink}`, color: C.ink }}
              >
                <Icon name="dots" size={16} />
                more
              </Hover>

              {(
                <Menu
                  open={ui.moreMenu}
                  onClose={() => actions.setUi({ moreMenu: false })}
                  anchorRef={moreBtn}
                  align="right"
                  width={196}
                  style={{ borderRadius: '15px 11px 14px 12px' }}
                >
                  <MenuLabel>also attach</MenuLabel>
                  {MORE_ITEMS.map((m) => (
                    <Hover
                      key={m.kind}
                      as="button"
                      type="button"
                      onClick={() => more(m.kind)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 10,
                        textAlign: 'left',
                        border: 'none',
                        background: 'none',
                        color: C.ink,
                        fontSize: 14,
                        fontWeight: 600,
                        padding: '9px 10px',
                        borderRadius: m.radius,
                        cursor: 'pointer',
                        transition: `background .3s ${EASE.scribble}`,
                      }}
                      hoverStyle={{ background: C.tint4 }}
                    >
                      <Icon name={m.icon} size={17} color={C.ink} style={{ flex: 'none' }} />
                      {m.label}
                    </Hover>
                  ))}
                </Menu>
              )}
            </div>
          </div>

          <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 14 }}>
            {/* A bare "280" sitting next to the post button answered a question
                nobody had asked and stopped saying anything useful the moment
                you started typing. It stays out of the way until the limit is
                close, then says what it is. */}
            {left <= 40 && (
              <span style={{ fontSize: 13, fontWeight: 700, color: left < 0 ? C.ink : C.quietText }}>
                {left < 0 ? `${-left} over` : `${left} left`}
              </span>
            )}
            <button
              type="button"
              onClick={() => actions.publish(draft)}
              disabled={!can || ui.posting}
              style={{
                position: 'relative',
                overflow: 'hidden',
                border: `2px solid ${C.ink}`,
                background: live ? C.ink : 'none',
                color: live ? C.page : C.quietText,
                opacity: live ? 1 : 0.5,
                fontSize: 15,
                fontWeight: 800,
                padding: '10px 20px',
                borderRadius: '15px 11px 13px 12px',
                cursor: 'pointer',
                minWidth: 96,
                height: 43,
                display: 'grid',
                placeItems: 'center',
                transition: T,
              }}
            >
              {ui.posting ? <PostFlight /> : <span>post</span>}
            </button>
          </div>
        </div>
      </div>

      {ui.sketchOpen && (
        <SketchPad
          onCancel={() => actions.setUi({ sketchOpen: false })}
          onSave={(fileId) =>
            actions.addAttachment({
              id: uid(),
              kind: 'photo',
              fileId,
              fileName: 'sketch.png',
              mime: 'image/png',
              caption: 'sketch',
            })
          }
        />
      )}
    </section>
  );
}

function AttachButton({
  icon,
  label,
  radius,
  onClick,
}: {
  icon: IconName;
  label: string;
  radius: string;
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
        gap: 7,
        border: `1.5px solid ${C.quiet}`,
        background: 'none',
        color: C.quietText,
        fontSize: 13,
        fontWeight: 700,
        padding: '7px 11px',
        /* "hit targets never go below 44px" is the system's own rule, and every
           attachment chip was landing at 34. */
        minHeight: 44,
        borderRadius: radius,
        cursor: 'pointer',
        transition: T,
      }}
      hoverStyle={{ border: `1.5px solid ${C.ink}`, color: C.ink }}
    >
      <Icon name={icon} size={16} />
      {label}
    </Hover>
  );
}

/* ---------- staged attachments, editable before they post ---------- */

const editInput = {
  border: 'none',
  borderBottom: `1.5px solid ${C.hairline}`,
  background: 'none',
  padding: '5px 0',
  fontFamily: 'inherit',
  fontSize: 14,
  color: C.ink,
  outline: 'none',
  minWidth: 0,
} as const;

function AttachmentEditor({ item }: { item: PostItem }) {
  const { actions } = useFranker();
  const set = (patch: Partial<PostItem>) => actions.updateAttachment(item.id, patch);

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: 9,
        border: `1.5px dashed ${C.quiet}`,
        borderRadius: '13px 10px 12px 11px',
        padding: '10px 12px',
        background: 'rgba(255,255,255,.5)',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <span style={{ fontSize: 14, fontWeight: 800 }}>{LABELS[item.kind]}</span>
        <span style={{ fontSize: 13, color: C.quietText, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {item.fileName
            ? `${fileKind(item.fileName, item.mime)}${item.fileSize ? ` · ${bytes(item.fileSize)}` : ''}`
            : HINTS[item.kind]}
        </span>
        <TextButton style={{ marginLeft: 'auto' }} onClick={() => actions.removeAttachment(item.id)}>
          remove
        </TextButton>
      </div>

      {(item.kind === 'photo' || item.kind === 'video') && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 11 }}>
          <div
            style={{
              position: 'relative',
              width: 86,
              height: 58,
              flex: 'none',
              borderRadius: '11px 8px 10px 9px',
              overflow: 'hidden',
              border: `1.5px solid ${C.hairline}`,
            }}
          >
            {item.kind === 'photo' ? (
              <PhotoFill fileId={item.fileId} label={item.caption} />
            ) : (
              <VideoPoster fileId={item.fileId} label={item.caption} />
            )}
          </div>
          <input
            value={item.caption || ''}
            onChange={(e) => set({ caption: e.target.value })}
            placeholder="add a caption"
            style={{ ...editInput, flex: 1 }}
          />
        </div>
      )}

      {item.kind === 'link' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <input
            value={item.url || ''}
            onChange={(e) => set({ url: e.target.value })}
            placeholder="https://"
            style={{ ...editInput, width: '100%' }}
          />
          {/* Say it here rather than silently refusing to link it later. */}
          {!!(item.url || '').trim() && !safeHref(item.url) && (
            <div style={{ fontSize: 12, fontWeight: 700, color: C.quietText }}>
              only web addresses work — this one won't be clickable
            </div>
          )}
        </div>
      )}

      {item.kind === 'log' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <input
            value={item.logTitle || ''}
            onChange={(e) => set({ logTitle: e.target.value })}
            placeholder="what it logs — water quality — site 2"
            style={{ ...editInput, fontWeight: 800, width: '100%' }}
          />
          <input
            value={item.logDate || ''}
            onChange={(e) => set({ logDate: e.target.value })}
            placeholder="when"
            style={{ ...editInput, width: '100%', fontSize: 13 }}
          />
          {(item.logRows || []).map((r) => (
            <div key={r.id} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <input
                value={r.k}
                onChange={(e) =>
                  set({
                    logRows: (item.logRows || []).map((x) =>
                      x.id === r.id ? { ...x, k: e.target.value } : x,
                    ),
                  })
                }
                placeholder="reading"
                style={{ ...editInput, flex: '0 0 38%' }}
              />
              <input
                value={r.v}
                onChange={(e) =>
                  set({
                    logRows: (item.logRows || []).map((x) =>
                      x.id === r.id ? { ...x, v: e.target.value } : x,
                    ),
                  })
                }
                placeholder="value"
                style={{ ...editInput, flex: 1, fontWeight: 700 }}
              />
              <TextButton
                onClick={() => set({ logRows: (item.logRows || []).filter((x) => x.id !== r.id) })}
              >
                ×
              </TextButton>
            </div>
          ))}
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <TextButton
              onClick={() => set({ logRows: [...(item.logRows || []), { id: uid(), k: '', v: '' }] })}
            >
              add a row
            </TextButton>
            <input
              value={item.logSigners || ''}
              onChange={(e) => set({ logSigners: e.target.value })}
              placeholder="checked by"
              style={{ ...editInput, flex: 1, fontSize: 13 }}
            />
          </div>
        </div>
      )}

      {item.kind === 'poll' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {(item.pollOptions || []).map((o, i) => (
            <div key={o.id} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <input
                value={o.text}
                onChange={(e) =>
                  set({
                    pollOptions: (item.pollOptions || []).map((x) =>
                      x.id === o.id ? { ...x, text: e.target.value } : x,
                    ),
                  })
                }
                placeholder={`option ${i + 1}`}
                style={{ ...editInput, flex: 1 }}
              />
              {(item.pollOptions || []).length > 2 && (
                <TextButton
                  onClick={() =>
                    set({ pollOptions: (item.pollOptions || []).filter((x) => x.id !== o.id) })
                  }
                >
                  ×
                </TextButton>
              )}
            </div>
          ))}
          <TextButton
            onClick={() =>
              set({ pollOptions: [...(item.pollOptions || []), { id: uid(), text: '', votes: [] }] })
            }
          >
            add an option
          </TextButton>
        </div>
      )}
    </div>
  );
}

const LABELS: Record<ItemKind, string> = {
  photo: 'photo',
  video: 'video clip',
  file: 'attachment',
  log: 'activity log',
  link: 'link',
  poll: 'poll',
};

const HINTS: Record<ItemKind, string> = {
  photo: 'ready to post',
  video: 'ready to post',
  file: 'ready to post',
  log: 'fill it in before posting',
  link: 'paste the url',
  poll: 'two options to start',
};

/** the button window pans along a decaying sine wave, then a plane climbs out */
function PostFlight() {
  return (
    <>
      <span
        style={{
          position: 'relative',
          display: 'block',
          width: 72,
          height: 22,
          overflow: 'hidden',
          WebkitMaskImage: MASK,
          maskImage: MASK,
        }}
      >
        <svg
          viewBox="0 0 400 24"
          width={400}
          height={22}
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            animation:
              'frankerPan 1.45s linear both, frankerScribbleOut .3s cubic-bezier(.4,0,.3,1) 2.15s forwards',
          }}
        >
          <path
            pathLength={100}
            d={PEN_STROKE}
            fill="none"
            stroke={C.page}
            strokeWidth={3.2}
            strokeLinecap="round"
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
            style={{ strokeDasharray: 100, animation: 'frankerPenDraw 1.45s linear both' }}
          />
        </svg>
        <span
          style={{
            position: 'absolute',
            inset: 0,
            display: 'grid',
            placeItems: 'center',
            fontSize: 14,
            fontWeight: 800,
            color: C.page,
            animation: 'frankerPosted .34s cubic-bezier(.4,0,.3,1) 2.35s both',
          }}
        >
          posted
        </span>
      </span>
      <span
        style={{
          position: 'absolute',
          left: 'calc(50% + 18px)',
          top: 8,
          display: 'block',
          animation: 'frankerFly .9s linear 1.42s both',
        }}
      >
        <Icon name="plane" size={27} stroke={1.75} color={C.page} />
      </span>
    </>
  );
}

/**
 * The composer's three menus. They were absolutely positioned inside the
 * composer, which the middle column clips; they go through the portal now, so
 * the one that opens upward near the bottom of a phone is not cut in half.
 */
function Menu({
  open,
  onClose,
  anchorRef,
  align,
  width,
  style,
  children,
}: {
  open: boolean;
  onClose: () => void;
  anchorRef: React.RefObject<HTMLElement | null>;
  align?: 'left' | 'right';
  width?: number;
  style?: React.CSSProperties;
  children: React.ReactNode;
}) {
  return (
    <Dropdown open={open} onClose={onClose} anchorRef={anchorRef} align={align} width={width} style={style}>
      {children}
    </Dropdown>
  );
}

function MenuLabel({ children }: { children: React.ReactNode }) {
  return (
    <div style={{ padding: '7px 10px 5px', fontSize: 12, fontWeight: 700, color: C.quietText }}>
      {children}
    </div>
  );
}
