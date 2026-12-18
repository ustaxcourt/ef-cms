# Creating a New Lower Environment in an Empty AWS Account

## Description

This runbook describes the process of creating a new DAWSON lower environment in an otherwise empty AWS account.

## ⚠️ Caution ⚠️

- Proceed with the expectation that this runbook is out of date.
- Carefully inspect every command and script herein, cross-referencing operational environments, before running.
- Assume all AWS console and GitHub navigation directions are out of date.
- Verify the AWS account and profile before running commands that create or modify resources.
- ⚖️ indicates steps that should only be performed in environments that are to have prod-like data.
- Update this document as necessary.

## Prerequisites
- New AWS account
  - DAWSON AWS accounts should be named in the following convention: `dawson-workloads-[env]`
- SSO user that is able to assume an admin role in the new AWS account
- GitHub CLI authenticated with repository administrator access
- You should know ahead of time if this environment will have prod-like data
- Some secrets:
  - Dmarc Policy for outgoing email (string)
  - Production AWS account ID (number)
  - Production documents bucket name (string)
  - ARN of the external flexion developer role (string)
  - Additional secrets for environments with prod-like data:
    - Days to keep logs in Kibana (number)
    - Nodes in the Opensearch cluster for Kibana (number)
    - Opensearch instance type for Kibana (string)
    - Opensearch volume size for Kibana (number)
    - IRS superuser email address for prod-like email (email address)
    - Nodes in the efcms-search-[env]* Opensearch cluster (number)
    - Opensearch instance type for the main efcms-search-[env]* Opensearch cluster (string)
    - Volume size for prod-like Opensearch instances (number)
    - Maximum capacity for prod-like RDS clusters (string) [eg. "0.9"]
    - Minimum capacity for prod-like RDS clusters (string) [eg. "0.1"]
    - RUM sample rate for requests (string) [eg. "0.99"]
- You should know ahead of time if you intend for this account to have its own `info` cluster. Otherwise, if you intend for this account to post its logs to an `info` cluster in another account, you will need to know:
  - The ARN of the remote `info` cluster
  - The endpoint (URL) of the remote `info` cluster

## Steps
1. Create a block in your `~/.aws/config` file for the new account:
   1. Open the `~/.aws/config` file in your text editor of choice
   1. Paste the following configuration block, populating the values appropriately:
      ```pycon
      [profile ustc-exp9]
      sso_start_url = <SSO URL>
      sso_region = us-east-1
      sso_account_id = <ACCOUNT ID>
      sso_role_name = <SSO ROLE>
      region = us-east-1
      ```
   1. Save the file
1. Start a fresh terminal session which does not have any DAWSON-related environment variables exported
1. Export an `ENV` variable using the shorthand name of this new environment:
   ```bash
   export ENV="exp9"
   ```
1. Export an `AWS_PROFILE` variable matching the exact name of the profile you added earlier:
   ```bash
   export AWS_PROFILE="ustc-exp9"
   ```
1. Establish an AWS SSO session:
   ```bash
   aws sso login
   ```
1. Create the `account_deploy` secrets for this environment, populating the values appropriately:
   1. Lower environment with its own `info` OpenSearch cluster:
      ```bash
      scripts/secrets/create-account-secrets.ts \
        --domain "ustaxcourt.gov" \
        --env "$ENV" \
        --external-trusted-role-arn "<Flexion-Developer ARN>"
      ```
   1. Lower environment that is a consumer of a separate `info` OpenSearch cluster:
      ```bash
      scripts/secrets/create-account-secrets.ts \
        --domain "ustaxcourt.gov" \
        --env "$ENV" \
        --external-trusted-role-arn "<Flexion-Developer ARN>" \
        --opensearch-logs-cluster-arn "<Remote OpenSearch Cluster ARN>" \
        --opensearch-logs-endpoint "<Remote OpenSearch Endpoint>" \
        --opensearch-logs-instance-count 0
      ```
   1. Lower environment with prod-like data:
      ```bash
      scripts/secrets/create-account-secrets.ts \
        --domain "ustaxcourt.gov" \
        --env "$ENV" \
        --external-trusted-role-arn "<Flexion-Developer ARN>" \
        --log-expiration-days <LOWER ENV LOG EXIRATION DAYS> \
        --opensearch-logs-instance-count <LOWER ENV LOG INSTANCE COUNT> \
        --opensearch-logs-instance-type "<LOWER ENV LOG INSTANCE TYPE>" \
        --opensearch-logs-volume-size <LOWER ENV LOG VOLUME SIZE GB>
      ```
