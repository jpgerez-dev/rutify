/**
 * Utilidades de imágenes que corren solo en el navegador (canvas).
 * react-pdf no soporta WebP y el PDF tiene que ser liviano: las imágenes se
 * guardan como JPEG (o PNG, solo los logos con transparencia) de hasta 600px de lado.
 *
 * Pensado para fotos de celular (sobre todo iPhone):
 * - Se decodifican con <img>: respeta la orientación EXIF en todos los navegadores
 *   actuales y no depende de opciones de createImageBitmap que Safari viejo no tiene
 *   (`imageOrientation: "from-image"` recién está desde Safari 16). createImageBitmap
 *   queda como plan B.
 * - Safari (iOS 17+) abre HEIC solo. Si el navegador no puede (Chrome en Android o
 *   en la compu), se convierte con heic2any, que se descarga recién en ese caso.
 */

const LADO_MAXIMO = 600;
const CALIDAD_JPEG = 0.8;

export class ErrorImagen extends Error {}

const MENSAJE_NO_ES_IMAGEN = "Ese archivo no es una foto. Elegí una imagen JPG, PNG o HEIC.";
const MENSAJE_HEIC =
  "No pudimos abrir la foto HEIC. Probá sacándole una captura de pantalla y subí la captura.";
const MENSAJE_ILEGIBLE =
  "No pudimos abrir la foto: puede estar dañada o ser demasiado grande. Probá con otra o con una captura de pantalla.";
const MENSAJE_CANVAS =
  "Tu navegador no pudo achicar la foto. Probá con otra o con una captura de pantalla.";

const EXTENSION_IMAGEN = /\.(jpe?g|jfif|png|gif|webp|avif|bmp|heic|heif)$/i;
const EXTENSION_HEIC = /\.(heic|heif)$/i;
/** Marcas ISO-BMFF de HEIC/HEIF ("ftyp" + marca, en los bytes 4 a 11 del archivo). */
const MARCAS_HEIC = new Set(["heic", "heix", "hevc", "hevx", "heim", "heis", "hevm", "hevs", "mif1", "msf1"]);

async function leerCabecera(archivo: Blob): Promise<string> {
  try {
    const bytes = new Uint8Array(await archivo.slice(0, 12).arrayBuffer());
    return String.fromCharCode(...bytes);
  } catch {
    return "";
  }
}

/** HEIC/HEIF por tipo, extensión o firma (algunos navegadores lo entregan sin `type`). */
function esHeic(archivo: File, cabecera: string): boolean {
  return (
    /^image\/hei[cf]/i.test(archivo.type) ||
    EXTENSION_HEIC.test(archivo.name) ||
    (cabecera.slice(4, 8) === "ftyp" && MARCAS_HEIC.has(cabecera.slice(8, 12)))
  );
}

function pareceImagen(archivo: File, heic: boolean): boolean {
  if (archivo.type.startsWith("image/") || heic) return true;
  // Sin tipo (o genérico): se decide por la extensión.
  return (
    (archivo.type === "" || archivo.type === "application/octet-stream") &&
    EXTENSION_IMAGEN.test(archivo.name)
  );
}

type ImagenDecodificada = {
  fuente: CanvasImageSource;
  ancho: number;
  alto: number;
  liberar: () => void;
};

async function decodificarConImg(blob: Blob): Promise<ImagenDecodificada> {
  const url = URL.createObjectURL(blob);
  try {
    const img = new Image();
    img.decoding = "async";
    img.src = url;
    await img.decode();
    if (!img.naturalWidth || !img.naturalHeight) throw new Error("Imagen sin tamaño");
    return {
      fuente: img,
      ancho: img.naturalWidth,
      alto: img.naturalHeight,
      liberar: () => URL.revokeObjectURL(url),
    };
  } catch (error) {
    URL.revokeObjectURL(url);
    throw error;
  }
}

async function decodificarConBitmap(blob: Blob): Promise<ImagenDecodificada> {
  // Sin opciones: `imageOrientation: "from-image"` no existe antes de Safari 16.
  const bitmap = await createImageBitmap(blob);
  return { fuente: bitmap, ancho: bitmap.width, alto: bitmap.height, liberar: () => bitmap.close() };
}

