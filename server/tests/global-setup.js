import { execSync } from 'node:child_process';

// Тест базасына миграцияларды колдонот (маалыматты өчүрбөйт). Таблицаларды тесттер өздөрү тазалайт.
export default function () {
  const url =
    process.env.TEST_DATABASE_URL ||
    'postgresql://cafe:cafe@localhost:5432/cafe_test?schema=public';
  execSync('npx prisma migrate deploy', {
    env: { ...process.env, DATABASE_URL: url },
    stdio: 'pipe',
  });
}
