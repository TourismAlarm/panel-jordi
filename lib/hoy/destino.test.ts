import { describe, expect, it } from "vitest";
import { claveCosa, cosaResuelta, destino, estadoCosas } from "./prioridades";

const abierto = (videos: string[]) => ({ videos, bandeja: 0, documentos: [] });

describe("enlace deducido del vídeo que nombra la cosa", () => {
  it("un vídeo: a su ficha, y a las preguntas si va de eso", () => {
    expect(destino({ texto: "GE_050: contesta las 5 preguntas del reto" })).toEqual({ enlace: "/elsa/videos/GE_050#preguntas", automatica: true });
    expect(destino({ texto: "GE_049: falta grabarlo" })).toEqual({ enlace: "/elsa/videos/GE_049", automatica: false });
  });
  it("ninguno o varios: sin enlace. El de Antonio manda", () => {
    expect(destino({ texto: "Llamar al gestor" }).enlace).toBeUndefined();
    expect(destino({ texto: "GE_044 y GE_045: grabar" }).enlace).toBeUndefined();
    expect(destino({ texto: "GE_044: grabar", enlace: "/elsa" })).toEqual({ enlace: "/elsa", automatica: true });
  });
  it("solo se tachan solas las preguntas: grabar o montar no se dan por hechos", () => {
    const preguntas = { texto: "GE_050: contesta las 5 preguntas" };
    expect(cosaResuelta(preguntas, abierto(["GE_050"]))).toBe(false);
    expect(cosaResuelta(preguntas, abierto([]))).toBe(true);
    expect(cosaResuelta({ texto: "GE_062: falta que lo montes" }, abierto([]))).toBeNull();
  });
  it("no cambia la clave ni lo que lee Antonio", () => {
    const p = { texto: "GE_050: contesta las 5 preguntas" };
    expect(claveCosa(p)).toBe("texto:ge 050 contesta las 5 preguntas");
    const [c] = estadoCosas([p], {}, abierto([]));
    expect(c).toMatchObject({ hecha: true, como: "sola" });
    expect(c.enlace).toBeUndefined();
  });
});
