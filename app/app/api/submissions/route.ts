import { createHash } from "node:crypto";
import { after } from "next/server";
import { isAddress } from "viem";
import { settlePayouts } from "@/lib/bank";
import { CATEGORIES, type Category } from "@/lib/categories";
import { busyKeys, finish, getSubmission, listSubmissions, release, reserve } from "@/lib/db";
import { type Claim, replay, tasksOf, toView } from "@/lib/game";
import { MAX_IMAGE_BYTES, imageTypeOf } from "@/lib/image";
import { canPlay, fail, isWallet, random, readSession } from "@/lib/session";
import { MAX_OUTLETS, type Target, type Task, type Venue, newVenue, targetKey, venueTask } from "@/lib/venues";
import { type DemoCase, BY_PEOPLE, type DeviceLocation, UNCHECKED, type Verdict, decide, inspectDemo, toVerdict } from "@/lib/verify";
import { type Subject, demoMode, judgePhoto, vlmEnabled } from "@/lib/vlm";

export const maxDuration = 180;

const REFUSED = {
  "same-photo": [409, "Bu fotoğraf daha önce gönderildi"],
  taken: [409, "Bu görevi az önce başka biri aldı"],
  "player-limit": [429, "Bir saatte çok fazla fotoğraf gönderdin, biraz bekle"],
  "total-limit": [429, "Şu an çok yoğun, biraz sonra tekrar dene"],
} as const;

/** Formdan okur: metinler kırpılır, sayılar doğrulanır. */
function reader(form: FormData) {
  const text = (key: string, max: number) => {
    const v = form.get(key);
    return typeof v === "string" ? v.trim().slice(0, max) : "";
  };
  const num = (key: string) => {
    const v = text(key, 40);
    return v !== "" && Number.isFinite(Number(v)) ? Number(v) : null;
  };
  return { text, num };
}

/** Fotoğraf mekanın hangi görüntüleriyle karşılaştırılmalı? */
function viewOf(t: Target): Subject["view"] {
  if (t.type === "venue" || (t.type === "shot" && t.key === "entrance")) return "outside";
  return t.type === "shot" && t.key === "menu" ? "menu" : "inside";
}

type Found = { venue: Venue; task: Task; isNew: boolean };

/** Görevi, ödülü ve mekanı sunucu bulur; tarayıcının söylediğine güvenilmez. */
async function findTask({ text, num }: ReturnType<typeof reader>, player: string): Promise<Found | null> {
  const key = text("task", 200);
  if (key) {
    const [rows, busy] = await Promise.all([listSubmissions(player), busyKeys()]);
    const { venues } = replay(rows, player);
    const task = tasksOf(venues, busy).find((t) => targetKey(t.venueId, t.target) === key);
    return task ? { task, venue: venues.find((v) => v.id === task.venueId)!, isNew: false } : null;
  }
  const lat = num("lat");
  const lng = num("lng");
  const name = text("name", 80);
  const category = text("category", 40);
  if (!name || lat === null || lng === null || Math.abs(lat) > 90 || Math.abs(lng) > 180 || !Object.hasOwn(CATEGORIES, category)) return null;
  const hours = text("hours", 20);
  const draft = {
    name, street: text("street", 120), category: category as Category, lat, lng, about: text("about", 160),
    hours: /^\d\d\.\d\d – \d\d\.\d\d$/.test(hours) ? hours : "",
    traits: { noise: text("noise", 40), laptop: text("laptop", 40), seats: text("seats", 40) },
    outlets: Array.from({ length: MAX_OUTLETS }, (_, i) => text(`outlet${i + 1}`, 60)).filter(Boolean),
  };
  const venue = { ...newVenue(draft), id: `v${random(8)}` };
  return { venue, task: venueTask(venue), isNew: true };
}

