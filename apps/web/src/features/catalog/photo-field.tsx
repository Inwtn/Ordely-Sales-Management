'use client';

import { PHOTO_MAX_BYTES, type ProductDto } from '@ordely/contracts';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRef } from 'react';
import { Button } from '@/components/ui/button';
import { useConfirm } from '@/components/ui/confirm';
import { ProductPhoto } from '@/components/ui/product-photo';
import { useToast } from '@/components/ui/toast';
import { FormError } from '@/features/auth/auth-shell';
import { shrinkImage } from '@/lib/image';
import { catalogApi } from './api';

const PHOTO_SIDE = 900;

export const savePhoto = async (productId: string, file: File) =>
  catalogApi.savePhoto(productId, await shrinkImage(file, PHOTO_SIDE, PHOTO_MAX_BYTES));

/** A foto aparece em várias listas: todas são relidas quando ela muda. */
export function useRefreshPhotos() {
  const queryClient = useQueryClient();
  return () =>
    Promise.all(
      ['products', 'orders', 'purchasing', 'customers'].map((key) =>
        queryClient.invalidateQueries({ queryKey: [key] }),
      ),
    );
}

/** Escolher um arquivo de imagem por um botão. */
export function PhotoButton({
  label,
  busy,
  onPick,
}: {
  label: string;
  busy?: boolean;
  onPick: (file: File) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <Button size="sm" disabled={busy} onClick={() => input.current?.click()}>
        {busy ? 'Enviando…' : label}
      </Button>
      <input
        ref={input}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        aria-label="Arquivo da foto"
        tabIndex={-1}
        className="sr-only"
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = '';
          if (file) onPick(file);
        }}
      />
    </>
  );
}

/** A foto de um produto já cadastrado: ver, trocar e remover. */
export function PhotoField({ product, editable }: { product: ProductDto; editable: boolean }) {
  const refresh = useRefreshPhotos();
  const notify = useToast();
  const ask = useConfirm();
  const upload = useMutation({
    mutationFn: (file: File) => savePhoto(product.id, file),
    onSuccess: async () => {
      await refresh();
      notify('Foto atualizada.');
    },
  });
  const remove = useMutation({
    mutationFn: () => catalogApi.removePhoto(product.id),
    onSuccess: async () => {
      await refresh();
      notify('Foto removida.');
    },
  });
  return (
    <div className="flex items-center gap-4">
      <ProductPhoto
        product={{ productId: product.id, name: product.name, photoVersion: product.photoVersion }}
        size="xl"
      />
      {editable ? (
        <div className="flex min-w-0 flex-col items-start gap-2">
          <PhotoButton
            label={product.photoVersion ? 'Trocar foto' : 'Adicionar foto'}
            busy={upload.isPending}
            onPick={(file) => upload.mutate(file)}
          />
          {product.photoVersion ? (
            <Button
              size="sm"
              variant="danger"
              disabled={remove.isPending}
              onClick={async () => {
                const sure = await ask({ title: 'Remover a foto?', confirm: 'Remover foto' });
                if (sure) remove.mutate();
              }}
            >
              Remover foto
            </Button>
          ) : null}
          <FormError message={upload.error?.message ?? remove.error?.message} />
        </div>
      ) : null}
    </div>
  );
}
