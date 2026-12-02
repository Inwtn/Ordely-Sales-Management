-- Assinatura de cada loja (ROADMAP E12). Toda loja existente fica como piloto: tudo liberado, sem cobrança.
CREATE TABLE "subscriptions" (
    "organization_id" UUID NOT NULL,
    "plan" TEXT NOT NULL DEFAULT 'team',
    "status" TEXT NOT NULL DEFAULT 'pilot',
    "trial_ends_at" TIMESTAMPTZ,
    "period_ends_at" TIMESTAMPTZ,
    "past_due_since" TIMESTAMPTZ,
    "orders_limit_exceeded_at" TIMESTAMPTZ,
    "provider_customer_id" TEXT,
    "provider_subscription_id" TEXT,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "subscriptions_pkey" PRIMARY KEY ("organization_id")
);

ALTER TABLE "subscriptions" ADD CONSTRAINT "subscriptions_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "subscriptions" ADD CONSTRAINT "subscriptions_plan" CHECK ("plan" IN ('essential', 'professional', 'team'));
ALTER TABLE "subscriptions" ADD CONSTRAINT "subscriptions_status" CHECK ("status" IN ('pilot', 'trialing', 'active', 'past_due', 'canceled'));

INSERT INTO "subscriptions" ("organization_id") SELECT "id" FROM "organizations";
