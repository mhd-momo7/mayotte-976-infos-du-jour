-- Authentification par e-mail, profils publics et identité privée.
-- Compatible avec le schéma initial qui possède déjà public.profiles.
begin;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  public_pseudonym text not null,
  preferred_language text not null default 'fr'
    check (preferred_language in ('fr', 'sw', 'ki')),
  created_at timestamptz not null default now()
);

alter table public.profiles
  add column if not exists privacy_consent_at timestamptz;

do $$
begin
  if exists (
    select 1
    from public.profiles
    group by lower(public_pseudonym)
    having count(*) > 1
  ) then
    raise exception 'Duplicate pseudonyms differ only by letter case'
      using hint = 'Resolve duplicate public_pseudonym values before applying this migration.';
  end if;
end;
$$;

create unique index if not exists profiles_public_pseudonym_lower_key
  on public.profiles (lower(public_pseudonym));

alter table public.profiles enable row level security;
revoke all on public.profiles from anon, authenticated;
grant select (id, public_pseudonym, created_at) on public.profiles to anon, authenticated;
grant update (public_pseudonym, preferred_language) on public.profiles to authenticated;

drop policy if exists "profiles_public_read" on public.profiles;
create policy "profiles_public_read" on public.profiles
  for select to anon, authenticated using (true);

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles
  for update to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

create table if not exists public.profile_identity (
  user_id uuid primary key references auth.users(id) on delete cascade,
  first_name text not null check (char_length(first_name) between 1 and 80),
  last_name text not null check (char_length(last_name) between 1 and 80),
  updated_at timestamptz not null default now()
);

alter table public.profile_identity enable row level security;
revoke all on public.profile_identity from anon, authenticated;
grant select on public.profile_identity to authenticated;

drop policy if exists "identity_select_own" on public.profile_identity;
create policy "identity_select_own" on public.profile_identity
  for select to authenticated using (auth.uid() = user_id);

create or replace function public.is_pseudonym_available(candidate text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select char_length(candidate) between 3 and 20
     and candidate ~ '^[A-Za-z0-9_.-]+$'
     and not exists (
       select 1
       from public.profiles
       where lower(public_pseudonym) = lower(candidate)
     );
$$;

revoke all on function public.is_pseudonym_available(text) from public;
grant execute on function public.is_pseudonym_available(text) to anon, authenticated;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  wanted text := nullif(trim(new.raw_user_meta_data ->> 'public_pseudonym'), '');
  final_pseudonym text;
begin
  if new.raw_user_meta_data ->> 'privacy_consent' is distinct from 'true' then
    raise exception 'Privacy consent is required to create an account';
  end if;

  if wanted is null or char_length(wanted) not between 3 and 20 or wanted !~ '^[A-Za-z0-9_.-]+$' then
    wanted := 'membre';
  end if;
  final_pseudonym := wanted;

  loop
    begin
      insert into public.profiles (id, public_pseudonym, privacy_consent_at)
      values (new.id, final_pseudonym, now())
      on conflict (id) do nothing;
      exit;
    exception when unique_violation then
      final_pseudonym := left(wanted, 13) || '_' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 6);
    end;
  end loop;

  insert into public.profile_identity (user_id, first_name, last_name)
  values (
    new.id,
    left(coalesce(nullif(trim(new.raw_user_meta_data ->> 'first_name'), ''), '-'), 80),
    left(coalesce(nullif(trim(new.raw_user_meta_data ->> 'last_name'), ''), '-'), 80)
  )
  on conflict (user_id) do nothing;

  return new;
end;
$$;

revoke all on function public.handle_new_user() from public, anon, authenticated;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Donne un pseudonyme technique aux comptes préexistants sans exposer leurs métadonnées.
insert into public.profiles (id, public_pseudonym)
select
  users.id,
  'membre_' || substr(replace(users.id::text, '-', ''), 1, 12)
from auth.users as users
where not exists (select 1 from public.profiles as profiles where profiles.id = users.id)
on conflict (id) do nothing;

insert into public.profile_identity (user_id, first_name, last_name)
select
  users.id,
  left(coalesce(nullif(trim(users.raw_user_meta_data ->> 'first_name'), ''), '-'), 80),
  left(coalesce(nullif(trim(users.raw_user_meta_data ->> 'last_name'), ''), '-'), 80)
from auth.users as users
where not exists (
  select 1 from public.profile_identity as identities where identities.user_id = users.id
)
on conflict (user_id) do nothing;

commit;
