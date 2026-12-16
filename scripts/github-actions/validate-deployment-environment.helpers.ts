const AWS_IAM_ROLE_ARN_PATTERN: RegExp =
  /^arn:aws(?:-[a-z]+)*:iam::\d{12}:role\/[A-Za-z0-9+=,.@_/-]+$/;

export const validateDeploymentEnvironment = ({
  environmentName,
  roleArn,
}: {
  environmentName: string;
  roleArn: string;
}): void => {
  if (!AWS_IAM_ROLE_ARN_PATTERN.test(roleArn)) {
    throw new Error(
      `GitHub deployment environment ${environmentName} must define a valid AWS IAM role ARN in AWS_ROLE_ARN`,
    );
  }
};
