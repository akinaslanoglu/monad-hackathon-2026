"use client";

import L from "leaflet";
import { useEffect } from "react";
import { MapContainer, Marker, TileLayer, Tooltip, useMap, useMapEvents } from "react-leaflet";
import { type Bounty, type Pin, type Venue, useNow } from "@/lib/hooks";
import { PIN_TTL_SEC, fromE6, tagEmojis } from "@/lib/vibe";
import { formatEther } from "viem";

export type Selection = { kind: "pin" | "bounty"; id: number } | null;
export type LatLng = { lat: number; lng: number };

const segmenter = new Intl.Segmenter();
const icon = (emoji: string, opacity = 1) => {
  const w = 28 * [...segmenter.segment(emoji)].length;
  return L.divIcon({
    className: "emoji-marker",
    html: `<span style="opacity:${opacity}">${emoji}</span>`,
    iconSize: [w, 30],
    iconAnchor: [w / 2, 15],
  });
};

function ClickHandler({ onPick }: { onPick: (p: LatLng) => void }) {
  useMapEvents({ click: (e) => onPick({ lat: e.latlng.lat, lng: e.latlng.lng }) });
  return null;
}

function FlyTo({ center }: { center: LatLng | null }) {
  const map = useMap();
  useEffect(() => {
    if (center) map.flyTo([center.lat, center.lng], Math.max(map.getZoom(), 16));
  }, [center, map]);
  return null;
}

export default function VibeMap(props: {
  pins: readonly Pin[];
  bounties: readonly Bounty[];
  venues: readonly Venue[];
  draft: LatLng | null;
  center: LatLng | null;
  onPick: (p: LatLng) => void;
  onSelect: (s: Selection) => void;
}) {
  const now = useNow();
  const first = props.pins[0] ?? props.venues[1];
  const start: [number, number] = first ? [fromE6(first.lat), fromE6(first.lng)] : [41.0151, 28.9795];

  return (
    <MapContainer center={start} zoom={16} className="h-full w-full" zoomControl={false}>
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <ClickHandler onPick={props.onPick} />
      <FlyTo center={props.center} />

      {props.venues.map((v, i) =>
        i === 0 ? null : (
          <Marker key={`v${i}`} position={[fromE6(v.lat), fromE6(v.lng)]} icon={icon("🏠", 0.9)}>
            <Tooltip>Mekân #{i}: {v.name} (QR check-in)</Tooltip>
          </Marker>
        ),
      )}

      {props.pins.map((p, i) => {
        const age = now - Number(p.createdAt);
        if (age > PIN_TTL_SEC) return null; // solmuş pin
        const opacity = Math.max(0.35, 1 - age / PIN_TTL_SEC);
        return (
          <Marker
            key={`p${i}`}
            position={[fromE6(p.lat), fromE6(p.lng)]}
            icon={icon(tagEmojis(p.tags), opacity)}
            eventHandlers={{ click: () => props.onSelect({ kind: "pin", id: i }) }}
          >
            <Tooltip>
              {p.venueName}: {p.note}
            </Tooltip>
          </Marker>
        );
      })}

      {props.bounties.map((b, i) => {
        const open = now < Number(b.expiresAt) && b.submissionCount < b.maxSolvers;
        return (
          <Marker
            key={`b${i}`}
            position={[fromE6(b.lat), fromE6(b.lng)]}
            icon={icon("💰", open ? 1 : 0.4)}
            eventHandlers={{ click: () => props.onSelect({ kind: "bounty", id: i }) }}
          >
            <Tooltip>
              {formatEther(b.reward)} MON: {b.description}
            </Tooltip>
          </Marker>
        );
      })}

      {props.draft && <Marker position={[props.draft.lat, props.draft.lng]} icon={icon("📌")} />}
    </MapContainer>
  );
}
