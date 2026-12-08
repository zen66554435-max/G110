do $$
declare v_job_id bigint;
begin
  select jobid into v_job_id from cron.job where jobname='zero-day-weekly-challenge' limit 1;
  if v_job_id is not null then
    perform cron.unschedule(v_job_id);
  end if;
  perform cron.schedule('zero-day-weekly-challenge','0 6 * * 1','select private.publish_next_weekly_challenge();');
end $$;
