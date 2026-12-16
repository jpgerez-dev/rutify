"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { vacioANulo } from "@/lib/texto";

import { actualizarDia } from "../../acciones";
import type { DiaDeRutina } from "../../consultas";
import { esquemaDia, type DatosDia } from "../../esquemas";
import { useConstructor } from "./contexto";

function FormularioDia({ dia, onCerrar }: { dia: DiaDeRutina; onCerrar: () => void }) {
  const { ejecutar } = useConstructor();
  const form = useForm<DatosDia>({
    resolver: zodResolver(esquemaDia),
    defaultValues: { nombre: dia.nombre, indicaciones: dia.indicaciones ?? "" },
  });
  const { errors } = form.formState;

  const onSubmit = form.handleSubmit((datos) => {
    onCerrar();
    const nombre = datos.nombre.trim();
    const indicaciones = vacioANulo(datos.indicaciones);
    if (nombre === dia.nombre && indicaciones === dia.indicaciones) return;
    ejecutar({ tipo: "editarDia", diaId: dia.id, nombre, indicaciones }, () =>
      actualizarDia(dia.id, datos),
    );
  });

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-6">
      <FieldGroup>
        <Field data-invalid={Boolean(errors.nombre)}>
          <FieldLabel htmlFor="dia-nombre">Nombre</FieldLabel>
          <Input
            id="dia-nombre"
            autoComplete="off"
            placeholder="Ej.: Día 1: Tren superior"
            aria-invalid={Boolean(errors.nombre)}
            {...form.register("nombre")}
          />
          <FieldError errors={[errors.nombre]} />
        </Field>
        <Field data-invalid={Boolean(errors.indicaciones)}>
          <FieldLabel htmlFor="dia-indicaciones">Indicaciones</FieldLabel>
          <Textarea
            id="dia-indicaciones"
            rows={3}
            placeholder="Ej.: entrada en calor de 10 minutos en bici"
            aria-invalid={Boolean(errors.indicaciones)}
            {...form.register("indicaciones")}
          />
          <FieldDescription>Opcional. Salen en el PDF debajo del nombre del día.</FieldDescription>
          <FieldError errors={[errors.indicaciones]} />
        </Field>
      </FieldGroup>
      <DialogFooter>
        <DialogClose asChild>
          <Button type="button" variant="outline">
            Cancelar
          </Button>
        </DialogClose>
        <Button type="submit">Guardar</Button>
      </DialogFooter>
    </form>
  );
}

export function DialogoDia({
  dia,
  abierto,
  onCerrar,
}: {
  dia: DiaDeRutina | null;
  abierto: boolean;
  onCerrar: () => void;
}) {
  return (
    <Dialog open={abierto && dia !== null} onOpenChange={(abrir) => !abrir && onCerrar()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Nombre e indicaciones</DialogTitle>
          <DialogDescription>Cómo se va a ver este día en la rutina.</DialogDescription>
        </DialogHeader>
        {dia && <FormularioDia key={dia.id} dia={dia} onCerrar={onCerrar} />}
      </DialogContent>
    </Dialog>
  );
}
