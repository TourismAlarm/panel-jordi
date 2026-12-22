"use server";

import { revalidatePath } from "next/cache";
import { correoPermitido } from "@/lib/acceso";
import { desconectarGoogle } from "@/lib/google/cliente";
import { avisarAntonio, enviarAviso } from "@/lib/bots/aviso";
import { aISODia } from "@/lib/fechas";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { supabaseServidor } from "@/lib/supabase/server";
import { enlaceValido, leerMarcas } from "./prioridades";
import { diaDeAplazar } from "./te-toca";
import { generarResumen } from "./generar";

export async function desconectarGoogleAccion(): Promise<void> {
  const { data } = await (await supabaseServidor()).auth.getClaims();
  const id = data?.claims?.sub;
  if (!id || !correoPermitido(data?.claims?.email as string | undefined)) return;
  await desconectarGoogle(id);
  revalidatePath("/", "layout");
}

async function idDeJordi(): Promise<string | null> {
  const { data } = await (await supabaseServidor()).auth.getClaims();
  const id = data?.claims?.sub;
  return id && correoPermitido(data?.claims?.email as string | undefined) ? id : null;
}

const listaDeClaves = (v: unknown): v is string[] => Array.isArray(v) && v.length <= 50 && v.every((x) => typeof x === "string" && x.length > 0 && x.length <= 1100);

// Tachar o destachar a mano cosas de hoy de Antonio, por su clave (enlace o título normalizado). Se guarda en la fila del día:
// lo ves en cualquier dispositivo, Antonio lo lee y, si la misma cosa vuelve en los 14 días siguientes, sale ya hecha.
// Destachar guarda `false`: así deja de valer también lo tachado en días anteriores.
async function marcar(id: string, claves: string[], hecha: boolean): Promise<boolean> {
  if (!claves.length) return true;
  const db = supabaseAdmin();
  const fecha = aISODia();
  const fila = await db.from("resumenes_diarios").select("marcas").eq("user_id", id).eq("fecha", fecha).maybeSingle();
  if (fila.error || !fila.data) return false;
  const marcas = { ...leerMarcas(fila.data.marcas), ...Object.fromEntries(claves.map((c) => [c, hecha])) };
  const { error } = await db.from("resumenes_diarios").update({ marcas }).eq("user_id", id).eq("fecha", fecha);
  if (error) console.error("Te toca · tachar:", error.message);
  return !error;
}

export type QueDecide = "manana" | "semana" | "no" | "hecha";

// Lo que decides sobre una cosa de «Te toca» sin resolverla: deja de salir y Antonio lo sabe al momento.
export async function decidirCosa(c: { claves: string[]; marcas: string[]; titulo: string; enlace?: string }, que: QueDecide): Promise<boolean> {
  const id = await idDeJordi();
  if (!id || !listaDeClaves(c?.claves) || !listaDeClaves(c.marcas) || typeof c.titulo !== "string" || !["manana", "semana", "no", "hecha"].includes(que)) return false;
  // Una cosa suelta de Antonio dada por hecha se tacha, como siempre; una tarea suya se guarda como decisión.
  const claves = que === "hecha" ? c.claves.filter((k) => !c.marcas.includes(k)) : [...new Set([...c.claves, ...c.marcas])];
  if (!claves.length && !c.marcas.length) return false;
  if (que === "hecha" && !(await marcar(id, c.marcas, true))) return false;

  const decision = que === "manana" || que === "semana" ? "aplazada" : que;
  const hasta = que === "manana" || que === "semana" ? diaDeAplazar(que, aISODia()) : null;
  const titulo = c.titulo.slice(0, 1000);
  const enlace = typeof c.enlace === "string" && c.enlace.length <= 1000 && enlaceValido(c.enlace) ? c.enlace : null;
  if (claves.length) {
    const creado = new Date().toISOString();
    const { error } = await supabaseAdmin().from("hoy_decisiones").upsert(claves.map((clave) => ({ user_id: id, clave, decision, hasta, titulo, enlace, creado })), { onConflict: "user_id,clave" });
    if (error) {
      console.error("Te toca · decidir:", error.message);
      if (que === "hecha") await marcar(id, c.marcas, false); // o todo o nada
      return false;
    }
  }
  avisarAntonio({ evento: "cosa_decidida", decision, hasta, titulo, enlace, tarea_ids: claves.filter((k) => k.startsWith("tarea:")).map((k) => k.slice(6)) });
  revalidatePath("/");
  revalidatePath("/responder");
  return true;
}

// Volver a poner en la lista algo aplazado, descartado o dado por hecho.
export async function recuperarCosa(claves: string[], marcas: string[]): Promise<boolean> {
  const id = await idDeJordi();
  if (!id || !listaDeClaves(claves) || !listaDeClaves(marcas)) return false;
  // Primero lo tachado y al final la decisión: si algo falla a medias, la cosa sigue apartada y se puede repetir.
  if (!(await marcar(id, marcas, false))) return false;
  const tareas = claves.filter((k) => k.startsWith("tarea:")).map((k) => k.slice(6));
  if (tareas.length) {
    // Si Antonio ya la había cerrado, vuelve a esperarte.
    const { error } = await supabaseAdmin().from("arnes_tareas").update({ estado: "esperando_jordi", cerrada_en: null, actualizado_en: new Date().toISOString() }).eq("user_id", id).in("id", tareas).in("estado", ["hecha", "cancelada"]);
    if (error) {
      console.error("Te toca · reabrir:", error.message);
      return false;
    }
  }
  const todas = [...new Set([...claves, ...marcas])];
  if (todas.length) {
    const { error } = await supabaseAdmin().from("hoy_decisiones").delete().eq("user_id", id).in("clave", todas);
    if (error) {
      console.error("Te toca · recuperar:", error.message);
      return false;
    }
  }
  revalidatePath("/");
  revalidatePath("/responder");
  return true;
}

export type ResultadoResumen = { avisado: boolean } | { error: string } | null;

// «Pedir el resumen a Antonio»: lo escribe el bot Día y llega al rato. Si Antonio no responde, el resumen sencillo del panel.
export async function actualizarResumen(): Promise<ResultadoResumen> {
  const { data } = await (await supabaseServidor()).auth.getClaims();
  const id = data?.claims?.sub;
  if (!id || !correoPermitido(data?.claims?.email as string | undefined)) return { error: "No autorizado." };
  try {
    if (await enviarAviso({ evento: "resumen_pedido", fecha: aISODia() })) return { avisado: true };
    await generarResumen({ forzar: true, userId: id });
    revalidatePath("/");
    return { avisado: false };
  } catch (e) {
    console.error("actualizarResumen:", e instanceof Error ? e.message : e);
    return { error: "No se ha podido preparar el resumen. Prueba otra vez." };
  }
}
