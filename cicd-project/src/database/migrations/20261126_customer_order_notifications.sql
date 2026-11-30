-- Foreign keys reference the confirmed canonical physical tables.
CREATE TABLE IF NOT EXISTS ml_customer_notifications (
  id BIGSERIAL PRIMARY KEY,
  customer_id BIGINT NOT NULL REFERENCES public."Person"("id") ON DELETE CASCADE,
  order_id BIGINT NOT NULL REFERENCES public."Order"("id") ON DELETE CASCADE,
  event_type VARCHAR(30) NOT NULL CHECK (event_type IN ('ORDER_PLACED')),
  title VARCHAR(120) NOT NULL,
  message VARCHAR(400) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  read_at TIMESTAMPTZ,
  dismissed_at TIMESTAMPTZ,
  UNIQUE (customer_id, order_id, event_type)
);
CREATE INDEX IF NOT EXISTS ml_customer_notifications_inbox_idx
  ON ml_customer_notifications (customer_id, created_at DESC)
  WHERE dismissed_at IS NULL;

CREATE OR REPLACE FUNCTION public.ml_notify_customer_placed() RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
BEGIN
 IF NEW."customerId" IS NOT NULL THEN
  INSERT INTO public.ml_customer_notifications(customer_id,order_id,event_type,title,message)
  SELECT NEW."customerId",NEW.id,'ORDER_PLACED','Order placed',
   'Order '||NEW."orderNumber"||' at '||left(v."stallName",80)||' has been placed.'
  FROM public."Vendor" v WHERE v.id=NEW."vendorId"
  ON CONFLICT(customer_id,order_id,event_type) DO NOTHING;
 END IF;
 RETURN NEW;
END; $$;
CREATE OR REPLACE TRIGGER ml_customer_placed_notify AFTER INSERT ON public."Order" FOR EACH ROW EXECUTE FUNCTION public.ml_notify_customer_placed();
