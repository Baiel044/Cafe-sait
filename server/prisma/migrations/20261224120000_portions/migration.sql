-- 0,5 жана 0,7 порция. Баасы коюлбаса (NULL), порция сунушталбайт: админ өзү коёт.
ALTER TABLE "menu_items" ADD COLUMN "price_05" DECIMAL(10,2),
ADD COLUMN "price_07" DECIMAL(10,2);
ALTER TABLE "order_items" ADD COLUMN "portion" DECIMAL(2,1) NOT NULL DEFAULT 1;
