import { createMcpHandler } from "mcp-handler";
import { BOTS, clavePuede, type Bot } from "@/lib/bots/catalogo";
import { identificar } from "@/lib/bots/entrada";
import { HERRAMIENTAS, INSTRUCCIONES, type Llamar } from "@/lib/mcp/herramientas";

export const maxDuration = 60;

// /api/bots/mcp — el panel como servidor MCP (Streamable HTTP, sin sesiones). El agente recibe esta dirección y su clave,
// y descubre solo qué puede hacer: cada clave ve únicamente las herramientas que le tocan.
async function servir(request: Request): Promise<Response> {
  const bot = identificar(request);
  if (!bot) return Response.json({ error: "no autorizado" }, { status: 401, headers: { "WWW-Authenticate": "Bearer" } });
  return servidor(bot, llamador(request))(request);
}
export { servir as GET, servir as POST, servir as DELETE };

// Llama a una ruta de /api/bots desde dentro, con la clave que ha venido. En el registro sale como /api/bots/mcp/<ruta>:
// así se ve qué ha entrado por MCP.
function llamador(origen: Request): Llamar {
  const clave = origen.headers.get("authorization") ?? "";
  return async (ruta, nombre, { filtros, cuerpo } = {}) => {
    const url = new URL(`/api/bots/mcp/${nombre}`, origen.url);
    for (const [k, v] of Object.entries(filtros ?? {})) url.searchParams.set(k, v);
    const r = await ruta(
      new Request(url, cuerpo === undefined ? { headers: { authorization: clave } } : { method: "POST", headers: { authorization: clave, "content-type": "application/json" }, body: JSON.stringify(cuerpo) }),
    );
    return { ok: r.ok, datos: (await r.json()) as Record<string, unknown> };
  };
}

function servidor(bot: Bot, llamar: Llamar) {
  return createMcpHandler(
    (server) => {
      for (const h of HERRAMIENTAS.filter((x) => clavePuede(bot, x.permiso))) {
        server.registerTool(
          h.nombre,
          { title: h.titulo, description: h.descripcion, inputSchema: h.entrada, annotations: { readOnlyHint: h.lee, destructiveHint: false, openWorldHint: false } },
          async (datos) => {
            const r = await h.hacer(datos as never, llamar);
            return { content: [{ type: "text", text: JSON.stringify(r.datos) }], isError: !r.ok };
          },
        );
      }
    },
    { serverInfo: { name: "panel-jordi", version: "1.0.0" }, instructions: `${INSTRUCCIONES}\nEntras como ${BOTS[bot].nombre}.`, maxSubscriptions: 0, telemetry: false },
  );
}
