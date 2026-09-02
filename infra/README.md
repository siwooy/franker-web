# franker infrastructure

Self-hosted Supabase and the franker web app, on one box in London, deployed
from this repo.

The box runs a checkout of this repository. A deploy is:

```bash
cd /srv/franker/repo
git pull
sudo infra/scripts/deploy.sh
```

That one command prepares the machine if it has never been prepared, brings the
Supabase stack up to what `config.env` asks for, applies any new migrations,
rebuilds the web app and publishes it. Running it twice changes nothing the
second time.

```
infra/
  config.env     domains, email, versions — committed, edit this
  deploy.env     which machine to ssh to — gitignored, only for remote deploys
  scripts/       box-setup, prepare, deploy, bootstrap, migrate, backup, restore
  stack/         env template, compose hardening, Caddyfile, systemd units
  migrations/    the franker schema, RLS and storage buckets
  terraform/     optional: build the box from scratch instead of using one you have
```

## What ends up running

| | |
| --- | --- |
| `franker.club` | the built web app, served straight off disk by Caddy |
| `api.franker.club` | Supabase — auth, PostgREST, realtime, storage |
| everything else | localhost only: Postgres, Kong, Studio, the pooler |

Caddy is the only process the internet can reach, on 80 and 443, with
certificates it gets from Let's Encrypt itself. Every port the Supabase compose
file would otherwise publish is rebound to `127.0.0.1`.

## First time

**1. DNS.** Two A records at your registrar, both pointing at the box:

```
franker.club.       A   <ip>
api.franker.club.   A   <ip>
www.franker.club.   A   <ip>     (optional, Caddy serves it if it exists)
```

Do this first and let it propagate. Caddy asks for certificates the moment it
starts; if the names don't resolve it retries with backoff, so it recovers, but
slowly. While experimenting, uncomment `acme_ca` in `stack/Caddyfile` to use
Let's Encrypt's staging CA and avoid the rate limit.

**2. Open 80 and 443 in the OCI console.** Networking → your VCN → the subnet's
security list → add ingress rules for TCP 80 and 443 from `0.0.0.0/0`. The
deploy opens the box's own iptables, but it cannot touch the cloud firewall in
front of it — this is the step people miss, and the symptom is a connection that
hangs rather than refuses.

**3. Get the repo onto the box.** It is private, so the box needs read access.
`box-setup.sh` handles it: it makes a read-only deploy key, prints it, and tells
you where to paste it.

```bash
ssh <you>@<ip>
sudo mkdir -p /srv/franker && sudo chown $USER /srv/franker
# paste infra/scripts/box-setup.sh into /tmp/box-setup.sh, then:
sudo bash /tmp/box-setup.sh
```

The first run stops and prints a public key. Add it at
**github.com/siwooy/franker-web → Settings → Deploy keys → Add**, leave *Allow
write access* unchecked, then run it again and it clones.

**4. Deploy.**

```bash
cd /srv/franker/repo
sudo infra/scripts/deploy.sh
```

Ten to fifteen minutes the first time — it installs Docker, Caddy and Node,
pulls a dozen container images, generates the secrets, applies the schema and
builds the app.

**5. Pin the Supabase version.** The deploy prints the commit it resolved and
writes it to `/srv/franker/PINNED_REF`. Put that in `FRANKER_SUPABASE_REF` in
`config.env` and commit, so the next rebuild is identical rather than "whatever
master was that day".

## Day to day

| what | how |
| --- | --- |
| ship anything | commit, push, then `git pull && sudo infra/scripts/deploy.sh` |
| ship only the frontend | `sudo infra/scripts/deploy.sh --app-only` (~30s) |
| ship only the backend | `sudo infra/scripts/deploy.sh --stack-only` |
| deploy without ssh-ing in | `cd infra && ./scripts/remote-deploy.sh` |
| change a domain or version | edit `infra/config.env`, commit, deploy |
| add a table | add `infra/migrations/000N_*.sql`, commit, deploy |
| read the keys | `sudo infra/scripts/print-keys.sh` |
| open Studio | `ssh -N -L 3000:127.0.0.1:3000 <you>@<ip>` → `localhost:3000` |
| psql | `cd /srv/franker/app/docker && docker compose exec db psql -U postgres` |
| logs | `cd /srv/franker/app/docker && docker compose logs -f auth` |
| restart the stack | `sudo systemctl restart franker-supabase` |
| back up now | `sudo infra/scripts/backup.sh` |
| restore | `sudo infra/scripts/restore.sh franker-db-<stamp>.dump` |

