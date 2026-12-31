# Dependency Updates

## Overview

Each week we rotate a few of the routine process and maintenance chores between team members. This is tracked using a schedule posted to the USTC out of office calendar.

At the moment, the only task we rotate is updating dependencies. As an open-source project, we rely on external libraries which get updates frequently. These include JavaScript Library Updates and Infrastructure as Code Libraries as described below. Follow the [PR workflow](./pr-workflow.md) like any other change.

> After changes are made to any dependencies, deploy to the **dev** environment (`develop` in CircleCI) to verify that all tests pass!

## Dependency Update Steps

### 1. Update all package.json files

**Note**: The DAWSON repository contains three package.json files that must be updated. They are:

- `./package.json`
- `./web-api/runtimes/puppeteer/package.json`
- `./web-api/terraform/modules/batch/docker-image/package.json`

1. Before running the `upgrade-npm-packages.ts` script, ensure that all packages listed in the caveats section below are in parity with the caveats list in the `upgrade-npm-packages.ts` file. Any package documented as held that is missing from the script's `caveats` array will be upgraded to its latest version. As of 10/13/2026, the script and docs are in sync; `@opensearch-project/opensearch` was added to the script this rotation after being documented as held on 10/2/2026 without a matching script entry.

   - As of 11/09/2026, the script and docs are in sync; `recharts` and `@recharts/devtools` were removed from the script's `caveats` array after `@recharts/devtools@0.0.19` began accepting `recharts ^3.9.0` (which includes our pinned **3.10.1**).
   - As of 12/09/2026, the script and docs are in sync; no `caveats` changes this rotation.
   - As of 12/30/2026, the script and docs are in sync; `@typescript/native`, `inquirer`, and `@codegenie/serverless-express` were added to the script's `caveats` array. The script now also matches aliased packages, which `npm outdated` reports as `<alias>:<package>@<version>`.

1. You can use the `upgrade-npm-packages.ts` script for this process if you would like. Run the script in each directory containing a package.json:
   ```bash
   # Run these in order to avoid having to manually navigate to each package.json location

   # Root package.json
   node scripts/npm/upgrade-npm-packages.ts

   # web-api/runtimes/puppeteer/package.json
   (cd web-api/runtimes/puppeteer && node ../../../scripts/npm/upgrade-npm-packages.ts)

   # web-api/terraform/modules/batch/docker-image/package.json
   (cd web-api/terraform/modules/batch/docker-image && node ../../../../../scripts/npm/upgrade-npm-packages.ts)
   ```

1. After running, ensure all three package.json files are updated.

#### 1.1 Run `npm outdated`

This command informs us of minor and major version updates that we need to update manually. For major updates, there are often breaking API changes that require refactoring.

#### 1.2 Run `npm audit`

This command informs us of known security vulnerabilities. If transitive dependencies are vulnerable, use the overrides block in `package.json` to specify version overrides. If a dependency is vulnerable and has no fix, consider replacing it with an alternative.

> **Why am I seeing a medium severity for `quill`?**
> Quill is used as our rich text editor for open text submissions. It currently has a potential XSS vulnerability if used incorrectly. This vulnerability can be avoided by using getContents/setContents in combination with the quill delta. Currently we are not at risk for how we are using Quill and this vulnerability is actively being disputed: https://github.com/quilljs/quill/issues/3364

> **Why am I seeing a vulnerability for `aws-sdk` v2 or `cognito-local`?**
> These are dev dependencies with known vulnerabilities. The aws-sdk v2 vulnerability doesn't affect our use case as it's related to region parameter validation and we're only using it for local development/testing.

> **Why am I seeing a low severity for `koa` or `s3rver`?**
> `koa` 2.x is a dependency of `s3rver` **4.0.4**, which we use only as the local S3 server. `s3rver` **5.x** uses `koa` 3, so a major upgrade of `s3rver` can clear this finding. `npm outdated` does not report `s3rver`, because we install it from GitHub, so check its releases manually.

#### 1.3 Approve or deny scripts as needed

Once we upgrade to `npm` v12, package install scripts will be opt-in instead of automatically being allowed to run. As of v11, we can approve deny scripts using `npm approve-scripts <pkg>` or `npm deny-scripts <pkg>`, so for the week of 7/13/2026 we approved the following packages and denied the rest: `cypress` and `puppeteer`. Note the approvals are version-specific, so these packages will likely have to be reapproved when they are upgraded.

- As of 12/09/2026: re-approved `cypress@16.5.1` and `puppeteer@25.19.0` with `npm install-scripts approve cypress puppeteer` (npm 11.21 also accepts `npm approve-scripts`). The command replaces the stale entries for the old versions in `allowScripts`. Run `npm install-scripts ls` afterwards; it should report no packages with unreviewed install scripts.
- As of 12/30/2026: re-approved `cypress@16.7.0`. `puppeteer` did not change.

### 2. Update third-party dependencies

#### 2.1 Update Node.js version

