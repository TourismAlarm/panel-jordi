import type { Metadata } from "next";
import Link from "next/link";
import { ChevronDown, ChevronRight } from "lucide-react";
import { Azulejos } from "@/components/hoy/Azulejos";
import { BotonResumen } from "@/components/hoy/BotonResumen";
import { ListaSenales } from "@/components/hoy/ListaSenales";
import { TeToca } from "@/components/hoy/TeToca";
import { Card } from "@/components/shadcn/card";
import { supabaseServidor } from "@/lib/supabase/server";
import { formatearFechaHora } from "@/lib/fechas";
import { estadoBloque } from "@/lib/hoy/contexto";
import { leerDecisiones } from "@/lib/hoy/decisiones";
import { preguntasPorResponder } from "@/lib/hoy/preguntas";
import { estadoCosas, leerPrioridades } from "@/lib/hoy/prioridades";
import { reunirHoy } from "@/lib/hoy/reunir";
import { juntar, pideAlgo } from "@/lib/hoy/te-toca";
import { hoyLargo } from "@/lib/formato";

export const metadata: Metadata = { title: "Hoy" };

const hora = (iso: string) => new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));

export default async function Hoy() {
  const supabase = await supabaseServidor();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub as string;
  const fallos: string[] = [];
  const apuntar = (que: string) => (e: Error) => {
    console.error(`Hoy · ${que}:`, e.message);
    fallos.push(que);
    return null;
  };
  const [foto, decisiones, preguntas, tareas, cerradas] = await Promise.all([
    reunirHoy(supabase, userId),
    leerDecisiones(supabase, userId).catch(apuntar("Lo que has aplazado")),
    preguntasPorResponder().catch(apuntar("Preguntas")),
    supabase.from("arnes_tareas").select("id, titulo, falta, enlace, estado").eq("user_id", userId).in("estado", ["en_curso", "esperando_agente", "esperando_jordi"]).order("actualizado_en"),
    supabase.from("arnes_tareas").select("id, titulo").eq("user_id", userId).in("estado", ["hecha", "cancelada"]).gte("cerrada_en", new Date(Date.now() - 14 * 86_400_000).toISOString()).limit(200),
  ]);
  if (tareas.error || cerradas.error) fallos.push("Tareas de Antonio");

  const guardado = foto.guardado;
  const agenda = foto.eventos.map((e) => ({ titulo: e.titulo, hora: e.todoElDia || !e.inicio ? "Todo el día" : hora(e.inicio), lugar: e.lugar, calendario: e.calendario }));
  const estadoAgenda = foto.contexto === "error" ? "error" : estadoBloque(foto.agendaEn, agenda);
  const estadoCorreo = foto.contexto === "error" ? "error" : estadoBloque(foto.correosEn, foto.correos);
  // Todo lo que espera algo de ti, en una sola lista. Lo demás (cuotas, ritmo de gasto, sueño) solo informa y va debajo.
  const prioridades = estadoCosas(leerPrioridades(guardado?.prioridades), guardado?.marcas, foto.abierto, { fecha: foto.fecha, tachadas: foto.tachadas });
  const abiertas = tareas.data ?? [];
  const { cosas, luego, apartadas } = juntar({ hoy: foto.fecha, senales: foto.senales, prioridades, tareas: abiertas.filter((t) => t.estado === "esperando_jordi"), cerradas: cerradas.data ?? [], decisiones: decisiones ?? [] });
  const informan = foto.senales.filter((s) => !pideAlgo(s) && s.modulo !== "agenda");
  const urgentes = informan.filter((s) => s.nivel === "urgente");
  const ojo = informan.filter((s) => s.nivel === "hoy");
  const saber = informan.filter((s) => s.nivel === "saber");
  const actualizado = (en: string | null) => (en ? <p className="text-sm text-muted-foreground">Actualizado el {formatearFechaHora(en)}</p> : null);

  const horaMadrid = Number(new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid", hour: "numeric", hour12: false }).format(new Date()));
  const saludo = horaMadrid < 6 ? "Buenas noches" : horaMadrid < 14 ? "Buenos días" : horaMadrid < 21 ? "Buenas tardes" : "Buenas noches";

  // Lo que Antonio tiene entre manos, para la franja que lleva a /antonio. Si no se puede leer, la franja sale igual, sin cifras.
  const enCurso = tareas.error ? null : abiertas.length;
  const teEsperan = abiertas.filter((t) => t.estado === "esperando_jordi").length;
  const cuentaCosas = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;
  const lineaAntonio = [
    enCurso === null ? null : enCurso === 0 ? "Nada a medias" : cuentaCosas(enCurso, "tarea a medias", "tareas a medias"),
    teEsperan > 0 ? cuentaCosas(teEsperan, "te espera a ti", "te esperan a ti") : null,
  ].filter(Boolean).join(" · ");

  return (
    <main className="mx-auto flex max-w-[var(--ancho)] flex-col gap-5 px-4 py-5">
      <header>
        <p className="font-semibold text-muted-foreground">{hoyLargo()}</p>
        <h1 className="text-3xl font-bold">{saludo}</h1>
      </header>

      {[...foto.fallos, ...fallos].length > 0 && (
        <p role="alert" className="rounded-md border border-destructive/50 px-4 py-3 font-semibold text-destructive">
          No se ha podido leer: {[...foto.fallos, ...fallos].join(", ")}. El resto está al día.
        </p>
      )}

      <TeToca cosas={cosas} luego={luego} apartadas={apartadas} preguntas={preguntas?.length ?? 0} userId={userId} />

      <ListaSenales titulo="Urgente" senales={urgentes} urgente />
      <ListaSenales titulo="Tenlo en cuenta" senales={ojo} plegable />

      <section className="flex flex-col gap-2" aria-label="Agenda de hoy">
        <h2 className="text-xl font-bold">Agenda</h2>
        {estadoAgenda === "lista" ? (
          <Card className="py-4">
            <ol className="m-0 flex list-none flex-col p-0">
              {agenda.map((e, i) => (
                <li key={i} className="grid grid-cols-[4.5rem_1rem_1fr] gap-x-3">
                  <p className={e.hora.includes(":") ? "pt-0.5 text-right font-bold tabular-nums" : "pt-1 text-right text-sm font-bold leading-tight"}>{e.hora}</p>
                  <span className="relative" aria-hidden>
                    {i < agenda.length - 1 && <span className="absolute bottom-0 left-1/2 top-3 w-0.5 -translate-x-1/2 bg-border" />}
                    <span className="absolute left-1/2 top-2 size-3 -translate-x-1/2 rounded-full bg-foreground" />
                  </span>
                  <div className={i < agenda.length - 1 ? "min-w-0 pb-5" : "min-w-0"}>
                    <p className="text-lg font-semibold leading-snug">{e.titulo}</p>
                    {(e.lugar || e.calendario) && <p className="text-muted-foreground">{[e.lugar, e.calendario].filter(Boolean).join(" · ")}</p>}
                  </div>
                </li>
              ))}
            </ol>
          </Card>
        ) : (
          <p className="text-muted-foreground">
            {estadoAgenda === "error" ? "Agenda no disponible: no se ha podido leer." : estadoAgenda === "vacio" ? "No hay citas para este día." : "Agenda todavía no disponible."}
          </p>
        )}
        {actualizado(foto.agendaEn)}
      </section>

      <section className="flex flex-col gap-2" aria-label="Selección de correo">
        <h2 className="text-xl font-bold">Selección de correo</h2>
        {estadoCorreo === "lista" ? (
          <Card className="flex flex-col divide-y divide-border py-1">
            {foto.correos.map((c, i) => (
              <div key={i} className="py-3">
                <p className="text-sm font-semibold text-muted-foreground">{c.de}</p>
                <p className="text-lg font-semibold leading-snug">{c.asunto}</p>
                {c.resumen && <p className="text-muted-foreground">{c.resumen}</p>}
              </div>
            ))}
          </Card>
        ) : (
          <p className="text-muted-foreground">
            {estadoCorreo === "error" ? "Correo no disponible: no se ha podido leer." : estadoCorreo === "vacio" ? "No hay correos en la selección." : "Selección de correo todavía no disponible."}
          </p>
        )}
        {actualizado(foto.correosEn)}
      </section>

      <details className="group">
        <summary className="flex min-h-12 cursor-pointer items-center justify-between text-xl font-bold">Cómo va lo demás <ChevronDown size={22} aria-hidden className="shrink-0 text-muted-foreground transition-transform group-open:rotate-180" /></summary>
        <div className="flex flex-col gap-5 pt-3">
          {guardado && (
            <section className="flex flex-col gap-2" aria-label="Resumen de Antonio">
              <h2 className="text-xl font-bold">Resumen de Antonio</h2>
              <p className="leading-relaxed">{guardado.resumen}</p>
              {guardado.generado_en && <p className="text-sm text-muted-foreground">Preparado el {formatearFechaHora(guardado.generado_en)}</p>}
            </section>
          )}

          {foto.azulejos && <Azulejos datos={foto.azulejos} />}

          <Link href="/antonio" className="flex min-h-16 items-center gap-3 rounded-lg border border-border bg-card px-4 py-3 text-inherit no-underline active:scale-[0.99]">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-muted text-lg font-bold" aria-hidden>A</span>
            <span className="min-w-0 flex-1">
              <span className="block text-lg font-semibold leading-snug">Antonio</span>
              <span className="block text-muted-foreground">{lineaAntonio || "Lo que tiene a medias y lo que te toca"}</span>
            </span>
            <ChevronRight className="shrink-0 text-muted-foreground" size={22} aria-hidden />
          </Link>

          <ListaSenales titulo="Para saber" senales={saber} plegable abiertas={4} />

          <BotonResumen />
        </div>
      </details>
    </main>
  );
}