export async function POST(request: Request) {
  const session = await readSession();
  if (!session || !canPlay(session.player)) return fail(401, "Fotoğraf göndermek için cüzdanını bağla ve doğrula");
  const { player } = session;
  if (Number(request.headers.get("content-length")) > MAX_IMAGE_BYTES + 10_000) return fail(413, "Fotoğraf çok büyük");

  const form = await request.formData().catch(() => null);
  const file = form?.get("photo");
  if (!form || !(file instanceof File)) return fail(400, "Fotoğraf eksik");
  if (file.size > MAX_IMAGE_BYTES) return fail(413, "Fotoğraf çok büyük");
  const bytes = Buffer.from(await file.arrayBuffer());
  const type = imageTypeOf(bytes);
  if (!type) return fail(400, "Bu dosya fotoğraf değil, JPG veya PNG seç");

  const input = reader(form);
  const found = await findTask(input, player);
  if (!found) return fail(409, "Bu görev artık açık değil ya da mekan bilgisi eksik");
  const { venue, task, isNew } = found;
  const { target } = task;

  const claim: Claim = {};
  for (const [key, max] of [["ssid", 60], ["pass", 80], ["text", 60]] as const) {
    const v = input.text(key, max);
    if (v) claim[key] = v;
  }
  const newOutlet = target.type === "outlet" && !venue.outlets.some((o) => o.n === target.n);
  if (target.type === "wifi" && !(claim.ssid && claim.pass)) return fail(400, "Ağ adı ve şifreyi yaz");
  if ((target.type === "trait" || newOutlet) && !claim.text) return fail(400, "Bilgiyi yaz");

  // Sunum: ALLOW_SAME_PHOTO=1 iken özete rastgele ek katılır, aynı fotoğraf yeniden gönderilebilir.
  const salt = process.env.ALLOW_SAME_PHOTO === "1" ? random(8) : "";
  const hash = createHash("sha256").update(bytes).update(salt).digest("hex");
  const slot = await reserve(targetKey(venue.id, target), player, hash);
  if ("refused" in slot) {
    const [status, message] = REFUSED[slot.refused];
    return fail(status, message);
  }

  try {
    let verdict: Verdict;
    if (target.type === "wifi") {
      verdict = BY_PEOPLE;
    } else if (vlmEnabled()) {
      const lat = input.num("deviceLat");
      const lng = input.num("deviceLng");
      const device: DeviceLocation | null = lat === null || lng === null ? null : { lat, lng, accuracy: input.num("accuracy") ?? 0 };
      const raw = await judgePhoto(
        { base64: bytes.toString("base64"), mediaType: type },
        {
          name: venue.name, street: venue.street, lat: venue.lat, lng: venue.lng, brief: task.brief,
          claim: Object.entries(claim).map(([k, v]) => `${k}: ${v}`).join(", "),
          view: viewOf(target),
        },
      );
      verdict = toVerdict(raw, venue, device);
    } else if (demoMode()) {
      // Yeni mekanın internet izi bilinmiyor; demoda örnek sayı kullanılır.
      verdict = inspectDemo(bytes.length, isNew ? 12 : venue.webRefs, input.text("demo", 20) as DemoCase);
    } else {
      verdict = UNCHECKED;
    }
    const { title, reward, points } = task;
    // Doğrulanmış cüzdan varsa ödül yalnızca ona gider; misafir bağlı cüzdanının adresini bildirir.
    const wallet = isWallet(player) ? player : input.text("wallet", 42);
    await finish(
      slot.id,
      decide(verdict, process.env.AI_APPROVES === "1"),
      { venueId: venue.id, venueName: venue.name, newVenue: isNew ? venue : undefined, target, title, reward, points, claim, verdict, wallet: isAddress(wallet) ? wallet : undefined },
      { hash, type, bytes },
    );
  } catch (e) {
    console.error("Fotoğraf incelenemedi:", e);
    await release(slot.id);
    return fail(502, "İnceleme tamamlanamadı, tekrar dene");
  }
  after(settlePayouts);
  return Response.json(toView((await getSubmission(slot.id, player))!, player), { status: 201 });
}
