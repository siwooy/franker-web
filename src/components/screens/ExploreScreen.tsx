import { Icon } from '@/components/icons/Icon';
import { PostCard } from '@/components/feed/PostCard';
import { Avatar } from '@/components/primitives/Avatar';
import { Btn, EmptyCard } from '@/components/primitives/Controls';
import { JoinButton } from '@/components/primitives/JoinButton';
import type { Club, Data, Person, Screen } from '@/data/types';
import { plural, rad } from '@/lib/format';
import { Hover } from '@/lib/hover';
import { clubById, useFranker } from '@/state/store';
import { C, EASE, T } from '@/styles/theme';
import { matchesQuery } from './FeedScreen';
import { MediaGrid } from './GalleryScreen';

const WEEK = 7 * 24 * 60 * 60 * 1000;

/** the places that are not on the rail: where they live on a phone.
    gallery is gone from here — the grid is on this screen now. */
const SHORTCUTS: { key: Screen; label: string; radius: string }[] = [
  { key: 'todo', label: 'todo', radius: '9px 11px 8px 10px' },
  { key: 'saved', label: 'saved', radius: '10px 9px 11px 8px' },
  { key: 'logs', label: 'logs', radius: '11px 9px 8px 10px' },
  { key: 'files', label: 'files', radius: '8px 10px 9px 11px' },
  { key: 'settings', label: 'settings', radius: '10px 8px 11px 9px' },
];

/** clubs by how much they posted this week — franker's "what's happening" */
export function activeClubs(d: Data): { club: Club; count: number }[] {
  const since = Date.now() - WEEK;
  return d.clubs
    .map((club) => ({ club, count: d.posts.filter((p) => p.clubId === club.id && p.createdAt > since).length }))
    .sort((a, b) => b.count - a.count || b.club.createdAt - a.club.createdAt)
    .slice(0, 5);
}

/** people you do not follow yet, the ones who post most first */
export function peopleToFollow(d: Data): Person[] {
  return d.people
    .filter((p) => p.id !== d.meId && !d.follows.includes(p.id))
    .map((p) => ({ p, count: d.posts.filter((x) => x.personIds.includes(p.id)).length }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 5)
    .map((x) => x.p);
}

/**
 * Search, and what is going on when you are not searching. Laid out the way
 * x's explore page is: the box up top, then "what's happening" and "who to
 * follow" — here, the clubs that posted this week and the people you don't
 * follow yet.
 */
export function ExploreScreen() {
  const { data, ui, actions } = useFranker();
  const q = ui.query.trim().toLowerCase();

  const clubs = q
    ? data.clubs.filter((c) => `${c.name} ${c.where}`.toLowerCase().includes(q))
    : [];
  const people = q
    ? data.people.filter((p) => `${p.name} ${p.handle} ${p.role}`.toLowerCase().includes(q))
    : [];
  const posts = q ? data.posts.filter((p) => matchesQuery(data, p, q)) : [];

  return (
    <div>
      <div style={{ padding: '18px 22px 6px', display: 'flex', flexDirection: 'column', gap: 12 }}>
        <Hover
          as="label"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            border: `1.5px solid ${C.quiet}`,
            borderRadius: '15px 11px 14px 12px',
            padding: '12px 15px',
            background: C.tint2,
            transition: T,
          }}
          hoverStyle={{ border: `1.5px solid ${C.ink}` }}
        >
          <Icon name="search" size={17} stroke={2} color={C.quiet} />
          <input
            type="text"
            autoFocus
            value={ui.query}
            onChange={(e) => actions.setUi({ query: e.target.value })}
            placeholder="search clubs, posts, people"
            aria-label="search"
            style={{
              border: 'none',
              outline: 'none',
              background: 'none',
              fontSize: 16,
              width: '100%',
              color: C.ink,
            }}
          />
          {!!ui.query && (
            <button
              type="button"
              onClick={() => actions.setUi({ query: '' })}
              aria-label="clear search"
              style={{
                border: 'none',
                background: 'none',
                color: C.quietText,
                fontFamily: 'inherit',
                fontSize: 13,
                fontWeight: 700,
                cursor: 'pointer',
                padding: '4px 2px',
              }}
            >
              clear
            </button>
          )}
        </Hover>

        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {SHORTCUTS.map((s) => (
            <Hover
              key={s.key}
              as="button"
              type="button"
              onClick={() => actions.go(s.key)}
              style={{
                border: `1.5px solid ${C.quiet}`,
                background: 'none',
                color: C.quietText,
                fontFamily: 'inherit',
                fontSize: 13,
                fontWeight: 700,
                padding: '7px 12px',
                minHeight: 44,
                borderRadius: s.radius,
                cursor: 'pointer',
                transition: T,
              }}
              hoverStyle={{ border: `1.5px solid ${C.ink}`, color: C.ink }}
            >
              {s.label}
            </Hover>
          ))}
        </div>
      </div>

      {q ? (
        <Results clubs={clubs} people={people} posts={posts.length} />
      ) : (
        <Overview />
      )}

      {q && posts.length > 0 && (
        <div>
          <SectionHead>{plural(posts.length, 'post', 'posts')}</SectionHead>
          {posts.map((p) => (
            <PostCard key={p.id} post={p} />
          ))}
        </div>
      )}

      {/* Idle explore ends in the wall of everything the school has posted —
          the gallery, which used to be its own rail entry. Searching replaces
          it with results: a grid of unrelated pictures under a set of matches
          would be noise, not discovery. */}
      {!q && (
        <>
          <SectionHead>everything posted</SectionHead>
          <MediaGrid />
        </>
      )}

      <div style={{ padding: '26px 22px 60px' }} />
    </div>
  );
}

