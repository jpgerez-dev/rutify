"use client";

import { DumbbellIcon, Loader2Icon, PlusIcon, SearchIcon, SearchXIcon, XIcon } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";

import { EstadoVacio } from "@/components/layout/estado-vacio";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { etiquetaEquipamiento, etiquetaMusculo } from "@/lib/etiquetas";
import { actualizarParametroURL, quitarParametrosURL } from "@/lib/url";

import type { EjercicioResumen } from "../consultas";
import {
  ETIQUETAS_VISTA,
  OPCIONES_EQUIPAMIENTO,
  OPCIONES_MUSCULO,
  VISTAS,
  contarPorVista,
  filtrarEjercicios,
  filtrosDesdeParametros,
  indexarEjercicios,
} from "../filtros";
import { nombreVisible } from "../utilidades";
import { BotonFavorito } from "./boton-favorito";
import { ImagenEjercicio } from "./imagen-ejercicio";

/** Cuántos ejercicios se renderizan por tanda (la lista crece al scrollear). */
const PAGINA = 40;
/** Valor de "sin filtro" en los Select (Radix no admite value=""). */
const TODOS = "todos";

const MENSAJES_VISTA_VACIA = {
  todos: "No hay ejercicios en tu biblioteca.",
  favoritos: "Todavía no marcaste favoritos. Tocá la estrella de un ejercicio para tenerlo a mano.",
  propios: "Todavía no creaste ejercicios propios.",
  archivados: "No tenés ejercicios archivados.",
} as const;

function detalle(ejercicio: EjercicioResumen): string {
  return [
    ejercicio.musculos_primarios.map(etiquetaMusculo).join(", "),
    etiquetaEquipamiento(ejercicio.equipamiento),
  ]
    .filter(Boolean)
    .join(" · ");
}

