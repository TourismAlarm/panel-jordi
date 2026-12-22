// El correo de «ha caído» y «ha vuelto». Lógica pura: sin la hora de envío, para que el mismo aviso dé siempre el mismo texto.
import type { Cambios, Conexion } from "./estado";

const PANTALLA = "https://panel-jordi.vercel.app/conexiones";

const escapar = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const nombres = (c: Conexion[]) => (c.length < 3 ? c.map((x) => x.nombre).join(" y ") : `${c.length} conexiones`);

export function correoDeCambios({ caen, vuelven }: Cambios): { asunto: string; html: string; texto: string } {
  const partes = [caen.length ? `${caen.length > 1 ? "Han" : "Ha"} caído: ${nombres(caen)}` : null, vuelven.length ? `${vuelven.length > 1 ? "Vuelven" : "Vuelve"} a ir: ${nombres(vuelven)}` : null];
  const asunto = partes.filter(Boolean).join(" · ");

  const texto = [
    ...caen.flatMap((c) => [`${c.nombre} ha caído`, c.detalle, ...c.arreglo.map((a, i) => `${i + 1}. ${a}`), ""]),
    ...vuelven.flatMap((c) => [`${c.nombre} vuelve a ir`, c.detalle, ""]),
    `Todas las conexiones: ${PANTALLA}`,
  ].join("\n");

  const bloque = (c: Conexion, titulo: string, color: string) =>
    `<div style="border-left:4px solid ${color};padding:4px 0 4px 14px;margin:0 0 22px"><p style="font-size:18px;font-weight:700;margin:0 0 4px">${escapar(titulo)}</p><p style="margin:0 0 8px">${escapar(c.detalle)}</p>${
      c.arreglo.length ? `<ol style="margin:0;padding-left:20px">${c.arreglo.map((a) => `<li style="margin:0 0 4px">${escapar(a)}</li>`).join("")}</ol>` : ""
    }</div>`;
  const html = `<div style="font-family:system-ui,sans-serif;font-size:16px;line-height:1.45;color:#1a1a1a;max-width:520px">${caen.map((c) => bloque(c, `${c.nombre} ha caído`, "#c62828")).join("")}${vuelven
    .map((c) => bloque({ ...c, arreglo: [] }, `${c.nombre} vuelve a ir`, "#2e7d32"))
    .join("")}<p style="margin:0"><a href="${PANTALLA}" style="display:inline-block;background:#1a1a1a;color:#fff;padding:12px 18px;border-radius:8px;text-decoration:none;font-weight:700">Abrir Conexiones</a></p></div>`;
  return { asunto, html, texto };
}
