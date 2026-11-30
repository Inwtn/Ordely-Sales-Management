-- Foto do produto (PRODUCT §6.3), numa tabela própria como a logo da loja.
CREATE TABLE "product_photos" (
  "product_id" UUID NOT NULL,
  "organization_id" UUID NOT NULL,
  "content_type" TEXT NOT NULL,
  "data" BYTEA NOT NULL,
  "updated_at" TIMESTAMPTZ NOT NULL,
  CONSTRAINT "product_photos_pkey" PRIMARY KEY ("product_id")
);

CREATE UNIQUE INDEX "product_photos_organization_id_product_id_key" ON "product_photos"("organization_id", "product_id");

ALTER TABLE "product_photos" ADD CONSTRAINT "product_photos_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
-- Chave composta: a foto só pode ser de um produto da mesma organização.
ALTER TABLE "product_photos" ADD CONSTRAINT "product_photos_organization_id_product_id_fkey" FOREIGN KEY ("organization_id", "product_id") REFERENCES "products"("organization_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "product_photos" ADD CONSTRAINT "product_photos_image" CHECK (octet_length("data") <= 262144 AND "content_type" IN ('image/png', 'image/jpeg', 'image/webp'));
