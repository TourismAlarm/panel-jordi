import { afterEach, expect, it, vi } from "vitest";

// GET /api/bots/videos?todos=1: junta vídeos, preguntas y publicaciones, también pasadas las 1000 filas que da Supabase de una vez.
const tablas: Record<string, Record<string, unknown>[]> = {
  videos: [{ id: "GE_001", titulo: "Llama al 612345678", estado: "publicado" }, { id: "GE_002", titulo: null, estado: "montando" }],
  preguntas: [...Array.from({ length: 1000 }, () => ({ video_id: "GE_001", respondida_en: null })), { video_id: "GE_002", respondida_en: "2026-12-01" }],
  publicaciones: [{ video_id: "GE_001", red: "tiktok", estado: "publicado", fecha: "2026-12-02" }],
};
const consulta = (tabla: string) => {
  const q = {
    select: () => q, eq: () => q, neq: () => q, is: () => q, order: () => q,
    gte: async () => ({ count: 0, error: null }),
    range: async (d: number, h: number) => ({ data: tablas[tabla].slice(d, h + 1), error: null }),
    insert: async () => ({ error: null }),
  };
  return q;
};
vi.mock("@/lib/supabase/admin", () => ({ supabaseAdmin: () => ({ from: consulta }) }));
afterEach(() => vi.unstubAllEnvs());

it("trae todos los vídeos con sus preguntas y sus redes, y el título sin datos de clientes", async () => {
  vi.stubEnv("BOTS_API_KEY_ANTONIO", "clave-de-prueba-antonio-1234567890");
  const { GET } = await import("@/app/api/bots/videos/route");
  const r = await GET(new Request("https://panel.test/api/bots/videos?todos=1", { headers: { authorization: "Bearer clave-de-prueba-antonio-1234567890" } }));
  const { items } = await r.json();
  expect(items).toHaveLength(2);
  expect(items[0]).toMatchObject({ preguntas_sin_contestar: 1000, respuestas_sin_recoger: 0, publicaciones: [{ red: "tiktok", estado: "publicado", fecha: "2026-12-02" }] });
  expect(items[0].titulo).not.toContain("612345678");
  expect(items[1]).toMatchObject({ titulo: null, preguntas_sin_contestar: 0, respuestas_sin_recoger: 1, publicaciones: [] });
});
