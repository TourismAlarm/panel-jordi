-- Pantalla «Conexiones» y avisos por correo: en qué estado se vio cada conexión por última vez y qué se ha avisado ya.
-- Así el correo de «ha caído» y el de «ha vuelto» salen una sola vez cada uno.
create table public.conexiones_estado (
  user_id uuid not null references auth.users (id) on delete cascade,
  id text not null check (char_length(id) between 1 and 100), -- antonio · editor · pc · garmin · avisos · correo · banco:<id>
  nombre text not null default '' check (char_length(nombre) <= 200),
  estado text not null default 'ok' check (estado in ('ok', 'caida')),
  desde timestamptz,                                           -- cuándo se vio por primera vez en este estado
  revisado_en timestamptz,                                     -- última comprobación
  avisada text not null default 'ok' check (avisada in ('ok', 'caida')), -- lo último que se dijo por correo
  silenciada boolean not null default false,                   -- «No me avises de esta»
  ultimo_ok timestamptz,                                       -- avisos y correo: último envío que llegó
  ultimo_fallo text check (char_length(ultimo_fallo) <= 500),
  ultimo_fallo_en timestamptz,
  primary key (user_id, id)
);

alter table public.conexiones_estado enable row level security;
create policy leer on public.conexiones_estado for select to authenticated using ((select public.es_permitido()) and user_id = (select auth.uid()));
revoke all on public.conexiones_estado from anon, authenticated;
grant select on public.conexiones_estado to authenticated;
-- Escribe el servidor: el cron, los envíos y los botones de la pantalla (lib/conexiones/).
grant select, insert, update, delete on public.conexiones_estado to service_role;

-- Estado nuevo de las tareas de Antonio: cambios en el código del panel. No son de Jordi ni de un agente, son para Claude Code.
alter table public.arnes_tareas drop constraint arnes_tareas_estado_check;
alter table public.arnes_tareas add constraint arnes_tareas_estado_check
  check (estado in ('en_curso', 'esperando_agente', 'esperando_jordi', 'esperando_claude', 'hecha', 'cancelada'));
