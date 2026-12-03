import { test } from "node:test";
import assert from "node:assert/strict";
import { leaderboardInviteDelay } from "../leaderboard-invite.js";

test("invites only unnamed users with at least 15 points", () => {
  const now = 100_000_000;
  assert.equal(leaderboardInviteDelay({ name: "", points: 14 }, 0, now), null);
  assert.equal(leaderboardInviteDelay({ name: "", points: 15 }, 0, now), 0);
  assert.equal(leaderboardInviteDelay({ name: "Олена", points: 30 }, 0, now), null);
  assert.equal(leaderboardInviteDelay({ name: "", points: null }, 0, now), null);
});

test("waits a full day after dismissal", () => {
  const now = 100_000_000;
  const profile = { name: "", points: 15 };
  assert.equal(leaderboardInviteDelay(profile, now, now), 86_400_000);
  assert.equal(leaderboardInviteDelay(profile, now, now + 86_399_999), 1);
  assert.equal(leaderboardInviteDelay(profile, now, now + 86_400_000), 0);
});
