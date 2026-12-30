<details><summary>Dependency Updates - Week of 2026-12-28</summary>

## Manual Deployment Steps

### Before Deployment

#### Deploy Docker container `4.3.110` from dev

```bash
npm run deploy:ci-image:from dev
```

#### OpenSearch 3.7 → 3.9 engine upgrade

Run the OpenSearch indices report and note the indices and aliases in the target environment:

```bash
. scripts/env/set-env.zsh {YOUR_ENV}
scripts/reports/indices.ts
```

Set the value of the `ES_ENGINE_VERSION` secret in the `[env]_deploy` secrets in Secrets Manager to `OpenSearch_3.9`:

```bash
scripts/secrets/update-secret.ts --key "ES_ENGINE_VERSION" --value "OpenSearch_3.9"
```

Deploy to the environment. While the OpenSearch upgrade is being performed (during the `allColors` terraform deployment), verify the cluster is still functional by running search smoketests against the current color:

```bash
scripts/tests/run-cypress.ts --file cypress/deployed-and-local/integration/advancedSearch/search.cy.ts
```

After the deployment's `cleanup` job is finished, rerun the OpenSearch indices report and ensure that all indices are present and populated, and that the aliases are configured as expected:

```bash
scripts/reports/indices.ts
```

#### PROD & TEST ONLY! Set the value of the `ES_LOGS_ENGINE_VERSION` secret in the `account_deploy` secrets in Secrets Manager to `OpenSearch_3.9`

```bash
ENV=account scripts/secrets/update-secret.ts --key "ES_LOGS_ENGINE_VERSION" --value "OpenSearch_3.9"
```

#### PROD & TEST ONLY! Run an `account-specific` terraform deployment

```bash
npm run deploy:account-specific
```

</details>
<details><summary>Dependency Updates - Week of 2026-12-21</summary>

## Local

#### Upgrade NodeJS to `26.15.1`

```bash
nvm install
nvm use
nvm alias default "$(cat .nvmrc)"
```

## Manual Deployment Steps

### Before Deployment

#### Deploy Docker container `4.3.109` from dev

```bash
npm run deploy:ci-image:from dev
```

</details>
<details><summary>Dependency Updates - Week of 2026-12-07</summary>

## Manual Deployment Steps

### Before Deployment

#### Deploy Docker container `4.3.108` from dev

```bash
npm run deploy:ci-image:from dev
```

</details>
<details><summary>10574 - GitHub Actions deployment workflow setup</summary>

## Manual Deployment Steps

### Before Deployment

1. Ensure `GHA_DEPLOYMENTS_ENABLED=true` has been set in the branch's CircleCI Context.
2. Ensure `GHA_DEPLOYMENTS_ENABLED=true` has been set in the branch's GitHub Environment.

</details>
<details><summary>10444 - Reporting Trial Sessions</summary>

## Manual Deployment Steps

### After Deployment

`2026-11-04T16_36_54Z-add-reporting-calendars-flag.ts` creates the `reporting-calendars` flag and sets it to `false`. After deployment, set the flag to `true` to enable Reporting Trial Sessions.

Script to add the flag and set it to `true`:

```bash
./scripts/postgres/featureFlags/setup-reporting-calendars.ts
```

</details>
<details><summary>Dependency Updates - Week of 2026-11-23</summary>

## Local

#### Upgrade Terraform to `1.17.3`

Use either tfswitch or tfenv:

```bash
tfswitch 1.17.3
```

```bash
tfenv install 1.17.3
tfenv use 1.17.3
```

#### Deploy Docker container `4.3.107` from dev

```bash
npm run deploy:ci-image:from dev
```

</details>
<details><summary>Dependency Updates - Week of 2026-11-16</summary>

## Local

#### Upgrade Terraform to `1.17.2`

Use either tfswitch or tfenv:

```bash
tfswitch 1.17.2
```

```bash
tfenv install 1.17.2
tfenv use 1.17.2
```

#### Deploy Docker container `4.3.106` from dev

