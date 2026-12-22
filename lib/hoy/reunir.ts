import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { aISODia, sumarDias } from "@/lib/fechas";
import { consejosActivos } from "@/lib/finanzas/consejos";
import { propuestasPendientes } from "@/lib/finanzas/propuestas";
import { resumenInicio } from "@/lib/finanzas/resumen-inicio";
import { fichaDeGuion } from "@/lib/guion";
import { leerSalud } from "@/lib/datos/salud";
import { pasosDe, pasoActual, teToca } from "@/lib/pasos";
import { faseVideo } from "@/lib/estados";
import { construirResumen } from "@/lib/salud/resumen";
import { leerCorreos, leerEventos } from "./contexto";
import type { Abierto } from "./prioridades";
import { leerTachadas } from "./tachadas";
import { supabaseAdmin } from "@/lib/supabase/admin";
import type { Database } from "@/lib/supabase/tipos";
import { masReciente, senalesAgenda, senalesBandeja, senalesConexiones, senalesDocumentos, senalesElsa, senalesFinanzas, senalesSalud, sinRepetir, ordenar, type Correo, type Evento, type Senal } from "./senales";

export type Foto = {
  fecha: string;
  senales: Senal[];
  eventos: Evento[];
  correos: Correo[];
  agendaEn: string | null; // cuándo publicó Antonio cada bloque; null = aún no ha llegado
  correosEn: string | null;
  contexto: "ok" | "error"; // si no se ha podido leer, la portada lo dice en vez de enseñar «no hay citas»
  guardado: { resumen: string; prioridades: unknown; marcas?: unknown; generado_en: string | null; origen: string | null } | null;
  fallos: string[]; // módulos que no se han podido leer, para decirlo en vez de callarlo
  salud: string[]; // líneas de resumen de salud (para el resumen escrito)
  azulejos?: Azulejos; // el número clave de cada módulo, para la portada. null = sin dato o no se ha podido leer
  abierto?: Abierto; // lo que aún te espera, para tachar solas las cosas de hoy que ya has resuelto en su página
  tachadas?: Record<string, string>; // lo tachado a mano en los 14 días anteriores (clave → día): si vuelve, sale ya hecho
};

export type Azulejos = {
  salud: { nombre: string; valor: string; detalle: string } | null;
  finanzas: { restante: number; porDia: number | null; diasNomina: number | null } | null;
  elsa: number | null; // proyectos que te tocan a ti
  documentos: number | null; // vencen en menos de 30 días (o ya vencidos)
};

type FilaDia = { resumen: string | null; prioridades: unknown; marcas?: unknown; generado_en: string | null; origen: string | null; agenda: unknown; correos: unknown; agenda_en: string | null; correos_en: string | null };

async function intentar<T>(fallos: string[], que: string, f: () => Promise<T>): Promise<T | null> {
  try {
    return await f();
  } catch (e) {
    console.error(`Hoy · ${que}:`, e instanceof Error ? e.message : e);
    fallos.push(que);
    return null;
  }
}

const hora = (iso: string) => new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));

