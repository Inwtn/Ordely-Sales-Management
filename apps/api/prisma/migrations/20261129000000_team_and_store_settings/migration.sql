-- Perfis de acesso. Quem era "membro" passa a Vendedor, o perfil com menos acesso entre os
-- que registram pedidos; o proprietário ajusta depois.
ALTER TYPE "role" RENAME VALUE 'member' TO 'seller';
ALTER TYPE "role" ADD VALUE 'manager' BEFORE 'seller';
ALTER TYPE "role" ADD VALUE 'buyer' AFTER 'seller';

ALTER TABLE "memberships" ADD COLUMN "deactivated_at" TIMESTAMPTZ;

ALTER TABLE "organizations"
  ADD COLUMN "contact_phone" TEXT,
  ADD COLUMN "contact_email" TEXT,
  ADD COLUMN "address" TEXT,
  ADD COLUMN "payment_methods" "payment_method"[] NOT NULL DEFAULT ARRAY['pix', 'cash', 'card', 'transfer', 'other']::"payment_method"[],
  ADD COLUMN "default_lead_days" INTEGER,
  ADD COLUMN "message_greeting" TEXT,
  ADD COLUMN "message_footer" TEXT;

CREATE TABLE "organization_logos" (
  "organization_id" UUID NOT NULL,
  "content_type" TEXT NOT NULL,
  "data" BYTEA NOT NULL,
  "updated_at" TIMESTAMPTZ NOT NULL,
  CONSTRAINT "organization_logos_pkey" PRIMARY KEY ("organization_id")
);

ALTER TABLE "organization_logos" ADD CONSTRAINT "organization_logos_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "organizations" ADD CONSTRAINT "organizations_preferences" CHECK (cardinality("payment_methods") > 0 AND ("default_lead_days" IS NULL OR "default_lead_days" BETWEEN 0 AND 365));
ALTER TABLE "organization_logos" ADD CONSTRAINT "organization_logos_image" CHECK (octet_length("data") <= 262144 AND "content_type" IN ('image/png', 'image/jpeg', 'image/webp'));