```bash
npm run deploy:ci-image:from dev
```

</details>

<details><summary>10241 - Motion visibility policy date</summary>

## Manual Deployment Steps

### After Deployment

Migration `2026-10-16T18_36_55Z-set-motion-visibility-flag` inserts the `motion-visibility-policy-change-date` feature flag with a placeholder of `2027-01-01`. The migration overwrites that flag when it runs, so set the Court-approved date only after the migration has completed.

Practitioner e-filed motions, and a brief in support (`BRF`) or memorandum in support (`MISP`) filed in that same motion filing, become visible to the public when filed on or after this date. Replace the placeholder with the date from the Court's public notice:

```bash
. ./scripts/env/set-env.zsh {YOUR_ENV}
./scripts/postgres/featureFlags/setup-motion-visibility-policy-change-date.ts YYYY-MM-DD
```

Use `yyyy-MM-dd`. Leave `2027-01-01` in place until the Court sets the date.

## Local

A fresh local seed sets this flag to `2026-10-15`. An existing local database receives `2027-01-01` when the migration runs. To use another date locally, source the local environment and run the same script.
A second DOJ practitioner was added to local seed data:

- email: `dojpractitioner2@example.com`
- bar number: `DT2222`

</details>
<details><summary>Dependency Updates - Week of 2026-11-09</summary>

#### Deploy Docker container `4.3.105` from dev

```bash
npm run deploy:ci-image:from dev
```

</details>

<details><summary>Dependency Updates - Week of 2026-11-03</summary>

## Local

#### Upgrade Terraform to `1.17.1`

Use either tfswitch or tfenv:

```bash
tfswitch 1.17.1
```

```bash
tfenv install 1.17.1
tfenv use 1.17.1
```

## Manual Deployment Steps

### Before Deployment

#### Deploy Docker container `4.3.104`

This script will prompt for an environment to pull the image from; choose `exp2`.

```bash
npm run ecr:check-version
```

</details>

<details><summary>Dependency Updates - Week of 2026-10-26</summary>

## Local

#### Upgrade NodeJS to `24.22.1`

```bash
nvm install
nvm use
nvm alias default "$(cat .nvmrc)"
```

#### Upgrade Terraform to `1.17.0`

Use either tfswitch or tfenv:

```bash
tfswitch 1.17.0
```

```bash
tfenv install 1.17.0
tfenv use 1.17.0
```

## Manual Deployment Steps

### Before Deployment

#### Deploy Docker container `4.3.103`

This script will prompt for an environment to pull the image from; choose `exp5`.

```bash
npm run ecr:check-version
```

</details>

<details><summary>Dependency Updates - Week of 2026-10-19</summary>

## Local

#### Upgrade NodeJS to `24.22.0`
```bash
nvm install
nvm use
nvm alias default "$(cat .nvmrc)"
```

#### Upgrade Terraform to `1.16.6`

Use either tfswitch or tfenv:

```bash
tfswitch 1.16.6
```

```bash
tfenv install 1.16.6
tfenv use 1.16.6
```

## Manual Deployment Steps

### Before Deployment

#### Deploy Docker container `4.3.102`

This script will prompt for an environment to pull the image from; choose `exp5`.

```bash
npm run ecr:check-version
```
</details>

<details><summary>DAW-8 - Install trivy</summary>

## Local

#### Install trivy (container vulnerability scanning) for triaging container findings
See [docs/security/container-findings-triage.md](docs/security/container-findings-triage.md).
```bash
brew update && brew install trivy
```
</details>
<details><summary>Dependency Updates - Week of 2026-10-12</summary>

## Manual Deployment Steps

### Before Deployment

#### Deploy Docker container `4.3.101`

This script will prompt for an environment to pull the image from; choose `exp8`.

```bash
npm run ecr:check-version
```

</details>

<details><summary>Single Sign-on Updates</summary>

## Manual Deployment Steps

### Before Deployment

