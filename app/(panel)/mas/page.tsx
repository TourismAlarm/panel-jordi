import type { Metadata } from "next";
import { Etiqueta, Fila, Lista, Pantalla } from "@/components/ui";
import { MODULOS, SISTEMA } from "@/config/modulos";
import { contarNuevos } from "@/lib/datos/bandeja";

export const metadata: Metadata = { title: "Más" };

// Lo que no está en la barra del móvil: los demás módulos y las páginas del sistema.
export default async function Mas() {
  const nuevos = await contarNuevos().catch(() => 0);
  return (
    <Pantalla titulo="Más" accion={false}>
      <Lista>
        {[...MODULOS.filter((m) => !m.barra), ...SISTEMA].map((m) => {
          const Icono = m.icono;
          return (
            <Fila
              key={m.id}
              href={m.href}
              inicio={<Icono size={24} aria-hidden />}
              titulo={m.nombre}
              detalle={m.descripcion}
              fin={m.id === "bandeja" && nuevos > 0 ? <Etiqueta tono="ojo">{nuevos === 1 ? "1 nuevo" : `${nuevos} nuevos`}</Etiqueta> : undefined}
            />
          );
        })}
      </Lista>
    </Pantalla>
  );
}
