import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './checks',
  use: {
    browserName: 'chromium',
    launchOptions: { executablePath: process.env.RUNS_DESIGN_CHROME || undefined },
  },
});
