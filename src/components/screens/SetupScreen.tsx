import { useEffect, useRef, useState } from 'react';
import { Btn, Field, Label } from '@/components/primitives/Controls';
import { backend } from '@/lib/backend';
import { USERNAME_RULE, usernameOf } from '@/lib/format';
import { Hover } from '@/lib/hover';
import { CURVE } from '@/lib/motion';
import { useFranker } from '@/state/store';
import { C, EASE, FONT } from '@/styles/theme';

/**
 * The account sheet — not a gate. Reading the feed, opening a club and
 * searching all work without it; it appears when a screen or an action needs a
 * name on it, and hands you straight back.
 *
 * Wordmark, two tabs, the fields, the button. It used to carry a heading and a
 * paragraph explaining itself above all that, and neither earned the room: the
 * tabs already say what the form is, and the screen underneath already said
 * why it opened. What is left is the form.
 *
 * On this device it asks for a name. With a server it is the account form:
 * sign in, or sign up with a username. The picture and what you do are not
 * here — both are a tap away on your own profile, and neither is worth
 * standing between somebody and the thing they came to do.
 */
/** `leaving`: it is closing, and plays its way out before it unmounts */
export function SetupScreen({ leaving = false }: { leaving?: boolean }) {
  const { actions, mode } = useFranker();
  const server = mode === 'server';
  /* Sign in first. Signing up happens once; signing in happens every time a
     browser forgets, which is the visit this sheet is usually standing in. */
  const [page, setPage] = useState<'up' | 'in'>('in');

  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [free, setFree] = useState<'unknown' | 'checking' | 'free' | 'taken' | 'bad'>('unknown');

  /**
   * Autofill, which react cannot see.
   *
   * The browser fills a saved login as this opens, fires nothing, and for a
   * password keeps the value to itself until the page is touched. So `email`
   * and `password` stay '' while the fields visibly hold a login, and the
   * button sits disabled on top of it.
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
          role: '',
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

  /* only when it is a problem. A name nobody has taken says nothing, which is
     what the resting form should look like. */
  const usernameNote =
    free === 'taken' ? `@${wanted} is taken` : free === 'bad' ? '3 to 20 of a-z, 0-9 or _' : '';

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
        pointerEvents: leaving ? 'none' : undefined,
        animation: leaving ? `frankerFadeOut .24s ${CURVE} both` : `frankerFadeIn .35s ${CURVE} both`,
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: 420,
          display: 'flex',
          flexDirection: 'column',
          gap: 18,
          animation: leaving ? `frankerCardOut .22s ${CURVE} both` : `frankerCardIn .42s ${CURVE} both`,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <img src="/logo-mark.png" alt="franker" style={{ height: 40, width: 'auto' }} />
          {/* the way out, with the backdrop behind it — the sheet no longer
              spends a line of its own telling you it can be closed */}
          <Hover
            as="button"
            type="button"
            onClick={actions.closeSetup}
            title="close"
            aria-label="close"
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
                  {!!usernameNote && (
                    <div style={{ fontSize: 12, fontWeight: 700, color: C.ink, paddingLeft: 2, marginTop: -4 }}>
                      {usernameNote}
                    </div>
                  )}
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
              <Label>{page === 'in' ? 'password' : 'password · 8 characters or more'}</Label>
              <Field
                ref={passRef}
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                onAnimationStart={onFill('password')}
                onKeyDown={onEnter}
                placeholder={page === 'in' ? 'your password' : 'password · 8 characters or more'}
                autoComplete={page === 'in' ? 'current-password' : 'new-password'}
              />
            </>
          )}

          {!!error && (
            <div style={{ fontSize: 13, fontWeight: 700, color: C.ink, lineHeight: 1.45 }}>{error}</div>
          )}

          <div style={{ marginTop: 4 }}>
            <Btn onClick={() => void submit()} disabled={busy || (server && page === 'in' ? !canIn : !canUp)}>
              {busy ? 'one moment…' : server ? (page === 'in' ? 'sign in' : 'sign up') : 'start'}
            </Btn>
          </div>
        </div>

        {/* franker is not run by a school and does not speak for one */}
        <div style={{ fontSize: 12, fontWeight: 600, color: C.quietText, lineHeight: 1.9 }}>
          <Hover
            as="button"
            type="button"
            onClick={() => {
              actions.closeSetup();
              actions.go('privacy');
            }}
            style={{
              border: 'none',
              background: 'none',
              padding: 0,
              fontFamily: 'inherit',
              fontSize: 12,
              fontWeight: 700,
              color: C.quietText,
              cursor: 'pointer',
              transition: `color .35s ${EASE.scribble}`,
            }}
            hoverStyle={{ color: C.ink }}
          >
            privacy
          </Hover>
          <br />
          franker · an independent project
        </div>
      </div>
    </div>
  );
}
