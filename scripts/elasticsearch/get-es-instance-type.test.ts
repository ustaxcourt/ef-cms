import { spawnSync } from 'node:child_process';
import path from 'node:path';
import {
  type DawsonDeploymentEnvironment,
  SUPPORTED_DAWSON_DEPLOYMENT_ENVIRONMENTS,
} from '../github-actions/deployment-environment.helpers';

const SCRIPT_PATH = path.join(__dirname, 'get-es-instance-type.sh');
const REPOSITORY_ROOT = path.resolve(__dirname, '../..');
const ENVIRONMENTS_WITH_INSTANCE_TYPES =
  SUPPORTED_DAWSON_DEPLOYMENT_ENVIRONMENTS.filter(
    ({ elasticsearchInstanceType }) => elasticsearchInstanceType,
  );

describe('get-es-instance-type.sh', () => {
  it.each(ENVIRONMENTS_WITH_INSTANCE_TYPES)(
    'returns the configured instance type for $branch',
    (environment: DawsonDeploymentEnvironment): void => {
      const result = spawnSync('bash', [SCRIPT_PATH, environment.branch], {
        cwd: REPOSITORY_ROOT,
        encoding: 'utf8',
      });

      expect(result.status).toBe(0);
      expect(result.stdout).toBe(`${environment.elasticsearchInstanceType}\n`);
    },
  );

  it('rejects branches that have no configured instance type', () => {
    const result = spawnSync('bash', [SCRIPT_PATH, 'feature-branch'], {
      cwd: REPOSITORY_ROOT,
      encoding: 'utf8',
    });

    expect(result.status).toBe(1);
    expect(result.stdout).toBe('');
  });
});
