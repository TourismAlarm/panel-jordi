import { expect, it } from "vitest";
import { enlaceCarpeta } from "./drive";

it("va a la carpeta si se conoce; si no, la busca por el código del vídeo", () => {
  expect(enlaceCarpeta("GE_051", "1oYxAb")).toBe("https://drive.google.com/drive/folders/1oYxAb");
  expect(enlaceCarpeta("GE_044", null)).toBe("https://drive.google.com/drive/search?q=GE_044%20type%3Afolder");
});
