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
    navigator.geolocation.getCurrentPosition((p) => done(p.coords), () => done(null), { enableHighAccuracy: true, timeout: 10_000 });
  });
