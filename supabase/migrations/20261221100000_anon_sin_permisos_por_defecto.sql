-- Arreglo de raíz de «Tablas nuevas nacen con todo concedido» (TAREAS.md, 30-09).
-- Los privilegios por defecto de `public` daban a `anon` y `authenticated` todo en cada tabla, secuencia y función nueva.
-- Hasta ahora cada migración lo tapaba con `revoke all … from anon, authenticated`; a partir de aquí ya nacen cerradas
-- y cada migración concede solo lo que la app usa (que es lo que ya hacen todas).

-- 1. Lo que se cree desde ahora (dueño `postgres`, que es quien crea todo lo del panel).
--    Tablas: nada para anon ni authenticated; service_role sigue con todo, como hasta ahora.
alter default privileges for role postgres in schema public revoke all on tables from anon, authenticated;
--    Secuencias: igual. authenticated no inserta en ninguna tabla con secuencia (todas las escribe el servidor o una función).
alter default privileges for role postgres in schema public revoke all on sequences from anon, authenticated;
--    Funciones: anon nunca. `public` recibe EXECUTE por un defecto global de Postgres (no del esquema),
--    así que se quita a nivel global; las migraciones ya hacen `grant execute … to authenticated` donde toca.
alter default privileges for role postgres in schema public revoke execute on functions from anon;
alter default privileges for role postgres revoke execute on functions from public;
-- Los defectos de `supabase_admin` no se pueden cambiar desde `postgres` (no es miembro); no crea nada en `public` del panel.

-- 2. Lo que ya existe y aún le quedaba a anon.
--    Secuencias de tablas que solo escribe el servidor: anon y authenticated no las necesitan.
revoke all on sequence
  public.actividad_bots_id_seq,
  public.bots_llamadas_id_seq,
  public.ejecuciones_agentes_id_seq,
  public.reglas_historial_id_seq,
  public.videos_guion_historial_id_seq
from anon, authenticated;
--    Función de trigger: se ejecuta como trigger, nadie la llama directamente.
revoke execute on function public.fin_set_updated_at() from public, anon;
