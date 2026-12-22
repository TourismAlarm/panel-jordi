import "server-only";
import { cache } from "react";
import { supabaseServidor } from "@/lib/supabase/server";
import type { Fila } from "@/lib/supabase/tipos";
import { fichaDeGuion, type Ficha } from "@/lib/guion";
import { comprobar } from "./comun";

export type Video = Fila<"videos">;
export type VideoResumen = Omit<Video, "guion_md" | "carpeta_drive_id" | "cabecera_guion" | "tiene_guion">;

// Todos los vídeos sin el guion (pesa), por fecha de trabajo; los que no tienen fecha, al final.
export const listarVideos = cache(async (): Promise<VideoResumen[]> => {
  const supabase = await supabaseServidor();
  const r = await supabase
    .from("videos")
    .select("id, titulo, estado, siguiente_paso, por_revisar, montaje_url, fecha_trabajo, sin_guion, origen, actualizado_en")
    .order("fecha_trabajo", { ascending: true, nullsFirst: false });
  return comprobar(r, "los vídeos");
});

// Un proyecto = un vídeo + la ficha del trabajo (hora, lugar, camión…) sacada de su guion.
// Solo se pide la cabecera del guion (cabecera_guion, la calcula la base): el guion entero pesa y aquí no se lee.
export type Proyecto = VideoResumen & { ficha: Ficha; tieneGuion: boolean };

export const listarProyectos = cache(async (): Promise<Proyecto[]> => {
  const supabase = await supabaseServidor();
  const r = await supabase
    .from("videos")
    .select("id, titulo, estado, siguiente_paso, por_revisar, montaje_url, fecha_trabajo, sin_guion, origen, actualizado_en, cabecera_guion, tiene_guion")
    .order("fecha_trabajo", { ascending: true, nullsFirst: false });
  return comprobar(r, "los proyectos").map(({ cabecera_guion, tiene_guion, ...v }) => ({
    ...v,
    ficha: fichaDeGuion(cabecera_guion),
    tieneGuion: tiene_guion,
  }));
});

export const obtenerVideo = cache(async (id: string): Promise<Video | null> => {
  const supabase = await supabaseServidor();
  const r = await supabase.from("videos").select("*").eq("id", id).maybeSingle();
  return comprobar(r, "el vídeo");
});

// Cuándo subió datos el PC por última vez (el vídeo tocado más recientemente).
export function ultimaSincronizacion(videos: Pick<Video, "actualizado_en">[]) {
  return videos.reduce<string | null>((m, v) => (!m || v.actualizado_en > m ? v.actualizado_en : m), null);
}
