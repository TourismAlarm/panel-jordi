// «Te toca»: una sola lista con todo lo que espera a Jordi. Junta las señales del panel, lo que Antonio pone para hoy y sus tareas
// «esperando a Jordi», sin repetidos y por urgencia. Lógica pura (pruebas en te-toca.test.ts).
import { sumarDias } from "@/lib/fechas";
import { destino, type estadoCosas } from "./prioridades";
import type { ModuloSenal, Senal } from "./senales";

// Lo que se puede resolver sin salir de Hoy. Sin acción, la cosa solo se abre, se aplaza o se da por hecha.
export type Accion = "preguntas" | "material" | "montaje" | "ideas" | "reglas" | "guiones" | "bandeja" | "propuestas";

export type Decision = { clave: string; decision: string; hasta: string | null; titulo?: string; creado?: string };
export type TareaJordi = { id: string; titulo: string; falta: string | null; enlace: string | null };
type Prioridad = ReturnType<typeof estadoCosas>[number];

export type Cosa = {
  claves: string[]; // con ellas se guarda lo que decides; la primera es la suya, las demás, tareas de Antonio de lo mismo
  marcas: string[]; // claves de las cosas de Antonio para hoy que se tachan con ella
  modulo: ModuloSenal | "antonio";
  rango: 0 | 1 | 2; // urgente · hoy · cuando puedas
  titulo: string;
  detalle?: string;
  notas: string[]; // lo que dice Antonio de esto mismo
  href?: string;
  accion?: Accion;
  video?: string;
  puedeNo: boolean; // «No lo haré»: en algo concreto. Una lista (ideas) o un vencimiento solo se aplazan
  puedeHecho: boolean; // el panel no puede saber si está hecho: lo dices tú
};

export type Apartada = { claves: string[]; marcas: string[]; titulo: string; motivo: "aplazada" | "no" | "hecha"; hasta: string | null; creado?: string };

const RANGO = { urgente: 0, hoy: 1, saber: 2 } as const;
const ACCION_DE_PASO: Record<string, Accion> = { preguntas: "preguntas", grabar: "material", subir: "material", revisar: "montaje" };
const ACCION_DE_SENAL: Record<string, Accion> = { "elsa-ideas": "ideas", "elsa-reglas": "reglas", "elsa-guiones": "guiones", bandeja: "bandeja", "fin-propuestas": "propuestas" };

// ¿Esta señal pide algo a Jordi? Las demás (una cuota, el ritmo de gasto, el sueño) solo informan.
export function pideAlgo(s: Senal): boolean {
  return !!s.paso || s.id in ACCION_DE_SENAL || /^(conexion-|fin-banco-|doc-|sal-medico$)/.test(s.id);
}

// Los enlaces de Antonio llegan a veces con el dominio del panel: se quedan en la ruta.
export const rutaPanel = (enlace: string) => enlace.replace(/^https:\/\/panel-jordi\.vercel\.app(?=\/|$)/, "") || "/";

