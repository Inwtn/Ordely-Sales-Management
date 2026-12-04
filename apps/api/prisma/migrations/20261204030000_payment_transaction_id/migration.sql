-- Código da transação de cada pagamento, para rastrear no provedor ou no banco.
ALTER TABLE "payments" ADD COLUMN "transaction_id" TEXT;

-- Os pagamentos e devoluções que vieram por link já têm o código do provedor na chave.
UPDATE "payments"
SET "transaction_id" = split_part("idempotency_key", ':', 2)
WHERE "idempotency_key" ~ '^(mercadopago|infinitepay):[^:]+(:refund:[0-9]+)?$';