If SSO is needed in an environment, first set up a new application in Microsoft Entra for this environment, then set the following secrets. Those prefixed with `OIDC_` will be found on the Microsoft side

```bash
. ./scripts/env/set-env.zsh {YOUR_ENV}
./scripts/secrets/update-secret.ts -k IDP_NAME -v ustc-entra
./scripts/secrets/update-secret.ts -k OIDC_ISSUER_URL -v https://login.microsoftonline.com/{tenant id}/v2.0
./scripts/secrets/update-secret.ts -k OIDC_CLIENT_ID -v {app client id}
./scripts/secrets/update-secret.ts -k OIDC_CLIENT_SECRET -v {app client secret}
```

An account specific deployment will then be required for new roles that will be created
```bash
npm run deploy:account-specific
```

### After Deployment

Once everything is deployed, set the feature flag to show the SSO button on the login page
```bash
./scripts/postgres/featureFlags/setup-idp-login.ts
```

### Notes

If this feature is not needed, no updates are required. The terraform updates will not take place if `IDP_NAME` is not set.
</details>

<details><summary>Dependency Updates - Week of 2026-10-05</summary>

## Local

#### Upgrade Terraform to `1.16.5`

Use either tfswitch or tfenv:

```bash
tfswitch 1.16.5
```

```bash
tfenv install 1.16.5
tfenv use 1.16.5
```

## Manual Deployment Steps

### Before Deployment

#### Deploy Docker container `4.3.100`

This script will prompt for an environment to pull the image from; choose `exp8`.

```bash
npm run ecr:check-version
```

</details>

<details><summary>Dependency Updates - Week of 2026-09-28</summary>

## Local

#### Upgrade Terraform to `1.16.4`
use either tfswitch or tfenv
```bash
tfswitch 1.16.4
```
```bash
tfenv install 1.16.4
tfenv use 1.16.4
```

## Manual Deployment Steps

### Before Deployment

#### Deploy Docker container `4.3.99`

This script will prompt for an environment to pull the image from; choose `exp6`.

```bash
npm run ecr:check-version
```

</details>

<details><summary>Dependency Updates - Week of 2026-09-22</summary>

## Local

#### Upgrade NodeJS to `24.21.0`
```bash
nvm install
nvm use
nvm alias default "$(cat .nvmrc)"
```

## Manual Deployment Steps

### Before Deployment

#### Deploy Docker container `4.3.98`

This script will prompt for an environment to pull the image from; choose `exp7`.

```bash
npm run ecr:check-version
```

</details>
<details><summary>Dependency Updates - Week of 2026-09-14</summary>

## Manual Deployment Steps

### Before Deployment

## Local

#### Upgrade Terraform to `1.16.3`
use either tfswitch or tfenv
```bash
tfswitch 1.16.3
```
```bash
tfenv install 1.16.3
tfenv use 1.16.3
```

#### Deploy Docker container `4.3.97`

This script will prompt for an environment to pull the image from; choose `exp8`.

```bash
npm run ecr:check-version
```

</details>
<details><summary>Fix stale automaticBlocked on cases set for trial</summary>

## Manual Deployment Steps

### After Deployment

Cases that were automatically blocked before being set for trial kept a stale
`automaticBlocked` flag, because the recompute was skipped whenever the case had
a trial date. This excluded them from trial eligibility and left them on the
Blocked Cases Report. Run the following to recompute those cases:

```bash
# Preview the cases that will be updated
./scripts/run-once-scripts/fix-stale-automatic-blocks.ts --dry-run

# Apply the fix
./scripts/run-once-scripts/fix-stale-automatic-blocks.ts
```
</details>
<details><summary>Dependency Updates - Week of 2026-09-08</summary>

## Local

#### Upgrade Terraform to `1.16.2`
use either tfswitch or tfenv
```bash
tfswitch 1.16.2
```
```bash
tfenv install 1.16.2
tfenv use 1.16.2
```

## Manual Deployment Steps

### Before Deployment

#### Deploy Docker container `4.3.96`

