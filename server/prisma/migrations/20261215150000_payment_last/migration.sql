-- Заказдын жолу өзгөрдү: мурун accepted → paid → cooking → ready → served,
-- эми accepted → cooking → ready → served → paid (төлөм акырында).
-- Эски жол менен төлөнүп бүткөн заказдар 'paid' болот, антпесе касса аларды
-- «төлөм күтүүдө» деп көрсөтүп, кайра төлөөгө аракет кылат.
UPDATE "orders" o
SET "status" = 'paid'
WHERE o."status" IN ('cooking', 'ready', 'served')
  AND EXISTS (SELECT 1 FROM "payments" p WHERE p."order_id" = o."id");
