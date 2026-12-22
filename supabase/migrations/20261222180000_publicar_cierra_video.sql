-- Un vídeo que sale en una red está publicado. Antes, apuntar la publicación no tocaba el vídeo: se quedaba en
-- «montando», «material_listo» o «aprobado» para siempre, y sus encargos sin tomar seguían en la cola del Editor.
-- Va en la base para que valga lo apunte quien lo apunte, y en la misma escritura que la publicación.

-- `salio` = cuándo salió. Un encargo pedido después es un montaje nuevo: no se cierra y el vídeo sigue como estaba.
create function public.cerrar_publicado(vid text, salio timestamptz) returns void
language plpgsql set search_path = ''
as $$
begin
  -- También uno en curso: si terminara después, sacaría el vídeo de «Publicado». Al informar, el Editor recibe un 409.
  update public.encargos_edicion
  set estado = 'cerrado', error = 'Cerrado solo: el vídeo ya está publicado', terminado_en = now()
  where video_id = vid and creado <= salio and estado in ('pendiente', 'en_curso', 'bloqueado', 'fallido', 'cambios', 'listo');

  update public.videos
  set estado = 'publicado', por_revisar = false, siguiente_paso = null, actualizado_en = now()
  where id = vid and estado not in ('publicado', 'metricas', 'archivado')
    and not exists (
      select 1 from public.encargos_edicion e
      where e.video_id = vid and e.creado > salio and e.estado in ('pendiente', 'bloqueado', 'fallido', 'cambios', 'listo', 'en_curso')
    );
end;
$$;

create function public.publicar_cierra_video() returns trigger
language plpgsql set search_path = ''
as $$
begin
  perform public.cerrar_publicado(new.video_id, coalesce(new.fecha, now()));
  return new;
end;
$$;
revoke all on function public.cerrar_publicado(text, timestamptz), public.publicar_cierra_video() from public, anon, authenticated;
grant execute on function public.cerrar_publicado(text, timestamptz), public.publicar_cierra_video() to service_role;

-- Solo cuando sale de verdad (fila nueva, deja de estar programada o cambia la fecha). Repetir la misma publicación
-- no hace nada: así un vídeo que se vuelve a montar después no se cierra por reenviar datos viejos.
create trigger publicaciones_nueva after insert on public.publicaciones
  for each row when (new.estado = 'publicado') execute function public.publicar_cierra_video();
create trigger publicaciones_sale after update on public.publicaciones
  for each row when (new.estado = 'publicado' and (old.estado is distinct from new.estado or old.fecha is distinct from new.fecha))
  execute function public.publicar_cierra_video();

-- Los que ya habían salido y seguían con el estado viejo.
select public.cerrar_publicado(p.video_id, max(coalesce(p.fecha, p.actualizado_en)))
from public.publicaciones p where p.estado = 'publicado' group by p.video_id;
