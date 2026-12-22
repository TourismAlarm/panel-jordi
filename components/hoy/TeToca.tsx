import { Suspense } from "react";
import { ChevronDown } from "lucide-react";
import { BotonEnlace, Esqueleto, ErrorCampo } from "@/components/ui";
import { Card } from "@/components/shadcn/card";
import type { Apartada, Cosa } from "@/lib/hoy/te-toca";
import { Apartadas } from "./Apartadas";
import { FilaTeToca } from "./FilaTeToca";
import { Resolver } from "./Resolver";
import { Seguro } from "./Seguro";

const A_LA_VISTA = 6;

type Props = { cosas: Cosa[]; luego: Cosa[]; apartadas: Apartada[]; preguntas: number; userId: string };

// «Te toca»: lo único que hay que mirar al abrir Hoy. Lo urgente arriba y, de lo que no lo es, unas pocas a la vista.
export function TeToca({ cosas, luego, apartadas, preguntas, userId }: Props) {
  const corte = Math.max(A_LA_VISTA, cosas.filter((c) => c.rango === 0).length);
  const fila = (c: Cosa) => (
    <FilaTeToca key={c.claves[0]} cosa={c}>
      {c.accion && (
        <Seguro aviso={<ErrorCampo>No se ha podido cargar aquí. Ábrelo en su página.</ErrorCampo>}>
          <Suspense fallback={<Esqueleto alto={96} />}>
            <Resolver cosa={c} userId={userId} />
          </Suspense>
        </Seguro>
      )}
    </FilaTeToca>
  );
  const lista = (xs: Cosa[]) => <ul className="m-0 flex list-none flex-col p-0">{xs.map(fila)}</ul>;

  return (
    <section aria-label="Te toca" className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-xl font-bold">Te toca</h2>
        {cosas.length > 0 && <p className="font-semibold tabular-nums text-muted-foreground">{cosas.length === 1 ? "1 cosa" : `${cosas.length} cosas`}</p>}
      </div>
      {preguntas > 1 && <BotonEnlace href="/responder">Responder {preguntas} preguntas seguidas</BotonEnlace>}
      {cosas.length ? (
        <Card className="py-1">
          {lista(cosas.slice(0, corte))}
          {cosas.length > corte && (
            <details className="group border-t border-border">
              <summary className="flex min-h-14 cursor-pointer items-center justify-between font-semibold">Ver {cosas.length - corte} más <ChevronDown size={22} aria-hidden className="shrink-0 text-muted-foreground transition-transform group-open:rotate-180" /></summary>
              {lista(cosas.slice(corte))}
            </details>
          )}
        </Card>
      ) : (
        <Card className="py-6 text-center">
          <p className="text-xl font-semibold">No te toca nada</p>
          <p className="text-muted-foreground">Todo lo que esperaba de ti está resuelto.</p>
        </Card>
      )}
      {luego.length > 0 && (
        <details className="group">
          <summary className="flex min-h-12 cursor-pointer items-center justify-between font-semibold text-muted-foreground">Más adelante ({luego.length}) <ChevronDown size={22} aria-hidden className="shrink-0 text-muted-foreground transition-transform group-open:rotate-180" /></summary>
          {lista(luego)}
        </details>
      )}
      <Apartadas apartadas={apartadas} />
    </section>
  );
}
