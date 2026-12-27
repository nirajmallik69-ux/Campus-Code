import test from "node:test";
import assert from "node:assert/strict";
import { dailyChallenge, goalProgress, questions, pool, progress, recordAnswer, practiceKey, levels, topics } from "../src/components/mentorPractice.js";

test("quiz and interview banks are distinct and complete before replay", () => {
  const prompts = new Set();
  for (const topic of topics) for (const level of levels) for (const mode of ["Quiz", "Mock interview"]) {
    const items = pool(topic, level, mode);
    assert.equal(items.length, mode === "Quiz" ? 39 : 6);
    const key = practiceKey("student", topic, level, mode);
    for (let i = 0; i < items.length; i += 3) {
      const round = questions(topic, level, mode, progress(key));
      assert.equal(round.length, 3);
      assert.equal(new Set(round.map(x => x.family)).size, 3);
      for (const item of round) {
        assert.equal(new Set(item.options).size, 3, item.prompt);
        assert.ok(item.options.includes(item.correct) && item.options.every(Boolean));
        assert.ok(item.explanation.length > 20);
        assert.ok(!prompts.has(item.prompt), item.prompt);
        prompts.add(item.prompt);
        recordAnswer(key, item, item.correct);
      }
    }
    const replay = questions(topic, level, mode, progress(key));
    assert.equal(new Set(replay.map(x => x.id)).size, 3);
    assert.ok(replay.every(x => !progress(key).seen.slice(-3).includes(x.id)));
  }
  assert.equal(prompts.size, 675);
});

test("a partial attempt persists, returns for spaced review and clears after correction", () => {
  const key = practiceKey("other", "DSA", "Hard", "Quiz");
  const next = () => questions("DSA", "Hard", "Quiz", progress(key));
  const missed = next()[0];
  recordAnswer(key, missed, "wrong");
  for (const args of [["a", "DSA", "Hard", "Quiz"], ["other", "DSA", "Hard", "Mock interview"], ["other", "DBMS", "Hard", "Quiz"]]) {
    assert.deepEqual(progress(practiceKey(...args)).seen, []);
  }
  for (let i = 0; i < 5; i++) {
    const item = next()[0];
    assert.notEqual(item.id, missed.id);
    recordAnswer(key, item, item.correct);
  }
  const review = next()[0];
  assert.ok(review.review && review.id === missed.id);
  recordAnswer(key, review, review.correct);
  assert.deepEqual(progress(key).missed, []);
});

test("365 days per difficulty span leap day without duplicate challenge links", () => {
  const urls = new Set();
  let outlines = 0;
  const day = d => new Date(Date.UTC(2028, 0, 1 + d)).toISOString().slice(0, 10);
  for (const level of levels) {
    for (let d = 0; d < 365; d++) {
      const item = dailyChallenge(day(d), level);
      assert.match(item.url, /^https:\/\/leetcode\.com\/problems\/[a-z0-9-]+\/$/);
      assert.ok(item.name && item.hint && item.topic, item.name);
      if (item.solution) outlines++;
      assert.equal(item.name.toLowerCase().replace(/[^a-z0-9]/g, ""), item.url.split("/")[4].replaceAll("-", ""));
      urls.add(item.url);
    }
    assert.deepEqual(dailyChallenge(day(0), level), dailyChallenge(day(365), level));
  }
  assert.equal(urls.size, 1095);
  assert.equal(outlines, 21);
});

test("goal progress is bounded, follows ranking direction and expires monthly targets", () => {
  const report = { day: "2026-12-27", campusRank: 15, points: 80 };
  const rank = { kind: "rank", target: 10, base: 20 };
  assert.equal(goalProgress(rank, report).percent, 50);
  assert.equal(goalProgress(rank, { ...report, campusRank: 4 }).remaining, 0);
  assert.equal(goalProgress(rank, { ...report, campusRank: null }), null);
  assert.equal(goalProgress(rank, { ...report, campusRank: 25 }).percent, 0);
  const monthly = { kind: "monthly", month: "2026-12", base: 40, target: 100 };
  assert.equal(goalProgress(monthly, report).remaining, 60);
  assert.equal(goalProgress(monthly, { ...report, day: "2027-01-01" }), null);
  assert.equal(goalProgress({ kind: "points", base: 30, target: 70 }, report).percent, 100);
});

test("blocked or malformed storage does not interrupt a round or save notes", () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  const entries = new Map();
  const key = practiceKey("storage-test", "DBMS", "Easy", "Quiz");
  const item = questions("DBMS", "Easy")[0];
  try {
    Object.defineProperty(globalThis, "localStorage", {
      configurable: true,
      value: {
        getItem: k => entries.get(k) ?? "{broken",
        setItem: (k, v) => entries.set(k, v)
      }
    });
    recordAnswer(key, item, "wrong");
    assert.deepEqual(JSON.parse(entries.get(key)), {
      seen: [item.id], missed: [item.id], sinceReview: 1
    });
    globalThis.localStorage.setItem = () => { throw new Error("Quota exceeded"); };
    recordAnswer(key, item, item.correct);
    assert.deepEqual(progress(key).missed, []);
    assert.equal(progress(key).sinceReview, 2);
  } finally {
    if (original) Object.defineProperty(globalThis, "localStorage", original);
    else delete globalThis.localStorage;
  }
});
