-- Dados pessoais do cliente apagados a pedido do titular (LGPD). Só acrescenta: compatível com a
-- versão anterior do código, que ignora a coluna.
ALTER TABLE "customers" ADD COLUMN "anonymized_at" TIMESTAMPTZ;

-- Cliente anonimizado não guarda contato nenhum.
ALTER TABLE "customers" ADD CONSTRAINT "customers_anonymized_without_contact" CHECK (
  "anonymized_at" IS NULL OR (
    "phone" IS NULL AND "whatsapp" IS NULL AND "email" IS NULL
    AND "address" IS NULL AND "notes" IS NULL AND "archived_at" IS NOT NULL
  )
);
