-- Столдон официантты чакыруу жана Telegram билдирүүлөрү
CREATE TYPE "CallKind" AS ENUM ('waiter', 'bill');

CREATE TABLE "table_calls" (
    "id" SERIAL NOT NULL,
    "table_number" INTEGER NOT NULL,
    "kind" "CallKind" NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "done_at" TIMESTAMPTZ(3),
    "done_by" INTEGER,

    CONSTRAINT "table_calls_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "table_calls_done_at_created_at_idx" ON "table_calls"("done_at", "created_at");

CREATE TABLE "telegram" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "owner_chat" TEXT,
    "staff_chat" TEXT,
    "report_at" TEXT NOT NULL DEFAULT '23:30',
    "last_report_day" TEXT,

    CONSTRAINT "telegram_pkey" PRIMARY KEY ("id")
);
