/** URL pública de un archivo de un bucket público (en la base se guarda el path). */
export function urlPublicaStorage(bucket: string, path: string): string {
  const pathCodificado = path.split("/").map(encodeURIComponent).join("/");
  return `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/${bucket}/${pathCodificado}`;
}
