import { FormAviso } from "@/components/app/FormAviso";
import { TarjetaPropuesta } from "@/components/aprendizaje/TarjetaRegla";
import { TarjetaGuion } from "@/components/bots/TarjetaGuion";
import { TarjetaIdea } from "@/components/bots/TarjetaIdea";
import { FormPregunta } from "@/components/preguntas/FormPregunta";
import { MaterialListo } from "@/components/proyectos/MaterialListo";
import { RevisarMontaje } from "@/components/proyectos/RevisarMontaje";
import { Boton, Tarjeta } from "@/components/ui";
import { leerAviso } from "@/lib/acciones";
import { listarBandeja } from "@/lib/datos/bandeja";
import { guionesAbiertos, listarIdeas, revisionesDeGuiones, textosDeReglas } from "@/lib/datos/bots";
import { listarPeticiones, materialDeVideo, revisionDeVideo } from "@/lib/datos/peticiones";
import { preguntasAbiertas } from "@/lib/datos/preguntas";
import { agruparReglas, listarReglas } from "@/lib/datos/reglas";
import { obtenerVideo } from "@/lib/datos/videos";
import { propuestasPendientes } from "@/lib/finanzas/propuestas";
import type { Cosa } from "@/lib/hoy/te-toca";
import { PropuestasHoy } from "./PropuestasHoy";

// De las listas largas se enseñan unas pocas: al decidir una, entra la siguiente.
const POCAS = 3;
const quedan = (n: number) => n > POCAS && <p className="text-sm text-muted-foreground">Y {n - POCAS} más: salen al decidir estas.</p>;

// Lo que hace falta para resolver una cosa sin salir de Hoy: las mismas piezas que en su página.
export async function Resolver({ cosa, userId }: { cosa: Cosa; userId: string }) {
  const { accion, video: id } = cosa;

  if (accion === "preguntas" && id) {
    return (await preguntasAbiertas()).filter((x) => x.videoId === id).map(({ p }) => <FormPregunta key={p.id} videoId={id} p={p} />);
  }
  if ((accion === "material" || accion === "montaje") && id) {
    const [video, peticiones] = await Promise.all([obtenerVideo(id), listarPeticiones()]);
    if (!video) return null;
    if (accion === "montaje") return <RevisarMontaje videoId={id} estado={video.estado} montajeUrl={video.montaje_url} revision={revisionDeVideo(peticiones, id)} />;
    return <MaterialListo videoId={id} peticion={materialDeVideo(peticiones, id)} enDrive={video.estado === "material_listo"} carpeta={video.carpeta_drive_id} />;
  }
  if (accion === "ideas") {
    const nuevas = (await listarIdeas()).filter((i) => i.estado === "nueva");
    return <>{nuevas.slice(0, POCAS).map((i) => <TarjetaIdea key={i.id} idea={i} />)}{quedan(nuevas.length)}</>;
  }
  if (accion === "reglas") {
    const { porDecidir } = agruparReglas(await listarReglas());
    return <>{porDecidir.slice(0, POCAS).map((r) => <TarjetaPropuesta key={r.id} r={r} />)}{quedan(porDecidir.length)}</>;
  }
  if (accion === "guiones") {
    const guiones = (await guionesAbiertos()).filter((g) => g.estado === "propuesto");
    const [revisiones, reglas] = await Promise.all([revisionesDeGuiones(guiones.map((g) => g.id)), textosDeReglas()]);
    return <>{guiones.slice(0, POCAS).map((g) => <TarjetaGuion key={g.id} g={g} revisiones={revisiones.filter((r) => r.guion_id === g.id)} reglas={reglas} />)}{quedan(guiones.length)}</>;
  }
  if (accion === "bandeja") {
    const nuevos = (await listarBandeja()).filter((a) => a.estado === "nuevo");
    return (
      <>
        {nuevos.slice(0, POCAS).map((a) => (
          <Tarjeta key={a.id}>
            <strong>{a.titulo}</strong>
            {a.cuerpo && <p className="whitespace-pre-line">{a.cuerpo}</p>}
            {a.tipo === "pregunta" ? (
              <FormAviso id={a.id} />
            ) : (
              <form action={leerAviso}>
                <input type="hidden" name="id" value={a.id} />
                <Boton type="submit" variante="secundario" compacto>Marcar como leído</Boton>
              </form>
            )}
          </Tarjeta>
        ))}
        {quedan(nuevos.length)}
      </>
    );
  }
  if (accion === "propuestas") return <PropuestasHoy items={await propuestasPendientes(userId)} />;
  return null;
}
