alter table public.zero_course_progress drop constraint if exists zero_course_progress_lessons_check;
alter table public.zero_course_progress add constraint zero_course_progress_lessons_check
check(completed_lessons <@ array[0,1,2,3,4,5,6,7,8,9,10,11,12,13]::integer[]);
