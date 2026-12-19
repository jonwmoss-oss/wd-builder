const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { _electron } = require('playwright-core');

async function main() {
  const executablePath = process.argv[2];
  if (!executablePath) throw new Error('Provide the packaged desktop executable path.');

  const userData = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'wittle-desktop-test-')));
  let app;
  const errors = [];
  async function launch() {
    app = await _electron.launch({
      executablePath: path.resolve(executablePath),
      args: [`--user-data-dir=${userData}`]
    });
    assert.equal(await app.evaluate(({ app }) => app.getPath('userData')), userData);
    const page = await app.firstWindow();
    page.on('pageerror', (error) => errors.push(error.message));
    await page.locator('#heroSelect option').nth(1).waitFor({ state: 'attached' });
    return page;
  }

  try {
    let page = await launch();
    const heroSelect = page.locator('#heroSelect');
    const character = await heroSelect.locator('option').nth(1).getAttribute('value');
    assert.ok(character);
    await heroSelect.selectOption(character);
    await page.locator('#loadoutName').fill('Desktop smoke test');
    await page.locator('#saveLoadout').click();
    await page.getByText('Saved "Desktop smoke test".', { exact: true }).waitFor();
    await app.close();
    app = null;

    page = await launch();
    await page.locator('#loadoutSelect').selectOption({ label: 'Desktop smoke test' });
    page.once('dialog', (dialog) => dialog.accept());
    await page.locator('#loadLoadout').click();
    await page.getByText('Loaded "Desktop smoke test".', { exact: true }).waitFor();
    assert.equal(await page.locator('#heroSelect').inputValue(), character);
    assert.deepEqual(errors, []);
    console.log('Packaged desktop launch and loadout persistence passed.');
  } finally {
    if (app) await app.close();
    fs.rmSync(userData, { recursive: true, force: true });
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
