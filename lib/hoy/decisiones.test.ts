import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { decisionesParaBot } from "./decisiones";

vi.mock("server-only", () => ({}));

const base = (filas: unknown[]) => {
  const q = { select: () => q, eq: () => q, order: () => q, limit: async () => ({ data: filas, error: null }) };
  return { from: () => q } as unknown as Parameters<typeof decisionesParaBot>[0];
};
const fila = (clave: string, decision: string, hasta: string | null, creado: string) => ({ clave, decision, hasta, titulo: clave, enlace: null, creado });

describe("lo que Antonio lee de «Te toca»", () => {
  beforeEach(() => void vi.useFakeTimers().setSystemTime(new Date("2026-12-22T10:00:00Z")));
  afterEach(() => void vi.useRealTimers());

  it("lo que sigue aplazado y lo decidido en los últimos 30 días, con el id de su tarea", async () => {
    const r = await decisionesParaBot(
      base([
        fila("tarea:guion-1", "no", null, "2026-12-20T10:00:00Z"),
        fila("bandeja", "aplazada", "2026-12-23", "2026-12-21T10:00:00Z"),
        fila("doc-1", "aplazada", "2026-12-22", "2026-12-21T10:00:00Z"), // ya ha vuelto
        fila("texto:llamar", "no", null, "2026-12-01T10:00:00Z"), // caducada: en el panel ya puede volver
        fila("tarea:vieja", "hecha", null, "2026-11-01T10:00:00Z"),
      ]),
      "u",
    );
    expect(r.map((d) => [d.titulo, d.decision, d.tarea_id])).toEqual([["tarea:guion-1", "no", "guion-1"], ["bandeja", "aplazada", null]]);
  });
});
