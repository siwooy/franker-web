# franker-web

React 19 + Vite + TypeScript. The app runs in two modes decided at build time:
local (`localStorage` + IndexedDB) or server (a Supabase project). Nothing in
`src/components` knows which — `src/lib/backend/` does.

Read [`README.md`](README.md) for what the app is, [`DEPLOYING.md`](DEPLOYING.md)
for the hosted deploy that is live, and [`infra/README.md`](infra/README.md) for
the self-hosted alternative.

## The design system is not negotiable

`_handoff/franker-feed-social-design/project/readme.md` is the source. The parts
that constrain code, and that a change is wrong if it breaks:

- **Three greys, no accent.** `#E9E9E9` page, `#444444` ink, `#ADADAD` quiet,
  `#606060` for muted text. Surfaces separate by a white tint, never a hue.
- **No box-shadows exist.** Depth is a hairline, an outline, or a tint.
- **No symmetric corners.** Every `borderRadius` is four values.
- **Everything is lowercase.** No title case, no ALL CAPS, no emoji, no monospace.
- **One curve.** `cubic-bezier(.5,.39,0,.96)` at `.35s`.
- **Hit targets are never under 44px**, however tight the surrounding chrome gets.
- **Icons are drawn in `components/icons/Icon.tsx`.** No icon font, no CDN set.

## Testing

There is no test runner installed. Pure logic is checked by building a script
with esbuild (already a vite dependency) and running it under node:

```bash
./node_modules/.bin/esbuild <script>.ts --bundle --platform=node --format=cjs \
  --alias:@=./src --define:import.meta.env='{}' --outfile=/tmp/check.cjs && node /tmp/check.cjs
```

`--define:import.meta.env='{}'` is required: the import chain reaches
`lib/backend/index.ts`, which reads `import.meta.env` at module load.

Before pushing: `npm run typecheck && npm run build`. Cloudflare Pages builds
from `main` on every push.

## Skill routing

When the user's request matches an available skill, invoke it via the Skill tool. When in doubt, invoke the skill.

Key routing rules:
- Product ideas/brainstorming → invoke /office-hours
- Strategy/scope → invoke /plan-ceo-review
- Architecture → invoke /plan-eng-review
- Design system/plan review → invoke /design-consultation or /plan-design-review
- Full review pipeline → invoke /autoplan
- Bugs/errors → invoke /investigate
- QA/testing site behavior → invoke /qa or /qa-only
- Code review/diff check → invoke /review
- Visual polish → invoke /design-review
- Ship/deploy/PR → invoke /ship or /land-and-deploy
- Save progress → invoke /context-save
- Resume context → invoke /context-restore
- Author a backlog-ready spec/issue → invoke /spec
