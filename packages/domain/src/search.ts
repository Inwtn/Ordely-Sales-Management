/** Forma de comparar textos: sem acentos, sem caixa e sem pontuação ("João D'Ávila" → "joao d avila"). */
export function searchKey(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}
