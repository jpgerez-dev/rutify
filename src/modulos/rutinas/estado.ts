import { diasEntre, formatearFecha, sumarDias } from "@/lib/fechas";

/** Lo que define en qué momento está una rutina. Las fechas son "YYYY-MM-DD". */
export type Periodo = { fecha_inicio: string | null; semanas: number | null };

/** Último día de la rutina (inclusive), si tiene fecha de inicio y semanas. */
export function fechaFin({ fecha_inicio, semanas }: Periodo): string | null {
  return fecha_inicio && semanas ? sumarDias(fecha_inicio, semanas * 7 - 1) : null;
}

export type EstadoRutina =
  | { tipo: "sin-fecha" }
  | { tipo: "proxima"; inicio: string }
  | { tipo: "en-curso"; semana: number; semanas: number | null }
  | { tipo: "terminada"; fin: string };

/** Estado de la rutina según sus fechas, mirada sola (sin compararla con otras). */
export function estadoRutina(periodo: Periodo, hoy: string): EstadoRutina {
  const { fecha_inicio, semanas } = periodo;
  if (!fecha_inicio) return { tipo: "sin-fecha" };
  if (fecha_inicio > hoy) return { tipo: "proxima", inicio: fecha_inicio };
  const fin = fechaFin(periodo);
  if (fin && fin < hoy) return { tipo: "terminada", fin };
  return { tipo: "en-curso", semana: Math.floor(diasEntre(fecha_inicio, hoy) / 7) + 1, semanas };
}

export function textoEstado(estado: EstadoRutina): string {
  switch (estado.tipo) {
    case "sin-fecha":
      return "Sin fecha de inicio";
    case "proxima":
      return `Empieza el ${formatearFecha(estado.inicio)}`;
    case "en-curso":
      return estado.semanas ? `Semana ${estado.semana} de ${estado.semanas}` : `Semana ${estado.semana}`;
    case "terminada":
      return `Terminó el ${formatearFecha(estado.fin)}`;
  }
}

/** "15 dic 2026 – 11 ene 2027", o "Desde el 15 dic 2026" si no tiene semanas. */
export function textoRango(periodo: Periodo): string | null {
  if (!periodo.fecha_inicio) return null;
  const fin = fechaFin(periodo);
  return fin
    ? `${formatearFecha(periodo.fecha_inicio)} – ${formatearFecha(fin)}`
    : `Desde el ${formatearFecha(periodo.fecha_inicio)}`;
}

/** Fecha sugerida para la rutina que sigue: el día después de que termina esta (nunca antes de hoy). */
export function inicioSiguiente(periodo: Periodo, hoy: string): string {
  const fin = fechaFin(periodo);
  const siguiente = fin ? sumarDias(fin, 1) : hoy;
  return siguiente > hoy ? siguiente : hoy;
}

/**
 * Historial de un alumno. La "actual" es la última que ya empezó, aunque se haya
 * pasado de sus semanas: es la que usa hasta que le armen otra. El resto:
 * próximas (la más cercana primero), anteriores (la más reciente primero) y sin fecha.
 */
export function ordenarHistorial<T extends Periodo & { created_at: string }>(rutinas: T[], hoy: string) {
  const masNuevaPrimero = (a: T, b: T) =>
    (b.fecha_inicio ?? "").localeCompare(a.fecha_inicio ?? "") || b.created_at.localeCompare(a.created_at);

  const empezadas = rutinas.filter((r) => r.fecha_inicio && r.fecha_inicio <= hoy).sort(masNuevaPrimero);
  const proximas = rutinas
    .filter((r) => r.fecha_inicio && r.fecha_inicio > hoy)
    .sort((a, b) => masNuevaPrimero(b, a));
  const sinFecha = rutinas.filter((r) => !r.fecha_inicio).sort(masNuevaPrimero);
  const [actual = null, ...anteriores] = empezadas;

  return { actual, proximas, anteriores, sinFecha };
}
