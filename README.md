# GeoSnap 📍💰

**Şehrin canlı, zincir üstü katmanı. Monad üzerinde.**

- **Vibe pin'leri:** Bulunduğun kafeye anlık durum bırak (🔌 priz var, 🔥 kalabalık, ☕ kahve efsane). Pin'ler 3 saatte solar. Faydalı pin'e tek tıkla mikro-bahşiş at; para doğrudan pin sahibine gider.
- **Geo-bounty:** Haritaya ödüllü görev bırak ("Salonda boş priz var mı? Foto at"). Ödül kontratta kilitlenir (escrow).

## Güven modeli

Blockchain fiziksel dünyayı göremez (oracle problemi). Sahte kanıtı imkânsız yapmıyoruz, pahalı ve görünür yapıyoruz:

| Mekanizma | Ne işe yarar |
|---|---|
| **QR check-in** | Mekândaki QR bir imza anahtarı taşır. Uygulama `(kontrat, chainId, bountyId, çözücü)` mesajını bununla imzalar; kontrat doğrular. İmza çözücüye bağlı, başkası kullanamaz. |
| **Bölünmüş ödeme** | Kanıt gelince payın bir kısmı (ör. %30) anında, kalanı onayda ödenir. |
| **İtiraz süresi** | Görev veren süre içinde reddedebilir (kalan pay ona döner). Reddetmezse kalan pay herkes tarafından serbest bırakılabilir: görev veren parayı rehin tutamaz. |
| **Birden fazla onaylayıcı** | Bir bounty'yi N kişi bağımsız onaylar, ödül N'e bölünür. |
| **Zincir üstü itibar** | Alınan bahşiş, onaylanan/reddedilen görev sayısı herkese açık. |
| **Hâlâ doğru 👍** | Pin'leri başkaları onaylayarak güvenilirliğini artırır. |

**Gelecek:** dinamik (dönen) QR, hakem/DAO ile anlaşmazlık çözümü, çözücü teminatı (stake).

## Yapı

```
contracts/   Hardhat 3 + Solidity (ProofOfVibe.sol + Solidity testleri)
app/         Next.js + wagmi/viem + Leaflet (OpenStreetMap)
```

## Hızlı başlangıç (yerel, cüzdan parası gerekmez)

```bash
# 1) Kontratlar
cd contracts && npm install
npm test                                   # 12 Solidity testi
npx hardhat node                           # ayrı terminalde açık kalsın
npx hardhat ignition deploy ignition/modules/ProofOfVibe.ts --network localhost
POV_ADDRESS=<adres> npx hardhat run scripts/seed.ts --network localhost

# 2) Frontend
cd ../app && npm install
cp .env.example .env.local                 # NEXT_PUBLIC_POV_ADDRESS=<adres>, NEXT_PUBLIC_CHAIN=local
npm run dev                                # http://localhost:3000
```

MetaMask'a Hardhat ağını (RPC `http://127.0.0.1:8545`, chain ID 31337) ve `npx hardhat node` çıktısındaki test hesaplarından birini ekleyin.

## Monad testnet'e deploy

