-- ============================================================================
-- HUNARIM.UZ — SEED CATEGORIES & PLATFORM SETTINGS
-- ============================================================================

insert into public.categories (name, slug, description, icon_name, sort_order) values
  ('Kulolchilik', 'kulolchilik', 'Rishton, G''ijduvon va Samarqand ustalarining qo''lda bezatilgan sopol buyumlari', 'Palette', 1),
  ('Ipak va Adras', 'ipak-va-adras', 'Marg''ilon qo''l dastgohlarida to''qilgan xonatlas, adras va shoyi matolar', 'Scissors', 2),
  ('Kashtachilik va So''zana', 'kashtachilik', 'Buxoro, Nurota va Shahrisabz an''anaviy qo''l kashtachiligi', 'Sparkles', 3),
  ('Pichoqchilik va Temirchilik', 'temirchilik', 'Chust va Shahrixon ustalarining qo''lda zarb qilingan pichoqlari', 'Hammer', 4),
  ('Yog''och o''ymakorligi', 'yogoch-oymakorligi', 'Yong''oq va chinor yog''ochidan nafis o''yma lavh, quticha va uy jihozlari', 'Trees', 5),
  ('Miskarlik va Zargarlik', 'miskarlik', 'Buxoro va Xiva naqshinkor mis laganlari, qumg''onlar va kumush taqinchoqlar', 'Crown', 6)
on conflict (slug) do nothing;

insert into public.platform_settings (key, value) values
  ('marketplace_commission_percent', '{"rate": 7}'::jsonb),
  ('free_shipping_threshold_uzs', '{"amount": 650000}'::jsonb),
  ('supported_payment_modes', '{"click_sandbox": true, "payme_sandbox": true, "manual_transfer": true, "cash_on_delivery": true}'::jsonb)
on conflict (key) do nothing;
