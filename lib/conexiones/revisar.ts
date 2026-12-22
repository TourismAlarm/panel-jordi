import "server-only";
import { createHash } from "node:crypto";
import { correoConfigurado, enviarCorreo } from "@/lib/resend";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { correoDeCambios } from "./correo";
import { porAvisar } from "./estado";
import { leerConexiones } from "./leer";

// Cómo fue el último correo. Si esto no se puede guardar, el correo ya ha salido (o no): solo se registra.
export async function apuntarCorreo(userId: string, fallo: string | null) {
  const ahora = new Date().toISOString();
  const { error } = await supabaseAdmin()
    .from("conexiones_estado")
    .upsert({ user_id: userId, id: "correo", nombre: "Avisos por correo", ...(fallo === null ? { ultimo_ok: ahora } : { ultimo_fallo: fallo.slice(0, 500), ultimo_fallo_en: ahora }) }, { onConflict: "user_id,id" });
  if (error) console.error("Conexiones · correo:", error.message);
}

export type Revision = { caen: string[]; vuelven: string[]; correo: "enviado" | "nada" | "sin_configurar" | "fallo"; fallos: string[] };

// Lo que hace el cron: mira cada conexión, guarda cómo está y escribe un solo correo con lo que ha cambiado.
export async function revisarConexiones(userId: string): Promise<Revision> {
  const db = supabaseAdmin();
  const foto = await leerConexiones(userId);
  const antes = new Map(foto.filas.map((f) => [f.id, f]));
  const ahora = new Date().toISOString();

  const { error } = await db.from("conexiones_estado").upsert(
    foto.conexiones.map((c) => {
      const estado = c.estado === "caida" ? "caida" : "ok";
      const fila = antes.get(c.id);
      return { user_id: userId, id: c.id, nombre: c.nombre.slice(0, 200), estado, desde: fila?.estado === estado && fila.desde ? fila.desde : ahora, revisado_en: ahora };
    }),
    { onConflict: "user_id,id" },
  );
  if (error) throw new Error(`No se ha podido guardar el estado: ${error.message}`);

  // Un banco que ya no está conectado deja de contar.
  const vivos = new Set(foto.conexiones.map((c) => c.id));
  const sobran = foto.bancosLeidos ? foto.filas.map((f) => f.id).filter((id) => id.startsWith("banco:") && !vivos.has(id)) : [];
  if (sobran.length) {
    const { error: e } = await db.from("conexiones_estado").delete().eq("user_id", userId).in("id", sobran);
    if (e) console.error("Conexiones · bancos quitados:", e.message);
  }

  const cambios = porAvisar(foto.conexiones, foto.filas);
  const caen = cambios.caen.map((c) => c.id);
  const vuelven = cambios.vuelven.map((c) => c.id);
  const fin = (correo: Revision["correo"]): Revision => ({ caen, vuelven, correo, fallos: foto.fallos });
  if (!caen.length && !vuelven.length) return fin("nada");
  if (!correoConfigurado()) return fin("sin_configurar");

  // Vercel puede lanzar dos veces el mismo cron: con la misma clave, Resend solo envía uno.
  const correo = correoDeCambios(cambios);
  const desde = [...caen, ...vuelven].map((id) => `${id}:${antes.get(id)?.avisada ?? ""}`).join("|");
  const clave = createHash("sha256").update(`${ahora.slice(0, 13)}|${desde}|${correo.html}`).digest("hex");
  try {
    await enviarCorreo({ ...correo, clave: `conexiones-${clave}` });
  } catch (e) {
    const motivo = e instanceof Error ? e.message : "error desconocido";
    console.error("Conexiones · correo:", motivo);
    await apuntarCorreo(userId, motivo);
    return fin("fallo");
  }
  await apuntarCorreo(userId, null);
  for (const [ids, avisada] of [[caen, "caida"], [vuelven, "ok"]] as const) {
    if (!ids.length) continue;
    const { error: e } = await db.from("conexiones_estado").update({ avisada }).eq("user_id", userId).in("id", ids);
    if (e) throw new Error(`El correo ha salido, pero no se ha podido apuntar: ${e.message}`);
  }
  return fin("enviado");
}
