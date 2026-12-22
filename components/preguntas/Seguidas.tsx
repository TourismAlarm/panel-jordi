"use client";

import { useState } from "react";
import { Boton, BotonEnlace, Vacio } from "@/components/ui";
import type { Pregunta } from "@/lib/datos/preguntas";
import { FormPregunta } from "./FormPregunta";

type Una = { p: Pregunta; videoId: string; titulo: string };

// Una pregunta detrás de otra. Al contestar, la lista llega sin ella y aparece la siguiente; «Saltar» la deja para el final.
export function Seguidas({ preguntas }: { preguntas: Una[] }) {
  const [saltadas, setSaltadas] = useState<string[]>([]);
  const actual = preguntas.find((x) => !saltadas.includes(x.p.id));

  if (!actual) {
    return (
      <Vacio titulo={preguntas.length ? "Has llegado al final" : "Todo contestado"} texto={preguntas.length ? `Te has saltado ${preguntas.length}.` : "Antonio recoge las respuestas y se las pasa al Guionista."}>
        <div className="flex flex-wrap justify-center gap-2 pt-3">
          {preguntas.length > 0 && <Boton type="button" compacto onClick={() => setSaltadas([])}>Volver a las saltadas</Boton>}
          <BotonEnlace href="/" variante="secundario" compacto>Volver a Hoy</BotonEnlace>
        </div>
      </Vacio>
    );
  }
  return (
    <div className="flex flex-col gap-4">
      <div>
        <p className="font-semibold text-muted-foreground" aria-live="polite">{preguntas.length === 1 ? "Queda 1" : `Quedan ${preguntas.length}`}</p>
        <h2 className="text-xl font-bold">{actual.titulo}</h2>
      </div>
      <FormPregunta key={actual.p.id} videoId={actual.videoId} p={actual.p} />
      <div className="flex flex-wrap gap-2">
        <Boton type="button" variante="secundario" compacto onClick={() => setSaltadas([...saltadas, actual.p.id])}>Saltar</Boton>
        <BotonEnlace href={`/elsa/videos/${actual.videoId}/guion`} variante="secundario" compacto>Ver el guion</BotonEnlace>
      </div>
    </div>
  );
}
