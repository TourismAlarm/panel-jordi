-- Prueba de 20261221100000_anon_sin_permisos_por_defecto. Se deshace sola: el único final bueno es la excepción PRUEBA_COMPLETA_OK.
do $$
declare
  resto text;
begin
  -- Lo nuevo nace cerrado para anon (y para authenticated, salvo lo que se conceda a mano).
  create table public.prueba_permisos (id bigint generated always as identity primary key, x text);
  create function public.prueba_permisos_fn() returns int language sql as 'select 1';

  if has_table_privilege('anon', 'public.prueba_permisos', 'select,insert,update,delete,truncate,references,trigger') then raise exception 'tabla nueva abierta a anon'; end if;
  if has_table_privilege('authenticated', 'public.prueba_permisos', 'select,insert,update,delete,truncate,references,trigger') then raise exception 'tabla nueva abierta a authenticated'; end if;
  if not has_table_privilege('service_role', 'public.prueba_permisos', 'select,insert,update,delete') then raise exception 'service_role pierde la tabla nueva'; end if;
  if has_sequence_privilege('anon', 'public.prueba_permisos_id_seq', 'usage,select,update') then raise exception 'secuencia nueva abierta a anon'; end if;
  if has_function_privilege('anon', 'public.prueba_permisos_fn()', 'execute') then raise exception 'función nueva ejecutable por anon'; end if;

  -- Y en lo que ya hay, anon no tiene nada.
  select string_agg(table_name, ', ') into resto from information_schema.role_table_grants where table_schema = 'public' and grantee = 'anon';
  if resto is not null then raise exception 'anon aún tiene tablas: %', resto; end if;
  select string_agg(c.relname, ', ') into resto from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind = 'S' and c.relacl::text like '%anon=%';
  if resto is not null then raise exception 'anon aún tiene secuencias: %', resto; end if;
  select string_agg(p.proname, ', ') into resto from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and has_function_privilege('anon', p.oid, 'execute');
  if resto is not null then raise exception 'anon aún ejecuta funciones: %', resto; end if;

  -- Los triggers de Finanzas siguen funcionando sin EXECUTE para anon.
  if not has_function_privilege('authenticated', 'public.fin_set_updated_at()', 'execute') then raise exception 'authenticated pierde fin_set_updated_at'; end if;

  raise exception 'PRUEBA_COMPLETA_OK';
end $$;
