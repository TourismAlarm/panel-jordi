import type { Metadata } from "next";
import { ProbarCorreo, Silenciar } from "@/components/conexiones/Botones";
import { Aviso, BotonEnlace, Etiqueta, Fila, Lista, Pantalla, Punto, Seccion, Tarjeta, type Tono } from "@/components/ui";
import { caidas, type Conexion, type EstadoConexion } from "@/lib/conexiones/estado";
import { leerConexiones } from "@/lib/conexiones/leer";
import { diaRelativo, fecha, haceCuanto, plural } from "@/lib/formato";
import { supabaseServidor } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Conexiones" };

const ESTADO: Record<EstadoConexion, { texto: string; tono: Tono }> = {
  bien: { texto: "Va bien", tono: "bien" },
  ojo: { texto: "Vigílala", tono: "ojo" },
  caida: { texto: "Caída", tono: "mal" },
  reposo: { texto: "Sin trabajo", tono: "neutro" },
  sin_configurar: { texto: "Sin configurar", tono: "ojo" },
};

// Un día suelto («2026-12-14») no tiene hora: se enseña como día.
const senal = (u: string | null) => (!u ? "nunca" : u.length === 10 ? diaRelativo(`${u}T12:00:00Z`).toLowerCase() : haceCuanto(u));

// Una conexión que necesita algo: qué pasa, desde cuándo y qué hacer, paso a paso.
function Ficha({ c }: { c: Conexion }) {
  const { texto, tono } = ESTADO[c.estado];
  return (
    <Tarjeta tono={tono}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-lg font-bold">{c.nombre}</h3>
        <Etiqueta tono={tono}>{texto}</Etiqueta>
      </div>
      <p>{c.detalle}</p>
      <p className="text-sm text-muted-foreground">
        {c.hace}
        {c.estado === "ojo" && c.ultima && ` · última señal: ${senal(c.ultima)}`}
      </p>
      {c.arreglo.length > 0 && (
        <ol className="m-0 flex list-decimal flex-col gap-1 pl-5">
          {c.arreglo.map((a) => (
            <li key={a}>{a}</li>
          ))}
        </ol>
      )}
      <div className="flex flex-wrap gap-2">
        {c.enlace && (
          <BotonEnlace href={c.enlace.href} externo={!c.enlace.href.startsWith("/")} compacto>
            {c.enlace.texto}
          </BotonEnlace>
        )}
        {c.id === "correo" ? c.estado !== "sin_configurar" && <ProbarCorreo /> : c.estado === "caida" && <Silenciar id={c.id} nombre={c.nombre} silenciada={false} />}
      </div>
    </Tarjeta>
  );
}

export default async function Conexiones() {
  const { data } = await (await supabaseServidor()).auth.getClaims();
  const { conexiones, fallos, revisado } = await leerConexiones(data?.claims?.sub as string);
  const activas = conexiones.filter((c) => !c.silenciada);
  const orden: EstadoConexion[] = ["caida", "sin_configurar", "ojo"];
  const mal = activas.filter((c) => orden.includes(c.estado)).sort((a, b) => orden.indexOf(a.estado) - orden.indexOf(b.estado));
  const bien = activas.filter((c) => !orden.includes(c.estado));
  const silenciadas = conexiones.filter((c) => c.silenciada);
  const n = caidas(conexiones).length;
  const correo = conexiones.find((c) => c.id === "correo");
  // La vigilancia también puede pararse: corre cada hora de 7 a 22, así que 14 h sin ella es que ha fallado.
  const parada = revisado !== null && Date.now() - new Date(revisado).getTime() > 14 * 3_600_000;

  return (
    <Pantalla titulo="Conexiones" subtitulo={n ? `${plural(n, "conexión caída", "conexiones caídas")}` : fallos.length ? "No se han podido mirar todas" : "Nada caído"}>
      {fallos.length > 0 && <Aviso tono="mal">No se ha podido leer: {fallos.join(", ")}.</Aviso>}
      {parada && <Aviso tono="mal">La comprobación automática no corre desde el {fecha(revisado)}. Lo de abajo está al día, pero no te llegarán avisos.</Aviso>}

      {mal.length > 0 && (
        <Seccion titulo="Necesitan algo" cuenta={mal.length}>
          {mal.map((c) => (
            <Ficha key={c.id} c={c} />
          ))}
        </Seccion>
      )}

      {bien.length > 0 && (
        <Seccion titulo="Van bien" cuenta={bien.length}>
          <Lista>
            {bien.map((c) => (
              <Fila key={c.id} inicio={<Punto tono={ESTADO[c.estado].tono} titulo={ESTADO[c.estado].texto} />} titulo={c.nombre} detalle={c.estado === "reposo" || (c.id === "correo" && !c.ultima) ? c.detalle : c.hace} fin={c.ultima ? senal(c.ultima) : undefined} />
            ))}
          </Lista>
          {correo?.estado === "bien" && (
            <div className="flex flex-wrap gap-2">
              <ProbarCorreo />
            </div>
          )}
        </Seccion>
      )}

      {silenciadas.length > 0 && (
        <Seccion titulo="Sin avisos">
          {silenciadas.map((c) => (
            <Tarjeta key={c.id}>
              <p className="font-semibold">{c.nombre}</p>
              <p className="text-sm text-muted-foreground">
                {c.detalle}
              </p>
              <div className="flex flex-wrap gap-2">
                <Silenciar id={c.id} nombre={c.nombre} silenciada />
              </div>
            </Tarjeta>
          ))}
        </Seccion>
      )}

      <p className="text-sm text-muted-foreground">
        El panel las mira solo cada hora, de la mañana a la noche{revisado ? `. Última vez: ${haceCuanto(revisado)}` : ". Aún no ha hecho la primera comprobación"}.
      </p>
    </Pantalla>
  );
}
