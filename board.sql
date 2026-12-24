-- OUR LITTLE WORLD · Nuestro tablón
-- Crea una tabla nueva; no modifica Cartas ni Recuerdos.

create table if not exists public.board_items (
    id uuid primary key default gen_random_uuid(),
    author_id uuid not null references auth.users(id) on delete cascade,
    item_type text not null check (item_type in ('task','complaint','request')),
    title text not null check (char_length(title) between 1 and 120),
    description text not null default '',
    is_completed boolean not null default false,
    completed_by uuid references auth.users(id) on delete set null,
    completed_at timestamptz,
    created_at timestamptz not null default now()
);

alter table public.board_items enable row level security;

drop policy if exists "Both users can view board items" on public.board_items;
create policy "Both users can view board items"
on public.board_items for select to authenticated
using (auth.uid() in (
  'c101f0b2-2d18-4387-9b9d-48cf9aceb3fa'::uuid,
  'e6727462-6b6f-4682-89db-fed01a295d2c'::uuid
));

drop policy if exists "Users can add own board items" on public.board_items;
create policy "Users can add own board items"
on public.board_items for insert to authenticated
with check (
  auth.uid() in (
    'c101f0b2-2d18-4387-9b9d-48cf9aceb3fa'::uuid,
    'e6727462-6b6f-4682-89db-fed01a295d2c'::uuid
  )
  and author_id = auth.uid()
);

drop policy if exists "Both users can update board items" on public.board_items;
create policy "Both users can update board items"
on public.board_items for update to authenticated
using (auth.uid() in (
  'c101f0b2-2d18-4387-9b9d-48cf9aceb3fa'::uuid,
  'e6727462-6b6f-4682-89db-fed01a295d2c'::uuid
))
with check (auth.uid() in (
  'c101f0b2-2d18-4387-9b9d-48cf9aceb3fa'::uuid,
  'e6727462-6b6f-4682-89db-fed01a295d2c'::uuid
));

grant select, insert, update on public.board_items to authenticated;
