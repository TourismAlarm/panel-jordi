import { afterEach, describe, expect, it, vi } from "vitest";
import { buscarEnGuia, secciones } from "./guia";

const md = ["# Doc", "intro", "## `POST /api/bots/ideas`", "```bash", "# esto no es un título", "```", "## Redes", "a", "### `POST /api/bots/redes/fotos`", "b", "## Fin", "c"].join("\n");

const consultas: { neq?: [string, unknown] } = {};
let usadas = 0;
vi.mock("@/lib/supabase/admin", () => ({
  supabaseAdmin: () => ({
    from: () => ({
      select: () => ({ eq: () => ({ neq: (c: string, v: unknown) => ((consultas.neq = [c, v]), { gte: async () => ({ count: usadas, error: null }) }) }) }),
      insert: async () => ({ error: null }),
    }),
  }),
}));

describe("la guía por secciones", () => {
  it("parte por títulos y no por el # de un bloque de código", () => {
    expect(secciones(md).map((s) => s.titulo)).toEqual(["Doc", "POST /api/bots/ideas", "Redes", "POST /api/bots/redes/fotos", "Fin"]);
  });
  it("una sección trae sus subsecciones y nada más", () => {
    expect(buscarEnGuia(md, "redes")).toBe("## Redes\na\n\n### `POST /api/bots/redes/fotos`\nb");
    expect(buscarEnGuia(md, "ideas")).toContain("# esto no es un título");
    expect(buscarEnGuia(md, "doc")).toBe("# Doc\nintro");
    expect(buscarEnGuia(md, "nada")).toBeNull();
    expect(buscarEnGuia(md, " ")).toBeNull();
  });
});

describe("GET /api/bots/guia", () => {
  const CLAVE = "clave-de-prueba-editor-1234567890";
  const pedir = async (q = "") => {
    vi.stubEnv("BOTS_API_KEY_EDITOR", CLAVE);
    const { GET } = await import("@/app/api/bots/guia/route");
    return GET(new Request(`https://panel.test/api/bots/guia${q}`, { headers: { authorization: `Bearer ${CLAVE}` } }));
  };
  afterEach(() => {
    usadas = 0;
    vi.unstubAllEnvs();
  });

  it("da la versión, las normas y el índice del contrato real", async () => {
    const r = await pedir();
    expect(r.status).toBe(200);
    const j = await r.json();
    expect(j.version).toMatch(/^[0-9a-f]{10}$/);
    expect(j.normas).toContain("El arnés");
    expect(j.indice).toContain("POST /api/bots/publicaciones");
  });
  it("una sección, el contrato entero o un 404", async () => {
    expect((await (await pedir("?seccion=publicaciones")).json()).contrato).toContain("Publicar cierra el vídeo");
    expect((await (await pedir("?todo=1")).json()).contrato).toContain("# Bots de vida");
    expect((await pedir("?seccion=inventada")).status).toBe(404);
  });
  it("al pasarse del límite dice qué hacer, y lo ya rechazado no cuenta", async () => {
    usadas = 60;
    const r = await pedir();
    expect(r.status).toBe(429);
    expect((await r.json()).detalle[0]).toContain("/api/bots/videos?todos=1");
    expect(consultas.neq).toEqual(["estado", 429]);
  });
});
