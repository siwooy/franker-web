# Franker Design System (Drizzly)

Franker is a school-club social network: students post activity photos, videos, activity
logs and attachments **to a club**, and the club — not the person — is what the feed leads
with. "Drizzly" is this release of the system: three greys, one typeface, hand-drawn
geometry and a single easing curve that everything obeys.

## Sources this system was built from

- `assets/brand-board.png` — the original *franker Design System* artboard supplied by the
  user (brand colours, font specimens, animation note). This is the ground truth for
  colour values, the type choice and the scribble-in easing.
- `assets/franker-logotype.png` / `assets/franker-mark-f.png` — the supplied logotype PNG,
  cropped to its ink bounds (full wordmark) and to the "f" alone (compact rail mark).
- `Franker Feed.dc.html` (project root) — the working franker feed prototype built with the
  user across this project. Every component and UI-kit screen here is lifted from it, not
  invented.

No Figma file, repository or font binaries were provided. See **Caveats**.

## Index

| Path | What it is |
| --- | --- |
| `styles.css` | the only stylesheet consumers link; `@import`s every token file |
| `tokens/` | colours, typography, spacing, hand-drawn radii, motion, elevation |
| `guidelines/` | foundation specimen cards (Design System tab) + this readme |
| `components/core/` | Button, IconButton, Chip, Avatar, AvatarStack, FollowButton, Card |
| `components/navigation/` | NavItem, Tabs, Dropdown |
| `components/forms/` | SearchInput, Composer |
| `components/feed/` | PostCard, ContributorStack, MediaPlaceholder, LogTable, FileRow |
| `components/motion/` | ScribbleSkeleton, PlaneButton |
| `components/icons/` | Icon — the whole hand-drawn glyph set |
| `ui_kits/franker_feed/` | click-through recreation: feed, club page, logs & files |
| `assets/` | logotype, compact mark, brand board |
| `SKILL.md` | Agent-Skills wrapper so this folder works in Claude Code |

## CONTENT FUNDAMENTALS

**Everything is lowercase.** Nav items ("feed", "clubs", "gallery", "logs", "files", "you"),
screen titles ("feed"), buttons ("post", "follow", "following", "get", "remove", "hide"),
section heads ("coming up", "explore clubs", "your clubs"). Sentence-initial capitals only
appear inside a member's own post text, and proper nouns keep their case
("millbrook creek", "ms. adeyemi" — titles stay lowercase too).

**No title case, ever. No ALL CAPS, ever.** An earlier draft used uppercase micro-labels with
letter-spacing; it was removed for being too corporate. There is also **no monospace** in the
system — even numeric labels and file metadata are Manrope.

**Voice: plain, specific, slightly dry.** Copy names the thing that happened and the number
that matters, and stops.

- post: "week 4 sampling at millbrook creek. pH is drifting up again after the rain."
- attachment meta: "pdf · 240 kB · 3 pages"
- empty/end state: "that's everything your clubs posted this term"
- loading: "scribbling the feed in…"
- staged uploads: "3 items attached · they post together"
- rail prep note: "permission slips due friday"

**Second person for instructions to the member** ("share what your club got up to",
"add contributors", "paste the url after posting"), third person for other people's activity
("dev arora & toby ruiz & 1 other"). Never "we".

**Separators:** middle dot `·` between metadata fragments; `&` — never "and" — between
contributor names. Em dashes join a title to its subject ("water quality — site 2").

**Numbers stay honest and small.** Counts are shown raw up to 999 then abbreviated ("1.2k").
No fabricated engagement, no trophies, no streaks.

**No emoji.** The brand board has none, the product has none. Iconography carries all
non-verbal meaning.

## VISUAL FOUNDATIONS

**Palette — three greys, nothing else.** `#E9E9E9` smoky white is the page; `#444444`
explosive gray is text, outlines and every filled control; `#ADADAD` alpine grey is muted
text, quiet borders and all scribble ink. There is no accent hue anywhere, and adding one
is a change to the brand, not a design decision. Surfaces separate from the page by a white
tint at 45–85% (`--tint-1`…`--tint-4`) — never by a different hue and never by a shadow.
`#606060` (`--ink-soft`) is the single in-between tone, used for the contributor line and
media captions.

**Type — Manrope only, at the extremes.** 800 for anything that names something (club, nav,
section head, button), 400 for body and post text, 500 for dropdown rows, 200 available for
whisper-weight display use. Sizes: 26 display / 20 nav / 17 club + post body / 15 controls /
14 secondary / 13 meta / 12 micro. Root letter-spacing is `-0.01em`; body line-height 1.5,
footers 1.9. The logotype face ("Siwoo" — hand-drawn over Verdana) is a PNG asset, never
substituted with a live font.

