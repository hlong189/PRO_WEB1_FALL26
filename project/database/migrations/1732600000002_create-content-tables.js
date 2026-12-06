exports.up = (pgm) => {
  // 9. Bảng tin tức (news)
  pgm.sql(`
    CREATE TABLE news (
      id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
      title VARCHAR(255) NOT NULL,
      slug VARCHAR(255) NOT NULL UNIQUE,
      thumbnail VARCHAR(500),
      summary TEXT,
      content TEXT NOT NULL,
      status VARCHAR(20) NOT NULL DEFAULT 'published' CHECK (status IN ('draft', 'published')),
      published_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );
    CREATE INDEX idx_news_status_published ON news(status, published_at DESC);
    CREATE TRIGGER trg_news_updated_at BEFORE UPDATE ON news
      FOR EACH ROW EXECUTE FUNCTION set_updated_at();
  `);

  // 10. Bảng khuyến mãi (promotions)
  pgm.sql(`
    CREATE TABLE promotions (
      id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
      code VARCHAR(50) NOT NULL UNIQUE,
      title VARCHAR(150) NOT NULL,
      discount_type VARCHAR(20) NOT NULL CHECK (discount_type IN ('percent', 'fixed')),
      discount_value INTEGER NOT NULL CHECK (discount_value > 0),
      max_discount_amount INTEGER NULL CHECK (max_discount_amount IS NULL OR max_discount_amount > 0),
      min_order_amount INTEGER NOT NULL DEFAULT 0 CHECK (min_order_amount >= 0),
      start_date TIMESTAMPTZ NOT NULL,
      end_date TIMESTAMPTZ NOT NULL,
      usage_limit INTEGER NOT NULL DEFAULT 100 CHECK (usage_limit > 0),
      used_count INTEGER NOT NULL DEFAULT 0 CHECK (used_count >= 0),
      status VARCHAR(20) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      CONSTRAINT chk_promotions_dates CHECK (end_date > start_date),
      CONSTRAINT chk_promotions_usage CHECK (used_count <= usage_limit)
    );
    CREATE INDEX idx_promotions_code_status ON promotions(code, status);
    CREATE TRIGGER trg_promotions_updated_at BEFORE UPDATE ON promotions
      FOR EACH ROW EXECUTE FUNCTION set_updated_at();
  `);

  // 11. Bảng câu hỏi thường gặp (faqs)
  pgm.sql(`
    CREATE TABLE faqs (
      id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
      category VARCHAR(100) NOT NULL DEFAULT 'Chung',
      question TEXT NOT NULL,
      answer TEXT NOT NULL,
      display_order INTEGER NOT NULL DEFAULT 0,
      is_active BOOLEAN NOT NULL DEFAULT TRUE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );
    CREATE INDEX idx_faqs_active_order ON faqs(is_active, display_order ASC);
    CREATE TRIGGER trg_faqs_updated_at BEFORE UPDATE ON faqs
      FOR EACH ROW EXECUTE FUNCTION set_updated_at();
  `);

  // 12. Bảng chính sách hệ thống (policies)
  pgm.sql(`
    CREATE TABLE policies (
      id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
      policy_type VARCHAR(20) NOT NULL UNIQUE CHECK (policy_type IN ('booking', 'change', 'cancel', 'general')),
      title VARCHAR(200) NOT NULL,
      content TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );
    CREATE TRIGGER trg_policies_updated_at BEFORE UPDATE ON policies
      FOR EACH ROW EXECUTE FUNCTION set_updated_at();
  `);
};

exports.down = (pgm) => {
  pgm.sql(`
    DROP TABLE IF EXISTS policies CASCADE;
    DROP TABLE IF EXISTS faqs CASCADE;
    DROP TABLE IF EXISTS promotions CASCADE;
    DROP TABLE IF EXISTS news CASCADE;
  `);
};