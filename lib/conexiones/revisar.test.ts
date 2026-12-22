import { beforeEach, describe, expect, it, vi } from "vitest";
import { evaluar, type FilaEstado } from "./estado";

// Tabla falsa en memoria: el upsert por id no toca lo que no viene, como en Postgres.
let filas: (Partial<FilaEstado> & { id: string })[] = [];
let garmin = "2026-12-01";
let configurado = true;
const enviar = vi.fn(async (..._a: unknown[]) => ({}));
const vacia = { estado: "ok", desde: null, revisado_en: null, avisada: "ok", silenciada: false, ultimo_ok: null, ultimo_fallo: null, ultimo_fallo_en: null };

vi.mock("@/lib/resend", () => ({ correoConfigurado: () => configurado, enviarCorreo: (...a: unknown[]) => enviar(...a) }));
vi.mock("./leer", () => ({
  leerConexiones: async () => {
    const copia = filas.map((f) => ({ ...vacia, ...f })) as FilaEstado[];
    const conexiones = evaluar({ ahora: Date.parse("2026-12-10T12:20:00Z"), configurado: { antonio: true, editor: true, avisos: true, correo: configurado }, antonio: undefined, editor: undefined, colaEditor: undefined, pc: undefined, garmin, bancos: [], fallosAvisos: undefined, filas: copia });
    return { conexiones, filas: copia, fallos: [], revisado: null, bancosLeidos: true };
  },
}));
vi.mock("@/lib/supabase/admin", () => ({
  supabaseAdmin: () => ({
    from: () => {
      const cambiar = (f: (ids: string[]) => void) => ({ eq: () => ({ in: async (_: string, ids: string[]) => (f(ids), { error: null }) }) });
      return {
        upsert: async (entrada: { id: string } | { id: string }[]) => {
          for (const x of [entrada].flat()) {
            const previa = filas.find((f) => f.id === x.id);
            if (previa) Object.assign(previa, x);
            else filas.push({ ...x });
          }
          return { error: null };
        },
        update: (x: object) => cambiar((ids) => filas.filter((f) => ids.includes(f.id)).forEach((f) => Object.assign(f, x))),
        delete: () => cambiar((ids) => (filas = filas.filter((f) => !ids.includes(f.id)))),
      };
    },
  }),
}));

const { revisarConexiones } = await import("./revisar");

beforeEach(() => {
  filas = [];
  garmin = "2026-12-01";
  configurado = true;
  enviar.mockReset().mockResolvedValue({});
});

describe("la comprobación de cada hora", () => {
  it("un correo al caer, silencio mientras sigue caída y otro al volver", async () => {
    expect(await revisarConexiones("jordi")).toMatchObject({ caen: ["garmin"], correo: "enviado" });
    expect(await revisarConexiones("jordi")).toMatchObject({ caen: [], correo: "nada" });
    garmin = "2026-12-10";
    expect(await revisarConexiones("jordi")).toMatchObject({ vuelven: ["garmin"], correo: "enviado" });
    expect(await revisarConexiones("jordi")).toMatchObject({ correo: "nada" });
    expect(enviar.mock.calls.map((c) => (c[0] as { asunto: string }).asunto)).toEqual(["Ha caído: Garmin", "Vuelve a ir: Garmin"]);
  });
  it("si el correo no sale, queda apuntado y se reintenta en la siguiente", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    enviar.mockRejectedValueOnce(new Error("Resend: clave no válida"));
    expect((await revisarConexiones("jordi")).correo).toBe("fallo");
    expect(filas.find((f) => f.id === "correo")?.ultimo_fallo).toBe("Resend: clave no válida");
    expect((await revisarConexiones("jordi")).correo).toBe("enviado");
  });
  it("sin clave de Resend guarda el estado, y al ponerla cuenta lo que sigue caído", async () => {
    configurado = false;
    expect((await revisarConexiones("jordi")).correo).toBe("sin_configurar");
    expect(filas.find((f) => f.id === "garmin")).toMatchObject({ estado: "caida" });
    configurado = true;
    expect((await revisarConexiones("jordi")).correo).toBe("enviado");
  });
  it("guarda desde cuándo está caída y olvida los bancos que ya no están", async () => {
    filas = [{ id: "banco:viejo", estado: "caida", avisada: "caida" }];
    await revisarConexiones("jordi");
    const desde = filas.find((f) => f.id === "garmin")?.desde;
    await revisarConexiones("jordi");
    expect(filas.find((f) => f.id === "garmin")?.desde).toBe(desde);
    expect(filas.some((f) => f.id === "banco:viejo")).toBe(false);
  });
});
