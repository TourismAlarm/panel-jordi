import type { Metadata } from "next";
import { Seguidas } from "@/components/preguntas/Seguidas";
import { Pantalla } from "@/components/ui";
import { preguntasPorResponder } from "@/lib/hoy/preguntas";

export const metadata: Metadata = { title: "Responder" };

// Todas las preguntas abiertas de los guiones, una detrás de otra. Las de un vídeo aplazado o descartado en Hoy no salen.
export default async function Responder() {
  return (
    <Pantalla titulo="Responder" volver={{ href: "/", texto: "Hoy" }} accion={false}>
      <Seguidas preguntas={await preguntasPorResponder()} />
    </Pantalla>
  );
}
