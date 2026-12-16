import type { Metadata } from "next";

import { EncabezadoPagina } from "@/components/layout/encabezado-pagina";
import { VolverA } from "@/components/layout/volver-a";
import { hoyISO } from "@/lib/fechas";
import { listarAlumnos } from "@/modulos/alumnos/consultas";
import { FormularioRutina } from "@/modulos/rutinas/componentes/formulario-rutina";
import { VALORES_INICIALES_RUTINA } from "@/modulos/rutinas/esquemas";

export const metadata: Metadata = { title: "Nueva rutina" };

export default async function PaginaNuevaRutina(props: PageProps<"/rutinas/nueva">) {
  const { alumno: alumnoParam } = await props.searchParams;
  const alumnos = await listarAlumnos();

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
        titulo="Nueva rutina"
        descripcion="Primero los datos generales; después armás los días y los ejercicios."
      />
      <FormularioRutina
        modo="crear"
        alumnos={alumnos}
        valoresIniciales={{
          ...VALORES_INICIALES_RUTINA,
          alumno_id: alumno?.id ?? "",
          fecha_inicio: alumno ? hoyISO() : "",
        }}
      />
    </div>
  );
}
