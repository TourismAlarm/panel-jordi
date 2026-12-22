import "server-only";
import { after } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { duenoId } from "@/lib/datos/dueno";
import { tacharDatos } from "./limpieza";

// Avisa a Antonio al momento de lo que decide Jordi. Dispara y olvida: el clic nunca depende de esto.
// Si falla o faltan las variables, queda en actividad_bots. Su rutina de cada hora es la red de seguridad.
export type EventoAviso =
  | { evento: "idea_me_gusta"; idea_id: string; titulo: string; nota_jordi: string | null }
  | { evento: "guion_cambios"; guion_id: string; nota_jordi: string | null }
  | { evento: "guion_aprobado"; guion_id: string; video_id: string }
  | { evento: "material_listo"; video_id: string; peticion_id: string }
  | { evento: "montaje_revisado"; video_id: string; decision: string; texto: string | null; peticion_id: string | null }
  | { evento: "proyecto_descartado"; peticion_id: string; video_id: string; motivo: string; texto: string | null }
  | { evento: "guion_pedido"; peticion_id: string; texto: string; fecha_trabajo: string | null }
  | { evento: "peticion_deshecha"; peticion_id: string }
  | { evento: "pregunta_respondida"; video_id: string; clave: string; texto: string; respuesta: string }
  | { evento: "respuesta_corregida"; peticion_id: string; video_id: string; clave: string; texto: string; respuesta: string }
  | { evento: "edicion_lista"; encargo_id: string; video_id: string; version: number; estado: "listo" | "bloqueado" | "fallido" }
  | { evento: "documento_nuevo"; documento_id: string; nombre: string; mime: string | null; categoria: string; subido_en: string }
  | { evento: "cosa_decidida"; decision: "aplazada" | "no" | "hecha"; hasta: string | null; titulo: string; enlace: string | null; tarea_ids: string[] }
  | { evento: "dia"; fecha: string }
  | { evento: "resumen_pedido"; fecha: string };

const PANEL = "https://panel-jordi.vercel.app";
const ESPERA_MS = 5000;
export const TAREA_AVISO = "Aviso del panel: "; // así empieza la tarea de cada fallo en actividad_bots

const limpio = (v: string | undefined) => v?.trim().replace(/^["']|["']$/g, "").trim() || null;

// Lo que escribe Jordi puede llevar un teléfono o un precio: hacia fuera sale tachado.
export function cuerpoAviso(e: EventoAviso, cuando: Date) {
  const cuerpo: Record<string, unknown> = { ...e, cuando: cuando.toISOString(), panel: PANEL };
  for (const campo of ["titulo", "nota_jordi", "texto", "respuesta", "nombre"]) {
    if (typeof cuerpo[campo] === "string") cuerpo[campo] = tacharDatos(cuerpo[campo]);
  }
  return cuerpo;
}

// GROKBOT_WEBHOOK_HEADER dice cómo va la clave: «X-Api-Key» o «Authorization: Bearer <clave>» (por defecto).
export function cabeceraAviso(clave: string, formato: string | null | undefined): [string, string] {
  const f = formato?.trim() || "Authorization: Bearer <clave>";
  const i = f.indexOf(":");
  if (i < 0) return [f, clave];
  return [f.slice(0, i).trim(), f.slice(i + 1).trim().replace("<clave>", clave) || clave];
}

async function apuntarFallo(evento: string, inicio: Date, nota: string) {
  try {
    const { error } = await supabaseAdmin().from("actividad_bots").insert({
      bot: "antonio",
      tarea: `${TAREA_AVISO}${evento}`,
      inicio: inicio.toISOString(),
      fin: new Date().toISOString(),
      resultado: "fallo",
      nota,
    });
    if (error) console.error("Bots · aviso:", error.message);
  } catch (e) {
    console.error("Bots · aviso:", e);
  }
}

// El último que llegó, para que «Conexiones» sepa si los avisos van (lib/conexiones/estado.ts).
async function apuntarOk() {
  try {
    const { error } = await supabaseAdmin().from("conexiones_estado").upsert({ user_id: await duenoId(), id: "avisos", nombre: "Avisos a Antonio", ultimo_ok: new Date().toISOString() }, { onConflict: "user_id,id" });
    if (error) console.error("Bots · aviso:", error.message);
  } catch (e) {
    console.error("Bots · aviso:", e);
  }
}

// Nunca lanza. Dice si Antonio lo ha recibido.
export async function enviarAviso(e: EventoAviso): Promise<boolean> {
  const inicio = new Date();
  const url = limpio(process.env.GROKBOT_WEBHOOK_URL);
  const clave = limpio(process.env.GROKBOT_WEBHOOK_KEY);
  if (!url || !clave) {
    await apuntarFallo(e.evento, inicio, "Faltan GROKBOT_WEBHOOK_URL o GROKBOT_WEBHOOK_KEY");
    return false;
  }

  const [cabecera, valor] = cabeceraAviso(clave, limpio(process.env.GROKBOT_WEBHOOK_HEADER));
  try {
    const r = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", [cabecera]: valor },
      body: JSON.stringify(cuerpoAviso(e, inicio)),
      signal: AbortSignal.timeout(ESPERA_MS),
    });
    if (r.ok) await apuntarOk();
    else await apuntarFallo(e.evento, inicio, `El webhook respondió ${r.status}`);
    return r.ok;
  } catch (error) {
    await apuntarFallo(e.evento, inicio, error instanceof Error && error.name === "TimeoutError" ? "El webhook no respondió en 5 s" : "No se pudo llamar al webhook");
    return false;
  }
}

// Se envía cuando Jordi ya tiene su respuesta.
export function avisarAntonio(e: EventoAviso) {
  after(() => enviarAviso(e));
}

// Un documento nuevo: quién es y cómo se llama. Nunca su contenido.
export function avisarDocumentos(docs: { id: string; nombre: string; mime: string | null; categoria: string; subido_en: string }[]) {
  for (const d of docs) avisarAntonio({ evento: "documento_nuevo", documento_id: d.id, nombre: d.nombre, mime: d.mime, categoria: d.categoria, subido_en: d.subido_en });
}