1. Deploy için **ayrı bir test cüzdanı** açın (ana cüzdanınızı kullanmayın).
2. [Faucet](https://faucet.monad.xyz)'ten test MON alın.
3. Private key'i Hardhat keystore'a kaydedin (repoya asla girmez):
   ```bash
   cd contracts
   npx hardhat keystore set MONAD_PRIVATE_KEY
   ```
4. Deploy ve örnek veri:
   ```bash
   npm run deploy
   SEED_LAT=<salon enlemi> SEED_LNG=<salon boylamı> npm run seed
   ```
   `seed` bir mekân kaydeder ve QR içeriğini `contracts/venue-qr.txt` dosyasına yazar (git'e girmez). Bu metni QR'a çevirip salona asın.
5. `app/.env.local` içinde `NEXT_PUBLIC_POV_ADDRESS`'i yeni adresle güncelleyin, `NEXT_PUBLIC_CHAIN`'i boş bırakın.

Ağ: Monad Testnet, chain ID `10143`, RPC `https://testnet-rpc.monad.xyz`.

Kontratı değiştirirseniz: `cd contracts && npm run abi` (ABI'yi `app/lib/abi.ts`'e kopyalar).

## Arayüz

- `/` Yeni arayüz: mekanlar, mekan ekleme, görevler, iki aşamalı doğrulama, hakimiyet. Gönderimler, oylar ve puanlar ortak veritabanındadır; başlangıç mekanları örnektir.
- `/zincir` Kontrata bağlı ilk sürüm (pin, bahşiş, bounty). Aşağıdaki demo akışı bu sayfada.

### Yapay zeka doğrulaması

Fotoğrafı `POST /api/submissions` inceler. Skoru ve ödül kararını kod hesaplar (`app/lib/verify.ts`).

- **Gemini (önerilen):** Brave görsel araması mekanın internetteki fotoğraflarını bulur (`app/lib/references.ts`), Gemini oyuncunun fotoğrafıyla karşılaştırır (`app/lib/gemini.ts`). En az iki sabit ayrıntı tutarsa eşleşme sayılır. İnternetteki fotoğrafın kopyası reddedilir. Eşleşme yoksa iki kişi onaylar. Brave anahtarı olmadan da çalışır: alakasız fotoğrafları Gemini reddeder, uygun olanlar iki kişiye gider.
- **Claude:** Gemini anahtarı yoksa çalışır; mekan hakkında web'de yazılanlara bakar (`app/lib/vlm.ts`).

Açmak için `app/.env.local` dosyasına `GEMINI_API_KEY` ve `BRAVE_SEARCH_API_KEY` (ya da `ANTHROPIC_API_KEY`) ekleyip sunucuyu yeniden başlatın. Anahtarlar yalnızca sunucuda kalır; adlarının başına `NEXT_PUBLIC_` koymayın. Anahtar yoksa fotoğraf incelenmez, kararı iki kişi verir. Sunumda sonucu elle seçmek için `DEMO_MODE=1` girin. Telefonda konum için HTTPS gerekir.

### Hesaplar ve ödeme

Onaylanan ödülü sunucu, ana hesaptan kullanıcının cüzdanına kendiliğinden gönderir (`app/lib/bank.ts`).

1. `.env.local` dosyasına `ALLOW_GUESTS=1` yazın. **Hesaplar** ekranında kullanıcının cüzdan adresini yapıştırın; MetaMask'a bağlanmak gerekmez.
2. `/isletme` ekranındaki **Ödül kasası** adresine Monad Testnet'te 30 test MON gönderin. Kullanıcı ekranlarında yalnızca bekleyen ödül tutarı görünür.
3. `AI_APPROVES=1` ise yapay zekanın 85 ve üstü verdiği fotoğraf hemen ödenir, yoksa iki kişi onaylar.

Ana hesabın anahtarı veritabanındadır (`app/data`). Bu klasörü silerseniz içindeki MON'a ulaşılamaz; yalnızca test MON koyun ve dosyayı paylaşmayın. Ana hesap yoksa ödemeyi görev sahibi MetaMask'tan elle yapar.

### Sunum onayı, kapak ve indirimler

- `MANUAL_APPROVE=1` ise gönderen, reddedilen ya da bekleyen fotoğrafını "Sunum için elle onayla" düğmesiyle onaylar. Kayıtta ve ekranda elle onaylandığı yazar, ödül gerçekten ödenir. Gerçek kullanıcılara açmayın.
- Kapak görseli işletme ekranından yüklenir; görev fotoğrafları kapağa değil "Fotoğraflar" bölümüne gider.
- Onaylanan fotoğrafların puanı her mekanın indiriminde geçer. Müşteri "Kod al" der, işletme kodu `/isletme` ekranında bir kez kullanır.
- Wi-Fi bilgisini yapay zeka incelemez ve elle onaylanamaz: iki farklı cüzdan onaylayınca ödül çıkar.
- İşletme ekranı `/isletme` adresindedir, kullanıcı ekranlarında görünmez. Girişi henüz yoktur: yalnızca `ALLOW_GUESTS=1` iken, herkese açıktır.

Tablolar: `covers`, `offers`, `coupons`, `users` (kullanıcılar), `submissions` (fotoğraflar ve eklenen işletmeler), `votes`, `payouts` (imzalanan ödemeler), `bank` (ana hesap).

### Ortak veritabanı

Varsayılan olarak `app/data/geosnap.db` dosyası kullanılır, kurulum gerekmez. Uygulama tek bilgisayarda çalışıp telefonlar ona bağlanıyorsa bu yeterlidir. Vercel gibi dosyası kalıcı olmayan yerlerde [Turso](https://turso.tech) veritabanı açıp `DATABASE_URL` ve `DATABASE_AUTH_TOKEN` girin. Sıfırlamak için sunucuyu durdurup `app/data` klasörünü silin.

Oy ve gönderim, imzayla doğrulanan cüzdana bağlıdır. Yapay zeka anahtarı yokken misafirler de oynayabilir (`ALLOW_GUESTS`).

Uçtan uca test: `npm run build && npm run test:api`.

## Demo akışı

1. Harita açık: salondaki pin'ler canlı.
2. Jüri üyesi "Salonda boş priz var mı?" bounty'si açar: 0.05 MON, 2 onaylayıcı, %30 peşin.
3. Takımdan biri QR'ı okutup kanıt gönderir: peşin pay **anında** cüzdanında.
4. Jüri prize bakar, "Onayla" der: kalan pay geçer. Onay süresi ekranda görünür (Monad hızı).
