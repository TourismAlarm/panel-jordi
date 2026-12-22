import { NextResponse } from "next/server";
import { conBot } from "@/lib/bots/entrada";
import { buscarEnGuia, secciones } from "@/lib/bots/guia";
import { leerGuia } from "@/lib/bots/guia-archivos";

// GET /api/bots/guia — cómo se trabaja con el panel, siempre al día. ?seccion=publicaciones: esa parte del contrato. ?todo=1: entero.
export async function GET(request: Request) {
  return conBot(request, "guia:leer", async () => {
    const { version, normas, contrato } = await leerGuia();
    const q = new URL(request.url).searchParams;
    if (q.get("todo") === "1") return NextResponse.json({ version, contrato });
    const seccion = q.get("seccion");
    if (seccion !== null) {
      const texto = buscarEnGuia(contrato, seccion);
      return texto ? NextResponse.json({ version, contrato: texto }) : NextResponse.json({ error: "ninguna sección con ese nombre: mira el índice en GET /api/bots/guia" }, { status: 404 });
    }
    return NextResponse.json({ version, normas, indice: secciones(contrato).map((s) => s.titulo) });
  });
}
