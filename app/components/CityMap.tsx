"use client";

import L from "leaflet";
import { useEffect, useMemo } from "react";
import { Circle, MapContainer, Marker, TileLayer, ZoomControl, useMap, useMapEvents } from "react-leaflet";
import { CATEGORIES } from "@/lib/categories";
import type { MyLocation } from "@/lib/location";
import { type Scores, leaderOf } from "@/lib/store";
import type { Venue } from "@/lib/venues";

export type LatLng = { lat: number; lng: number };
export type Focus = LatLng & { /** Verilmezse en az 17 */ zoom?: number };

/** Kayseri, Cumhuriyet Meydanı çevresi */
const CENTER: [number, number] = [38.7221, 35.4885];
const ME_COLOR = "#1a6fe0";

const escape = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

const isProven = (v: Venue) => !!v.wifi?.proof || v.outlets.some((o) => o.proof) || Object.values(v.shots).some((s) => s?.proof);

/** Türünün simgesini taşıyan iğne; ucu binanın üzerinde durur. */
const venueIcon = (v: Venue, on: boolean, mine: boolean) => {
  const paths = CATEGORIES[v.category].paths.map((d) => `<path d="${d}"/>`).join("");
  return L.divIcon({
    className: `venue-marker${on ? " on" : ""}${mine ? " mine" : ""}${isProven(v) ? "" : " unproven"}`,
    html: `<span class="pin"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg></span><span class="name">${escape(v.name)}</span>`,
    iconSize: [44, 52],
    iconAnchor: [22, 51],
  });
};

const DRAFT_ICON = L.divIcon({
  className: "draft-marker",
  html: '<svg viewBox="0 0 32 40" width="40" height="50" aria-hidden="true"><path d="M16 39C16 39 30 25 30 15A14 14 0 0 0 2 15C2 25 16 39 16 39Z" fill="currentColor" stroke="#fff" stroke-width="2"/><path d="M16 9V21M10 15H22" stroke="#fff" stroke-width="3" stroke-linecap="round"/></svg>',
  iconSize: [40, 50],
  iconAnchor: [20, 49],
});

const ME_ICON = L.divIcon({ className: "me-marker", html: "<span></span>", iconSize: [22, 22], iconAnchor: [11, 11] });

function Follow({ focus }: { focus: Focus | null }) {
  const map = useMap();
  useEffect(() => {
    if (!focus) return;
    const animate = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    map.flyTo([focus.lat, focus.lng], focus.zoom ?? Math.max(map.getZoom(), 17), { animate, duration: 0.6 });
  }, [focus, map]);
  useEffect(() => {
    // Uzaktan bakınca adlar üst üste biner: yalnızca simgeler kalır, ad üzerine gelince çıkar.
    const sync = () => map.getContainer().classList.toggle("far", map.getZoom() < 16);
    sync();
    map.on("zoomend", sync);
    return () => void map.off("zoomend", sync);
  }, [map]);
  useEffect(() => {
    const ro = new ResizeObserver(() => map.invalidateSize());
    ro.observe(map.getContainer());
    return () => ro.disconnect();
  }, [map]);
  return null;
}

function Picker({ onPick }: { onPick: (p: LatLng) => void }) {
  useMapEvents({ click: (e) => onPick({ lat: e.latlng.lat, lng: e.latlng.lng }) });
  return null;
}

export default function CityMap({
  venues,
  scores,
  selectedId,
  focus,
  me,
  draft,
  onSelect,
  onPick,
}: {
  venues: Venue[];
  scores: Scores;
  selectedId: string | null;
  focus: Focus | null;
  /** Kullanıcının kendi konumu */
  me: MyLocation | null;
  draft: LatLng | null;
  onSelect: (id: string) => void;
  /** Yalnızca mekan eklerken verilir: haritaya tıklamak konum seçer. */
  onPick?: (p: LatLng) => void;
}) {
  const markers = useMemo(
    () => venues.map((v) => ({ v, icon: venueIcon(v, v.id === selectedId, leaderOf(scores[v.id])?.[0] === "me") })),
    [venues, selectedId, scores],
  );
  return (
    <div className={`h-full ${onPick ? "picking" : ""}`}>
      <MapContainer center={CENTER} zoom={16} className="h-full w-full" zoomControl={false}>
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          maxZoom={19}
        />
        <ZoomControl position="bottomright" zoomInTitle="Yakınlaştır" zoomOutTitle="Uzaklaştır" />
        <Follow focus={focus} />
        {onPick && <Picker onPick={onPick} />}
        {me && (
          <>
            <Circle center={[me.lat, me.lng]} radius={me.accuracy} interactive={false} pathOptions={{ color: ME_COLOR, weight: 1, opacity: 0.5, fillColor: ME_COLOR, fillOpacity: 0.12 }} />
            <Marker position={[me.lat, me.lng]} icon={ME_ICON} interactive={false} keyboard={false} alt="Senin konumun" zIndexOffset={1500} />
          </>
        )}
        {markers.map(({ v, icon }) => (
          <Marker
            key={v.id}
            position={[v.lat, v.lng]}
            icon={icon}
            title={`${v.name}, ${CATEGORIES[v.category].label}`}
            alt={`${v.name} panelini aç`}
            zIndexOffset={v.id === selectedId ? 1000 : 0}
            eventHandlers={{ click: () => onSelect(v.id) }}
          />
        ))}
        {draft && (
          <Marker
            position={[draft.lat, draft.lng]}
            icon={DRAFT_ICON}
            title="Yeni mekanın konumu"
            alt="Yeni mekanın konumu"
            zIndexOffset={2000}
            draggable={!!onPick}
            eventHandlers={{ dragend: (e) => onPick?.((e.target as L.Marker).getLatLng()) }}
          />
        )}
      </MapContainer>
    </div>
  );
}
