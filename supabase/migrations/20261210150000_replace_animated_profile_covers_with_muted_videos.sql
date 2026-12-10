-- Replace the previous CSS-only animated profile cosmetics with the five uploaded muted video covers.
update public.store_items
set active = false
where kind = 'animated_cover'
  and slug in ('animated-cover-cyber-aurora','animated-cover-royal-ember','animated-cover-violet-nebula');

-- Remove previously equipped animated CSS covers from member profiles.
update public.member_cosmetics
set equipped_animated_cover = 'none',
    updated_at = now()
where equipped_animated_cover in ('animated-cover-cyber-aurora','animated-cover-royal-ember','animated-cover-violet-nebula');

insert into public.store_items
  (slug,name_ar,description,kind,rarity,price_points,config,active,sort_order)
values
  ('video-cover-1','غلاف الفيديو الأزرق 01','فيديو متحرك كغلاف للملف الشخصي، يعمل بصمت ويتكرر تلقائياً.','animated_cover','epic',5000,'{"video_url":"https://raw.githubusercontent.com/zen66554435-max/G110/main/-5728741719687318851.mp4","muted":true,"loop":true}'::jsonb,true,310),
  ('video-cover-2','غلاف الفيديو الأزرق 02','فيديو متحرك كغلاف للملف الشخصي، يعمل بصمت ويتكرر تلقائياً.','animated_cover','epic',5000,'{"video_url":"https://raw.githubusercontent.com/zen66554435-max/G110/main/-6589283400197144323.mp4","muted":true,"loop":true}'::jsonb,true,320),
  ('video-cover-3','غلاف الفيديو الأزرق 03','فيديو متحرك كغلاف للملف الشخصي، يعمل بصمت ويتكرر تلقائياً.','animated_cover','epic',5000,'{"video_url":"https://raw.githubusercontent.com/zen66554435-max/G110/main/-8540216309585279747.mp4","muted":true,"loop":true}'::jsonb,true,330),
  ('video-cover-4','غلاف الفيديو الأزرق 04','فيديو متحرك كغلاف للملف الشخصي، يعمل بصمت ويتكرر تلقائياً.','animated_cover','epic',5000,'{"video_url":"https://raw.githubusercontent.com/zen66554435-max/G110/main/244841554736956130.mp4","muted":true,"loop":true}'::jsonb,true,340),
  ('video-cover-5','غلاف الفيديو الأزرق 05','فيديو متحرك كغلاف للملف الشخصي، يعمل بصمت ويتكرر تلقائياً.','animated_cover','epic',5000,'{"video_url":"https://raw.githubusercontent.com/zen66554435-max/G110/main/7543355339519405277.mp4","muted":true,"loop":true}'::jsonb,true,350)
on conflict (slug) do update set
  name_ar = excluded.name_ar,
  description = excluded.description,
  kind = excluded.kind,
  rarity = excluded.rarity,
  price_points = excluded.price_points,
  config = excluded.config,
  active = true,
  sort_order = excluded.sort_order;