1. Create the `[env]_deploy` secret for this environment, populating the values appropriately:
   1. Lower environment:
      ```bash
      scripts/secrets/create-env-secrets.ts \
        --domain "ustaxcourt.gov" \
        --email-dmarc-policy "<DMARC POLICY>" \
        --enable-email \
        --enable-health-checks \
        --env "$ENV" \
        --prod-account-id "<PROD ACCOUNT ID>" \
        --prod-documents-bucket "<PROD DOCUMENTS BUCKET NAME>"
      ```
   1. Lower environment with prod-like data:
      ```bash
      scripts/secrets/create-env-secrets.ts \
        --admin-user-email "<ADMIN USER EMAIL>" \
        --domain "ustaxcourt.gov" \
        --email-dmarc-policy "<DMARC POLICY>" \
        --enable-dynamsoft \
        --enable-email \
        --enable-health-checks \
        --env "$ENV" \
        --generate-secure-default-account-password \
        --irs-superuser-email "<IRS SUPERUSER EMAIL>" \
        --opensearch-instance-count <PROD-LIKE INSTANCE COUNT> \
        --opensearch-instance-type "<PROD-LIKE INSTANCE TYPE>" \
        --opensearch-volume-size <PROD-LIKE VOLUME SIZE> \
        --prod-account-id "<PROD ACCOUNT ID>" \
        --prod-documents-bucket "<PROD DOCUMENTS BUCKET NAME>" \
        --rds-max-capacity <PROD-LIKE MAX CAPACITY> \
        --rds-min-capacity <PROD-LIKE MIN CAPACITY> \
        --rum-sample-rate <RUM SAMPLE RATE>
      ```
1. If this is a prod-like environment, create its `efcms-deployer` secret by copying the canonical production secret:
   ```bash
   (
     set -euo pipefail
     export PRODUCTION_AWS_PROFILE="<AWS profile name for the production account>"
     aws sso login --profile "$PRODUCTION_AWS_PROFILE"
     secret_string_file="$(mktemp)"
     chmod 600 "$secret_string_file"
     trap 'rm -f -- "$secret_string_file"' EXIT

     aws secretsmanager get-secret-value \
       --profile "$PRODUCTION_AWS_PROFILE" \
       --region us-east-1 \
       --secret-id efcms-deployer \
       --query SecretString \
       --output text > "$secret_string_file"

     aws secretsmanager create-secret \
       --profile "$AWS_PROFILE" \
       --region us-east-1 \
       --name efcms-deployer \
       --description "GitHub App credentials for deployment workflow dispatch" \
       --secret-string "file://$secret_string_file"
   )
   ```
   Use `put-secret-value` rather than `create-secret` if the target already has
   this secret and needs the current version.
1. Create Cloudwatch log groups:
   ```bash
   scripts/cloudwatch/create-missing-log-groups.sh "$ENV"
   ```
1. Run an `account-specific` terraform deployment:
   ```bash
   npm run deploy:account-specific
   ```
