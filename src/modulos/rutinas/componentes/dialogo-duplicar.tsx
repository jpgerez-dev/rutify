"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2Icon, UserPlusIcon } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { hoyISO } from "@/lib/fechas";

import { duplicarRutina } from "../acciones";
import { esquemaDuplicar, nombreCopia, type DatosDuplicar } from "../esquemas";
import { SelectorAlumno, type AlumnoOpcion } from "./selector-alumno";

/**
 * - usar:      plantilla → rutina de un alumno (el alumno es obligatorio).
 * - duplicar:  copia para el mismo alumno (próxima etapa), otro alumno o una plantilla.
 * - plantilla: copia sin alumno de una rutina, para reusarla.
 */
export type ModoDuplicar = "usar" | "duplicar" | "plantilla";

export type RutinaADuplicar = { id: string; nombre: string; alumno_id: string | null };

const TEXTOS: Record<ModoDuplicar, { titulo: string; descripcion: string; boton: string }> = {
  usar: {
    titulo: "Usar plantilla",
    descripcion:
      "Se crea una rutina para el alumno con una copia de los días, los ejercicios y la progresión. La plantilla no cambia.",
    boton: "Crear rutina",
  },
  duplicar: {
    titulo: "Duplicar",
    descripcion:
      "Se copian los días, los ejercicios con sus series y repeticiones, y la progresión. Sirve para la próxima etapa del mismo alumno o para pasársela a otro.",
    boton: "Duplicar",
  },
  plantilla: {
    titulo: "Guardar como plantilla",
    descripcion:
      "Se guarda una copia sin alumno para reusarla con otros. Esta rutina no cambia.",
    boton: "Guardar plantilla",
  },
};

function valoresIniciales(
  modo: ModoDuplicar,
  rutina: RutinaADuplicar,
  alumnoInicial: string | undefined,
  fechaInicial: string | undefined,
): DatosDuplicar {
  const fecha_inicio = fechaInicial ?? hoyISO();
  switch (modo) {
    case "usar":
      return { nombre: rutina.nombre, alumno_id: alumnoInicial ?? "", fecha_inicio };
    case "duplicar":
      return { nombre: nombreCopia(rutina.nombre), alumno_id: rutina.alumno_id ?? "", fecha_inicio };
    case "plantilla":
      return { nombre: rutina.nombre, alumno_id: "", fecha_inicio: "" };
  }
}

