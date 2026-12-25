# Project profile: workflows

## What it is

A public library of GitHub Actions workflows that the owner's other repositories call or copy. There is no
application code. Consumers pin a commit, so a change reaches them only when they move the pin.

## What a real failure looks like here

- a `pull_request_target` workflow that checks out or runs code from the pull request
- text from a title, branch name or comment placed directly in a shell script
- a token with more permission than the job needs
- a check that reports success without having checked anything
- a changed input, job name or required permission that breaks consumers when they update their pin

## Blast radius

Every repository that consumes the workflow, with that repository's token and secrets.

## Who runs and maintains it

One maintainer. CI here only parses the YAML, so review is the main safeguard.

## Reporting bar

Report any path from untrusted input to a shell, a token or a secret, however unlikely. Report a breaking
change that `CONSUMING.md` does not mention. Do not report YAML style, or anything already recorded in
`docs/backlog/`.