Migrations are applied once each, in filename order, one transaction per file,
tracked in `public.schema_migrations`. A failing file rolls back and stops the
run — so a bad migration leaves the database exactly as it was.

## Choices worth knowing about

**The app is built on the box.** `deploy.sh` runs `npm ci && npm run build`
there and rsyncs `dist/` into `/srv/franker/www`. That is why the deploy is one
command from one place, and why the build always gets the anon key of the server
it is sitting next to — `deploy.sh` reads it out of the stack's own `.env` and
writes `.env.production` before building. Nothing about the app's configuration
is typed twice.

**Settings are committed, secrets are not.** `config.env` is in git because
domains and version pins are not secrets and changing them should be a commit.
`POSTGRES_PASSWORD`, `JWT_SECRET`, the anon and service-role keys are generated
on the box on first deploy, live in `/srv/franker/app/docker/.env` at mode 0600,
and are never regenerated — rotating `JWT_SECRET` under a live database
invalidates every session and every key at once.

**Analytics is off.** The upstream stack ships Logflare and Vector. Neither is
used here and they are the least portable pieces, especially on arm64, so
`patch-compose.py` removes them and repairs the `depends_on` entries pointing at
them. Set `FRANKER_ANALYTICS=true` in `config.env` to keep them.

**The compose patcher is YAML-aware, not a `sed`,** and it refuses to run if the
services it expects have disappeared from upstream's file. A surprising upstream
change fails the deploy instead of quietly publishing Postgres to the internet.
The original is kept beside it as `docker-compose.yml.upstream`.

**Email is auto-confirmed** (`ENABLE_EMAIL_AUTOCONFIRM=true`) so people can sign
up before there is an SMTP relay. Addresses are therefore unverified and there is
no password reset. Point the `SMTP_*` settings at a relay, flip that to `false`,
and redeploy when you want real verification.

**Signup is open, and reading is school-wide — on purpose.** franker is an open
community. Anyone can register, and once registered they can read every post,
profile, comment and club roster. That is the product: the "for you" feed is the
whole school, and a club nobody outside it can see is not much of a club.

**Clubs are what has a door.** There are exactly three ways onto a roster, and
`0006_joining.sql` is the whole of it: a member invites an account by username, a
member invites an email address that has not signed up yet, or somebody asks and
a member says yes. The client cannot write `club_members` at all — 0006 revokes
the insert and drops the last policy that allowed it — so every join goes through
a `security definer` function that checks the one thing making it legitimate.
Nobody ends up on a roster without having asked or agreed.

Two consequences worth knowing. **Email invitations are not emailed.** There is
no SMTP relay yet, so an invitation to an address sits in `club_invites` until
somebody signs up with it; `handle_new_user()` then binds it to the new account
and it becomes a normal pending invitation for them to accept. Tell people you
invited them. Point `SMTP_*` at a relay and that stops being true.

**Addresses are the one thing school-wide reading does not cover.** The read
policy on `club_invites` is `invited_profile_id = auth.uid() or
is_club_member(club_id)` — you see your own invitations, and a club sees the ones
it sent. An email address never leaves the club that typed it.

**Terraform is optional now.** `infra/terraform/` still builds a box from
nothing — VCN, an Always Free Ampere instance, a data volume, a reserved IP, and
the IAM for credential-free backups — and it is worth keeping for a rebuild. But
the deploy no longer depends on it: any Ubuntu or Oracle Linux machine you can
ssh into works, because `prepare.sh` converges it.

## The data model

`migrations/0001_identity.sql` — accounts and usernames
`migrations/0002_franker.sql` — clubs, posts, messages, todos, sessions
`migrations/0003_storage.sql` — the `avatars` and `media` buckets
`migrations/0004_tighten_access.sql` — access-control corrections from the security audit
`migrations/0005_saves_notices_realtime.sql` — saved posts, when follows and rosters
changed and who changed them, the rest of the tables in the realtime publication
`migrations/0006_joining.sql` — invitations and join requests, and the removal of
every direct write to a roster

Shape: **clubs lead, people contribute.** Reading is school-wide, which is what
the feed's "for you" tab means. Writing is scoped — you can only post to a club
you belong to, and only edit what you wrote. Belonging is the thing you cannot
give yourself: see `0006_joining.sql`. Messages are the other exception, readable
only by the people in the thread.

