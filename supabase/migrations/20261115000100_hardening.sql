-- BAG ID — tag revocation is terminal.
-- The owner UI hides reactivation for revoked tags, but the server action and
-- database must enforce it too. A support restore requires an explicit SQL
-- change; ordinary clients cannot undo revocation.

create or replace function public.prevent_revoked_tag_reactivation()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if old.status = 'revoked' and new.status <> 'revoked' then
    raise exception 'Revoked tags cannot be reactivated.'
      using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

drop trigger if exists tags_revoked_is_terminal on public.tags;
create trigger tags_revoked_is_terminal
  before update of status on public.tags
  for each row
  execute function public.prevent_revoked_tag_reactivation();

