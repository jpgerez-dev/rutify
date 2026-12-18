"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2Icon } from "lucide-react";
import Link from "next/link";
import { unstable_isUnrecognizedActionError, unstable_rethrow, useRouter } from "next/navigation";
import { useRef, useState, useTransition, type BaseSyntheticEvent } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  CATEGORIAS,
  EQUIPAMIENTOS,
  ETIQUETAS_CATEGORIA,
  ETIQUETAS_EQUIPAMIENTO,
  ETIQUETAS_MECANICA,
  ETIQUETAS_MUSCULO,
  ETIQUETAS_NIVEL_EJERCICIO,
  MECANICAS,
  MUSCULOS,
  NIVELES_EJERCICIO,
  type Musculo,
} from "@/lib/etiquetas";
import { generarUUID } from "@/lib/imagenes-navegador";
import { mensajeErrorSubida } from "@/lib/storage";
import { crearClienteNavegador } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

import { actualizarEjercicio, crearEjercicio } from "../acciones";
import {
  VALORES_INICIALES_EJERCICIO,
  esquemaEjercicio,
  type DatosEjercicio,
  type ImagenesEjercicio,
} from "../esquemas";
import { BUCKET_EJERCICIOS, pathImagenPropia, type PosicionImagen } from "../utilidades";
import { SelectorImagen, type EstadoImagen } from "./selector-imagen";

const NINGUNO = "ninguno";

type Props = { usuarioId: string } & (
  | { modo: "crear" }
  | {
      modo: "editar";
      ejercicioId: string;
      valoresIniciales: DatosEjercicio;
      imagenesIniciales: ImagenesEjercicio;
      /** Solo para ejercicios del dataset: nombre e instrucciones en inglés. */
      original: { nombre: string; instrucciones: string[] } | null;
      /** Otros nombres que le pone la biblioteca (solo lectura). */
      aliasBase: string[];
    }
);

function estadoInicial(path: string | null | undefined): EstadoImagen {
  return path ? { tipo: "guardada", path } : { tipo: "vacia" };
}

/** Chips de selección múltiple de músculos (en el orden de MUSCULOS). */
function SelectorMusculos({
  idEtiqueta,
  valor,
  onCambio,
  bloqueados = [],
}: {
  idEtiqueta: string;
  valor: Musculo[];
  onCambio: (valor: Musculo[]) => void;
  bloqueados?: Musculo[];
}) {
  return (
    <div role="group" aria-labelledby={idEtiqueta} className="flex flex-wrap gap-2">
      {MUSCULOS.map((musculo) => {
        const seleccionado = valor.includes(musculo);
        return (
          <button
            key={musculo}
            type="button"
            aria-pressed={seleccionado}
            disabled={bloqueados.includes(musculo)}
            onClick={() =>
              onCambio(
                seleccionado
                  ? valor.filter((m) => m !== musculo)
                  : MUSCULOS.filter((m) => m === musculo || valor.includes(m)),
              )
            }
            className={cn(
              "h-11 rounded-full border px-3.5 text-sm font-medium transition-colors md:h-9",
              "focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none",
              "disabled:pointer-events-none disabled:opacity-40",
              seleccionado
                ? "border-primary bg-primary text-primary-foreground"
                : "border-input bg-transparent hover:bg-muted",
            )}
          >
            {ETIQUETAS_MUSCULO[musculo]}
          </button>
        );
      })}
    </div>
  );
}

/** Opciones excluyentes en botones; tocar la elegida la deja sin definir. */
function SelectorSegmentado<T extends string>({
  idEtiqueta,
  opciones,
  etiquetas,
  valor,
  onCambio,
}: {
  idEtiqueta: string;
  opciones: readonly T[];
  etiquetas: Record<T, string>;
  valor: T | "";
  onCambio: (valor: T | "") => void;
}) {
  return (
    <div
      role="radiogroup"
      aria-labelledby={idEtiqueta}
      className="grid gap-2"
      style={{ gridTemplateColumns: `repeat(${opciones.length}, minmax(0, 1fr))` }}
    >
      {opciones.map((opcion) => {
        const seleccionado = valor === opcion;
        return (
          <button
            key={opcion}
            type="button"
            role="radio"
            aria-checked={seleccionado}
            onClick={() => onCambio(seleccionado ? "" : opcion)}
            className={cn(
              "h-11 rounded-lg border px-2 text-sm font-medium transition-colors md:h-9",
              "focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none",
              seleccionado
                ? "border-primary bg-primary text-primary-foreground"
                : "border-input bg-transparent hover:bg-muted",
            )}
          >
            {etiquetas[opcion]}
          </button>
        );
      })}
    </div>
  );
}

