-- AlterTable
ALTER TABLE "organizations" ADD COLUMN "sku_prefix" TEXT NOT NULL DEFAULT 'P',
ADD COLUMN "next_sku_number" INTEGER NOT NULL DEFAULT 1;

-- CreateTable
CREATE TABLE "customers" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "search_name" TEXT NOT NULL,
    "phone" TEXT,
    "whatsapp" TEXT,
    "email" TEXT,
    "address" TEXT,
    "notes" TEXT,
    "archived_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "customers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "product_categories" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "product_categories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "products" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "search_name" TEXT NOT NULL,
    "sku" TEXT NOT NULL,
    "brand" TEXT,
    "description" TEXT,
    "category_id" UUID,
    "estimated_cost_minor" BIGINT,
    "estimated_cost_currency" CHAR(3),
    "suggested_price_minor" BIGINT,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "products_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "customers_organization_id_id_key" ON "customers"("organization_id", "id");

-- CreateIndex
CREATE INDEX "customers_organization_id_search_name_idx" ON "customers"("organization_id", "search_name");

-- CreateIndex
CREATE INDEX "customers_organization_id_phone_idx" ON "customers"("organization_id", "phone");

-- CreateIndex
CREATE UNIQUE INDEX "product_categories_organization_id_id_key" ON "product_categories"("organization_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "products_organization_id_id_key" ON "products"("organization_id", "id");

-- CreateIndex
CREATE INDEX "products_organization_id_search_name_idx" ON "products"("organization_id", "search_name");

-- CreateIndex
CREATE INDEX "products_organization_id_category_id_idx" ON "products"("organization_id", "category_id");

-- AddForeignKey
ALTER TABLE "customers" ADD CONSTRAINT "customers_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_categories" ADD CONSTRAINT "product_categories_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "products" ADD CONSTRAINT "products_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- A categoria precisa ser da mesma organização do produto.
ALTER TABLE "products" ADD CONSTRAINT "products_organization_id_category_id_fkey" FOREIGN KEY ("organization_id", "category_id") REFERENCES "product_categories"("organization_id", "id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- Unicidade sem diferenciar maiúsculas (DOMAIN_MODEL.md §4.3).
CREATE UNIQUE INDEX "products_organization_id_lower_sku_key" ON "products"("organization_id", lower("sku"));
CREATE UNIQUE INDEX "product_categories_organization_id_lower_name_key" ON "product_categories"("organization_id", lower("name"));

-- Busca tolerante a erro de digitação.
CREATE INDEX "customers_search_name_trgm_idx" ON "customers" USING gin ("search_name" gin_trgm_ops);
CREATE INDEX "products_search_name_trgm_idx" ON "products" USING gin ("search_name" gin_trgm_ops);

-- Custo estimado: valor e moeda andam juntos, e nada é negativo.
ALTER TABLE "products" ADD CONSTRAINT "products_estimated_cost_pair" CHECK (("estimated_cost_minor" IS NULL) = ("estimated_cost_currency" IS NULL));
ALTER TABLE "products" ADD CONSTRAINT "products_amounts_not_negative" CHECK (coalesce("estimated_cost_minor", 0) >= 0 AND coalesce("suggested_price_minor", 0) >= 0);
ALTER TABLE "organizations" ADD CONSTRAINT "organizations_sku_prefix_format" CHECK ("sku_prefix" ~ '^[A-Za-z0-9]{1,6}$');
