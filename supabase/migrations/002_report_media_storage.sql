-- Stockage privé des pièces jointes des signalements.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'report-media',
  'report-media',
  false,
  52428800,
  array[
    'image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif', 'image/avif',
    'video/mp4', 'video/quicktime', 'video/webm', 'video/3gpp'
  ]
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "report_media_read_own" on storage.objects;
create policy "report_media_read_own" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'report-media'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
  );

drop policy if exists "report_media_upload_own" on storage.objects;
create policy "report_media_upload_own" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'report-media'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
  );

drop policy if exists "report_media_delete_own" on storage.objects;
create policy "report_media_delete_own" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'report-media'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
  );
