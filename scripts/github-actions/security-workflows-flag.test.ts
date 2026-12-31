import {
  hasOrOutsideParentheses,
  jobConditions,
} from './workflow-conditions.helpers';
import { readFileSync, readdirSync } from 'fs';
import { resolve } from 'path';

const WORKFLOWS_DIR = resolve(__dirname, '../../.github/workflows');
const FLAG = "vars.GHA_SECURITY_SCANNING_ENABLED == 'true'";
const FLAG_FIRST =
  /^(?:always\(\) && )?vars\.GHA_SECURITY_SCANNING_ENABLED == 'true'(?: && (.+))?$/;

const isGatedOnFlag = (condition?: string): boolean => {
  const match = condition?.match(FLAG_FIRST);
  return !!match && !hasOrOutsideParentheses(match[1] ?? '');
};

const securityWorkflows = readdirSync(WORKFLOWS_DIR)
  .filter(file => /^security-.+\.ya?ml$/.test(file))
  .sort();

const jobs = securityWorkflows.flatMap(file =>
  jobConditions(readFileSync(resolve(WORKFLOWS_DIR, file), 'utf-8')).map(
    ({ condition, job }) => ({ condition, file, job }),
  ),
);

describe('security workflows feature flag', () => {
  it('finds a job in every security workflow', () => {
    expect(securityWorkflows.length).toBeGreaterThanOrEqual(6);
    expect(new Set(jobs.map(({ file }) => file))).toEqual(
      new Set(securityWorkflows),
    );
  });

  it.each(jobs)(
    '$file › $job runs only when the flag is on',
    ({ condition }) => {
      expect(isGatedOnFlag(condition)).toBe(true);
    },
  );

  it.each([
    FLAG,
    `always() && ${FLAG}`,
    `${FLAG} && github.event_name == 'push'`,
    `always() && ${FLAG} && (github.event_name == 'push' || inputs.force)`,
  ])('accepts %j', condition => {
    expect(isGatedOnFlag(condition)).toBe(true);
  });

  it.each([
    undefined,
    "github.event_name == 'push'",
    `${FLAG} && github.event_name == 'push' || inputs.force`,
    `github.event_name == 'push' || ${FLAG} && inputs.force`,
    `github.event_name == 'push' && ${FLAG}`,
    `${FLAG} || inputs.force`,
  ])(
    'rejects %j, which does not start with the flag and a safe remainder',
    condition => {
      expect(isGatedOnFlag(condition)).toBe(false);
    },
  );
});
