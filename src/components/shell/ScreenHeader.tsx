import { Icon } from '@/components/icons/Icon';
import { headerCopy } from '@/lib/derive';
import { Hover } from '@/lib/hover';
import { isMe, useFranker } from '@/state/store';
import { C, EASE, T } from '@/styles/theme';

/** read by assistive tech, painted nowhere — the feed's heading uses this */
const SR_ONLY = {
  position: 'absolute',
  width: 1,
  height: 1,
  margin: -1,
  padding: 0,
  overflow: 'hidden',
  clip: 'rect(0 0 0 0)',
  clipPath: 'inset(50%)',
  whiteSpace: 'nowrap',
  border: 0,
} as const;

/** sticky inside the middle column — the only place blur is allowed */
export function ScreenHeader() {
  const { data, ui, actions, vw } = useFranker();
  /* The veil is 92% opaque, so the blur behind it contributes almost nothing
     to look at — but it makes this sticky bar a compositor layer that has to
     re-blur its backdrop on every frame of every scroll. On a phone, where
     the top bar and the tab bar were doing the same thing, that was three of
     them. Desktop keeps it; phones get the flat veil and a smooth scroll. */
  const phone = vw < 720;
  const { title, sub } = headerCopy(data, ui);
  const isFeed = ui.screen === 'feed';
  const showBack =
    ui.screen === 'post' ||
    (ui.screen === 'profile' && !(isMe(data, ui.profileOf) && ui.profileKind === 'person'));

  return (
    <header
      style={{
        position: 'sticky',
        top: 0,
        zIndex: 30,
        background: phone ? C.page : C.headerVeil,
        ...(phone ? {} : { backdropFilter: 'blur(8px)' }),
        borderBottom: `1px solid ${C.hairline}`,
      }}
    >
      <div style={{ padding: phone ? '11px 13px 9px' : '18px 22px 14px', display: 'flex', alignItems: 'center', gap: phone ? 9 : 12 }}>
        {showBack && (
          <Hover
            as="button"
            type="button"
            onClick={actions.goBack}
            style={{
              flex: 'none',
              display: 'grid',
              placeItems: 'center',
              width: 36,
              height: 36,
              border: 'none',
              background: 'none',
              color: C.ink,
              borderRadius: '12px 9px 11px 10px',
              cursor: 'pointer',
              transition: `background .35s ${EASE.scribble}`,
            }}
            hoverStyle={{ background: 'rgba(255,255,255,.7)' }}
          >
            <Icon name="back" size={21} stroke={2.1} />
          </Hover>
        )}
        <div style={{ flex: 1, minWidth: 0 }}>
          {/* The page had no h1-h6 at all: every screen title was a div, so a
              screen reader got no outline and "what page am I on" had a visual
              answer but no programmatic one.

              The feed hides the word. It is the one screen you land on, the
              wordmark is already overhead on both layouts, and the tabs under
              this say what you are looking at — "feed" above "for you / your
              clubs" was a label for something nobody had to be told. The h1
              stays in the accessibility tree, which is the half that was
              actually missing. */}
          <h1
            style={
              isFeed
                ? SR_ONLY
                : { fontSize: phone ? 21 : 26, fontWeight: 800, margin: 0, letterSpacing: 'inherit' }
            }
          >
            {title}
          </h1>
          {!!sub && <div style={{ fontSize: phone ? 13 : 14, color: C.quietText, marginTop: 1 }}>{sub}</div>}
        </div>
      </div>

      {isFeed && (
        <div style={{ display: 'flex' }}>
          {(['for you', 'your clubs'] as const).map((key) => {
            const on = ui.tab === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => actions.setUi({ tab: key })}
                style={{
                  flex: 1,
                  background: 'none',
                  border: 'none',
                  borderBottom: `3px solid ${on ? C.ink : 'rgba(173,173,173,.35)'}`,
                  color: on ? C.ink : C.quietText,
                  fontSize: 15,
                  fontWeight: 800,
                  padding: '12px 0 14px',
                  cursor: 'pointer',
                  transition: T,
                }}
              >
                {key}
              </button>
            );
          })}
        </div>
      )}
    </header>
  );
}
