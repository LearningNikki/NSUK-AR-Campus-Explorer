-- NSUK Campus Explorer: user profiles and cross-device explorer progress.
-- Run this in Supabase Dashboard > SQL Editor.
-- Passwords are managed by Supabase Auth and are never stored in these tables.

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '',
  email text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.explorer_progress (
  user_id uuid primary key references auth.users(id) on delete cascade,
  points integer not null default 0 check (points >= 0),
  completed_challenges text[] not null default '{}',
  saved_map_points jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
alter table public.explorer_progress enable row level security;

drop policy if exists "Users can read their own profile" on public.profiles;
create policy "Users can read their own profile"
  on public.profiles for select using (auth.uid() = id);

drop policy if exists "Users can insert their own profile" on public.profiles;
create policy "Users can insert their own profile"
  on public.profiles for insert with check (auth.uid() = id);

drop policy if exists "Users can update their own profile" on public.profiles;
create policy "Users can update their own profile"
  on public.profiles for update using (auth.uid() = id) with check (auth.uid() = id);

drop policy if exists "Users can read their own progress" on public.explorer_progress;
create policy "Users can read their own progress"
  on public.explorer_progress for select using (auth.uid() = user_id);

drop policy if exists "Users can insert their own progress" on public.explorer_progress;
create policy "Users can insert their own progress"
  on public.explorer_progress for insert with check (auth.uid() = user_id);

drop policy if exists "Users can update their own progress" on public.explorer_progress;
create policy "Users can update their own progress"
  on public.explorer_progress for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Automatically create a profile and empty progress row for every new account.
create or replace function public.handle_new_explorer()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name, email)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'display_name', ''),
    new.email
  )
  on conflict (id) do nothing;

  insert into public.explorer_progress (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created_explorer on auth.users;
create trigger on_auth_user_created_explorer
  after insert on auth.users
  for each row execute procedure public.handle_new_explorer();
