const { chromium } = require('playwright');
const assert = require('node:assert/strict');

const url = process.env.GAME_URL || 'https://hoopstarsv2.onrender.com/?e2e=1';

(async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    const pageErrors = [];
    page.on('pageerror', error => pageErrors.push(error.message));

    let ready = false;
    for (let attempt = 0; attempt < 36; attempt++) {
      try {
        await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 15000 });
        await page.waitForFunction(() => !!window.__HOOPSTARS_E2E__, { timeout: 3000 });
        ready = true;
        break;
      } catch (error) {
        if (attempt === 35) throw error;
        await new Promise(resolve => setTimeout(resolve, 5000));
      }
    }
    assert.equal(ready, true, 'La versión desplegada no expuso el diagnóstico E2E');

    await page.evaluate(() => window.__HOOPSTARS_E2E__.startLocal());
    await page.waitForFunction(() => window.__HOOPSTARS_E2E__.state().phase === 'play', { timeout: 12000 });

    const beforeLeft = await page.evaluate(() => window.__HOOPSTARS_E2E__.state().x);
    await page.keyboard.down('ArrowLeft');
    await page.waitForTimeout(700);
    await page.keyboard.up('ArrowLeft');
    const afterLeft = await page.evaluate(() => window.__HOOPSTARS_E2E__.state().x);
    assert.ok(afterLeft < beforeLeft - 15, `ArrowLeft no movió al jugador: ${beforeLeft} -> ${afterLeft}`);

    const beforeRight = afterLeft;
    await page.keyboard.down('ArrowRight');
    await page.waitForTimeout(700);
    await page.keyboard.up('ArrowRight');
    const afterRight = await page.evaluate(() => window.__HOOPSTARS_E2E__.state().x);
    assert.ok(afterRight > beforeRight + 15, `ArrowRight no movió al jugador: ${beforeRight} -> ${afterRight}`);

    assert.deepEqual(pageErrors, [], `Errores JavaScript en navegador: ${pageErrors.join('; ')}`);
    console.log(JSON.stringify({ passed: true, beforeLeft, afterLeft, afterRight }));
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
