import "server-only";

import { type Hash, TransactionReceiptNotFoundError, createPublicClient, formatEther, http, keccak256, parseEther } from "viem";
import { type PrivateKeyAccount, privateKeyToAccount } from "viem/accounts";
import { activeChain, monadTransport, useLocal } from "./chain";
import { type Due, duePayouts, dropPayout, getBank, recordPayment, savePayout } from "./db";

// Ana banka: onaylanan her ödülü oyuncunun cüzdanına kendiliğinden öder.
// Ana hesap "Hesaplar" ekranından bir kez açılır ve adresine MON gönderilir. Yoksa ödemeyi görev sahibi MetaMask'tan elle yapar.

const GAS = 21_000n;
const RETRY_EVERY = 15_000;
/** Bu süre geçmeden kayıp sayılan ödeme yeniden imzalanmaz */
const LOST_AFTER = 60_000;

const url = process.env.MONAD_RPC_URL;
export const chainClient = createPublicClient({ chain: activeChain, transport: url || useLocal ? http(url || undefined) : monadTransport });

// Next her yol için modülü ayrı yükleyebilir; kuyruk tek kalsın.
type Status = { running: Promise<void> | null; again: boolean; last: number; empty: boolean };
const shared = globalThis as typeof globalThis & { geosnapBank?: Status };
const status = (shared.geosnapBank ??= { running: null, again: false, last: 0, empty: false });

/** Arayüze giden hali: anahtar içermez. */
export async function bankState() {
  const bank = await getBank();
  return { bank: bank?.address ?? null, bankEmpty: status.empty };
}

const receiptOf = (hash: Hash) =>
  chainClient.getTransactionReceipt({ hash }).catch((e: unknown) => {
    if (e instanceof TransactionReceiptNotFoundError) return null;
    throw e; // ağ hatası "ödenmedi" demek değildir
  });

async function waitFor(hash: Hash) {
  for (let i = 0; i < 20; i++) {
    const receipt = await receiptOf(hash);
    if (receipt) return receipt;
    await new Promise((r) => setTimeout(r, 700));
  }
  return null;
}

/**
 * İmzalı işlem yayınlanmadan önce veritabanına yazılır. Sunucu yarıda kapansa bile
 * aynı işlem yeniden yayınlanır, ikinci bir ödeme oluşmaz.
 */
async function pay(due: Due, account: PrivateKeyAccount): Promise<void> {
  let { raw, tx } = due;
  if (tx) {
    const receipt = await receiptOf(tx);
    if (receipt?.status === "success") return void (await recordPayment(due.id, tx));
    // Sıra numarasını başka bir işlem kullandıysa bu ödeme artık hiç gerçekleşemez.
    const lost = !receipt && Date.now() - due.signedAt > LOST_AFTER && (await chainClient.getTransactionCount({ address: account.address })) > due.nonce;
    if (receipt || lost) {
      await dropPayout(due.id, tx);
      raw = tx = null;
    }
  }
  if (!raw || !tx) {
    const value = parseEther(due.reward);
    const [balance, gasPrice, nonce] = await Promise.all([
      chainClient.getBalance({ address: account.address }),
      chainClient.getGasPrice(),
      chainClient.getTransactionCount({ address: account.address, blockTag: "pending" }),
    ]);
    const price = (gasPrice * 12n) / 10n;
    status.empty = balance < value + price * GAS;
    if (status.empty) throw new Error(`Kasada yeterli MON yok: ${formatEther(balance)}`);
    raw = await account.signTransaction({ chainId: activeChain.id, type: "legacy", to: due.to, value, gas: GAS, gasPrice: price, nonce });
    tx = keccak256(raw);
    if (!(await savePayout(due.id, { raw, tx, nonce }))) return; // başka bir süreç ödüyor
  }
  // "Zaten biliniyor" hatası da buraya düşer; sonucu zincir söyler.
  await chainClient.sendRawTransaction({ serializedTransaction: raw }).catch((e: Error) => console.error(`Ödül ${due.id} yayınlanamadı:`, e.message));
  const receipt = await waitFor(tx);
  if (receipt?.status === "success") await recordPayment(due.id, tx);
}

async function run() {
  const bank = await getBank();
  if (!bank) return;
  const account = privateKeyToAccount(bank.key);
  do {
    status.again = false;
    for (const due of await duePayouts()) {
      await pay(due, account).catch((e: unknown) => console.error(`Ödül ${due.id} ödenemedi:`, e instanceof Error ? e.message : e));
    }
    status.last = Date.now();
  } while (status.again);
}

/** Bekleyen ödülleri sırayla öder. */
export function settlePayouts(): Promise<void> {
  if (status.running) {
    status.again = true;
    return status.running;
  }
  return (status.running = run()
    .catch((e: unknown) => console.error("Ödemeler okunamadı:", e))
    .finally(() => { status.running = null; }));
}

/** Banka boşken ya da ağ koptuğunda kalan ödemeleri arada bir yeniden dener. */
export async function retryPayouts(): Promise<void> {
  if (!status.running && Date.now() - status.last > RETRY_EVERY) await settlePayouts();
}
