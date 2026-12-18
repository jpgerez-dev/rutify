"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2Icon } from "lucide-react";
import Image from "next/image";
import { useState, useTransition } from "react";
import { useForm, useWatch } from "react-hook-form";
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
  FieldTitle,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { mensajeErrorSubida } from "@/lib/storage";
import { crearClienteNavegador } from "@/lib/supabase/client";
import { contactoMarca } from "@/modulos/pdf/datos";

import { guardarConfiguracion } from "../acciones";
import type { Configuracion } from "../consultas";
import {
  CAMPOS_CONFIGURACION,
  aFilaConfiguracion,
  aValoresConfiguracion,
  esquemaConfiguracion,
  usuarioInstagram,
  type DatosConfiguracion,
} from "../esquemas";
import { BUCKET_MARCA, pathLogo } from "../utilidades";
import { SelectorLogo, urlEstadoLogo, type EstadoLogo } from "./selector-logo";

/** Imitación del encabezado y el cierre del PDF (hoja blanca también en modo oscuro). */
function VistaPrevia({
  nombre,
  contacto,
  logo,
  textoPie,
}: {
  nombre: string;
  contacto: string[];
  logo: string | null;
  textoPie: string;
}) {
  const hayMarca = Boolean(nombre || logo || contacto.length > 0);

  return (
    <section aria-labelledby="vista-previa" className="flex flex-col gap-3">
      <div>
        <h2 id="vista-previa" className="font-medium">
          Así se ve en el PDF
        </h2>
        {!hayMarca && (
          <p className="text-sm text-muted-foreground">
            Sin tus datos, el PDF arranca directo con el nombre de la rutina.
          </p>
        )}
      </div>

      <div className="rounded-xl border bg-white p-4 text-[#1c1c1c] shadow-xs">
        {hayMarca && (
          <div className="mb-3 flex items-center gap-3 border-b-2 border-[#cb3a00] pb-2.5">
            {logo && (
              <Image
                src={logo}
                alt=""
                width={120}
                height={40}
                className="h-9 w-auto max-w-28 shrink-0 object-contain"
              />
            )}
            <div className="min-w-0">
              {nombre && <p className="font-bold leading-tight break-words">{nombre}</p>}
              {contacto.length > 0 && (
                <p className="text-xs break-words text-[#6b6b6b]">{contacto.join("  ·  ")}</p>
              )}
            </div>
          </div>
        )}

        <p className="text-lg leading-tight font-bold">Nombre de la rutina</p>
        <p className="mt-0.5 text-xs text-[#6b6b6b]">
          <span className="font-bold text-[#1c1c1c]">Alumno</span> · fechas · semanas
        </p>
        <div className="mt-3 flex flex-col gap-1.5" aria-hidden>
          <div className="h-5 rounded border-l-2 border-[#cb3a00] bg-[#fff2ea]" />
          <div className="h-2 w-4/5 rounded bg-[#f0f0f0]" />
          <div className="h-2 w-3/5 rounded bg-[#f0f0f0]" />
        </div>

        {textoPie && (
          <p className="mt-3 rounded bg-[#f6f6f6] p-2.5 text-xs whitespace-pre-line">{textoPie}</p>
        )}
      </div>
    </section>
  );
}

