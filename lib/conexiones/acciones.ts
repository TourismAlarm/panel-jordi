"use server";

import { revalidatePath } from "next/cache";
import { correoPermitido } from "@/lib/acceso";
import { enviarCorreo } from "@/lib/resend";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { supabaseServidor } from "@/lib/supabase/server";
import { leerConexiones } from "./leer";
import { apuntarCorreo } from "./revisar";

async function idDeJordi(): Promise<string | null> {
  const { data } = await (await supabaseServidor()).auth.getClaims();
  const id = data?.claims?.sub;
  return id && correoPermitido(data?.claims?.email as string | undefined) ? id : null;
}

export type Resultado = { ok: boolean; texto: string } | null;

export async function probarCorreo(): Promise<Resultado> {
  const userId = await idDeJordi();
  if (!userId) return { ok: false, texto: "Vuelve a entrar en el panel." };
  let fallo: string | null = null;
  try {
    const texto = "Si lees esto, los avisos del panel ya te llegan. Te escribiremos cuando una conexión caiga y cuando vuelva.";
    await enviarCorreo({ asunto: "Prueba de los avisos del panel", html: `<p style="font-family:system-ui,sans-serif;font-size:16px">${texto}</p>`, texto });
  } catch (e) {
    fallo = e instanceof Error ? e.message : "error desconocido";
    console.error("Conexiones · prueba:", fallo);
  }
  await apuntarCorreo(userId, fallo);
  revalidatePath("/conexiones");
  return fallo === null ? { ok: true, texto: "Enviado. Míralo en tu correo (y en spam, la primera vez)." } : { ok: false, texto: `No ha salido. ${fallo}` };
}

// «No me avises de esta» y «Volver a avisarme». Al silenciarla se olvida lo avisado: si la recuperas y sigue caída, te lo vuelve a decir.
export async function silenciar(id: string, silenciada: boolean): Promise<Resultado> {
  const userId = await idDeJordi();
  if (!userId || typeof id !== "string" || typeof silenciada !== "boolean") return { ok: false, texto: "Vuelve a entrar en el panel." };
  const conexion = (await leerConexiones(userId)).conexiones.find((c) => c.id === id);
  if (!conexion) return { ok: false, texto: "Esa conexión ya no existe." };
  const { error } = await supabaseAdmin().from("conexiones_estado").upsert({ user_id: userId, id, nombre: conexion.nombre.slice(0, 200), silenciada, ...(silenciada ? { avisada: "ok" } : {}) }, { onConflict: "user_id,id" });
  if (error) {
    console.error("Conexiones · silenciar:", error.message);
    return { ok: false, texto: "No se ha podido guardar. Prueba otra vez." };
  }
  revalidatePath("/conexiones");
  revalidatePath("/");
  return { ok: true, texto: "" };
}
