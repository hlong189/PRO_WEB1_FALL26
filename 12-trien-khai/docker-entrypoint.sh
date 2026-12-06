#!/bin/sh
set -e
# node-pg-migrate đọc DATABASE_URL; dựng từ các biến DB_* để chỉ phải cấu hình một chỗ
export DATABASE_URL="postgres://${DB_USER}:${DB_PASSWORD}@${DB_HOST}:${DB_PORT:-5432}/${DB_NAME}"

echo "[entrypoint] Chạy migration..."
npx node-pg-migrate -m database/migrations up

if [ "$AUTO_SEED" = "true" ]; then
  echo "[entrypoint] AUTO_SEED=true -> nạp dữ liệu mẫu..."
  ALLOW_SEED=true node database/seeds/index.js
fi

exec "$@"
