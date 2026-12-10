-- Remove the animated name badge from all member profiles and the store.
update public.member_cosmetics
set equipped_name_badge = 'none',
    updated_at = now()
where equipped_name_badge is distinct from 'none';

update public.store_items
set active = false
where kind = 'name_badge' or slug = 'dragon-name-badge';

-- Accept common mobile image formats, including iPhone HEIC/HEIF and AVIF.
update storage.buckets
set file_size_limit = 10485760,
    allowed_mime_types = array[
      'image/jpeg','image/png','image/webp','image/gif',
      'image/heic','image/heif','image/avif'
    ]
where id = 'avatars';

update storage.buckets
set allowed_mime_types = array[
  'image/jpeg','image/png','image/webp','image/gif',
  'image/heic','image/heif','image/avif','video/mp4','application/pdf'
]
where id = 'post-media';