This script will prompt for an environment to pull the image from; choose `exp2`.

```bash
npm run ecr:check-version
```

</details>
<details><summary>Dependency Updates - Week of 2026-08-31</summary>

## Local

#### Upgrade NodeJS to `24.20.0`
```bash
nvm install
nvm use
nvm alias default "$(cat .nvmrc)"
```

#### Upgrade Terraform to `1.16.1`
use either tfswitch or tfenv
```bash
tfswitch 1.16.1
```
```bash
tfenv install 1.16.1
tfenv use 1.16.1
```

## Manual Deployment Steps

### Before Deployment

#### Deploy Docker container `4.3.95`

This script will prompt for an environment to pull the image from; choose `exp8`.

```bash
npm run ecr:check-version
```

</details>
<details><summary>10266 - Restrict frontend S3 buckets to CloudFront-only access</summary>

## Manual Deployment Steps

### Before Deployment

#### Deploy account-specific Terraform

```bash
npm run deploy:account-specific
```
</details>
<details><summary>Dependency Updates - Week of 2026-08-24</summary>

## Local

#### Upgrade Terraform to `1.15.9`
use either tfswitch or tfenv
```bash
tfswitch 1.15.9
```
```bash
tfenv install 1.15.9
tfenv use 1.15.9
```

## Manual Deployment Steps

### Before Deployment

#### Deploy Docker container `4.3.94`

This script will prompt for an environment to pull the image from; choose `exp5`.

```bash
npm run ecr:check-version
```
</details>
<details><summary>Revert @joi/date 3.0.0 upgrade</summary>

## Local

#### Reinstall dependencies

`@joi/date` was pinned back to **2.1.1**. Run `npm ci` after pulling so the stale ESM `@joi/date` 3.0.0 tree in `node_modules` is replaced.

```bash
npm ci
```

</details>
<details><summary>10170/10199 - Enable new and consolidated trial locations</summary>

## Manual Deployment Steps

### After Deployment

Do not enable this feature before the last weekend in August 2026. After both
stories are deployed, and no later than September 8, 2026, enable the five new
trial cities, consolidated petition trial-location menus, and
procedure-neutral Order Designating Place of Trial by running:

```bash
./scripts/postgres/featureFlags/setup-new-trial-cities.ts
```
</details>
<details><summary>Dependency Updates - Week of 2026-08-17</summary>

## Manual Deployment Steps

### Before Deployment

#### Deploy Docker container `4.3.93`

This script will prompt for an environment to pull the image from; choose `exp7`.

```bash
npm run ecr:check-version
```

#### OpenSearch 3.5 → 3.7 engine upgrade

Run the OpenSearch indices report and note the indices and aliases in the target environment:

```bash
. scripts/env/set-env.zsh {YOUR_ENV}
scripts/reports/indices.ts
```

Set the value of the `ES_ENGINE_VERSION` secret in the `[env]_deploy` secrets in Secrets Manager to `OpenSearch_3.7`:

```bash
scripts/secrets/update-secret.ts --key "ES_ENGINE_VERSION" --value "OpenSearch_3.7"
```

Deploy to the environment. While the OpenSearch upgrade is being performed (during the `allColors` terraform deployment), verify the cluster is still functional by running search smoketests against the current color:

```bash
scripts/tests/run-cypress.ts --file cypress/deployed-and-local/integration/advancedSearch/search.cy.ts
```

After the deployment's `cleanup` job is finished, rerun the OpenSearch indices report and ensure that all indices are present and populated, and that the aliases are configured as expected:

```bash
scripts/reports/indices.ts
```

#### PROD & TEST ONLY! Set the value of the `ES_LOGS_ENGINE_VERSION` secret in the `account_deploy` secrets in Secrets Manager to `OpenSearch_3.7`

```bash
ENV=account scripts/secrets/update-secret.ts --key "ES_LOGS_ENGINE_VERSION" --value "OpenSearch_3.7"
```

