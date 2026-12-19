import assert from "node:assert/strict";
import test from "node:test";
import { toResult } from "./match.ts";
import { decide, toVerdict } from "./verify.ts";

const venue = { lat: 40.98395, lng: 29.02555 };
const pages = ["https://a.test", "https://b.test"];
const match = { photo: 1, shared_details: ["yeşil karo bar", "kemerli pencere"], same_shot: false };
const run = (matches) => toResult({ matches, constraint: 95, place: 92, truth: 95, screen_or_copy: false, reason: "x" }, pages);
const stage = (matches) => decide(toVerdict(run(matches), venue, { ...venue, accuracy: 20 }));

test("iç mekan iki ayrıntıda eşleşti: ödül", () => assert.equal(stage([match]), "approved"));
test("eşleşme yok: iki kişi", () => assert.equal(stage([]), "peers"));
test("tek ortak ayrıntı yetmez", () => assert.equal(stage([{ ...match, shared_details: ["ahşap masa"] }]), "peers"));
test("aynı ayrıntı iki kez sayılmaz", () => assert.equal(stage([{ ...match, shared_details: ["Bar", " bar ", ""] }]), "peers"));
test("internetteki fotoğrafın kopyası: ret", () => assert.equal(stage([match, { ...match, photo: 2, same_shot: true }]), "rejected"));
test("olmayan fotoğraf numarası sayılmaz", () => assert.equal(stage([{ ...match, photo: 3 }, { ...match, photo: 0 }]), "peers"));
test("aynı sayfa bir kaynak sayılır", () => assert.deepEqual(toResult({ matches: [match, { ...match, photo: 2 }] }, ["https://a.test", "https://a.test"]).matching_sources, ["https://a.test"]));
