-- Impressão do corpo que criou o pedido com uma chave de repetição. Só acrescenta: a versão
-- anterior do código ignora a coluna, e pedidos antigos ficam sem impressão.
ALTER TABLE "orders" ADD COLUMN "idempotency_fingerprint" TEXT;
