update public.news_sources set enabled=false,last_error='Feed returned HTTP 410 during verified sync test' where feed_url='https://www.aitnews.com/index.php?feed';
insert into public.news_sources(name,feed_url,language,enabled)
select 'عالم التقنية - Tech-WD','https://www.tech-wd.com/wd/feed/','ar',true
where not exists(select 1 from public.news_sources where feed_url='https://www.tech-wd.com/wd/feed/');