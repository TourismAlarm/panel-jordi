import "server-only";
import { preguntasAbiertas } from "@/lib/datos/preguntas";
import { aISODia } from "@/lib/fechas";
import { supabaseServidor } from "@/lib/supabase/server";
import { leerDecisiones } from "./decisiones";
import { vigente } from "./te-toca";

// Las preguntas abiertas que te tocan ahora: sin las de los vídeos que has aplazado o descartado en «Te toca».
export async function preguntasPorResponder() {
  const supabase = await supabaseServidor();
  const { data } = await supabase.auth.getClaims();
  const [preguntas, decisiones] = await Promise.all([preguntasAbiertas(), leerDecisiones(supabase, data?.claims?.sub as string).catch((e: Error) => (console.error("Responder · decisiones:", e.message), []))]);
  const hoy = aISODia();
  const fuera = new Set(decisiones.filter((d) => vigente(d, hoy)).map((d) => d.clave));
  return preguntas.filter((x) => !fuera.has(`video:${x.videoId}:preguntas`));
}
