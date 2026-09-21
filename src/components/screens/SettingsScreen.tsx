import { useState, type ReactNode } from 'react';
import { Icon, type IconName } from '@/components/icons/Icon';
import { Avatar } from '@/components/primitives/Avatar';
import { Btn, Field, Label, TextButton } from '@/components/primitives/Controls';
import { backend } from '@/lib/backend';
import { pickFiles, putFile } from '@/lib/files';
import { USERNAME_RULE, usernameOf } from '@/lib/format';
import { Hover } from '@/lib/hover';
import { me as meOf, useFranker } from '@/state/store';
import { C, EASE } from '@/styles/theme';

/**
 * Laid out like x's settings: your account, your data, then about. Only the
 * rows that mean something here are shown — on this device there is no
 * password to change, with a server there is nothing to wipe.
 */
export function SettingsScreen() {
  const { data, actions, mode } = useFranker();
  const you = meOf(data);
  const server = mode === 'server';
  const [panel, setPanel] = useState<'none' | 'username' | 'password' | 'reset'>('none');
  const [importing, setImporting] = useState(false);
  const [note, setNote] = useState('');

  const pickAvatar = async () => {
    const [file] = await pickFiles('image/*');
    if (!file) return;
    actions.requireMe('change your picture', async () => {
      const avatarId = await putFile(file, 'avatar');
      actions.saveProfile({ avatarId });
    });
  };

  const upload = async () => {
    if (importing) return;
    setImporting(true);
    setNote('');
    try {
      const s = await actions.importFromDevice();
      const parts = [
        `${s.clubs} ${s.clubs === 1 ? 'club' : 'clubs'}`,
        `${s.posts} ${s.posts === 1 ? 'post' : 'posts'}`,
        `${s.files} ${s.files === 1 ? 'file' : 'files'}`,
        `${s.todos} todos`,
        `${s.sessions} sessions`,
      ];
      setNote(`uploaded ${parts.join(', ')}.${s.skipped.length ? ` left behind: ${s.skipped.join('; ')}.` : ''}`);
    } catch (err) {
      setNote(err instanceof Error ? err.message.toLowerCase() : "that didn't work");
    } finally {
      setImporting(false);
    }
  };

  return (
    <div style={{ padding: '18px 22px 60px', display: 'flex', flexDirection: 'column', gap: 22 }}>
      <Section title="your account" icon="person">
        {you ? (
          <>
            <Row
              lead={<Avatar name={you.name} fileId={you.avatarId} size={40} radius="14px 11px 13px 12px" bg={C.ink} />}
              title={you.name}
              sub={[you.handle, you.role].filter(Boolean).join(' · ')}
              action={<TextButton onClick={pickAvatar}>change picture</TextButton>}
            />
            <Row title="profile" sub="name, what you do, where to find you, bio" action={<TextButton onClick={actions.openMe}>edit</TextButton>} />
            {server && (
              <>
                <Row
                  title="username"
                  sub={`you're ${you.handle} · how people find and message you`}
                  action={<TextButton onClick={() => setPanel(panel === 'username' ? 'none' : 'username')}>change</TextButton>}
                />
                {panel === 'username' && <UsernamePanel current={usernameOf(you.handle)} onDone={() => setPanel('none')} />}
                <Row title="email" sub={backend.email() || 'not known on this device'} />
                <Row
                  title="password"
                  sub="8 or more characters"
                  action={<TextButton onClick={() => setPanel(panel === 'password' ? 'none' : 'password')}>change</TextButton>}
                />
                {panel === 'password' && <PasswordPanel onDone={() => setPanel('none')} />}
                <Row
                  title="sign out"
                  sub="this device forgets you; your clubs and posts stay on the server"
                  action={
                    <Btn size="sm" variant="secondary" onClick={() => void actions.signOut()}>
                      <Icon name="leave" size={15} stroke={2} />
                      sign out
                    </Btn>
                  }
                />
              </>
            )}
          </>
        ) : (
          <Row
            title={server ? 'not signed in' : 'no profile yet'}
            sub={server ? 'sign in, or make an account' : 'say who you are and everything you make is yours'}
            action={<Btn size="sm" onClick={actions.openMe}>{server ? 'sign in' : 'say who you are'}</Btn>}
          />
        )}
      </Section>

      <Section title="your data" icon="file">
        <Row
          title="export my data"
          sub="everything franker knows, as one json file"
          action={<TextButton onClick={actions.exportEverything}>export</TextButton>}
        />
        {server && backend.hasLocalData() && (
          <Row
            title="upload what's on this device"
            sub="clubs, posts, files, todos and sessions made here before there was a server. once."
            action={
              <Btn size="sm" onClick={() => actions.requireMe('upload what is on this device', () => void upload())} disabled={importing}>
                {importing ? 'uploading…' : 'upload'}
              </Btn>
            }
          />
        )}
        {!!note && <div style={{ fontSize: 13, color: C.soft, lineHeight: 1.5, padding: '0 2px' }}>{note}</div>}
        {!server && (
          <>
            <Row
              title="reset everything"
              sub="wipes this device: profile, clubs, posts and every file"
              action={<TextButton onClick={() => setPanel(panel === 'reset' ? 'none' : 'reset')}>reset</TextButton>}
            />
            {panel === 'reset' && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '4px 2px 8px', flexWrap: 'wrap' }}>
                <span style={{ fontSize: 13, color: C.ink, fontWeight: 700 }}>this can't be undone. export first?</span>
                <Btn size="sm" onClick={() => { setPanel('none'); actions.resetEverything(); }}>
                  yes, reset
                </Btn>
                <TextButton onClick={() => setPanel('none')}>keep it</TextButton>
              </div>
            )}
          </>
        )}
      </Section>

      <Section title="about" icon="lines">
        <Row
          title="franker for schools"
          sub={server ? 'your school runs its own copy. posts are readable by everyone signed in; messages by the people in them.' : 'everything stays in this browser until you export it. nothing is sent anywhere.'}
        />
        <Row title="the design" sub="three greys, one typeface, hand-drawn corners, one curve. drizzly release." />
        <Row title="lab safety · club rules · ask a teacher" sub="franker is a place to show your work, not a place to be alone with a problem." />
      </Section>
    </div>
  );
}

