import { describe, expect, it } from "vitest";
import { estadoCosas, type Prioridad } from "./prioridades";
import type { Senal } from "./senales";
import { diaDeAplazar, juntar, pideAlgo, type Decision, type TareaJordi } from "./te-toca";

const hoy = "2026-12-22"; // martes
const video = (id: string, paso: string, nivel: Senal["nivel"] = "saber"): Senal => ({ id: `elsa-${id}`, modulo: "elsa", nivel, titulo: `Vídeo ${id}`, detalle: paso, href: `/elsa/videos/${id}`, paso });
const senal = (id: string, nivel: Senal["nivel"] = "saber"): Senal => ({ id, modulo: "finanzas", nivel, titulo: id });
const lista = (p: { senales?: Senal[]; prioridades?: Prioridad[]; tareas?: TareaJordi[]; decisiones?: Decision[]; marcas?: Record<string, boolean>; cerradas?: { id: string; titulo: string }[] }) =>
  juntar({ hoy, senales: p.senales ?? [], prioridades: estadoCosas(p.prioridades ?? [], p.marcas ?? {}, undefined), tareas: p.tareas ?? [], cerradas: p.cerradas, decisiones: p.decisiones ?? [] });

describe("Te toca: qué entra", () => {
  it("solo lo que pide algo; lo que informa se queda fuera", () => {
    const senales = [video("GE_901", "preguntas"), senal("elsa-ideas"), senal("bandeja"), senal("fin-propuestas"), senal("fin-banco-BancoX"), senal("doc-1"), senal("fin-cuota-Coche"), senal("fin-ritmo"), senal("elsa-sin-senal"), senal("conexion-antonio"), senal("sal-resumen")];
    expect(senales.filter(pideAlgo).map((s) => s.id)).toEqual(["elsa-GE_901", "elsa-ideas", "bandeja", "fin-propuestas", "fin-banco-BancoX", "doc-1", "conexion-antonio"]);
  });
  it("cada cosa del panel lleva cómo se resuelve", () => {
    const { cosas } = lista({ senales: [video("GE_901", "preguntas"), video("GE_902", "subir"), video("GE_903", "revisar"), senal("elsa-ideas")] });
    expect(cosas.map((c) => c.accion)).toEqual(["preguntas", "material", "montaje", "ideas"]);
    expect(cosas.map((c) => c.puedeNo)).toEqual([true, true, true, false]);
  });
});

describe("Te toca: sin repetidos y por urgencia", () => {
  it("el vídeo, la cosa de Antonio y su tarea son una sola", () => {
    const { cosas } = lista({
      senales: [video("GE_901", "preguntas")],
      prioridades: [{ texto: "GE_901: contesta las 5 preguntas", nivel: "urgente" }],
      tareas: [{ id: "guion-ge901", titulo: "Guion de prueba", falta: "Hay 5 preguntas", enlace: "https://panel-jordi.vercel.app/elsa/videos/GE_901" }],
    });
    expect(cosas).toHaveLength(1);
    expect(cosas[0]).toMatchObject({ titulo: "Vídeo GE_901", rango: 0, claves: ["video:GE_901:preguntas", "tarea:guion-ge901"], marcas: ["texto:ge 901 contesta las 5 preguntas"], notas: ["GE_901: contesta las 5 preguntas", "Hay 5 preguntas"] });
  });
  it("las categorías propuestas se juntan con su tarea; otra página de Finanzas, no", () => {
    const { cosas } = lista({
      senales: [senal("fin-propuestas", "hoy")],
      tareas: [{ id: "fin", titulo: "Revisa las categorías", falta: null, enlace: "/finanzas?ver=propuestas" }, { id: "reembolsos", titulo: "Reembolsos", falta: null, enlace: "/finanzas?tab=movements" }],
    });
    expect(cosas.map((c) => c.claves)).toEqual([["fin-propuestas", "tarea:fin"], ["tarea:reembolsos"]]);
  });
  it("urgente, hoy y después lo demás; lo futuro, aparte", () => {
    const { cosas, luego } = lista({
      senales: [senal("elsa-ideas"), video("GE_902", "grabar", "urgente")],
      prioridades: [{ texto: "Llamar al gestor", nivel: "importante" }, { texto: "Renovar el dominio", nivel: "futuro" }],
      tareas: [{ id: "t", titulo: "Comentarios", falta: null, enlace: "https://www.instagram.com/ejemplo/" }],
    });
    expect(cosas.map((c) => c.titulo)).toEqual(["Vídeo GE_902", "Llamar al gestor", "elsa-ideas", "Comentarios"]);
    expect(luego.map((c) => c.titulo)).toEqual(["Renovar el dominio"]);
    expect(cosas[3].href).toBe("https://www.instagram.com/ejemplo/");
  });
});

