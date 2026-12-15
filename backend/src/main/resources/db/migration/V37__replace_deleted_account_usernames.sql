UPDATE users
SET username = '~' || left(replace(gen_random_uuid()::text, '-', ''), 29)
WHERE email = 'anon-' || id::text || '@deleted.manganetworking'
  AND left(username, 1) <> '~';
