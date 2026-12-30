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


## V1.6 — Weekly Planner & Campaign Tracker (inceleme dalı)

- **Weekly Planner** sekmesi, İstanbul saatiyle Pazartesi–Pazar dönemini gösterir. İlk kez Neli başlangıç planı düğmesi 14 düzenlenebilir görev şablonu ve seçili haftanın kayıtlarını oluşturur. Süreler öneridir. Haftayı şablondan oluştur düğmesi aynı haftayı tekrar çoğaltmaz. Şablon değişiklikleri mevcut haftaları geriye dönük değiştirmez.
- Her görev tiklenir, düzenlenir, silinir veya sonraki haftaya taşınır. Oluşturulmuş tekrarlı bir görev silinirse o haftanın örneği iptal edilir. Gecikmiş görevler ayrı görünür. Haftalık rapor görev ve yayın tamamlanma sayılarını gösterir.
- Yayın takvimi mevcut İçerikler kayıtlarını kullanır; yayımlandı tiki Kanban ve Takvim ile aynıdır. Yayın saati, hatırlatma, kampanya ve formata özgü üretim kontrolü eklenebilir. Gecikmiş/tarihsiz yayınlar ayrıca görünür. Kampanya oluşturup yayın kartlarında kampanyayı seç; bağlı içerikler silinmeden kampanya silinmez.
- Görev/şablon/kampanya kayıtları eski JSON doğrulamasına uygun, ayrı kaynak etiketli AI Content Strategist türü kayıtlar olarak tutulur; mevcut 11 uzmanlık modülünü, kimlik doğrulamasını, CAS çakışma kontrolünü, RLS'yi ve yedeklemeyi değiştirmez. Bulut eşzamanlama için mevcut Bulutu kaydet/yükle akışı kullanılır. Eski içerikler kendiliğinden yayımlandı sayılmaz.
- PWA manifesti ve service worker eklenmiştir; mobil düzen duyarlıdır. Özel kayıtların/panel HTML'inin çevrimdışı önbelleğe alınması özellikle yapılmamıştır. Giriş ve senkronizasyon için bağlantı gerekir.

### Hatırlatma seçenekleri ve kurulumu

**Şimdi kullanılabilir:** Her yayın için saat ve 15/30/60/120/1440 dakikalık uyarı seç; Takvime al (.ics) düğmesi VALARM içeren UTC tarihli tek etkinlik oluşturur. Takvim uygulamasında içe aktar ve uyarıyı doğrula. Tarih değişince ya da yayın iptal edilince eski takvim etkinliğini elle güncelle/sil; otomatik takvim senkronizasyonu yoktur.

**Arka plan Web Push (kurulumdan sonra):** Uygulama kapalıyken desteklenen cihazlara push gönderebilecek, opt-in, sunucu tarafında zamanlanan altyapı hazırlanmıştır. Bu dal üretim Supabase'ine herhangi bir migration, edge function, cron veya anahtar dağıtmaz. Mevcut ChatGPT rapor otomasyonları değiştirilmez. Kurulmadan push düğmesi kapalıdır.

Yönetici kurulum adımları (ana dal ve altyapı onayından sonra):
1. Supabase'de yedek al; `supabase/migrations/202612300001_planner_push.sql` dosyasını inceleyip uygula. Yalnızca iki yeni tablo oluşturulur, mevcut dashboard_data değiştirilmez. RLS ve anon erişimsizliğini iki test hesabıyla doğrula.
2. Web Push VAPID anahtar çiftini güvenli yönetim ortamında üret (ör. web-push CLI). `PLANNER_VAPID_PUBLIC_KEY`, `PLANNER_VAPID_PRIVATE_KEY`, `PLANNER_VAPID_SUBJECT` (geçerli mailto/HTTPS iletişim URI) ve yüksek entropili `PLANNER_CRON_SECRET` değerlerini Edge Function secret olarak kaydet. Private key ve cron secret depoya yazılmaz. Yalnızca public key `planner-config.js` dosyasına konur.
3. `supabase functions deploy planner-reminders --no-verify-jwt` ile dağıt. Fonksiyon yalnızca özel scheduler secret başlığıyla POST kabul eder; servis rolü anahtarı standart Supabase sunucu ortam değişkeninden okunur. Secret bulunmazsa fail-closed çalışır.
4. Supabase Cron + Vault ile her dakika yalnızca bu fonksiyona POST atacak tek bir job oluştur; URL, cron secret ve başlık Vault'tan alınır. Örnek SQL (Vault'ta `planner_function_url` ve `planner_cron_secret` değerleri önceden oluşturulmuş olmalıdır):
   ```sql
   select cron.schedule('neli-planner-publications', '* * * * *', $$
     select net.http_post(
       url := (select decrypted_secret from vault.decrypted_secrets where name='planner_function_url'),
       headers := jsonb_build_object('Content-Type','application/json','x-planner-secret',
         (select decrypted_secret from vault.decrypted_secrets where name='planner_cron_secret')),
       body := '{}'::jsonb);
   $$);
   ```
   Bu yalnızca yayın hatırlatmalarını işler; sabah/haftalık rapor otomasyonu eklemez. Aynı cihaz, yayın zamanı ve uyarı süresi için benzersiz kayıtla tekrar gönderim engellenir; geçici hata durumunda yeniden denenir ve eski teslim kayıtları temizlenir. Push en iyi çaba teslimidir, cihaz/OS ayarları gecikmeye veya engellemeye neden olabilir.
5. HTTPS dağıtımından sonra iOS 16.4+ Safari paylaş menüsünden Ana Ekrana Ekle; ana ekran uygulamasını aç, oturum aç ve Hatırlatmalar menüsünden izin ver. Test bildirimi düğmesi yerel bildirim API'sini dener; sunucu push teslimini kanıtlamaz. Test yayını oluştur, buluta senkronize et, uygulamayı kapat ve gerçek push alındığını doğrula. Tarih değişikliği, yayınlandı tiki, izin reddi, iptal ve iki cihaz davranışını kontrol et. Sunucu yalnızca senkronize edilmiş yayınları görür.
6. Deneme bittiğinde cihaz aboneliğini kapat veya gerçek yayın planına dön. Arka plan bildirimi oturum kapalıyken de genel bir mesaj verebilir (içerik başlığı gönderilmez); kapatmak için cihaz aboneliği ayrıca iptal edilir.

### V1.6 doğrulama
```sh
node test-v12.mjs
node test-v13.mjs
node test-v14.mjs
node test-v15.mjs
node test-v16.mjs
node test-push.mjs # Node 22+ TypeScript stripping
```
Otomatik testler sahte DOM/Supabase ve cihaz izin API'leri ile çalışır; üretim verilerine yazmaz. Push zaman hesabı, yayınlanmış içeriklerin dışlanması, endpoint doğrulaması ayrıca sınanır. Yerel gerçek Chromium denemesi başlatılamadı (tarayıcı binary'si yok); fiziksel iPhone, Safari, canlı Supabase RLS/cron ve gerçek Web Push teslimi doğrulanmadı. Ana dala birleştirmeden önce kullanıcı onayı gerekir. Bu sürümün varsayılan şablonları öneridir.
