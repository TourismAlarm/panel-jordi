import "server-only";
import { Resend } from "resend";

// Sin dominio propio, Resend deja enviar desde esta dirección, pero solo al correo de la cuenta de Resend. Aquí basta: solo te escribe a ti.
const REMITENTE = "Panel Jordi <onboarding@resend.dev>";

export const correoConfigurado = () => !!process.env.RESEND_API_KEY && !!process.env.ALLOWED_EMAIL;

// Correos a ti mismo (avisos de conexiones). Solo se escribe al correo propietario.
// `clave`: si la misma llega dos veces en 24 h, Resend envía el correo una sola vez.
export async function enviarCorreo(p: { asunto: string; html: string; texto?: string; clave?: string }) {
  const apiKey = process.env.RESEND_API_KEY;
  const para = process.env.ALLOWED_EMAIL;
  if (!apiKey || !para) throw new Error("Faltan RESEND_API_KEY o ALLOWED_EMAIL.");
  const { data, error } = await new Resend(apiKey).emails.send({ from: process.env.RESEND_FROM || REMITENTE, to: para, subject: p.asunto, html: p.html, text: p.texto }, p.clave ? { idempotencyKey: p.clave } : undefined);
  if (error) throw new Error(`Resend: ${error.message}`);
  return data;
}
