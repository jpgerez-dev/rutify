"use client";

import {
  ChevronRightIcon,
  ClipboardListIcon,
  CopyIcon,
  PlusIcon,
  SearchIcon,
  SearchXIcon,
  XIcon,
} from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useMemo, useRef } from "react";

import { EstadoVacio } from "@/components/layout/estado-vacio";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { formatearFecha } from "@/lib/fechas";
import { coincideBusqueda } from "@/lib/texto";
import { actualizarParametroURL } from "@/lib/url";

import type { RutinaResumen } from "../consultas";

const VISTAS = ["alumnos", "plantillas"] as const;
type Vista = (typeof VISTAS)[number];

function detalle(rutina: RutinaResumen): string {
  return [
    rutina.fecha_inicio && `Desde ${formatearFecha(rutina.fecha_inicio)}`,
    rutina.semanas && `${rutina.semanas} ${rutina.semanas === 1 ? "semana" : "semanas"}`,
    `${rutina.cantidadDias} ${rutina.cantidadDias === 1 ? "día" : "días"}`,
  ]
    .filter(Boolean)
    .join(" · ");
}

export function ListaRutinas({ rutinas }: { rutinas: RutinaResumen[] }) {
  const searchParams = useSearchParams();
  const busqueda = searchParams.get("q") ?? "";
  const vistaParam = searchParams.get("vista");
  const vista: Vista = VISTAS.includes(vistaParam as Vista) ? (vistaParam as Vista) : "alumnos";
  const inputBusqueda = useRef<HTMLInputElement>(null);

  const cantidades = useMemo(
    () => ({
      alumnos: rutinas.filter((r) => r.alumno).length,
      plantillas: rutinas.filter((r) => !r.alumno).length,
    }),
    [rutinas],
  );

  const filtradas = useMemo(
    () =>
      rutinas.filter((r) => {
        if (vista === "alumnos" ? !r.alumno : r.alumno) return false;
        const texto = [r.nombre, r.alumno?.nombre, r.alumno?.apellido].filter(Boolean).join(" ");
        return coincideBusqueda(texto, busqueda);
      }),
    [rutinas, vista, busqueda],
  );

  if (rutinas.length === 0) {
    return (
      <EstadoVacio
        icono={ClipboardListIcon}
        titulo="Todavía no armaste rutinas"
        descripcion="Creá una rutina para un alumno, o una plantilla para reusar con varios."
        accion={
          <Button asChild size="lg">
            <Link href="/rutinas/nueva">
              <PlusIcon /> Nueva rutina
            </Link>
          </Button>
        }
      />
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <SearchIcon
            className="pointer-events-none absolute top-1/2 left-3 size-4.5 -translate-y-1/2 text-muted-foreground"
            aria-hidden
          />
          <Input
            ref={inputBusqueda}
            type="search"
            enterKeyHint="search"
            placeholder="Buscar por rutina o alumno"
            aria-label="Buscar rutinas"
            defaultValue={busqueda}
            onChange={(e) => actualizarParametroURL("q", e.target.value)}
            className="pr-10 pl-10 [&::-webkit-search-cancel-button]:hidden"
          />
          {busqueda && (
            <button
              type="button"
              aria-label="Borrar búsqueda"
              onClick={() => {
                if (inputBusqueda.current) {
                  inputBusqueda.current.value = "";
                  inputBusqueda.current.focus();
                }
                actualizarParametroURL("q", "");
              }}
              className="absolute top-1/2 right-1 grid size-9 -translate-y-1/2 place-items-center rounded-md text-muted-foreground hover:text-foreground"
            >
              <XIcon className="size-4" />
            </button>
          )}
        </div>

        <Tabs value={vista} onValueChange={(v) => actualizarParametroURL("vista", v, "alumnos")}>
          <TabsList className="grid h-11 w-full grid-cols-2 sm:w-auto md:h-9">
            <TabsTrigger value="alumnos">
              De alumnos <span className="text-muted-foreground tabular-nums">{cantidades.alumnos}</span>
            </TabsTrigger>
            <TabsTrigger value="plantillas">
              Plantillas <span className="text-muted-foreground tabular-nums">{cantidades.plantillas}</span>
            </TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      {filtradas.length === 0 ? (
        <EstadoVacio
          icono={busqueda ? SearchXIcon : vista === "plantillas" ? CopyIcon : ClipboardListIcon}
          titulo={busqueda ? "No hay rutinas que coincidan" : vista === "plantillas" ? "No tenés plantillas" : "No tenés rutinas de alumnos"}
          descripcion={
            busqueda
              ? `No encontramos "${busqueda}".`
              : vista === "plantillas"
                ? "Creá una rutina sin alumno, o guardá la de un alumno como plantilla desde su menú (⋮), para reusarla con otros."
                : "Creá una rutina y elegí para qué alumno es."
          }
        />
      ) : (
        <ul className="flex flex-col divide-y overflow-hidden rounded-2xl border bg-card">
          {filtradas.map((rutina) => (
            <li key={rutina.id}>
              <Link
                href={`/rutinas/${rutina.id}`}
                className="flex min-h-16 items-center gap-3 px-4 py-3 transition-colors hover:bg-muted/50 active:bg-muted"
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{rutina.nombre}</span>
                  {rutina.alumno && (
                    <span className="block truncate text-sm">
                      {rutina.alumno.nombre} {rutina.alumno.apellido}
                    </span>
                  )}
                  <span className="block truncate text-sm text-muted-foreground">{detalle(rutina)}</span>
                </span>
                <ChevronRightIcon className="size-5 shrink-0 text-muted-foreground" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
