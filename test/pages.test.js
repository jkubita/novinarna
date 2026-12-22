import { test } from "node:test";
import assert from "node:assert/strict";
import { replaceStatic, topArticles } from "../src/pages.js";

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

test("úvodní stránka: znaky $ v titulku se vloží doslova a opakovaný běh stránku nezvětší", () => {
  const home = "<main><!-- static:start -->staré<!-- static:end --></main>";
  for (const headline of ["$&", "$`", "$'", "$$", "$1"]) {
    const block = `<!-- static:start -->Cena ${headline} klesla<!-- static:end -->`;
    const once = replaceStatic(home, block);
    assert.equal(once, `<main>${block}</main>`);
    assert.equal(replaceStatic(once, block), once);
  }
});
