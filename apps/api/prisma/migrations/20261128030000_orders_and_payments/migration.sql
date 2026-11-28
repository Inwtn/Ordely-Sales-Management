-- CreateEnum
CREATE TYPE "order_lifecycle" AS ENUM ('draft', 'confirmed', 'cancelled');

-- CreateEnum
CREATE TYPE "fulfillment_status" AS ENUM ('draft', 'awaiting_purchase', 'partially_fulfilled', 'ready_for_delivery', 'delivered', 'cancelled');

-- CreateEnum
CREATE TYPE "financial_status" AS ENUM ('pending', 'partially_paid', 'paid', 'refunded');

-- CreateEnum
CREATE TYPE "payment_method" AS ENUM ('pix', 'cash', 'card', 'transfer', 'other');

-- AlterTable
ALTER TABLE "audit_events" ADD COLUMN     "order_id" UUID;

-- AlterTable
ALTER TABLE "organizations" ADD COLUMN     "next_order_number" INTEGER NOT NULL DEFAULT 1;

-- CreateTable
CREATE TABLE "orders" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "number" INTEGER NOT NULL,
    "customer_id" UUID NOT NULL,
    "lifecycle" "order_lifecycle" NOT NULL,
    "fulfillment_status" "fulfillment_status" NOT NULL,
    "financial_status" "financial_status" NOT NULL,
    "currency" CHAR(3) NOT NULL,
    "subtotal_minor" BIGINT NOT NULL,
    "discount_minor" BIGINT NOT NULL,
    "total_minor" BIGINT NOT NULL,
    "paid_minor" BIGINT NOT NULL DEFAULT 0,
    "expected_fulfillment_date" DATE,
    "notes" TEXT,
    "confirmed_at" TIMESTAMPTZ,
    "cancelled_at" TIMESTAMPTZ,
    "cancellation_reason" TEXT,
    "idempotency_key" TEXT,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "orders_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "order_items" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "order_id" UUID NOT NULL,
    "product_id" UUID NOT NULL,
    "product_name" TEXT NOT NULL,
    "unit_price_minor" BIGINT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "allocated_quantity" INTEGER NOT NULL DEFAULT 0,
    "delivered_quantity" INTEGER NOT NULL DEFAULT 0,
    "position" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "order_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payments" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "order_id" UUID NOT NULL,
    "amount_minor" BIGINT NOT NULL,
    "currency" CHAR(3) NOT NULL,
    "method" "payment_method" NOT NULL,
    "paid_at" TIMESTAMPTZ NOT NULL,
    "refund_of_payment_id" UUID,
    "idempotency_key" TEXT NOT NULL,
    "notes" TEXT,
    "recorded_by_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "payments_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "orders_organization_id_fulfillment_status_idx" ON "orders"("organization_id", "fulfillment_status");

-- CreateIndex
CREATE INDEX "orders_organization_id_customer_id_idx" ON "orders"("organization_id", "customer_id");

-- CreateIndex
CREATE INDEX "orders_organization_id_confirmed_at_idx" ON "orders"("organization_id", "confirmed_at");

-- CreateIndex
CREATE UNIQUE INDEX "orders_organization_id_id_key" ON "orders"("organization_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "orders_organization_id_number_key" ON "orders"("organization_id", "number");

-- CreateIndex
CREATE UNIQUE INDEX "orders_organization_id_idempotency_key_key" ON "orders"("organization_id", "idempotency_key");

-- CreateIndex
CREATE INDEX "order_items_organization_id_order_id_idx" ON "order_items"("organization_id", "order_id");

-- CreateIndex
CREATE INDEX "order_items_organization_id_product_id_idx" ON "order_items"("organization_id", "product_id");

-- CreateIndex
CREATE UNIQUE INDEX "order_items_organization_id_id_key" ON "order_items"("organization_id", "id");

-- CreateIndex
CREATE INDEX "payments_organization_id_order_id_idx" ON "payments"("organization_id", "order_id");

-- CreateIndex
CREATE UNIQUE INDEX "payments_organization_id_id_key" ON "payments"("organization_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "payments_organization_id_idempotency_key_key" ON "payments"("organization_id", "idempotency_key");

-- CreateIndex
CREATE INDEX "audit_events_organization_id_order_id_occurred_at_idx" ON "audit_events"("organization_id", "order_id", "occurred_at");

-- AddForeignKey
ALTER TABLE "orders" ADD CONSTRAINT "orders_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "orders" ADD CONSTRAINT "orders_organization_id_customer_id_fkey" FOREIGN KEY ("organization_id", "customer_id") REFERENCES "customers"("organization_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_organization_id_order_id_fkey" FOREIGN KEY ("organization_id", "order_id") REFERENCES "orders"("organization_id", "id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_organization_id_product_id_fkey" FOREIGN KEY ("organization_id", "product_id") REFERENCES "products"("organization_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "payments" ADD CONSTRAINT "payments_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payments" ADD CONSTRAINT "payments_organization_id_order_id_fkey" FOREIGN KEY ("organization_id", "order_id") REFERENCES "orders"("organization_id", "id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "payments" ADD CONSTRAINT "payments_organization_id_refund_of_payment_id_fkey" FOREIGN KEY ("organization_id", "refund_of_payment_id") REFERENCES "payments"("organization_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;


-- Invariantes de dinheiro e quantidades (DOMAIN_MODEL.md §4.4): a última barreira.
ALTER TABLE "orders" ADD CONSTRAINT "orders_totals" CHECK (
  "subtotal_minor" >= 0 AND "discount_minor" >= 0 AND "total_minor" >= 0
  AND "total_minor" = "subtotal_minor" - "discount_minor");
ALTER TABLE "orders" ADD CONSTRAINT "orders_paid_within_total" CHECK ("paid_minor" >= 0 AND "paid_minor" <= "total_minor");
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_quantities" CHECK (
  "quantity" > 0 AND 0 <= "delivered_quantity"
  AND "delivered_quantity" <= "allocated_quantity" AND "allocated_quantity" <= "quantity");
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_price_not_negative" CHECK ("unit_price_minor" >= 0);
ALTER TABLE "payments" ADD CONSTRAINT "payments_amount_not_zero" CHECK ("amount_minor" <> 0);
-- Valor negativo é estorno, e todo estorno aponta o pagamento de origem.
ALTER TABLE "payments" ADD CONSTRAINT "payments_refund_origin" CHECK (("amount_minor" < 0) = ("refund_of_payment_id" IS NOT NULL));

-- Demanda pendente por produto, usada pela lista de compras (E5).
CREATE INDEX "order_items_pending_demand_idx" ON "order_items"("organization_id", "product_id") WHERE "allocated_quantity" < "quantity";
