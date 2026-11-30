/**
 * Reduz e converte uma imagem no navegador, para o arquivo caber no limite do servidor. Tenta
 * o lado pedido e, se ainda ficar grande, a metade.
 */
export async function shrinkImage(file: File, side: number, maxBytes: number): Promise<Blob> {
  const image = await createImageBitmap(file).catch(() => {
    throw new Error('Não foi possível ler a imagem. Use PNG, JPEG ou WebP.');
  });
  for (const limit of [side, side / 2]) {
    const scale = Math.min(1, limit / Math.max(image.width, image.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.width * scale));
    canvas.height = Math.max(1, Math.round(image.height * scale));
    canvas.getContext('2d')!.drawImage(image, 0, 0, canvas.width, canvas.height);
    // Sem suporte a WebP, o navegador devolve PNG.
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/webp', 0.85),
    );
    if (blob && blob.size <= maxBytes) return blob;
  }
  throw new Error('A imagem é grande demais. Use uma menor.');
}
