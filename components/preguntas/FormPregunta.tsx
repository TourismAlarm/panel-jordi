"use client";

import { useActionState } from "react";
import { AreaTexto, Aviso, BotonEnviar, ErrorCampo, Etiqueta, Tarjeta } from "@/components/ui";
import { useBorrador } from "@/hooks/usar-borrador";
import { responder } from "@/lib/acciones";
import { claveBorrador } from "@/lib/borrador";
import type { Peticion } from "@/lib/datos/peticiones";
import { estadoPregunta, fasePregunta } from "@/lib/estados";
import type { Pregunta } from "@/lib/datos/preguntas";
import { NO_SE, separarOpciones, TEXTO_NO_SE, textoRespuesta } from "@/lib/respuestas";
import { CorregirRespuesta } from "./CorregirRespuesta";
import s from "./FormPregunta.module.css";

type P = Pick<Pregunta, "id" | "clave" | "texto" | "respuesta" | "respondida_en" | "recogida_en">;

// Una pregunta del guionista: botones de un toque si trae opciones, «No lo sé» siempre, y la caja para escribir
// (o la respuesta, si ya está recogida, con «Corregir» si se puede). correccion: la última que pediste. quien: quién la recoge. Lo que escribes y no envías se queda guardado en el móvil.
type Props = { videoId: string; p: P; quien?: string; corregible?: boolean; correccion?: Peticion };

export function FormPregunta({ videoId, p, quien = "Antonio", corregible, correccion }: Props) {
  const [estado, accion] = useActionState(responder, null);
  const { pregunta, opciones } = separarOpciones(p.texto);
  const [texto, escribir] = useBorrador(claveBorrador(p.id, p.texto), p.respuesta === NO_SE ? "" : (p.respuesta ?? ""), estado);
  const fase = fasePregunta(p);
  const e = estadoPregunta(p, quien);

  const ids = (
    <>
      <input type="hidden" name="id" value={p.id} />
      <input type="hidden" name="video_id" value={videoId} />
    </>
  );
  const unToque = (respuesta: string, etiqueta: string) => (
    <form key={respuesta} action={accion}>
      {ids}
      <input type="hidden" name="respuesta" value={respuesta} />
      <BotonEnviar texto={p.respuesta === respuesta ? `✓ ${etiqueta}` : etiqueta} variante="secundario" compacto />
    </form>
  );

  return (
    <Tarjeta tono={fase === "pendiente" ? "ojo" : undefined}>
      <p className={s.pregunta}>
        <span className="codigo">{p.clave}</span> {pregunta}
      </p>
      <Etiqueta tono={e.tono}>{e.texto}</Etiqueta>

      {fase === "recogida" ? (
        <>
          <p className={s.respuesta}>{textoRespuesta(p.respuesta)}</p>
          {corregible && <CorregirRespuesta p={p} correccion={correccion} />}
        </>
      ) : (
        <>
          <div className={s.toques}>
            {opciones.map((o) => unToque(o, o))}
            {unToque(NO_SE, TEXTO_NO_SE)}
          </div>
          <form action={accion} className={s.form}>
            {ids}
            <AreaTexto
              name="respuesta"
              value={texto}
              onChange={(ev) => escribir(ev.target.value)}
              placeholder={opciones.length ? "O escríbelo…" : "Tu respuesta…"}
              aria-label={`Respuesta a ${p.clave}`}
            />
            {estado?.error && <ErrorCampo>{estado.error}</ErrorCampo>}
            {estado?.ok && <Aviso tono="bien">Guardada. Pendiente de que la recoja {quien}.</Aviso>}
            <BotonEnviar texto={fase === "enviada" ? "Cambiar respuesta" : "Enviar"} />
          </form>
        </>
      )}
    </Tarjeta>
  );
}
