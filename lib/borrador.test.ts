import { describe, expect, it } from "vitest";
import { borrarBorrador, claveBorrador, guardarBorrador, leerBorrador } from "./borrador";

function memoria() {
  const m = new Map<string, string>();
  return () => ({ getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) });
}
const clave = claveBorrador("p1", "¿Qué altura tiene?");

describe("borrador de una respuesta", () => {
  it("se guarda, se lee y se borra al enviar", () => {
    const a = memoria();
    guardarBorrador(clave, "Unos 12", "", a);
    expect(leerBorrador(clave, a)).toBe("Unos 12");
    borrarBorrador(clave, a);
    expect(leerBorrador(clave, a)).toBeNull();
  });
  it("vacío o igual que lo enviado no es un borrador", () => {
    const a = memoria();
    guardarBorrador(clave, "Unos 12", "", a);
    guardarBorrador(clave, "12 metros", "12 metros", a);
    expect(leerBorrador(clave, a)).toBeNull();
    guardarBorrador(clave, "  ", "12 metros", a);
    expect(leerBorrador(clave, a)).toBeNull();
  });
  it("si la pregunta se reescribe, el borrador viejo no sale; un salto de línea no cuenta", () => {
    expect(claveBorrador("p1", "¿Qué peso tiene?")).not.toBe(clave);
    expect(claveBorrador("p1", "¿Qué  altura\ntiene? ")).toBe(clave);
  });
  it("con el almacenamiento bloqueado no falla", () => {
    const roto = () => { throw new Error("SecurityError"); };
    expect(() => guardarBorrador(clave, "x", "", roto)).not.toThrow();
    expect(leerBorrador(clave, roto)).toBeNull();
  });
});
