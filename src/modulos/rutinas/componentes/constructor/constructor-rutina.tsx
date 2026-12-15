"use client";

import { CalendarPlusIcon, CheckIcon, Loader2Icon, PlusIcon } from "lucide-react";
import { useMemo, useOptimistic, useState, useTransition } from "react";
import { toast } from "sonner";

import { EstadoVacio } from "@/components/layout/estado-vacio";
import { Button } from "@/components/ui/button";

import { agregarDia } from "../../acciones";
import type { DiaDeRutina, EjercicioDeDia } from "../../consultas";
import { Contexto, aplicarOperacion, type ContextoConstructor } from "./contexto";
import { DiaRutina } from "./dia-rutina";
import { DialogoDia } from "./dialogo-dia";
import { EditorParametros } from "./editor-parametros";
import { SelectorEjercicios } from "./selector-ejercicios";

/** Paneles que se abren sobre el constructor. Al cerrar se conserva el dato para la animación. */
type Panel<T> = { abierto: boolean; dato: T | null };
const CERRADO = { abierto: false, dato: null } as const;

export function ConstructorRutina({ rutinaId, dias }: { rutinaId: string; dias: DiaDeRutina[] }) {
  const [diasOptimistas, aplicarOptimista] = useOptimistic(dias, aplicarOperacion);
  const [guardando, iniciarGuardado] = useTransition();
  const [agregandoDia, iniciarAgregarDia] = useTransition();

  const [selector, setSelector] = useState<Panel<string>>(CERRADO);
  const [editor, setEditor] = useState<Panel<EjercicioDeDia>>(CERRADO);
  const [dialogoDia, setDialogoDia] = useState<Panel<DiaDeRutina>>(CERRADO);

  const contexto = useMemo<ContextoConstructor>(
    () => ({
      rutinaId,
      dias: diasOptimistas,
      ejecutar: (op, accion) =>
        iniciarGuardado(async () => {
          aplicarOptimista(op);
          const resultado = await accion();
          // Si falla, useOptimistic vuelve solo al estado del servidor.
          if (!resultado.ok) toast.error(resultado.error);
        }),
      abrirSelector: (diaId) => setSelector({ abierto: true, dato: diaId }),
      abrirEditor: (id) => {
        const item = diasOptimistas.flatMap((d) => d.ejercicios).find((e) => e.id === id);
        if (item) setEditor({ abierto: true, dato: item });
      },
      abrirDialogoDia: (diaId) => {
        const dia = diasOptimistas.find((d) => d.id === diaId);
        if (dia) setDialogoDia({ abierto: true, dato: dia });
      },
    }),
    [rutinaId, diasOptimistas, aplicarOptimista],
  );

  function nuevoDia() {
    iniciarAgregarDia(async () => {
      const resultado = await agregarDia(rutinaId);
      if (!resultado.ok) toast.error(resultado.error);
    });
  }

  const ocupado = guardando || agregandoDia;
  const totalEjercicios = diasOptimistas.reduce((n, d) => n + d.ejercicios.length, 0);

  return (
    <Contexto value={contexto}>
      <section aria-labelledby="titulo-dias" className="flex flex-col gap-3">
        <div className="flex items-end justify-between gap-3">
          <div>
            <h2 id="titulo-dias" className="text-lg font-semibold">
              Días
            </h2>
            {diasOptimistas.length > 0 && (
              <p className="text-sm text-muted-foreground">
                {diasOptimistas.length === 1 ? "1 día" : `${diasOptimistas.length} días`} ·{" "}
                {totalEjercicios === 1 ? "1 ejercicio" : `${totalEjercicios} ejercicios`}
              </p>
            )}
          </div>
          <p
            aria-live="polite"
            className="flex items-center gap-1.5 pb-0.5 text-xs text-muted-foreground"
          >
            {ocupado ? (
              <>
                <Loader2Icon className="size-3.5 animate-spin" aria-hidden /> Guardando…
              </>
            ) : (
              <>
                <CheckIcon className="size-3.5" aria-hidden /> Se guarda solo
              </>
            )}
          </p>
        </div>

        {diasOptimistas.length === 0 ? (
          <EstadoVacio
            icono={CalendarPlusIcon}
            titulo="Todavía no hay días"
            descripcion="Agregá un día por cada sesión de entrenamiento (por ejemplo, «Día 1: Tren superior») y cargale los ejercicios."
            accion={
              <Button onClick={nuevoDia} disabled={agregandoDia}>
                {agregandoDia ? <Loader2Icon className="animate-spin" /> : <PlusIcon />} Agregar día
              </Button>
            }
          />
        ) : (
          <>
            {diasOptimistas.map((dia, i) => (
              <DiaRutina key={dia.id} dia={dia} indice={i} total={diasOptimistas.length} />
            ))}
            <Button
              variant="secondary"
              size="lg"
              onClick={nuevoDia}
              disabled={agregandoDia}
              className="w-full"
            >
              {agregandoDia ? <Loader2Icon className="animate-spin" /> : <PlusIcon />} Agregar día
            </Button>
          </>
        )}
      </section>

      <SelectorEjercicios
        diaId={selector.dato}
        abierto={selector.abierto}
        onCerrar={() => setSelector((s) => ({ ...s, abierto: false }))}
      />
      <EditorParametros
        item={editor.dato}
        abierto={editor.abierto}
        onCerrar={() => setEditor((s) => ({ ...s, abierto: false }))}
      />
      <DialogoDia
        dia={dialogoDia.dato}
        abierto={dialogoDia.abierto}
        onCerrar={() => setDialogoDia((s) => ({ ...s, abierto: false }))}
      />
    </Contexto>
  );
}
