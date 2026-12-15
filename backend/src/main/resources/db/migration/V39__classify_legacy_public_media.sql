WITH image_urls(url) AS (
    SELECT avatar_url FROM users
    UNION SELECT avatar_url FROM creators
    UNION SELECT cover_url FROM works
    UNION SELECT banner_url FROM works
    UNION SELECT cover_url FROM chapters
    UNION SELECT cover_url FROM volumes
), public_files AS (
    SELECT DISTINCT substring(url from '^/api/(?:storage|uploads)/([a-zA-Z0-9_-]+\.(?:png|jpe?g|webp))(?:[?#].*)?$') AS filename
    FROM image_urls
)
INSERT INTO chapter_files (id, filename, position)
SELECT gen_random_uuid(), filename, -2 FROM public_files WHERE filename IS NOT NULL
ON CONFLICT (filename) DO NOTHING;
