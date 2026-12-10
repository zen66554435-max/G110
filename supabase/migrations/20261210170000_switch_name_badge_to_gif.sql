-- Switch the purchased dragon name badge to the supplied animated GIF.
-- The client crops the center emblem to exclude the editor watermark.
update public.store_items
set description = 'شارة التنين المتحركة التي تظهر بجوار اسمك في المنتدى بعد شرائها وتفعيلها.',
    config = jsonb_build_object('image_url','https://raw.githubusercontent.com/zen66554435-max/G110/main/AaJe6yAkZqsLeym_0JZVlQ_AaJe6yAkkCuoYDPxO78VJQ_V1.gif','animated',true),
    active = true
where slug = 'dragon-name-badge' and kind = 'name_badge';
