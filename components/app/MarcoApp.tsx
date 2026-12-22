import type { ReactNode } from "react";
import { contarNuevos } from "@/lib/datos/bandeja";
import { NavInferior } from "./NavInferior";
import { NavLateral } from "./NavLateral";
import { Buscador } from "./Buscador";
import { RegistroSW } from "./RegistroSW";

// Armazón de la app con sesión: lateral en escritorio, barra inferior en móvil.
export async function MarcoApp({ children }: { children: ReactNode }) {
  const nuevos = await contarNuevos().catch(() => 0);
  return (
    <div className="min-h-dvh md:pl-64">
      <NavLateral nuevos={nuevos} />
      {/* Tapa la franja de la hora y la batería cuando la app está instalada. */}
      <div aria-hidden className="sticky top-0 z-20 h-[env(safe-area-inset-top)] bg-background md:hidden" />
      <div className="pb-[calc(var(--alto-pestanas)+env(safe-area-inset-bottom))] md:pb-0">{children}</div>
      <NavInferior nuevos={nuevos} />
      <Buscador />
      <RegistroSW />
    </div>
  );
}
