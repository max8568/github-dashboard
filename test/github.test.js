import { test } from "node:test";
import assert from "node:assert/strict";
import { buildRepoQuery, parseRepoResponse } from "../src/github.js";

test("buildRepoQuery aliases each repo", () => {
  const q = buildRepoQuery(["a/b"]);
  assert.ok(q.includes('r0: repository(owner: "a", name: "b")'));
});

test("parseRepoResponse skips null aliases and normalizes fields", () => {
  const json = {
    data: {
      r0: { nameWithOwner: "a/b", stargazerCount: 5, url: "u", description: null, primaryLanguage: null },
      r1: null,
    },
    errors: [{}],
  };
  assert.deepEqual(parseRepoResponse(["a/b", "c/d"], json), {
    repos: { "a/b": { url: "u", description: "", language: "", stars: 5 } },
    renames: {},
  });
});

test("parseRepoResponse keys a renamed repo by its new name and reports the rename", () => {
  const json = {
    data: {
      r0: { nameWithOwner: "new/x", stargazerCount: 7, url: "https://github.com/new/x", description: "d", primaryLanguage: { name: "Go" } },
    },
  };
  assert.deepEqual(parseRepoResponse(["old/x"], json), {
    repos: { "new/x": { url: "https://github.com/new/x", description: "d", language: "Go", stars: 7 } },
    renames: { "old/x": "new/x" },
  });
});
