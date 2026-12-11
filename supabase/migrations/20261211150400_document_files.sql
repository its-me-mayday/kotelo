insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'documents',
  'documents',
  false,
  26214400,
  array['application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'image/heic']
);

create function private.object_document_id(object_name text)
returns uuid
language sql
immutable
set search_path = ''
as $$
  select case
    when object_name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}/[^/]+$'
      then split_part(object_name, '/', 2)::uuid
  end;
$$;

create function private.object_matches_document(object_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.documents d
    where d.id = private.object_document_id(object_name)
      and d.family_id::text = split_part(object_name, '/', 1)
  );
$$;

create function private.can_read_object(object_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.object_matches_document(object_name)
    and private.can_view_document_id(private.object_document_id(object_name));
$$;

create function private.can_write_object(object_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.object_matches_document(object_name)
    and private.can_edit_document_id(private.object_document_id(object_name));
$$;

create policy "readers download files of visible documents"
on storage.objects for select to authenticated
using (bucket_id = 'documents' and private.can_read_object(name));

create policy "editors upload files of their documents"
on storage.objects for insert to authenticated
with check (bucket_id = 'documents' and private.can_write_object(name));

create policy "editors delete files of their documents"
on storage.objects for delete to authenticated
using (bucket_id = 'documents' and private.can_write_object(name));

revoke all on function private.object_document_id(text) from public, anon;
revoke all on function private.object_matches_document(text) from public, anon;
revoke all on function private.can_read_object(text) from public, anon;
revoke all on function private.can_write_object(text) from public, anon;
grant execute on function private.object_document_id(text) to authenticated;
grant execute on function private.object_matches_document(text) to authenticated;
grant execute on function private.can_read_object(text) to authenticated;
grant execute on function private.can_write_object(text) to authenticated;