Row level security is on for every table, and the policies lean on three
`security definer` predicates (`is_club_member`, `owns_post`, `in_thread`) so a
policy on a table can ask questions about that same table without recursing.

### Signing up with a username

Usernames are `^[a-z0-9_]{3,20}$`, unique, stored lowercase.

```ts
// 1. live check while they type — callable signed out
const { data: free } = await supabase.rpc('username_available', { candidate })

// 2. sign up, carrying the username as user metadata
await supabase.auth.signUp({
  email,
  password,
  options: { data: { username, name } },
})
```

An `after insert` trigger on `auth.users` reads that metadata and creates the
`public.profiles` row. It raises a clear error if the username is missing,
malformed, or was taken in the gap between the check and the insert — so the
availability call is a convenience, not the thing enforcing uniqueness. The
unique index is. Later changes go through `public.set_username(text)`.

## The client

`src/lib/backend/supabase.ts` is the client side of this schema. What it does, so
a change on either side knows what it is breaking:

1. **Sign-up** carries `username` and `name` as user metadata; the
   `handle_new_user` trigger makes the `profiles` row. The form checks
   `username_available` as you type and the unique index still decides.
2. **One read.** After sign-in it selects every table the account can see (in
   pages of 1000, because that is PostgREST's cap) and folds the rows into the
   app's `Data` in `map.ts`. Notifications are derived from `post_reactions`,
   `comments`, `poll_votes`, `profile_follows` and `club_members.added_by` on
   the way through.
3. **One write per action**, optimistic. The screen changes first; the matching
   insert/update/delete goes second; a refusal shows a toast and re-reads.
   Ids are made on the client (`crypto.randomUUID()`), so the id a post is born
   with is the id it keeps.
4. **Storage.** `avatars` for profile pictures (public), `media` for post
   attachments, `dm-media` for anything sent in a thread. Objects are always
   `<auth.uid()>/<uuid>.<ext>` and `message_attachments.storage_path` holds the
   `dm-media` object name exactly, which the read policy matches on. Private
   buckets are read through signed urls, re-signed after 50 minutes.
5. **Realtime.** One channel on every `postgres_changes` event in `public`; any
   event schedules a re-read 400 ms later. Simple, and always the server's truth.
6. **Import.** `settings → upload what's on this device` copies a browser's local
   clubs, posts, files, todos and sessions up under the signed-in account, then
   clears the device. Roster names and messages cannot come — they were never
   accounts.
7. **Joining.** Seven rpcs, no table writes: `invite_to_club`, `accept_club_invite`,
   `decline_club_invite`, `revoke_club_invite`, `request_to_join`,
   `approve_join_request`, `decline_join_request`. The client makes the row's uuid
   and passes it in, the way it does for posts, so the screen can act on an
   invitation before the read that confirms it. `decline_join_request` covers both
   a member turning somebody down and somebody taking their own request back — the
   function decides which from who is calling.

Rooms: `threadForClub` creates the club's room with every current member as a
participant. A new member is added to the room by the same function that adds
them to the roster, and it has to happen there — `thread_participants` only lets
somebody already in a thread add to it, so a new member cannot put themselves in
the room they just joined. A room made before that rule (or by a member who could
not see the roster) can leave someone out; the unique index then refuses a second
room and the client says so. Removing a member does not remove them from the
room, because only a participant may delete their own row — a rule worth a policy
of its own if it matters.

## Verified, and not

Checked here: every shell script parses (`bash -n`); `gen-keys.py` produces
HS256 tokens whose signature, `role`, `iss` and 10-year expiry all verify;
`patch-compose.py` correctly rebinds ports, drops analytics and vector, cleans
both map- and list-style `depends_on`, and exits non-zero on a drifted upstream
file; `cloud-init.yaml` parses as YAML once terraform's variables are
substituted; the web app builds.

Not checked, because this machine has no Docker, no Linux and no tenancy to
deploy into: the actual deploy end to end, `terraform validate`/`apply`, whether
Let's Encrypt issues, whether Caddy and Node install cleanly on your particular
image, and whether the SQL applies against a live Postgres. Expect to iterate on
the first run — `sudo infra/scripts/deploy.sh` prints where it got to, and
`docker compose ps` in `/srv/franker/app/docker` says what came up.
