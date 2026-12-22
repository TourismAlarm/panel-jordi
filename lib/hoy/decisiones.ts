import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { aISODia } from "@/lib/fechas";
import type { Database } from "@/lib/supabase/tipos";
import { vigente } from "./te-toca";

const COLUMNAS = "clave, decision, hasta, titulo, enlace, creado";

// Lo que Jordi ha decidido en «Te toca». Siempre filtrado por user_id: sirve con su sesión y con service_role.
export async function leerDecisiones(db: SupabaseClient<Database>, userId: string) {
  const { data, error } = await db.from("hoy_decisiones").select(COLUMNAS).eq("user_id", userId).order("creado", { ascending: false }).limit(500);
  if (error) throw new Error(error.message);
  return data;
}

// Para Antonio: lo que sigue aplazado y lo que Jordi ha dicho en los últimos 30 días, mientras valga en el panel.
export async function decisionesParaBot(db: SupabaseClient<Database>, userId: string) {
  const hoy = aISODia();
  const desde = new Date(Date.now() - 30 * 86_400_000).toISOString();
  const filas = await leerDecisiones(db, userId);
  return filas
    .filter((d) => vigente(d, hoy) && (d.decision === "aplazada" || new Date(d.creado) > new Date(desde)))
    .map(({ clave, decision, hasta, titulo, enlace, creado }) => ({ decision, hasta, titulo, enlace, tarea_id: clave.startsWith("tarea:") ? clave.slice(6) : null, cuando: creado }));
}
