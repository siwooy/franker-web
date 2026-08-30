# franker infrastructure

Self-hosted Supabase on one Oracle Cloud box in London (`uk-london-1`), plus the
schema franker runs on — including the username people choose at signup.

This directory is **infra only**. The web app still keeps its data in
localStorage/IndexedDB; migrating the client onto this backend is the next pass,
and the last section here spells out exactly what that involves.

```
infra/
  terraform/     the box, the network, the disk, the reserved IP, backups IAM
  stack/         what runs on it: env, compose hardening, Caddy, systemd units
  migrations/    the franker schema, RLS and storage buckets
  scripts/       deploy, bootstrap, migrate, backup, restore, print-keys
```

## What you get

- One `VM.Standard.A1.Flex` (Ampere, 4 OCPU / 24GB) — **Always Free** eligible in
  London — with a 100GB data volume mounted at `/srv/franker`, so Postgres and
  uploaded files are not on the boot disk.
- The upstream `supabase/supabase` docker stack, pinned to a commit, with every
  published port rebound to `127.0.0.1`.
- Caddy in front on 80/443 with an automatic Let's Encrypt certificate. It is the
  only process the internet can reach.
- Postgres, Kong, Studio and the pooler reachable **only** over ssh.
- A nightly `pg_dump` plus a storage archive pushed to OCI Object Storage using
  the instance's own identity — no cloud credentials sit on the box.

## Before you start

You need: an OCI tenancy with `~/.oci/config` set up, terraform ≥ 1.6, a domain
you can add an A record to, and an ssh key.

```bash
cd infra/terraform
cp terraform.tfvars.example terraform.tfvars   # fill in ocids, domain, your ip
terraform init
terraform apply
```

Then, in order:

1. **DNS.** `terraform output dns_record` prints the A record. Create it and wait
   for it to resolve. Caddy asks Let's Encrypt for a certificate on first boot; if
   the name does not resolve yet it retries with backoff, so this is recoverable,
   just slow. While testing, uncomment `acme_ca` in `stack/Caddyfile` to use the
   staging CA and avoid burning the rate limit.
2. **Wait for cloud-init.** `ssh ubuntu@<ip> 'tail -f /var/log/cloud-init-output.log'`.
   It is done when `/srv/franker/.cloud-init-done` exists.
3. **Deploy the stack.** From `infra/`: `./scripts/deploy.sh`. This pushes
   `stack/`, `scripts/` and `migrations/` and runs `bootstrap.sh`, which clones
   Supabase, generates every secret, hardens the compose file, configures Caddy,
   starts everything and applies the migrations. It is safe to re-run — that is
   how you ship a schema change or bump the Supabase version.
4. **Pin the version.** Bootstrap prints the commit it resolved and writes it to
   `/srv/franker/PINNED_REF`. Copy that into `supabase_ref` in `terraform.tfvars`
   so the next rebuild is identical.
5. **Read the keys.** `ssh ubuntu@<ip> 'sudo /srv/franker/scripts/print-keys.sh'`.

## Day to day

| what | how |
| --- | --- |
| ship a schema change | add `migrations/000N_*.sql`, run `./scripts/deploy.sh` |
| open Studio | `ssh -N -L 3000:127.0.0.1:3000 ubuntu@<ip>` then `localhost:3000` |
| psql | `ssh ubuntu@<ip>` then `cd /srv/franker/app/docker && docker compose exec db psql -U postgres` |
| logs | `docker compose logs -f auth` (or `rest`, `storage`, `kong`) |
| restart | `sudo systemctl restart franker-supabase` |
| back up now | `sudo /srv/franker/scripts/backup.sh` |
| restore | `sudo /srv/franker/scripts/restore.sh franker-db-<stamp>.dump` |

Migrations are applied once each, in filename order, one transaction per file,
tracked in `public.schema_migrations`. A failing file rolls back and stops the run.

## Choices worth knowing about

**Analytics is off.** The upstream stack ships Logflare and Vector. Neither is
used by this app and they are the least portable pieces — particularly on arm64 —
so `patch-compose.py` removes them and cleans up the `depends_on` entries that
pointed at them. Set `FRANKER_ANALYTICS=true` in `/srv/franker/stack.env` and
redeploy to keep them.

**Ports.** `patch-compose.py` is YAML-aware rather than a `sed`, and it refuses to
run if the services it expects have disappeared from upstream's file — so a
surprising upstream change fails the deploy instead of quietly publishing
Postgres to the internet. The original is kept next to it as
`docker-compose.yml.upstream`.

**Secrets** are generated on the box on first boot and never leave it. Terraform
state contains no passwords or keys. `bootstrap.sh` will not regenerate them once
`.env` exists, because rotating `JWT_SECRET` under a live database invalidates
every session and every stored key.

**Email is auto-confirmed** (`ENABLE_EMAIL_AUTOCONFIRM=true`) so people can sign
up before you have an SMTP relay. Addresses are therefore unverified and there is
no password reset. Point `SMTP_*` at a relay, flip that to `false`, and redeploy
when you want real verification.

**If A1 capacity is unavailable in London** — common on the free tier — either try
`availability_domain_index = 1` or `2`, or move to `VM.Standard.E5.Flex`, which
leaves the free tier and starts costing money. Nothing else changes; the images
are multi-arch.

## The data model

`migrations/0001_identity.sql` — accounts and usernames
`migrations/0002_franker.sql` — clubs, posts, messages, todos, sessions
`migrations/0003_storage.sql` — the `avatars` and `media` buckets

Shape: **clubs lead, people contribute.** Reading is school-wide, which is what
the feed's "for you" tab means. Writing is scoped — you can only post to a club
you belong to, and only edit what you wrote. Messages are the exception: readable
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

## What the client pass still needs

Nothing in `src/` has been touched. When you want the app on this backend:

1. `npm i @supabase/supabase-js`, add `VITE_SUPABASE_URL` and
   `VITE_SUPABASE_ANON_KEY` (from `print-keys.sh`) to `.env`.
2. Add sign-in / sign-up screens. The existing first-run `SetupScreen` becomes
   the signup form — it already collects a name and a picture; it gains email,
   password and the username field with the availability check above.
3. Replace `lib/storage.ts` (localStorage) with queries, and `lib/files.ts`
   (IndexedDB) with Supabase Storage against the `media` and `avatars` buckets.
   `useFileUrl` becomes a signed-URL hook; the object name must stay
   `<auth.uid()>/<uuid>.<ext>` or the write policies reject it.
4. Point `state/store.tsx` at the server: the action list is already the right
   shape, so this is mostly turning each action into a mutation plus an
   optimistic update.
5. Subscribe to the realtime publication (`posts`, `comments`, `post_reactions`,
   `messages`, `todos`, `club_members`) so a second person's post appears without
   a refresh.
6. Offer a one-time "upload what's on this device" migration for anyone with
   existing local data.

## Verified, and not

Checked here: every shell script parses (`bash -n`); `gen-keys.py` produces
HS256 tokens whose signature, `role`, `iss` and 10-year expiry all verify;
`patch-compose.py` correctly rebinds ports, drops analytics and vector, cleans
both map- and list-style `depends_on`, and exits non-zero on a drifted upstream
file; `cloud-init.yaml` parses as YAML once Terraform's variables are substituted.

Not checked, because this machine has no Docker, Terraform or OCI CLI and no
tenancy to deploy into: `terraform validate`/`apply`, the actual boot, whether
Let's Encrypt issues, and whether the SQL applies cleanly against a live
Postgres. Expect to iterate on the first `deploy.sh` run — read
`/var/log/cloud-init-output.log` and `docker compose ps` when something is off.