**Hand-drawn geometry is the system's signature.** No corner radius is symmetric: every box
uses a four-value radius like `12px 9px 13px 10px` (`--radius-hand-*`). Icons are stroked
open paths (1.9–2.05px, round caps and joins) built from wobbly cubic curves — no perfect
circles, rects or straight lines. Avatars are squarish blobs with uneven radii, not circles.

**Backgrounds** are flat smoky white. No gradients, no photographic backdrops, no repeating
patterns. Where an image will eventually live, the placeholder is a **marker scribble**: one
thick (15px) alpine-grey round-cap path scribbled edge to edge inside a hand-radius outline,
with a small caption capsule floating over it ("photo · pond sample, 400x"). Diagonal stripe
("zebra") fills were explicitly rejected.

**Motion — one curve owns the brand.** `cubic-bezier(.5,.39,0,.96)` ("scribble-in") drives
every hover, state change and stroke draw: lazy start, confident middle, lands like a pen
stroke. `--ease-glide` is for travelling objects (the paper plane, the panning camera),
`--ease-settle` for label fades, `--ease-impact` for landings. Standard transition is
`.35s`. Two set pieces define the system's personality:
1. **Scribble skeletons** — loading placeholders are marker scribbles that draw themselves
   in (stroke-dashoffset), hold, then get swiped away from the start (dasharray `100 100`,
   offset 100 → 0 → −100), staggered per element, looping at 2.8s.
2. **Post flight** — pressing *post* plays inside the button: a hand-drawn sine wave whose
   amplitude decays draws at a constant rate while the button window pans along it, a paper
   plane detaches from the pen head and climbs out of the button, then "posted" fades in.
   The new post drops into the feed only after the plane leaves, and a second plane dives in
   from the post's top-left and crashes into the club avatar, which squashes and settles
   while four impact scribbles flick off.

**States.** Hover on rows = white tint at 45–75%; hover on nav items = inverted (explosive
gray fill, smoky-white text); hover on outlined controls = border and text step from alpine
grey to explosive gray. Selected/active = filled explosive gray, or a `--wash` (34% alpine)
plate for toggled feed actions. Disabled = `opacity .5` plus alpine-grey text, never a
greyed-out new colour. There is no press-shrink; presses read through the colour change.

**Borders and depth.** 1px `--divider` hairlines between feed rows; 1.5px `--border-quiet`
outlines on cards and inputs; 2px `--border-strong` on menus and primary buttons; 1.5px
**dashed** alpine grey for staged-but-not-yet-uploaded attachments. **No box-shadows exist
in this system.** The only blur is the sticky feed header's `blur(8px)` over a 92%
smoky-white veil.

**Layout.** Three columns, centred: 270px nav (78px icon-only under 1180px), 640px feed,
340px rail (hidden under 1060px). Row padding 22px, avatar-to-content gap 14px, content
stack gap 10px. Nav and rail are sticky full-height; the feed scrolls. Hit targets never go
below 44px.

## ICONOGRAPHY

The brand board lists icons as "[Curating]" — no icon set was supplied. This system therefore
ships its **own hand-drawn set** as `components/icons/Icon.jsx`: 19 glyphs (feed, calendar,
photo, lines/log, file, person, personPlus, pen, refresh, video, search, trend, dots, check,
chevron, download, play, plane, link) drawn as open stroked cubic paths on a 24×24 box,
1.9–2.05px stroke, round caps and joins, deliberately uneven so they sit next to the
logotype. Rules: **no icon fonts, no emoji, no unicode glyphs as icons, no CDN icon set** —
Lucide/Heroicons geometry is too precise for this brand. Filled shapes appear only for the
three-dot menu, the alert badge dot and a "liked" state. Icons inherit `currentColor` and
sit at 15–21px (17px in feed actions, 21px in nav).

## Intentional additions

- `Icon` — a wrapper over the glyph set, so consumers never hand-roll a path.
- `PlaneButton` — the post-flight animation is brand-defining behaviour, so it is packaged
  as a component rather than left as prototype code.

## Caveats

- **No font binaries.** Manrope is loaded from Google Fonts in `tokens/fonts.css`. If you
  have licensed WOFF2 files, drop them into `assets/fonts/` and swap the `@import` for
  `@font-face` rules.
- **The logotype face is unavailable** as a font; the wordmark is only a PNG. Any headline
  that wants the drawn look must use the asset.
- The club, member and reading data in the UI kit are placeholders from the prototype.
