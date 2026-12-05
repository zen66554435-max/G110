-- Seed trusted vendor and public-sector RSS/Atom feeds for the ZERO DAY news panel.
insert into public.news_sources (name, feed_url, language, enabled)
values
 ('GitHub Blog','https://github.blog/feed/','en',true),
 ('Cloudflare Blog','https://blog.cloudflare.com/rss/','en',true),
 ('GitHub Security Blog','https://github.blog/category/security/feed/','en',true),
 ('Microsoft Security Blog','https://www.microsoft.com/en-us/security/blog/feed/','en',true),
 ('AWS Security Blog','https://aws.amazon.com/blogs/security/feed/','en',true),
 ('CISA Cybersecurity Advisories','https://www.cisa.gov/cybersecurity-advisories/all.xml','en',true)
on conflict (feed_url) do update set enabled=true, name=excluded.name, language=excluded.language;