/** Intenta con <img> y, si falla, con createImageBitmap. null si el navegador no la puede abrir. */
async function decodificar(blob: Blob): Promise<ImagenDecodificada | null> {
  try {
    return await decodificarConImg(blob);
  } catch {
    // Sigue con el plan B.
  }
  if (typeof createImageBitmap !== "function") return null;
  try {
    return await decodificarConBitmap(blob);
  } catch {
    return null;
  }
}

/** HEIC → JPEG en el navegador. heic2any pesa ~1,3 MB: se descarga solo si hace falta. */
async function convertirHeic(archivo: Blob): Promise<Blob> {
  const { default: heic2any } = await import("heic2any");
  const resultado = await heic2any({ blob: archivo, toType: "image/jpeg", quality: 0.92 });
  const jpeg = Array.isArray(resultado) ? resultado[0] : resultado;
  if (!jpeg) throw new Error("heic2any no devolvió ninguna imagen");
  return jpeg;
}

function tieneTransparencia(contexto: CanvasRenderingContext2D, ancho: number, alto: number) {
  const { data } = contexto.getImageData(0, 0, ancho, alto);
  for (let i = 3; i < data.length; i += 4) {
    if (data[i]! < 255) return true;
  }
  return false;
}

async function achicar(
  imagen: ImagenDecodificada,
  conservarTransparencia: boolean,
): Promise<Blob> {
  const escala = Math.min(1, LADO_MAXIMO / Math.max(imagen.ancho, imagen.alto));
  const ancho = Math.max(1, Math.round(imagen.ancho * escala));
  const alto = Math.max(1, Math.round(imagen.alto * escala));

  const canvas = document.createElement("canvas");
  canvas.width = ancho;
  canvas.height = alto;
  const contexto = canvas.getContext("2d");
  if (!contexto) throw new ErrorImagen(MENSAJE_CANVAS);

  contexto.imageSmoothingQuality = "high";
  contexto.drawImage(imagen.fuente, 0, 0, ancho, alto);

  const png = conservarTransparencia && tieneTransparencia(contexto, ancho, alto);
  if (!png) {
    // Fondo blanco por detrás: la transparencia quedaría negra en JPEG.
    contexto.globalCompositeOperation = "destination-over";
    contexto.fillStyle = "#fff";
    contexto.fillRect(0, 0, ancho, alto);
  }

  return await new Promise<Blob>((resolver, rechazar) =>
    canvas.toBlob(
      (blob) => (blob ? resolver(blob) : rechazar(new ErrorImagen(MENSAJE_CANVAS))),
      png ? "image/png" : "image/jpeg",
      CALIDAD_JPEG,
    ),
  );
}

/**
 * Redimensiona la imagen (respetando la orientación EXIF) y la convierte a JPEG.
 * Con `conservarTransparencia` (logos), si tiene partes transparentes queda en PNG
 * para que en el PDF no aparezca un recuadro blanco. Los errores son ErrorImagen
 * con un mensaje para mostrar tal cual.
 */
export async function prepararImagen(
  archivo: File,
  { conservarTransparencia = false }: { conservarTransparencia?: boolean } = {},
): Promise<Blob> {
  const cabecera = await leerCabecera(archivo);
  const heic = esHeic(archivo, cabecera);
  if (!pareceImagen(archivo, heic)) throw new ErrorImagen(MENSAJE_NO_ES_IMAGEN);

  let imagen = await decodificar(archivo);
  if (!imagen && heic) {
    let jpeg: Blob;
    try {
      jpeg = await convertirHeic(archivo);
    } catch {
      throw new ErrorImagen(MENSAJE_HEIC);
    }
    imagen = await decodificar(jpeg);
    if (!imagen) throw new ErrorImagen(MENSAJE_HEIC);
  }
  if (!imagen) throw new ErrorImagen(MENSAJE_ILEGIBLE);

  try {
    return await achicar(imagen, conservarTransparencia);
  } catch (error) {
    throw error instanceof ErrorImagen ? error : new ErrorImagen(MENSAJE_CANVAS);
  } finally {
    imagen.liberar();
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
