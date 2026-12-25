import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import test from "node:test";
import { fileURLToPath } from "node:url";

const governance = createRequire(import.meta.url)("./governance.cjs");
const policyPath = fileURLToPath(new URL("./policy.json", import.meta.url));
const repository = { full_name: "oleg-koval/factory" };

const issueBody = "### Acceptance criteria\r\n\r\n- [ ] Tests pass\r\n- [ ] Docs updated\r\n\r\n### Notes\r\n- other";
const goodBody = [
  "Closes #7",
  "## Acceptance criteria evidence",
  "#### Criterion: Tests pass",
  "Evidence: `zsh tests/check.sh` exits 0",
  "#### Criterion: Docs updated",
  "Evidence:",
  "```",
  "# diff",
  "CONTRIBUTING.md",
  "```",
  "## Verification",
].join("\r\n");

const runGate = async ({ login = "new-user", body = goodBody, head = {}, issue = { body: issueBody }, comments = [], commits, userError } = {}) => {
  const calls = { failures: [], created: [], updated: [], labels: [], requests: 0 };
  const listComments = async () => comments;
  const listCommits = async () => commits ?? [{ author: { login } }];
  const counted = (fn) => async (args) => {
    calls.requests += 1;
    return fn(args);
  };
  const github = {
    paginate: counted((method) => method()),
    rest: {
      issues: {
        listComments,
        get: counted(() => {
          if (issue instanceof Error) throw issue;
          return { data: issue };
        }),
        createComment: counted(({ body: text }) => calls.created.push(text)),
        updateComment: counted(({ comment_id: id, body: text }) => calls.updated.push([id, text])),
        addLabels: counted(({ labels }) => calls.labels.push(...labels)),
      },
      pulls: { listCommits },
      users: {
        getByUsername: counted(() => {
          if (userError) throw userError;
          return { data: { created_at: "2020-01-01T00:00:00Z", followers: 1, public_repos: 2 } };
        }),
      },
      search: { issuesAndPullRequests: counted(() => ({ data: { total_count: 0 } })) },
    },
  };
  await governance.run({
    github,
    context: {
      repo: { owner: "oleg-koval", repo: "factory" },
      payload: {
        pull_request: {
          number: 1, body, user: { login },
          head: { ref: "fix/x", repo: { full_name: "new-user/factory" }, ...head },
          base: { repo: repository },
        },
      },
    },
    core: { notice: () => {}, setFailed: (message) => calls.failures.push(message) },
    policyPath,
  });
  return calls;
};

test("a complete outside PR passes and is labelled for review", async () => {
  const calls = await runGate();
  assert.deepEqual(calls.failures, []);
  assert.deepEqual(calls.labels, ["needs-maintainer-review"]);
  assert.match(calls.created[0], /Ready for maintainer review/);
});

test("outside PRs fail without a usable issue", async () => {
  assert.match((await runGate({ body: "" })).failures[0], /Link an issue/);
  assert.match((await runGate({ body: null })).failures[0], /Link an issue/);
  assert.match((await runGate({ issue: { pull_request: {}, body: issueBody } })).failures[0], /is a pull request/);
  assert.match((await runGate({ issue: { body: "### Acceptance criteria\n\n_No response_" } })).failures[0], /has no list/);
  assert.match((await runGate({ issue: Object.assign(new Error("x"), { status: 503 }) })).failures[0], /503/);
});

test("a failed reputation lookup fails the check", async () => {
  await assert.rejects(runGate({ userError: new Error("unavailable") }), /unavailable/);
});

test("the example in the guide passes when its criteria match the issue", async () => {
  const guide = await readFile(new URL("./README.md", import.meta.url), "utf8");
  const [, example] = /```markdown\n([\s\S]*?)```/.exec(guide);
  const issue = { body: "## Acceptance criteria\n- [ ] The command rejects an empty name" };
  assert.deepEqual((await runGate({ body: example, issue })).failures, []);
});

