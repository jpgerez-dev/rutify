import {
  CalendarClockIcon,
  CalendarIcon,
  CopyIcon,
  GitForkIcon,
  RepeatIcon,
  TargetIcon,
  UserIcon,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { VolverA } from "@/components/layout/volver-a";
import { Badge } from "@/components/ui/badge";
import { hoyISO } from "@/lib/fechas";
import { cn } from "@/lib/utils";
import { listarAlumnos } from "@/modulos/alumnos/consultas";
import { obtenerConfiguracion } from "@/modulos/configuracion/consultas";
import { BotonPdf } from "@/modulos/pdf/componentes/boton-pdf";
import { armarDatosPdf } from "@/modulos/pdf/datos";
import { AccionesRutina } from "@/modulos/rutinas/componentes/acciones-rutina";
import { ConstructorRutina } from "@/modulos/rutinas/componentes/constructor/constructor-rutina";
import { ProgresionesRutina } from "@/modulos/rutinas/componentes/progresiones-rutina";
import { obtenerRutina } from "@/modulos/rutinas/consultas";
import { estadoRutina, textoEstado, textoRango } from "@/modulos/rutinas/estado";

export async function generateMetadata(props: PageProps<"/rutinas/[id]">): Promise<Metadata> {
  const { id } = await props.params;
  const rutina = await obtenerRutina(id);
  return { title: rutina?.nombre ?? "Rutina" };
}

export default async function PaginaRutina(props: PageProps<"/rutinas/[id]">) {
  const { id } = await props.params;
  const [rutina, alumnos, configuracion] = await Promise.all([
    obtenerRutina(id),
    listarAlumnos(),
    obtenerConfiguracion(),
  ]);
  if (!rutina) notFound();

  const { alumno, origen } = rutina;
  const rango = textoRango(rutina);
  const estado = estadoRutina(rutina, hoyISO());

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-8">
      <div>
        <VolverA href={alumno ? "/rutinas" : "/rutinas?vista=plantillas"}>Rutinas</VolverA>

        <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <h1 className="text-2xl font-semibold tracking-tight break-words">{rutina.nombre}</h1>
            <ul className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm text-muted-foreground">
              <li>
                {alumno ? (
                  <Link
                    href={`/alumnos/${alumno.id}`}
                    className="inline-flex min-h-9 items-center gap-1.5 font-medium text-foreground underline-offset-4 hover:underline"
                  >
                    <UserIcon className="size-4 text-muted-foreground" aria-hidden />
                    {alumno.nombre} {alumno.apellido}
                  </Link>
                ) : (
                  <Badge variant="secondary" className="h-7 gap-1.5 px-2.5 text-sm">
                    <CopyIcon aria-hidden /> Plantilla
                  </Badge>
                )}
              </li>
              {rango && (
                <li className="inline-flex items-center gap-1.5">
                  <CalendarIcon className="size-4" aria-hidden />
                  {rango}
                </li>
              )}
              {rango ? (
                <li
                  className={cn(
                    "inline-flex items-center gap-1.5 font-medium",
                    estado.tipo === "terminada" ? "text-amber-700 dark:text-amber-400" : "text-foreground",
                  )}
                >
                  <CalendarClockIcon className="size-4" aria-hidden />
                  {textoEstado(estado)}
                </li>
              ) : rutina.semanas && (
                <li className="inline-flex items-center gap-1.5">
                  <RepeatIcon className="size-4" aria-hidden />
                  {rutina.semanas === 1 ? "1 semana" : `${rutina.semanas} semanas`}
                </li>
              )}
              {origen && (
                <li className="min-w-0">
                  <Link
                    href={`/rutinas/${origen.id}`}
                    className="inline-flex min-h-9 max-w-full items-center gap-1.5 underline-offset-4 hover:text-foreground hover:underline"
                  >
                    <GitForkIcon className="size-4 shrink-0" aria-hidden />
                    <span className="truncate">
                      {origen.esPlantilla ? "Desde la plantilla" : "Copia de"} «{origen.nombre}»
                    </span>
                  </Link>
                </li>
              )}
            </ul>
          </div>
          <div className="flex shrink-0 gap-2">
            <AccionesRutina
              rutina={{ id: rutina.id, nombre: rutina.nombre, alumno_id: rutina.alumno_id }}
              alumnos={alumnos}
              pdf={
                <BotonPdf
                  datos={armarDatosPdf(rutina, configuracion)}
                  variante={alumno ? "boton" : "icono"}
                />
              }
            />
          </div>
        </header>

        {(rutina.objetivo || rutina.notas) && (
          <div className="mt-4 flex flex-col gap-2 rounded-2xl border bg-muted/30 p-4 text-sm">
            {rutina.objetivo && (
              <p className="flex gap-2 whitespace-pre-wrap">
                <TargetIcon className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-label="Objetivo" />
                <span>{rutina.objetivo}</span>
              </p>
            )}
            {rutina.notas && (
              <details className="group">
                <summary className="flex min-h-11 cursor-pointer items-center font-medium">
                  Notas generales
                </summary>
                <p className="pb-1 whitespace-pre-wrap text-muted-foreground">{rutina.notas}</p>
              </details>
            )}
          </div>
        )}
      </div>

      <ConstructorRutina rutinaId={rutina.id} dias={rutina.dias} />

      <ProgresionesRutina rutinaId={rutina.id} semanas={rutina.semanas} progresiones={rutina.progresiones} />
    </div>
  );
}
