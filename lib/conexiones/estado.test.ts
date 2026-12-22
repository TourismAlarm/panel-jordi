import { describe, expect, it } from "vitest";
import { correoDeCambios } from "./correo";
import { caidas, evaluar, horasDeSilencio, porAvisar, type DatosConexiones, type FilaEstado } from "./estado";

// Datos inventados. En invierno, Madrid va una hora por delante de UTC.
const t = (iso: string) => new Date(iso).getTime();
const AHORA = "2026-12-10T12:20:00Z"; // las 13:20 en Madrid
const datos = (p: Partial<DatosConexiones> = {}, ahora = AHORA): DatosConexiones => ({
  ahora: t(ahora),
  configurado: { antonio: true, editor: true, avisos: true, correo: true },
  antonio: "2026-12-10T11:16:00Z",
  editor: "2026-12-01T10:00:00Z",
  colaEditor: null,
  pc: "2026-12-10T12:10:00Z",
  garmin: "2026-12-09",
  bancos: [],
  fallosAvisos: [],
  filas: [],
  ...p,
});
const fila = (id: string, p: Partial<FilaEstado> = {}): FilaEstado => ({ id, estado: "ok", desde: null, revisado_en: null, avisada: "ok", silenciada: false, ultimo_ok: null, ultimo_fallo: null, ultimo_fallo_en: null, ...p });
const de = (d: DatosConexiones, id: string) => evaluar(d).find((c) => c.id === id)!;

describe("silencio en horario de día", () => {
  it("la noche no cuenta", () => {
    expect(horasDeSilencio("2026-12-09T19:20:00Z", t("2026-12-10T06:20:00Z"))).toBeCloseTo(10 / 60); // de 20:20 a 7:20
    expect(horasDeSilencio("2026-12-09T19:20:00Z", t("2026-12-10T08:30:00Z"))).toBeCloseTo(2 + 10 / 60);
  });
  it("vale en verano y en los días del cambio de hora", () => {
    expect(horasDeSilencio("2026-07-01T06:00:00Z", t("2026-07-01T10:00:00Z"))).toBe(4);
    expect(horasDeSilencio("2026-03-28T19:30:00Z", t("2026-03-29T07:30:00Z"))).toBe(2); // 9:30 en Madrid
    expect(horasDeSilencio("2026-10-24T18:30:00Z", t("2026-10-25T08:30:00Z"))).toBe(2);
  });
  it("una señal de hace un año no se eterniza, y una del futuro da cero", () => {
    expect(horasDeSilencio("2025-01-01T00:00:00Z", t(AHORA))).toBeGreaterThan(50);
    expect(horasDeSilencio("2026-12-10T13:00:00Z", t(AHORA))).toBe(0);
  });
});

describe("Antonio", () => {
  const a = (ultima: string | null, ahora?: string) => de(datos({ antonio: ultima }, ahora), "antonio").estado;
  it("si se calla a primera hora, se avisa el mismo día", () => {
    expect(a("2026-12-10T06:12:00Z", "2026-12-10T10:20:00Z")).toBe("bien"); // 3 h 50 min
    expect(a("2026-12-10T06:12:00Z", "2026-12-10T12:20:00Z")).toBe("caida"); // 13:20
  });
  it("un hueco de 4 h o la noche no son una caída", () => {
    expect(a("2026-12-10T08:16:00Z", "2026-12-10T12:20:00Z")).toBe("bien");
    expect(a("2026-12-09T19:20:00Z", "2026-12-10T06:20:00Z")).toBe("bien");
  });
  it("sin ninguna llamada, caída; sin clave, sin configurar", () => {
    expect(a(null)).toBe("caida");
    expect(de(datos({ configurado: { antonio: false, editor: true, avisos: true, correo: true } }), "antonio").estado).toBe("sin_configurar");
  });
});

