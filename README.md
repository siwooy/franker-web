# franker web

A working implementation of **Franker Feed** — the school-club social network from the
Claude Design handoff (`Franker Feed.dc.html`, Drizzly release). React 19 + Vite +
TypeScript. No sample data: you set yourself up, make clubs, add members, and everything
you create is real and stays put.

It runs in one of two modes, decided at build time:

| mode | when | where things live |
| --- | --- | --- |
| **local** | `npm run dev`, or any build without server settings | this browser: `localStorage` for state, IndexedDB for files |
| **server** | the deploy writes `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` into `.env.production` | the Supabase stack in `infra/`: accounts, one school, everyone's posts |

Nothing in `src/components` knows which one it is talking to; `lib/backend/` does.

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # tsc -b && vite build
npm run typecheck
```

## Deploying

Two ways, same schema and same client. The app reads `VITE_SUPABASE_URL` and
`VITE_SUPABASE_ANON_KEY` at build time and talks to whatever is behind them, so
moving between these is a dump, a restore and two variables.

**Hosted — [`DEPLOYING.md`](DEPLOYING.md).** Cloudflare Pages serves the built
app, a hosted Supabase project is the API. No machine to run, and the auth
emails password reset needs actually send. A deploy is a push. Start here.

**Your own box — [`infra/README.md`](infra/README.md).** The Supabase stack
behind `api.franker.club` and this app behind `franker.club`, both from a
checkout of this repo:

```bash
cd /srv/franker/repo && git pull && sudo infra/scripts/deploy.sh
```

Everything that describes that deployment — domains, versions, what is turned on
— is committed in [`infra/config.env`](infra/config.env); the passwords and keys
are generated on the box and never enter git. Worth the work once storage costs
more than a server does, or when the data has to sit on hardware you control.

Either way the client below talks to the server: sign up with a username, and
what you post is what everyone at the school sees.

## How it behaves

- **Nothing scrolls away.** The window itself never scrolls. The nav rail, the right rail
  and the screen header hold still; the middle column scrolls inside them. Messages splits
  further — the thread list and the message pane scroll independently.
- **Everything is saved.** Locally, state goes to `localStorage` (debounced) and photos,
  clips, sketches and attachments go to **IndexedDB** as real blobs, referenced by id. On a
  server, every action is applied to the screen first and sent as a mutation after; if the
  server refuses it, the screen says so and reads the truth back. `settings → export my
  data` writes a JSON file; `settings → reset everything` wipes this device.
- **You look around first.** Reading, searching and opening things work signed out. The
  "who are you?" sheet appears the first time you try to put your name on something, says
  which thing, and hands you straight back to it. Locally it asks for a name; on a server
  it is the account form — sign up with a username (checked live) or sign in.
- **You create everything.** Make a club, invite people to it, post to it, book what's
  coming up, keep a todo list, message people and club rooms. Every screen has an empty
  state that says what to do next.
- **Clubs have a door.** Anyone can sign up and read; joining a club takes two people. A
  member invites you by `@username`, or invites an email address that has not signed up
  yet, or you ask to join and a member says yes. Nobody is put on a roster without having
  asked or agreed — on a server the client cannot write to `club_members` at all.
- **Other people show up.** On a server, someone else's post, reply or like appears without
  a refresh: the client listens to the realtime publication and re-reads on any change.

## What's here

| screen | notes |
| --- | --- |
| feed | composer, for-you / your-clubs tabs, the post-flight animation |
| explore | search across clubs, people and posts; when idle, the clubs active this week, people to follow, what's coming up |
| clubs | make a club (name, where it meets, picture), follow, explore |
| gallery | every photo and clip, three across, bento spans, lightbox |
| notifications | likes, boosts, replies, poll votes, follows, being added to a club — new since you last looked is tinted |
| messages | dms and club rooms, real file attachments, share-a-post |
| todo | per-club tasks, check off, remove |
| saved | the posts you bookmarked, private to you |
| settings | account (username, email, password, sign out), your data (export, upload what's on this device, reset), about |
| profile | person or club: posts / replies / reposts / media, roster, edit |
| post | one post, its stamp, comments |
| logs / files | every activity log and attachment across your clubs |

The nav is laid out the way x's is — home, explore, notifications, messages, bookmarks,
you — with franker's clubs, gallery and todo kept in. The phone tab bar has five targets
(feed, explore, clubs, notifications, messages); "you" is the avatar in the top bar, and
explore carries chips to gallery, todo, saved, logs, files and settings. Notifications are
derived, not stored: on a server they are read off reactions, comments, votes, follows and
rosters; locally there is nobody else to make them.

### Attachments are real

| kind | what happens |
| --- | --- |
| photo | file picker → stored blob → cropped into the post, opens in the lightbox |
| video | file picker → real `<video>` behind franker's own ring + hand-drawn scrubber |
| attachment | any file; **get** writes it back to disk under its own name |
| activity log | an editable table: title, date, reading/value rows, who checked it |
| link | a url; the row shows the host and opens in a new tab |
| poll | options you type; click to vote, counts and the fill bar update |
| sketch | a marker pad — draw it, it attaches as a photo |

## Structure

```
src/
  styles/
    tokens/       colours, type, spacing, hand radii, motion, elevation (from the handoff)
    global.css    page chrome + the keyframes the two set pieces need
    theme.ts      the same values as TS constants, for inline styles
  data/types.ts   the whole data model, and what persists
  lib/
    backend/
      types.ts    the Backend interface: boot, auth, files, one write per action
      local.ts    this device — localStorage + IndexedDB
      supabase.ts the server — auth, a full read into Data, mutations, storage, realtime, the import
      map.ts      rows ↔ Data, pure and tested without a database
      index.ts    picks one from the build's env
    storage.ts    localStorage load/save, export
    blobstore.ts  IndexedDB blob store and object-URL cache
    files.ts      the file facade every component uses: put (with a purpose), url, download, picker
    format.ts     counts, relative time, initials, byte sizes, ids (uuids)
    derive.ts     header copy and the counts the nav badges use
    hover.tsx     the `Hover` primitive — the prototype's style-hover attribute
  state/store.tsx one context: `data`, ephemeral `ui`, and every action — screen first, server after
  components/
    icons/        the hand-drawn glyph set (open stroked cubics on a 24×24 box)
    primitives/   Avatar, buttons and fields, empty/form plates, scribble fills
    shell/        nav rail, phone bars, right rail, screen header
    feed/         Composer, PostCard, Media (photo/video), SketchPad
    screens/      one file per screen, plus first-run setup
    overlays/     Lightbox, ShareSheet, Toast
