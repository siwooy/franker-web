import { useEffect, useRef, useState } from 'react';
import { Avatar } from '@/components/primitives/Avatar';
import { Btn, Field, Label, TextButton } from '@/components/primitives/Controls';
import { backend } from '@/lib/backend';
import { pickFiles } from '@/lib/files';
import { USERNAME_RULE, usernameOf } from '@/lib/format';
import { Hover } from '@/lib/hover';
import { useFranker } from '@/state/store';
import { C, EASE, FONT } from '@/styles/theme';

/**
 * "who are you?" — a sheet, not a gate. Reading the feed, opening a club and
 * searching all work without it. It appears the first time you try to put your
 * name on something, says which thing, and hands you straight back to it.
 *
 * On this device it asks for a name. With a server it is the account form:
 * sign up with a username, or sign in if you already have one.
 */
export function SetupScreen() {
  const { ui, actions, mode } = useFranker();
  const server = mode === 'server';
  /* Sign in first. Signing up happens once; signing in happens every time a
     browser forgets, which is the visit this sheet is usually standing in. */
  const [page, setPage] = useState<'up' | 'in'>('in');

  const [name, setName] = useState('');
  const [role, setRole] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [avatar, setAvatar] = useState<File | undefined>();
  const [preview, setPreview] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [free, setFree] = useState<'unknown' | 'checking' | 'free' | 'taken' | 'bad'>('unknown');

  /**
   * Autofill, which react cannot see.
   *
   * The browser fills a saved login as this opens, fires nothing, and for a
   * password keeps the value to itself until the page is touched. So `email`
   * and `password` stay '' while the fields visibly hold a login, and the
   * button sits disabled on top of it. Landing on sign in put that in front of
   * everybody who has an account.
   *
   * Two halves: the named animation in global.css says a field was filled, so
   * the button can stop being disabled about it; and submit reads the inputs
   * rather than the state, because pressing the button is the touch that makes
   * a filled password readable.
   */
  const emailRef = useRef<HTMLInputElement>(null);
  const passRef = useRef<HTMLInputElement>(null);
  const [filled, setFilled] = useState({ email: false, password: false });
  const onFill = (k: 'email' | 'password') => (e: React.AnimationEvent<HTMLInputElement>) => {
    if (e.animationName === 'frankerAutofilled') setFilled((f) => (f[k] ? f : { ...f, [k]: true }));
  };

  useEffect(() => {
    if (!avatar) {
      setPreview(undefined);
      return;
    }
    const href = URL.createObjectURL(avatar);
    setPreview(href);
    return () => URL.revokeObjectURL(href);
  }, [avatar]);

  /* the live check while they type — a convenience; the unique index decides */
  const wanted = usernameOf(username);
  useEffect(() => {
    if (!server || page !== 'up') return;
    if (!wanted) {
      setFree('unknown');
      return;
    }
    if (!USERNAME_RULE.test(wanted)) {
      setFree('bad');
      return;
    }
    setFree('checking');
    let live = true;
    const t = window.setTimeout(() => {
      backend
        .usernameAvailable(wanted)
        .then((ok) => live && setFree(ok ? 'free' : 'taken'))
        .catch(() => live && setFree('unknown'));
    }, 320);
    return () => {
      live = false;
      window.clearTimeout(t);
    };
  }, [wanted, server, page]);

  const pickAvatar = async () => {
    const [file] = await pickFiles('image/*');
    if (file) setAvatar(file);
  };

  const canUp = server
    ? !!name.trim() && free === 'free' && /\S+@\S+\.\S+/.test(email) && password.length >= 8
    : !!name.trim();
  const canIn =
    (/\S+@\S+\.\S+/.test(email) || filled.email) && (password.length > 0 || filled.password);

  const submit = async () => {
    if (busy) return;
    setError('');
    setBusy(true);
    try {
      if (server && page === 'in') {
        /* the inputs, not the state — see the note by the refs */
        const mail = (emailRef.current?.value || email).trim();
        const pass = passRef.current?.value || password;
        if (!/\S+@\S+\.\S+/.test(mail) || !pass) {
          setError('an email and a password, please');
          return;
        }
        await actions.signIn(mail, pass);
      } else {
        if (!canUp) return;
        await actions.signUp({
          email: email.trim(),
          password,
          username: wanted,
          name: name.trim().toLowerCase(),
          role: role.trim(),
          avatar,
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message.toLowerCase() : "that didn't work");
    } finally {
      setBusy(false);
    }
  };

  const onEnter = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') void submit();
  };

  const usernameNote =
    free === 'free'
      ? `@${wanted} is free`
      : free === 'taken'
        ? `@${wanted} is taken`
        : free === 'bad'
          ? '3 to 20 of a-z, 0-9 or _'
          : free === 'checking'
            ? 'checking…'
            : 'how people will find you';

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
          <div style={{ fontSize: 26, fontWeight: 800 }}>
            {server && page === 'in' ? 'welcome back' : 'who are you?'}
          </div>
          <div style={{ fontSize: 14, color: C.quietText, marginTop: 4, lineHeight: 1.5 }}>
            {ui.setupReason
              ? `franker puts a name on everything, so it needs yours before you ${ui.setupReason}. you'll go straight back to it.`
              : server
                ? 'franker is for school clubs. one account, every club you are in.'
                : 'franker is for school clubs. everything here stays on this device until you export it.'}
          </div>
        </div>

        {server && (
          <div style={{ display: 'flex', gap: 6 }}>
            {(['in', 'up'] as const).map((k, i) => (
              <button
                key={k}
                type="button"
                onClick={() => {
                  setPage(k);
                  setError('');
                }}
                style={{
                  flex: 1,
                  border: `1.5px solid ${page === k ? C.ink : C.quiet}`,
                  background: page === k ? C.ink : 'none',
                  color: page === k ? C.page : C.quietText,
                  fontFamily: 'inherit',
                  fontSize: 14,
                  fontWeight: 800,
                  padding: '11px 12px',
                  /* by position rather than by name: the left tab keeps the
                     left shape whichever of the two is sitting in it */
                  borderRadius: i === 0 ? '13px 10px 12px 11px' : '10px 13px 11px 12px',
                  cursor: 'pointer',
                  transition: `all .35s ${EASE.scribble}`,
                }}
              >
                {k === 'up' ? 'sign up' : 'sign in'}
              </button>
            ))}
          </div>
        )}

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
          {!(server && page === 'in') && (
            <>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <Avatar
                  name={name || '?'}
                  size={52}
                  radius="17px 13px 16px 14px"
                  bg={C.ink}
                  style={preview ? { backgroundImage: `url(${preview})` } : undefined}
                />
                <TextButton onClick={pickAvatar}>{avatar ? 'change picture' : 'add a picture'}</TextButton>
              </div>

              <Label>your name</Label>
              <Field
                autoFocus
                value={name}
                onChange={(e) => setName(e.target.value)}
                onKeyDown={onEnter}
                placeholder="mira okonjo"
                autoComplete="name"
              />

              {server && (
                <>
                  <Label>username</Label>
                  <Field
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    onKeyDown={onEnter}
                    placeholder="mira_o"
                    autoComplete="username"
                    autoCapitalize="none"
                    spellCheck={false}
                  />
                  <div style={{ fontSize: 12, fontWeight: 700, color: free === 'taken' || free === 'bad' ? C.ink : C.quietText, paddingLeft: 2, marginTop: -4 }}>
                    {usernameNote}
                  </div>
                </>
              )}
            </>
          )}

          {server && (
            <>
              <Label>email</Label>
              <Field
                ref={emailRef}
                autoFocus={page === 'in'}
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                onAnimationStart={onFill('email')}
                onKeyDown={onEnter}
                placeholder="mira@school.example"
                autoComplete="email"
                inputMode="email"
              />
              <Label>{page === 'in' ? 'password' : 'password · 8 or more'}</Label>
              <Field
                ref={passRef}
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                onAnimationStart={onFill('password')}
                onKeyDown={onEnter}
                placeholder={page === 'in' ? 'your password' : 'something only you know'}
                autoComplete={page === 'in' ? 'current-password' : 'new-password'}
              />
            </>
          )}

          {!(server && page === 'in') && (
            <>
              <Label>what you do (optional)</Label>
              <Field
                value={role}
                onChange={(e) => setRole(e.target.value)}
                onKeyDown={onEnter}
                placeholder="year 11 · optics team"
              />
            </>
          )}

          {!!error && (
            <div style={{ fontSize: 13, fontWeight: 700, color: C.ink, lineHeight: 1.45 }}>{error}</div>
          )}

          <div style={{ marginTop: 4, display: 'flex', alignItems: 'center', gap: 14 }}>
            <Btn onClick={() => void submit()} disabled={busy || (server && page === 'in' ? !canIn : !canUp)}>
              {busy ? 'one moment…' : server ? (page === 'in' ? 'sign in' : 'sign up') : 'start'}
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
