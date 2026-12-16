import { CalendarClockIcon, ChevronRightIcon, ClipboardListIcon, PlusIcon } from "lucide-react";
import Link from "next/link";

import { EstadoVacio } from "@/components/layout/estado-vacio";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import type { RutinaDeAlumno } from "../consultas";
import {
  estadoRutina,
  inicioSiguiente,
  ordenarHistorial,
  textoEstado,
  textoRango,
} from "../estado";
import { ArmarSiguiente } from "./armar-siguiente";
import type { AlumnoOpcion } from "./selector-alumno";

const textoDias = (n: number) => (n === 0 ? "Sin días" : `${n} ${n === 1 ? "día" : "días"}`);

function FilaRutina({ rutina, detalle }: { rutina: RutinaDeAlumno; detalle: string }) {
  return (
    <li>
      <Link
        href={`/rutinas/${rutina.id}`}
        className="flex min-h-16 items-center gap-3 px-4 py-3 transition-colors hover:bg-muted/50 active:bg-muted"
      >
        <span className="min-w-0 flex-1">
          <span className="block truncate font-medium">{rutina.nombre}</span>
          <span className="block truncate text-sm text-muted-foreground">{detalle}</span>
        </span>
        <ChevronRightIcon className="size-5 shrink-0 text-muted-foreground" aria-hidden />
      </Link>
    </li>
  );
}

function Grupo({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <h3 className="text-sm font-medium text-muted-foreground">{titulo}</h3>
      <ul className="flex flex-col divide-y overflow-hidden rounded-2xl border bg-card">{children}</ul>
    </div>
  );
}

function TarjetaActual({
  alumnoId,
  rutina,
  alumnos,
  hoy,
  hayProximas,
}: {
  alumnoId: string;
  rutina: RutinaDeAlumno;
  alumnos: AlumnoOpcion[];
  hoy: string;
  hayProximas: boolean;
}) {
  const estado = estadoRutina(rutina, hoy);
  const terminada = estado.tipo === "terminada";
  const progreso =
    estado.tipo === "en-curso" && estado.semanas
      ? Math.min(100, Math.round((estado.semana / estado.semanas) * 100))
      : null;

  return (
    <div
      className={cn(
        "flex flex-col gap-3 rounded-2xl border bg-card p-4",
        !terminada && "border-primary/40",
      )}
    >
      <div className="min-w-0">
        <p className="text-xs font-semibold tracking-wide text-primary uppercase">
          {terminada ? "Última rutina" : "Rutina actual"}
        </p>
        <Link
          href={`/rutinas/${rutina.id}`}
          className="mt-0.5 block text-lg leading-snug font-semibold break-words underline-offset-4 hover:underline"
        >
          {rutina.nombre}
        </Link>
        <p className="text-sm text-muted-foreground">
          {[textoRango(rutina), textoDias(rutina.cantidadDias)].filter(Boolean).join(" · ")}
        </p>
      </div>

      <div className="flex flex-col gap-1.5">
        <p
          className={cn(
            "flex items-center gap-1.5 text-sm font-medium",
            terminada && "text-amber-700 dark:text-amber-400",
          )}
        >
          <CalendarClockIcon className="size-4 shrink-0" aria-hidden />
          {textoEstado(estado)}
          {terminada && !hayProximas && ". Armale la siguiente."}
        </p>
        {progreso !== null && (
          <div
            role="progressbar"
            aria-label="Avance de la rutina"
            aria-valuenow={progreso}
            aria-valuemin={0}
            aria-valuemax={100}
            className="h-1.5 overflow-hidden rounded-full bg-muted"
          >
            <div className="h-full rounded-full bg-primary" style={{ width: `${progreso}%` }} />
          </div>
        )}
      </div>

      <div className="grid grid-cols-2 gap-2 sm:flex">
        <Button variant={terminada && !hayProximas ? "outline" : "default"} asChild>
          <Link href={`/rutinas/${rutina.id}`}>Abrir</Link>
        </Button>
        <ArmarSiguiente
          rutina={{ id: rutina.id, nombre: rutina.nombre, alumno_id: alumnoId }}
          alumnos={alumnos}
          fechaInicial={inicioSiguiente(rutina, hoy)}
          destacado={terminada && !hayProximas}
        />
      </div>
    </div>
  );
}

/** Rutinas de la ficha del alumno: la actual destacada y el resto agrupado. */
export function HistorialRutinas({
  alumnoId,
  rutinas,
  alumnos,
  hoy,
}: {
  alumnoId: string;
  rutinas: RutinaDeAlumno[];
  alumnos: AlumnoOpcion[];
  hoy: string;
}) {
  const urlNueva = `/rutinas/nueva?alumno=${alumnoId}`;
  const { actual, proximas, anteriores, sinFecha } = ordenarHistorial(rutinas, hoy);

  return (
    <section aria-labelledby="titulo-rutinas" className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <h2 id="titulo-rutinas" className="text-lg font-semibold">
          Rutinas
        </h2>
        {rutinas.length > 0 && (
          <Button variant="outline" asChild>
            <Link href={urlNueva}>
              <PlusIcon /> Nueva
            </Link>
          </Button>
        )}
      </div>

      {rutinas.length === 0 ? (
        <EstadoVacio
          icono={ClipboardListIcon}
          titulo="Todavía no tiene rutinas"
          descripcion="Armale la primera, de cero o desde una plantilla."
          accion={
            <Button asChild>
              <Link href={urlNueva}>
                <PlusIcon /> Armar rutina
              </Link>
            </Button>
          }
        />
      ) : (
        <>
          {actual && (
            <TarjetaActual
              alumnoId={alumnoId}
              rutina={actual}
              alumnos={alumnos}
              hoy={hoy}
              hayProximas={proximas.length > 0}
            />
          )}
          {proximas.length > 0 && (
            <Grupo titulo={proximas.length === 1 ? "Próxima" : "Próximas"}>
              {proximas.map((r) => (
                <FilaRutina
                  key={r.id}
                  rutina={r}
                  detalle={`${textoEstado(estadoRutina(r, hoy))} · ${textoDias(r.cantidadDias)}`}
                />
              ))}
            </Grupo>
          )}
          {anteriores.length > 0 && (
            <Grupo titulo={`Anteriores (${anteriores.length})`}>
              {anteriores.map((r) => (
                <FilaRutina
                  key={r.id}
                  rutina={r}
                  detalle={`${textoRango(r)} · ${textoDias(r.cantidadDias)}`}
                />
              ))}
            </Grupo>
          )}
          {sinFecha.length > 0 && (
            <Grupo titulo="Sin fecha de inicio">
              {sinFecha.map((r) => (
                <FilaRutina key={r.id} rutina={r} detalle={textoDias(r.cantidadDias)} />
              ))}
            </Grupo>
          )}
        </>
      )}
    </section>
  );
}
