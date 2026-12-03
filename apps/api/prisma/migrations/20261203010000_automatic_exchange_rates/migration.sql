-- Taxas que se atualizam sozinhas (PRODUCT §6.9): a loja escolhe, por moeda, a taxa digitada
-- ou a cotação comercial ou de turismo, com uma margem opcional.
ALTER TABLE "currency_rates" ADD COLUMN "source" TEXT NOT NULL DEFAULT 'manual';
ALTER TABLE "currency_rates" ADD COLUMN "markup_percent" DECIMAL(5,2) NOT NULL DEFAULT 0;
ALTER TABLE "currency_rates" ALTER COLUMN "rate_to_base" DROP NOT NULL;
ALTER TABLE "currency_rates" ADD CONSTRAINT "currency_rates_source" CHECK ("source" IN ('manual', 'commercial', 'tourism'));
-- A taxa digitada existe só no modo manual; nos outros ela vem da cotação.
ALTER TABLE "currency_rates" ADD CONSTRAINT "currency_rates_manual_rate" CHECK (("source" = 'manual') = ("rate_to_base" IS NOT NULL));
ALTER TABLE "currency_rates" ADD CONSTRAINT "currency_rates_markup" CHECK ("markup_percent" >= 0 AND "markup_percent" <= 100);

-- Cotações do dia, compartilhadas por todas as lojas.
CREATE TABLE "market_quotes" (
    "currency" CHAR(3) NOT NULL,
    "quote_currency" CHAR(3) NOT NULL,
    "kind" TEXT NOT NULL,
    "rate" DECIMAL(20,10) NOT NULL,
    "provider" TEXT NOT NULL,
    "quoted_at" TIMESTAMPTZ NOT NULL,
    "fetched_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "market_quotes_pkey" PRIMARY KEY ("currency","quote_currency","kind"),
    CONSTRAINT "market_quotes_kind" CHECK ("kind" IN ('commercial', 'tourism')),
    CONSTRAINT "market_quotes_positive" CHECK ("rate" > 0)
);
