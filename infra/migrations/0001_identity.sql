-- Identity: one profile per account, with a username chosen at signup.
--
-- Signup flow the client will use:
--   1. supabase.rpc('username_available', { candidate })   -- live check as you type
--   2. supabase.auth.signUp({ email, password, options: { data: { username, name } } })
--   3. the trigger below turns that metadata into a row in public.profiles
--
-- Usernames are lowercase a-z 0-9 _ , 3-20 characters, unique, and permanent
-- unless you change them deliberately (see public.set_username).

-- ---------------------------------------------------------------- profiles --

create table if not exists public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  username    text not null unique,
  name        text not null default '',
  role        text not null default '',
  room        text not null default '',
  bio         text not null default '',
  avatar_path text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint username_shape check (username ~ '^[a-z0-9_]{3,20}$')
);

comment on table public.profiles is
  'public identity for an account; username is what people are addressed by';

create index if not exists profiles_username_idx on public.profiles (username);

-- ------------------------------------------------------------- updated_at --

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists profiles_touch on public.profiles;
create trigger profiles_touch before update on public.profiles
  for each row execute function public.touch_updated_at();

-- --------------------------------------------------- username availability --

-- Callable before signup, so the form can say "taken" without creating anything.
create or replace function public.username_available(candidate text)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select lower(coalesce(candidate, '')) ~ '^[a-z0-9_]{3,20}$'
     and not exists (
       select 1 from public.profiles p where p.username = lower(candidate)
     );
$$;

comment on function public.username_available(text) is
  'true when the username is well formed and not taken; safe to call signed out';

revoke all on function public.username_available(text) from public;
grant execute on function public.username_available(text) to anon, authenticated;

-- ------------------------------------------------------------ signup hook --

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  requested text := lower(nullif(trim(new.raw_user_meta_data ->> 'username'), ''));
  display   text := nullif(trim(new.raw_user_meta_data ->> 'name'), '');
begin
  if requested is null then
    raise exception 'a username is required to sign up'
      using errcode = 'check_violation';
  end if;

  if requested !~ '^[a-z0-9_]{3,20}$' then
    raise exception 'username must be 3-20 characters of a-z, 0-9 or _'
      using errcode = 'check_violation';
  end if;

  begin
    insert into public.profiles (id, username, name)
    values (new.id, requested, coalesce(display, requested));
  exception
    when unique_violation then
      -- Two people can race between the availability check and here.
      raise exception 'that username is already taken'
        using errcode = 'unique_violation';
  end;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- --------------------------------------------------------- change username --

create or replace function public.set_username(candidate text)
returns public.profiles
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  wanted text := lower(nullif(trim(candidate), ''));
  result public.profiles;
begin
  if auth.uid() is null then
    raise exception 'not signed in' using errcode = 'insufficient_privilege';
  end if;
  if wanted is null or wanted !~ '^[a-z0-9_]{3,20}$' then
    raise exception 'username must be 3-20 characters of a-z, 0-9 or _'
      using errcode = 'check_violation';
  end if;

  update public.profiles set username = wanted where id = auth.uid()
  returning * into result;
  return result;
exception
  when unique_violation then
    raise exception 'that username is already taken' using errcode = 'unique_violation';
end;
$$;

revoke all on function public.set_username(text) from public;
grant execute on function public.set_username(text) to authenticated;

-- ---------------------------------------------------------------- policies --

alter table public.profiles enable row level security;

drop policy if exists profiles_read on public.profiles;
create policy profiles_read on public.profiles
  for select to authenticated
  using (true);

drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own on public.profiles
  for update to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

-- Rows are only ever created by the signup trigger, which runs as definer.
-- There is deliberately no insert policy and no delete policy: deleting the
-- account in auth.users cascades.

grant usage on schema public to anon, authenticated, service_role;
grant select, update on public.profiles to authenticated;
-- anon deliberately gets no table access; the availability check it needs runs
-- as a security definer function instead.
