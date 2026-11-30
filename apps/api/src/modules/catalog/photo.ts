/** A versão entra no endereço da foto, para o navegador não guardar a antiga. */
export const photoVersionOf = (photo: { updatedAt: Date } | null | undefined) =>
  photo ? String(photo.updatedAt.getTime()) : null;

/** Para pedir junto com o produto só a data da foto, nunca os bytes. */
export const photoStamp = { select: { updatedAt: true } } as const;