test("whitelisted authors and trusted automation skip every API call", async () => {
  assert.equal((await runGate({ login: "OLEG-KOVAL", body: "" })).requests, 0);
  const calls = await runGate({ login: "dependabot[bot]", body: "", head: { ref: "dependabot/npm/x", repo: repository } });
  assert.deepEqual([calls.requests, calls.failures], [0, []]);
});

test("automation is trusted only on its own branch in this repository", async () => {
  const login = "dependabot[bot]";
  for (const head of [
    { ref: "feature/x", repo: repository },
    { ref: "dependabot/npm/x", repo: { full_name: "fork/factory" } },
    { ref: "dependabot/npm/x", repo: null },
  ]) {
    assert.equal((await runGate({ login, body: "", head })).failures.length, 1);
  }
});

test("blacklist wins over whitelist and ignores case", () => {
  const policy = { whitelist: ["someone"], blacklist: [{ login: "Someone", reason: "spam" }] };
  assert.deepEqual(governance.classifyContributor(policy, "SOMEONE"), { classification: "blacklisted", reason: "spam" });
});

test("links resolve only to issues in this repository", () => {
  const link = (body) => governance.linkedIssue(body, "oleg-koval", "factory");
  assert.equal(link("Fixes #42"), 42);
  assert.equal(link("Fixes oleg-koval/factory#43"), 43);
  assert.equal(link("Resolves: https://github.com/oleg-koval/factory/issues/44"), 44);
  assert.equal(link("See #1\nCloses #45"), 45);
  assert.equal(link("Fixes https://github.com/other/repo/issues/42"), undefined);
  assert.equal(link("Fixes other/repo#42"), undefined);
  assert.equal(link("Fixes evil-oleg-koval/factory#42"), undefined);
  assert.equal(link("<!-- Closes #1 -->"), undefined);
});

test("empty evidence does not borrow text from the next section", () => {
  const missing = (body) => governance.missingEvidence(["A"], body);
  assert.deepEqual(missing("#### Criterion: A\nEvidence:\n\n## Tests\nfoo"), ["A"]);
  assert.deepEqual(missing("#### Criterion: A\nEvidence: <!-- todo -->"), ["A"]);
  assert.deepEqual(missing("#### Criterion: A\nEvidence: ran it"), []);
});

test("bare checkboxes are not criteria", () => {
  assert.deepEqual(governance.extractAcceptanceCriteria("### Acceptance criteria\n- [ ] \n- [ ]\n- [x] Real"), ["Real"]);
});

test("updates its own comment but never one that copies the marker", async () => {
  const body = "<!-- contributor-governance -->\nold";
  const own = await runGate({ comments: [{ id: 5, body, user: { login: "github-actions[bot]" } }] });
  assert.equal(own.updated[0][0], 5);
  const spoofed = await runGate({ comments: [{ id: 6, body, user: { login: "new-user" } }] });
  assert.equal(spoofed.updated.length, 0);
});

test("reports commits by another author", async () => {
  const calls = await runGate({ commits: [{ author: { login: "someone-else" } }, { author: null }] });
  assert.match(calls.created[0], /`someone-else`, `an unlinked git identity`/);
});

test("does not report verified commits by a whitelisted maintainer", async () => {
  const verification = { verified: true };
  const maintainer = { login: "Oleg-Koval" };
  const calls = await runGate({ commits: [
    { author: { login: "new-user" } },
    { author: maintainer, committer: { login: "web-flow" }, commit: { verification } },
    { author: maintainer, committer: { login: "oleg-koval" }, commit: { verification } },
  ] });
  assert.doesNotMatch(calls.created[0], /not authored by the PR account/);
});

test("still reports commits that only claim a maintainer as author", async () => {
  const author = { login: "oleg-koval" };
  for (const commit of [
    { author, committer: { login: "web-flow" }, commit: { verification: { verified: false } } },
    { author, committer: { login: "new-user" }, commit: { verification: { verified: true } } },
    { author, committer: null, commit: { verification: { verified: true } } },
  ]) {
    assert.match((await runGate({ commits: [commit] })).created[0], /PR account: `oleg-koval`/);
  }
});
