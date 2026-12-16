"use client";

import { ChevronRightIcon, EyeIcon } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

import type { RutinaResumen } from "../consultas";
import type { DatosRutina } from "../esquemas";
import { DialogoDuplicar, type RutinaADuplicar } from "./dialogo-duplicar";
import { FormularioRutina } from "./formulario-rutina";
import type { AlumnoOpcion } from "./selector-alumno";

function detalle(plantilla: RutinaResumen): string {
  return [
    `${plantilla.cantidadDias} ${plantilla.cantidadDias === 1 ? "día" : "días"}`,
    plantilla.semanas && `${plantilla.semanas} ${plantilla.semanas === 1 ? "semana" : "semanas"}`,
  ]
    .filter(Boolean)
    .join(" · ");
}

/**
 * Alta de rutina: si hay plantillas, se puede partir de una (se copia entera
 * para el alumno) o empezar de cero con el formulario.
 */
export function NuevaRutina({
  alumnos,
  plantillas,
  alumnoInicial,
  valoresIniciales,
}: {
  alumnos: AlumnoOpcion[];
  plantillas: RutinaResumen[];
  alumnoInicial?: string;
  valoresIniciales: DatosRutina;
}) {
  const [elegida, setElegida] = useState<{ abierto: boolean; plantilla: RutinaADuplicar | null }>({
    abierto: false,
    plantilla: null,
  });

  const formulario = <FormularioRutina modo="crear" alumnos={alumnos} valoresIniciales={valoresIniciales} />;
  if (plantillas.length === 0) return formulario;

  return (
    <>
      <Tabs defaultValue="plantilla" className="gap-5">
        <TabsList className="grid h-11 w-full grid-cols-2 md:h-9">
          <TabsTrigger value="plantilla">Desde una plantilla</TabsTrigger>
          <TabsTrigger value="cero">De cero</TabsTrigger>
        </TabsList>

        <TabsContent value="plantilla" className="flex flex-col gap-3">
          <p className="text-sm text-muted-foreground">
            Elegí una plantilla: se copian los días, los ejercicios y la progresión. Después la
            ajustás para el alumno sin tocar la plantilla.
          </p>
          <ul className="flex flex-col divide-y overflow-hidden rounded-2xl border bg-card">
            {plantillas.map((plantilla) => (
              <li key={plantilla.id} className="flex items-center">
                <button
                  type="button"
                  onClick={() =>
                    setElegida({
                      abierto: true,
                      plantilla: { id: plantilla.id, nombre: plantilla.nombre, alumno_id: null },
                    })
                  }
                  className="flex min-h-16 min-w-0 flex-1 items-center gap-3 py-3 pl-4 text-left transition-colors hover:bg-muted/50 active:bg-muted"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{plantilla.nombre}</span>
                    <span className="block truncate text-sm text-muted-foreground">
                      {detalle(plantilla)}
                    </span>
                  </span>
                  <ChevronRightIcon className="size-5 shrink-0 text-muted-foreground" aria-hidden />
                </button>
                <Link
                  href={`/rutinas/${plantilla.id}`}
                  aria-label={`Ver la plantilla ${plantilla.nombre}`}
                  className="mx-1.5 grid size-11 shrink-0 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                >
                  <EyeIcon className="size-5" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </TabsContent>

        {/* forceMount: lo escrito en el formulario no se pierde al cambiar de pestaña. */}
        <TabsContent value="cero" forceMount className="data-[state=inactive]:hidden">
          {formulario}
        </TabsContent>
      </Tabs>

      <DialogoDuplicar
        modo="usar"
        rutina={elegida.plantilla}
        alumnos={alumnos}
        alumnoInicial={alumnoInicial}
        abierto={elegida.abierto}
        onCambiarAbierto={(abierto) => setElegida((e) => ({ ...e, abierto }))}
      />
    </>
  );
}
