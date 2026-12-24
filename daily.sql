-- OUR LITTLE WORLD · Muro diario
-- Un solo mensaje vigente. Leito puede publicarlo y editarlo; ambos pueden verlo.

create table if not exists public.daily_message (
    id boolean primary key default true check (id = true),
    message text not null default '',
    updated_by uuid references auth.users(id),
    updated_at timestamptz not null default now()
);

alter table public.daily_message enable row level security;

drop policy if exists "Both users can read daily message" on public.daily_message;
create policy "Both users can read daily message"
on public.daily_message for select to authenticated
using (auth.uid() in (
  'c101f0b2-2d18-4387-9b9d-48cf9aceb3fa'::uuid,
  'e6727462-6b6f-4682-89db-fed01a295d2c'::uuid
));

drop policy if exists "Leito can create daily message" on public.daily_message;
create policy "Leito can create daily message"
on public.daily_message for insert to authenticated
with check (
  auth.uid() = 'c101f0b2-2d18-4387-9b9d-48cf9aceb3fa'::uuid
  and updated_by = auth.uid()
);

drop policy if exists "Leito can update daily message" on public.daily_message;
create policy "Leito can update daily message"
on public.daily_message for update to authenticated
using (auth.uid() = 'c101f0b2-2d18-4387-9b9d-48cf9aceb3fa'::uuid)
with check (
  auth.uid() = 'c101f0b2-2d18-4387-9b9d-48cf9aceb3fa'::uuid
  and updated_by = auth.uid()
);

grant select, insert, update on public.daily_message to authenticated;

-- Notifica a la otra persona cuando se publica o cambia el mensaje.
-- Usa la tabla notifications que ya consulta el escritorio.
create or replace function public.notify_daily_message_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.notifications (recipient_id, title, body)
  values
    (
      case
        when new.updated_by = 'c101f0b2-2d18-4387-9b9d-48cf9aceb3fa'::uuid
        then 'e6727462-6b6f-4682-89db-fed01a295d2c'::uuid
        else 'c101f0b2-2d18-4387-9b9d-48cf9aceb3fa'::uuid
      end,
      'Nuevo mensaje en el Muro diario',
      'Hay un mensaje nuevo para ti en nuestro pequeño mundo.'
    );
  return new;
end;
$$;

drop trigger if exists daily_message_notification on public.daily_message;
create trigger daily_message_notification
after insert or update on public.daily_message
for each row execute function public.notify_daily_message_change();
