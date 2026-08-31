import { useState } from 'react';
import { Avatar } from '@/components/primitives/Avatar';
import { Btn, Field, Label, TextButton } from '@/components/primitives/Controls';
import { pickFiles, putFile } from '@/lib/files';
import { handleFor } from '@/lib/format';
import { useFranker } from '@/state/store';
import { C, FONT } from '@/styles/theme';

/** first run: franker needs to know who you are before it can lead with a club */
export function SetupScreen() {
  const { actions } = useFranker();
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
      style={{
        minHeight: '100dvh',
        background: C.page,
        fontFamily: FONT,
        color: C.ink,
        letterSpacing: '-0.01em',
        display: 'grid',
        placeItems: 'center',
        padding: 28,
      }}
    >
      <div style={{ width: '100%', maxWidth: 420, display: 'flex', flexDirection: 'column', gap: 18 }}>
        <img src="/logo-mark.png" alt="franker" style={{ height: 46, width: 'auto' }} />

        <div>
          <div style={{ fontSize: 26, fontWeight: 800 }}>who are you?</div>
          <div style={{ fontSize: 14, color: C.quietText, marginTop: 4, lineHeight: 1.5 }}>
            franker is for school clubs. everything here stays on this device until you export it.
          </div>
        </div>

        <div
          style={{
            border: `1.5px dashed ${C.quiet}`,
            borderRadius: '18px 13px 16px 14px',
            padding: 18,
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
            background: 'rgba(255,255,255,.4)',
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

          <div style={{ marginTop: 4 }}>
            <Btn onClick={start} disabled={!name.trim()}>
              start
            </Btn>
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
