"use server";

// Todo lo que la app escribe pasa por aquí: los formularios llaman a estas funciones.

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { correoPermitido } from "@/lib/acceso";
import { supabaseServidor } from "@/lib/supabase/server";
import { guardarRespuesta, preguntaDePanel } from "@/lib/datos/preguntas";
import { borrarPeticion, confirmarMaterial, correccionDePregunta, descartarProyecto, listarPeticiones, pedirCorreccion, pedirEdicionSinGuion, pedirGuionNuevo, pedirRevision } from "@/lib/datos/peticiones";
import { crearVideoDeGuion, decidirGuionPropuesto, decidirIdeaBot } from "@/lib/datos/bots";
import { avisarAntonio } from "@/lib/bots/aviso";
import { decidirEncargo } from "@/lib/datos/encargos";
import { decidirReglaYa, deshacerCambioDeRegla } from "@/lib/datos/reglas";
import { guardarRespuestaBandeja, marcarLeido } from "@/lib/datos/bandeja";
import { esMotivo } from "@/lib/estados";
import { PETICIONES_ACTIVAS } from "@/lib/funciones";

export type Resultado = { error?: string; ok?: boolean } | null;

// Login con email y contraseña de Supabase. Solo entra el correo de ALLOWED_EMAIL (también lo comprueba el proxy).
export async function entrar(_prev: Resultado, form: FormData): Promise<Resultado> {
  const email = String(form.get("email") ?? "").trim();
  const supabase = await supabaseServidor();
  const { error } = await supabase.auth.signInWithPassword({ email, password: String(form.get("password") ?? "") });
  if (error) return { error: "Email o contraseña incorrectos." };
  if (!correoPermitido(email)) {
    await supabase.auth.signOut();
    redirect("/acceso-denegado");
  }
  redirect("/");
}

export async function salir() {
  const supabase = await supabaseServidor();
  await supabase.auth.signOut();
  redirect("/login");
}

export async function responder(_prev: Resultado, form: FormData): Promise<Resultado> {
  const id = String(form.get("id") ?? "");
  const videoId = String(form.get("video_id") ?? "");
  const respuesta = String(form.get("respuesta") ?? "").trim();
  if (!respuesta) return { error: "Escribe algo antes de enviar." };

  const r = await guardarRespuesta(id, respuesta);
  if (r === "error") return { error: "No se ha podido guardar. Prueba otra vez." };
  if (r === "recogida") return { error: "Antonio ya la ha recogido. Recarga la página y usa «Corregir»." };

  const pregunta = await preguntaDePanel(id);
  if (pregunta) avisarAntonio({ evento: "pregunta_respondida", video_id: pregunta.video_id, clave: pregunta.clave, texto: pregunta.texto, respuesta });

  revalidatePath(`/elsa/videos/${videoId}`);
  revalidatePath("/responder");
  revalidatePath("/elsa");
  revalidatePath("/"); // Hoy: la cosa enlazada a este vídeo se tacha sola
  return { ok: true };
}

// Cambiar una respuesta que Antonio ya recogió: se le pide a él. El vídeo sale de la pregunta, no del formulario.
export async function corregirRespuesta(_prev: Resultado, form: FormData): Promise<Resultado> {
  if (!PETICIONES_ACTIVAS) return { error: "Todavía no está disponible." };
  const id = String(form.get("id") ?? "");
  const respuesta = String(form.get("respuesta") ?? "").trim();
  if (!respuesta) return { error: "Escribe la respuesta correcta." };

  const pregunta = await preguntaDePanel(id);
  if (!pregunta) return { error: "Esa pregunta ya no existe." };
  if (!pregunta.recogida_en) return { error: "Antonio aún no la ha recogido: recarga la página y cámbiala directamente." };
  if (pregunta.respuesta === respuesta) return { error: "Es la misma respuesta que ya tiene." };
  const abierta = correccionDePregunta(await listarPeticiones(), id);
  if (abierta?.estado === "pendiente" || abierta?.estado === "procesando") return { error: "Ya hay una corrección en marcha para esta pregunta." };

  const peticion = await pedirCorreccion(pregunta.video_id, id, respuesta);
  if (!peticion) return { error: "No se ha podido guardar. Prueba otra vez." };
  avisarAntonio({ evento: "respuesta_corregida", peticion_id: peticion, video_id: pregunta.video_id, clave: pregunta.clave, texto: pregunta.texto, respuesta });
  revalidatePath(`/elsa/videos/${pregunta.video_id}`);
  return { ok: true };
}