#### PROD & TEST ONLY! Run an `account-specific` terraform deployment

```bash
npm run deploy:account-specific
```
</details>
<details><summary>Dependency Updates - Week of 2026-08-10</summary>

## Manual Deployment Steps

### Before Deployment

#### Deploy Docker container `4.3.92`

This script will prompt for an environment to pull the image from; choose `exp7`.

```bash
npm run ecr:check-version
```
</details>
<details><summary>Payment Portal Integration</summary>

## Manual Deployment Steps

### Before Deployment

#### Add Payment Portal Secrets
__ADD THESE OR YOUR DEPLOYMENTS WILL FAIL__
```bash
# Secret values can be gotten off of exp2
. ./scripts/env/set-env.zsh {YOUR_ENV}
./scripts/secrets/update-secret.ts -k PAYMENT_PORTAL_ARN -v {VALUE}
./scripts/secrets/update-secret.ts -k PAYMENT_PORTAL_HOST -v {VALUE}
./scripts/secrets/update-secret.ts -k PAY_GOV_ORIGIN -v {VALUE}
```
### After Deployment
Run this to enable payment portal integration
```bash
./scripts/postgres/featureFlags/setup-enable-payment-portal-integration.ts
```
</details>
<details><summary>Dependency Updates - Week of 2026-08-03</summary>

## Local
#### Upgrade NodeJS to `24.19.0`
```bash
nvm install
nvm use
nvm alias default "$(cat .nvmrc)"
```

## Manual Deployment Steps

### Before Deployment

#### Deploy Docker container `4.3.91`

This script will prompt for an environment to pull the image from; choose `exp6`.

```bash
npm run ecr:check-version
```
</details>
<details><summary>Dependency Updates - Week of 2026-07-27</summary>

## Local
#### Upgrade NodeJS to `24.18.1`
```bash
nvm install
nvm use
nvm alias default "$(cat .nvmrc)"
```

## Manual Deployment Steps

### Before Deployment

#### Deploy Docker container `4.3.90`

This script will prompt for an environment to pull the image from; choose `exp6`.

```bash
npm run ecr:check-version
```
</details>
<details><summary>Dependency Updates - Week of 2026-07-20</summary>

## Manual Deployment Steps

### Before Deployment

#### Deploy Docker container `4.3.89`

This script will prompt for an environment to pull the image from; choose `exp3`.

```bash
npm run ecr:check-version
```
</details>
<details><summary>Install gitleaks</summary>

## Local

#### Install gitleaks (secrets scanning) for the pre-commit hook
```bash
brew update && brew install gitleaks
```
</details>
<details><summary>Updating batch job roles/permissions</summary>

## Manual Deployment Steps

### Before Deployment

#### Run an `account-specific` terraform deployment
```bash
npm run deploy:account-specific
```
</details>
<details><summary>Dependency Updates - Week of 2026-07-13</summary>

## Manual Deployment Steps

### Before Deployment

#### Deploy Docker container `4.3.88`

This script will prompt for an environment to pull the image from; choose `exp3`.

```bash
npm run ecr:check-version
```
</details>
<details><summary>Dependency Updates - Week of 2026-07-06</summary>

## Local

#### Upgrade Terraform to `1.15.8`
use either tfswitch or tfenv
```bash
tfswitch 1.15.8
```
```bash
tfenv install 1.15.8
tfenv use 1.15.8
```

## Manual Deployment Steps

### Before Deployment

#### Deploy Docker container `4.3.87`

This script will prompt for an environment to pull the image from; choose `exp6`.

```bash
npm run ecr:check-version
```
</details>
<details><summary>Dependency Updates - Week of 2026-06-29</summary>

## Local

#### Upgrade NodeJS to `24.18.0`
```bash
nvm install
nvm use
nvm alias default "$(cat .nvmrc)"
```

#### Upgrade Terraform to `1.15.7`
use either tfswitch or tfenv
```bash
tfswitch 1.15.7
```
```bash
tfenv install 1.15.7
tfenv use 1.15.7
```

