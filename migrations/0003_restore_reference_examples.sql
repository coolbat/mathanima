-- Only project-owned showcase records are updated. User-published JSON stays
-- byte-for-byte intact; the client can migrate a version-1 copy when remixing.
UPDATE works SET project = json_set(project,
  '$.version', 2, '$.params', json('{"a":3,"b":8}'),
  '$.paletteId', 'spectrum', '$.speed', 1)
WHERE id = '00000000-0000-4000-8000-000000000001' AND delete_hash = 'official';
UPDATE works SET project = json_set(project,
  '$.version', 2, '$.params', json('{"a":0.5,"b":7}'),
  '$.paletteId', 'aurora', '$.speed', 1)
WHERE id = '00000000-0000-4000-8000-000000000002' AND delete_hash = 'official';
UPDATE works SET project = json_set(project,
  '$.version', 2, '$.params', json('{"a":3,"b":4}'),
  '$.paletteId', 'spectrum', '$.speed', 1)
WHERE id = '00000000-0000-4000-8000-000000000003' AND delete_hash = 'official';
