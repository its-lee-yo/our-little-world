-- OUR LITTLE WORLD · Recuerdos
-- Adaptado a la tabla existente: author_id, media_type y storage_path.
-- No elimina la tabla ni los recuerdos existentes.

alter table public.memories enable row level security;

drop policy if exists "Site members can view memories" on public.memories;
drop policy if exists "Site members can add memories" on public.memories;
drop policy if exists "Authors can edit their memories" on public.memories;
drop policy if exists "Authors can delete their memories" on public.memories;
drop policy if exists "Both users can view memories" on public.memories;
drop policy if exists "Users can add own memories" on public.memories;
drop policy if exists "Users can edit own memories" on public.memories;
drop policy if exists "Users can delete own memories" on public.memories;

create policy "Both users can view memories"
on public.memories for select to authenticated
using (auth.uid() in (
  'c101f0b2-2d18-4387-9b9d-48cf9aceb3fa'::uuid,
  'e6727462-6b6f-4682-89db-fed01a295d2c'::uuid
));

create policy "Users can add own memories"
on public.memories for insert to authenticated
with check (
  auth.uid() in (
    'c101f0b2-2d18-4387-9b9d-48cf9aceb3fa'::uuid,
    'e6727462-6b6f-4682-89db-fed01a295d2c'::uuid
  )
  and author_id = auth.uid()
);

create policy "Users can edit own memories"
on public.memories for update to authenticated
using (author_id = auth.uid())
with check (author_id = auth.uid());

create policy "Users can delete own memories"
on public.memories for delete to authenticated
using (author_id = auth.uid());

grant select, insert, update, delete on public.memories to authenticated;

-- Private Storage bucket access. Files are stored under <auth.uid()>/<filename>.
drop policy if exists "Members can view memory files" on storage.objects;
drop policy if exists "Members can upload own memory files" on storage.objects;
drop policy if exists "Members can delete own memory files" on storage.objects;

create policy "Members can view memory files"
on storage.objects for select to authenticated
using (
  bucket_id = 'memories'
  and auth.uid() in (
    'c101f0b2-2d18-4387-9b9d-48cf9aceb3fa'::uuid,
    'e6727462-6b6f-4682-89db-fed01a295d2c'::uuid
  )
);

create policy "Members can upload own memory files"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'memories'
  and (storage.foldername(name))[1] = auth.uid()::text
);

create policy "Members can delete own memory files"
on storage.objects for delete to authenticated
using (
  bucket_id = 'memories'
  and (storage.foldername(name))[1] = auth.uid()::text
);
