---
worth: no
where: .github/workflows/ci.yml
added: 2026-12-25
---
# Run CI nightly

factory, veto and fleet have a nightly run because their dependencies and tools change without a commit.
CI here only parses files in the repository, so an unchanged `main` cannot start failing. Reconsider if CI
starts to install or call anything external.
