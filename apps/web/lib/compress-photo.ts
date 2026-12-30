// Compressão de foto no navegador antes do upload (Theo, 2026-12-29):
// maior lado em 1600px, JPEG qualidade 0.8, orientação EXIF respeitada.
// O limite de tamanho no bucket é definido por Theo no banco.
export async function compressPhoto(file: File): Promise<Blob> {
  const img = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const scale = Math.min(1, 1600 / Math.max(img.width, img.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(img.width * scale);
  canvas.height = Math.round(img.height * scale);
  canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height);
  img.close();

  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Falha ao comprimir'))),
      'image/jpeg',
      0.8,
    ),
  );
}

// HEIC/HEIF nunca sobe para o bucket: converte para JPEG no navegador
// antes de comprimir. heic-to só é baixado (lazy) quando o arquivo é HEIC,
// caso típico de foto vinda do computador; no celular o sistema já entrega
// JPEG. Depois da conversão, o caminho é o mesmo: JPEG 1600px, 0.8, .jpg.
export async function preparePhoto(file: File): Promise<Blob> {
  const isHeicFile =
    file.type === 'image/heic' ||
    file.type === 'image/heif' ||
    /\.(heic|heif)$/i.test(file.name);
  if (!isHeicFile) return compressPhoto(file);
  const { heicTo } = await import('heic-to');
  const jpeg = await heicTo({ blob: file, type: 'image/jpeg', quality: 0.9 });
  return compressPhoto(new File([jpeg], 'foto.jpg', { type: 'image/jpeg' }));
}
