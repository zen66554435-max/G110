-- Enforce one active reaction per user and target.
-- The partial indexes cover posts and comments independently because exactly one
-- target column is populated for each reaction row.
create unique index if not exists reactions_one_per_user_post_idx
  on public.reactions(user_id, post_id)
  where post_id is not null;

create unique index if not exists reactions_one_per_user_comment_idx
  on public.reactions(user_id, comment_id)
  where comment_id is not null;
