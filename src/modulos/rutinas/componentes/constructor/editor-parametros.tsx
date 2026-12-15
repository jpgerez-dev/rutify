"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ExternalLinkIcon, Trash2Icon } from "lucide-react";
import Link from "next/link";
import { useForm, useWatch, type UseFormReturn } from "react-hook-form";

import { Button } from "@/components/ui/button";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { nombreVisible } from "@/modulos/ejercicios/utilidades";

import { actualizarParametros, quitarEjercicio } from "../../acciones";
import type { EjercicioDeDia } from "../../consultas";
import {
  CAMPOS_PARAMETROS,
  aFilaParametros,
  aValoresParametros,
  esquemaParametros,
  type CampoParametro,
  type DatosParametros,
} from "../../esquemas";
import { useConstructor } from "./contexto";

/** Valores frecuentes para cargar con un toque. */
const SUGERENCIAS: Partial<Record<CampoParametro, string[]>> = {
  series: ["3", "4", "5"],
  repeticiones: ["6-8", "8-10", "10-12", "12-15"],
  rir: ["1", "2", "3"],
  descanso: ["60 s", "90 s", "2 min", "3 min"],
};

function Sugerencias({
  campo,
  form,
}: {
  campo: CampoParametro;
  form: UseFormReturn<DatosParametros>;
}) {
  const valor = useWatch({ control: form.control, name: campo });
  const opciones = SUGERENCIAS[campo];
  if (!opciones) return null;
  return (
    <div className="flex flex-wrap gap-1.5">
      {opciones.map((opcion) => {
        const elegida = valor === opcion;
        return (
          <button
            key={opcion}
            type="button"
            aria-pressed={elegida}
            onClick={() =>
              form.setValue(campo, elegida ? "" : opcion, { shouldDirty: true, shouldValidate: true })
            }
            className={cn(
              "h-9 min-w-11 rounded-full border px-2.5 text-sm font-medium tabular-nums transition-colors",
              "focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none",
              elegida
                ? "border-primary bg-primary text-primary-foreground"
                : "border-input hover:bg-muted",
            )}
          >
            {opcion}
          </button>
        );
      })}
    </div>
  );
}

function FormularioParametros({ item, onCerrar }: { item: EjercicioDeDia; onCerrar: () => void }) {
  const { ejecutar } = useConstructor();
  const form = useForm<DatosParametros>({
    resolver: zodResolver(esquemaParametros),
    defaultValues: aValoresParametros(item),
  });
  const { errors } = form.formState;

  const onSubmit = form.handleSubmit((datos) => {
    onCerrar();
    const parametros = aFilaParametros(datos);
    if (CAMPOS_PARAMETROS.every((campo) => parametros[campo] === item[campo])) return;
    ejecutar({ tipo: "parametros", id: item.id, parametros }, () =>
      actualizarParametros(item.id, datos),
    );
  });

  function quitar() {
    onCerrar();
    ejecutar({ tipo: "quitarEjercicio", id: item.id }, () => quitarEjercicio(item.id));
  }

  const campo = (
    nombre: CampoParametro,
    etiqueta: string,
    props: React.ComponentProps<typeof Input> = {},
  ) => (
    <Field data-invalid={Boolean(errors[nombre])} className="gap-2">
      <FieldLabel htmlFor={`param-${nombre}`}>{etiqueta}</FieldLabel>
      <Input
        id={`param-${nombre}`}
        autoComplete="off"
        aria-invalid={Boolean(errors[nombre])}
        {...props}
        {...form.register(nombre)}
      />
      <Sugerencias campo={nombre} form={form} />
      <FieldError errors={[errors[nombre]]} />
    </Field>
  );

  return (
    <form onSubmit={onSubmit} noValidate className="flex min-h-0 flex-1 flex-col">
      <div className="flex-1 overflow-y-auto px-4 pb-2">
        <div className="grid grid-cols-2 gap-x-3 gap-y-5">
          {campo("series", "Series", { inputMode: "numeric" })}
          {campo("repeticiones", "Repeticiones")}
          {campo("rir", "RIR", { inputMode: "numeric" })}
          {campo("descanso", "Descanso")}
          {campo("carga", "Carga", { placeholder: "Ej.: 20 kg" })}
          {campo("tecnica", "Técnica", { placeholder: "Ej.: drop set" })}
          <Field data-invalid={Boolean(errors.notas)} className="col-span-2 gap-2">
            <FieldLabel htmlFor="param-notas">Notas</FieldLabel>
            <Textarea
              id="param-notas"
              rows={2}
              placeholder="Ej.: bajar en 3 segundos, pausa abajo"
              aria-invalid={Boolean(errors.notas)}
              {...form.register("notas")}
            />
            <FieldError errors={[errors.notas]} />
          </Field>
        </div>
        <Button variant="link" asChild className="mt-2 h-11 px-0">
          <Link href={`/ejercicios/${item.ejercicio.id}`}>
            <ExternalLinkIcon /> Ver ficha del ejercicio
          </Link>
        </Button>
      </div>
      <DrawerFooter className="grid grid-cols-[auto_1fr] gap-2 border-t">
        <Button
          type="button"
          variant="ghost"
          onClick={quitar}
          className="text-destructive hover:text-destructive"
        >
          <Trash2Icon /> Quitar
        </Button>
        <Button type="submit">Listo</Button>
      </DrawerFooter>
    </form>
  );
}

export function EditorParametros({
  item,
  abierto,
  onCerrar,
}: {
  item: EjercicioDeDia | null;
  abierto: boolean;
  onCerrar: () => void;
}) {
  return (
    <Drawer open={abierto && item !== null} onOpenChange={(abrir) => !abrir && onCerrar()}>
      <DrawerContent className="data-[vaul-drawer-direction=bottom]:max-h-[90dvh] md:mx-auto md:max-w-xl">
        {item && (
          <>
            <DrawerHeader>
              <DrawerTitle className="line-clamp-2">{nombreVisible(item.ejercicio)}</DrawerTitle>
              <DrawerDescription>Escribí lo que quieras: «4», «10-12», «al fallo», «RPE 8»…</DrawerDescription>
            </DrawerHeader>
            <FormularioParametros key={item.id} item={item} onCerrar={onCerrar} />
          </>
        )}
      </DrawerContent>
    </Drawer>
  );
}
