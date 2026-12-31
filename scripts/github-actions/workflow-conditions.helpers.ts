import { load } from 'js-yaml';

export type JobCondition = { condition?: string; job: string };

type Workflow = { jobs?: Record<string, { if?: unknown } | null> };

export const jobConditions = (workflow: string): JobCondition[] => {
  const jobs = (load(workflow) as Workflow | undefined)?.jobs ?? {};

  return Object.entries(jobs).map(([job, config]) => {
    const condition = config?.if;
    return condition === undefined || condition === null
      ? { job }
      : { condition: String(condition).replace(/\s+/g, ' ').trim(), job };
  });
};

export const hasOrOutsideParentheses = (expression: string): boolean => {
  let depth = 0;
  let quoted = false;
  for (let index = 0; index < expression.length; index++) {
    const char = expression[index];
    if (char === "'") {
      quoted = !quoted;
    } else if (quoted) {
      continue;
    } else if (char === '(') {
      depth++;
    } else if (char === ')') {
      depth--;
    } else if (depth === 0 && expression.startsWith('||', index)) {
      return true;
    }
  }
  return false;
};
