-- Prueba de publicar_cierra_video. Se deshace sola: el único final bueno es la excepción PRUEBA_COMPLETA_OK.
do $$
begin
  insert into public.videos (id, titulo, estado, origen) values
    ('GE_9901', 'Prueba', 'guion_listo_falta_material', 'panel'), ('GE_9902', 'Archivado', 'archivado', 'panel');
  perform public.crear_encargo('GE_9901', null, 'corte', '[]', '', '{}', '', 'antonio');
  update public.encargos_edicion set estado = 'en_curso', tomado_en = now() where video_id = 'GE_9901';

  -- Programar no cambia nada.
  insert into public.publicaciones (video_id, red, estado, fecha, creado_por) values ('GE_9901', 'instagram', 'programado', now(), 'antonio');
  if (select estado from public.videos where id = 'GE_9901') <> 'montando' then raise exception 'programar cambia el vídeo'; end if;

  -- Salir lo publica y cierra su encargo.
  update public.publicaciones set estado = 'publicado' where video_id = 'GE_9901';
  if (select estado from public.videos where id = 'GE_9901') <> 'publicado' then raise exception 'no pasa a publicado'; end if;
  if exists (select 1 from public.encargos_edicion where video_id = 'GE_9901' and estado <> 'cerrado') then raise exception 'el encargo sigue abierto'; end if;

  -- Se vuelve a montar: reenviar la misma publicación (upsert) no lo cierra; otra fecha, sí.
  perform public.crear_encargo('GE_9901', null, 'corte', '[]', '', '{}', '', 'antonio');
  insert into public.publicaciones (video_id, red, estado, fecha, creado_por)
    select video_id, red, estado, fecha, creado_por from public.publicaciones where video_id = 'GE_9901'
    on conflict (video_id, red) do update set estado = excluded.estado, fecha = excluded.fecha;
  if (select estado from public.videos where id = 'GE_9901') <> 'montando' then raise exception 'reenviar cierra el montaje nuevo'; end if;
  update public.publicaciones set fecha = now() + interval '1 day' where video_id = 'GE_9901';
  if (select estado from public.videos where id = 'GE_9901') <> 'publicado' then raise exception 'la segunda salida no publica'; end if;

  -- Apuntar tarde una red que salió antes de pedir el montaje nuevo no lo cierra.
  perform public.crear_encargo('GE_9901', null, 'corte', '[]', '', '{}', '', 'antonio');
  insert into public.publicaciones (video_id, red, estado, fecha, creado_por) values ('GE_9901', 'youtube', 'publicado', now() - interval '3 days', 'antonio');
  if (select estado from public.videos where id = 'GE_9901') <> 'montando' then raise exception 'una salida vieja cierra el montaje nuevo'; end if;
  update public.publicaciones set fecha = now() where video_id = 'GE_9901' and red = 'youtube';

  -- Lo archivado se queda archivado.
  insert into public.publicaciones (video_id, red, estado, creado_por) values ('GE_9902', 'tiktok', 'publicado', 'antonio');
  if (select estado from public.videos where id = 'GE_9902') <> 'archivado' then raise exception 'saca del archivo'; end if;

  raise exception 'PRUEBA_COMPLETA_OK';
end;
$$;
