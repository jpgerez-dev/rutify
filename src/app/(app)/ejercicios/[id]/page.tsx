import { ArchiveIcon, LanguagesIcon } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { DatoFicha, SIN_DATO, SeccionFicha } from "@/components/layout/ficha";
import { VolverA } from "@/components/layout/volver-a";
import { Badge } from "@/components/ui/badge";
import {
  etiquetaCategoria,
  etiquetaEquipamiento,
  etiquetaMecanica,
  etiquetaMusculo,
  etiquetaNivelEjercicio,
} from "@/lib/etiquetas";
import { AccionesEjercicio } from "@/modulos/ejercicios/componentes/acciones-ejercicio";
import { BotonFavorito } from "@/modulos/ejercicios/componentes/boton-favorito";
import { ImagenEjercicio } from "@/modulos/ejercicios/componentes/imagen-ejercicio";
import { contarUsosDeEjercicio, obtenerEjercicio } from "@/modulos/ejercicios/consultas";
import { nombreVisible, otrosNombres } from "@/modulos/ejercicios/utilidades";

export async function generateMetadata(props: PageProps<"/ejercicios/[id]">): Promise<Metadata> {
  const { id } = await props.params;
  const ejercicio = await obtenerEjercicio(id);
  return { title: ejercicio ? nombreVisible(ejercicio) : "Ejercicio" };
}

function ListaMusculos({ musculos }: { musculos: string[] }) {
  if (musculos.length === 0) return <p className="text-sm text-muted-foreground">Ninguno</p>;
  return (
    <ul className="flex flex-wrap gap-1.5">
      {musculos.map((m) => (
        <li key={m}>
          <Badge variant="secondary" className="h-7 px-2.5 text-sm">
            {etiquetaMusculo(m)}
          </Badge>
        </li>
      ))}
    </ul>
  );
}

function ListaPasos({ pasos, lang }: { pasos: string[]; lang?: string }) {
  return (
    <ol lang={lang} className="list-decimal space-y-2 pl-5 text-sm marker:text-muted-foreground">
      {pasos.map((paso, i) => (
        <li key={i} className="pl-1">
          {paso}
        </li>
      ))}
    </ol>
  );
}