1. Configure the GitHub Actions deployment environment:
   1. Set the `GITHUB_ENVIRONMENT` environment variable:
      ```bash
      export GITHUB_ENVIRONMENT="$(scripts/github-actions/get-github-actions-environment.ts)"
      ```
   1. Set the `AWS_ROLE_ARN` environment variable:
      ```bash
      export AWS_ROLE_ARN="$(
        terraform -chdir=web-api/terraform/applyables/account-specific \
          output -raw github_actions_deployment_role_arn
      )"
      ```
   1. Set the `deployment_branch_policy` for this environment:
      ```bash
      gh api --method PUT \
        "repos/ustaxcourt/ef-cms/environments/${GITHUB_ENVIRONMENT}" \
        --input - <<'JSON'
         {
           "deployment_branch_policy": {
             "protected_branches": false,
             "custom_branch_policies": true
           }
         }
         JSON
      ```
   1. Set the `deployment-branch-policies` for this environment:
      ```bash
      gh api --method POST \
        "repos/ustaxcourt/ef-cms/environments/${GITHUB_ENVIRONMENT}/deployment-branch-policies" \
        --field "name=${GITHUB_ENVIRONMENT}" \
        --field type=branch
      ```
    1. Set the `AWS_ROLE_ARN` variable for this environment:
      ```bash
      gh variable set AWS_ROLE_ARN \
        --repo ustaxcourt/ef-cms \
        --env "$GITHUB_ENVIRONMENT" \
        --body "$AWS_ROLE_ARN"
      ```
   1. Set the `GHA_DEPLOYMENTS_ENABLED` variable for this environment:
      ```bash
      gh variable set GHA_DEPLOYMENTS_ENABLED \
        --repo ustaxcourt/ef-cms \
        --env "$GITHUB_ENVIRONMENT" \
        --body true
      ```
1. If this environment is to have its own Kibana `info` cluster, set up the OpenSearch mappings
   for CloudWatch logs in Kibana:
   1. Create a user in the `log_viewers` user pool:
      1. Determine the user pool id:
         ```bash
         export LOG_VIEWER_POOL_ID=$(aws cognito-idp list-user-pools \
           --query "UserPools[?Name == 'log_viewers'].Id | [0]" \
           --max-results 1 --region us-east-1 --output text)
         ```
      1. Create a user, replacing `<USERNAME>` with your chosen username and `<COURT EMAIL ADDRESS>` with your Court email address:
         ```bash
         aws cognito-idp admin-create-user \
           --user-pool-id "$LOG_VIEWER_POOL_ID" \
           --username "<USERNAME>" \
           --region us-east-1 \
           --user-attributes 'Name="email",Value="<COURT EMAIL ADDRESS>"' \
           --temporary-password "Testing1234$"
         ```
   1. Log into Kibana (renamed OpenSearch Dashboards) with the new user:
      1. Determine the Kibana URL and launch it in your default browser:
         ```bash
         export LOG_CLUSTER_DOMAIN=$(aws opensearch describe-domain \
           --domain-name info \
           --query "DomainStatus.Endpoint" \
           --output text)
         open "https://${LOG_CLUSTER_DOMAIN}/_dashboards"
         ```
      1. Log in with the user you just created, using the temporary password
      1. Set a new permanent password and save your credentials
   1. Create a mapping template for indices beginning with `cwl`:
      1. In Kibana, navigate to the "Dev Tools" (near the bottom of the main menu)
      1. Replace the query on the left with the following:
         ```
         PUT _template/cwl
         ```
      1. In your terminal, copy the contents of `./aws/lambdas/LogsToElasticSearch_info/index-template.json` to your clipboard:
         ```bash
         pbcopy < ./aws/lambdas/LogsToElasticSearch_info/index-template.json
         ```
      1. Back in the browser, paste the contents you just copied, starting on a newline under `PUT _template/cwl`
      1. Click the play button to submit the query
1. Copy the `NS` record for this hosted zone into the hosted zones that precede it:
   1. Log into this new account in the AWS console and navigate to the Route 53 dashboard
   1. Click on "Hosted zones" and select this environment's hosted zone
   1. Click on the "Type" filter and select "NS"
   1. Copy the value of this hosted zone's `NS` record to your clipboard
   1. Log into the AWS console for the account that owns the `ustaxcourt.gov` hosted zone and navigate to the Route 53 dashboard
   1. Click on "Hosted zones" and select the `ustaxcourt.gov` hosted zone
   1. Create a new `NS` record:
      1. Click "Create record"
      1. Record name: `<env>.ef-cms`
      1. Record type: `NS`
      1. Paste the value you copied earlier
      1. Click "Create record" to create the `NS` record
   1. Log into the AWS console for the account that owns the `ef-cms.ustaxcourt.gov` hosted zone and navigate to the Route 53 dashboard
   1. Click on "Hosted zones" and select the `ef-cms.ustaxcourt.gov` hosted zone
   1. Create a new `NS` record:
      1. Click "Create record"
      1. Record name: `<env>`
      1. Record type: `NS`
      1. Paste the value you copied earlier
      1. Click "Create record" to create the `NS` record
