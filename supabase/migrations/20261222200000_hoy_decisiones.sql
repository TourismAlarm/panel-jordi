-- Lo que Jordi decide en «Te toca» (Hoy) sobre una cosa sin resolverla: dejarla para otro día, no hacerla o darla por hecha.
-- Con ella el panel deja de enseñarla y Antonio deja de insistir (la lee en GET /api/bots/arnes).
create table public.hoy_decisiones (
  user_id uuid not null references auth.users (id) on delete cascade,
  clave text not null check (char_length(clave) between 1 and 1100), -- video:GE_050:preguntas · tarea:<id> · texto:… · bandeja…
  decision text not null check (decision in ('aplazada', 'no', 'hecha')),
  hasta date,                                                        -- aplazada: el día en que vuelve a salir
  titulo text not null check (char_length(titulo) <= 1000),
  enlace text,
  creado timestamptz not null default now(),
  primary key (user_id, clave),
  constraint hoy_decisiones_hasta check ((decision = 'aplazada') = (hasta is not null))
);

alter table public.hoy_decisiones enable row level security;
create policy leer on public.hoy_decisiones for select to authenticated using ((select public.es_permitido()) and user_id = (select auth.uid()));
revoke all on public.hoy_decisiones from anon, authenticated;
grant select on public.hoy_decisiones to authenticated;
-- Escribe el servidor tras comprobar la sesión (lib/hoy/acciones.ts), como con lo tachado.
grant select, insert, update, delete on public.hoy_decisiones to service_role;
