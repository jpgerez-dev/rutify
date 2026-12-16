"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2Icon } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

import { actualizarRutina, crearRutina } from "../acciones";
import { VALORES_INICIALES_RUTINA, esquemaRutina, type DatosRutina } from "../esquemas";
import { SelectorAlumno, type AlumnoOpcion } from "./selector-alumno";

type Props = {
  alumnos: AlumnoOpcion[];
  valoresIniciales: DatosRutina;
} & ({ modo: "crear"; rutinaId?: undefined } | { modo: "editar"; rutinaId: string });

export function FormularioRutina({ modo, rutinaId, alumnos, valoresIniciales }: Props) {
  const router = useRouter();
  const [pendiente, iniciarTransicion] = useTransition();

  const form = useForm<DatosRutina>({
    resolver: zodResolver(esquemaRutina),
    defaultValues: valoresIniciales,
    mode: "onTouched",
  });
  const { errors } = form.formState;
  const alumnoId = useWatch({ control: form.control, name: "alumno_id" });

  const onSubmit = form.handleSubmit((datos) => {
    iniciarTransicion(async () => {
      const resultado =
        modo === "crear" ? await crearRutina(datos) : await actualizarRutina(rutinaId, datos);

      if (!resultado.ok) {
        for (const [campo, mensajes] of Object.entries(resultado.erroresCampos ?? {})) {
          if (campo in VALORES_INICIALES_RUTINA) {
            form.setError(campo as keyof DatosRutina, { message: mensajes[0] });
          }
        }
        toast.error(resultado.error);
        return;
      }

      toast.success(modo === "crear" ? "Rutina creada. Ahora agregale los días." : "Cambios guardados.");
      router.push(`/rutinas/${resultado.datos.id}`);
    });
  });

  const urlCancelar = rutinaId ? `/rutinas/${rutinaId}` : "/rutinas";

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-8">
      <fieldset disabled={pendiente} className="contents">
        <FieldGroup>
          <Field data-invalid={Boolean(errors.nombre)}>
            <FieldLabel htmlFor="nombre">Nombre *</FieldLabel>
            <Input
              id="nombre"
              autoComplete="off"
              autoCapitalize="sentences"
              placeholder="Ej.: Hipertrofia 4 días"
              aria-invalid={Boolean(errors.nombre)}
              {...form.register("nombre")}
            />
            <FieldError errors={[errors.nombre]} />
          </Field>

          <Field data-invalid={Boolean(errors.alumno_id)}>
            <FieldLabel htmlFor="alumno_id">Alumno</FieldLabel>
            <Controller
              control={form.control}
              name="alumno_id"
              render={({ field }) => (
                <SelectorAlumno
                  id="alumno_id"
                  valor={field.value}
                  onCambiar={field.onChange}
                  alumnos={alumnos}
                  etiquetaPlantilla="Ninguno: guardar como plantilla"
                  invalido={Boolean(errors.alumno_id)}
                />
              )}
            />
            <FieldDescription>
              {alumnoId
                ? "La rutina va a aparecer en la ficha del alumno."
                : "Las plantillas no tienen alumno: después las copiás para cada uno."}
            </FieldDescription>
            <FieldError errors={[errors.alumno_id]} />
          </Field>

          <div className="grid grid-cols-2 gap-5">
            {alumnoId && (
              <Field data-invalid={Boolean(errors.fecha_inicio)}>
                <FieldLabel htmlFor="fecha_inicio">Empieza el</FieldLabel>
                <Input
                  id="fecha_inicio"
                  type="date"
                  aria-invalid={Boolean(errors.fecha_inicio)}
                  {...form.register("fecha_inicio")}
                />
                <FieldError errors={[errors.fecha_inicio]} />
              </Field>
            )}
            <Field data-invalid={Boolean(errors.semanas)}>
              <FieldLabel htmlFor="semanas">Semanas</FieldLabel>
              <Input
                id="semanas"
                type="number"
                inputMode="numeric"
                min={1}
                max={52}
                placeholder="Ej.: 4"
                aria-invalid={Boolean(errors.semanas)}
                {...form.register("semanas")}
              />
              <FieldError errors={[errors.semanas]} />
            </Field>
          </div>

          <Field data-invalid={Boolean(errors.objetivo)}>
            <FieldLabel htmlFor="objetivo">Objetivo</FieldLabel>
            <Textarea
              id="objetivo"
              rows={2}
              placeholder="Ej.: ganar fuerza en los básicos"
              aria-invalid={Boolean(errors.objetivo)}
              {...form.register("objetivo")}
            />
            <FieldError errors={[errors.objetivo]} />
          </Field>

          <Field data-invalid={Boolean(errors.notas)}>
            <FieldLabel htmlFor="notas">Notas</FieldLabel>
            <Textarea
              id="notas"
              rows={3}
              placeholder="Indicaciones generales: entrada en calor, cardio, alimentación…"
              aria-invalid={Boolean(errors.notas)}
              {...form.register("notas")}
            />
            <FieldDescription>Salen en el PDF debajo de la rutina.</FieldDescription>
            <FieldError errors={[errors.notas]} />
          </Field>
        </FieldGroup>
      </fieldset>

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button variant="outline" size="lg" asChild>
          <Link href={urlCancelar} aria-disabled={pendiente}>
            Cancelar
          </Link>
        </Button>
        <Button type="submit" size="lg" disabled={pendiente} className="sm:min-w-40">
          {pendiente && <Loader2Icon className="animate-spin" />}
          {pendiente ? "Guardando…" : modo === "crear" ? "Crear y armar" : "Guardar cambios"}
        </Button>
      </div>
    </form>
  );
}
