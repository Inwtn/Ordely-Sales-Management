-- CreateTable
CREATE TABLE "expenses" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "purchase_cycle_id" UUID,
    "description" TEXT NOT NULL,
    "amount_minor" BIGINT NOT NULL,
    "currency" CHAR(3) NOT NULL,
    "exchange_rate" DECIMAL(20,10) NOT NULL,
    "incurred_on" DATE NOT NULL,
    "recorded_by_id" UUID NOT NULL,
    "idempotency_key" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "expenses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "currency_rates" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "currency" CHAR(3) NOT NULL,
    "rate_to_base" DECIMAL(20,10) NOT NULL,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "currency_rates_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "expenses_organization_id_purchase_cycle_id_idx" ON "expenses"("organization_id", "purchase_cycle_id");

-- CreateIndex
CREATE INDEX "expenses_organization_id_incurred_on_idx" ON "expenses"("organization_id", "incurred_on");

-- CreateIndex
CREATE UNIQUE INDEX "expenses_organization_id_id_key" ON "expenses"("organization_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "expenses_organization_id_idempotency_key_key" ON "expenses"("organization_id", "idempotency_key");

-- CreateIndex
CREATE UNIQUE INDEX "currency_rates_organization_id_id_key" ON "currency_rates"("organization_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "currency_rates_organization_id_currency_key" ON "currency_rates"("organization_id", "currency");

-- AddForeignKey
ALTER TABLE "expenses" ADD CONSTRAINT "expenses_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "expenses" ADD CONSTRAINT "expenses_organization_id_purchase_cycle_id_fkey" FOREIGN KEY ("organization_id", "purchase_cycle_id") REFERENCES "purchase_cycles"("organization_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "currency_rates" ADD CONSTRAINT "currency_rates_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "expenses" ADD CONSTRAINT "expenses_amounts" CHECK ("amount_minor" > 0 AND "exchange_rate" > 0);
ALTER TABLE "currency_rates" ADD CONSTRAINT "currency_rates_positive" CHECK ("rate_to_base" > 0);
