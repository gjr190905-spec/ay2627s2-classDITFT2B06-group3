CREATE OR REPLACE VIEW public.vendor_weekly_order_facts AS
SELECT "vendorId" AS stall_id, "createdAt" AS created_at, "status" AS order_status,
       ("totalCents" / 100.0)::numeric(14,2) AS total_amount FROM public."Order";