export function FormularioEjercicio(props: Props) {
  const { modo, usuarioId } = props;
  const editando = modo === "editar" ? props : null;

  const router = useRouter();
  const [pendiente, iniciarTransicion] = useTransition();
  const [etapa, setEtapa] = useState<"subiendo" | "guardando">("guardando");
  // El id del ejercicio nuevo se genera una vez y se reusa si hay que reintentar.
  const idNuevo = useRef<string | null>(null);

  const [imagenInicio, setImagenInicio] = useState<EstadoImagen>(() =>
    estadoInicial(editando?.imagenesIniciales.imagen_inicio),
  );
  const [imagenFin, setImagenFin] = useState<EstadoImagen>(() =>
    estadoInicial(editando?.imagenesIniciales.imagen_fin),
  );

  const form = useForm<DatosEjercicio>({
    resolver: zodResolver(esquemaEjercicio),
    defaultValues: editando?.valoresIniciales ?? VALORES_INICIALES_EJERCICIO,
    mode: "onTouched",
  });
  const { errors } = form.formState;
  const primarios = useWatch({ control: form.control, name: "musculos_primarios" });

  function alFallarValidacion(_errores: unknown, evento?: BaseSyntheticEvent) {
    toast.error("Revisá los campos marcados.");
    // react-hook-form enfoca el primer campo con error, pero no los que usan Controller
    // sin ref (chips, selectores): en el celular el aviso quedaría fuera de la pantalla.
    const formulario = evento?.target instanceof HTMLFormElement ? evento.target : null;
    requestAnimationFrame(() => {
      formulario
        ?.querySelector('[data-invalid="true"], [aria-invalid="true"]')
        ?.scrollIntoView({ behavior: "smooth", block: "center" });
    });
  }

  const onSubmit = form.handleSubmit((datos) => {
    // Fuera de la transición: así el texto del botón cambia al instante.
    setEtapa(imagenInicio.tipo === "nueva" || imagenFin.tipo === "nueva" ? "subiendo" : "guardando");
    iniciarTransicion(async () => {
      const ejercicioId = editando?.ejercicioId ?? (idNuevo.current ??= generarUUID());
      const supabase = crearClienteNavegador();
      const subidas: string[] = [];

      async function resolverImagen(estado: EstadoImagen, posicion: PosicionImagen) {
        if (estado.tipo === "vacia") return null;
        if (estado.tipo === "guardada") return estado.path;
        const path = pathImagenPropia(usuarioId, ejercicioId, posicion);
        const { error } = await supabase.storage.from(BUCKET_EJERCICIOS).upload(path, estado.blob, {
          contentType: "image/jpeg",
          cacheControl: "31536000",
          upsert: false,
        });
        if (error) throw error;
        subidas.push(path);
        return path;
      }

      async function descartarSubidas() {
        if (subidas.length > 0) await supabase.storage.from(BUCKET_EJERCICIOS).remove(subidas);
      }

      let imagenes: ImagenesEjercicio;
      try {
        imagenes = {
          imagen_inicio: await resolverImagen(imagenInicio, "inicio"),
          imagen_fin: await resolverImagen(imagenFin, "fin"),
        };
      } catch (error) {
        await descartarSubidas();
        toast.error(mensajeErrorSubida(error, "la foto"));
        return;
      }
      setEtapa("guardando");

      let resultado: Awaited<ReturnType<typeof crearEjercicio>>;
      try {
        resultado =
          modo === "crear"
            ? await crearEjercicio(ejercicioId, datos, imagenes)
            : await actualizarEjercicio(ejercicioId, datos, imagenes);
      } catch (error) {
        // Un redirect de Next (p. ej. sesión vencida → /login) sigue su curso.
        unstable_rethrow(error);
        if (unstable_isUnrecognizedActionError(error)) {
          // Hubo un deploy con la página abierta: la acción no llegó a correr.
          await descartarSubidas();
          toast.error(
            "Se publicó una versión nueva de la app mientras cargabas el ejercicio. Recargá la página y probá de nuevo.",
          );
        } else {
          // No se sabe si llegó a guardarse: las fotos quedan (si sobran, no molestan) y
          // el reintento usa el mismo id, así que no duplica el ejercicio.
          toast.error(
            "No pudimos guardar el ejercicio: falló la conexión con el servidor. Revisá tu conexión y probá de nuevo.",
          );
        }
        return;
      }

      if (!resultado.ok) {
        await descartarSubidas();
        for (const [campo, mensajes] of Object.entries(resultado.erroresCampos ?? {})) {
          if (campo in VALORES_INICIALES_EJERCICIO) {
            form.setError(campo as keyof DatosEjercicio, { message: mensajes[0] });
          }
        }
        toast.error(resultado.error);
        return;
      }

      toast.success(modo === "crear" ? "Ejercicio creado." : "Cambios guardados.");
      router.push(`/ejercicios/${resultado.datos.id}`);
    });
  }, alFallarValidacion);

  const urlCancelar = editando ? `/ejercicios/${editando.ejercicioId}` : "/ejercicios";
  const original = editando?.original ?? null;

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-8">
      <fieldset disabled={pendiente} className="contents">
        <FieldSet>
          <FieldLegend>Nombre y fotos</FieldLegend>
          <FieldGroup>
            <Field data-invalid={Boolean(errors.nombre)}>
              <FieldLabel htmlFor="nombre">Nombre *</FieldLabel>
              <Input
                id="nombre"
                autoComplete="off"
                autoCapitalize="sentences"
                placeholder="Ej.: Sentadilla búlgara con mancuernas"
                aria-invalid={Boolean(errors.nombre)}
                {...form.register("nombre")}
              />
              {original && (
                <FieldDescription>Nombre original: {original.nombre}</FieldDescription>
              )}
              <FieldError errors={[errors.nombre]} />
            </Field>

            <Field data-invalid={Boolean(errors.alias)}>
              <FieldLabel htmlFor="alias">Otros nombres</FieldLabel>
              <Input
                id="alias"
                autoComplete="off"
                autoCapitalize="none"
                enterKeyHint="next"
                placeholder="Ej.: búlgara, split squat"
                aria-invalid={Boolean(errors.alias)}
                {...form.register("alias")}
              />
              <FieldDescription>
                Separados por coma. Sirven para encontrarlo en la búsqueda, por ejemplo con el nombre
                que le dan en tu gimnasio.
              </FieldDescription>
              {editando && editando.aliasBase.length > 0 && (
                <FieldDescription>
                  La biblioteca también lo encuentra como: {editando.aliasBase.join(", ")}.
                </FieldDescription>
              )}
              <FieldError errors={[errors.alias]} />
            </Field>

            <Field>
              <div className="grid grid-cols-2 gap-3">
                <SelectorImagen
                  etiqueta="Inicio"
                  valor={imagenInicio}
                  onCambio={setImagenInicio}
                  deshabilitado={pendiente}
                />
                <SelectorImagen
                  etiqueta="Final"
                  valor={imagenFin}
                  onCambio={setImagenFin}
                  deshabilitado={pendiente}
                />
              </div>
              <FieldDescription>
                Opcionales: podés agregarlas después. Posición inicial y final del movimiento; se
                achican solas para que el PDF pese poco.
              </FieldDescription>
            </Field>
          </FieldGroup>
        </FieldSet>

        <FieldSet>
          <FieldLegend>Músculos</FieldLegend>
          <FieldGroup>
            <Field data-invalid={Boolean(errors.musculos_primarios)}>
              <FieldLabel id="musculos-primarios">Principales</FieldLabel>
              <Controller
                control={form.control}
                name="musculos_primarios"
                render={({ field }) => (
                  <SelectorMusculos
                    idEtiqueta="musculos-primarios"
                    valor={field.value}
                    onCambio={(nuevos) => {
                      field.onChange(nuevos);
                      field.onBlur();
                      // Un músculo principal no puede quedar también como secundario.
                      const secundarios = form.getValues("musculos_secundarios");
                      if (secundarios.some((m) => nuevos.includes(m))) {
                        form.setValue(
                          "musculos_secundarios",
                          secundarios.filter((m) => !nuevos.includes(m)),
                        );
                      }
                    }}
                  />
                )}
              />
              <FieldError errors={[errors.musculos_primarios]} />
            </Field>

            <Field data-invalid={Boolean(errors.musculos_secundarios)}>
              <FieldLabel id="musculos-secundarios">Secundarios</FieldLabel>
              <Controller
                control={form.control}
                name="musculos_secundarios"
                render={({ field }) => (
                  <SelectorMusculos
                    idEtiqueta="musculos-secundarios"
                    valor={field.value}
                    onCambio={field.onChange}
                    bloqueados={primarios}
                  />
                )}
              />
              <FieldError errors={[errors.musculos_secundarios]} />
            </Field>
          </FieldGroup>
        </FieldSet>

        <FieldSet>
          <FieldLegend>Detalles</FieldLegend>
          <FieldGroup>
            <div className="grid gap-5 sm:grid-cols-2">
              <Field>
                <FieldLabel htmlFor="equipamiento">Equipamiento</FieldLabel>
                <Controller
                  control={form.control}
                  name="equipamiento"
                  render={({ field }) => (
                    <Select
                      value={field.value || NINGUNO}
                      onValueChange={(v) => field.onChange(v === NINGUNO ? "" : v)}
                    >
                      <SelectTrigger id="equipamiento" className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value={NINGUNO}>Sin especificar</SelectItem>
                        {EQUIPAMIENTOS.map((e) => (
                          <SelectItem key={e} value={e}>
                            {ETIQUETAS_EQUIPAMIENTO[e]}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
              </Field>

              <Field>
                <FieldLabel htmlFor="categoria">Categoría</FieldLabel>
                <Controller
                  control={form.control}
                  name="categoria"
                  render={({ field }) => (
                    <Select
                      value={field.value || NINGUNO}
                      onValueChange={(v) => field.onChange(v === NINGUNO ? "" : v)}
                    >
                      <SelectTrigger id="categoria" className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value={NINGUNO}>Sin especificar</SelectItem>
                        {CATEGORIAS.map((c) => (
                          <SelectItem key={c} value={c}>
                            {ETIQUETAS_CATEGORIA[c]}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
              </Field>
            </div>

            <Field>
              <FieldLabel id="nivel-ejercicio">Nivel</FieldLabel>
              <Controller
                control={form.control}
                name="nivel"
                render={({ field }) => (
                  <SelectorSegmentado
                    idEtiqueta="nivel-ejercicio"
                    opciones={NIVELES_EJERCICIO}
                    etiquetas={ETIQUETAS_NIVEL_EJERCICIO}
                    valor={field.value}
                    onCambio={field.onChange}
                  />
                )}
              />
            </Field>

            <Field>
              <FieldLabel id="mecanica">Mecánica</FieldLabel>
              <Controller
                control={form.control}
                name="mecanica"
                render={({ field }) => (
                  <SelectorSegmentado
                    idEtiqueta="mecanica"
                    opciones={MECANICAS}
                    etiquetas={ETIQUETAS_MECANICA}
                    valor={field.value}
                    onCambio={field.onChange}
                  />
                )}
              />
              <FieldDescription>Tocá de nuevo una opción para dejarla sin definir.</FieldDescription>
            </Field>
          </FieldGroup>
        </FieldSet>

        <FieldSet>
          <FieldLegend>Instrucciones</FieldLegend>
          <FieldGroup>
            <Field data-invalid={Boolean(errors.instrucciones)}>
              <FieldLabel htmlFor="instrucciones" className="sr-only">
                Instrucciones
              </FieldLabel>
              <Textarea
                id="instrucciones"
                rows={6}
                placeholder={"Un paso por renglón. Ej.:\nParate con los pies al ancho de los hombros.\nBajá controlando hasta que los muslos queden paralelos al piso."}
                aria-invalid={Boolean(errors.instrucciones)}
                {...form.register("instrucciones")}
              />
              <FieldDescription>Escribí un paso por renglón; se numeran solos.</FieldDescription>
              <FieldError errors={[errors.instrucciones]} />
            </Field>

            {original && original.instrucciones.length > 0 && (
              <details className="rounded-xl border bg-muted/30 text-sm">
                <summary className="flex min-h-11 cursor-pointer items-center px-4 font-medium">
                  Ver instrucciones originales (en inglés)
                </summary>
                <ol lang="en" className="list-decimal space-y-1.5 px-4 pb-4 pl-8 text-muted-foreground">
                  {original.instrucciones.map((paso, i) => (
                    <li key={i}>{paso}</li>
                  ))}
                </ol>
              </details>
            )}
          </FieldGroup>
        </FieldSet>
      </fieldset>

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button variant="outline" size="lg" asChild>
          <Link href={urlCancelar} aria-disabled={pendiente}>
            Cancelar
          </Link>
        </Button>
        <Button type="submit" size="lg" disabled={pendiente} className="sm:min-w-44">
          {pendiente && <Loader2Icon className="animate-spin" />}
          {pendiente
            ? etapa === "subiendo"
              ? "Subiendo fotos…"
              : "Guardando…"
            : modo === "crear"
              ? "Crear ejercicio"
              : "Guardar cambios"}
        </Button>
      </div>
    </form>
  );
}
