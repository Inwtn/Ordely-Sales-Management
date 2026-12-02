'use client';

import { Button, buttonClass } from '@/components/ui/button';
import { Textarea } from '@/components/ui/field';
import { Sheet } from '@/components/ui/sheet';
import { useToast } from '@/components/ui/toast';
import { whatsappUrl } from './share';

/** Texto pronto para o WhatsApp: a pessoa confere, e o envio é dela. */
export function ShareSheet({
  title,
  text,
  phone,
  onClose,
}: {
  title: string;
  text: string;
  phone: string | null;
  onClose: () => void;
}) {
  const notify = useToast();
  return (
    <Sheet
      open
      title={title}
      onClose={onClose}
      footer={
        <>
          <Button
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(text);
                notify('Texto copiado.');
              } catch {
                notify('Não foi possível copiar. Selecione o texto e copie.', 'error');
              }
            }}
          >
            Copiar
          </Button>
          <a
            href={whatsappUrl(phone, text)}
            target="_blank"
            rel="noreferrer"
            className={buttonClass('primary')}
          >
            Abrir WhatsApp
          </a>
        </>
      }
    >
      <Textarea readOnly aria-label="Texto da mensagem" rows={14} value={text} />
    </Sheet>
  );
}