1. Run an `allColors` terraform deployment, resolving errors when necessary:
   1. Set up some environment variables emulating a blue -> green deployment:
      ```bash
      export CURRENT_COLOR=blue
      export DEPLOYING_COLOR=green
      export SOURCE_TABLE="efcms-${ENV}-alpha"
      export DESTINATION_TABLE="efcms-${ENV}-alpha"
      ```
   1. Run an `allColors` terraform deployment:
      ```bash
      npm run deploy:allColors "$ENV"
      ```
   1. The Cognito pool will fail to create. To resolve, run a script to verify the `noreply@<env>.ef-cms.ustaxcourt.gov` email address:
      ```bash
      EFCMS_DOMAIN="${ENV}.ef-cms.ustaxcourt.gov" REGION=us-east-1 web-api/verify-ses-email.sh
      ```
   1. The SES `email_forwarding_rule_set` is not active. To activate:
      1. Log in to this new account in the AWS console and navigate to the SES dashboard
      1. Click on "Email receiving"
      1. Click the checkbox next to the `email_forwarding_rule_set` and click "Set as active"
   1. Run an `allColors` terraform deployment again now that the errors have been resolved:
      ```bash
      npm run deploy:allColors "$ENV"
      ```
1. Run a color-specific terraform deployment for green:
   1. Run a color-specific terraform deployment:
      ```bash
      npm run "deploy:${DEPLOYING_COLOR}" "$ENV"
      ```
   1. The first run will fail, but you can run it again without modifying anything and it will succeed the second time:
      ```bash
      npm run "deploy:${DEPLOYING_COLOR}" "$ENV"
      ```
1. Run a color-specific terraform deployment for blue:
   1. Set up some environment variables emulating a green -> blue deployment:
      ```bash
      export CURRENT_COLOR=green
      export DEPLOYING_COLOR=blue
      ```
   1. Run a color-specific terraform deployment:
      ```bash
      npm run "deploy:${DEPLOYING_COLOR}" "$ENV"
      ```
   1. The first run will fail, but you can run it again without modifying anything and it will succeed the second time:
      ```bash
      npm run "deploy:${DEPLOYING_COLOR}" "$ENV"
      ```
1. Write configuration values to AWS SSM:
   1. `current-color`:
      ```bash
      aws ssm put-parameter \
        --region us-east-1 --name "/DAWSON/${ENV}/current-color" \
        --value "blue" --type "String" --overwrite
      ```
   1. `destination-table-version`:
      ```bash
      aws ssm put-parameter \
         --region us-east-1 --name "/DAWSON/${ENV}/destination-table-version" \
         --value "alpha" --type "String" --overwrite
      ```
   1. `migrate`:
      ```bash
      aws ssm put-parameter \
         --region us-east-1 --name "/DAWSON/${ENV}/migrate" \
         --value "true" --type "String" --overwrite
      ```
   1. `migration-queue-empty`:
      ```bash
      aws ssm put-parameter \
         --region us-east-1 --name "/DAWSON/${ENV}/migration-queue-empty" \
         --value "true" --type "String" --overwrite
      ```
   1. `source-table-version`:
      ```bash
      aws ssm put-parameter \
         --region us-east-1 --name "/DAWSON/${ENV}/source-table-version" \
         --value "alpha" --type "String" --overwrite
      ```
1. Create the USTC admin user:
   ```bash
   scripts/user/setup-ustc-admin-user.ts
   ```
