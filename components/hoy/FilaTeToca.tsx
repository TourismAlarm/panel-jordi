"use client";

import { useState, useTransition, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { Boton, BotonEnlace, ErrorCampo } from "@/components/ui";
import { decidirCosa, type QueDecide } from "@/lib/hoy/acciones";
import type { Cosa } from "@/lib/hoy/te-toca";
import { cn } from "@/lib/utils";

const ROTULO: Record<Cosa["modulo"], string> = { documentos: "Documentos", elsa: "ELSA", finanzas: "Finanzas", salud: "Salud", agenda: "Agenda", correo: "Correo", sistema: "Bandeja", antonio: "Antonio" };
const rotulo = (c: Cosa) => (c.claves[0]?.startsWith("conexion-") ? "Conexiones" : ROTULO[c.modulo]);
const COLOR: Partial<Record<Cosa["modulo"], string>> = { salud: "var(--mod-salud)", finanzas: "var(--mod-finanzas)", elsa: "var(--mod-elsa)", documentos: "var(--mod-documentos)" };

// Una cosa que te toca: al tocarla se abre y se resuelve ahí mismo (children: las preguntas, el montaje, las ideas…).
// Debajo, siempre, lo que no es resolverla: hecho, mañana, la semana que viene o no lo haré.
export function FilaTeToca({ cosa, children }: { cosa: Cosa; children?: ReactNode }) {
  const [abierta, setAbierta] = useState(false);
  const [fallo, setFallo] = useState(false);
  const [guardando, empezar] = useTransition();

  const decidir = (que: QueDecide) =>
    empezar(async () => {
      setFallo(false);
      if (!(await decidirCosa({ claves: cosa.claves, marcas: cosa.marcas, titulo: cosa.titulo, enlace: cosa.href }, que))) setFallo(true);
    });
  const boton = (que: QueDecide, texto: string) => (
    <Boton type="button" variante="secundario" compacto disabled={guardando} onClick={() => decidir(que)}>
      {texto}
    </Boton>
  );
  const externo = !!cosa.href && !cosa.href.startsWith("/");

  return (
    <li className={cn("border-t border-border first:border-t-0", guardando && "opacity-50")} aria-busy={guardando}>
      <button type="button" aria-expanded={abierta} onClick={() => setAbierta(!abierta)} className="flex min-h-16 w-full items-center gap-3 px-0 py-3 text-left">
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-2 text-sm font-bold text-muted-foreground">
            <span style={COLOR[cosa.modulo] ? { color: COLOR[cosa.modulo] } : undefined}>{rotulo(cosa)}</span>
            {cosa.rango === 0 && <span className="rounded-full bg-destructive px-2 text-xs text-white">Urgente</span>}
          </span>
          <span className={cn("block text-lg font-semibold leading-snug", !abierta && "line-clamp-2")}>{cosa.titulo}</span>
          {cosa.detalle && <span className="block text-muted-foreground">{cosa.detalle}</span>}
        </span>
        <ChevronDown size={22} aria-hidden className={cn("shrink-0 text-muted-foreground transition-transform", abierta && "rotate-180")} />
      </button>
      {abierta && (
        <div className="flex flex-col gap-4 pb-5">
          {cosa.notas.map((n) => (
            <p key={n} className="whitespace-pre-line border-l-2 border-border pl-3 text-muted-foreground">
              {n}
            </p>
          ))}
          {children}
          {cosa.href && (
            <BotonEnlace href={cosa.href} externo={externo} variante="secundario" compacto>
              {externo ? "Abrir el enlace" : cosa.video ? "Abrir la ficha" : "Abrir en su página"}
            </BotonEnlace>
          )}
          <div className="flex flex-wrap gap-2" role="group" aria-label="Ahora no">
            {cosa.puedeHecho && boton("hecha", "Hecho")}
            {boton("manana", "Mañana")}
            {boton("semana", "La semana que viene")}
            {cosa.puedeNo && boton("no", "No lo haré")}
          </div>
          {fallo && <ErrorCampo>No se ha podido guardar. Prueba otra vez.</ErrorCampo>}
        </div>
      )}
    </li>
  );
}
