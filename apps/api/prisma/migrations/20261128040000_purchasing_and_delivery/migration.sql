-- CreateEnum
CREATE TYPE "cycle_status" AS ENUM ('open', 'closed');

-- AlterTable
ALTER TABLE "order_items" ADD COLUMN     "purchase_cycle_id" UUID;

-- CreateTable
CREATE TABLE "purchase_cycles" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "starts_on" DATE NOT NULL,
    "status" "cycle_status" NOT NULL DEFAULT 'open',
    "closed_at" TIMESTAMPTZ,
    "closed_by_id" UUID,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "purchase_cycles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cycle_products" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "purchase_cycle_id" UUID NOT NULL,
    "product_id" UUID NOT NULL,
    "estimated_unit_cost_minor" BIGINT,
    "estimated_currency" CHAR(3),
    "unavailable" BOOLEAN NOT NULL DEFAULT false,
    "notes" TEXT,
    "needed_quantity_at_close" INTEGER,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "cycle_products_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "purchase_lines" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "product_id" UUID NOT NULL,
    "purchase_cycle_id" UUID,
    "quantity" INTEGER NOT NULL,
    "allocated_quantity" INTEGER NOT NULL DEFAULT 0,
    "written_off_quantity" INTEGER NOT NULL DEFAULT 0,
    "unit_cost_minor" BIGINT NOT NULL,
    "currency" CHAR(3) NOT NULL,
    "exchange_rate" DECIMAL(20,10) NOT NULL,
    "purchased_at" TIMESTAMPTZ NOT NULL,
    "recorded_by_id" UUID NOT NULL,
    "idempotency_key" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "purchase_lines_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "allocations" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "purchase_line_id" UUID NOT NULL,
    "order_item_id" UUID NOT NULL,
    "quantity" INTEGER NOT NULL,
    "allocated_by_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "allocations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "write_offs" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "purchase_line_id" UUID NOT NULL,
    "quantity" INTEGER NOT NULL,
    "reason" TEXT NOT NULL,
    "recorded_by_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "write_offs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "deliveries" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "order_id" UUID NOT NULL,
    "delivered_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "delivered_by_id" UUID NOT NULL,
    "reverted_at" TIMESTAMPTZ,
    "reverted_by_id" UUID,
    "idempotency_key" TEXT NOT NULL,

    CONSTRAINT "deliveries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "delivery_items" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "delivery_id" UUID NOT NULL,
    "order_item_id" UUID NOT NULL,
    "quantity" INTEGER NOT NULL,

    CONSTRAINT "delivery_items_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "purchase_cycles_organization_id_status_idx" ON "purchase_cycles"("organization_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "purchase_cycles_organization_id_id_key" ON "purchase_cycles"("organization_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "cycle_products_organization_id_id_key" ON "cycle_products"("organization_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "cycle_products_organization_id_purchase_cycle_id_product_id_key" ON "cycle_products"("organization_id", "purchase_cycle_id", "product_id");

-- CreateIndex
CREATE INDEX "purchase_lines_organization_id_product_id_idx" ON "purchase_lines"("organization_id", "product_id");

-- CreateIndex
CREATE INDEX "purchase_lines_organization_id_purchase_cycle_id_idx" ON "purchase_lines"("organization_id", "purchase_cycle_id");

-- CreateIndex
CREATE UNIQUE INDEX "purchase_lines_organization_id_id_key" ON "purchase_lines"("organization_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "purchase_lines_organization_id_idempotency_key_key" ON "purchase_lines"("organization_id", "idempotency_key");

-- CreateIndex
CREATE INDEX "allocations_organization_id_order_item_id_idx" ON "allocations"("organization_id", "order_item_id");

-- CreateIndex
CREATE UNIQUE INDEX "allocations_organization_id_id_key" ON "allocations"("organization_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "allocations_organization_id_purchase_line_id_order_item_id_key" ON "allocations"("organization_id", "purchase_line_id", "order_item_id");

-- CreateIndex
CREATE INDEX "write_offs_organization_id_purchase_line_id_idx" ON "write_offs"("organization_id", "purchase_line_id");

-- CreateIndex
CREATE UNIQUE INDEX "write_offs_organization_id_id_key" ON "write_offs"("organization_id", "id");

-- CreateIndex
CREATE INDEX "deliveries_organization_id_order_id_idx" ON "deliveries"("organization_id", "order_id");

-- CreateIndex
CREATE UNIQUE INDEX "deliveries_organization_id_id_key" ON "deliveries"("organization_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "deliveries_organization_id_idempotency_key_key" ON "deliveries"("organization_id", "idempotency_key");

-- CreateIndex
CREATE INDEX "delivery_items_organization_id_delivery_id_idx" ON "delivery_items"("organization_id", "delivery_id");

-- CreateIndex
CREATE UNIQUE INDEX "delivery_items_organization_id_id_key" ON "delivery_items"("organization_id", "id");

-- CreateIndex
CREATE INDEX "order_items_organization_id_purchase_cycle_id_idx" ON "order_items"("organization_id", "purchase_cycle_id");

-- AddForeignKey
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_organization_id_purchase_cycle_id_fkey" FOREIGN KEY ("organization_id", "purchase_cycle_id") REFERENCES "purchase_cycles"("organization_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "purchase_cycles" ADD CONSTRAINT "purchase_cycles_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cycle_products" ADD CONSTRAINT "cycle_products_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cycle_products" ADD CONSTRAINT "cycle_products_organization_id_purchase_cycle_id_fkey" FOREIGN KEY ("organization_id", "purchase_cycle_id") REFERENCES "purchase_cycles"("organization_id", "id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "cycle_products" ADD CONSTRAINT "cycle_products_organization_id_product_id_fkey" FOREIGN KEY ("organization_id", "product_id") REFERENCES "products"("organization_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "purchase_lines" ADD CONSTRAINT "purchase_lines_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "purchase_lines" ADD CONSTRAINT "purchase_lines_organization_id_product_id_fkey" FOREIGN KEY ("organization_id", "product_id") REFERENCES "products"("organization_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "purchase_lines" ADD CONSTRAINT "purchase_lines_organization_id_purchase_cycle_id_fkey" FOREIGN KEY ("organization_id", "purchase_cycle_id") REFERENCES "purchase_cycles"("organization_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "allocations" ADD CONSTRAINT "allocations_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "allocations" ADD CONSTRAINT "allocations_organization_id_purchase_line_id_fkey" FOREIGN KEY ("organization_id", "purchase_line_id") REFERENCES "purchase_lines"("organization_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "allocations" ADD CONSTRAINT "allocations_organization_id_order_item_id_fkey" FOREIGN KEY ("organization_id", "order_item_id") REFERENCES "order_items"("organization_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "write_offs" ADD CONSTRAINT "write_offs_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "write_offs" ADD CONSTRAINT "write_offs_organization_id_purchase_line_id_fkey" FOREIGN KEY ("organization_id", "purchase_line_id") REFERENCES "purchase_lines"("organization_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "deliveries" ADD CONSTRAINT "deliveries_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "deliveries" ADD CONSTRAINT "deliveries_organization_id_order_id_fkey" FOREIGN KEY ("organization_id", "order_id") REFERENCES "orders"("organization_id", "id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "delivery_items" ADD CONSTRAINT "delivery_items_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "delivery_items" ADD CONSTRAINT "delivery_items_organization_id_delivery_id_fkey" FOREIGN KEY ("organization_id", "delivery_id") REFERENCES "deliveries"("organization_id", "id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "delivery_items" ADD CONSTRAINT "delivery_items_organization_id_order_item_id_fkey" FOREIGN KEY ("organization_id", "order_item_id") REFERENCES "order_items"("organization_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- Invariantes de quantidade (PRODUCT.md §6.6): a última barreira.
ALTER TABLE "purchase_lines" ADD CONSTRAINT "purchase_lines_quantities" CHECK (
  "quantity" > 0 AND "allocated_quantity" >= 0 AND "written_off_quantity" >= 0
  AND "allocated_quantity" + "written_off_quantity" <= "quantity");
ALTER TABLE "purchase_lines" ADD CONSTRAINT "purchase_lines_cost" CHECK ("unit_cost_minor" >= 0 AND "exchange_rate" > 0);
ALTER TABLE "allocations" ADD CONSTRAINT "allocations_quantity" CHECK ("quantity" > 0);
ALTER TABLE "write_offs" ADD CONSTRAINT "write_offs_quantity" CHECK ("quantity" > 0);
ALTER TABLE "delivery_items" ADD CONSTRAINT "delivery_items_quantity" CHECK ("quantity" > 0);
ALTER TABLE "cycle_products" ADD CONSTRAINT "cycle_products_estimate_pair" CHECK (
  ("estimated_unit_cost_minor" IS NULL) = ("estimated_currency" IS NULL)
  AND coalesce("estimated_unit_cost_minor", 0) >= 0);

-- Sobras disponíveis por produto.
CREATE INDEX "purchase_lines_surplus_idx" ON "purchase_lines"("organization_id", "product_id") WHERE "allocated_quantity" + "written_off_quantity" < "quantity";
