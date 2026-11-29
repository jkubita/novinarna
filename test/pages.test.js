import { test } from "node:test";
import assert from "node:assert/strict";
import { topArticles } from "../src/pages.js";

test("archiv: články z prvních míst v pořadí příchodu, s časy a nejlepším pořadím", () => {
  const H = 3600000;
  const day = {
    articles: [{ headline: "A" }, { headline: "B" }, { headline: "C" }, { headline: "D" }],
    snapshots: [
      { time: 0, top: [0, 1, 3] },
      { time: H, top: [2, 0, 1] },
      { time: 2 * H, top: [2, 1, 0] },
    ],
  };
  const res = topArticles(day, 2);
  assert.deepEqual(res.map((r) => [r.article.headline, r.from / H, r.to / H, r.best]), [
    ["A", 0, 2, 0],
    ["B", 0, 3, 1],
    ["C", 1, 3, 0],
  ]);
  assert.deepEqual(topArticles({ articles: [], snapshots: [] }), []);
});
