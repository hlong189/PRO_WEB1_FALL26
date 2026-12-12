/* TV5 - migration đầu tiên: extension + hàm set_updated_at() (DATABASE.md mục 2.3, 10.1) */
exports.up = (pgm) => {
  pgm.sql(`CREATE EXTENSION IF NOT EXISTS btree_gist;`);
  pgm.sql(`
    CREATE OR REPLACE FUNCTION set_updated_at() RETURNS trigger AS $$
    BEGIN
      NEW.updated_at = now();
      RETURN NEW;
    END;
    $$ LANGUAGE plpgsql;
  `);
};
exports.down = (pgm) => {
  pgm.sql(`DROP FUNCTION IF EXISTS set_updated_at();`);
  // Không DROP EXTENSION: extension có thể được dùng bởi đối tượng khác
};
