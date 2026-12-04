/** Destino de retorno após o login: só caminhos deste site. */
export function safePath(value: string | null | undefined, fallback = '/'): string {
  if (!value || !value.startsWith('/') || value.startsWith('//') || value.includes('\\')) {
    return fallback;
  }
  return value;
}

/**
 * Endereço de uma tela de conta que volta para `path` depois: sem `voltar` quando o destino é o
 * painel (o padrão) e com as barras legíveis (`/entrar?voltar=/pedidos/12`).
 */
export function withReturn(base: string, path: string | null | undefined): string {
  const target = safePath(path);
  if (target === '/') return base;
  return `${base}?voltar=${target.replace(/[?#&%+ ]/g, (c) => encodeURIComponent(c))}`;
}
