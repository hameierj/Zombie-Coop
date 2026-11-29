-- Zombie Co-op: Friends (friend codes, requests, friend list).
-- Run once in the Supabase SQL editor. Safe to run again (everything is "if not exists" / "or replace").
--
-- No logins: each device has a random player id and a random secret (kept in the browser). The tables are locked
-- (row-level security on, no policies), so nobody can read or write them directly with the public key. Everything goes
-- through the functions below, which check the secret first and only ever return what that player may see:
-- their own friend code, and the name / level / last-seen of people they are friends with (or have a request from).
-- Nothing here touches the live game's tables.

create extension if not exists pgcrypto with schema extensions;

create table if not exists public.coop_profiles (
  id          text primary key check (char_length(id) between 6 and 40),
  secret_hash text not null,
  code        text not null unique check (code ~ '^[A-HJ-NP-Z2-9]{6}$'),
  name        text not null default 'Player' check (char_length(name) between 1 and 16),
  level       int  not null default 1 check (level between 1 and 9999),
  last_seen   timestamptz not null default now(),
  created_at  timestamptz not null default now()
);

-- a = who sent the request, b = who received it. Accepted friendships keep the same row.
create table if not exists public.coop_friends (
  a          text not null references public.coop_profiles(id) on delete cascade,
  b          text not null references public.coop_profiles(id) on delete cascade,
  status     text not null default 'pending' check (status in ('pending', 'accepted')),
  created_at timestamptz not null default now(),
  primary key (a, b),
  check (a <> b)
);
create index if not exists coop_friends_b on public.coop_friends (b);

alter table public.coop_profiles enable row level security;
alter table public.coop_friends  enable row level security;
revoke all on public.coop_profiles, public.coop_friends from anon, authenticated;

-- true when p_secret belongs to player p_id
create or replace function public.coop_auth(p_id text, p_secret text) returns boolean
language sql stable security definer set search_path = public, extensions as $$
  select exists (select 1 from coop_profiles where id = p_id and secret_hash = encode(digest(p_secret, 'sha256'), 'hex'));
$$;
revoke all on function public.coop_auth(text, text) from public, anon, authenticated;

-- Sign in (creating the profile the first time), update name and level, and get this player's friend code.
create or replace function public.coop_me(p_id text, p_secret text, p_name text, p_level int) returns text
language plpgsql security definer set search_path = public, extensions as $$
declare v_code text; v_letters text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
begin
  if p_id is null or char_length(p_id) not between 6 and 40 or p_secret is null or char_length(p_secret) < 16 then raise exception 'bad id'; end if;
  p_name := left(coalesce(nullif(btrim(p_name), ''), 'Player'), 16);
  p_level := least(greatest(coalesce(p_level, 1), 1), 9999);
  if exists (select 1 from coop_profiles where id = p_id) then
    if not coop_auth(p_id, p_secret) then raise exception 'not allowed'; end if;
    update coop_profiles set name = p_name, level = p_level, last_seen = now() where id = p_id returning code into v_code;
    return v_code;
  end if;
  loop
    v_code := (select string_agg(substr(v_letters, 1 + floor(random() * length(v_letters))::int, 1), '') from generate_series(1, 6));
    exit when not exists (select 1 from coop_profiles where code = v_code);
  end loop;
  insert into coop_profiles (id, secret_hash, code, name, level) values (p_id, encode(digest(p_secret, 'sha256'), 'hex'), v_code, p_name, p_level);
  return v_code;
end $$;

-- Friends, incoming requests and sent requests.
create or replace function public.coop_friend_list(p_id text, p_secret text)
returns table (id text, code text, name text, level int, last_seen timestamptz, status text, incoming boolean)
language plpgsql stable security definer set search_path = public, extensions as $$
begin
  if not coop_auth(p_id, p_secret) then raise exception 'not allowed'; end if;
  return query
    select p.id, p.code, p.name, p.level, p.last_seen, f.status, (f.b = p_id) as incoming
    from coop_friends f join coop_profiles p on p.id = case when f.a = p_id then f.b else f.a end
    where f.a = p_id or f.b = p_id
    order by f.status, p.last_seen desc;
end $$;

-- Send a request by friend code. If they had already asked you, it becomes a friendship.
-- Returns: 'sent', 'accepted', 'already', 'not-found', 'self', 'limit'.
create or replace function public.coop_friend_add(p_id text, p_secret text, p_code text) returns text
language plpgsql security definer set search_path = public, extensions as $$
declare v_other text;
begin
  if not coop_auth(p_id, p_secret) then raise exception 'not allowed'; end if;
  select id into v_other from coop_profiles where code = upper(btrim(p_code));
  if v_other is null then return 'not-found'; end if;
  if v_other = p_id then return 'self'; end if;
  if exists (select 1 from coop_friends where a = v_other and b = p_id) then
    update coop_friends set status = 'accepted' where a = v_other and b = p_id;
    return 'accepted';
  end if;
  if exists (select 1 from coop_friends where a = p_id and b = v_other) then return 'already'; end if;
  if (select count(*) from coop_friends where a = p_id or b = p_id) >= 200 then return 'limit'; end if;
  insert into coop_friends (a, b) values (p_id, v_other);
  return 'sent';
end $$;

-- Accept or decline a request someone sent you.
create or replace function public.coop_friend_answer(p_id text, p_secret text, p_other text, p_accept boolean) returns boolean
language plpgsql security definer set search_path = public, extensions as $$
begin
  if not coop_auth(p_id, p_secret) then raise exception 'not allowed'; end if;
  if p_accept then update coop_friends set status = 'accepted' where a = p_other and b = p_id and status = 'pending';
  else delete from coop_friends where a = p_other and b = p_id and status = 'pending'; end if;
  return found;
end $$;

-- Remove a friend (or cancel a request you sent).
create or replace function public.coop_friend_remove(p_id text, p_secret text, p_other text) returns boolean
language plpgsql security definer set search_path = public, extensions as $$
begin
  if not coop_auth(p_id, p_secret) then raise exception 'not allowed'; end if;
  delete from coop_friends where (a = p_id and b = p_other) or (a = p_other and b = p_id);
  return found;
end $$;

revoke all on function public.coop_me(text, text, text, int), public.coop_friend_list(text, text), public.coop_friend_add(text, text, text),
  public.coop_friend_answer(text, text, text, boolean), public.coop_friend_remove(text, text, text) from public;
grant execute on function public.coop_me(text, text, text, int), public.coop_friend_list(text, text), public.coop_friend_add(text, text, text),
  public.coop_friend_answer(text, text, text, boolean), public.coop_friend_remove(text, text, text) to anon, authenticated;
