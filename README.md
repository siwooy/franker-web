# franker web

A working implementation of **Franker Feed** — the school-club social network from the
Claude Design handoff (`Franker Feed.dc.html`, Drizzly release). React 19 + Vite +
TypeScript. No sample data: you set yourself up, make clubs, add members, and everything
you create is real and stays put.

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # tsc -b && vite build
npm run typecheck
```

## Deploying

This repo is the deployment. The box in London runs a checkout of it, and one
command puts both halves live — the Supabase stack behind `api.franker.club` and
this app behind `franker.club`:

```bash
cd /srv/franker/repo && git pull && sudo infra/scripts/deploy.sh
```

Everything that describes the deployment — domains, versions, what is turned on
— is committed in [`infra/config.env`](infra/config.env). The passwords and keys
are generated on the box and never enter git. [`infra/README.md`](infra/README.md)
is the runbook, including the one-time setup.

The client below still stores everything on the device; wiring it to that server
is the next pass.

## How it behaves

- **Nothing scrolls away.** The window itself never scrolls. The nav rail, the right rail
  and the screen header hold still; the middle column scrolls inside them. Messages splits
  further — the thread list and the message pane scroll independently.
- **Everything is saved.** State goes to `localStorage` (debounced); photos, clips,
  sketches and attachments go to **IndexedDB** as real blobs, referenced by id. Reload and
  it's all there. `⋯ → export my data` writes a JSON file; `⋯ → reset everything` wipes both
  stores.
- **You create everything.** First run asks who you are. After that: make a club, add its
  members, post to it, book what's coming up, keep a todo list, message people and club
  rooms. Every screen has an empty state that says what to do next.

## What's here

| screen | notes |
| --- | --- |
| feed | composer, for-you / your-clubs tabs, the post-flight animation |
| clubs | make a club (name, where it meets, picture), follow, explore |
| gallery | every photo and clip, three across, bento spans, lightbox |
| logs / files | every activity log and attachment across your clubs |
| messages | dms and club rooms, real file attachments, share-a-post |
| todo | per-club tasks, check off, remove |
| profile | person or club: posts / replies / reposts / media, roster, edit |
| post | one post, its stamp, comments |

`logs` and `files` are implemented but have no nav entry — the design's nav is six items and
that's deliberate. Reach them with `defaultScreen` or `actions.go('logs')`.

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
    storage.ts    localStorage load/save, export, reset
    files.ts      IndexedDB blob store, object-URL cache, picker, download
    format.ts     counts, relative time, initials, byte sizes, ids
    derive.ts     header copy and the counts the nav badges use
    hover.tsx     the `Hover` primitive — the prototype's style-hover attribute
  state/store.tsx one context: persisted `data`, ephemeral `ui`, and every action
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

- **Local only.** One person, one browser. There is no server, no account and no sync —
  clearing site data (or a different browser) starts over, which is why export exists.
  Members you add are names on a roster, not people who can log in and reply.
- **Storage.** `localStorage` holds the text; files live in IndexedDB, so large clips are
  limited by the browser's quota, not by a 5 MB cap.
- **Timestamps are real.** "12m", "4h", "1w" are computed from when you posted.
- **Deep links.** `copy link` gives you `…/#post-<id>`; opening that link jumps to the post
  on this device.

## Source

`_handoff/` holds the unpacked design bundle — token CSS, component references, the brand
board and the original `Franker Feed.dc.html`. It is reference material, not build input;
only `styles/tokens/*.css` and the two logo PNGs were copied into the app.
