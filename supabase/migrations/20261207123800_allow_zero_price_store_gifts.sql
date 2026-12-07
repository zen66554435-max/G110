-- Allow an item granted by the administration to be recorded at zero points.
alter table public.store_purchases drop constraint if exists store_purchases_price_paid_check;
alter table public.store_purchases add constraint store_purchases_price_paid_check check (price_paid >= 0);
