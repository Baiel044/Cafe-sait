-- «Алып кетүү» заказын кассир ырастайт (pending); алдын ала төлөм; админдин PIN'и; менюнун орусчасы
ALTER TYPE "OrderStatus" ADD VALUE 'pending' BEFORE 'accepted';

ALTER TABLE "users" ADD COLUMN "pin_hash" TEXT;
ALTER TABLE "orders" ADD COLUMN "payment_claimed_at" TIMESTAMPTZ(3);
ALTER TABLE "order_items" ADD COLUMN "item_name_ru" TEXT NOT NULL DEFAULT '';
ALTER TABLE "menu_items" ADD COLUMN "name_ru" TEXT NOT NULL DEFAULT '',
ADD COLUMN "description_ru" TEXT NOT NULL DEFAULT '',
ADD COLUMN "weight_ru" TEXT NOT NULL DEFAULT '';

-- Баштапкы менюдан калган тамактар: орусчасы жана Википедиянын ордуна сайттын өз сүрөтү.
-- Админ өзгөрткөн сүрөттөмөгө жана сүрөткө тийбейт.
UPDATE "menu_items" m SET
  "name_ru" = v.name_ru,
  "description_ru" = CASE WHEN m."description" = v.descr THEN v.descr_ru ELSE '' END,
  "weight_ru" = CASE WHEN m."weight" = v.weight THEN v.weight_ru ELSE '' END,
  "image_url" = CASE WHEN m."image_url" = v.old_img THEN v.new_img ELSE m."image_url" END
