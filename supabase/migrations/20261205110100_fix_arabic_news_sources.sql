update public.news_sources
set enabled=false,last_error='Feed returned HTTP 403 during verified sync test'
where feed_url='https://www.alarabiya.net/feed/rss2/ar/technology.xml';

insert into public.news_sources(name,feed_url,language,enabled)
select 'البوابة التقنية - AIT News','https://www.aitnews.com/index.php?feed','ar',true
where not exists(select 1 from public.news_sources where feed_url='https://www.aitnews.com/index.php?feed');