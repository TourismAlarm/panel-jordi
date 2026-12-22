"use client";

import { useEffect, useState } from "react";
import { borrarBorrador, guardarBorrador, leerBorrador } from "@/lib/borrador";

// El texto de una caja que no se pierde si cierras la app. enviado: lo último que se guardó de verdad.
// resultado: el de la acción del formulario; cuando sale bien, el borrador ya no hace falta.
export function useBorrador(clave: string, enviado: string, resultado: { ok?: boolean } | null) {
  const [texto, setTexto] = useState(enviado);

  // En este orden: primero se borra lo que se acaba de enviar y después se recupera lo que quede.
  useEffect(() => {
    if (resultado?.ok) borrarBorrador(clave);
  }, [clave, resultado]);
  useEffect(() => {
    setTexto(leerBorrador(clave) ?? enviado);
  }, [clave, enviado]);

  const escribir = (valor: string) => {
    setTexto(valor);
    guardarBorrador(clave, valor, enviado);
  };
  return [texto, escribir] as const;
}
