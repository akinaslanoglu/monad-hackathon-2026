"use client";

import { useEffect, useRef, useState } from "react";

/** Kullanıcının konumu; `accuracy` metre cinsinden hata payıdır. */
export type MyLocation = { lat: number; lng: number; accuracy: number };

const OPTIONS: PositionOptions = { enableHighAccuracy: true, timeout: 15_000 };
const read = ({ coords }: GeolocationPosition): MyLocation => ({ lat: coords.latitude, lng: coords.longitude, accuracy: coords.accuracy });

/** Konum izni verildiyse noktayı canlı tutar. İzni yalnızca `locate` ister, sayfa açılışında sorulmaz. */
export function useMyLocation() {
  const [me, setMe] = useState<MyLocation | null>(null);
  const [failed, setFailed] = useState(false);
  const watch = useRef<number | null>(null);

  function track() {
    watch.current ??= navigator.geolocation.watchPosition((p) => setMe(read(p)), undefined, OPTIONS);
  }

  useEffect(() => {
    let open = true;
    navigator.permissions
      ?.query({ name: "geolocation" })
      .then((p) => {
        if (open && p.state === "granted") track();
      })
      .catch(() => {});
    return () => {
      open = false;
      if (watch.current !== null) navigator.geolocation.clearWatch(watch.current);
      watch.current = null;
    };
  }, []);

  function locate(then: (p: MyLocation) => void) {
    if (!navigator.geolocation) return setFailed(true);
    navigator.geolocation.getCurrentPosition(
      (p) => {
        const here = read(p);
        setFailed(false);
        setMe(here);
        track();
        then(here);
      },
      () => setFailed(true),
      OPTIONS,
    );
  }

  return { me, failed, locate };
}
