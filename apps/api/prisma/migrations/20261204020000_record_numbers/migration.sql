-- Números por loja para clientes, produtos e listas de compras: o endereço de cada ficha fica
-- /clientes/7, /produtos/12, /compras/3, como já era /pedidos/41.

ALTER TABLE "organizations"
  ADD COLUMN "next_customer_number" INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN "next_product_number" INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN "next_cycle_number" INTEGER NOT NULL DEFAULT 1;

ALTER TABLE "customers" ADD COLUMN "number" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "products" ADD COLUMN "number" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "purchase_cycles" ADD COLUMN "number" INTEGER NOT NULL DEFAULT 0;

-- Os registros que já existem recebem números na ordem em que foram criados.
UPDATE "customers" c SET "number" = n.rn
FROM (SELECT id, row_number() OVER (PARTITION BY organization_id ORDER BY created_at, id) AS rn FROM "customers") n
WHERE c.id = n.id;
UPDATE "products" p SET "number" = n.rn
FROM (SELECT id, row_number() OVER (PARTITION BY organization_id ORDER BY created_at, id) AS rn FROM "products") n
WHERE p.id = n.id;
UPDATE "purchase_cycles" p SET "number" = n.rn
FROM (SELECT id, row_number() OVER (PARTITION BY organization_id ORDER BY created_at, id) AS rn FROM "purchase_cycles") n
WHERE p.id = n.id;

UPDATE "organizations" o SET
  "next_customer_number" = COALESCE((SELECT max("number") FROM "customers" WHERE organization_id = o.id), 0) + 1,
  "next_product_number" = COALESCE((SELECT max("number") FROM "products" WHERE organization_id = o.id), 0) + 1,
  "next_cycle_number" = COALESCE((SELECT max("number") FROM "purchase_cycles" WHERE organization_id = o.id), 0) + 1;

-- O número vem do contador da loja em toda inserção, venha ela de onde vier (tela, API de
-- pedidos do site, importação, testes). A linha da loja fica travada até o fim da transação,
-- então dois cadastros simultâneos nunca recebem o mesmo número.
CREATE FUNCTION assign_record_number() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  counter TEXT := TG_ARGV[0];
  assigned INTEGER;
BEGIN
  IF NEW."number" IS NOT NULL AND NEW."number" > 0 THEN
    RETURN NEW;
  END IF;
  EXECUTE format(
    'UPDATE organizations SET %1$I = %1$I + 1 WHERE id = $1 RETURNING %1$I - 1',
    counter
  ) INTO assigned USING NEW.organization_id;
  NEW."number" := assigned;
  RETURN NEW;
END;
$$;

CREATE TRIGGER customers_assign_number BEFORE INSERT ON "customers"
  FOR EACH ROW EXECUTE FUNCTION assign_record_number('next_customer_number');
CREATE TRIGGER products_assign_number BEFORE INSERT ON "products"
  FOR EACH ROW EXECUTE FUNCTION assign_record_number('next_product_number');
CREATE TRIGGER purchase_cycles_assign_number BEFORE INSERT ON "purchase_cycles"
  FOR EACH ROW EXECUTE FUNCTION assign_record_number('next_cycle_number');

CREATE UNIQUE INDEX "customers_organization_id_number_key" ON "customers"("organization_id", "number");
CREATE UNIQUE INDEX "products_organization_id_number_key" ON "products"("organization_id", "number");
CREATE UNIQUE INDEX "purchase_cycles_organization_id_number_key" ON "purchase_cycles"("organization_id", "number");
