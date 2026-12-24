-- OUR LITTLE WORLD · Muro diario
-- Conserva el mensaje actual y reemplaza TODAS las políticas antiguas de esta tabla.

create table if not exists public.daily_message (
    id boolean primary key default true check (id = true),
    message text not null default '',
    updated_by uuid references auth.users(id),
    updated_at timestamptz not null default now()
);

alter table public.daily_message enable row level security;

do $$
declare p record;
begin
  for p in
    select policyname from pg_policies
    where schemaname='public' and tablename='daily_message'
  loop
    execute format('drop policy if exists %I on public.daily_message', p.policyname);
  end loop;
end $$;

create policy "Both users can read daily message"
on public.daily_message for select to authenticated
using (auth.uid() in (
  'c101f0b2-2d18-4387-9b9d-48cf9aceb3fa'::uuid,
  'e6727462-6b6f-4682-89db-fed01a295d2c'::uuid
));

create policy "Only Leito can create daily message"
on public.daily_message for insert to authenticated
with check (
  lower(coalesce(auth.jwt()->>'email','')) = 'leo04ru@icloud.com'
  and updated_by = auth.uid()
);

create policy "Only Leito can update daily message"
on public.daily_message for update to authenticated
using (lower(coalesce(auth.jwt()->>'email','')) = 'leo04ru@icloud.com')
with check (
  lower(coalesce(auth.jwt()->>'email','')) = 'leo04ru@icloud.com'
  and updated_by = auth.uid()
);

grant select,insert,update on public.daily_message to authenticated;

create or replace function public.notify_daily_message_change()
returns trigger language plpgsql security definer set search_path=public as $$
begin
 insert into public.notifications
   (recipient_id,actor_id,notification_type,title,body,target_type,target_id)
 values (
  case when new.updated_by='c101f0b2-2d18-4387-9b9d-48cf9aceb3fa'::uuid
   then 'e6727462-6b6f-4682-89db-fed01a295d2c'::uuid
   else 'c101f0b2-2d18-4387-9b9d-48cf9aceb3fa'::uuid end,
  new.updated_by,'daily_message','Nuevo mensaje en el Muro diario',
  'Hay un mensaje nuevo para ti en nuestro pequeño mundo.','daily_message',null
 );
 return new;
end; $$;

drop trigger if exists daily_message_notification on public.daily_message;
create trigger daily_message_notification
after insert or update on public.daily_message
for each row execute function public.notify_daily_message_change();
