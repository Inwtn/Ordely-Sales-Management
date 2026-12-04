-- Link de pagamento com Mercado Pago e InfinitePay (ROADMAP E11).
-- AlterTable
ALTER TABLE "organizations" ADD COLUMN     "active_payment_provider" TEXT;

-- CreateTable
CREATE TABLE "payment_connections" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "provider" TEXT NOT NULL,
    "account" TEXT NOT NULL,
    "secret" TEXT,
    "expires_at" TIMESTAMPTZ,
    "connected_by_id" UUID NOT NULL,
    "connected_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "payment_connections_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payment_links" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "order_id" UUID NOT NULL,
    "token_hash" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "amount_minor" BIGINT,
    "created_by_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "revoked_at" TIMESTAMPTZ,

    CONSTRAINT "payment_links_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payment_checkouts" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "link_id" UUID NOT NULL,
    "provider" TEXT NOT NULL,
    "amount_minor" BIGINT NOT NULL,
    "currency" CHAR(3) NOT NULL,
    "url" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "payment_checkouts_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "payment_connections_organization_id_id_key" ON "payment_connections"("organization_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "payment_connections_organization_id_provider_key" ON "payment_connections"("organization_id", "provider");

-- CreateIndex
CREATE UNIQUE INDEX "payment_links_token_hash_key" ON "payment_links"("token_hash");

-- CreateIndex
CREATE INDEX "payment_links_organization_id_order_id_idx" ON "payment_links"("organization_id", "order_id");

-- CreateIndex
CREATE UNIQUE INDEX "payment_links_organization_id_id_key" ON "payment_links"("organization_id", "id");

-- CreateIndex
CREATE INDEX "payment_checkouts_organization_id_link_id_idx" ON "payment_checkouts"("organization_id", "link_id");

-- CreateIndex
CREATE UNIQUE INDEX "payment_checkouts_organization_id_id_key" ON "payment_checkouts"("organization_id", "id");

-- AddForeignKey
ALTER TABLE "payment_connections" ADD CONSTRAINT "payment_connections_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payment_links" ADD CONSTRAINT "payment_links_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payment_links" ADD CONSTRAINT "payment_links_organization_id_order_id_fkey" FOREIGN KEY ("organization_id", "order_id") REFERENCES "orders"("organization_id", "id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "payment_checkouts" ADD CONSTRAINT "payment_checkouts_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payment_checkouts" ADD CONSTRAINT "payment_checkouts_organization_id_link_id_fkey" FOREIGN KEY ("organization_id", "link_id") REFERENCES "payment_links"("organization_id", "id") ON DELETE CASCADE ON UPDATE NO ACTION;


-- Os provedores aceitos.
ALTER TABLE "organizations" ADD CONSTRAINT "organizations_active_payment_provider_check"
  CHECK ("active_payment_provider" IN ('mercadopago', 'infinitepay'));
ALTER TABLE "payment_connections" ADD CONSTRAINT "payment_connections_provider_check"
  CHECK ("provider" IN ('mercadopago', 'infinitepay'));
ALTER TABLE "payment_links" ADD CONSTRAINT "payment_links_provider_check"
  CHECK ("provider" IN ('mercadopago', 'infinitepay'));
ALTER TABLE "payment_checkouts" ADD CONSTRAINT "payment_checkouts_provider_check"
  CHECK ("provider" IN ('mercadopago', 'infinitepay'));
ALTER TABLE "payment_links" ADD CONSTRAINT "payment_links_amount_minor_check"
  CHECK ("amount_minor" IS NULL OR "amount_minor" > 0);
ALTER TABLE "payment_checkouts" ADD CONSTRAINT "payment_checkouts_amount_minor_check"
  CHECK ("amount_minor" > 0);

-- Um link ativo por pedido.
CREATE UNIQUE INDEX "payment_links_one_active_per_order"
  ON "payment_links"("organization_id", "order_id") WHERE "revoked_at" IS NULL;
