"use client";

import { useActionState, useEffect, useState } from "react";
import { AreaTexto, Boton, BotonEnviar, ErrorCampo } from "@/components/ui";
import { BotonDeshacer } from "@/components/proyectos/BotonDeshacer";
import { useBorrador } from "@/hooks/usar-borrador";
import { corregirRespuesta } from "@/lib/acciones";
import { claveBorrador } from "@/lib/borrador";
import type { Peticion } from "@/lib/datos/peticiones";
import type { Pregunta } from "@/lib/datos/preguntas";
import { estadoPeticion } from "@/lib/estados";
import { NO_SE } from "@/lib/respuestas";
import s from "./FormPregunta.module.css";

// Cambiar una respuesta que Antonio ya recogió: se le pide a él, que la cambia en el guion.
// Hasta que lo haga se sigue viendo la respuesta vieja, con la corrección debajo.
export function CorregirRespuesta({ p, correccion }: { p: Pick<Pregunta, "id" | "clave" | "texto" | "respuesta">; correccion?: Peticion }) {
  const [abierto, setAbierto] = useState(false);
  const [estado, accion] = useActionState(corregirRespuesta, null);
  const [texto, escribir] = useBorrador(claveBorrador(p.id, p.texto), p.respuesta === NO_SE ? "" : (p.respuesta ?? ""), estado);
  useEffect(() => {
    if (estado?.ok) setAbierto(false);
  }, [estado]);

  if (correccion && (correccion.estado === "pendiente" || correccion.estado === "procesando")) {
    return (
      <div className={s.correccion}>
        <span>
          <strong>Corrección:</strong> {correccion.texto}
          <br />
          <span className="suave pequeno">{estadoPeticion(correccion).texto}</span>
        </span>
        {!correccion.recogida_en && <BotonDeshacer id={correccion.id} />}
      </div>
    );
  }

  return (
    <>
      {correccion?.estado === "fallida" && (
        <ErrorCampo>
          No se pudo corregir a «{correccion.texto}». {estadoPeticion(correccion).texto}
        </ErrorCampo>
      )}
      {!abierto ? (
        <div>
          <Boton type="button" variante="secundario" compacto onClick={() => setAbierto(true)}>
            Corregir
          </Boton>
        </div>
      ) : (
        <form action={accion} className={s.form}>
          <input type="hidden" name="id" value={p.id} />
          <AreaTexto name="respuesta" value={texto} onChange={(ev) => escribir(ev.target.value)} aria-label={`Corregir la respuesta a ${p.clave}`} />
          {estado?.error && <ErrorCampo>{estado.error}</ErrorCampo>}
          <BotonEnviar texto="Enviar corrección" />
          <Boton type="button" variante="secundario" onClick={() => setAbierto(false)}>
            Cancelar
          </Boton>
        </form>
      )}
    </>
  );
}
