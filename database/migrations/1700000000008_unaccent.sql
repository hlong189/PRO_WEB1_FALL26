-- Up Migration
-- Bỏ dấu tiếng Việt (không phụ thuộc extension unaccent) dùng cho tìm kiếm/autocomplete.
CREATE OR REPLACE FUNCTION vn_unaccent(text) RETURNS text AS $$
  SELECT translate(lower($1), 'àáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ', 'aaaaaaaaaaaaaaaaaeeeeeeeeeeeiiiiiooooooooooooooooouuuuuuuuuuuyyyyyd')
$$ LANGUAGE sql IMMUTABLE PARALLEL SAFE;

CREATE INDEX IF NOT EXISTS idx_stations_name_unaccent ON stations (vn_unaccent(name));

-- Down Migration
DROP INDEX IF EXISTS idx_stations_name_unaccent;
DROP FUNCTION IF EXISTS vn_unaccent(text);
