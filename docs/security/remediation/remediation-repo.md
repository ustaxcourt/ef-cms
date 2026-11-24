# Remediation Repo

`ustaxcourt/ef-cms-remediation` is a private copy of `ustaxcourt/ef-cms`, used for CI/CD security-gate work and vulnerability fixes without disrupting the DAWSON team. It shares upstream's history, but it is not a GitHub fork, so there is no "Sync fork" button.

## One-time setup

```bash
git clone https://github.com/ustaxcourt/ef-cms-remediation.git
cd ef-cms-remediation
git remote add upstream https://github.com/ustaxcourt/ef-cms.git
git fetch upstream
git remote -v
```

## Syncing from upstream `staging`

`staging` is protected, so syncs go through a PR:

```bash
git fetch upstream
git switch -c sync/upstream-$(date +%Y-%m-%d) origin/staging
git merge upstream/staging
git push -u origin HEAD
```

Open a PR into `staging` and merge it with **Create a merge commit**. That is the only merge option GitHub offers for PRs into `staging`. Never force-push `staging`, because that would drop commits that exist only in this repo.

## Who can merge into `staging`

- A PR with 1 approval is required.
- Only `mmarcotte` and `jimlerza` can merge.
- The rule also applies to repo admins. There is no bypass.
- Force pushes and branch deletion are blocked.
- PRs into `staging` can only use merge commits. The `staging: merge commits only` ruleset enforces this, the same way upstream's `staging_reviews-gate` does. Squashing or rebasing a sync PR would rewrite upstream's commits, so the next sync would bring them in again and conflict.
