// Respuestas de un toque. El guionista acaba la pregunta con «opciones: Sí | No | Depende» y el panel las enseña como botones.
// Van dentro del texto de la pregunta: así valen igual las que manda Antonio y las que suba el PC, sin columna aparte.

// «No lo sé, sigue sin esto»: el guionista no espera el dato y escribe el guion sin él.
export const NO_SE = "NO_SE";
export const TEXTO_NO_SE = "No lo sé, sigue sin esto";

const MAX_OPCIONES = 6;

export function separarOpciones(texto: string): { pregunta: string; opciones: string[] } {
  const m = texto.match(/^([\s\S]*\S)\s*\bopciones:([^\n]*\|[^\n]*)\s*$/i);
  if (!m) return { pregunta: texto, opciones: [] };
  const opciones = [...new Set(m[2].split("|").map((o) => o.trim()).filter(Boolean))];
  // Con una sola o con demasiadas no son botones: se deja la pregunta como vino.
  if (opciones.length < 2 || opciones.length > MAX_OPCIONES) return { pregunta: texto, opciones: [] };
  return { pregunta: m[1], opciones };
}

export const textoRespuesta = (respuesta: string | null) => (respuesta === NO_SE ? TEXTO_NO_SE : respuesta);
