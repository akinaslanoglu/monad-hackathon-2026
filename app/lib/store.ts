"use client";

import { useMemo, useReducer } from "react";
import { type SceneKind, type Target, type Task, type Venue, VENUES, openTasks, targetKey } from "./venues";
import { PEERS_NEEDED, type Stage, type Verdict, decide } from "./verify";

/** Kanıtla birlikte girilen bilgi */
export type Claim = { ssid?: string; pass?: string; text?: string };

export type Submission = {
  id: number;
  venueId: string;
  venueName: string;
  /** Haritaya eklenmek istenen mekan; onaylanınca listeye girer */
  newVenue?: Venue;
  target: Target;
  title: string;
  reward: string;
  points: number;
  by: string;
  /** Kanıtı gönderenin cüzdanı: ödül buraya gider */
  wallet?: `0x${string}`;
  /** Ödülün Monad'daki işlem hash'i */
  paidTx?: `0x${string}`;
  mine: boolean;
  photo?: string;
  scene?: SceneKind;
  claim: Claim;
  verdict: Verdict;
  stage: Stage;
  yes: number;
  no: number;
  voted: boolean;
};

export type Scores = Record<string, Record<string, number>>;

type State = {
  venues: Venue[];
  submissions: Submission[];
  /** mekan => oyuncu => puan. "me" bu kullanıcıdır. */
  scores: Scores;
};

type Action =
  | { type: "submit"; id: number; task: Task; venue: Venue; photo: string; claim: Claim; verdict: Verdict; wallet?: `0x${string}` }
  | { type: "paid"; id: number; tx: `0x${string}` }
  | { type: "vote"; id: number; yes: boolean; demo?: boolean };

const seedSubmission = (id: number, venueId: string, target: Target, by: string, yes: number, scene: SceneKind, claim: Claim = {}): Submission => {
  const venue = VENUES.find((v) => v.id === venueId)!;
  const task = openTasks(venue).find((t) => targetKey(venueId, t.target) === targetKey(venueId, target))!;
  return {
    ...task, venueName: venue.name, id, by, mine: false, scene, claim, yes, no: 0, voted: false, stage: "peers",
    verdict: { constraint: 93, place: 92, truth: 90, webRefs: venue.webRefs, score: 91 },
  };
};

const initial: State = {
  venues: VENUES,
  submissions: [
    seedSubmission(1, "mola", { type: "outlet", n: 3 }, "0x4f1c…a20e", 1, "window"),
    seedSubmission(2, "yokus", { type: "outlet", n: 2 }, "0x91bd…7c34", 0, "window"),
  ],
  scores: {
    defter: { "0x4f1c…a20e": 9 },
    rihtim: { "0x91bd…7c34": 4 },
    mola: { "0x4f1c…a20e": 6, "0x91bd…7c34": 2 },
  },
};

/** Onaylanan kanıtı mekana işler. */
function applyToVenue(v: Venue, s: Submission): Venue {
  const proof = s.verdict.webRefs > 0 && s.yes < PEERS_NEEDED ? "ai" : "peers";
  // Mekanı ekleyen fotoğraf zaten tabelayı ve girişi gösterir.
  if (s.target.type === "venue") {
    return { ...v, webRefs: s.verdict.webRefs, shots: { ...v.shots, entrance: { proof, photo: s.photo } } };
  }
  const t = s.target;
  if (t.type === "wifi") return { ...v, wifi: { ssid: s.claim.ssid ?? "", pass: s.claim.pass ?? "", proof } };
  if (t.type === "trait") return { ...v, traits: { ...v.traits, [t.key]: { value: s.claim.text ?? "", proof } } };
  if (t.type === "shot") return { ...v, shots: { ...v.shots, [t.key]: { proof, photo: s.photo } } };
  if (!v.outlets.some((o) => o.n === t.n)) {
    return { ...v, outlets: [...v.outlets, { n: t.n, spot: s.claim.text ?? "", proof, photo: s.photo }] };
  }
  return { ...v, outlets: v.outlets.map((o) => (o.n === t.n ? { ...o, proof, photo: s.photo } : o)) };
}

function settle(state: State, s: Submission): State {
  const submissions = state.submissions.some((x) => x.id === s.id)
    ? state.submissions.map((x) => (x.id === s.id ? s : x))
    : [s, ...state.submissions];
  if (s.stage !== "approved") return { ...state, submissions };
  const venueScores = state.scores[s.venueId];
  const who = s.mine ? "me" : s.by;
  return {
    submissions,
    venues: s.newVenue
      ? [applyToVenue(s.newVenue, s), ...state.venues]
      : state.venues.map((v) => (v.id === s.venueId ? applyToVenue(v, s) : v)),
    scores: { ...state.scores, [s.venueId]: { ...venueScores, [who]: (venueScores?.[who] ?? 0) + s.points } },
  };
}

function reducer(state: State, a: Action): State {
  if (a.type === "submit") {
    return settle(state, {
      ...a.task, venueName: a.venue.name, newVenue: a.task.target.type === "venue" ? a.venue : undefined, id: a.id, by: "Sen", wallet: a.wallet, mine: true, photo: a.photo, claim: a.claim,
      verdict: a.verdict, stage: decide(a.verdict), yes: 0, no: 0, voted: false,
    });
  }
  if (a.type === "paid") {
    return { ...state, submissions: state.submissions.map((x) => (x.id === a.id ? { ...x, paidTx: a.tx } : x)) };
  }
  const s = state.submissions.find((x) => x.id === a.id);
  // Kendi kanıtına oy verilemez, aynı kişi iki kez oylayamaz.
  if (!s || s.stage !== "peers" || (!a.demo && (s.mine || s.voted))) return state;
  const yes = s.yes + (a.yes ? 1 : 0);
  const no = s.no + (a.yes ? 0 : 1);
  const stage: Stage = yes >= PEERS_NEEDED ? "approved" : no >= PEERS_NEEDED ? "rejected" : "peers";
  return settle(state, { ...s, yes, no, stage, voted: s.voted || !a.demo });
}

export function useVibeStore() {
  const [state, dispatch] = useReducer(reducer, initial);
  const tasks = useMemo(() => {
    const busy = new Set(state.submissions.filter((s) => s.stage === "peers").map((s) => targetKey(s.venueId, s.target)));
    return state.venues.flatMap(openTasks).filter((t) => !busy.has(targetKey(t.venueId, t.target)));
  }, [state]);
  return { ...state, tasks, dispatch };
}

export const leaderOf = (venueScores: Record<string, number> | undefined) =>
  Object.entries(venueScores ?? {}).sort((a, b) => b[1] - a[1])[0] as [string, number] | undefined;
