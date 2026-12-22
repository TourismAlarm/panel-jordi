"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Boton, ErrorCampo } from "@/components/ui";
import type { PropuestaPendiente } from "@/lib/finanzas/propuestas";
import { formatearDiaCorto } from "@/lib/fechas";

const euros = new Intl.NumberFormat("es-ES", { style: "currency", currency: "EUR" });
const VISIBLES = 5;

// Las categorías que propone Antonio, con su sí y su no. Usa la misma ruta que Finanzas: aceptar aprende el comercio.
export function PropuestasHoy({ items }: { items: PropuestaPendiente[] }) {
  const router = useRouter();
  const [ocupado, empezar] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const decidir = (aceptar: string[], rechazar: string[]) =>
    empezar(async () => {
      setError(null);
      const res = await fetch("/api/finanzas/proposals", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ aceptar, rechazar }) }).catch(() => null);
      const cuerpo = await res?.json().catch(() => null);
      if (!res?.ok) setError("No se ha podido guardar. Prueba otra vez.");
      else if (cuerpo?.fallos?.length) setError(`No se pudo con ${cuerpo.fallos.length}: ${cuerpo.fallos[0]}`);
      router.refresh();
    });

  return (
    <div className="flex flex-col gap-3" aria-busy={ocupado}>
      <ul className="m-0 flex list-none flex-col p-0">
        {items.slice(0, VISIBLES).map((p) => (
          <li key={p.id} className="flex flex-col gap-2 border-t border-border py-3 first:border-t-0 first:pt-0">
            <p>
              <span className="font-semibold">{p.descripcion}</span>
              <span className="block text-sm text-muted-foreground">
                {formatearDiaCorto(p.fecha)} · {p.tipo === "expense" ? "−" : "+"}
                {euros.format(Math.abs(p.importe))}
              </span>
              <span className="block">¿Es <strong>{p.categoria}</strong>?</span>
            </p>
            <div className="flex gap-2">
              <Boton type="button" compacto disabled={ocupado} aria-label={`Sí, es ${p.categoria}: ${p.descripcion}`} onClick={() => decidir([p.id], [])}>Sí</Boton>
              <Boton type="button" compacto variante="secundario" disabled={ocupado} aria-label={`No es ${p.categoria}: ${p.descripcion}`} onClick={() => decidir([], [p.id])}>No</Boton>
            </div>
          </li>
        ))}
      </ul>
      {items.length > VISIBLES && <p className="text-sm text-muted-foreground">Y {items.length - VISIBLES} más: salen al decidir estas.</p>}
      {error && <ErrorCampo>{error}</ErrorCampo>}
    </div>
  );
}
