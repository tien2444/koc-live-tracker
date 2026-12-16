-- Sample cost: unit price (check-out list price incl. VAT) and a discount per sample line.
alter table koc_samples
  add column if not exists unit_price numeric,
  add column if not exists discount_pct numeric not null default 0 check (discount_pct between 0 and 100);

-- Only admins add, change or remove samples. Members still read, and tick samples returned
-- (that update goes through koc_mark_sample_returned below, so it cannot touch price or qty).
drop policy if exists koc_samples_members on koc_samples;
drop policy if exists koc_samples_read on koc_samples;
drop policy if exists koc_samples_admin_write on koc_samples;
create policy koc_samples_read on koc_samples for select to authenticated using (koc_is_member());
create policy koc_samples_admin_write on koc_samples for all to authenticated using (koc_is_admin()) with check (koc_is_admin());

create or replace function koc_mark_sample_returned(sample_id uuid, new_qty numeric) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not koc_is_member() then raise exception 'not a member'; end if;
  update koc_samples
     set returned_qty = new_qty, returned_at = case when new_qty is null then null else current_date end
   where id = sample_id;
end $$;
revoke execute on function koc_mark_sample_returned(uuid, numeric) from public, anon;
grant execute on function koc_mark_sample_returned(uuid, numeric) to authenticated;
