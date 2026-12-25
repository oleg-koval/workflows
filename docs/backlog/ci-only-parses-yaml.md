---
worth: yes
where: .github/workflows/ci.yml:15
added: 2026-12-25
---
# CI checks that workflows parse, not that they are valid

A misspelled key, an unknown input or a broken expression passes, because CI only loads the YAML. Running
`actionlint` would catch these. It currently reports one ShellCheck note, SC2162, about the `read` in this same
job, so fix that in the same change.
