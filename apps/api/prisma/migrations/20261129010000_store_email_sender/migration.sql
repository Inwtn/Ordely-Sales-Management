CREATE TABLE "organization_email_senders" (
  "organization_id" UUID NOT NULL,
  "address" TEXT NOT NULL,
  "secret" TEXT NOT NULL,
  "updated_at" TIMESTAMPTZ NOT NULL,
  CONSTRAINT "organization_email_senders_pkey" PRIMARY KEY ("organization_id")
);

ALTER TABLE "organization_email_senders" ADD CONSTRAINT "organization_email_senders_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