// «Este proyecto no»: sale de tu lista al momento y Antonio lo archiva (se le avisa aquí).
export async function descartar(_prev: Resultado, form: FormData): Promise<Resultado> {
  if (!PETICIONES_ACTIVAS) return { error: "Todavía no está disponible." };
  const videoId = String(form.get("video_id") ?? "");
  const motivo = String(form.get("motivo") ?? "");
  const texto = String(form.get("texto") ?? "").trim() || null;
  if (!videoId) return { error: "Falta el proyecto." };
  if (!esMotivo(motivo)) return { error: "Elige un motivo." };

  const peticion = await descartarProyecto(videoId, motivo, texto);
  if (!peticion) return { error: "No se ha podido guardar. Puede que ya esté descartado." };
  avisarAntonio({ evento: "proyecto_descartado", peticion_id: peticion, video_id: videoId, motivo, texto });
  revalidatePath("/", "layout");
  return { ok: true };
}

// Guion para otro trabajo: Antonio se lo pasa al Guionista.
export async function pedirGuion(_prev: Resultado, form: FormData): Promise<Resultado> {
  if (!PETICIONES_ACTIVAS) return { error: "Todavía no está disponible." };
  const texto = String(form.get("texto") ?? "").trim();
  const fecha = String(form.get("fecha") ?? "").trim() || null;
  if (!texto) return { error: "Cuenta qué trabajo es." };
  if (fecha && !/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return { error: "La fecha no es válida." };

  const peticion = await pedirGuionNuevo(texto, fecha);
  if (!peticion) return { error: "No se ha podido guardar. Prueba otra vez." };
  avisarAntonio({ evento: "guion_pedido", peticion_id: peticion, texto, fecha_trabajo: fecha });
  revalidatePath("/", "layout");
  redirect("/elsa");
}

// «Ya lo he grabado»: una urgencia sin guion. El proyecto se crea al momento.
export async function pedirEdicion(_prev: Resultado, form: FormData): Promise<Resultado> {
  if (!PETICIONES_ACTIVAS) return { error: "Todavía no está disponible." };
  const texto = String(form.get("texto") ?? "").trim();
  const fecha = String(form.get("fecha") ?? "").trim() || null;
  if (!texto) return { error: "Cuenta qué trabajo es." };
  if (fecha && !/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return { error: "La fecha no es válida." };

  if (!(await pedirEdicionSinGuion(texto, fecha))) return { error: "No se ha podido guardar. Prueba otra vez." };
  revalidatePath("/", "layout");
  redirect("/elsa");
}

// Revisar el montaje sin salir del panel: «Corte OK» (el corte), aprobar (el acabado), o pedir cambios con el texto de qué cambiar.
export async function revisarMontaje(_prev: Resultado, form: FormData): Promise<Resultado> {
  const videoId = String(form.get("video_id") ?? "");
  const tipo = String(form.get("tipo") ?? "");
  const texto = String(form.get("texto") ?? "").trim();
  if (!videoId) return { error: "Falta el proyecto." };
  if (tipo !== "aprobar" && tipo !== "cambios" && tipo !== "corte_ok") return { error: "Acción no válida." };
  if (tipo === "cambios" && !texto) return { error: "Escribe qué quieres cambiar." };

  const siempre = tipo === "cambios" && form.get("siempre") === "on";
  // Con encargo de la cola se decide al momento; si no, queda apuntada para que Antonio la cierre.
  const conEncargo = await decidirEncargo(videoId, tipo, texto, siempre);
  if (conEncargo === "error") return { error: "No se ha podido guardar. Prueba otra vez." };
  const peticion = conEncargo ? null : await pedirRevision(videoId, tipo, tipo === "cambios" ? texto : null, siempre);
  if (!conEncargo && !peticion) return { error: "No se ha podido guardar. Prueba otra vez." };
  avisarAntonio({ evento: "montaje_revisado", video_id: videoId, decision: tipo, texto: tipo === "cambios" ? texto : null, peticion_id: peticion });
  revalidatePath(`/elsa/videos/${videoId}`);
  revalidatePath("/elsa");
  revalidatePath("/"); // Hoy: la cosa enlazada a este vídeo se tacha sola
  return { ok: true };
}

// «Ya he subido todo el material»: hasta que lo pulsas, Antonio no encarga el montaje.
export async function materialListo(_prev: Resultado, form: FormData): Promise<Resultado> {
  const videoId = String(form.get("video_id") ?? "");
  if (!videoId) return { error: "Falta el proyecto." };
  const peticion = await confirmarMaterial(videoId);
  if (!peticion) return { error: "No se ha podido guardar. Prueba otra vez." };
  avisarAntonio({ evento: "material_listo", video_id: videoId, peticion_id: peticion });
  revalidatePath(`/elsa/videos/${videoId}`);
  revalidatePath("/elsa");
  revalidatePath("/"); // Hoy: la cosa enlazada a este vídeo se tacha sola
  return { ok: true };
}

// Lo que aprenden los agentes: sí / no / sí cambiada a una propuesta, quitar una activa, o deshacer el último cambio. Se aplica al momento.
export async function decidirRegla(_prev: Resultado, form: FormData): Promise<Resultado> {
  const id = String(form.get("id") ?? "");
  const que = String(form.get("decision") ?? "");
  const texto = String(form.get("texto") ?? "").trim() || null;
  if (!id) return { error: "Falta la regla." };
  if (que !== "si" && que !== "no" && que !== "quitar" && que !== "deshacer") return { error: "Acción no válida." };
  const r = que === "deshacer" ? await deshacerCambioDeRegla(id) : await decidirReglaYa(id, que, que === "si" ? texto : null);
  if (r === "error") return { error: "No se ha podido guardar. Prueba otra vez." };
  if (r === "cerrada") return { error: "Esa regla ha cambiado mientras tanto: recarga la página." };
  revalidatePath("/elsa/aprendizaje");
  revalidatePath("/elsa");
  revalidatePath("/");
  return { ok: true };
}

// Ideas de los bots: Me gusta (lista para el Guionista) · Descartar · volver a «por decidir». La nota va con la decisión.
export async function decidirIdea(_prev: Resultado, form: FormData): Promise<Resultado> {
  const id = String(form.get("id") ?? "");
  const que = String(form.get("decision") ?? "");
  const nota = String(form.get("nota") ?? "").trim() || null;
  if (!id) return { error: "Falta la idea." };
  if (que !== "me_gusta" && que !== "descartada" && que !== "nueva") return { error: "Acción no válida." };
  const r = await decidirIdeaBot(id, que, nota);
  if (r === "error") return { error: "No se ha podido guardar. Prueba otra vez." };
  if (r === "cerrada") return { error: "El Guionista ya la ha usado: no se puede cambiar." };
  if (que === "me_gusta") avisarAntonio({ evento: "idea_me_gusta", idea_id: id, titulo: r.titulo, nota_jordi: nota });
  revalidatePath("/elsa/ideas");
  revalidatePath("/");
  return { ok: true };
}

// Guiones de los bots: Aprobar (crea el proyecto GE al momento) · Pedir cambios (con texto) · Descartar · Deshacer.
export async function decidirGuion(_prev: Resultado, form: FormData): Promise<Resultado> {
  const id = String(form.get("id") ?? "");
  const que = String(form.get("decision") ?? "");
  const nota = String(form.get("nota") ?? "").trim() || null;
  if (!id) return { error: "Falta el guion." };
  if (que !== "aprobado" && que !== "cambios" && que !== "descartado" && que !== "propuesto") return { error: "Acción no válida." };
  if (que === "cambios" && !nota) return { error: "Escribe qué quieres cambiar." };
  const r = await decidirGuionPropuesto(id, que, nota);
  if (r === "error") return { error: "No se ha podido guardar. Prueba otra vez." };
  if (r === "cerrado") return { error: "Ya es un vídeo: no se puede cambiar desde aquí." };
  if (que === "cambios") avisarAntonio({ evento: "guion_cambios", guion_id: id, nota_jordi: nota });
  const videoId = que === "aprobado" ? await crearVideoDeGuion(id) : null;
  if (videoId) avisarAntonio({ evento: "guion_aprobado", guion_id: id, video_id: videoId });
  revalidatePath("/", "layout");
  if (que === "aprobado" && !videoId) return { error: "Guion aprobado, pero no se ha podido crear el proyecto. Prueba otra vez con «Crear proyecto»." };
  return { ok: true };
}

// Deshacer un descarte o una petición, mientras Antonio no la haya recogido.
export async function deshacer(_prev: Resultado, form: FormData): Promise<Resultado> {
  const id = String(form.get("id") ?? "");
  const r = await borrarPeticion(id);
  if (r === "error") return { error: "No se ha podido deshacer. Prueba otra vez." };
  if (r === "recogida") return { error: "Antonio ya lo ha recogido: díselo a él." };
  avisarAntonio({ evento: "peticion_deshecha", peticion_id: id });
  revalidatePath("/", "layout");
  return { ok: true };
}

// ── Bandeja común ─────────────────────────────────────────────
export async function leerAviso(form: FormData) {
  const id = String(form.get("id") ?? "");
  if (id) await marcarLeido(id);
  revalidatePath("/", "layout");
}

export async function responderAviso(_prev: Resultado, form: FormData): Promise<Resultado> {
  const id = String(form.get("id") ?? "");
  const respuesta = String(form.get("respuesta") ?? "").trim();
  if (!id) return { error: "Falta el aviso." };
  if (!respuesta) return { error: "Escribe algo antes de enviar." };
  if (!(await guardarRespuestaBandeja(id, respuesta))) return { error: "No se ha podido guardar. Prueba otra vez." };
  revalidatePath("/", "layout");
  return { ok: true };
}