// Reúne lo que pasa en cada módulo. Sirve a la pantalla (con la sesión de Jordi) y al cron (service_role + userId):
// por eso TODA consulta a tablas con dueño filtra por user_id.
export async function reunirHoy(supabase: SupabaseClient<Database>, userId: string, opciones: { soloLectura?: boolean } = {}): Promise<Foto> {
  const hoy = aISODia();
  const fallos: string[] = [];
  const ahora = Date.now();
  // fin_* aún no está en los tipos generados. Los enlaces bancarios solo los lee el servidor (service_role), siempre filtrando por user_id.
  const sinTipos = supabaseAdmin() as unknown as SupabaseClient;

  const [elsa, finanzas, salud, nuevos, documentos, dia, tachadas, conexiones] = await Promise.all([
    intentar(fallos, "ELSA", async () => {
      const [v, p, q, pe, rg, sy, id, gu, rv, act] = await Promise.all([
        supabase.from("videos").select("id, titulo, estado, siguiente_paso, por_revisar, montaje_url, fecha_trabajo, sin_guion, origen, actualizado_en, cabecera_guion, tiene_guion").order("fecha_trabajo", { ascending: true, nullsFirst: false }),
        Promise.resolve(null),
        supabase.from("preguntas").select("video_id, respondida_en, recogida_en"),
        supabase.from("peticiones").select("*").order("creada_en", { ascending: false }),
        supabase.from("reglas").select("id", { count: "exact", head: true }).eq("estado", "propuesta").is("decision", null),
        supabase.from("sync_estado").select("ultimo_ok").eq("id", 1).maybeSingle(),
        supabase.from("ideas").select("id", { count: "exact", head: true }).eq("estado", "nueva"),
        supabase.from("guiones_propuestos").select("id", { count: "exact", head: true }).eq("estado", "propuesto"),
        supabase.from("revisiones").select("id", { count: "exact", head: true }).eq("resultado", "cambios").gte("creado", new Date(ahora - 7 * 86_400_000).toISOString()),
        supabase.from("actividad_bots").select("inicio").order("inicio", { ascending: false }).limit(1),
      ]);
      void p;
      for (const x of [v, q, pe, rg, sy, id, gu, rv, act]) if (x.error) throw new Error(x.error.message);
      const peticiones = pe.data ?? [];
      const descartados = new Set(peticiones.filter((x) => x.tipo === "descartar" && x.estado !== "fallida" && x.video_id).map((x) => x.video_id as string));
      const resumenP = new Map<string, { total: number; sinContestar: number; enviadas: number }>();
      for (const f of q.data ?? []) {
        const r = resumenP.get(f.video_id) ?? { total: 0, sinContestar: 0, enviadas: 0 };
        r.total++;
        if (!f.respondida_en) r.sinContestar++;
        else if (!f.recogida_en) r.enviadas++;
        resumenP.set(f.video_id, r);
      }
      const proyectos = (v.data ?? [])
        .filter((x) => !descartados.has(x.id) && faseVideo(x.estado) !== "hecho")
        .map(({ cabecera_guion, tiene_guion, ...x }) => {
          const proy = { ...x, ficha: fichaDeGuion(cabecera_guion), tieneGuion: tiene_guion };
          const materialListo = peticiones.some((y) => y.video_id === x.id && y.tipo === "material_listo" && y.estado !== "fallida");
          const pasos = pasosDe({ ...proy, materialListo }, resumenP.get(x.id));
          return { id: x.id, titulo: x.titulo, fecha_trabajo: x.fecha_trabajo, pasos };
        })
        .filter((x) => teToca(x.pasos))
        .map((x) => ({ id: x.id, titulo: x.titulo, fecha_trabajo: x.fecha_trabajo, pasoTuyo: pasoActual(x.pasos)?.titulo ?? "Te toca", paso: pasoActual(x.pasos)?.clave }));
      return { teTocan: proyectos.length, videos: proyectos.map((x) => x.id), senales: senalesElsa({ hoy, ahora, proyectos, reglasPorDecidir: rg.count ?? 0, ultimaSenal: masReciente(sy.data?.ultimo_ok, act.data?.[0]?.inicio), ideasNuevas: id.count ?? 0, guionesPorAprobar: gu.count ?? 0, revisionesConFallos: rv.count ?? 0 }) };
    }),

    intentar(fallos, "Finanzas", async () => {
      const [r, propuestas, consejos, links, loans] = await Promise.all([
        resumenInicio(userId, null, { soloLectura: opciones.soloLectura }),
        propuestasPendientes(userId),
        consejosActivos(userId),
        sinTipos.from("fin_bank_links").select("aspsp_name, status, valid_until, last_error").eq("user_id", userId),
        sinTipos.from("fin_loans").select("contact_name, monthly_payment, payment_day").eq("user_id", userId).eq("status", "active"),
      ]);
      if (links.error) throw new Error(links.error.message);
      if (loans.error) throw new Error(loans.error.message);
      const azulejo = r.remaining === null ? null : { restante: r.remaining, porDia: r.perDay, diasNomina: r.payday?.daysLeft ?? null };
      return { azulejo, propuestas: propuestas.length, senales: senalesFinanzas({
        hoy,
        enlaces: ((links.data ?? []) as { aspsp_name: string; status: string; valid_until: string | null; last_error: string | null }[]).map((x) => ({ banco: x.aspsp_name, estado: x.status, valido_hasta: x.valid_until, error: x.last_error })),
        prestamos: ((loans.data ?? []) as { contact_name: string; monthly_payment: number | string | null; payment_day: number | null }[]).filter((l) => l.payment_day && Number(l.monthly_payment) > 0).map((l) => ({ nombre: l.contact_name, importe: Number(l.monthly_payment), dia: Number(l.payment_day) })),
        sinCategoria: r.uncategorized.count,
        propuestas: propuestas.length,
        avisos: consejos.map((c) => ({ nivel: c.nivel, titulo: c.titulo })),
        restante: r.remaining,
        porDia: r.perDay,
        diasNomina: r.payday?.daysLeft ?? null,
      }) };
    }),

    intentar(fallos, "Salud", async () => {
      const d = await leerSalud(supabase, 30, userId);
      const r = construirResumen({ hoy: d.hoy, series: d.series, registros: d.registros, entrenos: d.entrenos });
      const t = r.tarjetas?.find((x) => x.id === "sueno_horas") ?? r.tarjetas?.[0] ?? null;
      return { senales: senalesSalud({ hoy, ultimoDato: r.datosDe, lineas: r.lineas, avisoMedico: r.avisoMedico }), lineas: r.lineas, azulejo: t && { nombre: t.nombre, valor: t.valor, detalle: t.detalle } };
    }),

    intentar(fallos, "Bandeja", async () => {
      const { count, error } = await supabase.from("bandeja").select("id", { count: "exact", head: true }).eq("user_id", userId).eq("estado", "nuevo");
      if (error) throw new Error(error.message);
      return { sinLeer: count ?? 0, senales: senalesBandeja(count ?? 0) };
    }),

    intentar(fallos, "Documentos", async () => {
      const { data, error } = await supabase.from("doc_fichas").select("documento_id, vencimiento").eq("user_id", userId).not("vencimiento", "is", null).lte("vencimiento", sumarDias(hoy, 29));
      if (error) throw new Error(error.message);
      const ids = (data ?? []).map((x) => x.documento_id);
      if (!ids.length) return { vencen: 0, ids, senales: [] };
      const n = await supabase.from("doc_documentos").select("id, nombre").eq("user_id", userId).in("id", ids);
      if (n.error) throw new Error(n.error.message);
      const nombre = new Map((n.data ?? []).map((x) => [x.id, x.nombre]));
      return { vencen: ids.length, ids, senales: senalesDocumentos({ hoy, docs: (data ?? []).map((x) => ({ id: x.documento_id, nombre: nombre.get(x.documento_id) ?? "Documento", vencimiento: x.vencimiento as string })) }) };
    }),

    // La fila del día: resumen, y agenda y correo que publica Antonio. Hoy no consulta Google.
    intentar(fallos, "Agenda y correo", async () => {
      const columnas = "resumen, prioridades, generado_en, origen, agenda, correos, agenda_en, correos_en";
      const fila = (cols: string) => supabase.from("resumenes_diarios").select(cols).eq("user_id", userId).eq("fecha", hoy).maybeSingle();
      let { data, error } = await fila(`${columnas}, marcas`);
      // Sin la columna «marcas» (migración sin aplicar) el día se lee igual, solo que sin lo tachado a mano.
      if (error && /marcas/.test(error.message)) ({ data, error } = await fila(columnas));
      if (error) throw new Error(error.message);
      return data as unknown as FilaDia | null;
    }),

    // Lo tachado a mano los días anteriores: si Antonio vuelve a poner la misma cosa, sale ya hecha.
    intentar(fallos, "Lo tachado otros días", () => leerTachadas(supabase, userId, hoy)),

    intentar(fallos, "Conexiones", async () => {
      const { data, error } = await supabase.from("conexiones_estado").select("id, nombre").eq("user_id", userId).eq("estado", "caida").eq("silenciada", false);
      if (error) throw new Error(error.message);
      return senalesConexiones(data ?? []);
    }),
  ]);
  const eventos: Evento[] = leerEventos(dia?.agenda);
  const correos: Correo[] = leerCorreos(dia?.correos);

  const senales = ordenar(sinRepetir([
    ...(conexiones ?? []),
    ...(elsa?.senales ?? []),
    ...(finanzas?.senales ?? []),
    ...(salud?.senales ?? []),
    ...(nuevos?.senales ?? []),
    ...(documentos?.senales ?? []),
    ...senalesAgenda(eventos, hora),
  ]));
  return {
    fecha: hoy,
    senales,
    eventos,
    correos,
    agendaEn: dia?.agenda_en ?? null,
    correosEn: dia?.correos_en ?? null,
    contexto: dia === null && fallos.includes("Agenda y correo") ? "error" : "ok",
    guardado: dia?.resumen ? { resumen: dia.resumen, prioridades: dia.prioridades, marcas: dia.marcas, generado_en: dia.generado_en, origen: dia.origen } : null,
    fallos,
    salud: salud?.lineas ?? [],
    azulejos: { salud: salud?.azulejo ?? null, finanzas: finanzas?.azulejo ?? null, elsa: elsa?.teTocan ?? null, documentos: documentos?.vencen ?? null },
    tachadas: tachadas ?? {},
    abierto: { videos: elsa?.videos ?? null, bandeja: nuevos?.sinLeer ?? null, documentos: documentos?.ids ?? null, propuestas: finanzas?.propuestas ?? null },
  };
}

