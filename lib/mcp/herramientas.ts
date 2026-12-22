import "server-only";
import { z } from "zod";
import { POST as actividad } from "@/app/api/bots/actividad/route";
import { GET as arnes } from "@/app/api/bots/arnes/route";
import { GET as bandeja, POST as dejar } from "@/app/api/bots/bandeja/route";
import { POST as idea } from "@/app/api/bots/ideas/route";
import { GET as preguntas } from "@/app/api/bots/preguntas/route";
import { GET as videos } from "@/app/api/bots/videos/route";
import type { Permiso } from "@/lib/bots/catalogo";
import { IdeaIn } from "@/lib/bots/esquemas";

// Las herramientas del servidor MCP (/api/bots/mcp). No tienen lógica propia: cada una llama a la ruta de /api/bots que ya existe,
// con la misma clave. Así valen los mismos permisos, límite, filtro de datos de clientes y registro de llamadas.
export type Llamar = (ruta: Ruta, nombre: string, p?: { filtros?: Record<string, string>; cuerpo?: unknown }) => Promise<Respuesta>;
type Ruta = (request: Request) => Promise<Response>;
export type Respuesta = { ok: boolean; datos: Record<string, unknown> };

export type Herramienta = {
  nombre: string;
  titulo: string;
  descripcion: string;
  permiso: Permiso;
  lee: boolean; // true = no cambia nada: el agente la puede usar sin pedir permiso
  entrada: z.ZodObject;
  hacer: (datos: never, llamar: Llamar) => Promise<Respuesta>;
};

const herramienta = <E extends z.ZodObject>(h: Omit<Herramienta, "entrada" | "hacer"> & { entrada: E; hacer: (datos: z.output<E>, llamar: Llamar) => Promise<Respuesta> }) => h as unknown as Herramienta;

export const INSTRUCCIONES = `Panel de Jordi: su trabajo, sus vídeos de ELSA y lo que le espera.
Empieza siempre por que_hay_pendiente. En cada cosa, «quien» dice a quién le toca: lo de jordi no lo hagas tú; lo de claude son cambios en el código del panel.
Si sale decisiones_de_jordi, respétalo: «aplazada» no se recuerda hasta el día «hasta»; «no» es que no lo hará.
Escribe a Jordi en español, corto y sin tecnicismos. No escribas teléfonos, correos, precios, direcciones ni nombres de clientes.
Si una herramienta devuelve un error, dice qué falta. Corrígelo antes de repetir. Al acabar un trabajo, usa informar.`;

export const HERRAMIENTAS: Herramienta[] = [
  herramienta({
    nombre: "que_hay_pendiente",
    titulo: "Qué hay pendiente",
    descripcion: "Lo que tienes a medias, lo que espera y a quién le toca, y lo que el panel te ha rechazado hoy y por qué. Úsala al empezar.",
    permiso: "pendientes:leer",
    lee: true,
    entrada: z.object({}),
    async hacer(_, llamar) {
      const r = await llamar(arnes, "arnes");
      if (!r.ok) return r;
      const { tareas, por_agente, rutinas, decisiones_de_jordi, rechazos_recientes, fallos } = r.datos;
      // Los agentes sin nada pendiente no aportan: fuera.
      const conAlgo = (por_agente as { agente: string; nombre: string; pendientes: unknown[] }[]).filter((g) => g.pendientes.length).map(({ agente, nombre, pendientes }) => ({ agente, nombre, pendientes }));
      return { ok: true, datos: { tareas, por_agente: conAlgo, rutinas, decisiones_de_jordi, rechazos_recientes, fallos } };
    },
  }),
  herramienta({
    nombre: "ver_videos",
    titulo: "Ver los vídeos",
    descripcion: "Sin id: todos los vídeos de ELSA con su estado, sus preguntas y dónde se han publicado, sin guion. Con id (GE_045): ese vídeo con su guion y las respuestas de Jordi. No los pidas de uno en uno para repasarlos todos.",
    permiso: "videos:leer",
    lee: true,
    entrada: z.object({ id: z.string().regex(/^GE_\d{3,}$/, "código GE_000").optional().describe("Código del vídeo, por ejemplo GE_045") }),
    async hacer({ id }, llamar) {
      if (!id) return llamar(videos, "videos", { filtros: { todos: "1" } });
      const [v, p] = await Promise.all([llamar(videos, "videos", { filtros: { id } }), llamar(preguntas, "preguntas", { filtros: { video_id: id } })]);
      if (!v.ok) return v;
      if (!p.ok) return p;
      const [video] = v.datos.items as unknown[];
      return video ? { ok: true, datos: { video, preguntas: p.datos.items } } : { ok: false, datos: { error: `no hay ningún vídeo ${id}` } };
    },
  }),
  herramienta({
    nombre: "proponer_idea",
    titulo: "Proponer una idea de vídeo",
    descripcion: "Deja una idea de vídeo en ELSA → Ideas para que Jordi diga si le gusta. Un título que ya existe se rechaza.",
    permiso: "ideas:escribir",
    lee: false,
    entrada: IdeaIn.omit({ bot: true }),
    hacer: (cuerpo, llamar) => llamar(idea, "ideas", { cuerpo }),
  }),
  herramienta({
    nombre: "preguntar_a_jordi",
    titulo: "Preguntar o avisar a Jordi",
    descripcion: "Deja una pregunta, un aviso o un borrador en la Bandeja del panel. Jordi contesta cuando puede: lee la respuesta con ver_respuestas.",
    permiso: "bandeja:escribir",
    lee: false,
    entrada: z.object({
      tipo: z.enum(["pregunta", "aviso", "borrador"]).default("pregunta"),
      titulo: z.string().trim().min(1).max(200).describe("Lo que se pregunta o se avisa, en una línea"),
      cuerpo: z.string().trim().max(20000).optional().describe("Lo que hace falta para contestar"),
    }),
    hacer: (cuerpo, llamar) => llamar(dejar, "bandeja", { cuerpo }),
  }),
  herramienta({
    nombre: "ver_respuestas",
    titulo: "Ver lo que ha contestado Jordi",
    descripcion: "Las preguntas y avisos que has dejado en la Bandeja y que Jordi ya ha contestado.",
    permiso: "bandeja:leer",
    lee: true,
    entrada: z.object({}),
    hacer: (_, llamar) => llamar(bandeja, "bandeja", { filtros: { estado: "respondido" } }),
  }),
  herramienta({
    nombre: "informar",
    titulo: "Informar de un trabajo",
    descripcion: "Apunta en la Actividad del panel lo que acabas de hacer y cómo ha ido.",
    permiso: "actividad:escribir",
    lee: false,
    entrada: z.object({
      tarea: z.string().trim().min(1).max(120).describe("Qué has hecho, en pocas palabras"),
      resultado: z.enum(["ok", "fallo", "nada"]).describe("nada = no había nada que hacer"),
      nota: z.string().trim().max(2000).optional(),
      enlace: z.url({ protocol: /^https?$/ }).max(1000).optional().describe("Dónde se comprueba"),
    }),
    hacer(datos, llamar) {
      const ahora = new Date().toISOString();
      return llamar(actividad, "actividad", { cuerpo: { ...datos, inicio: ahora, fin: ahora } });
    },
  }),
];