## Manual Deployment Steps

### Before Deployment

#### Deploy Docker container `4.3.86`

This script will prompt for an environment to pull the image from; choose `exp3`.

```bash
npm run ecr:check-version
```
</details>
<details><summary>Dependency Updates - Week of 2026-06-22</summary>

## Manual Deployment Steps

### Before Deployment

#### Deploy Docker container `4.3.85`

This script will prompt for an environment to pull the image from; choose `exp8`.

```bash
npm run ecr:check-version
```

</details>
<details><summary>Dependency Updates - Week of 2026-06-15</summary>

## Local

#### Upgrade Terraform to `1.15.6`
use either tfswitch or tfenv
```bash
tfswitch 1.15.6
```
```bash
tfenv install 1.15.6
tfenv use 1.15.6
```

## Manual Deployment Steps

### Before Deployment

#### Deploy Docker container `4.3.84`

This script will prompt for an environment to pull the image from; choose `exp5`.

```bash
npm run ecr:check-version
```
</details>
<details><summary>Dependency Updates - Week of 2026-06-08</summary>

## Local

#### Upgrade Terraform to `1.15.5`
use either tfswitch or tfenv
```bash
tfswitch 1.15.5
```
```bash
tfenv install 1.15.5
tfenv use 1.15.5
```

## Manual Deployment Steps

### Before Deployment

#### Deploy Docker container `4.3.83`

This script will prompt for an environment to pull the image from; choose `exp4`.

```bash
npm run ecr:check-version
```
</details>
<details><summary>Dependency Updates - Week of 2026-06-01</summary>

## Manual Deployment Steps

### Before Deployment

#### Deploy Docker container `4.3.82`

This script will prompt for an environment to pull the image from; choose `exp7`.

```bash
npm run ecr:check-version
```
</details>
<details><summary>Install Recommended VS Code Extensions</summary>

## Local

### Install recommended VS Code Extensions

1. In VS Code, press `Command + Shift + P` to open the Command Palette
2. Search and select **Shell Command: Install 'code' command in PATH**
3. Run the following in your terminal:
   ```bash
   cat .vscode/extensions.json | jq -r '.recommendations[]' | xargs -n 1 code --install-extension

   npm ci
   ```
4. Press `Command + Shift + P`, search for `Developer: Reload Window`, and select it so the workspace, TypeScript SDK, and extensions reload cleanly.

</details>
<details><summary>Dependency Updates - Week of 2026-05-25</summary>

## Local

#### Upgrade NodeJS to `24.16.0`
```bash
nvm install
nvm use
nvm alias default "$(cat .nvmrc)"
```

</details>
<details><summary>Dependency Updates - Week of 2026-05-18</summary>

## Manual Deployment Steps

### Before Deployment

#### Docker container `4.3.80` - choose exp3
```bash
npm run ecr:check-version
```

#### Upgrade Terraform to `1.15.4`
use either tfswitch or tfenv
```bash
tfswitch 1.15.4
```
```bash
tfenv install 1.15.4
tfenv use 1.15.4
```

</details>
<details><summary>PDF Generator IAM Scoping</summary>

## Manual Deployment Steps

### Before Deployment

#### Run an `account-specific` terraform deployment
```bash
npm run deploy:account-specific
```
</details>
<details><summary>Dependency Updates - Week of 2026-05-11</summary>

## Manual Deployment Steps

### Before Deployment

#### Docker container `4.3.79` - choose exp3
```bash
npm run ecr:check-version
```

#### Upgrade Terraform to `1.15.3`
use either tfswitch or tfenv
```bash
tfswitch 1.15.3
```
```bash
tfenv install 1.15.3
tfenv use 1.15.3
```

</details>
<details><summary>Dependency Updates - Week of 2026-05-04</summary>

## Manual Deployment Steps

### Before Deployment

#### Upgrade Terraform to `1.15.1`
use either tfswitch or tfenv
```bash
tfswitch 1.15.1
```
```bash
tfenv install 1.15.1
tfenv use 1.15.1
```

