import type { Metadata } from "next";

import { EncabezadoPagina } from "@/components/layout/encabezado-pagina";
import { VolverA } from "@/components/layout/volver-a";
import { hoyISO } from "@/lib/fechas";
import { listarAlumnos } from "@/modulos/alumnos/consultas";
import { NuevaRutina } from "@/modulos/rutinas/componentes/nueva-rutina";
import { listarRutinas } from "@/modulos/rutinas/consultas";
import { VALORES_INICIALES_RUTINA } from "@/modulos/rutinas/esquemas";

export const metadata: Metadata = { title: "Nueva rutina" };

export default async function PaginaNuevaRutina(props: PageProps<"/rutinas/nueva">) {
  const { alumno: alumnoParam } = await props.searchParams;
  const [alumnos, rutinas] = await Promise.all([listarAlumnos(), listarRutinas()]);
  const plantillas = rutinas.filter((r) => !r.alumno);

  // Desde la ficha del alumno llega ?alumno=<id>: se preselecciona y se vuelve ahí.
  const alumno = typeof alumnoParam === "string" ? alumnos.find((a) => a.id === alumnoParam) : undefined;

  return (
    <div className="mx-auto max-w-2xl">
      {alumno ? (
        <VolverA href={`/alumnos/${alumno.id}`}>
          {alumno.nombre} {alumno.apellido}
        </VolverA>
      ) : (
        <VolverA href="/rutinas">Rutinas</VolverA>
      )}
      <EncabezadoPagina
        titulo={alumno ? `Nueva rutina para ${alumno.nombre}` : "Nueva rutina"}
        descripcion={
          plantillas.length > 0
            ? "Partí de una plantilla o empezá de cero."
            : "Primero los datos generales; después armás los días y los ejercicios."
        }
      />
      <NuevaRutina
        alumnos={alumnos}
        plantillas={plantillas}
        alumnoInicial={alumno?.id}
        valoresIniciales={{
          ...VALORES_INICIALES_RUTINA,
          alumno_id: alumno?.id ?? "",
          fecha_inicio: alumno ? hoyISO() : "",
        }}
      />
    </div>
  );
}
