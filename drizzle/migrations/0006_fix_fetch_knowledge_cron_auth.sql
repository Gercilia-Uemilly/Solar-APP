SELECT cron.unschedule('fetch-knowledge-rss-6h');
SELECT cron.unschedule('import-instagram-feed');

SELECT cron.schedule(
  'fetch-knowledge-rss-6h',
  '0 */6 * * *',
  $$
  SELECT net.http_post(
    url := 'https://ipsmcagnhrtnhuekzcny.supabase.co/functions/v1/fetch-knowledge',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-token', (SELECT value FROM private.cron_config WHERE key = 'sos_fetch_token')
    ),
    body := '{"action": "fetch_rss", "limit": 50}'::jsonb
  ) AS request_id;
  $$
);

SELECT cron.schedule(
  'import-instagram-feed',
  '0 */6 * * *',
  $$
  SELECT net.http_post(
    url := 'https://ipsmcagnhrtnhuekzcny.supabase.co/functions/v1/fetch-knowledge',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-token', (SELECT value FROM private.cron_config WHERE key = 'sos_fetch_token')
    ),
    body := '{"action": "import_instagram", "url": "https://www.instagram.com/fabaovereador/", "limit": 20}'::jsonb
  ) AS request_id;
  $$
);