// Headless browser helper for the tests: serves the game folder on a fake host through request interception.
// Needs puppeteer-core (found next to another project) and a local Chrome.
import { createRequire } from 'node:module';
import { readFileSync, existsSync } from 'node:fs';
import { join, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(process.env.PUPPETEER_FROM || 'C:/WulinBricks/package.json');
const puppeteer = require('puppeteer-core');
export const ROOT = fileURLToPath(new URL('..', import.meta.url));
export const HOST = 'http://wuxing.test/';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml' };
const cache = new Map();

export async function launch() {
  return puppeteer.launch({
    executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    headless: 'new',
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'],
  });
}
// a page with the game served from disk; errors collected in page.errors
export async function openPage(browser, { width = 1280, height = 720, mobile = false, query = '', storage = null } = {}) {
  const page = await browser.newPage();
  await page.setViewport({ width, height, deviceScaleFactor: 1, isMobile: mobile, hasTouch: mobile });
  page.errors = [];
  page.on('console', (m) => { if (m.type() === 'error') page.errors.push(m.text()); });
  page.on('pageerror', (e) => page.errors.push(String(e)));
  await page.setRequestInterception(true);
  page.on('request', (req) => {
    const url = req.url();
    if (url.startsWith(HOST)) {
      const path = decodeURIComponent(new URL(url).pathname).replace(/^\//, '') || 'index.html';
      const file = join(ROOT, path);
      if (!existsSync(file)) { req.respond({ status: 404, body: 'not found' }); return; }
      let body = cache.get(file);
      if (!body) { body = readFileSync(file); cache.set(file, body); }
      req.respond({ status: 200, contentType: TYPES[extname(file)] || 'application/octet-stream', body });
      return;
    }
    if (url.startsWith('https://cdn.jsdelivr.net/')) {
      const k = 'cdn:' + url;
      if (cache.has(k)) { req.respond({ status: 200, contentType: 'text/javascript', body: cache.get(k) }); return; }
      req.continue();
      return;
    }
    if (url.startsWith('data:')) { req.continue(); return; }
    req.abort();
  });
  page.on('response', async (res) => {
    const url = res.url();
    if (url.startsWith('https://cdn.jsdelivr.net/') && res.ok()) { try { cache.set('cdn:' + url, await res.buffer()); } catch (e) { /* ignore */ } }
  });
  if (storage) {
    await page.evaluateOnNewDocument((s) => { for (const [k, v] of Object.entries(s)) localStorage.setItem(k, v); }, storage);
  }
  await page.goto(HOST + 'index.html' + query, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction('window.READY === 1', { timeout: 120000 });
  return page;
}
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
