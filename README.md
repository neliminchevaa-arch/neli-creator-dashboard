# neli-creator-dashboard
NeliInTheCity - Creator Management Dashboard

## V1.2 — kişisel giriş ve bulut senkronizasyonu

Bu sürüm V1.1 tasarımını, 11 uzmanlık modülünü, mevcut sekmeleri ve JSON yedeklemeyi korur.

### İlk kullanım (yayın onaylandıktan sonra)

1. Mevcut V1.1 panelinde JSON yedeğini al.
2. V1.2 aynı site adresinde açıldığında Supabase Authentication kullanıcı hesabınla giriş yap.
3. Bulut boşsa, **Eski kayıtlar ve kurtarma taslakları → V1.1 kayıtlarını getir** seç. Kayıtlarını kontrol et.
4. **Buluta kaydet** ile ilk aktarımı onayla. Sonraki kayıtlar otomatik senkronize olur.
5. Başka cihazda giriş yapınca bulut kayıtları okunur. Yeni veriler için **Bulutu yükle** düğmesini kullan.

Eski `neli-creator-dashboard-v1` anahtarı değiştirilmez veya silinmez; taşıma kaynağı olarak kalır.
Buluta henüz ulaşmamış değişiklikler ayrı, sürüm bilgili yerel kurtarma taslaklarında tutulur. Tarayıcının site verileri silinirse cihaz taslakları da kaybolabilir; JSON yedeği önerilir. Taslaklar ve V1.1 verileri tarayıcı depolamasında şifrelenmemiştir; yalnızca güvendiğin cihazlarda kullan.

### Çakışma veya bağlantı kesilmesi

Uygulama bulut sürümü değiştiğinde veya yazma onaylanamadığında otomatik yazmayı durdurur.
- JSON yedeğini al.
- **Bulutu yükle** ile güncel sürümü aç. Yerel taslak kurtarma listesinde kalır.
- Kurtarma taslağını seçip **Eksik kayıtları ekle** ile yalnızca yeni kimlikli kayıtları ekle. Aynı kimlikli farklı içeriklerin üzerine yazılmaz; bunları karşılaştırıp elle düzenle.
- İstersen taslağı ayrı JSON olarak indir veya çalışma kopyası olarak aç. Eski bulut sürümüyle koşullu yazma reddedilir.
- JSON geri yükleme mevcut kayıtları ekleyebilir; tüm çalışma kopyasını değiştiren seçenek önce ayrı kurtarma kopyası oluşturur ve otomatik yazmayı kapatır.

### Güvenlik ve veritabanı

- Önceden oluşturulan `public.dashboard_data`: `user_id uuid primary key` (auth.users FK), `data jsonb not null`, `updated_at timestamptz not null`.
- 23 Aralık 2026 tarihli canlı şema kontrolünde RLS açık; anon için tablo yetkisi yok; authenticated kullanıcı için tek kişiye sınırlandırılmış ALL policy hem USING hem WITH CHECK koşuluyla doğrulandı. Mevcut şema değiştirilmedi.
- Tarayıcıda yalnızca publishable anahtar kullanılır; şifre ve oturum tokenları yerel depolamaya yazılmaz. Kişisel kullanıcı UUID'si kodda değil, UI kontrolü için yalnızca SHA-256 özeti bulunur. Asıl güvenlik sınırı sunucu RLS kuralıdır.
- İlk yazma INSERT (upsert değil); sonraki güncellemeler `user_id` ve okunan `updated_at` koşullarıyla yapılır. Başarılı tek satır dönüşü olmadan senkronizasyon başarılı sayılmaz.
- Uygulama HTTPS ve Supabase JS kütüphanesi gerektirir. Oturum tarayıcı yenilenince tekrar giriş gerektirir. Oturum açıldıktan sonra yalnızca yetkili kullanıcıya panel gösterilir.
- Bulut tablosu kontrol sırasında boştu. Bu dal hiçbir gerçek kayıt yüklemez.

### Test

```sh
node test-v12.mjs
```

Node 20+ gerekir. Regresyon testi sahte Supabase ve DOM kullanır; gerçek hesap bilgisi veya üretim kaydı kullanmaz. Erişim, ilk aktarım, çakışma, ağ ve yerel depolama hatası, kurtarma, JSON yedek, modül sayısı ve eski anahtar kontrolleri kapsanır.
Gerçek HTTPS sayfasında kullanıcı girişi ve iki cihazlı senkronizasyon, ana dal yayın onayı öncesinde/sonrasında kontrollü kabul testi olarak ayrıca doğrulanmalıdır. Ana dalda yayın yalnızca sahibinin onayıyla yapılır.


## V1.5 — Story Diamond Engine (inceleme dalı)

- Story Diamond sekmesine başlık, hedef ve özgün senaryoyu gir (her cümle ayrı dolu satır). Her satır değer, duygu, merak ve kanıt için 0–5 üzerinden yerel kurallarla değerlendirilir.
- Dört köşenin en güçlü satırları ve hedef CTA birlikte puanlanır: değer %25, duygu %20, merak %20, kanıt %20, CTA %15. Bu editoryal bir tahmindir, gerçek AI değerlendirmesi veya performans tahmini değildir.
- Kanıtı `satır numarası | kaynak bağlantısı / tarih / gerçek deneyim` biçiminde gir. Kullanıcı tarafından sağlanan referans en fazla 3/5 alır; uygulama kaynağı doğrulamaz. Sayı, fiyat veya resmî kaynak ifadesi tek başına kanıt sayılmaz. Otomatik iddia taraması sınırlıdır.
- Öneri taslağı mevcut cümleleri koruyarak eksik köşelere örnek ekler ve hedef CTA sunar; revize metni elle düzenle. Satır numaraları değişebileceği için revize kanıtlar otomatik taşınmaz. Daha ayrıntılı anlamsal analiz için ChatGPT komutunu kopyala; uygulama kendiliğinden dış API'ye veri göndermez.
- Analiz sonrası özgün/revize skoru karşılaştır, senaryoyu kaydet. Eski on bir uzmanlık modülü ve mevcut sekmeler korunur. Yeni kayıtlar mevcut `items` dizisinde `kind: AI Content Strategist`, `source: story-diamond-v1` olarak saklanır; Supabase şeması, RLS, oturum açma, CAS senkronizasyonu ve yedekleme değişmez.
- Yayın sonrası kaydedilmiş özgün veya revize metin için gerçek Insights ölçümlerini gir. Ölçüm tarihi/yayın yaşı, erişim başına 1.000 yorum/paylaşım/kaydetme ve satış/tıklama oranı gösterilir. Eksik metrikler boş kalır; 0 yalnızca girilen gerçek sıfırdır. Ölçümler kaydedildiği senaryo metninin ayrı kopyasını içerir. Benzer yayın yaşıyla karşılaştır; fark nedensellik kanıtlamaz.
- Bu dal gerçek üretim verisine yazmaz. Ana dala birleştirme, sahibinin açık onayından sonra yapılır. Canlı iPhone ve iki cihazlı Supabase kabul testi için yayın öncesi/sonrası kontrollü test gerekir.

```sh
node test-v12.mjs
node test-v13.mjs
node test-v14.mjs
node test-v15.mjs
```

V1.5 testleri sahte DOM/Supabase ile puanlama, doğrulanmamış kanıtlar, CTA, önce/sonra, eski kayıtların değişmemesi, eksik/sıfır metrikler, geçmiş metin kopyası, bulut turu, JSON yedek ve 11 modülün korunmasını sınar.
