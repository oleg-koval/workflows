# Contributor governance

Outside pull requests must link an issue and show evidence for each of its acceptance criteria.

## For contributors

1. For a feature, a new option, a dependency or a refactoring, open an issue first and wait for a
   maintainer to agree. Fixes for bugs and documentation do not need prior agreement.
2. The issue must be in the same repository and have a list under an "Acceptance criteria" heading.
   If it has none, add them to your issue or ask a maintainer to.
3. In the pull request description, link the issue. Copy the exact text of each criterion and add
   your evidence:

```markdown
Closes #123

#### Criterion: The command rejects an empty name
Evidence: `npm test` passes; the new test fails without the fix
```

Editing the pull request description runs the check again. If you only edited the issue, edit the
description too or ask a maintainer to re-run the check.

AI-assisted work is welcome. Review it yourself first, be able to explain every line, include tests,
and keep the pull request small enough for a person to review.

## What the check does

| Author | Result |
|---|---|
| Whitelisted in [policy.json](policy.json) | Skipped |
| Trusted automation, on its own branch in the same repository | Skipped |
| Everyone else | Needs the issue and evidence; labelled `needs-maintainer-review` |
| Blacklisted in the policy | Fails with the recorded reason |

It confirms that evidence is present, not that it is correct. It fails if GitHub data cannot be
read. Account age and history are logged for the maintainer and never decide the result.

## For maintainers

`oleg-koval/fleet` distributes the workflow that runs this code. That workflow pins a commit of this
repository, so a change here takes effect only after the pin in Fleet is updated and synced.

A failed check blocks a merge only where branch protection requires `Contributor governance`.
