alter type public.deadline_recurrence add value if not exists 'bimonthly' after 'monthly';
alter type public.deadline_recurrence add value if not exists 'semiannual' after 'quarterly';
