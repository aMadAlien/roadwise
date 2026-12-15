import assert from "node:assert/strict";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { tsImport } from "tsx/esm/api";

const { LeaderboardTable } = await tsImport("../src/client/components/LeaderboardTable.tsx", {
  parentURL: import.meta.url,
  tsconfig: fileURLToPath(new URL("../tsconfig.client.json", import.meta.url)),
});

function render(data) {
  return renderToStaticMarkup(createElement(LeaderboardTable, { data, loading: false }));
}

test("the leaderboard shows ten places and an additional named profile outside the top ten", () => {
  const leaders = Array.from({ length: 10 }, (_, index) => ({ name: `Учасник ${index + 1}`, points: 100 - index, telegramAuthenticated: false }));
  const html = render({ leaders, profile: { name: "Олена", points: 12, rank: 11, telegramAuthenticated: false } });
  assert.equal((html.match(/<tr/g) || []).length, 12);
  assert.match(html, /client-leaderboard-place-1/);
  assert.match(html, /<td>11<\/td><td>Олена<\/td><td><span class="client-score-value"><img src="\/images\/design\/gingerbread\.png" alt="" aria-hidden="true"\/>12<\/span><\/td>/);
  assert.match(html, /Пряники/);
  assert.match(html, /\/images\/design\/gingerbread\.png/);
  assert.doesNotMatch(html, /client-telegram-leader-badge/);
});

test("empty or unnamed profiles do not create an extra ranking row", () => {
  const html = render({ leaders: [], profile: { name: "", points: 15, rank: null, telegramAuthenticated: false } });
  assert.equal((html.match(/<tr/g) || []).length, 11);
  assert.match(html, /Поки що немає учасників/);
  assert.doesNotMatch(html, /client-leaderboard-current/);
});

test("a profile already in the top ten is not shown twice", () => {
  const html = render({ leaders: [{ name: "Олена", points: 12, telegramAuthenticated: true }], profile: { name: "Олена", points: 12, rank: 1, telegramAuthenticated: true } });
  assert.equal((html.match(/<tr/g) || []).length, 11);
  assert.doesNotMatch(html, /client-leaderboard-current/);
  assert.equal((html.match(/client-telegram-leader-badge/g) || []).length, 1);
  assert.match(html, /Авторизований через Telegram/);
});
