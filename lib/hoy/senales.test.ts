import { describe, expect, it } from "vitest";
import { ordenar, senalesBandeja, senalesDocumentos, senalesElsa, senalesFinanzas, senalesSalud } from "./senales";

const hoy = "2026-10-21";
const ahora = new Date("2026-10-21T08:00:00Z").getTime();

describe("senalesElsa", () => {
  it("lo de hoy o atrasado es urgente; lo lejano, solo para saber", () => {
    const s = senalesElsa({
      hoy, ahora, reglasPorDecidir: 0, ultimaSenal: "2026-10-21T07:50:00Z",
      proyectos: [
        { id: "a", titulo: "A", fecha_trabajo: "2026-10-20", pasoTuyo: "Subir lo grabado" },
        { id: "b", titulo: "B", fecha_trabajo: "2026-10-22", pasoTuyo: "Contestar" },
        { id: "c", titulo: "C", fecha_trabajo: "2026-11-10", pasoTuyo: "Contestar" },
      ],
    });
    expect(s.map((x) => x.nivel)).toEqual(["urgente", "hoy", "saber"]);
  });
  it("avisa si nadie (ni los bots ni el PC) da señal en más de 12 h", () => {
    const s = senalesElsa({ hoy, ahora, proyectos: [], reglasPorDecidir: 2, ultimaSenal: "2026-10-20T10:00:00Z" });
    expect(s.map((x) => x.id)).toEqual(["elsa-reglas", "elsa-sin-senal"]);
  });
});

describe("senalesFinanzas", () => {
  const base = { hoy, enlaces: [], prestamos: [], sinCategoria: 0, restante: null, porDia: null, diasNomina: null };
  it("conexión caducada = hoy; a punto de caducar = saber", () => {
    const s = senalesFinanzas({ ...base, enlaces: [
      { banco: "BBVA", estado: "expired", valido_hasta: null, error: null },
      { banco: "Revolut", estado: "active", valido_hasta: "2026-10-25T00:00:00Z", error: null },
      { banco: "TR", estado: "active", valido_hasta: "2027-01-01T00:00:00Z", error: null },
    ] });
    expect(s.map((x) => [x.id, x.nivel])).toEqual([["fin-banco-BBVA", "hoy"], ["fin-banco-Revolut", "saber"]]);
  });
  it("cuota en 0-3 días", () => {
    const s = senalesFinanzas({ ...base, prestamos: [{ nombre: "Coche", importe: 250, dia: 21 }, { nombre: "Piso", importe: 100, dia: 23 }, { nombre: "Lejos", importe: 1, dia: 30 }] });
    expect(s.map((x) => [x.id, x.nivel])).toEqual([["fin-cuota-Coche", "urgente"], ["fin-cuota-Piso", "hoy"]]);
  });
  it("saldo negativo es urgente", () => {
    const s = senalesFinanzas({ ...base, restante: -20, porDia: -2, diasNomina: 10 });
    expect(s[0].nivel).toBe("urgente");
  });
});

describe("senalesSalud", () => {
  it("el aviso médico es urgente", () => {
    expect(senalesSalud({ hoy, ultimoDato: hoy, lineas: [], avisoMedico: true })[0].nivel).toBe("urgente");
  });
  it("avisa de datos viejos, no de resumen", () => {
    const s = senalesSalud({ hoy, ultimoDato: "2026-10-17", lineas: ["x"], avisoMedico: false });
    expect(s.map((x) => x.id)).toEqual(["sal-viejo"]);
  });
  it("sin datos nunca: no inventa nada", () => {
    expect(senalesSalud({ hoy, ultimoDato: null, lineas: [], avisoMedico: false })).toEqual([]);
  });
});

describe("ordenar", () => {
  it("urgente primero, luego hoy, luego saber", () => {
    const o = ordenar([...senalesBandeja(1), ...senalesSalud({ hoy, ultimoDato: hoy, lineas: ["Dormiste bien"], avisoMedico: false }), ...senalesFinanzas({ hoy, enlaces: [], prestamos: [{ nombre: "X", importe: 1, dia: 21 }], sinCategoria: 0, restante: null, porDia: null, diasNomina: null })]);
    expect(o.map((x) => x.nivel)).toEqual(["urgente", "hoy", "saber"]);
  });
});

describe("senalesDocumentos", () => {
  it("vencido y hasta 7 días: urgente; hasta 29: para saber; más lejos no sale", () => {
    const s = senalesDocumentos({ hoy, docs: [
      { id: "a", nombre: "ITV", vencimiento: "2026-10-15" },
      { id: "b", nombre: "Seguro", vencimiento: "2026-10-28" },
      { id: "c", nombre: "Permiso", vencimiento: "2026-11-15" },
      { id: "d", nombre: "DNI", vencimiento: "2027-03-01" },
    ] });
    expect(s.map((x) => [x.titulo, x.nivel])).toEqual([["ITV", "urgente"], ["Seguro", "urgente"], ["Permiso", "saber"]]);
  });
});

import { resueltaSola } from "./prioridades";

