"use client";

import { useState, useTransition } from "react";
import { Boton } from "@/components/ui";
import { probarCorreo, silenciar, type Resultado } from "@/lib/conexiones/acciones";

function BotonAccion({ texto, haciendo, accion, etiqueta }: { texto: string; haciendo: string; accion: () => Promise<Resultado>; etiqueta?: string }) {
  const [ocupado, empezar] = useTransition();
  const [r, setR] = useState<Resultado>(null);
  const pulsar = () =>
    empezar(async () => {
      setR(await accion().catch(() => ({ ok: false, texto: "No se ha podido. Prueba otra vez." })));
    });
  return (
    <>
      <Boton type="button" variante="secundario" compacto disabled={ocupado} aria-label={etiqueta} onClick={pulsar}>
        {ocupado ? haciendo : texto}
      </Boton>
      {r?.texto && (
        <p role="status" className={`w-full text-sm font-semibold ${r.ok ? "" : "text-destructive"}`}>
          {r.texto}
        </p>
      )}
    </>
  );
}

export const ProbarCorreo = () => <BotonAccion texto="Enviar un correo de prueba" haciendo="Enviando…" accion={probarCorreo} />;

export function Silenciar({ id, nombre, silenciada }: { id: string; nombre: string; silenciada: boolean }) {
  const texto = silenciada ? "Volver a avisarme" : "No me avises de esta";
  return <BotonAccion texto={texto} etiqueta={`${texto}: ${nombre}`} haciendo="Guardando…" accion={() => silenciar(id, !silenciada)} />;
}
