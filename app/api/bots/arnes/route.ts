import { NextResponse } from "next/server";
import { AGENTE_DE_BOT } from "@/lib/arnes/agentes";
import { leerArnes } from "@/lib/arnes/leer";
import { soloDeAgente } from "@/lib/arnes/vista";
import { conBot } from "@/lib/bots/entrada";
import { leerGuia } from "@/lib/bots/guia-archivos";
import { tacharDatos } from "@/lib/bots/limpieza";
import { agruparRechazos, type Llamada } from "@/lib/bots/rechazos";
import { duenoId } from "@/lib/datos/dueno";
import { decisionesParaBot } from "@/lib/hoy/decisiones";
import { supabaseAdmin } from "@/lib/supabase/admin";

// GET /api/bots/arnes — todo junto: tareas a medias, pendientes por agente, rutinas y memoria común.
// Antonio lo lee al arrancar cada turno o rutina. Incluye lo que el panel le ha rechazado en 24 h y por qué.
// Los enlaces del panel salen completos para poder abrirlos.
// Con la clave de otro bot, solo lo de ese bot: ni lo de los demás, ni rutinas, ni memoria, ni decisiones.
export async function GET(request: Request) {
  return conBot(request, "pendientes:leer", async (clave) => {
    const db = supabaseAdmin();
    const dueno = await duenoId();
    // Lo que el panel ha rechazado en las últimas 24 h, para que no se repita. Si no se puede leer, el arnés sale igual.
    // El filtro por bot va en la consulta: si no, los rechazos de otros podrían llenar el tope y tapar los suyos.
    let rechazadas = db.from("bots_llamadas").select("*").gte("estado", 400).gte("creado", new Date(Date.now() - 86_400_000).toISOString());
    if (clave !== "antonio") rechazadas = rechazadas.eq("bot", clave);
    const [arnes, decisiones, llamadas] = await Promise.all([
      leerArnes(db, dueno),
      decisionesParaBot(db, dueno).catch((e: Error) => (console.error("Arnés · decisiones:", e.message), null)),
      rechazadas.order("creado", { ascending: false }).limit(500),
    ]);
    if (llamadas.error) console.error("Arnés · rechazos:", llamadas.error.message);
    const rechazos = agruparRechazos(((llamadas.data ?? []) as unknown as (Llamada & { detalle?: string | null })[]).map((l) => ({ ...l, detalle: l.detalle ?? null })));
    const origen = new URL(request.url).origin;
    const completo = (e: string | null) => (e?.startsWith("/") ? `${origen}${e}` : e);
    const conEnlaces = {
      tareas: arnes.tareas.map((t) => ({ ...t, enlace: completo(t.enlace) })),
      por_agente: arnes.por_agente.map((g) => ({ ...g, pendientes: g.pendientes.map((p) => ({ ...p, enlace: completo(p.enlace) ?? p.enlace })) })),
    };
    const guia_version = await leerGuia().then((g) => g.version, () => null); // si cambia: GET /api/bots/guia
    if (clave !== "antonio") {
      return NextResponse.json({ generado_en: arnes.generado_en, ...soloDeAgente(conEnlaces, AGENTE_DE_BOT[clave]), guia_version, rechazos_recientes: rechazos, fallos: arnes.fallos });
    }
    return NextResponse.json({
      ...arnes,
      ...conEnlaces,
      guia_version,
      decisiones_de_jordi: decisiones?.map((d) => ({ ...d, titulo: tacharDatos(d.titulo), enlace: completo(d.enlace) })) ?? null, // null = no se ha podido leer
      rechazos_recientes: rechazos,
    });
  });
}
