-- OUR LITTLE WORLD · Recuerdos
-- Ejecuta este archivo en Supabase > SQL Editor.

create table if not exists public.memories (
    id uuid primary key default gen_random_uuid(),
    title text not null check (char_length(title) between 1 and 120),
    description text not null default '',
    file_path text not null unique,
    mime_type text not null,
    created_by uuid not null references auth.users(id) on delete cascade,
    created_at timestamptz not null default now()
);

alter table public.memories enable row level security;

drop policy if exists "Site members can view memories" on public.memories;
create policy "Site members can view memories"
on public.memories for select
to authenticated
using (public.is_site_member());

drop policy if exists "Site members can add memories" on public.memories;
create policy "Site members can add memories"
on public.memories for insert
to authenticated
with check (
    public.is_site_member()
    and created_by = auth.uid()
);

drop policy if exists "Authors can edit their memories" on public.memories;
create policy "Authors can edit their memories"
on public.memories for update
to authenticated
using (public.is_site_member() and created_by = auth.uid())
with check (public.is_site_member() and created_by = auth.uid());

drop policy if exists "Authors can delete their memories" on public.memories;
create policy "Authors can delete their memories"
on public.memories for delete
to authenticated
using (public.is_site_member() and created_by = auth.uid());

grant select, insert, update, delete on public.memories to authenticated;