```

`App` takes the prototype's four props: `showRightRail`, `defaultTab`,
`showEngagementCounts`, `defaultScreen`.

## Design rules this code follows

Read `_handoff/franker-feed-social-design/project/readme.md` for the full system. The parts
that constrain code:

- **Three greys, no accent.** `#E9E9E9` page, `#444444` ink, `#ADADAD` quiet, `#606060` for
  contributor lines and captions. Surfaces separate by a white tint, never a hue or a shadow.
- **No box-shadows exist.** Depth is a 1px hairline, a 1.5–2px outline, or a tint.
- **No symmetric corners.** Every `borderRadius` is four values (`15px 11px 14px 12px`).
- **Everything is lowercase.** No title case, no ALL CAPS, no monospace, no emoji.
- **One curve.** `cubic-bezier(.5,.39,0,.96)` at `.35s` drives every state change.
- **Icons are drawn here.** `components/icons/Icon.tsx` only — no icon font, no CDN set.
- **Placeholders are marker scribbles.** A media box scribbles itself in while its file
  loads, then the picture replaces it.

Hover states use the `Hover` primitive (`lib/hover.tsx`) rather than CSS classes, mirroring
the prototype's `style-hover` attribute so each hover value sits next to the base value it
overrides.

## Notes and limits

- **Local mode is one person, one browser.** No account, no sync — clearing site data (or a
  different browser) starts over, which is why export exists. Members you add are names on
  a roster, not people who can log in and reply, so notifications stay empty.
- **Server mode is one school, and it reads in public.** Signup is open — that is the
  product, not an oversight — and since `0007_public_reading.sql` so is reading: clubs,
  posts, photos, replies and profiles are readable by anyone, signed in or not, which is
  what makes "you look around first" true on a server rather than only on a device. Say it
  plainly before you deploy this for real children: everything a student posts is on the
  open internet, and crawlers will find it. Messages, todos, saved posts and invitations
  are the exception and stay behind an account. Members are accounts, and there are exactly
  three ways onto a roster: an invitation to an `@username`, an invitation to an email
  address (which waits until somebody signs up with it), or a request that a member
  approves. Only the person who made a club can delete it, only the poster can delete a
  post — the same rules the policies in `infra/migrations` enforce. Nobody signed out can
  write anything at all.
- **Files pick a bucket by purpose.** `avatars` (public), `media` (post attachments,
  readable by the school), `dm-media` (readable only by the thread). `putFile(blob,
  purpose)` decides; a file id on the server is `<bucket>/<uid>/<uuid>.<ext>`.
- **Moving a device's data up.** `settings → upload what's on this device` copies clubs,
  posts, files, todos and sessions made locally onto the server, once, then clears the
  device. Roster names and messages to them stay behind — they were not accounts.
- **Storage.** `localStorage` holds the text; files live in IndexedDB, so large clips are
  limited by the browser's quota, not by a 5 MB cap.
- **Timestamps are real.** "12m", "4h", "1w" are computed from when you posted.
- **Deep links.** `copy link` gives you `…/#post-<id>`; opening that link jumps to the post
  once whatever holds the posts has answered.
- **Not exercised against a live database here.** The row mapping is unit-tested and every
  screen was driven in a headless browser in both modes, but the sandbox this was built in
  cannot reach a Supabase stack. Expect the first sign-up on a fresh box to be the real
  test; `infra/README.md` says where to look.

## Source

`_handoff/` holds the unpacked design bundle — token CSS, component references, the brand
board and the original `Franker Feed.dc.html`. It is reference material, not build input;
only `styles/tokens/*.css` and the two logo PNGs were copied into the app.
