import {
  hasOrOutsideParentheses,
  jobConditions,
} from './workflow-conditions.helpers';

describe('jobConditions', () => {
  it('reads single-line and folded conditions for each job, skipping step conditions', () => {
    const workflow = [
      'name: Example',
      'on: push',
      '',
      'jobs:',
      '  single:',
      '    name: Single',
      "    if: github.event_name == 'push'",
      '    steps:',
      '      - run: echo',
      '        if: failure()',
      '',
      '  # a comment between jobs',
      '  folded:',
      '    if: >-',
      '      always() &&',
      "      github.event_name == 'push'",
      '    runs-on: ubuntu-latest',
      '  literal:',
      '    if: |',
      '      true',
      '  unconditional:',
      '    runs-on: ubuntu-latest',
      'outputs-after-jobs:',
      '  ignored:',
      '    if: true',
    ].join('\n');

    expect(jobConditions(workflow)).toEqual([
      { condition: "github.event_name == 'push'", job: 'single' },
      { condition: "always() && github.event_name == 'push'", job: 'folded' },
      { condition: 'true', job: 'literal' },
      { job: 'unconditional' },
    ]);
  });

  it('reads a job whose header has a trailing comment', () => {
    const workflow = [
      'jobs:',
      '  my-job: # comment',
      "    if: github.event_name == 'push' # another comment",
    ].join('\n');

    expect(jobConditions(workflow)).toEqual([
      { condition: "github.event_name == 'push'", job: 'my-job' },
    ]);
  });

  it('reads flow-style jobs and non-string conditions', () => {
    expect(
      jobConditions('jobs: { a: { if: true }, b: { if: 1 }, c: { if: } }'),
    ).toEqual([
      { condition: 'true', job: 'a' },
      { condition: '1', job: 'b' },
      { job: 'c' },
    ]);
  });

  it('treats a job with no body as unconditional', () => {
    expect(jobConditions('jobs:\n  only:\n')).toEqual([{ job: 'only' }]);
  });

  it.each([
    ['a file without a jobs section', 'name: Example\non: push\n'],
    ['an empty file', ''],
  ])('returns no jobs for %s', (_, workflow) => {
    expect(jobConditions(workflow)).toEqual([]);
  });

  it('throws on invalid YAML rather than guessing', () => {
    expect(() => jobConditions('jobs:\n    if: true\n  only:\n')).toThrow();
  });
});

describe('hasOrOutsideParentheses', () => {
  it.each([
    ['a || b', true],
    ['a && b || c', true],
    ['(a) || (b)', true],
    ["a == 'it''s' || b", true],
    ['a && b', false],
    ['(a || b)', false],
    ['a && (b || (c && d))', false],
    ["a == 'x || y'", false],
    ["a == '(' && b", false],
    ['', false],
  ])('%j → %s', (expression, expected) => {
    expect(hasOrOutsideParentheses(expression)).toBe(expected);
  });
});