function Section({ title, icon, children }: { title: string; icon: IconName; children: ReactNode }) {
  return (
    <section
      style={{
        border: `1.5px solid ${C.quiet}`,
        borderRadius: '18px 13px 16px 14px',
        padding: '16px 18px',
        background: C.tint1,
        display: 'flex',
        flexDirection: 'column',
        gap: 4,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 9, marginBottom: 8 }}>
        <Icon name={icon} size={18} />
        <div style={{ fontSize: 17, fontWeight: 800 }}>{title}</div>
      </div>
      {children}
    </section>
  );
}

function Row({ lead, title, sub, action }: { lead?: ReactNode; title: string; sub?: string; action?: ReactNode }) {
  return (
    <Hover
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 12,
        padding: '10px 10px',
        margin: '0 -10px',
        minHeight: 44,
        borderRadius: '12px 9px 11px 10px',
        transition: `background .35s ${EASE.scribble}`,
      }}
      hoverStyle={{ background: 'rgba(255,255,255,.55)' }}
    >
      {lead}
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 15, fontWeight: 800 }}>{title}</div>
        {!!sub && <div style={{ fontSize: 13, color: C.quietText, lineHeight: 1.45, textWrap: 'pretty' }}>{sub}</div>}
      </div>
      {action && <div style={{ flex: 'none' }}>{action}</div>}
    </Hover>
  );
}

function UsernamePanel({ current, onDone }: { current: string; onDone: () => void }) {
  const { actions } = useFranker();
  const [value, setValue] = useState(current);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const wanted = usernameOf(value);
  const ok = USERNAME_RULE.test(wanted) && wanted !== current;

  const save = async () => {
    if (!ok || busy) return;
    setBusy(true);
    setError('');
    try {
      await actions.setUsername(wanted);
      onDone();
    } catch (err) {
      setError(err instanceof Error ? err.message.toLowerCase() : "that didn't work");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8, padding: '2px 2px 10px' }}>
      <Label>new username · 3 to 20 of a-z, 0-9 or _</Label>
      <div style={{ display: 'flex', gap: 8 }}>
        <Field autoFocus value={value} onChange={(e) => setValue(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && void save()} autoCapitalize="none" spellCheck={false} style={{ padding: '9px 12px' }} />
        <Btn size="sm" onClick={() => void save()} disabled={!ok || busy}>
          {busy ? 'saving…' : 'save'}
        </Btn>
        <TextButton onClick={onDone}>cancel</TextButton>
      </div>
      {!!error && <div style={{ fontSize: 13, fontWeight: 700 }}>{error}</div>}
    </div>
  );
}

function PasswordPanel({ onDone }: { onDone: () => void }) {
  const { actions } = useFranker();
  const [a, setA] = useState('');
  const [b, setB] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const ok = a.length >= 8 && a === b;

  const save = async () => {
    if (!ok || busy) return;
    setBusy(true);
    setError('');
    try {
      await actions.changePassword(a);
      onDone();
    } catch (err) {
      setError(err instanceof Error ? err.message.toLowerCase() : "that didn't work");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8, padding: '2px 2px 10px' }}>
      <Label>new password</Label>
      <Field autoFocus type="password" value={a} onChange={(e) => setA(e.target.value)} autoComplete="new-password" style={{ padding: '9px 12px' }} />
      <Label>again</Label>
      <Field type="password" value={b} onChange={(e) => setB(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && void save()} autoComplete="new-password" style={{ padding: '9px 12px' }} />
      {a && b && a !== b && <div style={{ fontSize: 12, fontWeight: 700, color: C.quietText }}>those don't match</div>}
      <div style={{ display: 'flex', gap: 8 }}>
        <Btn size="sm" onClick={() => void save()} disabled={!ok || busy}>
          {busy ? 'saving…' : 'save'}
        </Btn>
        <TextButton onClick={onDone}>cancel</TextButton>
      </div>
      {!!error && <div style={{ fontSize: 13, fontWeight: 700 }}>{error}</div>}
    </div>
  );
}
