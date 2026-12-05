insert into public.news_sources(name,feed_url,language,enabled)
select v.name,v.feed_url,'ar',true
from (values
 ('العربية - تقنية','https://www.alarabiya.net/feed/rss2/ar/technology.xml'),
 ('الإخبارية - تقنية','https://alikhbariya.net/feeds/topics/technology.xml')
) as v(name,feed_url)
where not exists(select 1 from public.news_sources s where s.feed_url=v.feed_url);