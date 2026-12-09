-- =====================================================================
-- CẬP NHẬT SUPABASE 24: "Khách hàng xuất nhiều nhất" ở Tổng quan lấy từ báo cáo bán ra
-- Chạy SAU supabase-update-23.sql. Chạy lại nhiều lần được. Không đổi bảng.
--
-- Trước đây hàm đếm theo tên khách ghi trên phiếu kho nên đơn xuất từ báo giá không lên.
-- Nay dùng view report_sales (update-17) nên khớp với Báo cáo và Công nợ: dòng xuất chưa hủy,
-- trừ hoàn kho, khách lấy theo báo giá / phiếu. Nhôm thanh tính thêm khối lượng (kg) = số thanh × kg/thanh.
-- =====================================================================

drop function if exists public.dashboard_top_customers(int, int, text);
create function public.dashboard_top_customers(p_days int default 30, p_limit int default 10, p_metric text default 'value')
returns table (cust text, n_orders bigint, out_lines bigint, out_qty numeric, out_kg numeric, out_value numeric)
language sql stable security invoker set search_path = public as $$
  with r as (
    select s.*, coalesce(i.weight_kg, 0) as wkg, (coalesce(i.weight_kg, 0) > 0) as is_bar
      from public.report_sales s
      left join public.items i on i.id::text = s.item_id::text
     where s.created_at >= now() - make_interval(days => greatest(p_days, 1)) and s.cust <> ''
  )
  select cust,
         count(distinct grp) filter (where src is distinct from 'return'),
         count(*) filter (where src is distinct from 'return'),
         coalesce(sum(qty) filter (where not is_bar), 0),
         coalesce(sum(qty * wkg) filter (where is_bar), 0),
         coalesce(sum(value), 0)
    from r group by cust
   having count(*) filter (where src is distinct from 'return') > 0
   order by case p_metric when 'orders' then count(distinct grp) filter (where src is distinct from 'return')::numeric
                          when 'lines'  then count(*) filter (where src is distinct from 'return')::numeric
                          when 'qty'    then coalesce(sum(qty * wkg) filter (where is_bar), 0) + coalesce(sum(qty) filter (where not is_bar), 0)
                          else coalesce(sum(value), 0) end desc, cust
   limit greatest(p_limit, 1);
$$;

drop function if exists public.dashboard_customer_items(text, int, int, text);
create function public.dashboard_customer_items(p_cust text, p_days int default 30, p_limit int default 8, p_metric text default 'lines')
returns table (code text, name text, unit text, out_qty numeric, out_kg numeric, out_value numeric)
language sql stable security invoker set search_path = public as $$
  select s.code, max(s.name), max(coalesce(i.unit, '')),
         sum(s.qty), sum(s.qty * coalesce(i.weight_kg, 0)), coalesce(sum(s.value), 0)
    from public.report_sales s
    left join public.items i on i.id::text = s.item_id::text
   where s.cust = p_cust and s.created_at >= now() - make_interval(days => greatest(p_days, 1))
   group by s.code
  having sum(s.qty) > 0
   order by case p_metric when 'value' then coalesce(sum(s.value), 0)
                          when 'qty' then sum(s.qty * case when coalesce(i.weight_kg, 0) > 0 then i.weight_kg else 1 end)
                          else count(*)::numeric end desc, s.code
   limit greatest(p_limit, 1);
$$;
grant execute on function public.dashboard_top_customers(int, int, text), public.dashboard_customer_items(text, int, int, text) to authenticated;
