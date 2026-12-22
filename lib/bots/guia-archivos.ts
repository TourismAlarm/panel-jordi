import "server-only";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

// docs/ va con el despliegue (outputFileTracingIncludes en next.config.ts) y no cambia mientras dura: se lee una vez.
type Guia = { version: string; normas: string; contrato: string };
let guardada: Promise<Guia> | null = null;

export function leerGuia(): Promise<Guia> {
  guardada ??= leer().catch((e) => {
    guardada = null;
    throw e;
  });
  return guardada;
}

async function leer(): Promise<Guia> {
  const [normas, contrato] = await Promise.all([
    readFile(join(process.cwd(), "docs", "prompt-antonio.md"), "utf8"),
    readFile(join(process.cwd(), "docs", "bots-api.md"), "utf8"),
  ]);
  return { version: createHash("sha256").update(normas).update(contrato).digest("hex").slice(0, 10), normas, contrato };
}
