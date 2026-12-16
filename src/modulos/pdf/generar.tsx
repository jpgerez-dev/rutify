import { pdf } from "@react-pdf/renderer";

import { urlPublicaStorage } from "@/lib/storage";

import type { DatosPdf } from "./datos";
import { DocumentoRutina, type ImagenesPdf } from "./documento";

/**
 * Se carga solo al generar un PDF (import dinámico): react-pdf es pesado y no
 * tiene que estar en el bundle de las páginas.
 */

/** En el PDF las fotos miden ~81 pt de ancho: 360 px alcanzan para verse nítidas. */
const ANCHO_IMAGEN = 360;
const ANCHO_LOGO = 480;
const CALIDAD_JPEG = 0.78;
const DESCARGAS_EN_PARALELO = 6;

export type ProgresoPdf =
  | { etapa: "imagenes"; listas: number; total: number }
  | { etapa: "armando" };

/** Baja la imagen y la achica en un canvas. Si falla, el PDF sale sin esa foto. */
async function prepararImagen(url: string, ancho: number, conTransparencia: boolean) {
  try {
    const respuesta = await fetch(url);
    if (!respuesta.ok) return null;
    const bitmap = await createImageBitmap(await respuesta.blob());
    const escala = Math.min(1, ancho / bitmap.width);
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * escala);
    canvas.height = Math.round(bitmap.height * escala);
    const contexto = canvas.getContext("2d");
    if (!contexto) return null;
    if (!conTransparencia) {
      contexto.fillStyle = "#ffffff";
      contexto.fillRect(0, 0, canvas.width, canvas.height);
    }
    contexto.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    return conTransparencia ? canvas.toDataURL("image/png") : canvas.toDataURL("image/jpeg", CALIDAD_JPEG);
  } catch {
    return null;
  }
}

async function prepararImagenes(
  datos: DatosPdf,
  alAvanzar: (progreso: ProgresoPdf) => void,
): Promise<ImagenesPdf> {
  type Pedido = { clave: string; url: string; ancho: number; conTransparencia: boolean };
  const pedidos = new Map<string, Pedido>();
  for (const dia of datos.dias) {
    for (const ejercicio of dia.ejercicios) {
      for (const { bucket, path } of ejercicio.imagenes) {
        const clave = `${bucket}/${path}`;
        pedidos.set(clave, { clave, url: urlPublicaStorage(bucket, path), ancho: ANCHO_IMAGEN, conTransparencia: false });
      }
    }
  }
  if (datos.marca.logo) {
    const { bucket, path } = datos.marca.logo;
    const clave = `${bucket}/${path}`;
    // El logo puede ser PNG con fondo transparente: se conserva.
    pedidos.set(clave, {
      clave,
      url: urlPublicaStorage(bucket, path),
      ancho: ANCHO_LOGO,
      conTransparencia: path.toLowerCase().endsWith(".png"),
    });
  }

  const pendientes = [...pedidos.values()];
  const total = pendientes.length;
  const imagenes: ImagenesPdf = new Map();
  let listas = 0;
  alAvanzar({ etapa: "imagenes", listas, total });

  async function trabajador() {
    for (let pedido = pendientes.shift(); pedido; pedido = pendientes.shift()) {
      const src = await prepararImagen(pedido.url, pedido.ancho, pedido.conTransparencia);
      if (src) imagenes.set(pedido.clave, src);
      alAvanzar({ etapa: "imagenes", listas: ++listas, total });
    }
  }
  await Promise.all(Array.from({ length: Math.min(DESCARGAS_EN_PARALELO, total) }, trabajador));
  return imagenes;
}

export async function generarPdf(
  datos: DatosPdf,
  alAvanzar: (progreso: ProgresoPdf) => void,
): Promise<Blob> {
  const imagenes = await prepararImagenes(datos, alAvanzar);
  alAvanzar({ etapa: "armando" });
  return pdf(<DocumentoRutina datos={datos} imagenes={imagenes} />).toBlob();
}
