import { chromium } from '@playwright/test';
import { writeFile } from 'node:fs/promises';

// Run against a production build. Separate fresh contexts avoid warm browser caches.
const baseURL = process.env.PERF_BASE_URL || 'http://localhost:3100';
const output = process.argv[2] || '.cache/performance-browser.json';
const browser = await chromium.launch({ headless: true });
const results = [];
try {
  for (const mobile of [false, true]) {
    for (const route of ['/', '/login', '/courses', '/courses/javascript-himunqner/variables', '/features', '/tests']) {
      const samples = [];
      for (let run = 0; run < 3; run++) {
        const context = await browser.newContext({ viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 1000 } });
        const page = await context.newPage();
        const cdp = await context.newCDPSession(page);
        if (mobile) {
          await cdp.send('Network.enable');
          await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: 200000, uploadThroughput: 93750 });
          await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
        }
        await page.addInitScript(() => {
          window.__perf = { lcp: null, cls: 0, longTasks: 0 };
          new PerformanceObserver((list) => { for (const entry of list.getEntries()) window.__perf.lcp = entry.startTime; }).observe({ type: 'largest-contentful-paint', buffered: true });
          new PerformanceObserver((list) => { for (const entry of list.getEntries()) if (!entry.hadRecentInput) window.__perf.cls += entry.value; }).observe({ type: 'layout-shift', buffered: true });
          new PerformanceObserver((list) => { window.__perf.longTasks += list.getEntries().reduce((sum, entry) => sum + Math.max(0, entry.duration - 50), 0); }).observe({ type: 'longtask', buffered: true });
        });
        const response = await page.goto(baseURL + route, { waitUntil: 'load' });
        await page.waitForTimeout(2500);
        samples.push(await page.evaluate((status) => {
          const nav = performance.getEntriesByType('navigation')[0];
          const scripts = performance.getEntriesByType('resource').filter((entry) => entry.initiatorType === 'script');
          return { status, ...window.__perf, ttfb: nav.responseStart, scriptBytes: scripts.reduce((sum, entry) => sum + entry.encodedBodySize, 0), scripts: scripts.length };
        }, response.status()));
        await context.close();
      }
      results.push({ route, mobile, samples });
      console.log(JSON.stringify(results.at(-1)));
    }
  }
  await writeFile(output, JSON.stringify({ baseURL, conditions: '3 cold Chromium contexts; mobile: 4x CPU, 150ms RTT, 1.6Mbps; 2.5s after load; lab only', results }, null, 2));
} finally { await browser.close(); }