export default async function PaginaEjercicio(props: PageProps<"/ejercicios/[id]">) {
  const { id } = await props.params;
  const ejercicio = await obtenerEjercicio(id);
  if (!ejercicio) notFound();

  const cantidadUsos = await contarUsosDeEjercicio(id);
  const nombre = nombreVisible(ejercicio);
  const nombreOriginal =
    ejercicio.nombre_es && ejercicio.nombre !== ejercicio.nombre_es ? ejercicio.nombre : null;
  const instrucciones = ejercicio.instrucciones_es ?? ejercicio.instrucciones;
  const instruccionesEnIngles = ejercicio.instrucciones_es === null && instrucciones.length > 0;
  const categoria = etiquetaCategoria(ejercicio.categoria);
  const otros = otrosNombres(ejercicio);

  return (
    <div className="mx-auto max-w-3xl">
      <VolverA href="/ejercicios">Ejercicios</VolverA>

      <header className="mb-5 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight break-words">{nombre}</h1>
          {nombreOriginal && (
            <p lang="en" className="mt-0.5 text-sm text-muted-foreground">
              {nombreOriginal}
            </p>
          )}
          {otros.length > 0 && (
            <p className="mt-1 text-sm text-muted-foreground">
              También se busca como: {otros.join(", ")}
            </p>
          )}
          <div className="mt-2 flex flex-wrap gap-1.5">
            {ejercicio.archivado && <Badge variant="outline">Archivado</Badge>}
            {ejercicio.es_propio && <Badge variant="secondary">Propio</Badge>}
            {categoria && <Badge variant="secondary">{categoria}</Badge>}
            {cantidadUsos > 0 && (
              <Badge variant="outline">
                En {cantidadUsos === 1 ? "1 rutina" : `${cantidadUsos} rutinas`}
              </Badge>
            )}
          </div>
        </div>
        <div className="flex shrink-0 gap-2 [&>*:first-child]:flex-1 sm:[&>*:first-child]:flex-none">
          <BotonFavorito
            variante="boton"
            ejercicioId={ejercicio.id}
            favorito={ejercicio.favorito}
            nombre={nombre}
          />
          <AccionesEjercicio
            ejercicioId={ejercicio.id}
            nombre={nombre}
            esPropio={ejercicio.es_propio}
            archivado={ejercicio.archivado}
            cantidadUsos={cantidadUsos}
          />
        </div>
      </header>

      {ejercicio.archivado && (
        <p className="mb-5 flex gap-2 rounded-xl border bg-muted/50 p-3 text-sm text-muted-foreground">
          <ArchiveIcon className="mt-0.5 size-4 shrink-0" aria-hidden />
          Está archivado: no aparece en la biblioteca ni al armar rutinas. Las rutinas que ya lo
          tienen no cambian.
        </p>
      )}

      <div className="mb-4 grid grid-cols-2 gap-3">
        <figure className="flex flex-col gap-1.5">
          <ImagenEjercicio
            path={ejercicio.imagen_inicio}
            alt={`${nombre}: posición inicial`}
            sizes="(min-width: 768px) 380px, 50vw"
            ajuste="contain"
            prioridad
          />
          <figcaption className="text-center text-xs text-muted-foreground">Inicio</figcaption>
        </figure>
        <figure className="flex flex-col gap-1.5">
          <ImagenEjercicio
            path={ejercicio.imagen_fin}
            alt={`${nombre}: posición final`}
            sizes="(min-width: 768px) 380px, 50vw"
            ajuste="contain"
            prioridad
          />
          <figcaption className="text-center text-xs text-muted-foreground">Final</figcaption>
        </figure>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <SeccionFicha titulo="Músculos">
          <div className="flex flex-col gap-3">
            <div>
              <h3 className="mb-1.5 text-sm font-medium">Principales</h3>
              <ListaMusculos musculos={ejercicio.musculos_primarios} />
            </div>
            <div>
              <h3 className="mb-1.5 text-sm font-medium">Secundarios</h3>
              <ListaMusculos musculos={ejercicio.musculos_secundarios} />
            </div>
          </div>
        </SeccionFicha>

        <SeccionFicha titulo="Detalles">
          <dl>
            <DatoFicha etiqueta="Equipamiento">
              {etiquetaEquipamiento(ejercicio.equipamiento) ?? SIN_DATO}
            </DatoFicha>
            <DatoFicha etiqueta="Categoría">{categoria ?? SIN_DATO}</DatoFicha>
            <DatoFicha etiqueta="Nivel">
              {etiquetaNivelEjercicio(ejercicio.nivel) ?? SIN_DATO}
            </DatoFicha>
            <DatoFicha etiqueta="Mecánica">
              {etiquetaMecanica(ejercicio.mecanica) ?? SIN_DATO}
            </DatoFicha>
          </dl>
        </SeccionFicha>

        <SeccionFicha titulo="Instrucciones" className="md:col-span-2">
          {instrucciones.length === 0 ? (
            <p className="text-sm text-muted-foreground">Sin instrucciones.</p>
          ) : instruccionesEnIngles ? (
            <>
              <p className="flex gap-2 text-sm text-muted-foreground">
                <LanguagesIcon className="mt-0.5 size-4 shrink-0" aria-hidden />
                Todavía no las escribiste en español. Podés hacerlo desde Editar.
              </p>
              <details className="mt-2 text-sm">
                <summary className="flex min-h-11 cursor-pointer items-center font-medium">
                  Ver instrucciones originales (en inglés)
                </summary>
                <ListaPasos pasos={instrucciones} lang="en" />
              </details>
            </>
          ) : (
            <ListaPasos pasos={instrucciones} />
          )}
        </SeccionFicha>
      </div>
    </div>
  );
}
