// Demo verisi: bir mekân (QR anahtarıyla) + birkaç vibe pin'i + bir bounty.
// Kullanım: SEED_LAT=41.0151 SEED_LNG=28.9795 npm run seed
import { readFileSync, writeFileSync } from "node:fs";
import { network } from "hardhat";
import QRCode from "qrcode";
import { parseEther } from "viem";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";

// Adres: POV_ADDRESS ortam değişkeni, yoksa Monad testnet ignition çıktısı.
const address = (process.env.POV_ADDRESS ??
  JSON.parse(readFileSync("ignition/deployments/chain-10143/deployed_addresses.json", "utf8"))[
    "ProofOfVibeModule#ProofOfVibe"
  ]) as `0x${string}`;

const lat = Number(process.env.SEED_LAT ?? "41.0151");
const lng = Number(process.env.SEED_LNG ?? "28.9795");
const e6 = (x: number) => Math.round(x * 1e6);

const { viem } = await network.connect();
const pov = await viem.getContractAt("ProofOfVibe", address);
const publicClient = await viem.getPublicClient();
const wait = (hash: `0x${string}`) => publicClient.waitForTransactionReceipt({ hash });

// Mekân QR anahtarı: bunu QR koda çevirip mekâna asın. Repoya koymayın.
const venueKey = generatePrivateKey();
const venueSigner = privateKeyToAccount(venueKey).address;
await wait(await pov.write.registerVenue(["Hackathon Salonu", e6(lat), e6(lng), venueSigner]));
const venueId = Number(await pov.read.venueCount()) - 1;
const qrText = `pov-venue:${venueId}:${venueKey}`;
writeFileSync("venue-qr.txt", `${qrText}\n`);
await QRCode.toFile("venue-qr.png", qrText, { width: 800, margin: 2 });
console.log(`Mekân #${venueId} kaydedildi. QR: venue-qr.png (yazdırıp salona asın), metni: venue-qr.txt`);

// tags: 1=priz 2=kalabalık 4=sessiz 8=wifi 16=kahve
const pins: [number, number, number, string, string][] = [
  [0.0004, 0.0003, 1 | 8, "Hackathon Salonu", "Arka masalarda boş priz var"],
  [-0.0012, 0.0021, 2 | 16, "Köşe Kahvecisi", "Kahve efsane ama çok kalabalık"],
  [0.0019, -0.0015, 4 | 8, "Kütüphane Kafe", "Sessiz, wifi hızlı"],
  [-0.0025, -0.0008, 1 | 4, "Bahçe Cafe", "Pencere kenarında 2 priz boş"],
];
for (const [dLat, dLng, tags, name, note] of pins) {
  await wait(await pov.write.createPin([0, e6(lat + dLat), e6(lng + dLng), tags, name, note]));
}
console.log(`${pins.length} pin eklendi.`);

await wait(
  await pov.write.createBounty(
    [venueId, e6(lat), e6(lng), "Salonda boş priz var mı? Fotoğrafını at", 2, 3000, 3n * 3600n],
    { value: parseEther("0.02") },
  ),
);
console.log("Örnek bounty eklendi (0.02 MON, 2 onaylayıcı, %30 peşin).");
