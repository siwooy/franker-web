import { useState } from 'react';
import { Avatar } from '@/components/primitives/Avatar';
import { Btn, Field, Label, TextButton } from '@/components/primitives/Controls';
import { pickFiles, putFile } from '@/lib/files';
import { handleFor } from '@/lib/format';
import { Hover } from '@/lib/hover';
import { useFranker } from '@/state/store';
import { C, EASE, FONT } from '@/styles/theme';

/**
 * "who are you?" — a sheet, not a gate. Reading the feed, opening a club and
 * searching all work without it. It appears the first time you try to put your
 * name on something, says which thing, and hands you straight back to it.
 */
export function SetupScreen() {
  const { ui, actions } = useFranker();
  const [name, setName] = useState('');
  const [role, setRole] = useState('');
  const [avatarId, setAvatarId] = useState<string | undefined>();

  const pickAvatar = async () => {
    const [file] = await pickFiles('image/*');
    if (file) setAvatarId(await putFile(file));
  };

  const start = () => {
    const trimmed = name.trim().toLowerCase();
    if (!trimmed) return;
    actions.saveProfile({
      name: trimmed,
      handle: handleFor(trimmed),
      role: role.trim(),
      avatarId,
    });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      onClick={actions.closeSetup}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 60,
        background: 'rgba(233,233,233,.92)',
        backdropFilter: 'blur(8px)',
        fontFamily: FONT,
        color: C.ink,
        letterSpacing: '-0.01em',
        display: 'grid',
        placeItems: 'center',
        padding: 22,
        overflowY: 'auto',
        animation: `frankerFadeIn .35s ${EASE.scribble} both`,
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{ width: '100%', maxWidth: 420, display: 'flex', flexDirection: 'column', gap: 18 }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <img src="/logo-mark.png" alt="franker" style={{ height: 40, width: 'auto' }} />
          <Hover
            as="button"
            type="button"
            onClick={actions.closeSetup}
            title="keep looking around"
            style={{
              marginLeft: 'auto',
              display: 'grid',
              placeItems: 'center',
              width: 44,
              height: 44,
              border: `1.5px solid ${C.quiet}`,
              borderRadius: '13px 10px 12px 11px',
              background: 'none',
              color: C.quietText,
              fontSize: 19,
              fontWeight: 800,
              lineHeight: 1,
              cursor: 'pointer',
              transition: `all .35s ${EASE.scribble}`,
            }}
            hoverStyle={{ border: `1.5px solid ${C.ink}`, color: C.ink }}
          >
            ×
          </Hover>
        </div>

        <div>
          <div style={{ fontSize: 26, fontWeight: 800 }}>who are you?</div>
          <div style={{ fontSize: 14, color: C.quietText, marginTop: 4, lineHeight: 1.5 }}>
            {ui.setupReason
              ? `franker puts a name on everything, so it needs yours before you ${ui.setupReason}. you'll go straight back to it.`
              : 'franker is for school clubs. everything here stays on this device until you export it.'}
          </div>
        </div>

        <div
          style={{
            border: `1.5px solid ${C.quiet}`,
            borderRadius: '18px 13px 16px 14px',
            padding: 18,
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
            background: 'rgba(255,255,255,.6)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <Avatar name={name || '?'} fileId={avatarId} size={52} radius="17px 13px 16px 14px" bg={C.ink} />
            <TextButton onClick={pickAvatar}>{avatarId ? 'change picture' : 'add a picture'}</TextButton>
          </div>

          <Label>your name</Label>
          <Field
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && start()}
            placeholder="mira okonjo"
          />

          <Label>what you do (optional)</Label>
          <Field
            value={role}
            onChange={(e) => setRole(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && start()}
            placeholder="year 11 · optics team"
          />

          <div style={{ marginTop: 4, display: 'flex', alignItems: 'center', gap: 14 }}>
            <Btn onClick={start} disabled={!name.trim()}>
              start
            </Btn>
            <TextButton onClick={actions.closeSetup}>keep looking around</TextButton>
          </div>
        </div>

        <div style={{ fontSize: 12, fontWeight: 600, color: C.quietText, lineHeight: 1.9 }}>
          franker for schools
          <br />
          lab safety · club rules · ask a teacher
        </div>
      </div>
    </div>
  );
}
