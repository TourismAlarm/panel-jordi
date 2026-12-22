import { describe, expect, it } from "vitest";
import { NO_SE, separarOpciones, TEXTO_NO_SE, textoRespuesta } from "./respuestas";

describe("respuestas de un toque", () => {
  it("saca las opciones del final, en la misma línea o en la siguiente", () => {
    const esperado = { pregunta: "¿Hay plano desde el ático?", opciones: ["Sí", "No", "Depende"] };
    expect(separarOpciones("¿Hay plano desde el ático? opciones: Sí | No | Depende")).toEqual(esperado);
    expect(separarOpciones("¿Hay plano desde el ático?\nOpciones: Sí|No | Depende | \n")).toEqual(esperado);
  });
  it("sin opciones de verdad, la pregunta queda como vino", () => {
    for (const t of ["¿Qué altura tiene?", "¿Qué opciones: grúa o pluma?", "¿Cuál? opciones: Sí |", "¿Cuál? opciones: a|b|c|d|e|f|g", "opciones: Sí | No"]) {
      expect(separarOpciones(t)).toEqual({ pregunta: t, opciones: [] });
    }
  });
  it("NO_SE se lee como una frase", () => {
    expect(textoRespuesta(NO_SE)).toBe(TEXTO_NO_SE);
    expect(textoRespuesta("12 metros")).toBe("12 metros");
    expect(textoRespuesta(null)).toBeNull();
  });
});
