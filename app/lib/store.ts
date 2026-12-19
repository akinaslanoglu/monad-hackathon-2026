"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo } from "react";
import { type Claim, type GameState, type Submission, tasksOf } from "./game";
import { locateDevice, shrink } from "./photo";
import { type Task, VENUES, type Venue, targetKey } from "./venues";
import type { DemoCase } from "./verify";

export { leaderOf } from "./game";
export type { Claim, Scores, Submission } from "./game";

const KEY = ["game"];

export async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, init);
  const data = await res.json().catch(() => null);
  if (!res.ok || !data) throw new Error(data?.error ?? "Sunucuya ulaşılamadı, tekrar dene");
  return data;
}

export const json = (body: unknown): RequestInit => ({ method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

/** Ortak oyun durumu; başka telefonlardaki değişiklikler birkaç saniyede görünür. */
export const useGame = () => useQuery({ queryKey: KEY, queryFn: () => call<GameState>("/api/state"), refetchInterval: 3000 });

export function useRefreshGame() {
  const client = useQueryClient();
  return () => client.invalidateQueries({ queryKey: KEY });
}

export type Proposal = { task: Task; venue: Venue; photo: File; claim: Claim; demo: DemoCase; wallet?: string };

const EMPTY = { venues: VENUES, submissions: [], scores: {}, busy: [], live: null, demo: false, canPlay: false, canVote: false };

export function useVibeStore() {
  const { data, error } = useGame();
  const refresh = useRefreshGame();
  const { venues, submissions, scores, busy, live, demo: demoMode, canPlay, canVote } = data ?? EMPTY;
  const tasks = useMemo(() => tasksOf(venues, busy), [venues, busy]);

  const voting = useMutation({
    mutationFn: ({ id, ...body }: { id: number; yes: boolean; demo?: boolean }) => call<Submission>(`/api/submissions/${id}/votes`, json(body)),
    onSettled: refresh,
  });

  async function submit({ task, venue, photo, claim, demo, wallet }: Proposal): Promise<Submission> {
    const [image, device] = await Promise.all([shrink(photo), live && task.target.type !== "wifi" ? locateDevice() : null]);
    const form = new FormData();
    form.set("photo", image, "photo.jpg");
    if (task.target.type === "venue") {
      const { name, street, category, lat, lng, hours, about = "" } = venue;
      for (const [k, v] of Object.entries({ name, street, category, lat, lng, hours, about })) form.set(k, String(v));
      for (const [k, v] of Object.entries(venue.traits)) form.set(k, v?.value ?? "");
      for (const o of venue.outlets) form.set(`outlet${o.n}`, o.spot);
    } else {
      form.set("task", targetKey(task.venueId, task.target));
    }
    for (const [k, v] of Object.entries(claim)) form.set(k, v);
    if (device) {
      form.set("deviceLat", String(device.latitude));
      form.set("deviceLng", String(device.longitude));
      form.set("accuracy", String(device.accuracy));
    }
    if (wallet) form.set("wallet", wallet);
    if (demoMode) form.set("demo", demo);
    const sent = await call<Submission>("/api/submissions", { method: "POST", body: form });
    await refresh();
    return sent;
  }

  /** Sunum: kendi fotoğrafını elle onaylar */
  async function approve(id: number) {
    await call<Submission>(`/api/submissions/${id}/approve`, { method: "POST" });
    await refresh();
  }

  /** İşlemi sunucuya bildirir; RPC'ye geç düşebildiği için birkaç kez dener. */
  async function paid(id: number, tx: string) {
    for (let left = 4; ; left--) {
      try {
        await call<Submission>(`/api/submissions/${id}/paid`, json({ tx }));
        return refresh();
      } catch (e) {
        if (left === 0) throw e;
        await new Promise((r) => setTimeout(r, 1500));
      }
    }
  }

  return { venues, submissions, scores, tasks, live, demo: demoMode, canPlay, canVote, offline: error?.message ?? null, submit, approve: data?.manualApprove ? approve : undefined, paid, vote: voting.mutate, voting: voting.isPending, voteError: voting.error?.message ?? null };
}
