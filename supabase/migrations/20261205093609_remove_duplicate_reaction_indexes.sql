-- Remove legacy duplicate partial unique indexes; retain the canonical *_idx indexes.
drop index if exists public.reactions_user_comment_unique;
drop index if exists public.reactions_user_post_unique;
