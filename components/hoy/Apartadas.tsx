"use client";

import { useState, useTransition } from "react";
import { ChevronDown } from "lucide-react";
import { Boton, ErrorCampo } from "@/components/ui";
import { formatearDiaCorto } from "@/lib/fechas";
import { recuperarCosa } from "@/lib/hoy/acciones";
import type { Apartada } from "@/lib/hoy/te-toca";

const MOTIVO = { hecha: "Hecho", no: "No lo harás" };

// Lo que has aplazado, descartado o dado por hecho. Se puede volver a poner en la lista.
export function Apartadas({ apartadas }: { apartadas: Apartada[] }) {
  const [guardando, empezar] = useTransition();
  const [fallo, setFallo] = useState(false);
  if (!apartadas.length) return null;
  return (
    <details className="group">
      <summary className="flex min-h-12 cursor-pointer items-center justify-between font-semibold text-muted-foreground">Hecho, aplazado o descartado ({apartadas.length}) <ChevronDown size={22} aria-hidden className="shrink-0 text-muted-foreground transition-transform group-open:rotate-180" /></summary>
      {fallo && <ErrorCampo>No se ha podido guardar. Prueba otra vez.</ErrorCampo>}
      <ul className="m-0 flex list-none flex-col p-0">
        {apartadas.map((a) => (
          <li key={[...a.claves, ...a.marcas].join("|")} className="flex items-center gap-3 border-t border-border py-3">
            <span className="min-w-0 flex-1">
              <span className="line-clamp-2 font-medium">{a.titulo}</span>
              <span className="text-sm text-muted-foreground">{a.motivo === "aplazada" ? `Vuelve el ${formatearDiaCorto(a.hasta!)}` : MOTIVO[a.motivo]}</span>
            </span>
            <Boton
              type="button"
              variante="secundario"
              compacto
              disabled={guardando}
              aria-label={`Volver a poner: ${a.titulo}`}
              onClick={() =>
                empezar(async () => {
                  // Las marcas solo hacen falta para destachar lo hecho.
                  setFallo(!(await recuperarCosa(a.claves, a.motivo === "hecha" ? a.marcas : [])));
                })
              }
            >
              Recuperar
            </Boton>
          </li>
        ))}
      </ul>
    </details>
  );
}
