import test from "node:test";
import assert from "node:assert/strict";
import { dailyChallenge, goalProgress, questions, levels, topics } from "../src/components/mentorPractice.js";

test("each subject and difficulty offers three distinct questions with one correct option", () => {
  const seen = new Set();
  for (const topic of topics) {
    for (const level of levels) {
      const items = questions(topic, level);
      assert.equal(items.length, 3);
      for (const item of items) {
        assert.equal(new Set(item.options).size, 3);
        assert.equal(item.options.filter(value => value === item.correct).length, 1);
        assert.ok(item.explanation.length > 20);
        seen.add(item.prompt);
      }
    }
  }
  assert.equal(seen.size, 45);
});

test("daily picks rotate across seven dates at each level", () => {
  const urls = new Set();
  for (const level of levels) {
    for (let d = 1; d <= 7; d++) {
      const item = dailyChallenge("2026-12-0" + d, level);
      assert.match(item.url, /^https:\/\/leetcode\.com\/problems\/[a-z-]+\/$/);
      assert.ok(item.hint && item.solution);
      urls.add(item.url);
    }
    assert.deepEqual(dailyChallenge("2026-12-01", level), dailyChallenge("2026-12-08", level));
  }
  assert.equal(urls.size, 21);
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
