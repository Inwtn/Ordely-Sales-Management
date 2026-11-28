/** Remove tokens de acesso que aparecem no endereço antes de a requisição ir para o log. */
export function redactRequestUrl(url: string): string {
  return url
    .replace(/(\/reset-password\/)[^/?]+/, '$1[redacted]')
    .replace(/([?&](?:token|code|state)=)[^&]+/g, '$1[redacted]');
}
