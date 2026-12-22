import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/api/bots/peticiones/route";
import { POST } from "@/app/api/bots/peticiones/[id]/route";

// Supabase falso: tablas en memoria con lo justo que usan estas dos rutas.
type F = Record<string, unknown>;
let tablas: Record<string, F[]> = {};
let fallaPreguntas = false;
function consulta(tabla: string) {
  const filtros: ((f: F) => boolean)[] = [];
  let cambio: F | null = null;
  const resultado = () => {
    if (fallaPreguntas && tabla === "preguntas") return { data: [], error: { message: "sin conexión" }, count: 0 };
    const filas = (tablas[tabla] ?? []).filter((f) => filtros.every((x) => x(f)));
    if (cambio) filas.forEach((f) => Object.assign(f, cambio));
    return { data: filas.map((f) => ({ ...f })), error: null, count: 0 };
  };
  const q = {
    select: () => q,
    order: () => q,
    limit: () => q,
    neq: () => q,
    gte: () => q,
    eq: (c: string, v: unknown) => (filtros.push((f) => f[c] === v), q),
    in: (c: string, v: unknown[]) => (filtros.push((f) => v.includes(f[c])), q),
    update: (v: F) => ((cambio = v), q),
    insert: async () => ({ error: null }),
    maybeSingle: async () => ({ data: resultado().data[0] ?? null, error: null }),
    then: (ok: (r: unknown) => unknown) => Promise.resolve(resultado()).then(ok),
  };
  return q;
}
vi.mock("@/lib/supabase/admin", () => ({ supabaseAdmin: () => ({ from: consulta }) }));

const CLAVE = "clave-de-prueba-antonio-1234567890";
const ID = "00000000-0000-0000-0000-000000000001";
const cabeceras = { authorization: `Bearer ${CLAVE}` };
const cerrar = (cuerpo: F) =>
  POST(new Request(`https://panel.test/api/bots/peticiones/${ID}`, { method: "POST", headers: cabeceras, body: JSON.stringify(cuerpo) }), { params: Promise.resolve({ id: ID }) });

beforeEach(() => {
  vi.stubEnv("BOTS_API_KEY_ANTONIO", CLAVE);
  fallaPreguntas = false;
  tablas = {
    peticiones: [{ id: ID, tipo: "corregir", video_id: "GE_044", pregunta_id: "q1", texto: "14 metros", estado: "pendiente", recogida_en: null }],
    preguntas: [
      { id: "q1", clave: "P1", texto: "¿Qué altura tiene?", respuesta: "12 metros", recogida_en: "2026-12-01T09:00:00Z" },
      { id: "q2", clave: "P2", texto: "¿Cuánto pesa?", respuesta: "4 t", recogida_en: "2026-12-01T09:00:00Z" },
    ],
  };
});
afterEach(() => vi.unstubAllEnvs());

describe("corregir una respuesta ya recogida", () => {
  it("Antonio la recibe con la pregunta y la respuesta de ahora", async () => {
    const { items } = await (await GET(new Request("https://panel.test/api/bots/peticiones", { headers: cabeceras }))).json();
    expect(items[0]).toMatchObject({ tipo: "corregir", texto: "14 metros", pregunta: { clave: "P1", texto: "¿Qué altura tiene?", respuesta_actual: "12 metros" } });
    expect(items[0]).not.toHaveProperty("pregunta_id");
  });
  it("hecha: cambia solo esa respuesta", async () => {
    expect((await cerrar({ estado: "hecha" })).status).toBe(200);
    expect(tablas.preguntas.map((q) => q.respuesta)).toEqual(["14 metros", "4 t"]);
    expect(tablas.preguntas[0].recogida_en).toBeTruthy();
  });
  it("si falla al cambiar la respuesta, la petición sigue abierta y repetir la llamada lo arregla", async () => {
    fallaPreguntas = true;
    expect((await cerrar({ estado: "hecha" })).status).toBe(500);
    expect(tablas.peticiones[0]).toMatchObject({ estado: "procesando" });
    fallaPreguntas = false;
    expect((await cerrar({ estado: "hecha" })).status).toBe(200);
    expect(tablas.peticiones[0]).toMatchObject({ estado: "hecha" });
    expect(tablas.preguntas[0].respuesta).toBe("14 metros");
  });
  it("en marcha o fallida: la respuesta sigue como estaba", async () => {
    expect((await cerrar({ estado: "procesando" })).status).toBe(200);
    expect((await cerrar({ estado: "fallida", error: "el vídeo ya está publicado" })).status).toBe(200);
    expect(tablas.preguntas[0].respuesta).toBe("12 metros");
  });
});
