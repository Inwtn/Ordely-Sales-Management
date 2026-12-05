-- Limite de requisições das rotas públicas e caras da API. Só acrescenta.
CREATE TABLE "request_limits" (
    "key" TEXT NOT NULL,
    "window_started_at" TIMESTAMPTZ NOT NULL,
    "count" INTEGER NOT NULL,

    CONSTRAINT "request_limits_pkey" PRIMARY KEY ("key")
);

CREATE INDEX "request_limits_window_started_at_idx" ON "request_limits"("window_started_at");
