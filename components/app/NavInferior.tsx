"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu } from "lucide-react";
import { MODULOS, moduloActivo } from "@/config/modulos";
import { cn } from "@/lib/utils";

const BARRA = [...MODULOS.filter((m) => m.barra), { id: "mas", nombre: "Más", href: "/mas", icono: Menu }];

// Cuatro sitios: los del día a día y «Más», que lleva al resto (y dice si hay algo nuevo en la Bandeja).
export function NavInferior({ nuevos }: { nuevos: number }) {
  const ruta = usePathname();
  const modulo = moduloActivo(ruta)?.id;
  const activo = BARRA.some((m) => m.id === modulo) ? modulo : ruta === "/responder" ? "hoy" : "mas";
  return (
    <nav
      aria-label="Módulos"
      className="fixed inset-x-0 bottom-0 z-30 flex border-t border-border bg-card/95 px-1 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
    >
      {BARRA.map((m) => {
        const Icono = m.icono;
        const on = activo === m.id;
        const aviso = m.id === "mas" && nuevos > 0;
        return (
          <Link
            key={m.id}
            href={m.href}
            aria-current={on ? "page" : undefined}
            aria-label={aviso ? `${m.nombre}, ${nuevos} sin leer en la Bandeja` : undefined}
            className={cn(
              "flex h-[var(--alto-pestanas)] flex-1 flex-col items-center justify-center gap-1 rounded-md text-xs font-semibold active:scale-95",
              on ? "text-foreground" : "text-muted-foreground",
            )}
          >
            <span className={cn("relative flex h-8 w-14 items-center justify-center rounded-full", on && "bg-muted")}>
              <Icono size={24} strokeWidth={on ? 2.6 : 2} />
              {aviso && <span className="absolute right-1 top-0 min-w-5 rounded-full bg-primary px-1 text-center text-xs font-bold leading-5 text-primary-foreground">{nuevos > 9 ? "9+" : nuevos}</span>}
            </span>
            {m.nombre}
          </Link>
        );
      })}
    </nav>
  );
}
