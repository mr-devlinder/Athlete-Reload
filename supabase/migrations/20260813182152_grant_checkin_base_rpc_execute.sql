grant execute on function public.save_checkin_with_pain_reports_base(jsonb, jsonb, uuid) to authenticated;
revoke execute on function public.save_checkin_with_pain_reports_base(jsonb, jsonb, uuid) from anon, public;