function SectionHead({ children }: { children: React.ReactNode }) {
  return <div style={{ padding: '18px 22px 8px', fontSize: 17, fontWeight: 800 }}>{children}</div>;
}

function Results({ clubs, people, posts }: { clubs: Club[]; people: Person[]; posts: number }) {
  const { actions } = useFranker();
  if (!clubs.length && !people.length && !posts) {
    return (
      <EmptyCard title="nothing matches that" note="try a club name, a word from a post, or a member." />
    );
  }
  return (
    <div>
      {clubs.length > 0 && (
        <>
          <SectionHead>{plural(clubs.length, 'club', 'clubs')}</SectionHead>
          <div style={{ padding: '0 22px', display: 'flex', flexDirection: 'column', gap: 10 }}>
            {clubs.map((c, i) => (
              <ClubRow key={c.id} club={c} index={i} />
            ))}
          </div>
        </>
      )}
      {people.length > 0 && (
        <>
          <SectionHead>{plural(people.length, 'person', 'people')}</SectionHead>
          <div style={{ padding: '0 22px', display: 'flex', flexDirection: 'column', gap: 4 }}>
            {people.map((p) => (
              <PersonRow key={p.id} person={p} onOpen={() => actions.openProfile(p.id)} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function Overview() {
  const { data, actions } = useFranker();
  const active = activeClubs(data);
  const suggested = peopleToFollow(data);

  if (!data.clubs.length && !data.people.length) {
    return (
      <EmptyCard
        title="nothing to explore yet"
        note="once there are clubs and posts, the busiest ones land here."
        action={<Btn onClick={() => actions.go('clubs')}>new club</Btn>}
      />
    );
  }

  return (
    <div>
      {active.length > 0 && (
        <>
          <SectionHead>active this week</SectionHead>
          <div style={{ padding: '0 22px', display: 'flex', flexDirection: 'column', gap: 10 }}>
            {active.map(({ club, count }, i) => (
              <ClubRow key={club.id} club={club} index={i} note={count ? `${plural(count, 'post', 'posts')} this week` : 'quiet this week'} />
            ))}
          </div>
        </>
      )}

      {suggested.length > 0 && (
        <>
          <SectionHead>people to follow</SectionHead>
          <div style={{ padding: '0 22px', display: 'flex', flexDirection: 'column', gap: 4 }}>
            {suggested.map((p) => (
              <PersonRow key={p.id} person={p} onOpen={() => actions.openProfile(p.id)} follow />
            ))}
          </div>
        </>
      )}

      {data.sessions.length > 0 && (
        <>
          <SectionHead>coming up</SectionHead>
          <div style={{ padding: '0 22px', display: 'flex', flexDirection: 'column', gap: 4 }}>
            {data.sessions.map((s) => {
              const club = clubById(data, s.clubId);
              return (
                <Hover
                  key={s.id}
                  as="button"
                  type="button"
                  onClick={() => club && actions.openProfile(club.id, true)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 12,
                    textAlign: 'left',
                    border: 'none',
                    background: 'none',
                    padding: '9px 10px',
                    margin: '0 -10px',
                    borderRadius: '12px 9px 11px 10px',
                    fontFamily: 'inherit',
                    color: C.ink,
                    cursor: 'pointer',
                    minHeight: 44,
                    transition: `background .35s ${EASE.scribble}`,
                  }}
                  hoverStyle={{ background: C.tint3 }}
                >
                  <Icon name="calendar" size={18} color={C.quietText} style={{ flex: 'none' }} />
                  <span style={{ minWidth: 0 }}>
                    <span style={{ display: 'block', fontSize: 15, fontWeight: 800 }}>{s.what}</span>
                    <span style={{ display: 'block', fontSize: 13, color: C.quietText }}>
                      {[s.when, club?.name, s.note].filter(Boolean).join(' · ')}
                    </span>
                  </span>
                </Hover>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}

function ClubRow({ club, index, note }: { club: Club; index: number; note?: string }) {
  const { data, actions } = useFranker();
  const follows = data.follows.includes(club.id);
  return (
    <Hover
      onClick={() => actions.openProfile(club.id, true)}
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 12,
        border: `1.5px solid ${C.quiet}`,
        borderRadius: rad(index),
        background: 'rgba(255,255,255,.5)',
        padding: '12px 14px',
        cursor: 'pointer',
        transition: `border-color .35s ${EASE.scribble}`,
      }}
      hoverStyle={{ border: `1.5px solid ${C.ink}` }}
    >
      <Avatar name={club.name} club fileId={club.avatarId} size={40} radius="14px 11px 13px 12px" />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 15, fontWeight: 800, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
          {club.name}
        </div>
        <div style={{ fontSize: 13, color: C.quietText, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
          {[note, plural(club.memberIds.length, 'member', 'members'), club.where].filter(Boolean).join(' · ')}
        </div>
      </div>
      <JoinButton clubId={club.id} size="sm" />
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          actions.toggleFollow(club.id);
        }}
        style={{
          flex: 'none',
          border: `1.5px solid ${C.ink}`,
          background: follows ? 'none' : C.ink,
          color: follows ? C.ink : C.page,
          fontFamily: 'inherit',
          fontSize: 13,
          fontWeight: 800,
          padding: '7px 13px',
          minHeight: 44,
          borderRadius: '11px 8px 10px 9px',
          cursor: 'pointer',
          transition: T,
        }}
      >
        {follows ? 'following' : 'follow'}
      </button>
    </Hover>
  );
}

function PersonRow({ person, onOpen, follow = false }: { person: Person; onOpen: () => void; follow?: boolean }) {
  const { data, actions } = useFranker();
  const follows = data.follows.includes(person.id);
  return (
    <Hover
      onClick={onOpen}
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 12,
        padding: '9px 10px',
        margin: '0 -10px',
        borderRadius: '12px 9px 11px 10px',
        cursor: 'pointer',
        minHeight: 44,
        transition: `background .35s ${EASE.scribble}`,
      }}
      hoverStyle={{ background: C.tint3 }}
    >
      <Avatar name={person.name} fileId={person.avatarId} size={36} radius="13px 10px 12px 11px" />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 15, fontWeight: 800, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
          {person.name}
        </div>
        <div style={{ fontSize: 13, color: C.quietText, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
          {[person.handle, person.role].filter(Boolean).join(' · ')}
        </div>
      </div>
      {(follow || follows) && person.id !== data.meId && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            actions.toggleFollow(person.id);
          }}
          style={{
            flex: 'none',
            border: `1.5px solid ${C.ink}`,
            background: follows ? 'none' : C.ink,
            color: follows ? C.ink : C.page,
            fontFamily: 'inherit',
            fontSize: 13,
            fontWeight: 800,
            padding: '7px 13px',
            minHeight: 44,
            borderRadius: '11px 8px 10px 9px',
            cursor: 'pointer',
            transition: T,
          }}
        >
          {follows ? 'following' : 'follow'}
        </button>
      )}
    </Hover>
  );
}
