/**
 * Utilidades de imágenes que corren solo en el navegador (canvas).
 * react-pdf no soporta WebP y el PDF tiene que ser liviano: todas las fotos se
 * guardan como JPEG de hasta 600px de lado.
 */

const LADO_MAXIMO = 600;
const CALIDAD_JPEG = 0.8;

export class ErrorImagen extends Error {}

/** Redimensiona la foto (respetando la orientación EXIF) y la convierte a JPEG. */
export async function prepararImagen(archivo: File): Promise<Blob> {
  if (!archivo.type.startsWith("image/")) {
    throw new ErrorImagen("El archivo no es una imagen.");
  }

  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(archivo, { imageOrientation: "from-image" });
  } catch {
    throw new ErrorImagen("No pudimos leer la imagen. Probá con una foto JPG o PNG.");
  }

  try {
    const escala = Math.min(1, LADO_MAXIMO / Math.max(bitmap.width, bitmap.height));
    const ancho = Math.round(bitmap.width * escala);
    const alto = Math.round(bitmap.height * escala);

    const canvas = document.createElement("canvas");
    canvas.width = ancho;
    canvas.height = alto;
    const contexto = canvas.getContext("2d");
    if (!contexto) throw new ErrorImagen("Tu navegador no pudo procesar la imagen.");

    // Fondo blanco: los PNG con transparencia quedarían negros en JPEG.
    contexto.fillStyle = "#fff";
    contexto.fillRect(0, 0, ancho, alto);
    contexto.imageSmoothingQuality = "high";
    contexto.drawImage(bitmap, 0, 0, ancho, alto);

    return await new Promise<Blob>((resolver, rechazar) =>
      canvas.toBlob(
        (blob) =>
          blob ? resolver(blob) : rechazar(new ErrorImagen("No pudimos convertir la imagen.")),
        "image/jpeg",
        CALIDAD_JPEG,
      ),
    );
  } finally {
    bitmap.close();
  }
}

/**
 * UUID v4. `crypto.randomUUID` solo existe en contextos seguros (https o
 * localhost); getRandomValues anda también al probar desde el celular por la red local.
 */
export function generarUUID(): string {
  if (typeof crypto.randomUUID === "function" && window.isSecureContext) return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6]! & 0x0f) | 0x40;
  bytes[8] = (bytes[8]! & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
