-- QUARKS: Supabase Auth profiles, projects and experiment history.
-- Apply with Supabase CLI (`supabase db reset` locally) or the SQL editor.
-- Row Level Security is enabled on every table; the browser only receives the
-- anon key, so these policies are the authorization boundary.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------- profiles
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '',
  email text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------- projects
create table if not exists public.projects (
  id text primary key,
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 120),
  description text not null default '',
  circuit_ir jsonb not null,
  qasm_source text not null default '',
  python_source text not null default '',
  editing_mode text not null default 'visual'
    check (editing_mode in ('visual', 'qasm', 'python')),
  qubit_count smallint not null default 1 check (qubit_count between 1 and 28),
  classical_bit_count smallint not null default 0
    check (classical_bit_count between 0 and 16),
  visibility text not null default 'private'
    check (visibility in ('private', 'public')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists projects_owner_updated_idx
  on public.projects (owner_id, updated_at desc);
create index if not exists projects_public_updated_idx
  on public.projects (visibility, updated_at desc);

-- ------------------------------------------------------------- experiments
create table if not exists public.experiments (
  id text primary key default gen_random_uuid()::text,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  project_id text references public.projects (id) on delete cascade,
  circuit_snapshot jsonb not null,
  configuration jsonb not null default '{}'::jsonb,
  result_metadata jsonb not null default '{}'::jsonb,
  executed_at timestamptz not null default now()
);

create index if not exists experiments_owner_executed_idx
  on public.experiments (user_id, executed_at desc);
create index if not exists experiments_project_executed_idx
  on public.experiments (project_id, executed_at desc);

-- ------------------------------------------------------ updated_at helper
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists profiles_touch_updated_at on public.profiles;
create trigger profiles_touch_updated_at
  before update on public.profiles
  for each row execute function public.touch_updated_at();

drop trigger if exists projects_touch_updated_at on public.projects;
create trigger projects_touch_updated_at
  before update on public.projects
  for each row execute function public.touch_updated_at();

-- ------------------------------------- create a profile for each auth user
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, display_name, email)
  values (
    new.id,
    coalesce(
      nullif(btrim(new.raw_user_meta_data ->> 'display_name'), ''),
      split_part(coalesce(new.email, ''), '@', 1)
    ),
    coalesce(new.email, '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Backfill profiles for accounts that already exist.
insert into public.profiles (id, display_name, email)
select
  users.id,
  coalesce(
    nullif(btrim(users.raw_user_meta_data ->> 'display_name'), ''),
    split_part(coalesce(users.email, ''), '@', 1)
  ),
  coalesce(users.email, '')
from auth.users as users
on conflict (id) do nothing;

-- ------------------------------------------------- project content write RPC
-- One call inserts or updates the canonical circuit, generated sources and
-- counts. owner_id is always auth.uid(); a conflicting row owned by someone
-- else is rejected by the WHERE clause, and RLS enforces the same rule.
create or replace function public.save_project_content(
  p_id text,
  p_name text,
  p_description text,
  p_circuit_ir jsonb,
  p_qasm_source text,
  p_python_source text,
  p_editing_mode text,
  p_qubit_count smallint,
  p_classical_bit_count smallint
)
returns public.projects
language plpgsql
security invoker
set search_path = public
as $$
declare
  saved public.projects;
begin
  insert into public.projects (
    id, owner_id, name, description, circuit_ir, qasm_source, python_source,
    editing_mode, qubit_count, classical_bit_count
  )
  values (
    p_id, auth.uid(), p_name, coalesce(p_description, ''), p_circuit_ir,
    p_qasm_source, p_python_source, p_editing_mode, p_qubit_count,
    p_classical_bit_count
  )
  on conflict (id) do update
    set name = excluded.name,
        circuit_ir = excluded.circuit_ir,
        qasm_source = excluded.qasm_source,
        python_source = excluded.python_source,
        editing_mode = excluded.editing_mode,
        qubit_count = excluded.qubit_count,
        classical_bit_count = excluded.classical_bit_count
    where public.projects.owner_id = auth.uid()
  returning * into saved;

  if saved.id is null then
    raise exception 'Project not found or you do not have permission to change it.'
      using errcode = '42501';
  end if;

  return saved;
end;
$$;

revoke all on function public.save_project_content(
  text, text, text, jsonb, text, text, text, smallint, smallint
) from public, anon;
grant execute on function public.save_project_content(
  text, text, text, jsonb, text, text, text, smallint, smallint
) to authenticated;

-- --------------------------------------------------------- grants and RLS
grant usage on schema public to anon, authenticated;
grant select on public.projects to anon, authenticated;
grant insert, update, delete on public.projects to authenticated;
grant select, insert, update, delete on public.experiments to authenticated;
grant select, update on public.profiles to authenticated;

alter table public.profiles enable row level security;
alter table public.projects enable row level security;
alter table public.experiments enable row level security;

-- Profiles: a user reads and edits only their own profile.
drop policy if exists "Profiles are readable by their owner" on public.profiles;
create policy "Profiles are readable by their owner"
  on public.profiles for select to authenticated
  using (auth.uid() = id);

drop policy if exists "Profiles are editable by their owner" on public.profiles;
create policy "Profiles are editable by their owner"
  on public.profiles for update to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- Projects: public rows are readable by anyone; private rows only by the owner.
drop policy if exists "Public or owned projects are readable" on public.projects;
create policy "Public or owned projects are readable"
  on public.projects for select to anon, authenticated
  using (visibility = 'public' or owner_id = auth.uid());

drop policy if exists "Owners can create projects" on public.projects;
create policy "Owners can create projects"
  on public.projects for insert to authenticated
  with check (owner_id = auth.uid());

drop policy if exists "Owners can update projects" on public.projects;
create policy "Owners can update projects"
  on public.projects for update to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());

drop policy if exists "Owners can delete projects" on public.projects;
create policy "Owners can delete projects"
  on public.projects for delete to authenticated
  using (owner_id = auth.uid());

-- Experiments: history is private to the user who ran it.
drop policy if exists "Users read their own experiments" on public.experiments;
create policy "Users read their own experiments"
  on public.experiments for select to authenticated
  using (user_id = auth.uid());

drop policy if exists "Users create their own experiments" on public.experiments;
create policy "Users create their own experiments"
  on public.experiments for insert to authenticated
  with check (
    user_id = auth.uid()
    and exists (
      select 1 from public.projects
      where projects.id = project_id and projects.owner_id = auth.uid()
    )
  );

drop policy if exists "Users delete their own experiments" on public.experiments;
create policy "Users delete their own experiments"
  on public.experiments for delete to authenticated
  using (user_id = auth.uid());