describe("Te toca: lo que ya has decidido", () => {
  const senales = [video("GE_901", "preguntas")];
  it("aplazada: vuelve el día que toca", () => {
    const con = (hasta: string) => lista({ senales, decisiones: [{ clave: "video:GE_901:preguntas", decision: "aplazada", hasta }] });
    expect(con("2026-12-23").cosas).toEqual([]);
    expect(con("2026-12-23").apartadas).toMatchObject([{ motivo: "aplazada", hasta: "2026-12-23" }]);
    expect(con("2026-12-22").cosas).toHaveLength(1);
  });
  it("«No lo haré» vale para ese paso, no para el siguiente del mismo vídeo", () => {
    const decisiones = [{ clave: "video:GE_901:preguntas", decision: "no", hasta: null }];
    expect(lista({ senales, decisiones, prioridades: [{ texto: "GE_901: contesta las preguntas" }] }).cosas).toEqual([]);
    expect(lista({ senales: [video("GE_901", "revisar")], decisiones }).cosas).toHaveLength(1);
  });
  it("una tarea dada por hecha no vuelve, aunque Antonio la repita con otras palabras", () => {
    const tareas = [{ id: "ge904", titulo: "Montaje de GE_904", falta: null, enlace: "/elsa/videos/GE_904" }];
    const decisiones = [{ clave: "tarea:ge904", decision: "hecha", hasta: null }];
    expect(lista({ tareas, decisiones, prioridades: [{ texto: "GE_904: falta que lo montes" }] }).cosas).toEqual([]);
  });
  it("decidir una tarea no esconde lo que el panel sigue esperando de ti", () => {
    const { cosas } = lista({ senales, tareas: [{ id: "x", titulo: "Guion", falta: "Contesta", enlace: "/elsa/videos/GE_901" }], decisiones: [{ clave: "tarea:x", decision: "no", hasta: null }] });
    expect(cosas).toHaveLength(1);
    expect(cosas[0].notas).toEqual([]);
  });
  it("la cosa de Antonio que se aplazó con el vídeo no vuelve sola si el vídeo sale de la lista", () => {
    const decisiones = [{ clave: "video:GE_901:preguntas", decision: "aplazada", hasta: "2026-12-28" }, { clave: "texto:llama al cliente", decision: "aplazada", hasta: "2026-12-28" }];
    expect(lista({ prioridades: [{ texto: "Llama al cliente" }], decisiones }).cosas).toEqual([]);
  });
  it("lo descartado por texto o enlace caduca a los 14 días; una tarea, no", () => {
    const no = (clave: string) => [{ clave, decision: "no", hasta: null, creado: "2026-12-01T10:00:00Z" }];
    expect(lista({ prioridades: [{ texto: "Llama al cliente" }], decisiones: no("texto:llama al cliente") }).cosas).toHaveLength(1);
    expect(lista({ tareas: [{ id: "x", titulo: "X", falta: null, enlace: null }], decisiones: no("tarea:x") }).cosas).toEqual([]);
  });
  it("una tarea que Antonio ya cerró se puede recuperar, y si iba con un vídeo, con él", () => {
    const d = (clave: string, creado = "2026-12-22T10:00:00Z") => ({ clave, decision: "no", hasta: null, titulo: "Vídeo GE_901", creado });
    const cerradas = [{ id: "x", titulo: "Guion" }];
    expect(lista({ cerradas, decisiones: [d("tarea:x")] }).apartadas).toMatchObject([{ claves: ["tarea:x"], motivo: "no" }]);
    expect(lista({ cerradas }).apartadas).toEqual([]);
    expect(lista({ senales, cerradas, decisiones: [d("video:GE_901:preguntas"), d("tarea:x")] }).apartadas).toMatchObject([{ claves: ["video:GE_901:preguntas"] }]);
    // Mismo título, otro toque: son dos cosas.
    expect(lista({ senales, cerradas, decisiones: [d("video:GE_901:preguntas"), d("tarea:x", "2026-12-21T10:00:00Z")] }).apartadas).toHaveLength(2);
  });
  it("lo tachado a mano se puede recuperar", () => {
    const r = lista({ prioridades: [{ texto: "Llamar al gestor" }], marcas: { "texto:llamar al gestor": true } });
    expect(r.cosas).toEqual([]);
    expect(r.apartadas).toEqual([{ claves: [], marcas: ["texto:llamar al gestor"], titulo: "Llamar al gestor", motivo: "hecha", hasta: null }]);
  });
});

describe("aplazar", () => {
  it("mañana, o el lunes que viene", () => {
    expect(diaDeAplazar("manana", "2026-12-31")).toBe("2027-01-01");
    expect(diaDeAplazar("semana", hoy)).toBe("2026-12-28");
    expect(diaDeAplazar("semana", "2026-12-28")).toBe("2027-01-04"); // un lunes: el siguiente
    expect(diaDeAplazar("semana", "2026-12-27")).toBe("2026-12-28"); // domingo
  });
});
