# Security Findings Remediation

How the DAWSON team handles security findings, from the moment a scanner or a person reports one
until it is fixed, suppressed or accepted.

| Doc | Use it for |
| --- | --- |
| [Remediation playbook](playbook.md) | The rules: where findings are tracked, roles, exposure tiers, the severity rubric, SLAs, and how to choose an action. Agreed by the team; changes rarely. |
| [Branching and baseline strategy](branching-and-baseline-strategy.md) | How PR checks decide what is new, the `staging` baseline and how it is kept from growing, emergency fixes, and how a suppression is committed so later PRs stay quiet. |
| [Weekly triage](weekly-triage.md) | The Monday checklist and commands, which Security-tab categories to triage, the weekly report, and the backlog clean-up. |
| [Scanner reference](scanner-reference.md) | What each scanner reports and where, how to suppress a finding in each one, how a fix reaches each image, and known errors in the other security docs. |

How each scanner is set up is covered in the scanner docs one level up, in `docs/security/`.

## Turning scanning on and off

Every job in the `.github/workflows/security-*.yml` workflows runs only when the repository
variable `GHA_SECURITY_SCANNING_ENABLED` is `true`. If it is unset or has any other value, scanning
is off.

The remediation repository sets it to `true`. Upstream does not set it yet, so scanning is off
there. A fork does not get its parent's variables, so each fork that should scan sets it too.

- Set it as a repository variable under **Settings → Secrets and variables → Actions → Variables**.
  Never set it at the organization level, because that would turn scanning on in every repository
  that has these workflows.
- When scanning is off, every security job shows as skipped, including the `Security Gate` checks.
  Nothing is uploaded to the Security tab.
- GitHub counts a skipped check as passing. A required `Security Gate` check does not block a
  merge while scanning is off, and it does not protect one either.
- A new security workflow must be named `security-*.yml`, and every job's `if:` must start with
  `vars.GHA_SECURITY_SCANNING_ENABLED == 'true'`, or with `always() &&` and then the flag. Anything
  after the flag must follow `&&`, with any `||` inside parentheses.
  [`security-workflows-flag.test.ts`](../../../scripts/github-actions/security-workflows-flag.test.ts)
  fails if a job does not.

### Turning scanning on upstream

Do these in order. If the ruleset rules come back first, every open pull request to `staging`
waits for a CodeQL analysis that never comes.

1. A repository admin sets the variable in the repository, and in each fork that should scan. Run
   from a checkout of that repository:

   ```bash
   gh variable set GHA_SECURITY_SCANNING_ENABLED --body true
   ```

2. Enable any security workflow that is disabled, in the same repositories. GitHub disables
   workflows in a fork until someone enables them:

   ```bash
   gh workflow enable <file>
   ```

3. Merge a pull request to `staging`, so the checks and a CodeQL analysis exist. The workflows that
   produce them, `security-sast.yml` and `security-secrets.yml`, run only on pull requests and on
   pushes to `staging`. They have no manual trigger.
4. A repository admin adds the `Security Gate (SAST)` and `Security Gate (Secrets)` required checks
   and the CodeQL code scanning rule back to the `staging_reviews-gate` ruleset.

To turn scanning off, do it in reverse: remove those ruleset rules, then delete the variable with
`gh variable delete GHA_SECURITY_SCANNING_ENABLED`.