</details>

<details><summary>Dependency Updates - Week of 2026-04-27</summary>

## Manual Deployment Steps

### Before Deployment

#### Docker container `4.3.77` - choose exp7
```bash
npm run ecr:check-version
```

#### Upgrade Terraform to `1.15.0`

```bash
tfswitch 1.15.0
```

</details>
<details><summary>Support `--aws-only` Flag in the Environment Switcher</summary>

## Local

#### Migrate Local Environment Scripts to Support the `--aws-only` Flag

```bash
./scripts/run-once-scripts/migrate-environments.zsh
```
</details>
<details><summary>Dependency Updates - Week of 2026-04-20</summary>
## Manual Deployment Steps

### Before Deployment

#### Docker container `4.3.76` - choose exp5
```bash
npm run ecr:check-version
```

## Local

#### Upgrade NodeJS to `24.15.0`
```bash
nvm install
nvm use
nvm alias default "$(cat .nvmrc)"
```
</details>
<details><summary>Dependency Updates - Week of 2026-04-13</summary>

## Manual Deployment Steps

### Before Deployment

#### Docker container `4.3.75` - choose exp4
```bash
npm run ecr:check-version
```
</details>
<details><summary>9764 - Zero-Downtime Postgres Upgrades</summary>

## Manual Deployment Steps

### Before Deployment

#### Run an `account-specific` terraform deployment
```bash
npm run deploy:account-specific
```
</details>
<details><summary>Dependency Updates - Week of 2026-04-06</summary>

## Manual Deployment Steps

### Before Deployment

#### Docker container `4.3.74` - choose exp2
```bash
npm run ecr:check-version
```
</details>
<details><summary>Dependency Updates - Week of 2026-03-30</summary>

## Local

#### Upgrade NodeJS to `24.14.1`
```bash
nvm install
nvm use
nvm alias default "$(cat .nvmrc)"
```

#### Upgrade Terraform to `1.14.8`

```bash
tfswitch 1.14.8
```

## Manual Deployment Steps

### Before Deployment

#### Docker container `4.3.73` - choose exp4
```bash
npm run ecr:check-version
```

#### Set the value of the `ES_ENGINE_VERSION` secret in the [env]_deploy secrets in Secrets Manager to `OpenSearch_3.5`
```bash
scripts/secrets/update-secret.ts --key "ES_ENGINE_VERSION" --value "OpenSearch_3.5"
```

#### PROD & TEST ONLY! Set the value of the `ES_LOGS_ENGINE_VERSION` secret in the `account_deploy` secrets in Secrets Manager to `OpenSearch_3.5`
```bash
ENV=account scripts/secrets/update-secret.ts --key "ES_LOGS_ENGINE_VERSION" --value "OpenSearch_3.5"
```

#### PROD & TEST ONLY! Run an `account-specific` terraform deployment
```bash
npm run deploy:account-specific
```
</details>
<details><summary>Dependency Updates - Week of 2026-03-16</summary>

## Local

#### Upgrade Terraform to `1.14.7`

```bash
tfswitch 1.14.7
```

## Manual Deployment Steps

### Before Deployment

#### Docker container `4.3.72` - choose exp7
```bash
npm run ecr:check-version
```
</details>
<details><summary>Dependency Updates - Week of 2026-03-09</summary>

## Local

#### Upgrade NodeJS to `24.14.0`
```bash
nvm install
nvm use
nvm alias default "$(cat .nvmrc)"
```

#### Upgrade Terraform to `1.14.6`

```bash
tfswitch 1.14.6
```

## Manual Deployment Steps

### Before Deployment

#### Docker container `4.3.71` - choose exp2
```bash
npm run ecr:check-version
```
</details>
<details><summary>Dependency Updates - Week of 2026-02-23</summary>

## Manual Deployment Steps

### Before Deployment