DAWSON uses the version of Node.js specified in `.nvmrc`. Consult the [documentation](https://nodejs.org/en/about/previous-releases) to determine if an upgrade is required.

When updating Node.js, keep in mind:

- Only update to newer patch or minor versions within the current major version
- Do not update to odd-numbered releases since they become unsupported after six months
- Do not update to the next even-numbered major version until it enters Active LTS status
- Do not update to the next even-numbered major version until it is offically supported by AWS Lambda. [Supported Runtimes](https://docs.aws.amazon.com/lambda/latest/dg/lambda-runtimes.html)

 To update Node.js:

 1. Update the version in `.nvmrc`.
 1. Manually update the `"engines"` property in:
   - `./package.json`
   - `./web-api/runtimes/puppeteer/package.json`
 1. Manually update the images in:
   - `./Dockerfile`
   - `./web-api/runtimes/puppeteer/Dockerfile`
   - `./web-api/terraform/modules/batch/docker-image/Dockerfile`
 1. Manually update the Node.js version defined for the `docker-image-zipper` step in:
   - `./.circleci/config.yml`
 1. Update the node version used by our lambdas.
   - `web-api/terraform/modules/lambda/lambda.tf`
   - `web-api/terraform/modules/api/layers.tf`
 1. Update the `CHANGES.md` file with instructions for installing this NodeJS version locally. See [df83cf3](https://github.com/ustaxcourt/ef-cms/commit/df83cf3db69f2c6149cbef3ae213db488822cc2b) for an example.

 When updating Node.js, also consider `@ustaxcourt/payment-portal`:

 - If the Node.js upgrade stays within the published `@ustaxcourt/payment-portal` `engines.node` range (for example, a patch/minor update within the same major version), no `payment-portal` update is required.
 - If the Node.js upgrade falls outside the published `engines.node` range (for example, moving to a new major version), then `@ustaxcourt/payment-portal` must be updated and published with a compatible `engines.node` range before `npm ci` in ef-cms will succeed without engine workarounds.

- As of 11/09/2026: Node **24.22.2** is available on nodejs.org, but there is no matching `cypress/browsers` tag on Docker Hub for **24.22.2** yet. Held at **24.22.1** in `.nvmrc` and the CI `Dockerfile` until a `node-24.22.2` (or compatible) `cypress/browsers` image is published.
- As of 11/19/2026: Node 24.22.3 is available, but there's still no matching cypress/browsers image. Held at 24.22.1.
- As of 12/09/2026: Held at **24.22.1**. The move to Node **26.15.0** (a security release of the 26.x 'Lithium' line, Active LTS since 26.13.0 on 10/28/2026) was attempted this rotation and backed out so the rest of the rotation could deploy and be tested; it is planned for the next rotation. Everything below was verified on 26.15.0 and can be reused:
  - `@ustaxcourt/payment-portal@1.0.1` declares `engines.node` `>=24.12.0 <25.0.0`. Because `.npmrc` sets `engine-strict=true`, `npm ci` fails with `EBADENGINE` on Node 26, locally and in the CircleCI `build` step. `ustc-payment-portal` is publishing **1.1.0** with an `engines.node` range that includes 26.x; the Node 26 rotation must pin that version (and regenerate `package-lock.json` with a plain `npm ci`) in the same PR. Every other package in the three lockfiles accepts 26.15.0.
  - AWS Lambda supports `nodejs26.x`, and the pinned AWS Terraform provider (**6.75.0**) already accepts it for `runtime` (`web-api/terraform/modules/lambda/lambda.tf`) and `compatible_runtimes` (`web-api/terraform/modules/api/layers.tf`), so the provider does not need to change. Node 26.15.0 bundles npm 11.21.3, which fits the existing npm range. `@types/node` moves to the latest 26.x.
  - Docker images: `cypress/browsers:node-26.15.0-chrome-158.0.8127.107-1-ff-162.0-edge-158.0.4370.61-1` was published 12/09/2026 (Debian 13 trixie, so the `postgres:17.5-trixie` pins in §5.2 are unaffected). On 12/09/2026 Docker Hub had no `node:26.15.0`, `node:26.15.0-slim`, or `cimg/node:26.15.0` tags yet (`nodejs/docker-node` merged the 26.15.0 bump that morning; 26.14.0 tags exist). The `docker-image-zipper` job (`cimg/node`), the Puppeteer runtime `Dockerfile` (`node:*-slim`), and the Batch `Dockerfile` (`node:*`) must move with the Lambda runtime, because `esbuildLambda.mjs` bundles native `.node` files into the Lambda zips and `NODE_MODULE_VERSION` changes to 147 on Node 26.
  - Node 25 and 26 breaking changes reviewed: `_stream_*` modules and `http.Server.prototype.writeHeader()` removed, `module.register()` runtime-deprecated, Undici 8. Node 26 also enforces non-configurable globals in `vm` contexts, so unit tests that `delete` jsdom's `window` or `document` throw `TypeError: Cannot delete property`; `setUserAction.test.ts` and `getScannerInterface.test.ts` were rewritten this rotation to avoid that and pass on both 24 and 26. On 26.15.0 the full lint, type-check, unit suites, client/public builds, Lambda bundles, local stack, client integration suite, and Cypress smoke specs all passed with those two fixes.
- As of 12/30/2026: Node is **26.15.1**, from the 12/21/2026 rotation. It is the latest 26.x release.

#### 2.2 Update `Dockerfile` as needed

Check if updates are necessary for the main `Dockerfile`. We base this image on `cypress/browsers`, a debian linux image that contains the latest (headless) versions of Chrome, Firefox, and Edge.

- Base image - `cypress/browsers`
  - Check [DockerHub](https://hub.docker.com/r/cypress/browsers/tags?page=1&name=node-24) if an update is available for the current node version the project is using
  - Change the `FROM` line in the `Dockerfile` to use the new version
- `terraform`
  - Check the [Terraform site](https://developer.hashicorp.com/terraform/install) if an update is available
  - Change the version of the `terraform.zip` that we retrieve in `./Dockerfile`
  - Change the version in `scripts/verify-terraform-version.sh`
- `aws-cli`
  - Check for the latest 2.x version of the [AWS CLI](https://github.com/aws/aws-cli/tags)
  - Change the version of the `awscliv2.zip` that we retrieve in `./DockerFile`

- As of 12/09/2026: AWS CLI updated from 2.43.2 to **2.43.5**. Terraform was not changed this rotation, per operator direction; **1.17.3** is still the latest release.
- As of 12/30/2026: AWS CLI updated from 2.44.5 to **2.44.10**. Terraform **1.17.3** is still the latest release. The CI image tag is **4.3.110**, because the 12/21/2026 rotation uses 4.3.109. Before you choose a tag, check the open dependency PRs for tags that are already in use.

#### 2.3 Publish new ECR docker image if needed

If the `Dockerfile` has changed, you will need to build a new docker image and publish it to the **dev** environment's ECR first. We always publish CI images to dev before promoting them to other environments so vulnerability scanning can target the exact image tag that CircleCI will run—not a one-off rebuild that may not match what deploys. See [Appendix: CI images, scanning, and dev](#appendix-ci-images-scanning-and-dev).

1. Increment the docker image version being used in `.circleci/config.yml` in the `&efcms-docker-image` variable. See [PR #5980](https://github.com/ustaxcourt/ef-cms/pull/5980/files#diff-78a8a19706dbd2a4425dd72bdab0502ed7a2cef16365ab7030a5a0588927bf47) for an example.
1. Review previously accepted container vulnerability findings and reassess any that may be affected by dependency or image changes. Refer to [Container Finding Triage](./security/container-findings-triage.md) for guidance.
1. Select the **dev** environment. Use the [environment switcher](./additional-resources/environment-switcher.md) to load AWS credentials for dev (`develop` in CircleCI; `dev` or `develop` both work with the switcher):
   ```bash
   . scripts/env/set-env.zsh dev
   ```
1. Publish a docker image tagged with the incremented version number to ECR:
   ```bash
   npm run deploy:ci-image
   ```
1. To verify the image was published, run:
   ```bash
   aws ecr describe-images --repository-name ef-cms-us-east-1 --query 'sort_by(imageDetails,& imagePushedAt)[-1].imageTags[0]'
   ```
1. If you run into any errors similar to 'At least one invalid signature was encountered', try running `docker builder prune` or `docker system prune` on your local machine. https://stackoverflow.com/questions/62473932/at-least-one-invalid-signature-was-encountered

   > Refer to [ci-cd.md](ci-cd.md#docker) for more info on this as needed

1. Update the `CHANGES.md` file with instructions for promoting this new docker image from **dev** to other environments (for example with `npm run deploy:ci-image:from dev`). See [df83cf3](https://github.com/ustaxcourt/ef-cms/commit/df83cf3db69f2c6149cbef3ae213db488822cc2b) for an example.

### 3. Update Terraform AWS provider

Check if there is an update to the Terraform AWS provider and update our `.tf` files to use the [latest version](https://registry.terraform.io/providers/hashicorp/aws/latest) of the provider.

1. Search the entire project for `source  = "hashicorp/aws"` and make sure it's set to the latest version. For example, some of these files have the AWS provider defined:
   - `./web-api/terraform/modules/worker/providers.tf`

1. Change the version of the AWS provider using two decimal notation (e.g. `6.19.0`) to ensure providers only increment patch versions automatically

> **As of 12/30/2026:** No change. We use **6.75.0**, from the 12/21/2026 rotation. It is still the latest release.

### 4. Update Terraform OpenSearch provider

Check if there is an update to the Terraform OpenSearch provider and update our `.tf` files to use the [latest version](https://registry.terraform.io/providers/opensearch-project/opensearch/latest) of the provider.

1. Search the entire project for `source  = "opensearch-project/opensearch"` and make sure it's set to the latest version. For example, these files have the OpenSearch provider defined:
   - `web-api/terraform/applyables/account-specific/account-specific.tf`
   - `web-api/terraform/modules/kibana/providers.tf`
1. Change the version of the OpenSearch provider

> **As of 12/09/2026:** Not updated this rotation, per operator direction. **2.6.0** is still the latest release.
>
> **As of 12/30/2026:** No change. We use **2.6.0**, which is still the latest release.

### 5. Update PostgreSQL
Check to see if there is an updated version of the Aurora RDS postgres engine available.

> **Never get ahead of `prod` and `test`.** Local Docker, GitHub Actions service containers, the `RDS_ENGINE_VERSION` default, and experimental Aurora clusters must stay on the same Postgres version that `prod` and `test` run (as of 10/13/2026: **17.5**, pinned as `postgres:17.5-trixie`). A newer engine being available is not a reason to bump anything in a routine rotation; note it in the PR and leave every pin unchanged. An engine upgrade is a planned change that the team schedules for `test` and `prod` together, using the steps below.

> **As of 11/09/2026:** No change — still **17.5** (`postgres:17.5-trixie`); leave every pin unchanged this rotation.

> **As of 11/19/2026:** No change — still **17.5** (`postgres:17.5-trixie`) in local Docker, GitHub Actions, and the `RDS_ENGINE_VERSION` default. Aurora now offers **17.11** (latest 17.x minor) and **18.5** (latest major) in us-east-1; neither has been scheduled for `test`/`prod`.

> **As of 12/09/2026:** No change — still **17.5** (`postgres:17.5-trixie`) everywhere. The Aurora PostgreSQL release notes now list **18.6** as the newest 18.x; no engine upgrade has been scheduled for `test`/`prod`. The CI base image is unchanged (`cypress/browsers:node-24.22.1-…`, Debian trixie), and the Node 26 image checked for the next rotation (§2.1) is also trixie, so the `-trixie` image suffix stays.

When the team schedules an engine upgrade, we'll need to update postgres in deployed environments, locally, and in GitHub Actions together.

1. Select the **dev** environment. Use the [environment switcher](./additional-resources/environment-switcher.md) to load AWS credentials for dev and retrieve a fresh access key:
   ```bash
   . scripts/env/set-env.zsh dev
   ```
1. Determine the current Aurora RDS postgres engine version in this environment:
   ```bash
   aws rds describe-db-clusters --db-cluster-identifier "${ENV}-dawson-cluster" --query "DBClusters[0].EngineVersion" --region us-east-1 --output text
   ```
1. Check the list of available Aurora RDS postgres engine versions:
   ```bash
   aws rds describe-db-engine-versions --engine aurora-postgresql --query '*[].[EngineVersion]' --output text
   ```

#### 5.1 Update the Aurora RDS PostgreSQL engine to the latest version in a deployed environment

If a postgres engine update is available, we'll need to update the postgres engine in deployed environments.

1. Set the value of the `RDS_ENGINE_VERSION` secret in the `[env]_deploy` secrets in Secrets Manager:
   ```bash
   scripts/secrets/update-secret.ts --key "RDS_ENGINE_VERSION" --value "99.9"
   ```
1. Run a deployment to **dev** (for example by pushing your code changes to the `develop` branch). Click on the `deploy` job and watch its output. Keep this CircleCI tab open.
1. In a new tab, log in to the **dev** AWS console, navigate to Aurora RDS, and keep an eye on the progress of the blue/green deployment. Keep this AWS console tab open.
1. Wait until the data is copying and then, in a new tab, log in to the DAWSON **dev** environment and create or edit some data (file a document to an existing case, edit case metadata, edit a docket entry, etc.)
1. In the same DAWSON tab, prepare a similar edit that does not overwrite the previous edit. Do not submit it yet, and keep this DAWSON tab open.
1. Once the blue/green deployment is nearly complete in the AWS console tab, closely watch the output of the `upgrade-rds-engine-version.sh` script in CircleCI.
1. When you see the log messages "`Status: AVAILABLE`" and "`Blue/Green deployment is available. Initiating switchover...`", submit your edit in the DAWSON tab.
1. Observe that the edit will not complete in the DAWSON tab until soon after you see the "`Switchover completed successfully!`" log message in the CircleCI tab.
1. In the DAWSON tab, ensure the integrity of both previous edits.
1. Describe the required manual deployment step in the dependency updates pull request. See [PR #9899](https://github.com/ustaxcourt/ef-cms/pull/9899) for an example.
1. Describe the same manual deployment step in the `CHANGES.md` file. See [c702a02](https://github.com/ustaxcourt/ef-cms/commit/c702a02cd267d0325884febc739c04ceb6b0e0d2) for an example.

#### 5.2 Determine the correct Docker image tag for PostgreSQL

We run postgres via Docker locally and in GitHub Actions. The postgres image we use needs to match the version of postgres to which we are upgrading and the version of debian on which our docker container is based.

1. Determine the Debian version our `./Dockerfile` inherits by running:
   ```bash
   docker run --rm "cypress/browsers:$(cat ./Dockerfile | grep 'FROM cypress/browsers' | cut -d':' -f2)" cat /etc/os-release | grep VERSION_CODENAME
   ```
1. Check to see which tags are available for the `postgres` image by visiting the [Docker Hub postgres tags page](https://hub.docker.com/_/postgres/tags) or by running:
   ```bash
   curl -s "https://registry.hub.docker.com/v2/repositories/library/postgres/tags?page_size=100" | jq -r '.results[].name' | sort -V
   ```
1. The correct tag to use is the target version of postgres plus the Debian codename from step 1 (e.g. `17.5-trixie` when the CI `cypress/browsers` base is Debian trixie). Generally, the `postgres` images in Dockerhub will have newer versions of postgres than Aurora RDS has available, so don't be alarmed by this discrepancy. Keep local Docker, GHA service containers, and Aurora `RDS_ENGINE_VERSION` on the same major.minor as prod/test — do not advance local or **dev** ahead of deployed environments.

#### 5.3 Update PostgreSQL to the latest version locally

If a postgres update is available, we'll need to update postgres locally.

1. Set the value of the `image` property in `web-api/src/persistence/postgres/docker-compose.yml` and `./docker-compose.yml` to correspond to the correct Docker image.
1. Run the api locally to verify:
   ```bash
   npm run start:api
   ```

#### 5.4 Update PostgreSQL to the latest version in github actions

If a postgres update is available, we'll need to update postgres in github actions.

1. Search the project for `image: postgres` and make sure it's set to the latest version. For example, some files in the `.github/workflows` directory will need to be updated.

### 6. Update OpenSearch
Check to see if there is an updated version of OpenSearch available. If an update is available, we'll need to update OpenSearch locally, in github actions, and in deployed environments.

1. Select the **dev** environment. Use the [environment switcher](./additional-resources/environment-switcher.md) to load AWS credentials for dev and retrieve a fresh access key:
   ```bash
   . scripts/env/set-env.zsh dev
   ```
1. Determine the current OpenSearch engine version in this environment:
   ```bash
   aws opensearch describe-domain --domain-name "efcms-search-${ENV}-${SOURCE_TABLE_VERSION}" --query "DomainStatus.EngineVersion" --output text
   ```
1. Use the AWS CLI to list the available versions of OpenSearch:
   ```bash
   aws opensearch list-versions
   ```

#### 6.1 Update OpenSearch to the latest version in a deployed environment

If an OpenSearch update is available, we'll need to update OpenSearch in deployed environments.

1. Run the OpenSearch indices report and note the indices and aliases in this deployed environment:
   ```bash
   scripts/reports/indices.ts
   ```
1. Set the value of the `ES_ENGINE_VERSION` secret in the `[env]_deploy` secrets in Secrets Manager:
   ```bash
   scripts/secrets/update-secret.ts --key "ES_ENGINE_VERSION" --value "OpenSearch_99.9"
   ```
1. Run a deployment to **dev**.
1. While the OpenSearch upgrade is being performed (during the `allColors` terraform deployment), verify cluster is still functional by running search smoketests against current color:
   ```bash
   scripts/tests/run-cypress.ts --file cypress/deployed-and-local/integration/advancedSearch/search.cy.ts
   ```
1. After the deployment's `cleanup` job is finished, rerun the OpenSearch indices report and ensure that all indices are present and populated, and that the aliases are configured as expected:
   ```bash
   scripts/reports/indices.ts
   ```
1. Set the default OpenSearch version for new environments and accounts in `scripts/secrets/create-env-secrets.helpers.ts` (and its test) and `scripts/secrets/create-account-secrets.ts`.
1. Describe the required manual steps in the dependency updates pull request. Be sure to indicate that `test` and `prod` will also need an `account-specific` deployment to update their `info` clusters' OpenSearch engine version as well. See [PR #9427](https://github.com/ustaxcourt/ef-cms/pull/9427) for an example.
1. Describe the same manual steps in the `CHANGES.md` file. See [c702a02](https://github.com/ustaxcourt/ef-cms/commit/c702a02cd267d0325884febc739c04ceb6b0e0d2) for an example.

#### 6.2 Update OpenSearch to the latest version locally

If an OpenSearch update is available, we'll need to update OpenSearch locally.

1. Set the value of the `image` property in `web-api/elasticsearch/docker-compose.yml` and `./docker-compose.yml` to correspond to the new version number.
1. Run the api locally to verify:
   ```bash
   npm run start:api
   ```

#### 6.3 Update OpenSearch to the latest version in github actions

If an OpenSearch update is available, we'll need to update OpenSearch in github actions.

1. Search the project for `opensearch-version:` and make sure it's set to the latest version in `.github/actions/dawson-app-setup/action.yml`.

> **As of 10/13/2026:** Amazon OpenSearch Service supports up to **OpenSearch_3.7** ([release notes, July 29, 2026](https://docs.aws.amazon.com/opensearch-service/latest/developerguide/release-notes.html)). Upstream **3.8.0** and **3.9.0** are on Docker Hub but are not yet AWS engine options. From **dev** (`. scripts/env/set-env.zsh dev`), confirm with `aws opensearch list-versions` and compare to `aws opensearch describe-domain --domain-name "efcms-search-${ENV}-${SOURCE_TABLE_VERSION}" --query "DomainStatus.EngineVersion" --output text`. Repo pins already match the AWS maximum: `ES_ENGINE_VERSION` default `OpenSearch_3.7` in `scripts/secrets/create-env-secrets.ts`, local `opensearchproject/opensearch:3.7.0` in `docker-compose.yml` and `web-api/elasticsearch/docker-compose.yml`, and `opensearch-version: 3.7.0` in `.github/actions/dawson-app-setup/action.yml`. No §6.1 secret update, indices report, deploy, or local/GHA bump this rotation.

> **As of 11/09/2026:** No change — AWS engine maximum still **OpenSearch_3.7**; repo pins unchanged; no §6.1 secret update, indices report, deploy, or local/GHA bump this rotation.

> **As of 12/09/2026:** Amazon OpenSearch Service added **OpenSearch 3.8 and 3.9** on November 20, 2026 ([release notes](https://docs.aws.amazon.com/opensearch-service/latest/developerguide/release-notes.html)). Repo pins are still **3.7** (`ES_ENGINE_VERSION`, local Docker, and GitHub Actions). The engine upgrade was not part of this rotation, which also moves Node.js to a new major version. Plan the §6.1–§6.3 upgrade on its own, and revisit the `@opensearch-project/opensearch` client hold at the same time.

> **As of 12/30/2026:** Upgraded from **3.7** to **3.9**, the newest version that AWS supports. Updated `ES_ENGINE_VERSION` in **dev**, the defaults in `scripts/secrets/create-env-secrets.helpers.ts` and `scripts/secrets/create-account-secrets.ts`, both Docker Compose files, and `opensearch-version` in `.github/actions/dawson-app-setup/action.yml`. The steps for the other environments are in `CHANGES.md`. The `@opensearch-project/opensearch` client is still held at **3.6.0**.

### 7. Wrap up

- Check through the list of caveats to see if any of the documented issues have been resolved.

- Validate updates by deploying to **dev**

### 8. Update CI security tool versions

**Background:** We update all CI tool versions manually as part of the monthly dependency rotation. This covers two categories:

- **GitHub Actions `uses:` pins** — action version tags in `.github/workflows/` files
- **Inline tool versions** — tools pinned in `run:` steps or `container:` blocks that are not visible to any automated tooling

Do all of these together in a single PR each month. To see whether this month's update has already been done, check when the pins last changed:

```bash
git log --format='%ad %an %s' --date=short -- .github/workflows .github/actions | head -20
```

As of 10/13/2026, these were last updated in the week of 10/12/2026 rotation.

As of 11/09/2026, Semgrep and Checkov were bumped in `security-sast.yml` during the week of 11/09/2026 rotation; GitHub Actions `uses:` pins unchanged.

As of 11/19/2026, Checkov was bumped to **3.4.5** in `security-sast.yml`. All GitHub Actions `uses:` pins are on their latest major, except the `composite-coverage.yml` pins noted below. Gitleaks, lockfile-lint, and shellcheck are already latest.

As of 12/09/2026 (December monthly update): Semgrep **1.185.0 → 1.188.0**, Checkov **3.4.5 → 3.4.14**, shellcheck **0.11.0 → 0.12.0**, and lockfile-lint **5.1.0 → 5.1.1**. Gitleaks **8.30.1** and `aquasecurity/trivy-action` **v0.36.0** are already latest. All other `uses:` pins are on their latest major, except the `composite-coverage.yml` pins noted below. shellcheck 0.12.0 adds new checks (SC2336–SC2341). `run-shellcheck.sh` fails only on error-severity findings, so confirm the Shellcheck job on the PR.

#### 8.0 GitHub Actions `uses:` pins (manual — monthly)

These are the `uses: owner/action@vX.Y.Z` lines in every workflow file. Check and update each one manually.

**Actions used across security workflows:**

| Action | Where used | Check releases |
|---|---|---|
| `actions/checkout` | All security workflows | [releases](https://github.com/actions/checkout/releases) |
| `actions/upload-artifact` | All security workflows | [releases](https://github.com/actions/upload-artifact/releases) |
| `actions/cache/restore`, `actions/cache/save` | `dawson-node-bootstrap` action | [releases](https://github.com/actions/cache/releases) |
| `actions/setup-node` | `dawson-node-bootstrap` action | [releases](https://github.com/actions/setup-node/releases) |
| `actions/setup-python` | `security-sast.yml` (Checkov job) | [releases](https://github.com/actions/setup-python/releases) |
| `actions/dependency-review-action` | `security-supply-chain.yml` | [releases](https://github.com/actions/dependency-review-action/releases) |
| `github/codeql-action/init`, `analyze` | `security-sast.yml`; SARIF upload is centralized in `dawson-upload-sarif` | [releases](https://github.com/github/codeql-action/releases) |
| `ankane/setup-opensearch` | `dawson-app-setup` action | [releases](https://github.com/ankane/setup-opensearch/releases) |
| `zaproxy/action-api-scan` | `security-dast.yml` | [releases](https://github.com/zaproxy/action-api-scan/releases) |
| `zaproxy/action-full-scan` | `security-dast.yml` | [releases](https://github.com/zaproxy/action-full-scan/releases) |
| `zaproxy/action-baseline` | `security-dast.yml` | [releases](https://github.com/zaproxy/action-baseline/releases) |
| `aquasecurity/trivy-action` | `dawson-trivy-image-scan` action and `security-supply-chain.yml` | [releases](https://github.com/aquasecurity/trivy-action/releases) |

**Other actions:**

| Action | Where used | Check releases |
|---|---|---|
| `actions/download-artifact` | `job_check-coverage.yml`, `job_persist-test-file-times.yml` | [releases](https://github.com/actions/download-artifact/releases) |
| `geekyeggo/delete-artifact` | `job_check-coverage.yml` | [releases](https://github.com/GeekyEggo/delete-artifact/releases) |
| `runforesight/workflow-telemetry-action` | `template_app*.yml`, `template_no-app*.yml`, `pdfs.yml` | [releases](https://github.com/runforesight/workflow-telemetry-action/releases) |
| `actions/create-github-app-token` | `composite-coverage.yml` | [releases](https://github.com/actions/create-github-app-token/releases) |
| `stefanzweifel/git-auto-commit-action` | `composite-coverage.yml` | [releases](https://github.com/stefanzweifel/git-auto-commit-action/releases) |
| `jpb06/coverage-badges-action` | `composite-coverage.yml` | [releases](https://github.com/jpb06/coverage-badges-action/releases) |

> `composite-coverage.yml` only runs after a PR merges to `staging`, so PR checks can't validate changes to its actions. Update those in a separate PR and watch the next `staging` merge. As of 10/13/2026, `actions/create-github-app-token` (v1, latest v3) and `stefanzweifel/git-auto-commit-action` (v5, latest v7) are behind by major versions for this reason.

> As of 11/09/2026, those `composite-coverage.yml` action pins are still behind by major versions for the same reason.

**Steps to update a `uses:` pin:**

1. Check the releases page for the action (links above).
2. Find the latest stable release version tag (e.g. `v4.2.0`).
3. Search the project for the current version string:
   ```bash
   grep -r "owner/action-name@" .github/
   ```
4. Update every occurrence to the new version tag.
5. Verify CI passes before merging.

> **Important:** Some actions are centralized in reusable composite actions. Update the action definition rather than copying a version change into each caller.

#### 8.0.1 Container images in `services:` blocks (manual — monthly)

These are Docker images used as service containers in workflow jobs (e.g. the Postgres sidecar). They are separate from `uses:` pins.

| Image | Where used | How to update |
|---|---|---|
| `postgres` | `security-dast.yml` (dast-api, dast-web), all `template_app*.yml` workflows | See §5.4 above — keep in sync with local and CircleCI postgres version |

> GHA service containers are pinned to `postgres:17.5-trixie` to match local `docker-compose.yml` and Aurora `RDS_ENGINE_VERSION` (`17.5` on prod/test). Keep these in sync per §5.2–§5.4; do not bump local/GHA/exp ahead of prod/test.

#### 8.1 Semgrep container image

Used in: `.github/workflows/security-sast.yml`

1. Check the latest release at [https://github.com/semgrep/semgrep/releases](https://github.com/semgrep/semgrep/releases)
1. Search the project for `semgrep/semgrep:` and update the version tag. For example:
   ```yaml
   image: semgrep/semgrep:1.190.0
   ```

#### 8.2 Checkov pip install

Used in: `.github/workflows/security-sast.yml`

1. Check the latest release at [https://pypi.org/project/checkov/](https://pypi.org/project/checkov/)
1. Search the project for `checkov==` and update the version. For example:
   ```bash
   pip install checkov==3.4.15
   ```
1. After bumping, verify the Checkov CI job still passes — Checkov minor versions occasionally change CLI flag behavior.

#### 8.3 Gitleaks binary download

Used in: `.github/actions/dawson-gitleaks/action.yml`

1. Check the latest release at [https://github.com/gitleaks/gitleaks/releases](https://github.com/gitleaks/gitleaks/releases)
1. Update the `version` input in `.github/actions/dawson-gitleaks/action.yml`. For example:
   ```yaml
   version: 8.30.1
   ```
   The download URL and archive filename are derived from this value.

#### 8.4 lockfile-lint npx

Used in: `.github/workflows/security-supply-chain.yml` (line 61)

1. Check the latest release at [https://www.npmjs.com/package/lockfile-lint](https://www.npmjs.com/package/lockfile-lint)
1. Search the project for `lockfile-lint@` and update the version. For example:
   ```bash
   npx lockfile-lint@5.1.1 \
   ```

#### 8.5 shellcheck binary

Used in: `.github/workflows/security-sast.yml` — installed via `curl` in the `shellcheck` job

1. Check the latest release at [https://github.com/koalaman/shellcheck/releases](https://github.com/koalaman/shellcheck/releases)
2. Search the project for `SHELLCHECK_VERSION=` and update the version variable. For example:
   ```bash
   SHELLCHECK_VERSION=0.12.0
   ```
3. The install URL and filename derive from the variable automatically — no other changes needed.

> **Note:** The `opensearch-version:` input in `dawson-app-setup` is covered by §6.3 above. The `image: postgres` service container in `security-dast.yml` is covered by §5.4 above. GitHub Actions `uses:` pins (including `aquasecurity/trivy-action`, `zaproxy/*`, `github/codeql-action`) are covered by §8.0 above.

### 9. Write the pull request description

Reviewers use the dependency PR description to plan testing, so it has a consistent structure. Copy it from the most recent merged rotation PR (for example [#10476](https://github.com/ustaxcourt/ef-cms/pull/10476)):

- **Package tables**, grouped by `package.json` location (main runtime dependencies, main development dependencies, Puppeteer runtime, Batch docker image). For each package, give the version change, bump type, purpose, where it's used in DAWSON, and what to test. `@aws-sdk/*` packages can share one row.
- **Infrastructure updates**: Dockerfile base image, AWS CLI, Terraform, CI image, Terraform providers, and CI tool versions.
- **Manual deployment steps**, matching the new `CHANGES.md` block.
- **Manual verification results**: the application flows you exercised locally and in **dev**, each naming the dependencies it covers, checked off as you complete them.
- **The dependencies checklist** below, in place of the default PR template checklist.

```markdown
## Dependencies Checklist

- [ ] I have listed the updated packages, their purpose, where they are used, and the plain-language application areas to test (packages under @aws-sdk are optional to list for brevity).
- [ ] Mandatory manual testing: I have exercised the affected application areas listed above:
  - [ ] Locally
  - [ ] In **dev** after deploying this branch
- [ ] I have built and pushed a new Docker image from the `Dockerfile` to **dev**'s ECR if needed, and updated `CHANGES.md` with instructions to promote the image from dev.
- [ ] I have reviewed and updated caveats/hand-managed dependencies as needed.
- [ ] I have successfully deployed the dependencies branch to **dev**.
- [ ] I have created new Devex/Opex tickets addressing further issues for examination as needed.
```

## Configurations
**Safe to upgrade, but we use a non-standard configuration intentionally**

### Husky
- As of Jan 21st, 2026: If `husky install` runs on the `postinstall` script, Husky will throw a warning stating `Husky install in postinstall is deprecated, use prepare instead`. Installing husky via the `prepare` script is recommended by Husky as best practice, but doesn't apply to ef-cms since we don't publish this as an npm package, and Husky only exists for us as a devDependency. Having it in `prepare` can fail if there are network interruptions during npm install, since `prepare` runs during installation before all packages may be fully downloaded, causing `husky install` to fail. For now, please ignore Husky's deprecation warning in the logs and stick with `postinstall: husky install`.

## Do Not Upgrade

### cerebral and @cerebral/react

- New versions of cerebral (5.2.1 to 5.2.4) and @cerebral/react (4.2.1 to 4.2.2) were released on February 27, 2025. These upgrades are the first since spring 2020. The new versions do not work with the import syntax used in `web-client/src/presenter/test.cerebral.ts` for `runAction` and `runCompute`, so keep these pinned to 5.2.1 and "github:ustaxcourt/cerebral-react#main" respectively for the time being.
- Will eventually need to decide to maintain our forked version `github:ustaxcourt/cerebral-react#main` or switch back to original repo now that it is started to be maintained again
- As of July 27, 2026: **cerebral 6.0.0** is now published on npm. Still blocked for the same reasons as 5.2.x — the import syntax in `web-client/src/presenter/test.cerebral.ts` for `runAction` and `runCompute` is incompatible. Keep pinned to 5.2.1 and `"github:ustaxcourt/cerebral-react#main"` respectively.

### babel-plugin-cerebral
**Installed Version: 1.0.2**

- Required by `babel.config.js` to transpile Cerebral template-literal syntax (for example, `` state`foo` ``). Keep this pinned alongside the `cerebral` and `@cerebral/react` versions above.
- See [removeCerebrealBabelPlugin.md](./removeCerebrealBabelPlugin.md) for the migration path if we remove this plugin in the future.

## Caveats

Below is a list of dependencies that are locked down due to known issues with security, integration problems within DAWSON, etc. Try to update these items but please be aware of the issue that's documented and ensure it's been resolved.

### pdfjs-dist
**Current Version Installed: 6.5.438**

- When upgrading to version 5.4.624 the newer pdfjs-dist release relies on DOMMatrix, which caused errors in AWS Lambda when scraping text from PDFs. This worked locally but failed in the deployed environment because Lambda does not provide DOMMatrix. To resolve this, I added a polyfill using the `dommatrix` library that is used when DOMMatrix is undefined. See `getPdfJs.ts` and `parsePdf.ts` for details.
   - I debugged this by temporarily ignoring the smoketests in search.cy.ts in order for the build to pass and deploy to an exp environment. From there I ran the cypress smoketests on the exp environement locally, found the error in cloudwatch logs, tested multiple fixes and made the neccessary changes.

- Updated to next major version on 7/13/2026. `pdfjs` now supports at minimum Chrome version 125 and Safari version 18. However, after testing with older versions of Chrome, we can say that as long as the browser can run ES2022, it _should_ work.

- As of 8/10/2026: Updated to **6.2.108** for [GHSA-hq66-cqwq-w95j](https://github.com/advisories/GHSA-hq66-cqwq-w95j) (arbitrary JavaScript execution on opening a malicious PDF, affecting `>=5.6.83 <6.2.108`). Re-verify `getPdfJs.ts` and `parsePdf.ts`, especially the `DOMMatrix` polyfill, in an experimental deploy — the Lambda-only failure mode does not reproduce locally.

- As of 10/26/2026: Updated from 6.3.289 to **6.4.299**. Verified in `exp5`: the upload form rejects corrupt and encrypted PDFs and accepts a valid PDF, the signing page renders the order PDF, and keyword order search finds text from a served order (Lambda scrape) with no `DOMMatrix` or `Error scraping PDF` errors in CloudWatch.

- As of 11/03/2026: Updated from 6.3.299 to **6.5.438**. Verified in `exp2` with steps above

### DWT
**Current Installed DWT: 19.5.0**

Minor and patch versions of DWT _should_ be updated, but require that Court IT update the Windows clients in concert with our app. Do not bump `dwt` during weekly dependency rotations even if a newer version appears on npm — upgrades require the coordination sequence below and a standalone PR to `test`, not a bundled rotation.

- As of 8/10/2026: **Held at 19.4.2** during the 8/10/2026 dependency rotation per operator direction. 19.4.2 is both the pinned version in `package.json` and the latest published release on npm. Re-check each rotation; if a newer version appears, leave it alone until Court IT coordination is complete.
- As of 9/17/2026: `package.json` pins **19.4.3** (bumped from 19.4.2 in the 8/31/2026 dependency rotation), which is the latest published release on npm.
- As of 10/26/2026: `package.json` pins **19.4.4**, from a standalone DWT update (commit `56758f9420`), not a weekly rotation.
- As of 11/03/2026: `package.json` pins **19.5.0**, updated in a standalone DWT PR.
- As of 12/09/2026: **19.5.1** was published on 12/04/2026. Held at **19.5.0**; follow the coordination steps below in a standalone PR.
- As of 12/30/2026: **19.5.2** is available. Held at **19.5.0** for the same reason.

If an update is available for DWT:
- Coordinate with Court IT to have the Dynamsoft client updated on Court-owned Windows machines.
   1. Open a support ticket by emailing `support@ustaxcourt.gov`. In the email body, provide:
      1. the currently installed DWT server version
      1. the DWT server version to which we are upgrading
      1. the link to download the latest DWT client installer: `https://www.dynamsoft.com/dotnet-twain/downloads`
- Deploy the DWT server update to the `test` environment.
  1. Open a PR to `test` in which only the DWT server version is incremented.
  1. Merge the PR
  1. Trigger a deployment to the `test` environment.
- Coordinate with the DAWSON Product Specialist to test client/server backwards compatibility.
   1. With the old client version installed, navigate to the `test` environment and attempt to scan a document. If the "client upgrade" modal is shown, the new server version is **not** backwards compatible with the old client version.
   1. Install the new Windows client version. Navigate to DAWSON production and attempt to scan a document. If the "client upgrade" (which is actually a downgrade) modal is shown, the new client version is **not** backwards compatible with the old server version.
   1. With the new client version installed, navigate to the `test` environment and attempt to scan a document. Ensure the "client upgrade" modal is not shown.
- Only update DWT when:
   1. The Windows clients have **all** been confirmed to have received the client update, OR
   1. The old Windows client and new server version are backwards-compatible.

### puppeteer and @sparticuz/chromium
**Current Installed Puppeteer/Puppeteer-core: 25.19.0**
**Current Installed @sparticuz/chromium: 158.0.1**

- When updating puppeteer or puppeteer core in the project, make sure to also match versions in `web-api/runtimes/puppeteer/package.json` as this is our lambda layer which we use to generate pdfs. Puppeteer and chromium versions should always match between package.json and web-api/runtimes/puppeteer/package.json. Remember to run `npm install --prefix web-api/runtimes/puppeteer` to install and update the package-lock file.
- Puppeteer also has recommended versions of Chromium, so we should make sure to use the recommended version of chromium for the version of puppeteer that we are on. The chromium versions supported by puppeteer can be found [here](https://pptr.dev/supported-browsers)
- There is a high-severity security issue with ws (ws affected by a DoS when handling a request with many HTTP headers - https://github.com/advisories/GHSA-3h5v-q93c-6h6q); however, we only use ws on the client side, so this should not be an issue. (Only @cypress/puppeteer depends on vulnerable version of puppeteer-core)
- March 20 2026: added an override for tar-fs so we stop getting a vulnerability reported for it.
- As of 15 April 2025, there is a high-security vulnerability for tar-fs < 3.0.7, which our current version of puppeteer relies on. As far as I can tell, this should not affect our use case since we are downloading from a trusted source (chromium). Hopefully the update to tar-fs will make its way into the next version of puppeteer we update to.
- Peer-dependency tar-fs has high security vulnerability but this shouldn't affect us as far as we are aware of.
- On October 27th, 2025, successfully updated @types/aws-lambda from 8.10.155 to 8.10.156. This required changing `AttributeValueWithName` in `processStreamUtilities.ts` from an `interface extends` to a `type` with intersection (`&`) because the new version of `AttributeValue` is no longer extendable by interfaces.
- As of June 23, 2026: Puppeteer 25.2.0 requires Chrome for Testing 150.0.7871.24, which means `@sparticuz/chromium` would need to be updated to `150.x`. However, `@sparticuz/chromium@150.x` has not yet been published to npm (latest available is `149.0.0`). Skipping the puppeteer 25.2.0 update until `@sparticuz/chromium@150.x` is available.
- As of June 25, 2026: Puppeteer 25.2.1 requires Chrome for Testing 150.0.7871.24, which means `@sparticuz/chromium` would need to be updated to `150.x`. However, `@sparticuz/chromium@150.x` has not yet been published to npm (latest available is `149.0.0`). Skipping the puppeteer 25.2.x update until `@sparticuz/chromium@150.x` is available.
- As of July 27, 2026: Puppeteer **25.4.0** is available. Still blocked — `@sparticuz/chromium` latest on npm remains **149.0.0**; puppeteer 25.2.x and above require Chrome for Testing 150.x.
- As of 8/10/2026: Puppeteer **25.5.0** is available. Still blocked — `@sparticuz/chromium` latest on npm remains **149.0.0**; puppeteer 25.2.x and above require Chrome for Testing 150.x.
- As of 9/8/2026: `@sparticuz/chromium` version **152.0.0** has been released, so we have now upgraded to Puppeteer **25.5.10**
- As of 9/17/2026: upgraded to Puppeteer **25.11.0** with `@sparticuz/chromium` **153.0.0** in both `package.json` and `web-api/runtimes/puppeteer/package.json`.
- As of 9/22/2026: Puppeteer **25.11.0** and `@sparticuz/chromium` **153.0.0** remain the latest on npm; versions already match in `package.json` and `web-api/runtimes/puppeteer/package.json`. No change.
- As of 10/13/2026: Puppeteer **25.12.0** requires Chrome for Testing 154 and **25.13.0** requires 155, but `@sparticuz/chromium` latest on npm is still **153.0.0**. Held at **25.11.0**.
- As of 11/03/2026: `@sparticuz/chromium` latest on npm is still **153.0.0**. Held at **25.11.0**. `npm audit` reports `zod` (via `chromium-bidi`), and the fix needs puppeteer 25.12+.
- As of 11/09/2026: Puppeteer **25.17.0** is available upstream, but `@sparticuz/chromium` latest on npm is still **153.0.0**. Held at **25.11.0** in `package.json` and `web-api/runtimes/puppeteer/package.json`.
- As of 11/19/2026: Puppeteer **25.18.1** is available, but `@sparticuz/chromium` latest on npm is still **153.0.0**. Held at **25.11.0**.
- As of 12/09/2026: Unblocked. `@sparticuz/chromium` **158.0.1** is published. Puppeteer **25.19.0** targets Chrome for Testing **158.0.8127.88**, so we upgraded `puppeteer`, `puppeteer-core`, and `@sparticuz/chromium` to **25.19.0** / **158.0.1** in both `package.json` and `web-api/runtimes/puppeteer/package.json`. Puppeteer **26.0.0** also targets Chrome 158 but is a major release, and **26.1.0** targets Chrome 159, which `@sparticuz/chromium` has not published yet. Puppeteer 25.19.0 depends on `chromium-bidi` 157.0.8090-0, which requests `zod ^4.6.5`, so the `zod` overrides may no longer be needed (see below). This bump also satisfies `@cypress/puppeteer@2.0.0`, which depends on `puppeteer-core ^25.18.1`; the `$puppeteer-core` override had been forcing it onto **25.11.0**, outside that range, since the 11/23/2026 rotation.
- As of 12/30/2026: Puppeteer **26.3.0** is available and targets Chrome for Testing **160**, but `@sparticuz/chromium` latest on npm is still **158.0.1**. Held at **25.19.0**, the latest 25.x release.

### quill
**Installed Version: 1.3.7**
**DO NOT UPDATE - TO BE REPLACED BY EMBEDDED MICROSOFT WORD**

- Quill released version 2 in April 2024. It includes substantial changes. Because the focus is currently on Postgres, we have left it at a previous version.
- January 9th, 2026: We successfully updated Quill from 1.3.7 to 2.0.3. The way Quill handles imports and props in function calls changed, requiring changes to our Quill.tsx and TextEditor.tsx.
- January 27th, 2026: The decision was made to revert us back to 1.3.7 due to a bug where line tabing would break upon edit. No further updates to Quill should be made - there is a plan in the pipeline to swap Quill out for an embedded Microsoft Office Editor.

### quill-delta-to-html
**Installed Version: 0.12.1**

- Used by `TextEditor.tsx` to convert Quill deltas to HTML. Keep this pinned alongside `quill` 1.3.7 until the embedded Microsoft Word editor replaces Quill.

### jest and jest-environment-jsdom
**Installed Versions:**
**jest: 30.5.2**
**jest-environment-jsdom: 30.5.2**
**babel-jest: 30.5.2**

- Upgrade `jest`, `babel-jest`, and `jest-environment-jsdom` together manually rather than via the upgrade script. `babel-jest` is also excluded by the upgrade script's `caveats` array. Verify the full unit test suites after any bump.
- On June 30, 2025, a `jest-environment-jsdom` bump caused failures in unit tests that use `Object.defineProperty` (for example, `getPdfJs.test.ts`). Re-test those specs before removing this pin.
- On September 9, 2026, we were able to upgrade `jest`, `jest-environment-jsdom`, and `babel-jest` to **30.5.1** successfully
- As of 9/22/2026: upgraded `jest`, `jest-environment-jsdom`, and `babel-jest` together to **30.5.2** (latest). Re-ran `shared/src/business/utilities/pdfs/getPdfJs.test.ts` successfully after the bump.

### websocket
**Installed Version: 1.0.35**

- Direct dependency for the local websocket server in `web-api/src/app-local.ts` and for the integration-test WebSocket polyfill in `web-client/integration-tests/helpers.ts`. Verify local stack websocket behavior after upgrading.

### @babel/*
**Current Installed Versions:**
**@babel/core: 7.29.21**
**@babel/preset-env: 7.29.20**
**@babel/preset-react: 7.29.17**
**@babel/preset-typescript: 7.29.17**

- Update on July 13, 2026: `@babel/core` v8.x is available, but upgrading is blocked by `esbuild-plugin-babel-cached@0.2.3`, which has versions below v8 listed as peer dependencies. `esbuild-plugin-babel` has been archived. `esbuild-plugin-babel-cached` appears to be a fork we developed, so we could update this ourselves to support `babel` v8, or find another solution that doesn't use this plugin.
- As of July 27, 2026: `@babel/core` **v8.0.x** is available on npm. Still blocked by `esbuild-plugin-babel-cached@0.2.3`, which publishes peer `@babel/core@^7.0.0` only. The nested-override approach noted in prior rotations remains untested.
- As of 8/10/2026: `@babel/core` **v8.x** is available on npm. Still blocked by `esbuild-plugin-babel-cached@0.2.3`, which publishes peer `@babel/core@^7.0.0` only.
- As of 9/17/2026: `@babel/core` **8.0.5** is available. Tracked in DevEx ticket [#10428](https://github.com/ustaxcourt/ef-cms/issues/10428). The plugin is ~50 lines (`babel.loadOptions` + `babel.transform`) used solely by `esbuildHelper.mjs`, so it could be inlined into the repo rather than republished to npm.
- As of 10/13/2026: `@babel/core` **8.0.7** is available. Still blocked; `esbuild-plugin-babel-cached@0.2.3` still peers `@babel/core@^7.0.0`.
- As of 11/09/2026: `@babel/core` **8.0.7** is still the latest 8.x. Still blocked; `esbuild-plugin-babel-cached@0.2.3` still peers `@babel/core@^7.0.0`. Stay on **7.29.7**.
- As of 11/19/2026: `@babel/core` **8.1.2** is available. Still blocked; `esbuild-plugin-babel-cached@0.2.3` still peers `@babel/core@^7.0.0`. Held at **7.29.7**.
- As of 12/09/2026: `@babel/core` **8.1.5** is available. Still blocked; `esbuild-plugin-babel-cached@0.2.3` still peers `@babel/core@^7.0.0`. Held at **7.29.7**.
- As of 12/30/2026: updated the four packages to their latest 7.29.x releases. `@babel/core` **8.1.9** is available but still blocked; `esbuild-plugin-babel-cached@0.2.3` still peers `@babel/core@^7.0.0`. The hold applies only to version 8, so check for new 7.x releases each rotation.

### @types/node
**Installed Version: 26.6.12**
The major version of this package should match our major version of Node. We should use a package that starts with 26.

Use the latest compatible `@types/node` release within Node’s major version. Type definitions can lag Node releases, and their patch numbers are independent, so an exact version match is not required. Verify type checking after updates.

- As of 12/09/2026: updated to **26.6.12**, the latest under major `26`, in both `package.json` and `web-api/terraform/modules/batch/docker-image/package.json`.

### TypeScript
**Installed Version: 7.1.2 and 6.0.2**

- As of July 13, 2026, we have updated to TypeScript v7. However, version 7.0 does not ship with an API, so libraries that need it, such as `typescript-eslint` and `ts-node`, will not run. To fix this, we have an aliased version of TS 6.0.2 installed running simultaneously with TS v7, under `"typescript": "npm:@typescript/typescript6@6.0.2"` and `"@typescript/native": "npm:typescript@7.0.2"` respectively. TS v6 will be available for the libraries that need it, and `tsc` will use the new, faster v7. See [here](https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/#running-side-by-side-with-typescript-6.0) for further details.

**When upgrading TypeScript, make sure that the new version is supported by ts-jest and ts-node.**

- After upgrading cypress past 15.14.0, it is now compatible with TS6. Updated tsconfig for cypress to support version 6 during the week of 5/18/2026

- Ensure the pinned version of typescript globally installed in `web-api/terraform/modules/batch/docker-image/Dockerfile` matches the project-wide version and is compatible with ts-node. On 7/08/2026, we started pulling TS7 when building this Dockerfile, and the batch job would not start up because ts-node was unable to find the TS compiler, so we pinned it to 6.0.2.

- On 7/13/2026, we updated the batch job docker to use the same aliased install as our package.json `typescript@npm:@typescript/typescript6@6.0.2`. Once TS 7.1.x is released, we should check if `ts-node` is compatible with it.

- As of 12/30/2026: updated `@typescript/native` to **7.1.2**. Only `tsc` uses it. The `typescript` alias stays at **6.0.2**: the main export of TypeScript 7.1.2 has no compiler API for `ts-node`, `ts-jest` accepts only `<7`, and `typescript-eslint` accepts only `<6.1.0`.

### ts-node
**Installed Version: 10.9.2**

**When upgrading ts-node, make sure that the new version is compatible with our pinned TypeScript version.**

- Ensure the pinned version of ts-node globally installed in `web-api/terraform/modules/batch/docker-image/Dockerfile` matches the project-wide version.

### cross-spawn override
**Override Version: 7.1.2**

- On 12/03/2026 we added `overrides` for `cross-spawn` (root `package.json`) and `zod` (root `package.json` and `web-api/runtimes/puppeteer/package.json`) to resolve `npm audit` vulnerabilities in transitive dependencies.
- As of 12/09/2026: moved the `cross-spawn` override from 7.1.0 to **7.1.2**. 7.1.0 is inside the range for [GHSA-w3gc-668g-rf8f](https://github.com/advisories/GHSA-w3gc-668g-rf8f) (high; command injection on Windows, affecting `>=7.0.0 <7.1.1`). The `zod` overrides are unchanged. Puppeteer 25.19.0's `chromium-bidi` now requests `zod ^4.6.5`, so check whether they can be removed without new `npm audit` findings.
- As of 12/30/2026: removed the `zod` overrides from root `package.json` and `web-api/runtimes/puppeteer/package.json`. Without them, npm still installs `zod` **4.6.7** and `npm audit` reports no `zod` findings.

### Commander override for s3rver
**Current Installed Version: 12.1.0 (Override Version, see notes below)**

- On 12/16/25 we added an version override for the commander package for s3rver. It was failing to start up the test server with our command after s3rver started using 14.0.2 of commander. We reverted it to the previous working version 12.1.0.

```
npm run start:s3rver
error: too many arguments. Expected 0 arguments but got 2.
```

### parse5 override for jsdom
**Override Version: 8.1.1**

- On 12/30/2026 we added a `parse5` override for [GHSA-wp8c-jm64-5g84](https://github.com/advisories/GHSA-wp8c-jm64-5g84) (high; denial of service, affecting `>=7.0.0 <8.1.1`). There is no patched 7.x release, and `jsdom` 26 (through `jest-environment-jsdom` 30.5.2) requests 7.x, so the override forces a newer major version than `jsdom` requests.
- Only unit tests use it. Remove the override once `jest-environment-jsdom` depends on a patched `parse5`.

### unzipper override for exceljs
**Override Version: 0.12.5 (scoped to `exceljs`)**

- On 12/09/2026 we added a scoped override, `"exceljs": { "unzipper": "0.12.5" }`, for [GHSA-2756-j7rr-9464](https://github.com/advisories/GHSA-2756-j7rr-9464) (high; Zip Slip arbitrary file write, affecting `unzipper <=0.12.3`). `exceljs@4.4.0` is the latest release and still requests `unzipper ^0.10.11`, so the patched 0.12.x line can only be installed through an override.
- `exceljs` uses `unzipper` only to read workbooks. DAWSON writes the trial session calendaring workbook (`writeTrialSessionDataToExcel.ts`), and its unit test reads the generated workbook back with `xlsx.load` and `xlsx.readFile`, which exercises the overridden `unzipper`. Remove the override once `exceljs` depends on a patched `unzipper`.

### glob override
**Installed Version: 15.0.20**

- The root `overrides` block maps `glob` to `$glob`, so every transitive consumer gets our direct `glob` version, including Jest, `test-exclude`, `archiver-utils`, and `rimraf`.
- As of 12/09/2026: upgraded from 14.0.6 to **15.0.3** (major). glob 15 removed `globStream()`, `globStreamSync()`, and `Glob#stream()`/`streamSync()`. No installed consumer calls them; they call `glob.sync`, `globSync`, or `glob.hasMagic`, which glob 15 still exports. If a future dependency needs the stream API, scope the override instead of reverting glob.

### @fortawesome
**Installed Versions:**
**@fortawesome/fontawesome-svg-core: 7.1.0**
**@fortawesome/free-regular-svg-icons: 7.1.0**
**@fortawesome/free-solid-svg-icons: 7.1.0**
**@fortawesome/react-fontawesome: 3.1.1**

- Updating minor or patch versions for fortawesome packages may include changes to icon names, breaking existing references causing tests that rely on these icons to fail as well as potentially being visually different from previous versions of the icon being updated.
- Updating these packages would require a greater level of granularity to identify and validate all existing icon usage and coordination with other parties to align on design changes as well as any output documentation such as screenshots before upgrading.
- July 13, 2026: it was decided to no longer update these packages outside of a vulnerability, due to the reasons above. Seeing as these packages are mostly CSS, it is unlikely any vulnerabilities will come up.

### minimatch, a 3rd party dependency of several of our packages
**Installed Versions: 3.1.5 and 11.0.31**
- A high severity vulnerability was found affecting all minimatch versions below 10.2.2 outlined [here](https://github.com/advisories/GHSA-3ppc-4f35-3m26). This significantly increased the number of vulnerabilities counted when running npm i
- minimatch is a dependency for glob which is a dependency of a handful of packages in our code base. The full list can be found by running:
```bash
   npm list minimatch
```
- Almost all packages affected that we use, are on minimatch version 9 or lower. Some of packages like eslint and eslint/js have recent major updates that may fix this issue for their respective dependencies but some other dependencies don't readily support eslint version 10 yet and are unable to be successfully upgraded.
- Other packages haven't seen an update in months, sometimes up to a year and discussions maybe needed to determine if alternatives are necessary to limit exposure until all affected packages can be upgraded.
- For now leave these versions unchanged, and keep an eye on the packages listed in the command above until updates and testing are successful.
- As of June 25, 2026: minimatch 10.2.5 is the latest. Still blocked since upstream packages have not yet migrated to minimatch 10.x.
- July 13, 2026: An earlier note incorrectly stated that `npm audit` no longer reported this vulnerability.
- As of July 27, 2026: `npm audit` still flags `minimatch` 2.0.0–10.0.2 (high) via the `brace-expansion` advisory ([GHSA-7r86-64r9-qc3w](https://github.com/advisories/GHSA-7r86-64r9-qc3w), DoS via unbounded expansion length). A `brace-expansion` override above 5.0.7 clears most of the cascade through `minimatch`, `glob`, and the Jest/Babel/ESLint dependency trees. Upstream packages migrating to minimatch 10.x remains the long-term fix.
- As of 12/02/2026: Scoped overrides resolve `minimatch@>=5` requests to **11.0.8** (with `brace-expansion@5` → **5.0.12**), clearing [GHSA-g3hv-75wg-m249](https://github.com/advisories/GHSA-g3hv-75wg-m249) (`>=7.0.0 <11.0.1`). Consumers that request 3.x, including ESLint and its React and accessibility plugins, stay on **3.1.5** with `brace-expansion@1` → **1.1.22** because those plugins depend on the callable CommonJS export from minimatch 3.x. `npm audit` reports 0 `minimatch`/`brace-expansion` vulnerabilities. Revisit the overrides once upstream consumers support minimatch 11.
- As of 12/09/2026: moved the `minimatch@>=5` override from 11.0.8 to **11.0.12**. 11.0.8 is inside the range for [GHSA-3924-r96c-gp9w](https://github.com/advisories/GHSA-3924-r96c-gp9w) (low; affects `>=11.0.6 <=11.0.9`), which `npm audit` reports through `glob`, Jest, `typescript-eslint`, `exceljs`, and `nodemon`. `brace-expansion@5` stays at **5.0.12**, which satisfies minimatch 11.0.12's `^5.0.12`.
- As of 12/30/2026: moved the `minimatch@>=5` override from 11.0.12 to **11.0.31**. 11.0.12 is inside the range for [GHSA-p9q2-3w37-w9wr](https://github.com/advisories/GHSA-p9q2-3w37-w9wr) (moderate; affects `>=11.0.0 <11.0.25`). minimatch 11.0.31 requests `brace-expansion ^5.1.6`, so the `brace-expansion@5` override moved from 5.0.12 to **5.1.6**.

### eslint and @eslint/js
**Installed Versions:**
**eslint: 9.39.5**
**@eslint/js: 9.39.5**
- We have two eslint plugins that support only up to version 9 of eslint as a peer dependency, so we cannot update to version 10 yet. These are eslint-plugin-jsx-a11y, eslint-plugin-react.
- There are new patches being published for eslint version 9. Check the npm website to see if there are new ones and manually install them if so.
- As of June 25, 2026: eslint 10.5.0 is the latest, but still blocked since `eslint-plugin-jsx-a11y` and `eslint-plugin-react` still declare `eslint ^9` as their peer dependency. `9.39.4` is the latest 9.x patch; nothing new to install.
- July 13, 2026: updated to 9.39.5
- As of July 27, 2026: eslint **10.8.0** and `@eslint/js` **10.0.1** are available. Still blocked — `eslint-plugin-jsx-a11y` peer is `^3 || … || ^9` and `eslint-plugin-react` peer is `^3 || … || ^9.7`; neither accepts eslint 10. Latest 9.x remains **9.39.5**.
- As of 8/10/2026: eslint **10.8.1** and `@eslint/js` **10.0.1** are available. Still blocked — `eslint-plugin-jsx-a11y` and `eslint-plugin-react` peers do not accept eslint 10. Latest 9.x remains **9.39.5**.
- As of 9/17/2026: eslint **10.10.0** is available. Still blocked as`eslint-plugin-jsx-a11y@6.10.2` and `eslint-plugin-react@7.37.5` are still the latest releases and neither accepts eslint 10. No DevEx ticket exists yet; a possible path is evaluating replacements for both plugins that support eslint 10. The other lint packages we use (`eslint-config-prettier`, `eslint-plugin-jest`, `typescript-eslint`) already accept eslint 10. Unblocking eslint 10 would also unblock `eslint-plugin-cypress` 7.x, which requires `eslint >=10`.
- As of 9/22/2026: eslint **10.x** remains blocked by `eslint-plugin-jsx-a11y` and `eslint-plugin-react` peers. Latest 9.x patches remain **9.39.5** for both `eslint` and `@eslint/js`; already installed. TypeScript dual alias (`typescript@npm:@typescript/typescript6@6.0.2`, `@typescript/native@npm:typescript@7.0.2`) and batch `Dockerfile` global install unchanged — **7.0.2** / **6.0.2** are still latest on npm.
- As of 10/13/2026: eslint **10.12.0** is available. Still blocked; `eslint-plugin-react@7.37.5` (peer `^9.7`) and `eslint-plugin-jsx-a11y@6.10.2` (peer `^9`) are still the latest releases. TypeScript **7.0.2** / **6.0.2** and `ts-node` **10.9.2** are still latest.
- As of 11/09/2026: eslint **10.14.0** is available. Still blocked; `eslint-plugin-react@7.37.5` and `eslint-plugin-jsx-a11y@6.10.2` are still the latest releases and do not accept eslint 10. Stay on **9.39.5** for `eslint` and `@eslint/js`.
- As of 11/19/2026: eslint **10.15.0** is available. Still blocked; `eslint-plugin-react@7.37.5` and `eslint-plugin-jsx-a11y@6.10.2` are still the latest releases and do not accept eslint 10. Held at **9.39.5**.
- As of 12/09/2026: eslint **10.16.0** is available. Still blocked; `eslint-plugin-react@7.37.5` and `eslint-plugin-jsx-a11y@6.10.2` are still the latest releases and do not accept eslint 10. Held at **9.39.5**.
- As of 12/30/2026: eslint **10.17.0** is available. Still blocked; `eslint-plugin-react@7.37.5` and `eslint-plugin-jsx-a11y@6.10.2` are still the latest releases and do not accept eslint 10. Held at **9.39.5**.

### cypress
**Installed Version: 16.7.0**

- As of 11/18/2026: Attempted to update to **16.3.0** as part of routine dependency bumps, but reverted to **16.2.1**. On **16.3.0**, `cy.task()` calls made from inside the global `afterEach` hook (`cypress/local-only/support/index.ts`) and from `cypress-axe`'s `violationCallback` (`terminalLog` in `cypress/helpers/cypressTasks/logs.ts`) fail with `CypressError: cy.task() must only be invoked from the spec file or support file`, breaking every public-facing spec on CI: `integration/public/terminal-user.cy.ts`, `integration/public/caseDetail/amended-and-redacted-brief-visibility.cy.ts`, `accessibility/public/maintenance/no-user.cy.ts`, and `accessibility/public/trialSessions/trial-session-details.cy.ts`. Verified all 4 specs pass on **16.2.1**. Revisit upgrading past **16.2.1** once the `cy.task()` regression is fixed upstream.
- 11/30/2026: Updated to **16.4.0**, this includes some fixes for the `cy.task()` issue and another issue where on the second test of a spec cypress would throw an error `* is not a valid URL`.
- As of 12/09/2026: updated to **16.5.1** (Node 24.22.1; the CI image's Chrome 156, and headless Chrome 158 on the Node 26 trial run). Re-ran the four public specs that broke on 16.3.0 (`integration/public/terminal-user.cy.ts`, `integration/public/caseDetail/amended-and-redacted-brief-visibility.cy.ts`, `accessibility/public/maintenance/no-user.cy.ts`, `accessibility/public/trialSessions/trial-session-details.cy.ts`) plus `logoutBehavior/idle-logout.cy.ts` (`@cypress/puppeteer` multi-tab), `docketRecord/printable-docket-record.cy.ts`, `docketRecord/batch-download-documents.cy.ts`, and `fileUpload/upload-court-issued-pdf-validation.cy.ts`: 27 tests passed. Re-approve the install script after each Cypress bump (§1.3).

### eslint-plugin-cypress
**Installed Version: 6.4.4**

- As of 8/10/2026: **eslint-plugin-cypress 7.0.0** declares `peerDependencies: { eslint: ">=10" }`, but we are pinned to eslint **9.39.5** by the `eslint-plugin-jsx-a11y` / `eslint-plugin-react` block. Keep at **6.4.4** until eslint 10 is unblocked. This package is excluded by the upgrade script's `caveats` array.
- As of 10/13/2026: **7.0.2** is the latest and still requires eslint 10.
- As of 12/09/2026: **7.2.1** is the latest and still requires eslint 10.
- As of 12/30/2026: **7.3.0** is the latest and still requires eslint 10.

### uuid
- On 05-18-2026, we added an override for uuid to fix a vulnerability with versions below 11.
- As of 10/13/2026: updated to **14.0.3** (patch). The `uuid` override is `$uuid`, so it follows this direct dependency's version.

### js-yaml
**Installed Version: 4.3.3**
- On 06-16-2026, we added a `js-yaml` override to address the code injection vulnerability affecting versions below 3.14.2 and 4.1.1 ([GHSA-h67p-54hq-rp68](https://github.com/advisories/GHSA-h67p-54hq-rp68)).
- July 27, 2026: moved the override from 4.2.0 to 4.3.0. The 4.2.0 pin sat inside the vulnerable range for merge-key chain quadratic CPU consumption ([GHSA-52cp-r559-cp3m](https://github.com/advisories/GHSA-52cp-r559-cp3m), CVE-2026-59869). Keep the override at 4.3.0 or later unless all transitive consumers are confirmed to resolve to a patched version.
- As of 8/10/2026: moved the override from 4.3.0 to **4.3.1**. The 4.3.0 pin sat inside the vulnerable range for quadratic CPU consumption in `!!omap` resolution ([GHSA-5p4m-2wfm-xmqj](https://github.com/advisories/GHSA-5p4m-2wfm-xmqj), CVE-2026-59870). **5.2.3** is the latest overall but is a major jump for transitive consumers; **4.3.1** is the minimal patched version.
- As of 9/17/2026: moved the override from 4.3.1 to **4.3.2**. The 4.3.1 pin sat inside the vulnerable range for `maxTotalMergeKeys` not limiting CPU use for empty merge sources ([GHSA-2883-xcg3-v3hh](https://github.com/advisories/GHSA-2883-xcg3-v3hh), affecting `>=4.0.0 <4.3.2`). **5.x** remains a major jump for transitive consumers; **4.3.2** is the minimal patched version.
- As of 12/31/2026: moved the override from 4.3.2 to **4.3.3**. The 4.3.2 pin sat inside the vulnerable range for uncontrolled resource consumption ([GHSA-2xrw-5p2q-h55j](https://github.com/advisories/GHSA-2xrw-5p2q-h55j), high; affects `>=4.0.0 <4.3.3`). **5.x** remains a major jump for transitive consumers; **4.3.3** is the minimal patched version.

### image-blob-reduce and pica
**Installed Versions:**
**image-blob-reduce: 5.0.1**
**pica: 10.0.3**
- image-blob-reduce is packaged with a version of pica, however it is not re-exporting the package correctly, so we directly added pica to our package.json to use it in our web-client applicationContext. Make sure the version of pica we install matches the version image-blob-reduce is using.
- If image-blob-reduce is upgraded, we can potentially remove pica from our dependency list. Check that the below import works, and if it does we can remove pica.

`import ImageBlobReduce, { pica } from 'image-blob-reduce';`

### @joi/date
**Installed Version: 2.1.1**

- 8/7/26 - @joi/date had a major version update with breaking changes. Biggest thing is that it changed to just mjs. Updating requires changing how we import this package in validators that use tests.
From

```ts
import joiDate from '@joi/date';
...
const joi: Root = joiImported.extend(joiDate);
```
to

```ts
import { JoiDate } from '@joi/date';
...
const joi: Root = joiImported.extend(JoiDate);
```

The issue is with Jest. Jest doesn't work with mjs, so in our config we need to either map to a cjs version of the package or transform it ourselves. The package does not have a cjs dist and trying to run a transformation on the package wasn't working with our tests.

- 8/24/26 - Attempted upgrade to **3.0.0** again and reverted to **2.1.1** (second revert). Jest ESM transforms were required to load the package, and the moment → dayjs switch caused dayjs to parse UTC ISO strings in local time, breaking `.max('now')` validation (e.g. paper-petition creation in Cypress). Re-added `@joi/date` to the upgrade script's `caveats` array.
- 9/17/26 - Tracked in DevEx ticket [#10383](https://github.com/ustaxcourt/ef-cms/issues/10383) (the ticket title says `joi`, but the package is `@joi/date`). The ticket covers stricter dayjs date-format validation failing on older `test` data; a fix also needs to address the Jest ESM loading and UTC ISO string parsing issues noted above.
- 12/30/26 - **3.0.0** is still the latest. It is still ESM-only and still uses dayjs, and ticket #10383 is still open. Held at **2.1.1**.

### aws-sigv4-sign
**Installed Version: 2.0.1**

- This package was successfully upgraded to version **2.0.1** and validated in `exp2`. Until we have set up payment portal integration in all experimental environments, we should be careful upgrading this package as it need to be tested in `exp2` before going to `test`. Once all environments have this integration, this caveat can be removed.
- As of 12/09/2026: **2.0.2** (published 11/16/2026) is available. Held at **2.0.1** until it can be validated in `exp2`.
- As of 12/30/2026: **2.0.2** is still the latest. It changes only how S3 request paths are signed, and we sign only `execute-api` requests. Held at **2.0.1** until it can be validated in `exp2`.

### @opensearch-project/opensearch
**Installed Version: 3.6.0**
- 10/2/26 - Tried to update to 3.9.0 but got tests throwing new type errors about the search request object. Upon further investigation in this version they updated type definitions of the packages to match newer versions of the opensearch API (dated 2026-09-23). The updates changed how terms are used in aggregations in search requests. I am unsure if this affects our current version of opensearch, or will be an issue in a future release, or if this is just an issue with test data. For context the current version of opensearch is 3.9.0, but AWS currently only supports up to 3.7.0. Reverting for now
- As of 10/13/2026: added to the upgrade script's `caveats` array. Before this, the script would upgrade it to 3.9.0 on every run even though this hold was documented. 3.9.0 is still the latest, and AWS OpenSearch Service still supports up to 3.7.
- As of 11/09/2026: still held at **3.6.0** in the upgrade script's `caveats` array. **3.9.0** is still the latest on npm; AWS OpenSearch Service still supports up to **3.7**.
- As of 11/19/2026: **3.10.0** is now the latest on npm; AWS OpenSearch Service still supports up to **3.7**. Still held at **3.6.0**.
- As of 12/09/2026: **3.10.0** is still the latest on npm. AWS OpenSearch Service now supports up to **3.9** (added 11/20/2026), but our domains still run **3.7**. Held at **3.6.0**. Revisit with the OpenSearch engine upgrade (§6).
- As of 12/30/2026: our OpenSearch version is now **3.9** (§6), so we tested **3.10.0** in a scratch copy. The search unit tests passed, but `searchClient.test.ts` has a type error: `TermsAggregationFields` no longer includes `field`, which our `terms` aggregations use. Held at **3.6.0**. Before removing this hold, check whether a later release restores `field`, and test the client against a running OpenSearch 3.9.

### @codegenie/serverless-express
**Installed Version: 5.0.0**

- As of 12/30/2026: **5.2.0** is available. Held at **5.0.0**. From **5.0.1**, `getCurrentInvoke()` returns a new empty object on each call outside a Lambda invocation. `app.ts` and `app-public.ts` set mock values on that object when the API runs locally, and `lambdaWrapper.ts` reads them back. With 5.0.1 or later, every local API request fails with `Cannot read properties of undefined (reading 'queryStringParameters')`.
- The unit tests mock `getCurrentInvoke`, so they pass with the broken version. Start the local API and request `http://localhost:4000/api/swagger` before removing this hold.

### inquirer
**Installed Version: 15.0.0**

- Used by `choose` in `scripts/helpers/prompts.ts` for the select prompts in our scripts.
- As of 12/30/2026: **16.0.3** is available. Held at **15.0.0**. Version 16 depends on `@inquirer/external-editor` 5.x, which uses `import.meta`. Patch **4.0.1** of that package, which `inquirer` 15 accepts, has the same problem, so an entry in `overrides` keeps `@inquirer/external-editor` at **4.0.0**. Remove the override together with this hold. Our Babel transform for Jest cannot convert `import.meta` to CommonJS, so `scripts/helpers/prompts.test.ts` fails with `Must use import to load ES Module`. Run that test before removing this hold.

### he
**Installed Version: 2.0.0**

- Used by `sanitizeMinuteSheetForm` in `web-api/src/business/useCaseHelper/trialSessionMinutes/formatMinuteSheet.ts` to HTML-encode trial session minute sheet input before it is rendered into the PDF.
- As of 10/13/2026: upgraded from 1.2.0 (2018) to **2.0.0**. Version 2 is ESM-only: its `exports` field points to `src/he.mjs`, and it has no `main` or bundled types. `he` is in the `transformIgnoreModules` list in `web-api/jest-unit.config.ts`, and that config's `transform` pattern also matches `.mjs`, because Jest can't load the untransformed `.mjs` file. `encode()` output with the options we use (`useNamedReferences: true`, and the defaults) was compared against 1.2.0 on HTML, quote, Unicode, emoji, control-character, and lone-surrogate inputs and was identical. `s3rver` still depends on he 1.x, so npm nests a 1.2.0 copy for it.

### pixelmatch
**Installed Version: 8.0.0**

- Used by `generateAndVerifyPdfDiff` for the visual PDF tests (`npm run test:document-generation`). Those tests need GraphicsMagick and Ghostscript, so they normally run in CI (`pdfs.yml`, inside the `efcms-local` image) rather than locally on macOS.
- As of 10/13/2026: upgraded from 7.2.0 to **8.0.0**. The API is unchanged, but v8 compares colors with a new metric (OKLab/HyAB instead of YIQ), so pixel-difference counts differ from v7 at the same `threshold`. If visual PDF tests start failing right after a pixelmatch upgrade, compare against the previous version before re-baselining the expected images.

### stylelint
**Installed Version: 18.3.0**

- As of 11/03/2026, the next major version of `stylelint` `18.0.0` is available. `stylelint-config-standard` has an update to `41.0.0` that lists the new version of `stylelint` as a peer dependency, however, `stylelint-config-standard-scss` still lists version `17` as a peer, so they upgrade needs to wait until this package is updated as well. It appears to be updated often so we shouldn't have to wait too long. `stylelint-config-idiomatic-order` does not receive frequent updates, but it does not list a specific version of `stylelint` as a peer, so it shouldn't block the upgrade.
- As of 11/09/2026: `stylelint` **18.0.0** is available. Still blocked — `stylelint-config-standard-scss@17.0.0` still peers `stylelint ^17.0.0`. Held at **17.16.0**.
- As of 12/01/2026: Unblocked. `stylelint-config-standard-scss@18.0.0` supports `stylelint` 18, so we upgraded to `stylelint` **18.1.0**, `stylelint-config-standard` **41.1.0**, and `stylelint-config-standard-scss` **18.0.0**, and removed `stylelint` and `stylelint-config-standard` from the `caveats` array in `scripts/npm/upgrade-npm-packages.ts`. We also removed the redundant `'stylelint-config-recommended'` entry from `extends` in `stylelint.config.js` because placing it after `'stylelint-config-standard-scss'` re-enabled `value-no-invalid` from `stylelint-config-recommended@19.0.0`.

## Troubleshooting

### Incrementing the Node Cache Key Version

It's rare to need modify cache key. One reason you may want to do so is if a package fails to install properly, and CircleCI, unaware of the failed installation, stores the corrupted cache. In this case, we will need to increment the cache key version so that CircleCI is forced to reinstall the node dependencies and save them using the new key. To update the cache key, locate `vX-npm` and `vX-cypress` (where X represents the current cache key version) in the config.yml file, and then increment the identified version.

## Appendix: CI images, scanning, and dev

This section explains why dependency rotations publish the CircleCI image (`ef-cms-us-east-1`) to **dev** first, and why scans must use the **same image tag** that deploy will pull—not a fresh local rebuild.

### Why timing matters

Our Dockerfiles install OS packages with `apt-get` without pinning every Debian package version. Two builds from the same `Dockerfile` git commit at different times can therefore contain **different installed package versions**, even when the image tag is the same.

DAWSON promotes a given CI image tag from environment to environment (for example dev → staging → test → prod). CircleCI always pulls that tag from the environment's ECR. **The image digest for a tag should match everywhere** once it has been published—but a scanner that **rebuilds** the image instead of pulling the tag from ECR may not be looking at what deploy will actually run.

### Missed vulnerability (scan looks clean, deployed image is not)

| When | What happens |
|------|----------------|
| Friday | Dependencies PR finishes; Trivy on the PR rebuilds the image and passes. |
| Monday | PR merges to `staging`. |
| Friday (next week) | A new CVE is published against a Debian package already in the image. |
| Saturday | We build and publish the CI image to **prod**'s ECR. The build still has the **vulnerable** package (no fix in the repos yet). |
| Sunday (midday) | Debian publishes a patched package. |
| Sunday night | The scheduled scan **rebuilds** the image. This time `apt-get` installs the **fixed** package. Trivy reports no issue. |

**Result:** Prod runs a vulnerable image, but the scan saw a newer build that already picked up the fix. The gate gave a false sense of safety.

### False alarm (deployed image is fine, scan reports a problem)

| When | What happens |
|------|----------------|
| Friday | Dependencies PR finishes; PR Trivy passes. |
| Monday | PR merges. |
| Saturday | We build and publish the CI image to **prod**. The image has the **current** (still safe) package version. |
| Sunday (morning) | An unrelated Debian security update lands; a new package version introduces a flaw. |
| Sunday (midday) | A CVE is filed against that new version. |
| Sunday night | The scheduled scan **rebuilds** and pulls the **newer vulnerable** package. Trivy opens an alert. |

**Result:** The image already in ECR is not affected, but the scan built a different image and reported a vulnerability we are not actually running.

### What we do instead

1. **Publish to dev first** — After changing the CI `Dockerfile` or bumping the `efcms-docker-image` tag, run `npm run deploy:ci-image` with `. scripts/env/set-env.zsh dev` so the new tag exists in a known environment before broader promotion.
2. **Manually scan what we deploy** — After publishing to dev, run the ECR-image Trivy commands in [Container Finding Triage](./security/container-findings-triage.md#step-1-confirm-the-vulnerable-package-is-present) using dev credentials and the tag pinned in `.circleci/config.yml`. Review and record the results before promotion. The current container workflows rebuild the CI image and scan local `ef-cms-us-east-1:latest`; passing those checks does not verify the published artifact.
3. **Promote deliberately** — Use `CHANGES.md` and `npm run deploy:ci-image:from dev` (or equivalent) so other environments receive the same tag after dev has been exercised and scanned.

Automated scanning of the published ECR image remains a follow-up; until then, the manual scan above is required to verify the artifact being promoted. Longer term, **pinning OS packages** in Dockerfiles would also make rebuilds more reproducible.
