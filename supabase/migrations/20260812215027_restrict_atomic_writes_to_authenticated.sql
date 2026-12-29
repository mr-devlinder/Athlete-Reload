revoke all on function public.save_checkin_with_pain_reports(jsonb,jsonb,uuid) from public, anon;
revoke all on function public.save_checkout_with_pain_reports(jsonb,jsonb,uuid) from public, anon;
grant execute on function public.save_checkin_with_pain_reports(jsonb,jsonb,uuid) to authenticated;
grant execute on function public.save_checkout_with_pain_reports(jsonb,jsonb,uuid) to authenticated;
