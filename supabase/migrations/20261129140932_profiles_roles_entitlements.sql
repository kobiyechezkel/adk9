-- Sprint 3: profiles, roles and entitlements.
-- Role (student / admin) is who you are; entitlements (trial / purchase / subscription) are what you may open.
-- Supabase exposes new public tables to anon and authenticated by default, so every grant here is explicit.

create type public.app_role as enum ('student', 'admin');
create type public.entitlement_kind as enum ('trial', 'purchase', 'subscription');

-- profiles ------------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  role public.app_role not null default 'student',
  full_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
-- A user may edit their own name, never their role: the role column is not updatable by clients.
grant update (full_name) on public.profiles to authenticated;

-- Used by admin policies. Security definer so reading profiles inside a profiles policy cannot recurse.
create function public.is_admin() returns boolean
  language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.profiles where id = (select auth.uid()) and role = 'admin')
$$;
revoke execute on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

create policy profiles_select_own on public.profiles
  for select to authenticated using ((select auth.uid()) = id);
create policy profiles_select_admin on public.profiles
  for select to authenticated using ((select public.is_admin()));
create policy profiles_update_own on public.profiles
  for update to authenticated
  using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

-- Every new auth user gets a student profile. Sign-up metadata can never set the role.
create function public.handle_new_user() returns trigger
  language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, nullif(btrim(new.raw_user_meta_data ->> 'full_name'), ''));
  return new;
end
$$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create function public.set_updated_at() returns trigger
  language plpgsql set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end
$$;

create trigger profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- entitlements --------------------------------------------------------------

create table public.entitlements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  kind public.entitlement_kind not null,
  course_id uuid, -- foreign key to courses is added in Sprint 4
  starts_at timestamptz not null default now(),
  ends_at timestamptz,
  source text, -- order or subscription reference, written by server code
  created_at timestamptz not null default now(),
  check (ends_at is null or ends_at > starts_at)
);

create index entitlements_user_id_idx on public.entitlements (user_id);

alter table public.entitlements enable row level security;
revoke all on public.entitlements from anon, authenticated;
-- Read only for clients. Writes come from server code with the service role (webhooks, trial picks).
grant select on public.entitlements to authenticated;

create policy entitlements_select_own on public.entitlements
  for select to authenticated using ((select auth.uid()) = user_id);
create policy entitlements_select_admin on public.entitlements
  for select to authenticated using ((select public.is_admin()));
