"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useTransition } from "react";

/**
 * Deslizar el dedo a los costados en una sección principal (Inicio, Alumnos…)
 * lleva a la sección vecina, en el orden de la barra inferior. En el plan gratis
 * de Netlify el cartel "Powered by Netlify" tapa las dos últimas pestañas.
 *
 * Para no pisar otros gestos, no se activa si el toque empieza:
 * - en un campo de texto o un selector,
 * - en algo con scroll horizontal (p. ej. las pestañas de vista de Ejercicios),
 * - cerca de los bordes (el "atrás" del sistema),
 * - con un diálogo, un drawer o un menú abiertos.
 * Tampoco si la página tiene un formulario con cambios sin guardar: los formularios
 * de las secciones principales lo marcan con `data-cambios-sin-guardar`.
 */

const DISTANCIA_MINIMA = 70; // px
const DURACION_MAXIMA = 700; // ms
const MARGEN_BORDE = 24; // px
const DURACION_ENTRADA = 220; // ms, igual que la animación de globals.css

const SIN_GESTO = 'input, textarea, select, [contenteditable="true"], [data-sin-gestos]';
const BLOQUEA_GESTO = [
  '[role="dialog"]',
  '[role="alertdialog"]',
  '[role="menu"]',
  '[role="listbox"]',
  "[data-cambios-sin-guardar]",
].join(", ");

type Direccion = "siguiente" | "anterior";

function tieneScrollHorizontal(elemento: Element | null): boolean {
  for (let nodo = elemento; nodo && nodo !== document.body; nodo = nodo.parentElement) {
    if (nodo.scrollWidth > nodo.clientWidth + 1) {
      const { overflowX } = getComputedStyle(nodo);
      if (overflowX === "auto" || overflowX === "scroll") return true;
    }
  }
  return false;
}

function puedeEmpezar(evento: TouchEvent): boolean {
  const toque = evento.touches[0];
  if (!toque || evento.touches.length > 1) return false;
  if (toque.clientX < MARGEN_BORDE || toque.clientX > window.innerWidth - MARGEN_BORDE) return false;
  if (document.querySelector(BLOQUEA_GESTO)) return false;
  const objetivo = evento.target instanceof Element ? evento.target : null;
  if (objetivo?.closest(SIN_GESTO)) return false;
  return !tieneScrollHorizontal(objetivo);
}

/** Marca de animación en <html> (ver `data-gesto` en globals.css). */
function marcar(valor: string | null) {
  if (valor) document.documentElement.dataset.gesto = valor;
  else delete document.documentElement.dataset.gesto;
}

export function useDeslizarEntreSecciones(secciones: readonly string[]) {
  const pathname = usePathname();
  const router = useRouter();
  const [navegando, iniciarNavegacion] = useTransition();
  const direccion = useRef<Direccion | null>(null);

  const indice = secciones.indexOf(pathname);

  useEffect(() => {
    if (indice === -1) return; // solo en las páginas principales, no en fichas ni formularios

    let inicio: { x: number; y: number; t: number } | null = null;

    function alTocar(evento: TouchEvent) {
      const toque = evento.touches[0];
      inicio = toque && puedeEmpezar(evento) ? { x: toque.clientX, y: toque.clientY, t: evento.timeStamp } : null;
    }

    function alSoltar(evento: TouchEvent) {
      const toque = evento.changedTouches[0];
      if (!inicio || !toque) return;
      const dx = toque.clientX - inicio.x;
      const dy = toque.clientY - inicio.y;
      const rapido = evento.timeStamp - inicio.t <= DURACION_MAXIMA;
      inicio = null;
      // Bien horizontal: si no, era un scroll en diagonal.
      if (!rapido || Math.abs(dx) < DISTANCIA_MINIMA || Math.abs(dx) < 2 * Math.abs(dy)) return;
      if (window.getSelection()?.toString()) return;

      const sentido: Direccion = dx < 0 ? "siguiente" : "anterior";
      const destino = secciones[indice + (sentido === "siguiente" ? 1 : -1)];
      if (!destino) return;

      direccion.current = sentido;
      marcar(`sale-${sentido}`); // respuesta inmediata, antes de que llegue la página
      iniciarNavegacion(() => router.push(destino));
    }

    function alCancelar() {
      inicio = null;
    }

    document.addEventListener("touchstart", alTocar, { passive: true });
    document.addEventListener("touchend", alSoltar, { passive: true });
    document.addEventListener("touchcancel", alCancelar, { passive: true });
    return () => {
      document.removeEventListener("touchstart", alTocar);
      document.removeEventListener("touchend", alSoltar);
      document.removeEventListener("touchcancel", alCancelar);
    };
  }, [indice, secciones, router]);

  // Llegó la página nueva: entra desde el costado (antes de pintarse).
  useLayoutEffect(() => {
    const sentido = direccion.current;
    if (!sentido) return;
    direccion.current = null;
    marcar(`entra-${sentido}`);
    const temporizador = setTimeout(() => marcar(null), DURACION_ENTRADA);
    return () => {
      clearTimeout(temporizador);
      marcar(null);
    };
  }, [pathname]);

  // Si la navegación terminó sin cambiar de página (p. ej. falló), se deshace la salida.
  useEffect(() => {
    if (!navegando && direccion.current) {
      direccion.current = null;
      marcar(null);
    }
  }, [navegando]);

  // Al salir de la app (p. ej. sesión vencida → /login) no queda ninguna marca.
  useEffect(() => () => marcar(null), []);
}