describe("cosas de hoy que se tachan solas", () => {
  const abierto = { videos: ["GE_045"], bandeja: 0, documentos: ["11111111-1111-1111-1111-111111111111"] };
  it("un vídeo: resuelta cuando ya no te espera", () => {
    expect(resueltaSola("/elsa/videos/GE_045", abierto)).toBe(false);
    expect(resueltaSola("/elsa/videos/GE_031#montaje", abierto)).toBe(true);
    expect(resueltaSola("/elsa/videos/GE_031/guion?ver=notas", abierto)).toBe(true);
  });
  it("bandeja y documentos", () => {
    expect(resueltaSola("/bandeja", abierto)).toBe(true);
    expect(resueltaSola("/bandeja", { ...abierto, bandeja: 2 })).toBe(false);
    expect(resueltaSola("/documentos/11111111-1111-1111-1111-111111111111", abierto)).toBe(false);
    expect(resueltaSola("/documentos/22222222-2222-2222-2222-222222222222", abierto)).toBe(true);
  });
  it("categorías propuestas: hecho cuando no queda ninguna por decidir", () => {
    expect(resueltaSola("/finanzas?ver=propuestas", { ...abierto, propuestas: 3 })).toBe(false);
    expect(resueltaSola("/finanzas?ver=propuestas", { ...abierto, propuestas: 0 })).toBe(true);
    expect(resueltaSola("/finanzas?ver=propuestas", abierto)).toBeNull();
    expect(senalesFinanzas({ hoy, enlaces: [], prestamos: [], sinCategoria: 0, restante: null, porDia: null, diasNomina: null, propuestas: 2 })[0]).toMatchObject({ nivel: "hoy", href: "/finanzas" });
  });
  it("de lo que dice Antonio como asesor, a Hoy suben problemas y cosas a vigilar, no los consejos", () => {
    const s = senalesFinanzas({ hoy, enlaces: [], prestamos: [], sinCategoria: 0, restante: null, porDia: null, diasNomina: null, avisos: [{ nivel: "problema", titulo: "Dos seguros iguales" }, { nivel: "ojo", titulo: "Ocio sube" }, { nivel: "consejo", titulo: "Ahorra" }, { nivel: "bien", titulo: "Vas bien" }] });
    expect(s.map((x) => [x.nivel, x.titulo])).toEqual([["hoy", "Dos seguros iguales"], ["saber", "Ocio sube"]]);
  });
  it("lo que el panel no puede saber se deja para tachar a mano", () => {
    for (const e of [undefined, "/salud", "/elsa", "/antonio", "https://example.com"]) expect(resueltaSola(e, abierto)).toBeNull();
    expect(resueltaSola("/elsa/videos/GE_031", { videos: null, bandeja: null, documentos: null })).toBeNull();
    expect(resueltaSola("/elsa/videos/GE_031", undefined)).toBeNull();
  });
});

import { masReciente } from "./senales";

describe("señal de vida del sistema", () => {
  it("vale la más reciente, venga del PC o de un bot", () => {
    expect(masReciente("2026-11-10T08:00:00Z", "2026-11-10T12:00:00+01:00")).toBe("2026-11-10T12:00:00+01:00");
    expect(masReciente(null, "2026-11-10T08:00:00Z", undefined)).toBe("2026-11-10T08:00:00Z");
    expect(masReciente(null, undefined, "no es fecha")).toBeNull();
  });
  it("con el PC apagado pero los bots activos no hay aviso", () => {
    const s = senalesElsa({ hoy, ahora, proyectos: [], reglasPorDecidir: 0, ultimaSenal: masReciente("2026-10-01T10:00:00Z", new Date(ahora - 3_600_000).toISOString()) });
    expect(s.find((x) => x.id === "elsa-sin-senal")).toBeUndefined();
  });
});

import { claveCosa, estadoCosas, leerMarcas, marcasPorClave, normalizarTitulo, tachadasDe } from "./prioridades";

describe("cómo va cada cosa de hoy", () => {
  const abierto = { videos: ["GE_045"], bandeja: 0, documentos: [] };
  const cosas = [{ texto: "Revisar GE_031", enlace: "/elsa/videos/GE_031" }, { texto: "Contestar GE_045", enlace: "/elsa/videos/GE_045" }, { texto: "Llamar al gestor" }, { texto: "Leer bandeja", enlace: "/bandeja" }];
  it("lo tachado a mano manda sobre lo automático, en los dos sentidos", () => {
    const e = estadoCosas(cosas, { "Llamar al gestor": true, "Leer bandeja": false, "Contestar GE_045": true }, abierto);
    expect(e.map((x) => [x.hecha, x.como])).toEqual([[true, "sola"], [true, "a mano"], [true, "a mano"], [false, null]]);
  });
  it("sin marcas, solo lo que el panel sabe resuelto", () => {
    expect(estadoCosas(cosas, {}, abierto).map((x) => x.hecha)).toEqual([true, false, false, true]);
    expect(estadoCosas(cosas, {}, undefined).every((x) => !x.hecha)).toBe(true);
  });
  it("las marcas guardadas se leen con cuidado", () => {
    expect(leerMarcas({ a: true, b: "sí", c: false })).toEqual({ a: true, c: false });
    expect(leerMarcas([true])).toEqual({});
    expect(leerMarcas(null)).toEqual({});
  });
});

