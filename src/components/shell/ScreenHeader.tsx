import { Icon } from '@/components/icons/Icon';
import { ME } from '@/data/types';
import { headerCopy } from '@/lib/derive';
import { Hover } from '@/lib/hover';
import { useFranker } from '@/state/store';
import { C, EASE, T } from '@/styles/theme';

/** sticky inside the middle column — the only place blur is allowed */
export function ScreenHeader() {
  const { data, ui, actions } = useFranker();
  const { title, sub } = headerCopy(data, ui);
  const isFeed = ui.screen === 'feed';
  const showBack =
    ui.screen === 'post' ||
    (ui.screen === 'profile' && !(ui.profileOf === ME && ui.profileKind === 'person'));

  return (
    <header
      style={{
        position: 'sticky',
        top: 0,
        zIndex: 30,
        background: C.headerVeil,
        backdropFilter: 'blur(8px)',
        borderBottom: `1px solid ${C.hairline}`,
      }}
    >
      <div style={{ padding: '18px 22px 14px', display: 'flex', alignItems: 'center', gap: 12 }}>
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
          <div style={{ fontSize: 26, fontWeight: 800 }}>{title}</div>
          {!!sub && <div style={{ fontSize: 14, color: C.quietText, marginTop: 1 }}>{sub}</div>}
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
