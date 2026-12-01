-- Optional: give every existing account Sleep and Exercise now (the app also adds them on next open).
-- Safe to run more than once: it only adds a tracker an account is missing.
insert into public.habits (user_id, name, kind, color, target_bedtime, target_wake, weekly_target, sort)
select u.id, 'Sleep', 'sleep', '#4A51AC', '23:45', '07:00', null, 0
from auth.users u
where not exists (select 1 from public.habits h where h.user_id = u.id and h.kind = 'sleep');

insert into public.habits (user_id, name, kind, color, target_bedtime, target_wake, weekly_target, sort)
select u.id, 'Exercise', 'exercise', '#3F8250', null, null, 4, 1
from auth.users u
where not exists (select 1 from public.habits h where h.user_id = u.id and h.kind = 'exercise');