describe("lo tachado a mano, con clave estable", () => {
  it("la clave es el enlace si lo hay; si no, el título normalizado", () => {
    expect(claveCosa({ texto: "Revisar GE_031", enlace: "/elsa/videos/GE_031" })).toBe("/elsa/videos/GE_031");
    expect(claveCosa({ texto: "¡Llamar al  Gestor!" })).toBe(claveCosa({ texto: "llamar al gestor" }));
    expect(normalizarTitulo("  Renovar el SEGURO de la grúa. ")).toBe("renovar el seguro de la grua");
    expect(claveCosa({ texto: "!!!" })).toBe("texto:!!!");
  });

  it("otro resumen el mismo día con otro texto no deshace lo tachado: la clave es la misma", () => {
    const marcas = { "/bandeja": true, [claveCosa({ texto: "Llamar al gestor" })]: true };
    const tarde = [{ texto: "Leer la bandeja (3 nuevos)", enlace: "/bandeja" }, { texto: "Llamar al gestor." }];
    expect(estadoCosas(tarde, marcas, undefined, { fecha: "2026-11-23" }).map((x) => [x.hecha, x.como, x.hecha_el])).toEqual([[true, "a mano", "2026-11-23"], [true, "a mano", "2026-11-23"]]);
  });

  it("las marcas antiguas (por texto) se traducen a clave con las prioridades del día; la de clave manda", () => {
    const prios = [{ texto: "Leer bandeja", enlace: "/bandeja" }];
    expect(marcasPorClave({ "Leer bandeja": true }, prios)).toEqual({ "/bandeja": true });
    expect(marcasPorClave({ "Leer bandeja": true, "/bandeja": false }, prios)).toEqual({ "/bandeja": false });
  });

  it("lo tachado otro día vale si vuelve la misma cosa: hecha, «a mano» y el día en que se tachó", () => {
    const tachadas = tachadasDe([
      { fecha: "2026-11-20", prioridades: [{ texto: "Llamar al gestor" }], marcas: { "Llamar al gestor": true } },
      { fecha: "2026-11-21", prioridades: [{ texto: "Contestar GE_045", enlace: "/elsa/videos/GE_045" }], marcas: { "/elsa/videos/GE_045": true } },
    ]);
    const hoy = [{ texto: "LLAMAR al gestor" }, { texto: "Contesta las preguntas de GE_045", enlace: "/elsa/videos/GE_045" }, { texto: "Otra cosa" }];
    const e = estadoCosas(hoy, {}, undefined, { fecha: "2026-11-23", tachadas });
    expect(e.map((x) => [x.hecha, x.como, x.hecha_el])).toEqual([[true, "a mano", "2026-11-20"], [true, "a mano", "2026-11-21"], [false, null, null]]);
  });

  it("destachar hoy manda sobre lo tachado otro día; y una cosa destachada después no se arrastra", () => {
    const tachadas = { "/bandeja": "2026-11-20" };
    expect(estadoCosas([{ texto: "Bandeja", enlace: "/bandeja" }], { "/bandeja": false }, undefined, { fecha: "2026-11-23", tachadas })[0]).toMatchObject({ hecha: false, como: null, hecha_el: null });
    const despues = tachadasDe([
      { fecha: "2026-11-21", prioridades: [], marcas: { "/bandeja": false } },
      { fecha: "2026-11-20", prioridades: [], marcas: { "/bandeja": true } },
    ]);
    expect(despues).toEqual({});
  });

  it("lo resuelto en su página sigue siendo «sola», sin día", () => {
    expect(estadoCosas([{ texto: "Bandeja", enlace: "/bandeja" }], {}, { videos: [], bandeja: 0, documentos: [] }, { fecha: "2026-11-23" })[0]).toMatchObject({ hecha: true, como: "sola", hecha_el: null });
  });
});

import { senalesConexiones, sinRepetir } from "./senales";

describe("conexiones caídas", () => {
  it("salen en Hoy, menos los bancos, que ya salen en Finanzas", () => {
    const s = senalesConexiones([{ id: "antonio", nombre: "Antonio" }, { id: "banco:1", nombre: "Banco X" }]);
    expect(s).toMatchObject([{ id: "conexion-antonio", titulo: "Antonio: conexión caída", href: "/conexiones" }]);
  });
  it("quitan la señal general que decía lo mismo", () => {
    const senal = (id: string) => ({ id, modulo: "sistema" as const, nivel: "hoy" as const, titulo: id });
    expect(sinRepetir([senal("conexion-antonio"), senal("elsa-sin-senal"), senal("sal-viejo")]).map((x) => x.id)).toEqual(["conexion-antonio", "sal-viejo"]);
    expect(sinRepetir([senal("elsa-sin-senal")])).toHaveLength(1);
  });
});
