import { validateDeploymentEnvironment } from './validate-deployment-environment.helpers';

describe('validate-deployment-environment.helpers', () => {
  it('accepts a valid AWS IAM role configured for an environment', () => {
    expect(() =>
      validateDeploymentEnvironment({
        environmentName: 'staging',
        roleArn: 'arn:aws:iam::123456789012:role/GitHubActionsDeployment',
      }),
    ).not.toThrow();
  });

  it('rejects values that are not valid AWS IAM role ARNs', () => {
    expect(() =>
      validateDeploymentEnvironment({
        environmentName: 'staging',
        roleArn: 'not-an-arn',
      }),
    ).toThrow(
      'GitHub deployment environment staging must define a valid AWS IAM role ARN in AWS_ROLE_ARN',
    );
  });
});
