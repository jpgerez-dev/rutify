"use client";

import {
  CheckIcon,
  Loader2Icon,
  PlusIcon,
  RefreshCwIcon,
  SearchIcon,
  SearchXIcon,
  StarIcon,
  XIcon,
} from "lucide-react";
import Link from "next/link";
import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";

import { EstadoVacio } from "@/components/layout/estado-vacio";
import { Button } from "@/components/ui/button";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { etiquetaEquipamiento, etiquetaMusculo, type Musculo } from "@/lib/etiquetas";
import { useRenderIncremental } from "@/lib/render-incremental";
import { cn } from "@/lib/utils";
import { ImagenEjercicio } from "@/modulos/ejercicios/componentes/imagen-ejercicio";
import type { EjercicioResumen } from "@/modulos/ejercicios/consultas";
import { OPCIONES_MUSCULO, filtrarEjercicios, indexarEjercicios } from "@/modulos/ejercicios/filtros";
import { nombreVisible } from "@/modulos/ejercicios/utilidades";

import { agregarEjercicioADia } from "../../acciones";
import type { DiaDeRutina } from "../../consultas";
import { esProvisorio, idProvisorio, useConstructor } from "./contexto";

// -----------------------------------------------------------------------------
// Biblioteca: se pide una vez y se reutiliza entre aperturas. Pasado un minuto
// se vuelve a pedir en segundo plano (mostrando la anterior mientras tanto),
// por si el entrenador editó ejercicios o favoritos en otra pantalla.
// -----------------------------------------------------------------------------
const VIGENCIA_MS = 60_000;
let ultimoPedido: { promesa: Promise<EjercicioResumen[]>; desde: number } | null = null;

class SesionVencida extends Error {}

function pedirBiblioteca(): Promise<EjercicioResumen[]> {
  if (ultimoPedido && Date.now() - ultimoPedido.desde < VIGENCIA_MS) return ultimoPedido.promesa;

  const promesa = fetch("/api/ejercicios", { cache: "no-store" }).then(async (respuesta) => {
    if (respuesta.status === 401) throw new SesionVencida();
    if (!respuesta.ok) throw new Error("No se pudo cargar la biblioteca.");
    return (await respuesta.json()) as EjercicioResumen[];
  });
  const pedido = { promesa, desde: Date.now() };
  ultimoPedido = pedido;
  // Si falla, el próximo intento vuelve a pedir.
  promesa.catch(() => {
    if (ultimoPedido === pedido) ultimoPedido = null;
  });
  return promesa;
}

/** Favoritos primero; dentro de cada grupo se respeta el orden alfabético. */
function favoritosPrimero(ejercicios: EjercicioResumen[]): EjercicioResumen[] {
  return [...ejercicios.filter((e) => e.favorito), ...ejercicios.filter((e) => !e.favorito)];
}

type EstadoBiblioteca =
  | { estado: "cargando" }
  | { estado: "error"; sesionVencida: boolean }
  | { estado: "lista"; ejercicios: EjercicioResumen[] };

const TODOS = "todos";

function FilaSkeleton() {
  return (
    <li className="flex items-center gap-3 px-4 py-2.5">
      <Skeleton className="aspect-[3/2] w-16 rounded-lg" />
      <span className="flex flex-1 flex-col gap-1.5">
        <Skeleton className="h-4 w-3/4" />
        <Skeleton className="h-3.5 w-1/2" />
      </span>
    </li>
  );
}