describe("las demás", () => {
  it("el PC cae a las 2 h; Garmin, a los 3 días sin datos", () => {
    expect(de(datos({ pc: "2026-12-10T10:30:00Z" }), "pc").estado).toBe("bien");
    expect(de(datos({ pc: "2026-12-10T10:10:00Z" }), "pc").estado).toBe("caida");
    expect(de(datos({ garmin: "2026-12-08" }), "garmin").estado).toBe("bien");
    expect(de(datos({ garmin: "2026-12-07" }), "garmin")).toMatchObject({ estado: "caida", detalle: "El último dato es del 7 dic" });
  });
  it("un banco: un fallo suelto se vigila; caducado o dos días sin leer, caído", () => {
    const b = (p: object) => evaluar(datos({ bancos: [{ id: "1", banco: "Banco X", estado: "active", valido_hasta: "2027-03-01T00:00:00Z", leido_en: "2026-12-10T05:47:00Z", ...p }] })).find((c) => c.id === "banco:1")!;
    expect(b({}).estado).toBe("bien");
    expect(b({ estado: "error", leido_en: "2026-12-09T05:47:00Z" }).estado).toBe("ojo");
    expect(b({ estado: "error", leido_en: "2026-12-01T05:47:00Z" }).estado).toBe("caida");
    expect(b({ estado: "expired" }).estado).toBe("caida");
    expect(b({ valido_hasta: "2026-12-10T00:00:00Z" }).estado).toBe("caida");
    expect(b({ valido_hasta: "2026-12-11T20:00:00Z" })).toMatchObject({ estado: "ojo", detalle: "El permiso caduca mañana" });
    expect(b({ leido_en: null }).estado).toBe("ojo");
  });
  it("dos cuentas del mismo banco se distinguen", () => {
    const b = (id: string, banco: string) => ({ id, banco, estado: "active", valido_hasta: null, leido_en: "2026-12-10T05:47:00Z" });
    expect(evaluar(datos({ bancos: [b("1", "Banco X"), b("2", "Banco X"), b("3", "Banco Y")] })).filter((c) => c.id.startsWith("banco:")).map((c) => c.nombre)).toEqual(["Banco X (1)", "Banco X (2)", "Banco Y"]);
  });
  it("el Editor sin trabajo está en reposo, aunque lleve semanas callado; con un montaje de más de un día sin tomar, caído", () => {
    expect(de(datos(), "editor").estado).toBe("reposo");
    expect(de(datos({ colaEditor: "2026-12-10T08:00:00Z" }), "editor").estado).toBe("bien");
    expect(de(datos({ colaEditor: "2026-12-08T08:00:00Z" }), "editor").estado).toBe("caida");
  });
  it("los avisos a Antonio: cuentan los fallos desde el último que llegó", () => {
    const fallosAvisos = ["2026-12-10T10:00:00Z", "2026-12-10T09:00:00Z"];
    expect(de(datos({ fallosAvisos }), "avisos").estado).toBe("caida");
    expect(de(datos({ fallosAvisos: ["2026-11-05T10:00:00Z", "2026-11-05T09:00:00Z"] }), "avisos").estado).toBe("bien"); // de antes de apuntar los que llegan
    expect(de(datos({ fallosAvisos, filas: [fila("avisos", { ultimo_ok: "2026-12-10T09:30:00+00:00" })] }), "avisos").estado).toBe("ojo");
    expect(de(datos({ fallosAvisos, filas: [fila("avisos", { ultimo_ok: "2026-12-10T11:00:00+00:00" })] }), "avisos").estado).toBe("bien");
  });
  it("el correo: sin clave, sin configurar; si el último falló, caído", () => {
    expect(de(datos({ configurado: { antonio: true, editor: true, avisos: true, correo: false } }), "correo").estado).toBe("sin_configurar");
    expect(de(datos({ filas: [fila("correo", { ultimo_ok: "2026-12-09T10:00:00Z", ultimo_fallo: "Resend: no", ultimo_fallo_en: "2026-12-10T10:00:00Z" })] }), "correo").estado).toBe("caida");
    expect(de(datos({ filas: [fila("correo", { ultimo_ok: "2026-12-10T11:00:00Z", ultimo_fallo_en: "2026-12-10T10:00:00Z" })] }), "correo").estado).toBe("bien");
  });
  it("lo que no se ha podido leer no se juzga", () => {
    const ids = evaluar(datos({ antonio: undefined, bancos: undefined, garmin: undefined, colaEditor: undefined })).map((c) => c.id);
    expect(ids).toEqual(["avisos", "pc", "correo"]);
  });
});

