# Deploying franker

Two hosted services and no servers of your own:

| | what runs there |
| --- | --- |
| **Cloudflare Pages** | the built web app — static files, global CDN |
| **Supabase** (hosted) | Postgres, auth, realtime, storage — the whole API |

Nothing in `src/` knows which one it is talking to. `src/lib/backend/index.ts`
picks its implementation from two build-time variables, and falls back to
local-only mode when they are absent:

```ts
export const backend: Backend = url && key ? createSupabaseBackend(url, key) : createLocalBackend();
```

That is the entire coupling. There are no hardcoded hostnames anywhere in the app.

If you would rather run Supabase yourself on a box you own, that is
[`infra/README.md`](infra/README.md) instead — same schema, same client, more
work. See [Which one](#which-one) at the bottom.

## What is live

| | |
| --- | --- |
| site | `franker.club`, and `franker.pages.dev` |
| Pages project | `franker`, building `main` from `siwooy/franker-web` |
| Supabase project | `franker` (ref `xztefnxbfinwylplmcos`), Sydney, free plan |
| email confirmation | off — see [step 3](#3-decide-about-email-confirmation) |

Two settings differ from the defaults, both deliberately. **Automatically expose
new tables** is off, which is safe here because every table grants explicitly
(`0002:301`, `0005:24`, `0006:446-449`) rather than relying on Supabase's
defaults — so a future table you forget to grant on stays invisible to the API
instead of silently readable. And the key wired into Pages is a **publishable
key** (`sb_publishable_…`), Supabase's replacement for the legacy anon key; it
is a drop-in for `createClient` and browser-safe by design.

---

## Before you start

- A Supabase account, and a project you are willing to keep.
- A Cloudflare account with `franker.club` in it (or whatever domain you are using).
- This repo pushed to GitHub, so Pages can build from it.

## 1. Create the Supabase project

Pick the region closest to your users — London if the school is in the UK. Save
the database password somewhere safe when it is generated; you will want it in
step 2 and there is no way to read it back later.

From **Project Settings → API**, note two values:

- the **Project URL**, `https://<ref>.supabase.co`
- the **anon** / publishable key

The anon key is designed to be public and will be compiled into the JavaScript
bundle. That is fine — Row Level Security is what protects the data, which is
what `0004_tighten_access.sql` and `0006_joining.sql` exist to enforce. The
**`service_role` key must never leave the dashboard.** It bypasses every policy
in the schema, and anything prefixed `VITE_` ends up readable by anyone who
opens devtools.

## 2. Apply the schema

Six migrations, in order. Each is re-runnable, so a partial application is
recoverable by running the whole set again.

| | |
| --- | --- |
| `0001_identity.sql` | profiles, usernames, the `auth.users` trigger that creates a profile at signup |
| `0002_franker.sql` | clubs, posts, comments, threads, todos, and the RLS that scopes writing |
| `0003_storage.sql` | the `avatars` and `media` buckets, and their object policies |
| `0004_tighten_access.sql` | the access-control corrections — splits out `dm-media`, closes the self-add hole |
| `0005_saves_notices_realtime.sql` | saved posts, timestamps the notifications screen needs, realtime |
| `0006_joining.sql` | invitations and join requests — the door on a club |
| `0007_public_reading.sql` | lets `anon` **read** the school's tables, so looking around works without an account |
| `0008_group_chats.sql` | a third kind of thread — any number of people, named by whoever started it |
| `0009_thread_participants_fix.sql` | **required** — without it no dm, room or group can be opened at all |
| `0010_banners.sql` | a banner a profile or a club chose — a picture, or one of the drawings |
| `0011_follows_are_readable.sql` | opens the follow graph for reading, so a profile can show who follows it |
| `0012_club_admins.sql` | only an administrator takes somebody off a roster; the creator is one |
| `0013_club_handles.sql` | gives every club an @tag, so a club can be mentioned like a person |
| `0014_bigger_pictures.sql` | raises the avatars bucket to 12MB and takes heic, avif, bmp and tiff |
| `0015_start_thread.sql` | **required** — makes a thread and its people in one transaction; without it messaging is broken |
| `0016_the_school.sql` | the club everybody is in: no admin, no editing, nobody removed |

Either paste each file into the SQL editor in order, or from a checkout:

```bash
for f in infra/migrations/0*.sql; do
  echo "== $f"
  psql "postgresql://postgres:<password>@db.<ref>.supabase.co:5432/postgres" -v ON_ERROR_STOP=1 -f "$f"
done
```

The buckets are created by `0003`, so there is nothing to click in the Storage
UI. Realtime is enabled by the `alter publication` blocks at the end of `0002`,
`0005` and `0006`, so there is nothing to toggle there either.

**Two dialogs the SQL editor puts in the way.** Every migration trips *"this
query includes destructive operations"* — that is the `drop ... if exists` and
`revoke` statements, which are no-ops on an empty database. `0002` additionally
warns that it *"creates tables without enabling Row Level Security"*: that is
wrong, and it is wrong for an understandable reason. `0002` enables RLS inside a
`do $$ ... execute format(...)` loop, which the editor's static analyser cannot
see into. Choose **Run without RLS** — it means "run my SQL unmodified", not
"disable RLS". The loop covers all 17 tables; the verification below proves it.

Sanity check when it finishes. Every row should read as its own answer:

```sql
select 'public tables' as check, count(*)::text as detail
  from pg_class c join pg_namespace n on n.oid = c.relnamespace
 where n.nspname = 'public' and c.relkind = 'r'
union all
select 'tables with RLS OFF',
       coalesce(string_agg(c.relname, ', ' order by c.relname), 'none (correct)')
  from pg_class c join pg_namespace n on n.oid = c.relnamespace
 where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity
union all
select 'storage buckets',
       coalesce(string_agg(id || case when public then ' (public)' else ' (private)' end,
                           ', ' order by id), 'NONE')
  from storage.buckets
union all
select 'signup trigger on auth.users', coalesce(string_agg(tgname, ', '), 'MISSING')
  from pg_trigger where tgrelid = 'auth.users'::regclass and not tgisinternal
union all
select 'joining rpcs (want 7)', count(*)::text
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname in
   ('invite_to_club','accept_club_invite','decline_club_invite','revoke_club_invite',
    'request_to_join','approve_join_request','decline_join_request')
union all
select 'definer fns missing search_path',
       coalesce(string_agg(p.proname, ', ' order by p.proname), 'none (correct)')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.prosecdef
   and not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) cfg
                    where cfg like 'search_path=%')
union all
select 'tables in realtime publication', count(*)::text
  from pg_publication_tables where pubname = 'supabase_realtime'
union all
select 'club_members INSERT policy',
       coalesce(string_agg(policyname, ', '), 'none (correct)')
  from pg_policies where tablename = 'club_members' and cmd = 'INSERT'
union all
select 'authenticated may INSERT club_members',
       case when has_table_privilege('authenticated', 'public.club_members', 'insert')
            then 'YES - WRONG' else 'no (correct)' end
union all
select 'anon may EXECUTE username_available',
       case when has_function_privilege('anon', 'public.username_available(text)', 'execute')
            then 'yes (correct)' else 'NO - signup check will fail' end;
```

A correct install answers: 21 tables, none with RLS off, three buckets
(`avatars` public, `dm-media` and `media` private), the `on_auth_user_created`
trigger present, 7 rpcs, no definer function missing its `search_path`, 21
tables published to realtime, no `club_members` insert policy or grant, and
`anon` able to run the username check.

## 3. Decide about email confirmation

**Auth → Providers → Email → Confirm email.** This is a real fork, not a
formality, because the client behaves differently either way.

**Off** (recommended for the first rollout). `signUp` returns a session
immediately, the person lands in the app signed in, and the role and profile
picture they chose during setup are saved (`supabase.ts:763-770`).

**On.** `sb.auth.signUp` returns no session, the client detects that and returns
`{ needsEmailConfirmation: true }`, and the store shows *"check your email to
finish signing up"* (`store.tsx:1066-1071`). This works — but note that the
early return happens **before** the profile update, so **the role and avatar
chosen at signup are silently dropped.** The person confirms, signs in, and has
a username and name but no picture until they edit their profile. Turn this on
only once you have decided that is acceptable, or fixed it.

Email invitations work either way. `handle_new_user` fires on the insert into
`auth.users`, which happens at signup regardless of confirmation, so a pending
invite addressed to that address is claimed at that moment.

## 4. Point auth at the real domain

**Auth → URL Configuration.** Set the Site URL to `https://franker.club` and add
it to the redirect allowlist. Skip this and confirmation and password-reset
links will point at `localhost:3000`, which is the single most common way a
first deploy appears broken.

## 5. Build on Cloudflare Pages

Connect the GitHub repo, then:

| setting | value |
| --- | --- |
| framework preset | none |
| build command | `npm run build` |
| output directory | `dist` |
| root directory | *(leave empty — the app is at the repo root)* |

`package-lock.json` is committed, so the build resolves with `npm ci`. Node is
pinned by `.nvmrc` to 22; Vite 6 and TypeScript 5.8 need 20 or newer and the
Pages default has moved around.

Set two **Production** environment variables:

```
VITE_SUPABASE_URL       https://<ref>.supabase.co
VITE_SUPABASE_ANON_KEY  <the anon key from step 1>
```

These are read at build time, not run time. Changing one requires a redeploy to
take effect — a rebuild, not just a cache purge.

If you give the Preview environment the same two values, every pull request gets
a working copy pointed at the same database. Leaving them unset there builds
previews in local mode instead, which is the safer default.

## 6. Custom domain

Add `franker.club` under **Custom domains** in Pages. Cloudflare handles the
certificate.

You do **not** need `api.franker.club`. Supabase serves the API from
`<ref>.supabase.co`, and putting a custom domain in front of it is a paid
add-on. `infra/config.env` mentions that hostname because it describes the
self-hosted path; nothing here reads it.

Deep links need no configuration. The app uses hash routing — `copy link` gives
you `…/#post-<id>` — so a static host serves it correctly with no SPA rewrite
rules.

## 6b. Edge rules (dashboard, optional but worth it)

The site's own defences live in the repo: `public/_headers` sets the content
security policy, HSTS and framing rules, and `functions/_middleware.ts` answers
the paths scanners try (`/.env`, `/wp-login.php`, `*.php`…) with a 404 instead
of the app. Two things only the zone can do, under **Security → WAF**:

- **Rate limit the link reader.** Rule: URI path equals `/api/unfurl`, 30
  requests per 10 seconds per IP, action block for 10 seconds. The app asks once
  per link per day per device, so no person gets near it; a script using
  franker as a free page fetcher does.
- **Drop scanners before they reach Pages.** Custom rule, action block:

  ```
  (starts_with(http.request.uri.path, "/wp-")) or
  (starts_with(http.request.uri.path, "/.") and not starts_with(http.request.uri.path, "/.well-known/")) or
  (ends_with(http.request.uri.path, ".php")) or
  (http.request.uri.path contains "/wp-includes/") or
  (http.request.uri.path in {"/xmlrpc.php" "/server-status" "/@vite/env"})
  ```

  In the logs from late september 2026 more than half of all requests were bots
  walking lists like this.

## 7. First run

Open the site and sign up. That first account is a normal account; there is no
admin. Then check, in order:

1. **The profile row exists.** `select username, name from public.profiles;` — if
   this is empty the `0001` trigger did not fire, and nothing else will work.
2. **Make a club, post to it.** This exercises the club-membership RLS.
3. **Attach a photo.** This exercises storage, the `<uid>/<uuid>.<ext>` path
   convention and the bucket policies.
4. **Invite somebody** from the club profile screen, and accept it from the other
   account. This exercises the definer functions in `0006` — the client cannot
   write `club_members` at all, so if the invite flow works, the schema is
   correctly installed.
5. **Open two browsers.** A post in one should appear in the other without a
   refresh, which confirms the realtime publication.

## Day to day

A deploy is a push. Cloudflare Pages rebuilds on every commit to `main`.

A schema change is a new file in `infra/migrations/`, applied by hand in the SQL
editor. There is no migration runner on this path — `infra/scripts/migrate.sh`
belongs to the self-hosted deploy and is not used here.

## Limits worth knowing before people rely on this

- **Storage is the ceiling that matters.** franker stores real photos, clips and
  attachments. `0003` sets the `media` bucket file-size limit to 200 MB, but the
  hosted project enforces its own global upload cap on top of that, which is
  considerably smaller on the free plan. Check **Settings → Storage** and expect
  either to raise it or to hit it.
- **Free projects pause when idle.** Irrelevant while a school uses it daily;
  relevant if this sits untouched over a summer.
- **Auth email is rate-limited.** Hosted Supabase includes an email sender, which
  is what makes password reset and confirmation work at all here — the
  self-hosted deploy has no SMTP. The free-tier rate limit is low. Attach your
  own under **Auth → SMTP Settings** before any bulk signup day.
- **Backups.** Point-in-time recovery is a paid feature. On the free plan, take
  your own dumps once the data starts to matter.
- **Still no moderation or admin tooling.** Anyone can sign up and read
  everything — that is the product, but it means a bad actor is removed by hand,
  in SQL.

## Which one

Use this path while franker is small: it costs nothing, there is no machine to
patch, and TLS, CDN and email are somebody else's problem.

Move to [`infra/`](infra/README.md) when storage or bandwidth on the hosted plan
costs more than a box does, or when you want the data on hardware you control.
The schema is identical and the client is unchanged — the move is a `pg_dump`, a
restore, and swapping the two environment variables.
