import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { EncabezadoPagina } from "@/components/layout/encabezado-pagina";
import { VolverA } from "@/components/layout/volver-a";
import { listarAlumnos } from "@/modulos/alumnos/consultas";
import { FormularioRutina } from "@/modulos/rutinas/componentes/formulario-rutina";
import { obtenerRutina } from "@/modulos/rutinas/consultas";
import { aValoresRutina } from "@/modulos/rutinas/esquemas";

export const metadata: Metadata = { title: "Editar rutina" };

export default async function PaginaEditarRutina(props: PageProps<"/rutinas/[id]/editar">) {
  const { id } = await props.params;
  const [rutina, alumnos] = await Promise.all([obtenerRutina(id), listarAlumnos()]);
  if (!rutina) notFound();

  return (
    <div className="mx-auto max-w-2xl">
      <VolverA href={`/rutinas/${id}`}>{rutina.nombre}</VolverA>
      <EncabezadoPagina titulo="Editar datos de la rutina" />
      <FormularioRutina
        modo="editar"
        rutinaId={id}
        alumnos={alumnos}
        valoresIniciales={aValoresRutina(rutina)}
      />
    </div>
  );
}