describe("qué se avisa", () => {
  const roto = datos({ garmin: "2026-12-01", pc: null });
  const ids = (d: DatosConexiones) => {
    const r = porAvisar(evaluar(d), d.filas);
    return [r.caen.map((c) => c.id), r.vuelven.map((c) => c.id)];
  };
  it("la caída se dice una vez, y la vuelta, otra", () => {
    expect(ids(roto)).toEqual([["pc", "garmin"], []]);
    expect(ids({ ...roto, filas: [fila("pc", { avisada: "caida" }), fila("garmin", { avisada: "caida" })] })).toEqual([[], []]);
    expect(ids(datos({ filas: [fila("pc", { avisada: "caida" })] }))).toEqual([[], ["pc"]]);
    expect(ids(datos())).toEqual([[], []]);
  });
  it("si cayó y volvió sin que saliera el correo, no se dice nada", () => {
    expect(ids(datos({ filas: [fila("pc", { estado: "caida", avisada: "ok" })] }))).toEqual([[], []]);
  });
  it("las silenciadas no avisan ni cuentan; y el propio correo tampoco se avisa por correo", () => {
    const d = { ...roto, filas: [fila("garmin", { silenciada: true }), fila("correo", { ultimo_fallo: "x", ultimo_fallo_en: AHORA })] };
    expect(ids(d)).toEqual([["pc"], []]);
    expect(caidas(evaluar(d)).map((c) => c.id)).toEqual(["pc", "correo"]);
  });
  it("lo que no se ha podido leer no cuenta como recuperado", () => {
    expect(ids(datos({ pc: undefined, filas: [fila("pc", { avisada: "caida" })] }))).toEqual([[], []]);
  });
});

describe("el correo", () => {
  const c = evaluar(datos({ garmin: "2026-12-01", bancos: [{ id: "1", banco: "Banco <b>X</b>", estado: "expired", valido_hasta: null, leido_en: null }] }));
  const [garmin, banco, pc] = ["garmin", "banco:1", "pc"].map((id) => c.find((x) => x.id === id)!);
  it("un asunto que se entiende sin abrirlo", () => {
    expect(correoDeCambios({ caen: [garmin], vuelven: [] }).asunto).toBe("Ha caído: Garmin");
    expect(correoDeCambios({ caen: [], vuelven: [pc] }).asunto).toBe("Vuelve a ir: Tu PC");
    expect(correoDeCambios({ caen: [garmin, pc], vuelven: [pc] }).asunto).toBe("Han caído: Garmin y Tu PC · Vuelve a ir: Tu PC");
    expect(correoDeCambios({ caen: [garmin, banco, pc], vuelven: [] }).asunto).toBe("Han caído: 3 conexiones");
  });
  it("dice qué hacer, enlaza a la pantalla y no mete HTML ajeno", () => {
    const { html, texto } = correoDeCambios({ caen: [garmin, banco], vuelven: [] });
    expect(texto).toContain("1. Abre Garmin Connect");
    for (const x of [html, texto]) expect(x).toContain("https://panel-jordi.vercel.app/conexiones");
    expect(html).toContain("Banco &lt;b&gt;X&lt;/b&gt;");
    expect(html).not.toContain("<b>X");
  });
});
