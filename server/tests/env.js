// Тесттер өзүнчө базада иштейт: TEST_DATABASE_URL (демейки — локалдык cafe_test)
process.env.DATABASE_URL =
  process.env.TEST_DATABASE_URL || 'postgresql://cafe:cafe@localhost:5432/cafe_test?schema=public';
process.env.JWT_SECRET = 'test-secret-test-secret-test-secret-0000';
process.env.ENABLE_DEMO = 'true';
process.env.UPLOAD_DIR = './storage/test-uploads';
process.env.RECEIPTS_DIR = './storage/test-receipts';