function FormularioDuplicar({
  modo,
  rutina,
  alumnos,
  alumnoInicial,
  fechaInicial,
  onCancelar,
}: {
  modo: ModoDuplicar;
  rutina: RutinaADuplicar;
  alumnos: AlumnoOpcion[];
  alumnoInicial?: string;
  fechaInicial?: string;
  onCancelar: () => void;
}) {
  const router = useRouter();
  const [pendiente, iniciarTransicion] = useTransition();
  const form = useForm<DatosDuplicar>({
    resolver: zodResolver(esquemaDuplicar),
    defaultValues: valoresIniciales(modo, rutina, alumnoInicial, fechaInicial),
  });
  const { errors } = form.formState;
  const alumnoId = useWatch({ control: form.control, name: "alumno_id" });
  const textos = TEXTOS[modo];

  const onSubmit = form.handleSubmit((datos) => {
    if (modo === "usar" && !datos.alumno_id) {
      form.setError("alumno_id", { message: "Elegí un alumno." });
      return;
    }
    iniciarTransicion(async () => {
      const resultado = await duplicarRutina(rutina.id, datos);
      if (!resultado.ok) {
        for (const [campo, mensajes] of Object.entries(resultado.erroresCampos ?? {})) {
          if (campo === "nombre" || campo === "alumno_id" || campo === "fecha_inicio") {
            form.setError(campo, { message: mensajes[0] });
          }
        }
        toast.error(resultado.error);
        return;
      }
      const alumno = alumnos.find((a) => a.id === datos.alumno_id);
      toast.success(
        alumno ? `Rutina creada para ${alumno.nombre} ${alumno.apellido}.` : "Plantilla creada.",
      );
      router.push(`/rutinas/${resultado.datos.id}`);
    });
  });

  if (modo === "usar" && alumnos.length === 0) {
    return (
      <div className="flex flex-col gap-4">
        <p className="text-sm text-muted-foreground">
          Para usar una plantilla primero tenés que cargar al alumno.
        </p>
        <Button asChild>
          <Link href="/alumnos/nuevo">
            <UserPlusIcon /> Cargar alumno
          </Link>
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-6">
      <fieldset disabled={pendiente} className="contents">
        <FieldGroup>
          {modo !== "plantilla" && (
            <Field data-invalid={Boolean(errors.alumno_id)}>
              <FieldLabel htmlFor="duplicar-alumno">{modo === "usar" ? "Alumno" : "Para"}</FieldLabel>
              <Controller
                control={form.control}
                name="alumno_id"
                render={({ field }) => (
                  <SelectorAlumno
                    id="duplicar-alumno"
                    valor={field.value}
                    onCambiar={field.onChange}
                    alumnos={alumnos}
                    permitirPlantilla={modo !== "usar"}
                    etiquetaPlantilla="Ninguno: guardar como plantilla"
                    invalido={Boolean(errors.alumno_id)}
                  />
                )}
              />
              <FieldError errors={[errors.alumno_id]} />
            </Field>
          )}

          <Field data-invalid={Boolean(errors.nombre)}>
            <FieldLabel htmlFor="duplicar-nombre">Nombre</FieldLabel>
            <Input
              id="duplicar-nombre"
              autoComplete="off"
              aria-invalid={Boolean(errors.nombre)}
              {...form.register("nombre")}
            />
            <FieldError errors={[errors.nombre]} />
          </Field>

          {alumnoId && (
            <Field data-invalid={Boolean(errors.fecha_inicio)}>
              <FieldLabel htmlFor="duplicar-fecha">Empieza el</FieldLabel>
              <Input
                id="duplicar-fecha"
                type="date"
                aria-invalid={Boolean(errors.fecha_inicio)}
                {...form.register("fecha_inicio")}
              />
              <FieldDescription>Podés dejarla vacía.</FieldDescription>
              <FieldError errors={[errors.fecha_inicio]} />
            </Field>
          )}
        </FieldGroup>
      </fieldset>

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onCancelar} disabled={pendiente}>
          Cancelar
        </Button>
        <Button type="submit" disabled={pendiente}>
          {pendiente && <Loader2Icon className="animate-spin" />}
          {pendiente ? "Copiando…" : textos.boton}
        </Button>
      </DialogFooter>
    </form>
  );
}

export function DialogoDuplicar({
  modo,
  rutina,
  alumnos,
  alumnoInicial,
  fechaInicial,
  titulo,
  abierto,
  onCambiarAbierto,
}: {
  modo: ModoDuplicar;
  rutina: RutinaADuplicar | null;
  alumnos: AlumnoOpcion[];
  alumnoInicial?: string;
  /** Fecha de inicio sugerida (por defecto, hoy). */
  fechaInicial?: string;
  /** Para cambiar el título por defecto del modo. */
  titulo?: string;
  abierto: boolean;
  onCambiarAbierto: (abierto: boolean) => void;
}) {
  const textos = TEXTOS[modo];
  return (
    <Dialog open={abierto && rutina !== null} onOpenChange={onCambiarAbierto}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{titulo ?? textos.titulo}</DialogTitle>
          <DialogDescription>
            {rutina && modo === "usar" ? <>«{rutina.nombre}». </> : null}
            {textos.descripcion}
          </DialogDescription>
        </DialogHeader>
        {rutina && (
          <FormularioDuplicar
            key={`${modo}-${rutina.id}`}
            modo={modo}
            rutina={rutina}
            alumnos={alumnos}
            alumnoInicial={alumnoInicial}
            fechaInicial={fechaInicial}
            onCancelar={() => onCambiarAbierto(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
