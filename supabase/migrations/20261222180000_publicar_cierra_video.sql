-- Un vídeo que sale en una red está publicado. Antes, apuntar la publicación no tocaba el vídeo: se quedaba en
-- «montando», «material_listo» o «aprobado» para siempre, y sus encargos sin tomar seguían en la cola del Editor.
-- Va en la base para que valga lo apunte quien lo apunte, y en la misma escritura que la publicación.

create function public.publicar_cierra_video() returns trigger
language plpgsql set search_path = ''
as $$
begin
  update public.videos
  set estado = 'publicado', por_revisar = false, siguiente_paso = null, actualizado_en = now()
  where id = new.video_id and estado not in ('publicado', 'metricas', 'archivado');

  -- Uno en curso no se toca: lo está montando el Editor y es él quien informa.
  update public.encargos_edicion
  set estado = 'cerrado', error = 'Cerrado solo: el vídeo ya está publicado', terminado_en = now()
  where video_id = new.video_id and estado in ('pendiente', 'bloqueado', 'fallido', 'cambios', 'listo');
  return new;
end;
$$;
revoke all on function public.publicar_cierra_video() from public, anon, authenticated;
grant execute on function public.publicar_cierra_video() to service_role;

-- Solo cuando sale de verdad (fila nueva, deja de estar programada o cambia la fecha). Repetir la misma publicación
-- no hace nada: así un vídeo que se vuelve a montar después no se cierra por reenviar datos viejos.
create trigger publicaciones_nueva after insert on public.publicaciones
  for each row when (new.estado = 'publicado') execute function public.publicar_cierra_video();
create trigger publicaciones_sale after update on public.publicaciones
  for each row when (new.estado = 'publicado' and (old.estado is distinct from new.estado or old.fecha is distinct from new.fecha))
  execute function public.publicar_cierra_video();

-- Los que ya habían salido y seguían con el estado viejo.
update public.encargos_edicion e
set estado = 'cerrado', error = 'Cerrado solo: el vídeo ya está publicado', terminado_en = now()
where e.estado in ('pendiente', 'bloqueado', 'fallido', 'cambios', 'listo')
  and exists (select 1 from public.publicaciones p where p.video_id = e.video_id and p.estado = 'publicado');
update public.videos v
set estado = 'publicado', por_revisar = false, siguiente_paso = null, actualizado_en = now()
where v.estado not in ('publicado', 'metricas', 'archivado')
  and exists (select 1 from public.publicaciones p where p.video_id = v.id and p.estado = 'publicado');