FROM (VALUES
  ('Лагман', 'Лагман', 'Колго созулган кесме, уй эти, жашылчалар', 'Лапша ручной вытяжки, говядина, овощи', '400 г', '', 'https://thumb.wikimedia.org/wikipedia/commons/thumb/7/74/%D0%9B%D0%B0%D0%B3%D0%BC%D0%B0%D0%BD.jpg/500px-%D0%9B%D0%B0%D0%B3%D0%BC%D0%B0%D0%BD.jpg', 'dishes/lagman.webp'),
  ('Плов', 'Плов', 'Күрүч, кой эти, сабиз, нокот', 'Рис, баранина, морковь, нут', '350 г', '', 'https://thumb.wikimedia.org/wikipedia/commons/thumb/9/90/14T_20240407_19.jpg/500px-14T_20240407_19.jpg', 'dishes/plov.webp'),
  ('Манты', 'Манты', 'Кой эти, пияз, 5 даана', 'Баранина, лук, 5 штук', '5 даана', '5 шт.', 'https://thumb.wikimedia.org/wikipedia/commons/thumb/6/6a/Uzbek_manti.JPG/500px-Uzbek_manti.JPG', 'dishes/manty.webp'),
  ('Шашлык (уй эти)', 'Шашлык (говядина)', 'Көмүргө бышырылган, пияз менен', 'Приготовлен на углях, с луком', '200 г', '', 'https://thumb.wikimedia.org/wikipedia/commons/thumb/1/17/Shashlik.jpg/500px-Shashlik.jpg', 'dishes/shashlyk.webp'),
  ('Шорпо', 'Шорпо', 'Кой этинен сорпо, картошка', 'Бульон из баранины, картофель', '350 мл', '', 'https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f8/Chorba.jpg/500px-Chorba.jpg', 'dishes/shorpo.webp'),
  ('Куурдак', 'Куурдак', 'Куурулган эт, картошка, пияз', 'Жареное мясо, картофель, лук', '300 г', '', 'https://thumb.wikimedia.org/wikipedia/commons/thumb/3/32/Kazan-kebab_in_Drohobych%2C_Ukraine_02.jpg/500px-Kazan-kebab_in_Drohobych%2C_Ukraine_02.jpg', NULL::text),
  ('Ачык-чучук', 'Ачык-чучук', 'Помидор, бадыраң, пияз', 'Помидоры, огурцы, лук', '200 г', '', 'https://thumb.wikimedia.org/wikipedia/commons/thumb/7/79/Tomato-onion_salad_in_Ankara.jpg/500px-Tomato-onion_salad_in_Ankara.jpg', 'dishes/achyk-chuchuk.webp'),
  ('Цезарь тоок менен', 'Цезарь с курицей', 'Салат жалбырагы, тоок, пармезан, сухарик', 'Листья салата, курица, пармезан, сухарики', '250 г', '', 'https://thumb.wikimedia.org/wikipedia/commons/thumb/1/11/Chicken_Caesar_salad_-_Auckland%2C_New_Zealand.jpg/500px-Chicken_Caesar_salad_-_Auckland%2C_New_Zealand.jpg', 'dishes/caesar.webp'),
  ('Ашлянфу', 'Ашлянфу', 'Крахмал кесмеси, жумуртка, ачуу соус', 'Крахмальная лапша, яйцо, острый соус', '350 г', '', 'https://thumb.wikimedia.org/wikipedia/commons/thumb/3/32/Ashlan-fu_in_Karakol.jpg/500px-Ashlan-fu_in_Karakol.jpg', 'dishes/ashlyanfu.webp'),
  ('Кара чай (чайнек)', 'Чёрный чай (чайник)', 'Лимон же сүт менен', 'С лимоном или молоком', '800 мл', '', 'https://thumb.wikimedia.org/wikipedia/commons/thumb/7/7a/Nice_Cup_of_Black_Tea.jpg/500px-Nice_Cup_of_Black_Tea.jpg', 'dishes/black-tea.webp'),
  ('Капучино', 'Капучино', 'Эспрессо, ысык сүт', 'Эспрессо, горячее молоко', '300 мл', '', 'https://upload.wikimedia.org/wikipedia/commons/e/ed/Wet_Cappuccino_with_heart_latte_art.jpg', 'dishes/cappuccino.webp'),
  ('Айран', 'Айран', 'Үйдө ачытылган', 'Домашней закваски', '300 мл', '', 'https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e8/Selbst_gemachter_Ayran_im_original-t%C3%BCrkischen_Glas.jpg/500px-Selbst_gemachter_Ayran_im_original-t%C3%BCrkischen_Glas.jpg', 'dishes/ayran.webp'),
  ('Компот', 'Компот', 'Мөмө-жемиш компоту', 'Компот из фруктов и ягод', '1 л', '', 'https://thumb.wikimedia.org/wikipedia/commons/thumb/0/0b/Kompot_z_suszonych_sliwek.JPG/500px-Kompot_z_suszonych_sliwek.JPG', 'dishes/kompot.webp'),
  ('Медовик', 'Медовик', 'Бал торту', 'Медовый торт', '150 г', '', 'https://thumb.wikimedia.org/wikipedia/commons/thumb/2/23/Honey_cake_Medovik.jpg/500px-Honey_cake_Medovik.jpg', 'dishes/medovik.webp'),
  ('Балмуздак', 'Мороженое', '3 шарик, шоколад соусу', '3 шарика, шоколадный соус', '150 г', '', 'https://thumb.wikimedia.org/wikipedia/commons/thumb/3/36/Petit_g%C3%A2teau_with_vanilla_ice_cream_and_caramel_sauce%2C_S%C3%A3o_Paulo.jpg/500px-Petit_g%C3%A2teau_with_vanilla_ice_cream_and_caramel_sauce%2C_S%C3%A3o_Paulo.jpg', 'dishes/ice-cream.webp'),
  ('Боорсок бал менен', 'Боорсок с мёдом', 'Ысык боорсок, тоо балы', 'Горячий боорсок, горный мёд', '200 г', '', 'https://thumb.wikimedia.org/wikipedia/commons/thumb/3/3b/%D0%A2%D0%BE%D2%9B%D0%B0%D1%88%28%D0%B1%D0%B0%D1%83%D1%8B%D1%80%D1%81%D0%B0%D2%9B%29.jpg/500px-%D0%A2%D0%BE%D2%9B%D0%B0%D1%88%28%D0%B1%D0%B0%D1%83%D1%8B%D1%80%D1%81%D0%B0%D2%9B%29.jpg', 'dishes/boorsok.webp'),
  ('Бешбармак', 'Бешбармак', 'Колго кесилген камыр, кой эти, туздук', 'Тесто ручной нарезки, баранина, бульон', '400 г', '', 'https://thumb.wikimedia.org/wikipedia/commons/thumb/8/81/%D0%91%D0%B5%D1%88%D0%B1%D0%B0%D1%80%D0%BC%D0%B0%D0%BA_-_%D0%BA%D0%B0%D0%B7%D0%B0%D1%85%D1%81%D0%BA%D0%BE%D0%B5_%D0%BD%D0%B0%D1%86%D0%B8%D0%BE%D0%BD%D0%B0%D0%BB%D1%8C%D0%BD%D0%BE%D0%B5_%D0%B1%D0%BB%D1%8E%D0%B4%D0%BE.jpg/500px-%D0%91%D0%B5%D1%88%D0%B1%D0%B0%D1%80%D0%BC%D0%B0%D0%BA_-_%D0%BA%D0%B0%D0%B7%D0%B0%D1%85%D1%81%D0%BA%D0%BE%D0%B5_%D0%BD%D0%B0%D1%86%D0%B8%D0%BE%D0%BD%D0%B0%D0%BB%D1%8C%D0%BD%D0%BE%D0%B5_%D0%B1%D0%BB%D1%8E%D0%B4%D0%BE.jpg', 'dishes/beshbarmak.webp'),
  ('Самса (тандыр)', 'Самса (тандыр)', 'Тандырга бышырылган, уй эти, пияз', 'Из тандыра, говядина, лук', '1 даана', '1 шт.', 'https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a0/%27Parmuda%27-uzbek_samsa-02.jpg/500px-%27Parmuda%27-uzbek_samsa-02.jpg', 'dishes/samsa.webp'),
  ('Чучвара', 'Чучвара', 'Майда түймөчөлөр, сорпо, каймак', 'Маленькие пельмени, бульон, сметана', '300 г', '', 'https://thumb.wikimedia.org/wikipedia/commons/thumb/6/65/Pelmeni2.jpg/500px-Pelmeni2.jpg', NULL::text),
  ('Ганфан', 'Ганфан', 'Күрүч, куурулган эт жана жашылча', 'Рис, жареное мясо и овощи', '350 г', '', 'https://thumb.wikimedia.org/wikipedia/commons/thumb/8/89/Rice_topped_with_Kung_Pao_Chicken_at_Beixinqiao_%2820221101114219%29.jpg/500px-Rice_topped_with_Kung_Pao_Chicken_at_Beixinqiao_%2820221101114219%29.jpg', NULL::text),
  ('Гөш-кесме', 'Гёш-кесме', 'Ысык кесме, уй эти, кызыл калемпир', 'Горячая лапша, говядина, красный перец', '350 г', '', 'https://thumb.wikimedia.org/wikipedia/commons/thumb/2/28/%D0%94%D0%B8%D0%B0%D0%BD%D0%B0_%28%D0%BA%D0%B0%D1%84%D0%B5%29%2C_Diana_%28cafe%29.jpg/500px-%D0%94%D0%B8%D0%B0%D0%BD%D0%B0_%28%D0%BA%D0%B0%D1%84%D0%B5%29%2C_Diana_%28cafe%29.jpg', NULL::text),
  ('Винегрет', 'Винегрет', 'Кызылча, картошка, сабиз, туздалган бадыраң', 'Свёкла, картофель, морковь, солёный огурец', '200 г', '', 'https://thumb.wikimedia.org/wikipedia/commons/thumb/c/cb/Vinaigrette_salad.jpg/500px-Vinaigrette_salad.jpg', 'dishes/vinegret.webp'),
  ('Корей сабизи', 'Морковь по-корейски', 'Ачуу-кычкыл маринаддагы сабиз', 'Морковь в остро-кислом маринаде', '150 г', '', 'https://thumb.wikimedia.org/wikipedia/commons/thumb/9/90/Korean-style_carrot_5.jpg/500px-Korean-style_carrot_5.jpg', 'dishes/korean-carrot.webp'),
  ('Максым', 'Максым', 'Арпадан жасалган салттуу суусундук', 'Традиционный напиток из ячменя', '500 мл', '', 'https://thumb.wikimedia.org/wikipedia/commons/thumb/8/8c/Boza_bg.jpg/500px-Boza_bg.jpg', NULL::text),
  ('Жарма', 'Жарма', 'Буудай унунан, муздак', 'Из пшеничной муки, холодная', '500 мл', '', 'https://thumb.wikimedia.org/wikipedia/commons/thumb/c/cf/Kefir_glass_london_feb_10.jpg/500px-Kefir_glass_london_feb_10.jpg', NULL::text),
  ('Кымыз', 'Кымыз', 'Бээнин сүтү, жайлоодон', 'Кобылье молоко, с джайлоо', '500 мл', '', 'https://thumb.wikimedia.org/wikipedia/commons/thumb/6/6f/A_bowl_of_kymyz_in_Almaty.jpg/500px-A_bowl_of_kymyz_in_Almaty.jpg', NULL::text),
  ('Апельсин ширеси', 'Апельсиновый сок', 'Жаңы сыгылган', 'Свежевыжатый', '300 мл', '', 'https://thumb.wikimedia.org/wikipedia/commons/thumb/6/67/Orange_juice_1_edit1.jpg/500px-Orange_juice_1_edit1.jpg', 'dishes/orange-juice.webp'),
  ('Чак-чак', 'Чак-чак', 'Бал жана камыр', 'Мёд и тесто', '150 г', '', 'https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ad/Chak-chak-made_02.jpg/500px-Chak-chak-made_02.jpg', 'dishes/chak-chak.webp'),
  ('Пахлава', 'Пахлава', 'Жаңгак, бал, катмар камыр', 'Орехи, мёд, слоёное тесто', '2 даана', '2 шт.', 'https://thumb.wikimedia.org/wikipedia/commons/thumb/8/8f/Baklava_-_Turkish_special%2C_80-ply.JPEG/500px-Baklava_-_Turkish_special%2C_80-ply.JPEG', 'dishes/pakhlava.webp')
) AS v(name, name_ru, descr, descr_ru, weight, weight_ru, old_img, new_img)
WHERE m."name" = v.name;
