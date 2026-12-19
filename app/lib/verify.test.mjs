import assert from "node:assert/strict";
import test from "node:test";
import { decide, toVerdict } from "./verify.ts";

const venue = { lat: 40.98395, lng: 29.02555 };
const here = { ...venue, accuracy: 20 };
const good = { constraint: 95, place: 90, truth: 95, screen_or_copy: false, matching_sources: ["https://ornek.test"], reason: "" };
const stage = (raw, device = here) => decide(toVerdict({ ...good, ...raw }, venue, device));

test("iyi fotoğraf, kaynak ve yakın konum: ödül", () => assert.equal(stage({}), "approved"));
test("internette örtüşen kaynak yok: iki kişi", () => assert.equal(stage({ matching_sources: [] }), "peers"));
test("konum izni yok: iki kişi", () => assert.equal(stage({}, null), "peers"));
test("skor eşiğin altında: iki kişi", () => assert.equal(stage({ truth: 60 }), "peers"));
test("ekrandan çekilmiş: puan yüksek olsa da ret", () => assert.equal(stage({ screen_or_copy: true }), "rejected"));
test("cihaz uzakta: ret", () => assert.equal(stage({}, { lat: 41.0, lng: 29.02555, accuracy: 20 }), "rejected"));
test("kaba konum: kendiliğinden ödenmez, iki kişiye gider", () => assert.equal(stage({}, { lat: 41.0, lng: 29.02555, accuracy: 1e6 }), "peers"));
test("karede başka mekan var: yakın olmak kurtarmaz", () => assert.equal(stage({ place: 15 }), "rejected"));
test("eksik puan sıfır sayılır", () => assert.equal(stage({ truth: undefined }), "rejected"));

test("aiApproves: eşleşme aranmaz, ama konum, skor ve ret kuralları aynı kalır", () => {
  const ai = (raw, device = here) => decide(toVerdict({ ...good, matching_sources: [], ...raw }, venue, device), true);
  assert.equal(ai({}), "approved");
  assert.equal(ai({}, null), "peers");
  assert.equal(ai({ truth: 60 }), "peers");
  assert.equal(ai({ screen_or_copy: true }), "rejected");
});
