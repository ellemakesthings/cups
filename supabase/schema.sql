-- Cups: friends + widget backend. Paste into Supabase ▸ SQL Editor ▸ New query ▸ Run. Safe to run once.
-- What's shared: your cups (kind, time, caffeine). Never photos, places or notes; those stay on your phone.

-- people
create table if not exists public.profiles (
  id uuid primary key references auth.users on delete cascade,
  name text not null default 'Coffee friend' check (char_length(name) between 1 and 40),
  code text not null unique default upper(substr(md5(random()::text || clock_timestamp()::text), 1, 6)),  -- invite code you share
  widget_key uuid not null unique default gen_random_uuid(),                                              -- secret the widget uses
  created_at timestamptz not null default now()
);

-- friendships are mutual: adding someone by code creates both rows
create table if not exists public.friendships (
  user_id uuid not null references public.profiles on delete cascade,
  friend_id uuid not null references public.profiles on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, friend_id),
  check (user_id <> friend_id)
);

-- cups (no photos, places or notes)
create table if not exists public.cups (
  id text primary key,
  user_id uuid not null default auth.uid() references public.profiles on delete cascade,
  at timestamptz not null,
  kind text not null check (char_length(kind) <= 20),
  mg int not null default 0 check (mg between 0 and 1000),
  updated_at timestamptz not null default now()
);
create index if not exists cups_user_at on public.cups (user_id, at desc);

-- a profile appears the moment someone signs up
create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
begin insert into public.profiles (id) values (new.id) on conflict do nothing; return new; end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

create or replace function public.is_friend(other uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.friendships where user_id = auth.uid() and friend_id = other) $$;

-- row level security: you see yourself and your friends, and only change your own rows
alter table public.profiles enable row level security;
alter table public.friendships enable row level security;
alter table public.cups enable row level security;

drop policy if exists "profiles: me and friends" on public.profiles;
create policy "profiles: me and friends" on public.profiles for select using (id = auth.uid() or public.is_friend(id));
drop policy if exists "profiles: update me" on public.profiles;
create policy "profiles: update me" on public.profiles for update using (id = auth.uid()) with check (id = auth.uid());

drop policy if exists "friendships: mine" on public.friendships;
create policy "friendships: mine" on public.friendships for select using (user_id = auth.uid() or friend_id = auth.uid());
drop policy if exists "friendships: unfriend" on public.friendships;
create policy "friendships: unfriend" on public.friendships for delete using (user_id = auth.uid() or friend_id = auth.uid());

drop policy if exists "cups: mine" on public.cups;
create policy "cups: mine" on public.cups for all using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "cups: friends can look" on public.cups;
create policy "cups: friends can look" on public.cups for select using (public.is_friend(user_id));

-- add a friend by their invite code (mutual)
create or replace function public.add_friend(friend_code text) returns public.profiles language plpgsql security definer set search_path = public as $$
declare f public.profiles;
begin
  select * into f from public.profiles where code = upper(trim(friend_code));
  if f.id is null then raise exception 'No one has that code'; end if;
  if f.id = auth.uid() then raise exception 'That is your own code'; end if;
  insert into public.friendships (user_id, friend_id) values (auth.uid(), f.id), (f.id, auth.uid()) on conflict do nothing;
  return f;
end $$;

-- unfriend removes both directions
create or replace function public.remove_friend(friend uuid) returns void language sql security definer set search_path = public as $$
  delete from public.friendships where (user_id = auth.uid() and friend_id = friend) or (user_id = friend and friend_id = auth.uid()) $$;

-- the widget: today's cups for the key's owner and their friends, totals only (kind list, count, caffeine)
create or replace function public.widget_summary(key uuid, since timestamptz) returns json language sql stable security definer set search_path = public as $$
  with me as (select id from public.profiles where widget_key = key),
  people as (
    select p.id, p.name, 0 as ord from public.profiles p join me on p.id = me.id
    union all
    select p.id, p.name, 1 from public.friendships f join me on f.user_id = me.id join public.profiles p on p.id = f.friend_id
  )
  select coalesce(json_agg(row_to_json(t) order by t.ord, t.mg desc), '[]'::json) from (
    select pe.name, pe.ord = 0 as me, count(c.id)::int as n, coalesce(sum(c.mg), 0)::int as mg,
           coalesce(json_agg(c.kind order by c.at) filter (where c.id is not null), '[]'::json) as kinds
    from people pe left join public.cups c on c.user_id = pe.id and c.at >= since
    group by pe.id, pe.name, pe.ord
  ) t $$;

grant execute on function public.add_friend(text), public.remove_friend(uuid) to authenticated;
grant execute on function public.widget_summary(uuid, timestamptz) to anon, authenticated;
