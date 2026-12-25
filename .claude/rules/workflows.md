---
paths:
  - ".github/workflows/**"
---

# Shared workflows

- Declare `permissions:` in every workflow and give each job only what it uses.
- Pass event text to scripts through `env:`, never by writing `${{ github.event... }}` inside `run:`.
- A `pull_request_target` workflow must not check out the pull request's head.
- Pin actions to a full commit SHA with the version in a comment.
- Renaming a job changes the name of its check, which breaks branch protection in consumers. Record it in `CONSUMING.md`.