1. Create the Zendesk user:
   ```bash
   scripts/user/setup-zendesk-user.ts
   ```
1. Merge `origin/staging` into the branch that corresponds to this lower environment:
   ```bash
   git checkout experimental9
   git pull
   git merge origin/staging
   git push
   ```
1. Deploy the latest docker image to this account's ECR:
   ```bash
   export DESTINATION_TAG=$(grep docker-image: .circleci/config.yml | awk -F':' '{print $3}')
   ./scripts/ecr/docker-to-ecr.sh
   ```
1. Create the `[env]_dawson` postgres user:
   ```bash
   cd ./scripts/postgres && ./create-rds-users.sh && cd ../..
   ```
1. Set up postgres:
   1. Lower environment with prod-like data:
      1. Sync the `documents` bucket:
         ```bash
         export EFCMS_DOMAIN="${ENV}.ef-cms.ustaxcourt.gov"
         export PROD_DOCUMENTS_BUCKET_NAME="<PROD DOCUMENTS BUCKET NAME>"
         export DOCUMENTS_BUCKET_NAME="${EFCMS_DOMAIN}-documents-${ENV}-us-east-1"
         aws s3 sync "s3://${PROD_DOCUMENTS_BUCKET_NAME}" "s3://${DOCUMENTS_BUCKET_NAME}"
         ```
      1. Restore the production database:
         1. Open a new terminal session, point to the `prod` environment, and restore the production
            database to this lower environment. This will take a while, so you may want to run
            it in a `tmux` or `screen` session:
            ```bash
            source scripts/env/set-env.zsh prod
            TARGET_ENV="exp9" \
            TARGET_ACCOUNT_ID="<NEW AWS ACCOUNT ID>" \
              scripts/postgres/restoreDbFromSource.ts
            ```
            Replace `exp9` and the account ID with the new environment's values.
      1. In the terminal pointed to the new lower environment, run:
         ```bash
         source scripts/env/set-env.zsh "ustc-${ENV}"
         scripts/user/setup-glued-users.ts
         ```
   1. Lower environment (without prod-like data):
      1. Write feature flags to the `dwFeatureFlags` table:
         1. `aws-batch-zipper-minimum-count`:
            ```bash
            scripts/postgres/featureFlags/setup-aws-batch-zipper-minimum-count.ts
            ```
         1. `chief-judge-name`:
            ```bash
            scripts/postgres/featureFlags/setup-chief-judge-name-flag.ts
            ```
         1. `clerk-of-court-configuration`:
            ```bash
            scripts/postgres/featureFlags/setup-clerk-of-court-config.ts
            ```
         1. `document-visibility-policy-change-date`:
            ```bash
            scripts/postgres/featureFlags/setup-document-visibility-policy-change-date.ts
            ```
         1. `e-consent-fields-enabled-feature-flag`:
            ```bash
            scripts/postgres/featureFlags/setup-e-consent-fields-enabled-feature-flag.ts
            ```
         1. `new-trial-cities`:
            ```bash
            scripts/postgres/featureFlags/setup-new-trial-cities.ts
            ```
         1. `section-outbox-number-of-days`:
            ```bash
            scripts/postgres/featureFlags/setup-section-outbox-retrieval-days.ts
            ```
         1. `use-change-of-address-lambda`:
            ```bash
            scripts/postgres/featureFlags/setup-use-change-of-address-lambda-flag.ts
            ```
1. Create a configuration file for this environment:
   1. Copy the example configuration:
      ```bash
      cp scripts/env/environments/example.env "scripts/env/environments/ustc-${ENV}.env"
      ```
   1. Open the configuration file in your text editor of choice and replace the following variables with the appropriate values:
      1. `ENV`
      1. `AWS_PROFILE`
      1. `AWS_ACCOUNT_ID`
   1. Save the file
1. Become a `dawson_developer`:
   ```bash
   . scripts/env/set-env.zsh "ustc-${ENV}"
   ```
1. Deploy the lower environment with GitHub Actions:
   ```bash
   npm run deploy:to -- "$ENV"
   ```