// De qué trata una cosa según su enlace, para juntarla con la señal del panel. null = de nada que el panel conozca.
function grupoDe(enlace: string | undefined): string | null {
  if (!enlace) return null;
  const [ruta, resto = ""] = enlace.split(/(?=[?#])/, 2);
  const video = ruta.match(/^\/elsa\/videos\/(GE_\d+)/);
  if (video) return `video:${video[1]}`;
  const doc = ruta.match(/^\/documentos\/([0-9a-f-]{36})\/?$/i);
  if (doc) return `doc-${doc[1]}`;
  if (ruta === "/bandeja") return "bandeja";
  if (ruta === "/elsa/ideas") return "elsa-ideas";
  if (ruta === "/elsa/aprendizaje") return "elsa-reglas";
  if (ruta === "/finanzas" && /[?&]ver=propuestas\b/.test(resto)) return "fin-propuestas";
  return null;
}

function deSenal(s: Senal): Cosa {
  const video = s.paso ? s.id.replace(/^elsa-/, "") : undefined;
  return {
    claves: [video ? `video:${video}:${s.paso}` : s.id],
    marcas: [],
    modulo: s.modulo,
    rango: RANGO[s.nivel],
    titulo: s.titulo,
    detalle: s.detalle,
    notas: [],
    href: s.href,
    accion: s.paso ? ACCION_DE_PASO[s.paso] : ACCION_DE_SENAL[s.id],
    video,
    puedeNo: !!video,
    puedeHecho: false,
  };
}

// Una decisión vale mientras no llegue el día en que la cosa vuelve. La de una cosa de hoy de Antonio va por su enlace o su texto,
// que puede servir otro día para algo distinto: caduca a los 14 días, igual que lo tachado.
export function vigente(d: Decision | undefined, hoy: string): Decision | undefined {
  if (!d) return undefined;
  if (d.decision === "aplazada") return d.hasta !== null && d.hasta > hoy ? d : undefined;
  if (/^(video|tarea):/.test(d.clave) || !d.creado) return d;
  return d.creado.slice(0, 10) >= sumarDias(hoy, -14) ? d : undefined;
}

export function juntar(p: { hoy: string; senales: Senal[]; prioridades: Prioridad[]; tareas: TareaJordi[]; cerradas?: { id: string; titulo: string }[]; decisiones: Decision[] }) {
  const decididas = new Map(p.decisiones.map((d) => [d.clave, d]));
  const decision = (clave: string) => vigente(decididas.get(clave), p.hoy);
  const grupos = new Map<string, Cosa>();
  for (const s of p.senales.filter(pideAlgo)) grupos.set(s.paso ? `video:${s.id.replace(/^elsa-/, "")}` : s.id, deSenal(s));
  const delPanel = new Set(grupos.keys());

  // Primero las tareas: su clave no cambia de un día a otro, y el texto de una cosa de hoy, sí.
  for (const t of p.tareas) {
    const { enlace } = destino({ texto: t.titulo, enlace: t.enlace ? rutaPanel(t.enlace) : undefined });
    const clave = `tarea:${t.id}`;
    const grupo = grupoDe(enlace) ?? clave;
    const ya = grupos.get(grupo);
    if (ya) {
      ya.claves.push(clave);
      if (!decision(clave)) ya.notas.push(t.falta ?? t.titulo);
    } else {
      grupos.set(grupo, { claves: [clave], marcas: [], modulo: "antonio", rango: 2, titulo: t.titulo, notas: t.falta ? [t.falta] : [], href: enlace, puedeNo: true, puedeHecho: true });
    }
  }

  const apartadas: Apartada[] = [];
  const luego: Cosa[] = [];
  for (const c of p.prioridades) {
    const { enlace } = destino({ texto: c.texto, enlace: c.enlace ? rutaPanel(c.enlace) : undefined });
    const suelta: Cosa = { claves: [c.clave], marcas: [c.clave], modulo: "antonio", rango: c.nivel === "urgente" ? 0 : 1, titulo: c.texto, notas: [], href: enlace, puedeNo: true, puedeHecho: true };
    if (c.hecha) {
      // Lo que se tachó solo ya está resuelto en su página: no hay nada que deshacer.
      if (c.como === "a mano") apartadas.push({ claves: [], marcas: [c.clave], titulo: c.texto, motivo: "hecha", hasta: null });
      continue;
    }
    if (c.nivel === "futuro") {
      if (!decision(c.clave)) luego.push(suelta);
      continue;
    }
    const grupo = grupoDe(enlace) ?? c.clave;
    const ya = grupos.get(grupo);
    if (!ya) {
      grupos.set(grupo, suelta);
      continue;
    }
    if (decision(c.clave)) continue; // la aplazaste o descartaste con el paso anterior
    ya.rango = Math.min(ya.rango, suelta.rango) as Cosa["rango"];
    ya.marcas.push(c.clave);
    ya.notas.unshift(c.texto);
  }

  const cosas: Cosa[] = [];
  for (const [grupo, c] of grupos) {
    // Lo del panel lo decide su clave; en lo de Antonio, si hay varias tareas de lo mismo, tienen que estar decididas todas.
    const suyas = delPanel.has(grupo) ? c.claves.slice(0, 1) : c.claves;
    const d = suyas.every(decision) ? decision(suyas[0]) : undefined;
    if (d) apartadas.push({ claves: c.claves, marcas: c.marcas, titulo: c.titulo, motivo: d.decision as Apartada["motivo"], hasta: d.hasta, creado: d.creado });
    else cosas.push({ ...c, notas: [...new Set(c.notas)] });
  }
  // Lo que diste por hecho o descartaste y Antonio ya ha cerrado: sigue aquí para poder recuperarlo.
  for (const t of p.cerradas ?? []) {
    const clave = `tarea:${t.id}`;
    const d = decision(clave);
    if (!d || d.decision === "aplazada") continue;
    // Si iba dentro de otra cosa que ya está en la lista (se decidieron de un toque), se recupera con ella.
    if (d.creado && apartadas.some((a) => a.creado === d.creado)) continue;
    apartadas.push({ claves: [clave], marcas: [], titulo: d.titulo ?? t.titulo, motivo: d.decision as Apartada["motivo"], hasta: null, creado: d.creado });
  }
  return { cosas: cosas.sort((a, b) => a.rango - b.rango), luego, apartadas };
}

// Los días de «Mañana» y «La semana que viene» (el lunes).
export function diaDeAplazar(cuando: "manana" | "semana", hoy: string): string {
  if (cuando === "manana") return sumarDias(hoy, 1);
  const dia = new Date(`${hoy}T12:00:00Z`).getUTCDay(); // 0 = domingo
  return sumarDias(hoy, ((8 - dia) % 7) || 7);
}
