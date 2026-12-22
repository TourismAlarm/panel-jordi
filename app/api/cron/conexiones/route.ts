import { NextRequest, NextResponse } from "next/server";
import { revisarConexiones } from "@/lib/conexiones/revisar";
import { cronNoAutorizado } from "@/lib/cron-auth";
import { duenoId } from "@/lib/datos/dueno";

export const maxDuration = 60;

// GET /api/cron/conexiones — lo llama Vercel una vez por hora durante el día. Son varias líneas en vercel.json porque
// el plan gratuito solo deja que cada cron corra una vez al día. Mira qué ha caído o ha vuelto y lo cuenta por correo.
export async function GET(request: NextRequest) {
  const denegado = cronNoAutorizado(request);
  if (denegado) return denegado;
  try {
    const r = await revisarConexiones(await duenoId());
    console.log("🔌 Conexiones:", JSON.stringify(r));
    return NextResponse.json(r);
  } catch (e) {
    const message = e instanceof Error ? e.message : "Error revisando las conexiones";
    console.error("❌ cron conexiones:", message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