#### Docker container `4.3.69` - choose exp2
```bash
npm run ecr:check-version
```
</details>
<details><summary>Dependency Updates - Week of 2026-02-16</summary>

## Local

#### Upgrade NodeJS to `24.13.1`
```bash
nvm install
nvm use
nvm alias default "$(cat .nvmrc)"
```

#### Upgrade Terraform to `1.14.5`

```bash
tfswitch 1.14.5
```

## Manual Deployment Steps

### Before Deployment

#### Docker container `4.3.68` - choose exp4

```bash
npm run ecr:check-version
```
</details>
<details><summary>Dependency Updates - Week of 2026-02-09</summary>

## Manual Deployment Steps

### Before Deployment

#### Docker container `4.3.67` - choose exp5

```bash
npm run ecr:check-version
```
</details>
<details><summary>Dependency Updates - Week of 2026-02-02</summary>

## Local

#### Upgrade NodeJS to `24.13.0`

```bash
nvm install
nvm use
nvm alias default "$(cat .nvmrc)"
```

## Manual Deployment Steps

### Before Deployment

#### Docker container `4.3.66` - choose exp7

```bash
npm run ecr:check-version
```
</details>
<details><summary>Dependency Updates - Week of 2026-01-27</summary>

## Manual Deployment Steps

### Before Deployment

#### Docker container `4.3.65` - choose exp7

```bash
npm run ecr:check-version
```
</details>
<details><summary>Dependency Updates - Week of 2026-01-05</summary>

## Local

#### Upgrade Terraform to `1.14.3`

```bash
tfswitch 1.14.3
```

## Manual Deployment Steps

### Before Deployment

#### Docker container `4.3.63` - choose exp2

```bash
npm run ecr:check-version
```
</details>
<details><summary>BUG 9609</summary>

## Manual Deployment Steps

#### Run an account-specific terraform deployment

```bash
npm run deploy:account-specific
```
</details>
<details><summary>Dependency Updates - Week of 2025-12-15</summary>

## Manual Deployment Steps

### Before Deployment

#### Docker container `4.3.62` - choose exp6

```bash
npm run ecr:check-version
```
</details>
<details><summary>DynamoDB Removal</summary>

## Local

#### Remove local DynamoDB installation

```bash
rm -rf .dynamodb
```
</details>
<details><summary>Dependency Updates - Week of 2025-12-08</summary>

## Local

#### Upgrade NodeJS to `24.12.0`

```bash
nvm install
nvm use
nvm alias default "$(cat .nvmrc)"
```

## Manual Deployment Steps

### Before Deployment

#### Docker container `4.3.61` - choose exp6

```bash
npm run ecr:check-version
```

</details>
<details><summary>Dependency Updates - Week of 2025-12-01</summary>

## Local

#### Upgrade NodeJS to `24.11.1`

```bash
nvm install
nvm use
nvm alias default "$(cat .nvmrc)"
```

## Manual Deployment Steps

### Before Deployment

#### Docker container `4.3.60` - choose exp3

```bash
npm run ecr:check-version
```

</details>
<details><summary>Dependency Updates - Week of 2025-11-24</summary>

## Manual Deployment Steps

### Before Deployment

#### Deploy docker container `4.3.59` from exp5

```bash
npm run deploy:ci-image:from exp5
```

#### Set the value of the `ES_ENGINE_VERSION` secret in the [env]_deploy secrets in Secrets Manager to `OpenSearch_3.3`

```bash
scripts/secrets/update-secret.ts --key "ES_ENGINE_VERSION" --value "OpenSearch_3.3"
```

#### PROD & TEST ONLY! Set the value of the `ES_LOGS_ENGINE_VERSION` secret in the `account_deploy` secrets in Secrets Manager to `OpenSearch_3.3`

```bash
ENV=account scripts/secrets/update-secret.ts --key "ES_LOGS_ENGINE_VERSION" --value "OpenSearch_3.3"
```

#### PROD & TEST ONLY! Run an `account-specific` terraform deployment

```bash
npm run deploy:account-specific
```

</details>
