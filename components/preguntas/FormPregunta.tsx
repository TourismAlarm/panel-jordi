"use client";

import { useActionState } from "react";
import { AreaTexto, Aviso, BotonEnviar, ErrorCampo, Etiqueta, Tarjeta } from "@/components/ui";
import { useBorrador } from "@/hooks/usar-borrador";
import { responder } from "@/lib/acciones";
import { claveBorrador } from "@/lib/borrador";
import { estadoPregunta, fasePregunta } from "@/lib/estados";
import type { Pregunta } from "@/lib/datos/preguntas";
import s from "./FormPregunta.module.css";

type P = Pick<Pregunta, "id" | "clave" | "texto" | "respuesta" | "respondida_en" | "recogida_en">;

// Una pregunta del guionista con su caja para contestar (o la respuesta, si ya está recogida). quien: quién la recoge.
// Lo que escribes y no envías se queda guardado en el móvil.
export function FormPregunta({ videoId, p, quien = "Antonio" }: { videoId: string; p: P; quien?: string }) {
  const [estado, accion] = useActionState(responder, null);
  const [texto, escribir] = useBorrador(claveBorrador(p.id, p.texto), p.respuesta ?? "", estado);
  const fase = fasePregunta(p);
  const e = estadoPregunta(p, quien);

  return (
    <Tarjeta tono={fase === "pendiente" ? "ojo" : undefined}>
      <p className={s.pregunta}>
        <span className="codigo">{p.clave}</span> {p.texto}
      </p>
      <Etiqueta tono={e.tono}>{e.texto}</Etiqueta>

      {fase === "recogida" ? (
        <p className={s.respuesta}>{p.respuesta}</p>
      ) : (
        <form action={accion} className={s.form}>
          <input type="hidden" name="id" value={p.id} />
          <input type="hidden" name="video_id" value={videoId} />
          <AreaTexto
            name="respuesta"
            value={texto}
            onChange={(ev) => escribir(ev.target.value)}
            placeholder="Tu respuesta…"
            aria-label={`Respuesta a ${p.clave}`}
          />
          {estado?.error && <ErrorCampo>{estado.error}</ErrorCampo>}
          {estado?.ok && <Aviso tono="bien">Guardada. Pendiente de que la recoja {quien}.</Aviso>}
          <BotonEnviar texto={fase === "enviada" ? "Cambiar respuesta" : "Enviar"} />
        </form>
      )}
    </Tarjeta>
  );
}
