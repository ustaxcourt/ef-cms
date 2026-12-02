import { readFileSync } from 'fs';
import path from 'path';

const REPO_ROOT = path.resolve(__dirname, '../..');

describe('.container-version', () => {
  const version = readFileSync(
    path.join(REPO_ROOT, '.container-version'),
    'utf-8',
  );

  it('holds only an X.Y.Z version, with no trailing newline', () => {
    expect(version).toMatch(/^\d+\.\d+\.\d+$/);
  });

  it('matches the image CircleCI pins in .circleci/config.yml', () => {
    const config = readFileSync(
      path.join(REPO_ROOT, '.circleci/config.yml'),
      'utf-8',
    );

    expect(config).toContain(
      `&efcms-docker-image $AWS_ACCOUNT_ID.dkr.ecr.us-east-1.amazonaws.com/ef-cms-us-east-1:${version}\n`,
    );
  });
});
