// Yalnızca tarayıcıda çalışır.

/** Telefon fotoğrafını küçültür; yükleme hızlanır, sunucu sınırına takılmaz. */
export async function shrink(photo: File): Promise<Blob> {
  const bitmap = await createImageBitmap(photo).catch(() => {
    throw new Error("Bu dosya fotoğraf olarak açılamadı");
  });
  const k = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * k);
  canvas.height = Math.round(bitmap.height * k);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", 0.88));
  if (!blob) throw new Error("Fotoğraf hazırlanamadı");
  return blob;
}

/** İzin verilmezse null döner. */
export const locateDevice = () =>
  new Promise<GeolocationCoordinates | null>((done) => {
    if (!navigator.geolocation) return done(null);
    const ok = (p: GeolocationPosition) => done(p.coords);
    // Bilgisayarda GPS yoktur: hassas konum gelmezse ağdan bulunan kaba konum denenir.
    navigator.geolocation.getCurrentPosition(ok, (e) => {
      if (e.code === e.PERMISSION_DENIED) return done(null);
      navigator.geolocation.getCurrentPosition(ok, () => done(null), { timeout: 8_000, maximumAge: 300_000 });
    }, { enableHighAccuracy: true, timeout: 8_000, maximumAge: 60_000 });
  });
