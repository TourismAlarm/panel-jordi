import { Client, StreamableHTTPClientTransport } from "@modelcontextprotocol/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET, POST } from "@/app/api/bots/mcp/route";

// Un cliente MCP de verdad contra la ruta, sin red: lo que haría Grok Bot. Supabase es falso y guarda lo que se escribe.
const escrito: { tabla: string; fila: Record<string, unknown> }[] = [];
let error: { code: string; message: string } | null = null;
vi.mock("@/lib/supabase/admin", () => ({
  supabaseAdmin: () => ({
    from: (tabla: string) => {
      const consulta: Record<string, unknown> = {};
      for (const m of ["select", "eq", "neq", "gte", "order", "limit", "single", "in", "is", "not", "range"]) consulta[m] = () => consulta;
      consulta.insert = (fila: Record<string, unknown>) => (escrito.push({ tabla, fila }), consulta);
      consulta.then = (ok: (r: unknown) => unknown) => Promise.resolve({ data: tabla === "ideas" || tabla === "actividad_bots" ? { id: "id-1" } : [], count: 0, error: tabla === "ideas" ? error : null }).then(ok);
      return consulta;
    },
  }),
}));

const CLAVE = "clave-de-prueba-ideas-1234567890";
const URL_MCP = "https://panel.test/api/bots/mcp";

async function conectar(clave: string, modo: "auto" | "legacy" = "auto") {
  const cliente = new Client({ name: "prueba", version: "1" }, { versionNegotiation: { mode: modo } });
  const fetch = async (url: string | URL, init?: RequestInit) => {
    const r = new Request(url, init);
    return r.method === "POST" ? POST(r) : GET(r);
  };
  await cliente.connect(new StreamableHTTPClientTransport(new URL(URL_MCP), { fetch, requestInit: { headers: { authorization: `Bearer ${clave}` } } }));
  return cliente;
}
const texto = (r: unknown) => JSON.parse((r as { content: { text: string }[] }).content[0].text);

beforeEach(() => {
  escrito.length = 0;
  error = null;
  vi.stubEnv("BOTS_API_KEY_IDEAS", CLAVE);
  vi.stubEnv("BOTS_API_KEY_EDITOR", "clave-de-prueba-editor-123456789");
  vi.stubEnv("BOTS_API_KEY_ANTONIO", "");
});
afterEach(() => vi.unstubAllEnvs());

describe("servidor MCP", () => {
  it("sin clave o con clave mala: 401", async () => {
    expect((await POST(new Request(URL_MCP, { method: "POST" }))).status).toBe(401);
    await expect(conectar("otra-clave-cualquiera-123456")).rejects.toThrow();
  });

  it.each(["auto", "legacy"] as const)("un agente entra y ve sus herramientas y cómo usarlas (%s)", async (modo) => {
    const c = await conectar(CLAVE, modo);
    expect(c.getInstructions()).toContain("Entras como Ideas ELSA");
    const { tools } = await c.listTools();
    expect(tools.map((t) => t.name)).toEqual(["que_hay_pendiente", "ver_videos", "proponer_idea", "preguntar_a_jordi", "ver_respuestas", "informar"]);
    expect(tools.find((t) => t.name === "proponer_idea")?.inputSchema.required).toEqual(["titulo", "gancho"]);
  });

  it("cada clave ve solo lo que puede hacer", async () => {
    expect((await (await conectar("clave-de-prueba-editor-123456789")).listTools()).tools).toEqual([]);
  });

  it("proponer: guarda la idea con su firma y la llamada queda apuntada como MCP", async () => {
    const r = await (await conectar(CLAVE)).callTool({ name: "proponer_idea", arguments: { titulo: "Grúa de noche", gancho: "¿Qué pasa a las 3?" } });
    expect(texto(r)).toEqual({ ok: true, id: "id-1" });
    expect(escrito.find((e) => e.tabla === "ideas")?.fila).toMatchObject({ titulo: "Grúa de noche", fuente_bot: "ideas" });
    expect(escrito.find((e) => e.tabla === "bots_llamadas")?.fila).toMatchObject({ bot: "ideas", ruta: "/api/bots/mcp/ideas", estado: 201 });
  });

  it("datos de clientes: no se guarda y el agente sabe por qué", async () => {
    const r = await (await conectar(CLAVE)).callTool({ name: "proponer_idea", arguments: { titulo: "Llama al 612 345 678", gancho: "x" } });
    expect(r.isError).toBe(true);
    expect(texto(r).error).toBe("lleva datos de clientes");
    expect(escrito.some((e) => e.tabla === "ideas")).toBe(false);
  });

  it("un título repetido vuelve como error, no como éxito", async () => {
    error = { code: "23505", message: "duplicado" };
    const r = await (await conectar(CLAVE)).callTool({ name: "proponer_idea", arguments: { titulo: "Repetida", gancho: "x" } });
    expect(r.isError).toBe(true);
    expect(texto(r).error).toContain("ya hay una idea");
  });

  it("informar pone la hora sola", async () => {
    await (await conectar(CLAVE)).callTool({ name: "informar", arguments: { tarea: "Buscar ideas", resultado: "ok" } });
    expect(escrito.find((e) => e.tabla === "actividad_bots")?.fila).toMatchObject({ bot: "ideas", tarea: "Buscar ideas", inicio: expect.any(String) });
  });
});
