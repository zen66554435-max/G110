-- Ensure one reaction per user and post/comment.
-- Partial indexes allow a user to react once to a post or once to a comment.
create unique index if not exists reactions_one_per_user_post_idx
  on public.reactions(user_id, post_id)
  where post_id is not null;
create unique index if not exists reactions_one_per_user_comment_idx
  on public.reactions(user_id, comment_id)
  where comment_id is not null;
