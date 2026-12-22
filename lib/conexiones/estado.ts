// Conexiones: qué va, qué ha caído y cómo se arregla. Lógica pura (pruebas en estado.test.ts).
import { enlaceChat } from "@/lib/arnes/agentes";
import { aISODia, diasHasta, formatearDiaCorto, formatearFechaHora, instanteMadrid, sumarDias } from "@/lib/fechas";

// bien · ojo (falla algo, pero aún no hay que hacer nada) · caida · reposo (no tiene trabajo) · sin_configurar
export type EstadoConexion = "bien" | "ojo" | "caida" | "reposo" | "sin_configurar";

export type Conexion = {
  id: string;
  nombre: string;
  hace: string; // para qué sirve, en una línea
  estado: EstadoConexion;
  ultima: string | null; // última señal: un momento ISO o un día AAAA-MM-DD
  detalle: string;
  arreglo: string[]; // qué hacer, paso a paso
  enlace?: { texto: string; href: string };
  silenciada: boolean;
};

const HORA_MS = 3_600_000;
const DIA_MS = 24 * HORA_MS;

// Antonio pasa cada hora de 7:15 a 20:20 y de noche calla. Por eso el silencio solo cuenta en su horario.
const ABRE = "07:30";
const CIERRA = "20:30";
export const LIMITE_ANTONIO_H = 5; // con menos hay huecos normales (se han visto de 4 h)
export const LIMITE_PC_H = 2; // sube los datos cada 15 min
const LIMITE_COLA_H = 24;
const LIMITE_GARMIN_DIAS = 3; // lo normal es tener los datos de ayer
const DIAS_FALLO_AVISO = 3; // hay al menos un aviso al día: un fallo más viejo ya no dice nada de cómo va ahora
const LIMITE_BANCO_H = 48; // se lee una vez al día
const TOPE_DIAS = 7;

// Horas de silencio dentro del horario de día (7:30 a 20:30 en Madrid). A partir de una semana da igual cuántas.
export function horasDeSilencio(ultima: string, ahora: number): number {
  const desde = Math.max(new Date(ultima).getTime(), ahora - TOPE_DIAS * DIA_MS);
  const fin = aISODia(new Date(ahora));
  let ms = 0;
  for (let d = aISODia(new Date(desde)); d <= fin; d = sumarDias(d, 1)) {
    ms += Math.max(0, Math.min(ahora, instanteMadrid(d, CIERRA)) - Math.max(desde, instanteMadrid(d, ABRE)));
  }
  return ms / HORA_MS;
}

export type FilaEstado = {
  id: string;
  estado: string;
  desde: string | null;
  revisado_en: string | null;
  avisada: string;
  silenciada: boolean;
  ultimo_ok: string | null;
  ultimo_fallo: string | null;
  ultimo_fallo_en: string | null;
};

export type EnlaceBancario = { id: string; banco: string; estado: string; valido_hasta: string | null; leido_en: string | null };

type Hueco<T> = T | undefined; // undefined = no se ha podido leer: esa conexión no se juzga
export type DatosConexiones = {
  ahora: number;
  configurado: { antonio: boolean; editor: boolean; avisos: boolean; correo: boolean };
  antonio: Hueco<string | null>; // última llamada a la API del panel
  editor: Hueco<string | null>;
  colaEditor: Hueco<string | null>; // el encargo más viejo que nadie ha tomado
  pc: Hueco<string | null>;
  garmin: Hueco<string | null>; // día del último dato
  bancos: Hueco<EnlaceBancario[]>;
  fallosAvisos: Hueco<string[]>; // cuándo falló cada aviso del panel a Antonio, lo más nuevo primero
  filas: FilaEstado[];
};

const cuando = (iso: string) => formatearFechaHora(iso);

