"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2Icon, PlusIcon, TrendingUpIcon, XIcon } from "lucide-react";
import { useOptimistic, useState, useTransition } from "react";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

import { agregarProgresion, eliminarProgresion } from "../acciones";
import type { Progresion } from "../consultas";
import { esquemaProgresion, type DatosProgresion } from "../esquemas";
import { esProvisorio, idProvisorio } from "./constructor/contexto";

type Operacion = { tipo: "agregar"; progresion: Progresion } | { tipo: "quitar"; id: string };

function aplicar(progresiones: Progresion[], op: Operacion): Progresion[] {
  if (op.tipo === "quitar") return progresiones.filter((p) => p.id !== op.id);
  return [...progresiones, op.progresion].sort((a, b) => a.semana - b.semana || a.orden - b.orden);
}

/** Semanas para elegir: las de la rutina (o 12 si no se definió), sin esconder las ya cargadas. */
function opcionesSemana(semanas: number | null, progresiones: Progresion[]): number[] {
  const maximo = Math.max(semanas ?? 12, ...progresiones.map((p) => p.semana));
  return Array.from({ length: maximo }, (_, i) => i + 1);
}

/** Sugerencia para la próxima carga: la semana siguiente a la última. */
function proximaSemana(progresiones: Progresion[], maximo: number): number {
  const ultima = progresiones.at(-1)?.semana ?? 0;
  return Math.min(ultima + 1, maximo);
}

export function ProgresionesRutina({
  rutinaId,
  semanas,
  progresiones,
}: {
  rutinaId: string;
  semanas: number | null;
  progresiones: Progresion[];
}) {
  const [lista, aplicarOptimista] = useOptimistic(progresiones, aplicar);
  const [, iniciarCambio] = useTransition();
  const [guardando, iniciarGuardado] = useTransition();
  const [formularioAbierto, setFormularioAbierto] = useState(false);

  const opciones = opcionesSemana(semanas, lista);
  const form = useForm<DatosProgresion>({
    resolver: zodResolver(esquemaProgresion),
    defaultValues: { semana: proximaSemana(lista, opciones.length), descripcion: "" },
  });
  const { errors } = form.formState;

  const onSubmit = form.handleSubmit((datos) => {
    iniciarGuardado(async () => {
      aplicarOptimista({
        tipo: "agregar",
        progresion: { id: idProvisorio(), semana: datos.semana, orden: Number.MAX_SAFE_INTEGER, descripcion: datos.descripcion },
      });
      const resultado = await agregarProgresion(rutinaId, datos);
      if (!resultado.ok) {
        toast.error(resultado.error);
        return;
      }
      form.reset({ semana: Math.min(datos.semana + 1, opciones.length), descripcion: "" });
    });
  });

  function quitar(id: string) {
    iniciarCambio(async () => {
      aplicarOptimista({ tipo: "quitar", id });
      const resultado = await eliminarProgresion(id);
      if (!resultado.ok) toast.error(resultado.error);
    });
  }

  // Agrupadas por semana, en orden.
  const porSemana = new Map<number, Progresion[]>();
  for (const p of lista) porSemana.set(p.semana, [...(porSemana.get(p.semana) ?? []), p]);

  return (
    <section aria-labelledby="titulo-progresion" className="flex flex-col gap-3">
      <div>
        <h2 id="titulo-progresion" className="text-lg font-semibold">
          Progresión semanal
        </h2>
        <p className="text-sm text-muted-foreground">
          Qué cambia cada semana: cargas, series, descansos… Es opcional.
        </p>
      </div>

      <div className="overflow-hidden rounded-2xl border bg-card">
        {lista.length > 0 && (
          <ol className="divide-y">
            {[...porSemana].map(([semana, items]) => (
              <li key={semana} className="flex gap-3 py-2 pl-4">
                <span className="w-18 shrink-0 pt-2.5 text-sm font-semibold">Semana {semana}</span>
                <ul className="min-w-0 flex-1">
                  {items.map((p) => (
                    <li key={p.id} className="flex items-start gap-1">
                      <p className="min-w-0 flex-1 py-2.5 text-sm whitespace-pre-wrap break-words">
                        {p.descripcion}
                      </p>
                      {esProvisorio(p.id) ? (
                        <span className="grid size-11 shrink-0 place-items-center text-muted-foreground">
                          <Loader2Icon className="size-4 animate-spin" aria-label="Guardando" />
                        </span>
                      ) : (
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`Quitar de la semana ${semana}: ${p.descripcion}`}
                          onClick={() => quitar(p.id)}
                          className="shrink-0 text-muted-foreground"
                        >
                          <XIcon />
                        </Button>
                      )}
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ol>
        )}

        {formularioAbierto ? (
          <form
            onSubmit={onSubmit}
            noValidate
            className={lista.length > 0 ? "flex flex-col gap-4 border-t p-4" : "flex flex-col gap-4 p-4"}
          >
            <Field data-invalid={Boolean(errors.semana)}>
              <FieldLabel htmlFor="progresion-semana">Semana</FieldLabel>
              <Controller
                control={form.control}
                name="semana"
                render={({ field }) => (
                  <Select value={String(field.value)} onValueChange={(v) => field.onChange(Number(v))}>
                    <SelectTrigger id="progresion-semana" className="w-full sm:w-48">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {opciones.map((n) => (
                        <SelectItem key={n} value={String(n)}>
                          Semana {n}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
              <FieldError errors={[errors.semana]} />
            </Field>
            <Field data-invalid={Boolean(errors.descripcion)}>
              <FieldLabel htmlFor="progresion-descripcion">Qué cambia</FieldLabel>
              <Textarea
                id="progresion-descripcion"
                rows={2}
                placeholder="Ej.: subir 2,5 kg en los básicos y bajar el descanso a 60 s"
                aria-invalid={Boolean(errors.descripcion)}
                {...form.register("descripcion")}
              />
              <FieldError errors={[errors.descripcion]} />
            </Field>
            <div className="grid grid-cols-2 gap-2 sm:flex sm:justify-end">
              <Button type="button" variant="outline" onClick={() => setFormularioAbierto(false)}>
                Cerrar
              </Button>
              <Button type="submit" disabled={guardando}>
                {guardando && <Loader2Icon className="animate-spin" />} Agregar
              </Button>
            </div>
          </form>
        ) : (
          <div className={lista.length > 0 ? "border-t p-3" : "p-3"}>
            {lista.length === 0 && (
              <p className="flex items-center gap-2 px-1 pb-3 text-sm text-muted-foreground">
                <TrendingUpIcon className="size-4 shrink-0" aria-hidden />
                Todavía no cargaste cambios por semana.
              </p>
            )}
            <Button
              variant="outline"
              className="w-full"
              onClick={() => {
                form.reset({ semana: proximaSemana(lista, opciones.length), descripcion: "" });
                setFormularioAbierto(true);
              }}
            >
              <PlusIcon /> Agregar cambio
            </Button>
          </div>
        )}
      </div>
    </section>
  );
}
