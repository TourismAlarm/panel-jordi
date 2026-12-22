import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { TAREA_AVISO } from "@/lib/bots/aviso";
import { BOTS, type Bot } from "@/lib/bots/catalogo";
import { correoConfigurado } from "@/lib/resend";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { evaluar, type Conexion, type DatosConexiones, type EnlaceBancario, type FilaEstado } from "./estado";

const COLUMNAS = "id, estado, desde, revisado_en, avisada, silenciada, ultimo_ok, ultimo_fallo, ultimo_fallo_en";

export type FotoConexiones = { conexiones: Conexion[]; filas: FilaEstado[]; fallos: string[]; revisado: string | null; bancosLeidos: boolean };

const hay = (...variables: string[]) => variables.every((v) => !!process.env[v]);

// Todo con service_role (el registro de llamadas y los bancos no se leen con la sesión) y filtrando por user_id donde lo hay.
export async function leerConexiones(userId: string): Promise<FotoConexiones> {
  const db = supabaseAdmin();
  const sinTipos = db as unknown as SupabaseClient; // fin_* no está en los tipos generados
  const fallos: string[] = [];
  const intentar = async <R extends { data: unknown; error: { message: string } | null }>(que: string, f: () => PromiseLike<R>): Promise<R["data"] | undefined> => {
    const { data, error } = await f();
    if (!error) return data;
    console.error(`Conexiones · ${que}:`, error.message);
    fallos.push(que);
    return undefined;
  };
  const ultimaLlamada = (bot: Bot) => intentar(BOTS[bot].nombre, () => db.from("bots_llamadas").select("creado").eq("bot", bot).order("creado", { ascending: false }).limit(1).maybeSingle());

  const [filas, antonio, editor, cola, pc, garmin, bancos, avisos] = await Promise.all([
    db.from("conexiones_estado").select(COLUMNAS).eq("user_id", userId),
    ultimaLlamada("antonio"),
    ultimaLlamada("editor"),
    intentar("La cola del Editor", () => db.from("encargos_edicion").select("creado").eq("estado", "pendiente").order("creado").limit(1).maybeSingle()),
    intentar("Tu PC", () => db.from("sync_estado").select("ultimo_ok").eq("id", 1).maybeSingle()),
    intentar("Garmin", () => db.from("sal_metricas").select("fecha").eq("user_id", userId).eq("fuente", "garmin").order("fecha", { ascending: false }).limit(1).maybeSingle()),
    intentar("Bancos", () => sinTipos.from("fin_bank_links").select("id, aspsp_name, status, valid_until, last_synced_at").eq("user_id", userId).order("aspsp_name").order("id")),
    intentar("Avisos a Antonio", () => db.from("actividad_bots").select("inicio").eq("bot", "antonio").eq("resultado", "fallo").like("tarea", `${TAREA_AVISO}%`).order("inicio", { ascending: false }).limit(20)),
  ]);
  // Sin lo ya avisado no se puede decidir nada: que falle entero.
  if (filas.error) throw new Error(`No se han podido leer las conexiones: ${filas.error.message}`);

  const campo = <T, R>(x: T | null | undefined, f: (x: NonNullable<T>) => R): R | null | undefined => (x === undefined ? undefined : x === null ? null : f(x));
  type Enlace = { id: string; aspsp_name: string; status: string; valid_until: string | null; last_synced_at: string | null };
  const datos: DatosConexiones = {
    ahora: Date.now(),
    configurado: { antonio: hay("BOTS_API_KEY_ANTONIO"), editor: hay("BOTS_API_KEY_EDITOR"), avisos: hay("GROKBOT_WEBHOOK_URL", "GROKBOT_WEBHOOK_KEY"), correo: correoConfigurado() },
    antonio: campo(antonio, (x) => x.creado),
    editor: campo(editor, (x) => x.creado),
    colaEditor: campo(cola, (x) => x.creado),
    pc: campo(pc, (x) => x.ultimo_ok),
    garmin: campo(garmin, (x) => x.fecha),
    bancos: bancos === undefined ? undefined : ((bancos ?? []) as Enlace[]).map((b): EnlaceBancario => ({ id: b.id, banco: b.aspsp_name, estado: b.status, valido_hasta: b.valid_until, leido_en: b.last_synced_at })),
    fallosAvisos: avisos === undefined ? undefined : (avisos ?? []).map((a) => a.inicio),
    filas: filas.data,
  };
  const revisado = filas.data.map((f) => f.revisado_en).filter((f): f is string => !!f).sort().at(-1) ?? null;
  return { conexiones: evaluar(datos), filas: filas.data, fallos, revisado, bancosLeidos: bancos !== undefined };
}