export function evaluar(d: DatosConexiones): Conexion[] {
  const fila = new Map(d.filas.map((f) => [f.id, f]));
  const lista: Conexion[] = [];
  const poner = (c: Omit<Conexion, "silenciada">) => lista.push({ ...c, silenciada: fila.get(c.id)?.silenciada ?? false });

  if (d.antonio !== undefined) {
    const base = { id: "antonio", nombre: "Antonio", hace: "Lee y escribe en el panel cada hora", ultima: d.antonio };
    if (!d.configurado.antonio) poner({ ...base, estado: "sin_configurar", detalle: "Falta su clave", arreglo: ["Pon BOTS_API_KEY_ANTONIO en Vercel y dale la misma clave a Antonio."] });
    else if (d.antonio && horasDeSilencio(d.antonio, d.ahora) < LIMITE_ANTONIO_H) poner({ ...base, estado: "bien", detalle: "Pasa por el panel a su hora", arreglo: [] });
    else
      poner({
        ...base,
        estado: "caida",
        detalle: d.antonio ? `No llama al panel desde el ${cuando(d.antonio)}` : "Aún no ha llamado nunca al panel",
        arreglo: ["Abre Grok Bot y mira si Antonio está en marcha y le queda saldo.", "Escríbele: «Pasa por el panel y dime qué falla».", "Si dice «no autorizado», su clave ya no es la de Vercel (BOTS_API_KEY_ANTONIO)."],
        enlace: { texto: "Ver sus rutinas", href: "/antonio" },
      });
  }

  if (d.fallosAvisos !== undefined) {
    const ok = fila.get("avisos")?.ultimo_ok ?? null;
    const fallos = d.fallosAvisos.filter((f) => new Date(f).getTime() > Math.max(ok ? new Date(ok).getTime() : 0, d.ahora - DIAS_FALLO_AVISO * DIA_MS));
    const base = { id: "avisos", nombre: "Avisos a Antonio", hace: "Le dicen al momento lo que decides", ultima: ok };
    if (!d.configurado.avisos) poner({ ...base, estado: "sin_configurar", detalle: "Faltan sus claves", arreglo: ["Pon GROKBOT_WEBHOOK_URL y GROKBOT_WEBHOOK_KEY en Vercel."] });
    else if (fallos.length >= 2)
      poner({
        ...base,
        estado: "caida",
        detalle: `Los últimos ${fallos.length} avisos no han llegado`,
        arreglo: ["Antonio se entera igual cuando pasa cada hora, pero tarda más.", "En Grok Bot, mira si la dirección o la clave del webhook han cambiado y ponlas en Vercel."],
        enlace: { texto: "Ver los fallos", href: "/elsa/actividad/bots?bot=antonio" },
      });
    else if (fallos.length) poner({ ...base, estado: "ojo", detalle: "El último aviso no llegó. Se vuelve a probar con el siguiente", arreglo: [] });
    else poner({ ...base, estado: "bien", detalle: ok ? "Le llegan" : "Sin fallos", arreglo: [] });
  }

  if (d.pc !== undefined) {
    const vivo = !!d.pc && horasDeSilencio(d.pc, d.ahora) < LIMITE_PC_H;
    poner({
      id: "pc",
      nombre: "Tu PC",
      hace: "Sube los vídeos y guiones de ELSA",
      ultima: d.pc,
      estado: vivo ? "bien" : "caida",
      detalle: vivo ? "Sube los datos cada poco" : d.pc ? `No sube nada desde el ${cuando(d.pc)}` : "Aún no ha subido nada",
      arreglo: vivo ? [] : ["Enciende el PC y comprueba que tiene internet.", "Espera 15 minutos: se pone al día solo.", "Si sigue igual, en el Programador de tareas de Windows ejecuta a mano la tarea que sincroniza el panel."],
    });
  }

  if (d.garmin !== undefined) {
    const atraso = d.garmin ? diasHasta(aISODia(new Date(d.ahora)), d.garmin) : null;
    const vivo = atraso !== null && atraso < LIMITE_GARMIN_DIAS;
    const chat = enlaceChat("salud");
    poner({
      id: "garmin",
      nombre: "Garmin",
      hace: "Sueño, pasos y entrenos del reloj",
      ultima: d.garmin,
      estado: vivo ? "bien" : "caida",
      detalle: vivo ? "Llegan los datos del reloj" : d.garmin ? `El último dato es del ${formatearDiaCorto(d.garmin)}` : "Aún no hay ningún dato",
      arreglo: vivo ? [] : ["Abre Garmin Connect en el móvil y mira si el reloj ha sincronizado.", "Si ahí están los datos, la sesión del bot de Salud ha caducado: pídele que vuelva a entrar en Garmin."],
      enlace: vivo || !chat ? undefined : { texto: "Abrir el chat de Salud", href: chat },
    });
  }

  for (const [i, b] of (d.bancos ?? []).entries()) {
    const iguales = d.bancos!.filter((x) => x.banco === b.banco);
    const nombre = iguales.length > 1 ? `${b.banco} (${iguales.indexOf(d.bancos![i]) + 1})` : b.banco;
    const base = { id: `banco:${b.id}`, nombre, hace: "Saldos y movimientos", ultima: b.leido_en };
    const dias = b.valido_hasta ? diasHasta(aISODia(new Date(b.valido_hasta)), aISODia(new Date(d.ahora))) : null;
    const caducado = b.estado === "expired" || (!!b.valido_hasta && new Date(b.valido_hasta).getTime() < d.ahora);
    const parado = b.leido_en ? d.ahora - new Date(b.leido_en).getTime() > LIMITE_BANCO_H * HORA_MS : b.estado !== "active";
    if (caducado || parado)
      poner({
        ...base,
        estado: "caida",
        detalle: caducado ? "El permiso del banco ha caducado" : b.leido_en ? `No se puede leer desde el ${cuando(b.leido_en)}` : "Aún no se ha podido leer",
        arreglo: ["Vuelve a conectar el banco: te lleva a su web para que des permiso otra vez."],
        enlace: { texto: "Reconectar el banco", href: "/finanzas/ajustes" },
      });
    else if (!b.leido_en) poner({ ...base, estado: "ojo", detalle: "Recién conectado: se lee mañana por la mañana", arreglo: [] });
    else if (b.estado !== "active") poner({ ...base, estado: "ojo", detalle: "La última lectura falló. Mañana se vuelve a probar", arreglo: [] });
    else if (dias !== null && dias <= 7) poner({ ...base, estado: "ojo", detalle: `El permiso caduca ${dias === 0 ? "hoy" : dias === 1 ? "mañana" : `en ${dias} días`}`, arreglo: ["Renuévalo antes para no perder movimientos."], enlace: { texto: "Renovar el permiso", href: "/finanzas/ajustes" } });
    else poner({ ...base, estado: "bien", detalle: "Se lee cada día", arreglo: [] });
  }

  if (d.editor !== undefined && d.colaEditor !== undefined) {
    const base = { id: "editor", nombre: "Editor", hace: "Monta los vídeos que le encargas", ultima: d.editor };
    const horas = d.colaEditor ? (d.ahora - new Date(d.colaEditor).getTime()) / HORA_MS : 0;
    if (!d.configurado.editor) poner({ ...base, estado: "sin_configurar", detalle: "Falta su clave", arreglo: ["Pon BOTS_API_KEY_EDITOR en Vercel y dale la misma clave al Editor."] });
    else if (horas > LIMITE_COLA_H)
      poner({
        ...base,
        estado: "caida",
        detalle: `Tiene un montaje en la cola desde el ${cuando(d.colaEditor!)} y nadie lo ha tomado`,
        arreglo: ["Pon en marcha el Editor en el PC.", "Si ya no montas con él, pulsa «No me avises de esta»."],
        enlace: { texto: "Ver los vídeos", href: "/elsa" },
      });
    else poner({ ...base, estado: d.colaEditor ? "bien" : "reposo", detalle: d.colaEditor ? "Tiene trabajo en la cola" : "Sin montajes en la cola", arreglo: [] });
  }

  {
    const f = fila.get("correo");
    const falla = !!f?.ultimo_fallo_en && (!f.ultimo_ok || new Date(f.ultimo_fallo_en) > new Date(f.ultimo_ok));
    const base = { id: "correo", nombre: "Avisos por correo", hace: "Te escriben cuando algo cae y cuando vuelve", ultima: f?.ultimo_ok ?? null };
    if (!d.configurado.correo)
      poner({
        ...base,
        estado: "sin_configurar",
        detalle: "Falta la clave de Resend: aún no te puede escribir",
        arreglo: ["Crea una cuenta gratis en Resend con el mismo correo con el que entras aquí.", "En «API Keys», crea una clave con permiso para enviar.", "En Vercel, guárdala como RESEND_API_KEY en Production y vuelve a desplegar."],
        enlace: { texto: "Abrir Resend", href: "https://resend.com/api-keys" },
      });
    else if (falla) poner({ ...base, estado: "caida", detalle: `El último correo no salió: ${f!.ultimo_fallo ?? "sin motivo"}`, arreglo: ["Comprueba que la cuenta de Resend usa el mismo correo con el que entras aquí.", "Si has cambiado la clave, ponla en Vercel (RESEND_API_KEY).", "Después, envía un correo de prueba."], enlace: { texto: "Abrir Resend", href: "https://resend.com/emails" } });
    else poner({ ...base, estado: "bien", detalle: f?.ultimo_ok ? "Llegan" : "Listos. Envía uno de prueba para comprobarlo", arreglo: [] });
  }

  return lista;
}

// Caídas que cuentan: las silenciadas no.
export const caidas = (c: Conexion[]) => c.filter((x) => x.estado === "caida" && !x.silenciada);

export type Cambios = { caen: Conexion[]; vuelven: Conexion[] };

// Lo que falta por decir por correo. Se compara con lo último avisado, no con la última comprobación:
// si un correo no sale, se vuelve a intentar; si algo cae y vuelve sin haber avisado, no se dice nada.
export function porAvisar(conexiones: Conexion[], filas: FilaEstado[]): Cambios {
  const avisada = new Map(filas.map((f) => [f.id, f.avisada]));
  const suyas = conexiones.filter((c) => c.id !== "correo" && c.estado !== "sin_configurar" && !c.silenciada);
  return {
    caen: suyas.filter((c) => c.estado === "caida" && avisada.get(c.id) !== "caida"),
    vuelven: suyas.filter((c) => c.estado !== "caida" && avisada.get(c.id) === "caida"),
  };
}
