import { getCurrentDateTimeInMillis } from '@shared/business/utilities/DateHandler';

const SPINNER_FRAMES = ['⠋', '⠙', '⠹', '⠸', '⠼', '⠴', '⠦', '⠧', '⠇', '⠏'];

export type Spinner = {
  fail: (text: string) => void;
  succeed: (text: string) => void;
  update: (text: string) => void;
};

export function createSpinner(initialText: string): Spinner {
  let frameIndex = 0;
  let currentText = initialText;
  let lastRenderTime = 0;
  const canRenderInline = typeof process.stdout.clearLine === 'function';

  const render = (): void => {
    process.stdout.clearLine(0);
    process.stdout.write(`\r${SPINNER_FRAMES[frameIndex]} ${currentText}`);
    frameIndex = (frameIndex + 1) % SPINNER_FRAMES.length;
    lastRenderTime = getCurrentDateTimeInMillis();
  };

  const interval = canRenderInline ? setInterval(render, 80) : undefined;

  if (canRenderInline) {
    render();
  } else {
    process.stdout.write(`${initialText}\n`);
  }

  return {
    update: (text: string): void => {
      currentText = text;
      const now = getCurrentDateTimeInMillis();
      if (canRenderInline && now - lastRenderTime >= 100) {
        lastRenderTime = now;
        render();
      }
    },
    succeed: (text: string): void => {
      if (interval) clearInterval(interval);
      if (canRenderInline) process.stdout.clearLine(0);
      process.stdout.write(`${canRenderInline ? '\r' : ''}✔ ${text}\n`);
    },
    fail: (text: string): void => {
      if (interval) clearInterval(interval);
      if (canRenderInline) process.stdout.clearLine(0);
      process.stdout.write(`${canRenderInline ? '\r' : ''}✖ ${text}\n`);
    },
  };
}
