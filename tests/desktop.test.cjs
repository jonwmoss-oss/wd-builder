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
    const openTab = (name) => page.getByRole('tab', { name, exact: true }).click();
    const heroSelect = page.locator('#heroSelect');
    const character = '100031';
    assert.ok(character);
    await heroSelect.selectOption(character);
    assert.equal(await page.locator('#treasureGrid > .slot-card').count(), 12);
    await openTab('Treasures');
    await page.getByLabel('Treasure 1 name').selectOption({ label: 'Soulfrost Gyro' });
    await page.getByLabel('Treasure 1 quality').selectOption('3');
    assert.equal(await page.getByLabel('Treasure 2 name').locator('option[value="441011"]').isDisabled(), true);
    await page.getByText('ATK%: +3%', { exact: true }).waitFor();
    await openTab('Skins');
    await page.locator('#skinSelect').selectOption('62');
    await page.locator('#skinCollectionHero').selectOption(character);
    await page.getByLabel('Savory Tide star level').selectOption('5');
    await page.locator('#skinCollectionHero').selectOption('100037');
    await page.getByLabel(/Snowborne Sprite/).check();
    await openTab('Emblems & Sigils');
    const root = await page.getByRole('button', { name: /^Sigil 1:/ }).boundingBox();
    const left = await page.getByRole('button', { name: /^Sigil 2:/ }).boundingBox();
    const right = await page.getByRole('button', { name: /^Sigil 3:/ }).boundingBox();
    assert.ok(root.y < left.y && left.y === right.y && left.x < root.x && root.x < right.x,
      'Sigil nodes follow the game tree positions');
    assert.ok(await page.locator('#sigilGrid svg path').count() > 26, 'Sigil prerequisites are connected');
    await page.getByLabel('Sigil 1 level').selectOption('2');
    await page.getByRole('button', { name: /^Sigil 19:/ }).click();
    assert.match(await page.locator('#sigilEditor').textContent(), /Mastery.*Not simulated/);
    await page.getByRole('button', { name: /^Sigil 2:/ }).click();
    await page.getByLabel('Sigil 2 level').selectOption('1');
    assert.ok(await page.locator('#sigilGrid svg path.active').count() > 0, 'Active Sigils illuminate their branch');
    await page.getByRole('button', { name: /^Sigil 1:/ }).click();
    assert.equal(await page.getByLabel('Sigil 1 level').inputValue(), '2');
    await openTab('Statue & Array');
    await page.locator('#statueLevel').selectOption('4');
    await page.getByLabel('Statue stat 5 attribute').selectOption('2');
    await page.getByLabel('Statue stat 5 quality').selectOption('10');
    await page.getByLabel('Statue stat 5 value').fill('12.5');
    await page.getByLabel('Statue stat 5 value').dispatchEvent('change');
    await openTab('Overview');
    const beforeTalents = await page.locator('#teamDamageResults').textContent();
    await openTab('Talent cards');
    await page.getByLabel('War Fury level', { exact: true }).fill('2');
    await page.getByLabel('War Fury level', { exact: true }).dispatchEvent('change');
    await page.getByText('Team ATK +40', { exact: true }).waitFor();
    await openTab('Overview');
    assert.notEqual(await page.locator('#teamDamageResults').textContent(), beforeTalents);
    await page.getByText('Assumptions for the selected character', { exact: true }).click();
    await page.locator('#simulationAttackType').selectOption('weapon');
    await page.locator('#simulationProjectileElement').selectOption('none');
    await page.locator('#simulationSpecialElement').selectOption('pierce');
    await page.locator('#simulationProjectileCrit').fill('25');
    await page.locator('#simulationProjectileCrit').dispatchEvent('change');
    await page.locator('#simulationGuaranteedHit').check();
    const beforeResistance = await page.locator('#teamDamageResults').textContent();
    await page.getByText('Advanced target attributes', { exact: true }).click();
    await page.locator('#simulationClassResistance').fill('50');
    await page.locator('#simulationClassResistance').dispatchEvent('change');
    assert.notEqual(await page.locator('#teamDamageResults').textContent(), beforeResistance);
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
    await openTab('Talent cards');
    assert.equal(await page.getByLabel('War Fury level', { exact: true }).inputValue(), '2');
    await openTab('Overview');
    assert.equal(await page.locator('#heroSelect').inputValue(), character);
    assert.equal(await page.getByLabel('Treasure 1 name').inputValue(), '441011');
    assert.equal(await page.getByLabel('Treasure 1 quality').inputValue(), '3');
    assert.equal(await page.locator('#skinSelect').inputValue(), '62');
    assert.equal(await page.locator('#simulationAttackType').inputValue(), 'weapon');
    assert.equal(await page.locator('#simulationProjectileElement').inputValue(), 'none');
    assert.equal(await page.locator('#simulationSpecialElement').inputValue(), 'pierce');
    assert.equal(await page.locator('#simulationProjectileCrit').inputValue(), '25');
    assert.equal(await page.locator('#simulationGuaranteedHit').isChecked(), true);
    await openTab('Emblems & Sigils');
    assert.equal(await page.getByLabel('Sigil 1 level').inputValue(), '2');
    await page.getByRole('button', { name: /^Sigil 2:/ }).click();
    assert.equal(await page.getByLabel('Sigil 2 level').inputValue(), '1');
    assert.equal(await page.locator('#statueLevel').inputValue(), '4');
    assert.equal(await page.getByLabel('Statue stat 5 attribute').inputValue(), '2');
    assert.equal(await page.getByLabel('Statue stat 5 quality').inputValue(), '10');
    assert.equal(await page.getByLabel('Statue stat 5 value').inputValue(), '12.5');
    await openTab('Skins');
    await page.locator('#skinCollectionHero').selectOption(character);
    assert.equal(await page.getByLabel('Savory Tide star level').inputValue(), '5');
    await page.setViewportSize({ width: 390, height: 844 });
    for (const tab of await page.getByRole('tab').all()) {
      await tab.click();
      const dimensions = await page.evaluate(() => ({
        width: document.documentElement.clientWidth, content: document.documentElement.scrollWidth
      }));
      assert.ok(dimensions.content <= dimensions.width, `${await tab.textContent()} fits on a narrow screen`);
    }
    await openTab('Skins');
    await page.getByRole('checkbox', { name: /Savory Tide/ }).uncheck();
    assert.equal(await page.locator('#skinSelect').inputValue(), '', 'Removing an owned skin clears equipped selection');
    await page.locator('#skinCollectionHero').selectOption('100037');
    assert.equal(await page.getByLabel(/Snowborne Sprite/).isChecked(), true);
    await page.evaluate(() => {
      const key = 'wittle-defender-team-loadouts-v1';
      const entries = JSON.parse(localStorage.getItem(key));
      const legacy = JSON.parse(JSON.stringify(entries[0]));
      legacy.name = 'Legacy smoke test';
      delete legacy.loadout.treasures;
      delete legacy.loadout.ownedSkins;
      delete legacy.loadout.statue;
      delete legacy.loadout.account.talents;
      delete legacy.loadout.slots[0].skinId;
      delete legacy.loadout.slots[0].sigils;
      ['attackType', 'projectileElement', 'specialElement', 'projectileCritBonus', 'guaranteedHit']
        .forEach((key) => delete legacy.loadout.slots[0].simulation[key]);
      entries.push(legacy);
      localStorage.setItem(key, JSON.stringify(entries));
    });
    await page.reload();
    await page.locator('#heroSelect').selectOption('100037');
    await openTab('Skins');
    await page.locator('#skinSelect').selectOption('45');
    await openTab('Overview');
    await page.locator('#loadoutSelect').selectOption({ label: 'Legacy smoke test' });
    page.once('dialog', (dialog) => dialog.accept());
    await page.locator('#loadLoadout').click();
    await page.getByText('Loaded "Legacy smoke test".', { exact: true }).waitFor();
    await openTab('Talent cards');
    assert.equal(await page.getByLabel('War Fury level', { exact: true }).inputValue(), '0');
    await openTab('Overview');
    assert.equal(await page.getByLabel('Treasure 1 name').inputValue(), '');
    assert.equal(await page.locator('#skinSelect').inputValue(), '');
    assert.equal(await page.locator('#simulationAttackType').inputValue(), 'normal');
    assert.equal(await page.locator('#simulationProjectileElement').inputValue(), 'hero');
    assert.equal(await page.locator('#simulationGuaranteedHit').isChecked(), false);
    await openTab('Skins');
    await page.locator('#skinCollectionHero').selectOption('100037');
    assert.equal(await page.getByLabel(/Snowborne Sprite/).isChecked(), false);
    await page.locator('#heroSelect').selectOption('100037');
    assert.equal(await page.locator('#skinSelect').inputValue(), '');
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