export function ListaEjercicios({ ejercicios }: { ejercicios: EjercicioResumen[] }) {
  const searchParams = useSearchParams();
  const filtros = useMemo(() => filtrosDesdeParametros(searchParams), [searchParams]);
  const busqueda = useDeferredValue(filtros.busqueda);

  const indexados = useMemo(() => indexarEjercicios(ejercicios), [ejercicios]);
  const cantidades = useMemo(() => contarPorVista(ejercicios), [ejercicios]);
  const filtrados = useMemo(
    () => filtrarEjercicios(indexados, { ...filtros, busqueda }),
    [indexados, filtros, busqueda],
  );

  // Render incremental: al cambiar los filtros se vuelve a la primera tanda.
  const claveFiltros = `${filtros.vista}|${filtros.musculo}|${filtros.equipamiento}|${busqueda}`;
  const [paginado, setPaginado] = useState({ clave: claveFiltros, limite: PAGINA });
  const limite = paginado.clave === claveFiltros ? paginado.limite : PAGINA;
  const visibles = filtrados.slice(0, limite);
  const hayMas = filtrados.length > limite;

  const cargarMas = useCallback(
    () => setPaginado({ clave: claveFiltros, limite: limite + PAGINA }),
    [claveFiltros, limite],
  );

  const centinela = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const elemento = centinela.current;
    if (!elemento || !hayMas) return;
    const observador = new IntersectionObserver(
      (entradas) => {
        if (entradas.some((e) => e.isIntersecting)) cargarMas();
      },
      { rootMargin: "800px 0px" },
    );
    observador.observe(elemento);
    return () => observador.disconnect();
  }, [hayMas, cargarMas]);

  const inputBusqueda = useRef<HTMLInputElement>(null);
  const hayFiltros = Boolean(filtros.busqueda || filtros.musculo || filtros.equipamiento);

  function limpiarFiltros() {
    if (inputBusqueda.current) inputBusqueda.current.value = "";
    quitarParametrosURL(["q", "musculo", "equipo"]);
  }

  if (ejercicios.length === 0) {
    return (
      <EstadoVacio
        icono={DumbbellIcon}
        titulo="Tu biblioteca está vacía"
        descripcion="Creá tus propios ejercicios con fotos para usarlos en las rutinas."
        accion={
          <Button asChild size="lg">
            <Link href="/ejercicios/nuevo">
              <PlusIcon /> Crear ejercicio
            </Link>
          </Button>
        }
      />
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3">
        <div className="relative">
          <SearchIcon
            className="pointer-events-none absolute top-1/2 left-3 size-4.5 -translate-y-1/2 text-muted-foreground"
            aria-hidden
          />
          <Input
            ref={inputBusqueda}
            type="search"
            enterKeyHint="search"
            placeholder="Buscar ejercicio o músculo"
            aria-label="Buscar ejercicios"
            defaultValue={filtros.busqueda}
            onChange={(e) => actualizarParametroURL("q", e.target.value)}
            className="pr-10 pl-10 [&::-webkit-search-cancel-button]:hidden"
          />
          {filtros.busqueda && (
            <button
              type="button"
              aria-label="Borrar búsqueda"
              onClick={() => {
                if (inputBusqueda.current) {
                  inputBusqueda.current.value = "";
                  inputBusqueda.current.focus();
                }
                actualizarParametroURL("q", "");
              }}
              className="absolute top-1/2 right-1 grid size-9 -translate-y-1/2 place-items-center rounded-md text-muted-foreground hover:text-foreground"
            >
              <XIcon className="size-4" />
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2 sm:flex">
          <Select
            value={filtros.musculo || TODOS}
            onValueChange={(valor) => actualizarParametroURL("musculo", valor, TODOS)}
          >
            <SelectTrigger className="w-full sm:w-48" aria-label="Filtrar por músculo">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={TODOS}>Todos los músculos</SelectItem>
              {OPCIONES_MUSCULO.map(({ valor, etiqueta }) => (
                <SelectItem key={valor} value={valor}>
                  {etiqueta}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select
            value={filtros.equipamiento || TODOS}
            onValueChange={(valor) => actualizarParametroURL("equipo", valor, TODOS)}
          >
            <SelectTrigger className="w-full sm:w-48" aria-label="Filtrar por equipamiento">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={TODOS}>Todo el equipo</SelectItem>
              {OPCIONES_EQUIPAMIENTO.map(({ valor, etiqueta }) => (
                <SelectItem key={valor} value={valor}>
                  {etiqueta}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <Tabs
          value={filtros.vista}
          onValueChange={(valor) => actualizarParametroURL("vista", valor, "todos")}
          className="-mx-4 overflow-x-auto px-4 [scrollbar-width:none] md:mx-0 md:px-0"
        >
          <TabsList className="h-11 md:h-9">
            {VISTAS.map((vista) => (
              <TabsTrigger key={vista} value={vista} className="flex-none px-3">
                {ETIQUETAS_VISTA[vista]}
                <span className="text-muted-foreground tabular-nums">{cantidades[vista]}</span>
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      </div>

      <div className="flex min-h-9 items-center justify-between gap-2 text-sm text-muted-foreground">
        <p aria-live="polite">
          {filtrados.length === 1 ? "1 ejercicio" : `${filtrados.length} ejercicios`}
        </p>
        {hayFiltros && (
          <Button variant="ghost" size="sm" onClick={limpiarFiltros}>
            <XIcon /> Limpiar filtros
          </Button>
        )}
      </div>

      {filtrados.length === 0 ? (
        <EstadoVacio
          icono={SearchXIcon}
          titulo="No hay ejercicios que coincidan"
          descripcion={hayFiltros ? "Probá con otra búsqueda o quitá algún filtro." : MENSAJES_VISTA_VACIA[filtros.vista]}
          accion={
            hayFiltros && (
              <Button variant="outline" onClick={limpiarFiltros}>
                Limpiar filtros
              </Button>
            )
          }
        />
      ) : (
        <>
          <ul className="flex flex-col divide-y overflow-hidden rounded-2xl border bg-card">
            {visibles.map((ejercicio) => {
              const nombre = nombreVisible(ejercicio);
              return (
                <li key={ejercicio.id} className="flex items-center">
                  <Link
                    href={`/ejercicios/${ejercicio.id}`}
                    className="flex min-w-0 flex-1 items-center gap-3 py-2.5 pr-1 pl-3 transition-colors hover:bg-muted/50 active:bg-muted"
                  >
                    <ImagenEjercicio
                      path={ejercicio.imagen_inicio}
                      alt=""
                      sizes="80px"
                      className="w-20 shrink-0"
                    />
                    <span className="min-w-0 flex-1">
                      <span className="line-clamp-2 leading-snug font-medium">{nombre}</span>
                      <span className="mt-0.5 flex items-center gap-1.5">
                        {ejercicio.es_propio && <Badge variant="secondary">Propio</Badge>}
                        <span className="truncate text-sm text-muted-foreground">{detalle(ejercicio)}</span>
                      </span>
                    </span>
                  </Link>
                  <BotonFavorito
                    ejercicioId={ejercicio.id}
                    favorito={ejercicio.favorito}
                    nombre={nombre}
                    className="mr-1.5 shrink-0"
                  />
                </li>
              );
            })}
          </ul>

          {hayMas && (
            <div ref={centinela} className="flex justify-center">
              <Button variant="ghost" onClick={cargarMas}>
                <Loader2Icon className="animate-spin" /> Cargando más…
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
