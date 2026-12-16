"use client";

import {
  DownloadIcon,
  ExternalLinkIcon,
  FileCheckIcon,
  FileTextIcon,
  Loader2Icon,
  PaletteIcon,
  RefreshCwIcon,
  Share2Icon,
  TriangleAlertIcon,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";

import { nombreArchivoPdf, type DatosPdf } from "../datos";
import type { ProgresoPdf } from "../generar";

type Estado =
  | { tipo: "generando"; progreso: ProgresoPdf | null }
  | { tipo: "listo"; archivo: File; url: string; compartible: boolean }
  | { tipo: "error" };

const formatoMB = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 1, minimumFractionDigits: 1 });

function textoTamano(bytes: number): string {
  return bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${formatoMB.format(bytes / 1024 / 1024)} MB`;
}

function Progreso({ progreso }: { progreso: ProgresoPdf | null }) {
  const porcentaje =
    progreso?.etapa === "imagenes" && progreso.total > 0
      ? Math.round((progreso.listas / progreso.total) * 90)
      : progreso?.etapa === "armando"
        ? 95
        : 5;
  const texto =
    progreso?.etapa === "imagenes" && progreso.total > 0
      ? `Preparando las fotos (${progreso.listas} de ${progreso.total})…`
      : progreso?.etapa === "armando"
        ? "Armando el PDF…"
        : "Preparando…";

  return (
    <div className="flex flex-col gap-3 py-6" aria-live="polite">
      <p className="flex items-center gap-2 text-sm font-medium">
        <Loader2Icon className="size-4 animate-spin" aria-hidden /> {texto}
      </p>
      <div
        role="progressbar"
        aria-label="Generando el PDF"
        aria-valuenow={porcentaje}
        aria-valuemin={0}
        aria-valuemax={100}
        className="h-1.5 overflow-hidden rounded-full bg-muted"
      >
        <div className="h-full rounded-full bg-primary transition-[width]" style={{ width: `${porcentaje}%` }} />
      </div>
    </div>
  );
}

/**
 * Genera el PDF en el navegador y ofrece compartirlo (WhatsApp, mail…), bajarlo
 * o verlo. Primero se genera y después se comparte con otro toque: iOS solo
 * deja abrir el menú de compartir inmediatamente después de un toque.
 */
export function BotonPdf({ datos, variante = "boton" }: { datos: DatosPdf; variante?: "boton" | "icono" }) {
  const [abierto, setAbierto] = useState(false);
  const [estado, setEstado] = useState<Estado>({ tipo: "generando", progreso: null });
  const generacion = useRef(0);
  const nombre = nombreArchivoPdf(datos);
  const sinMarca = !datos.marca.nombre && !datos.marca.logo && datos.marca.contacto.length === 0;

  // La URL del PDF anterior se libera al reemplazarlo o al salir de la página.
  const urlActual = estado.tipo === "listo" ? estado.url : null;
  useEffect(() => {
    if (!urlActual) return;
    return () => URL.revokeObjectURL(urlActual);
  }, [urlActual]);

  async function generar() {
    const id = ++generacion.current;
    const vigente = () => id === generacion.current;
    setEstado({ tipo: "generando", progreso: null });
    try {
      const { generarPdf } = await import("../generar");
      const blob = await generarPdf(datos, (progreso) => {
        if (vigente()) setEstado({ tipo: "generando", progreso });
      });
      if (!vigente()) return;
      const archivo = new File([blob], nombre, { type: "application/pdf" });
      const compartible = typeof navigator.canShare === "function" && navigator.canShare({ files: [archivo] });
      setEstado({ tipo: "listo", archivo, url: URL.createObjectURL(archivo), compartible });
    } catch (error) {
      console.error(error);
      if (vigente()) setEstado({ tipo: "error" });
    }
  }

  function abrir() {
    setAbierto(true);
    void generar();
  }

  function cambiarAbierto(abrirDrawer: boolean) {
    setAbierto(abrirDrawer);
    // Si se cierra a mitad de camino, el resultado se descarta.
    if (!abrirDrawer && estado.tipo === "generando") generacion.current++;
  }

  async function compartir(archivo: File) {
    try {
      await navigator.share({ files: [archivo], title: archivo.name });
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      toast.error("No se pudo compartir. Descargalo y mandalo desde WhatsApp.");
    }
  }

  return (
    <>
      {variante === "boton" ? (
        <Button onClick={abrir} className="flex-1 sm:flex-none">
          <FileTextIcon /> Compartir PDF
        </Button>
      ) : (
        <Button variant="outline" size="icon" onClick={abrir} aria-label="PDF de la plantilla">
          <FileTextIcon />
        </Button>
      )}

      <Drawer open={abierto} onOpenChange={cambiarAbierto}>
        <DrawerContent className="md:mx-auto md:max-w-md">
          <DrawerHeader>
            <DrawerTitle>PDF de la rutina</DrawerTitle>
            <DrawerDescription className="break-words">{nombre}</DrawerDescription>
          </DrawerHeader>

          <div className="px-4">
            {estado.tipo === "generando" && <Progreso progreso={estado.progreso} />}

            {estado.tipo === "listo" && (
              <div className="flex items-center gap-3 rounded-xl border bg-muted/40 p-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
                  <FileCheckIcon className="size-5" aria-hidden />
                </span>
                <p className="text-sm">
                  <span className="block font-medium">Listo</span>
                  <span className="text-muted-foreground">
                    {textoTamano(estado.archivo.size)}
                    {estado.compartible && " · Elegí WhatsApp para mandárselo"}
                  </span>
                </p>
              </div>
            )}

            {estado.tipo === "error" && (
              <p className="flex gap-2 rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-sm">
                <TriangleAlertIcon className="mt-0.5 size-4 shrink-0 text-destructive" aria-hidden />
                No se pudo generar el PDF. Revisá tu conexión y probá de nuevo.
              </p>
            )}
          </div>

          <DrawerFooter>
            {estado.tipo === "listo" && (
              <>
                {estado.compartible && (
                  <Button size="lg" onClick={() => compartir(estado.archivo)}>
                    <Share2Icon /> Compartir
                  </Button>
                )}
                <div className="grid grid-cols-2 gap-2">
                  <Button variant={estado.compartible ? "outline" : "default"} asChild>
                    <a href={estado.url} download={nombre}>
                      <DownloadIcon /> Descargar
                    </a>
                  </Button>
                  <Button variant="outline" asChild>
                    <a href={estado.url} target="_blank" rel="noopener">
                      <ExternalLinkIcon /> Ver
                    </a>
                  </Button>
                </div>
                {sinMarca && (
                  <Button variant="ghost" asChild>
                    <Link href="/configuracion">
                      <PaletteIcon /> Sumá tu logo y tus datos al PDF
                    </Link>
                  </Button>
                )}
              </>
            )}
            {estado.tipo === "error" && (
              <Button size="lg" onClick={() => void generar()}>
                <RefreshCwIcon /> Reintentar
              </Button>
            )}
          </DrawerFooter>
        </DrawerContent>
      </Drawer>
    </>
  );
}