function ContenidoSelector({
  dia,
  biblioteca,
  onReintentar,
  onCerrar,
}: {
  dia: DiaDeRutina;
  biblioteca: EstadoBiblioteca;
  onReintentar: () => void;
  onCerrar: () => void;
}) {
  const { ejecutar } = useConstructor();
  const [busqueda, setBusqueda] = useState("");
  const [musculo, setMusculo] = useState<Musculo | "">("");
  const [soloFavoritos, setSoloFavoritos] = useState(false);
  const busquedaDiferida = useDeferredValue(busqueda);
  const inputBusqueda = useRef<HTMLInputElement>(null);
  const lista = useRef<HTMLDivElement>(null);

  const ejercicios = biblioteca.estado === "lista" ? biblioteca.ejercicios : null;
  const indexados = useMemo(
    () => (ejercicios ? indexarEjercicios(favoritosPrimero(ejercicios)) : []),
    [ejercicios],
  );
  const filtrados = useMemo(
    () =>
      filtrarEjercicios(indexados, {
        busqueda: busquedaDiferida,
        musculo,
        equipamiento: "",
        vista: soloFavoritos ? "favoritos" : "todos",
      }),
    [indexados, busquedaDiferida, musculo, soloFavoritos],
  );
  const clave = `${busquedaDiferida}|${musculo}|${soloFavoritos}`;
  const { visibles, hayMas, cargarMas, centinela } = useRenderIncremental(filtrados, clave);

  // Al cambiar los filtros, la lista vuelve arriba.
  useEffect(() => {
    lista.current?.scrollTo({ top: 0 });
  }, [clave]);

  // Cuántas veces está cada ejercicio en el día (y si alguna todavía se está guardando).
  const enDia = useMemo(() => {
    const conteo = new Map<string, { cantidad: number; guardando: boolean }>();
    for (const item of dia.ejercicios) {
      const previo = conteo.get(item.ejercicio.id) ?? { cantidad: 0, guardando: false };
      conteo.set(item.ejercicio.id, {
        cantidad: previo.cantidad + 1,
        guardando: previo.guardando || esProvisorio(item.id),
      });
    }
    return conteo;
  }, [dia.ejercicios]);

  function agregar(ejercicio: EjercicioResumen) {
    ejecutar(
      {
        tipo: "agregarEjercicio",
        diaId: dia.id,
        item: {
          id: idProvisorio(),
          orden: dia.ejercicios.length,
          series: null,
          repeticiones: null,
          rir: null,
          descanso: null,
          carga: null,
          tecnica: null,
          notas: null,
          ejercicio: {
            id: ejercicio.id,
            nombre: ejercicio.nombre,
            nombre_es: ejercicio.nombre_es,
            imagen_inicio: ejercicio.imagen_inicio,
            imagen_fin: null, // no está en la biblioteca resumida; llega al refrescar
            musculos_primarios: ejercicio.musculos_primarios,
            equipamiento: ejercicio.equipamiento,
          },
        },
      },
      () => agregarEjercicioADia(dia.id, ejercicio.id),
    );
  }

  const hayFiltros = Boolean(busqueda || musculo || soloFavoritos);
  function limpiarFiltros() {
    setBusqueda("");
    setMusculo("");
    setSoloFavoritos(false);
  }

  const cantidadEnDia = dia.ejercicios.length;

  return (
    <>
      <DrawerHeader className="gap-3 pb-3">
        <div>
          <DrawerTitle className="truncate">Agregar a «{dia.nombre}»</DrawerTitle>
          <DrawerDescription aria-live="polite">
            {cantidadEnDia === 0
              ? "Tocá un ejercicio para sumarlo al día."
              : `${cantidadEnDia === 1 ? "1 ejercicio" : `${cantidadEnDia} ejercicios`} en el día. Tocá para sumar más.`}
          </DrawerDescription>
        </div>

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
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            className="pr-10 pl-10 [&::-webkit-search-cancel-button]:hidden"
          />
          {busqueda && (
            <button
              type="button"
              aria-label="Borrar búsqueda"
              onClick={() => {
                setBusqueda("");
                inputBusqueda.current?.focus();
              }}
              className="absolute top-1/2 right-1 grid size-9 -translate-y-1/2 place-items-center rounded-md text-muted-foreground hover:text-foreground"
            >
              <XIcon className="size-4" />
            </button>
          )}
        </div>

        <div className="grid grid-cols-[1fr_auto] gap-2">
          <Select value={musculo || TODOS} onValueChange={(v) => setMusculo(v === TODOS ? "" : (v as Musculo))}>
            <SelectTrigger className="w-full" aria-label="Filtrar por músculo">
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
          <Button
            type="button"
            variant={soloFavoritos ? "secondary" : "outline"}
            aria-pressed={soloFavoritos}
            onClick={() => setSoloFavoritos((v) => !v)}
          >
            <StarIcon className={cn(soloFavoritos && "fill-amber-400 text-amber-500")} /> Favoritos
          </Button>
        </div>
      </DrawerHeader>

      <div ref={lista} className="min-h-0 flex-1 overflow-y-auto overscroll-contain border-t">
        {biblioteca.estado === "cargando" ? (
          <ul aria-label="Cargando ejercicios" className="divide-y">
            {Array.from({ length: 6 }, (_, i) => (
              <FilaSkeleton key={i} />
            ))}
          </ul>
        ) : biblioteca.estado === "error" ? (
          <div className="p-4">
            {biblioteca.sesionVencida ? (
              <EstadoVacio
                icono={RefreshCwIcon}
                titulo="Tu sesión se venció"
                descripcion="Ingresá de nuevo para seguir armando la rutina."
                accion={
                  <Button asChild>
                    <Link href="/login">Ingresar</Link>
                  </Button>
                }
              />
            ) : (
              <EstadoVacio
                icono={RefreshCwIcon}
                titulo="No se pudo cargar la biblioteca"
                descripcion="Revisá tu conexión y probá de nuevo."
                accion={
                  <Button variant="outline" onClick={onReintentar}>
                    <RefreshCwIcon /> Reintentar
                  </Button>
                }
              />
            )}
          </div>
        ) : filtrados.length === 0 ? (
          <div className="p-4">
            <EstadoVacio
              icono={SearchXIcon}
              titulo={
                soloFavoritos && !busqueda && !musculo
                  ? "Todavía no marcaste favoritos"
                  : "No hay ejercicios que coincidan"
              }
              descripcion={
                soloFavoritos && !busqueda && !musculo
                  ? "Marcalos con la estrella en la biblioteca para tenerlos primero acá."
                  : "Probá con otra búsqueda o quitá algún filtro."
              }
              accion={
                hayFiltros && (
                  <Button variant="outline" onClick={limpiarFiltros}>
                    Limpiar filtros
                  </Button>
                )
              }
            />
          </div>
        ) : (
          <>
            <ul className="divide-y">
              {visibles.map((ejercicio) => {
                const nombre = nombreVisible(ejercicio);
                const uso = enDia.get(ejercicio.id);
                const detalle = [
                  ejercicio.musculos_primarios.map(etiquetaMusculo).join(", "),
                  etiquetaEquipamiento(ejercicio.equipamiento),
                ]
                  .filter(Boolean)
                  .join(" · ");
                return (
                  <li key={ejercicio.id}>
                    <button
                      type="button"
                      onClick={() => agregar(ejercicio)}
                      aria-label={
                        uso
                          ? `Agregar ${nombre} otra vez (ya está ${uso.cantidad === 1 ? "1 vez" : `${uso.cantidad} veces`})`
                          : `Agregar ${nombre}`
                      }
                      className="flex w-full items-center gap-3 px-4 py-2.5 text-left transition-colors hover:bg-muted/50 active:bg-muted"
                    >
                      <ImagenEjercicio
                        path={ejercicio.imagen_inicio}
                        alt=""
                        sizes="64px"
                        className="w-16 shrink-0"
                      />
                      <span className="min-w-0 flex-1">
                        <span className="flex items-start gap-1">
                          <span className="line-clamp-2 leading-snug font-medium">{nombre}</span>
                          {ejercicio.favorito && (
                            <StarIcon
                              className="mt-0.5 size-3.5 shrink-0 fill-amber-400 text-amber-500"
                              aria-label="Favorito"
                            />
                          )}
                        </span>
                        <span className="block truncate text-sm text-muted-foreground">{detalle}</span>
                      </span>
                      {uso ? (
                        <span className="flex h-7 shrink-0 items-center gap-1 rounded-full bg-primary px-2.5 text-xs font-semibold text-primary-foreground tabular-nums">
                          {uso.guardando ? (
                            <Loader2Icon className="size-3.5 animate-spin" aria-hidden />
                          ) : (
                            <CheckIcon className="size-3.5" aria-hidden />
                          )}
                          {uso.cantidad > 1 && `×${uso.cantidad}`}
                        </span>
                      ) : (
                        <span className="grid size-7 shrink-0 place-items-center rounded-full border text-muted-foreground">
                          <PlusIcon className="size-4" aria-hidden />
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
            {hayMas && (
              <div ref={centinela} className="flex justify-center py-2">
                <Button variant="ghost" onClick={cargarMas}>
                  <Loader2Icon className="animate-spin" /> Cargando más…
                </Button>
              </div>
            )}
          </>
        )}
      </div>

      <DrawerFooter className="border-t">
        <Button size="lg" onClick={onCerrar}>
          Listo
        </Button>
      </DrawerFooter>
    </>
  );
}

export function SelectorEjercicios({
  diaId,
  abierto,
  onCerrar,
}: {
  diaId: string | null;
  abierto: boolean;
  onCerrar: () => void;
}) {
  const { dias } = useConstructor();
  const dia = dias.find((d) => d.id === diaId) ?? null;
  const [biblioteca, setBiblioteca] = useState<EstadoBiblioteca>({ estado: "cargando" });
  const [intento, setIntento] = useState(0);

  // Se pide al entrar al constructor (para que el selector abra al instante)
  // y en cada apertura, por si quedó vieja.
  useEffect(() => {
    let vigente = true;
    pedirBiblioteca().then(
      (ejercicios) => vigente && setBiblioteca({ estado: "lista", ejercicios }),
      (error: unknown) =>
        vigente &&
        setBiblioteca((previo) =>
          // Si ya había una lista, se sigue mostrando: el error solo importa sin datos.
          previo.estado === "lista"
            ? previo
            : { estado: "error", sesionVencida: error instanceof SesionVencida },
        ),
    );
    return () => {
      vigente = false;
    };
  }, [abierto, intento]);

  function reintentar() {
    setBiblioteca({ estado: "cargando" });
    setIntento((n) => n + 1);
  }

  return (
    <Drawer open={abierto && dia !== null} onOpenChange={(abrir) => !abrir && onCerrar()}>
      <DrawerContent className="data-[vaul-drawer-direction=bottom]:h-[92dvh] data-[vaul-drawer-direction=bottom]:max-h-[92dvh] md:mx-auto md:max-w-xl">
        {dia && (
          <ContenidoSelector dia={dia} biblioteca={biblioteca} onReintentar={reintentar} onCerrar={onCerrar} />
        )}
      </DrawerContent>
    </Drawer>
  );
}