export function FormularioConfiguracion({
  usuarioId,
  configuracion,
}: {
  usuarioId: string;
  configuracion: Configuracion | null;
}) {
  const [pendiente, iniciarTransicion] = useTransition();
  const [etapa, setEtapa] = useState<"subiendo" | "guardando">("guardando");
  const [logo, setLogo] = useState<EstadoLogo>(() =>
    configuracion?.logo_path ? { tipo: "guardado", path: configuracion.logo_path } : { tipo: "vacio" },
  );

  const form = useForm<DatosConfiguracion>({
    resolver: zodResolver(esquemaConfiguracion),
    defaultValues: aValoresConfiguracion(configuracion),
    mode: "onTouched",
  });
  const { errors, isDirty } = form.formState;
  const valores = useWatch({ control: form.control });
  const logoGuardado = configuracion?.logo_path ?? null;
  const logoCambiado =
    logo.tipo === "nuevo" || (logo.tipo === "guardado" ? logo.path : null) !== logoGuardado;

  const onSubmit = form.handleSubmit((datos) => {
    // Fuera de la transición: así el texto del botón cambia al instante.
    setEtapa(logo.tipo === "nuevo" ? "subiendo" : "guardando");
    iniciarTransicion(async () => {
      const supabase = crearClienteNavegador();
      let logoPath = logo.tipo === "guardado" ? logo.path : null;
      let subido: string | null = null;

      if (logo.tipo === "nuevo") {
        const path = pathLogo(usuarioId, logo.blob.type);
        const { error } = await supabase.storage.from(BUCKET_MARCA).upload(path, logo.blob, {
          contentType: logo.blob.type,
          cacheControl: "31536000",
          upsert: false,
        });
        if (error) {
          toast.error(mensajeErrorSubida(error, "el logo"));
          return;
        }
        logoPath = subido = path;
        setEtapa("guardando");
      }

      const resultado = await guardarConfiguracion(datos, logoPath);

      if (!resultado.ok) {
        if (subido) await supabase.storage.from(BUCKET_MARCA).remove([subido]);
        for (const [campo, mensajes] of Object.entries(resultado.erroresCampos ?? {})) {
          if (CAMPOS_CONFIGURACION.includes(campo as keyof DatosConfiguracion)) {
            form.setError(campo as keyof DatosConfiguracion, { message: mensajes[0] });
          }
        }
        toast.error(resultado.error);
        return;
      }

      if (logo.tipo === "nuevo" && subido) {
        URL.revokeObjectURL(logo.url);
        setLogo({ tipo: "guardado", path: subido });
      }
      // Muestra los valores como quedaron guardados (sin espacios, Instagram sin @…).
      form.reset(aValoresConfiguracion(aFilaConfiguracion(datos)));
      toast.success("Cambios guardados.");
    });
  });

  return (
    <form
      onSubmit={onSubmit}
      noValidate
      // Con cambios sin guardar no se cambia de sección deslizando (ver deslizar-secciones.ts).
      data-cambios-sin-guardar={isDirty || logoCambiado || undefined}
      className="grid gap-8 md:grid-cols-[minmax(0,1fr)_20rem] md:items-start"
    >
      <fieldset disabled={pendiente} className="flex min-w-0 flex-col gap-8">
        <FieldSet>
          <FieldLegend>Tu marca</FieldLegend>
          <FieldDescription>
            Va en el encabezado de cada PDF. Todo es opcional.
          </FieldDescription>
          <FieldGroup>
            <Field data-invalid={Boolean(errors.nombre_entrenador)}>
              <FieldLabel htmlFor="nombre_entrenador">Nombre o marca</FieldLabel>
              <Input
                id="nombre_entrenador"
                autoComplete="off"
                autoCapitalize="words"
                placeholder="Ej.: Juan Pérez · Entrenamiento personal"
                aria-invalid={Boolean(errors.nombre_entrenador)}
                {...form.register("nombre_entrenador")}
              />
              <FieldError errors={[errors.nombre_entrenador]} />
            </Field>

            <Field role="group" aria-labelledby="logo">
              <FieldTitle id="logo">Logo</FieldTitle>
              <SelectorLogo valor={logo} onCambio={setLogo} deshabilitado={pendiente} />
            </Field>

            <div className="grid gap-5 sm:grid-cols-2">
              <Field data-invalid={Boolean(errors.telefono)}>
                <FieldLabel htmlFor="telefono">Teléfono</FieldLabel>
                <Input
                  id="telefono"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  placeholder="381 555 1234"
                  aria-invalid={Boolean(errors.telefono)}
                  {...form.register("telefono")}
                />
                <FieldError errors={[errors.telefono]} />
              </Field>
              <Field data-invalid={Boolean(errors.instagram)}>
                <FieldLabel htmlFor="instagram">Instagram</FieldLabel>
                <div className="relative">
                  <span
                    className="pointer-events-none absolute inset-y-0 left-2.5 flex items-center text-muted-foreground"
                    aria-hidden
                  >
                    @
                  </span>
                  <Input
                    id="instagram"
                    autoComplete="off"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    placeholder="tu.usuario"
                    className="pl-7"
                    aria-invalid={Boolean(errors.instagram)}
                    {...form.register("instagram")}
                  />
                </div>
                <FieldError errors={[errors.instagram]} />
              </Field>
            </div>

            <Field data-invalid={Boolean(errors.email)}>
              <FieldLabel htmlFor="email">Email</FieldLabel>
              <Input
                id="email"
                type="email"
                inputMode="email"
                autoCapitalize="none"
                autoComplete="email"
                aria-invalid={Boolean(errors.email)}
                {...form.register("email")}
              />
              <FieldError errors={[errors.email]} />
            </Field>
          </FieldGroup>
        </FieldSet>

        <FieldSet>
          <FieldLegend>Cierre del PDF</FieldLegend>
          <FieldGroup>
            <Field data-invalid={Boolean(errors.texto_pie_pdf)}>
              <FieldLabel htmlFor="texto_pie_pdf">Texto final</FieldLabel>
              <Textarea
                id="texto_pie_pdf"
                rows={3}
                placeholder="Ej.: Ante cualquier molestia, frená y escribime. ¡Vamos con todo!"
                aria-invalid={Boolean(errors.texto_pie_pdf)}
                {...form.register("texto_pie_pdf")}
              />
              <FieldDescription>Va al final de cada PDF, después de la progresión.</FieldDescription>
              <FieldError errors={[errors.texto_pie_pdf]} />
            </Field>
          </FieldGroup>
        </FieldSet>
      </fieldset>

      <div className="flex flex-col gap-4 md:sticky md:top-20">
        <VistaPrevia
          nombre={valores.nombre_entrenador?.trim() ?? ""}
          contacto={contactoMarca({
            telefono: valores.telefono ?? null,
            instagram: usuarioInstagram(valores.instagram ?? ""),
            email: valores.email ?? null,
          })}
          logo={urlEstadoLogo(logo)}
          textoPie={valores.texto_pie_pdf?.trim() ?? ""}
        />
        <Button type="submit" size="lg" disabled={pendiente}>
          {pendiente && <Loader2Icon className="animate-spin" />}
          {pendiente ? (etapa === "subiendo" ? "Subiendo logo…" : "Guardando…") : "Guardar cambios"}
        </Button>
      </div>
    </form>
  );
}
