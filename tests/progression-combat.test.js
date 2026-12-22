function assertClose(actual, expected, message) {
  if (Math.abs(actual - expected) > 1e-8) throw new Error(`${message}: expected ${expected}, got ${actual}`);
}
function assert(condition, message) {
  if (!condition) throw new Error(message);
}
const catalog = {
  gear: new Map(), refinements: new Map(), curios: new Map(),
  runeStats: new Map(gameData.runeStats.map((stats) => [stats.id, stats])),
  runes: new Map(gameData.runes.map((rune) => [rune.id, rune])),
  runeSets: new Map(gameData.runeSets.map((set) => [set.id, set])),
  emblems: new Map(), attributes: gameData.attributes, progression: progressionData
};
const hero = (id) => gameData.characters.find((entry) => entry.id === id);
const makeBuild = (id, star) => ({
  characterId: id, characterLevel: 1, characterLevelIndex: star, weaponUpgrade: 0, weaponStarIndex: 0,
  gear: {}, curios: {}, runes: [], emblems: [],
  simulation: { coefficient: 100, hitsPerSecond: 1, targetsPerHit: 1, extraAttack: 0 }
});
const scenario = {
  mode: 'single', duration: 10, defence: 100, health: 1000,
  critResistance: 100, targets: 1, pvpMultiplier: 1, teamBonus: 0
};
const monkey = makeBuild(100041, 4);
const ranger = makeBuild(100009, 0);
const members = [{ hero: hero(100041), build: monkey }, { hero: hero(100009), build: ranger }];
const team = combatTeamEffects(members, catalog);
assertClose(team.allies.get(52), 500, 'Monkey King 4-star team Ranger bonus');
const withMonkey = estimateTeamDamage(members, catalog, scenario).results[1].dps;
monkey.characterLevelIndex = 3;
const beforeBonus = estimateTeamDamage(members, catalog, scenario).results[1].dps;
assertClose(withMonkey / beforeBonus, 1.04, 'Ranger damage includes Monkey King team bonus and per-hit truncation');
monkey.characterLevelIndex = 4;
const beforeLevel = combatAttributes(hero(100041), monkey, catalog, combatTeamEffects(members, catalog)).get(1);
monkey.characterLevel = 2;
const afterLevel = combatAttributes(hero(100041), monkey, catalog, combatTeamEffects(members, catalog)).get(1);
assertClose(afterLevel - beforeLevel, 28, 'Level growth uses selected star coefficient and floor');
const growthHero = makeBuild(100001, 0);
const growthBase = combatAttributes(hero(100001), growthHero, catalog,
  combatTeamEffects([{ hero: hero(100001), build: growthHero }], catalog)).get(1);
growthHero.characterLevel = 126;
const growthAtLevel = combatAttributes(hero(100001), growthHero, catalog,
  combatTeamEffects([{ hero: hero(100001), build: growthHero }], catalog)).get(1);
assertClose(growthAtLevel - growthBase, 812, 'Character growth quantizes the star coefficient before scaling');
monkey.weaponUpgrade = 1;
const weaponOne = combatAttributes(hero(100041), monkey, catalog, combatTeamEffects(members, catalog)).get(2);
monkey.weaponUpgrade = 5;
const weaponFive = combatAttributes(hero(100041), monkey, catalog, combatTeamEffects(members, catalog)).get(2);
assertClose(weaponFive - weaponOne, 390, 'Weapon upgrade attributes accumulate');

const setRunes = (ids) => ids.map((id) => ({ id }));
const runeFor = (set, slot) => gameData.runes.find((rune) => rune.set === set && rune.slot === slot).id;
const setsFor = (selections) => activeRuneSetEffects({ runes: selections }, catalog);
const highLow = setRunes([runeFor(16, 1), runeFor(16, 2), runeFor(13, 3), runeFor(13, 4)]);
const activated = setsFor(highLow);
assert(activated.some((entry) => entry.id === 13 && entry.type === 'four') &&
  activated.some((entry) => entry.id === 16 && entry.type === 'two'), 'Mixed tiers activate the appropriate sets');
const six = setsFor(setRunes(Array.from({ length: 6 }, (_, index) => runeFor(1, index + 1))));
assert(six.filter((entry) => entry.type === 'two').length === 2 &&
  six.filter((entry) => entry.type === 'four').length === 1, 'Six runes activate two pairs and one four-piece effect');
const withRunes = makeBuild(100041, 4);
withRunes.runes = [1, 2].map((slot) => {
  const rune = catalog.runes.get(runeFor(1, slot));
  return { id: rune.id, level: 0, statId: catalog.runeStats.get(rune.statTable).base[0][0] };
});
const runeAttributes = combatAttributes(hero(100041), withRunes, catalog,
  combatTeamEffects([{ hero: hero(100041), build: withRunes }], catalog));
const withoutSet = {
  ...catalog, progression: {
    ...progressionData,
    runeSetAttributes: { ...progressionData.runeSetAttributes, 1: { two: [], four: [] } }
  }
};
const baselineAttributes = combatAttributes(hero(100041), withRunes, withoutSet,
  combatTeamEffects([{ hero: hero(100041), build: withRunes }], withoutSet));
assertClose(runeAttributes.get(2) - baselineAttributes.get(2), 1000, 'Two-piece set contributes its attack percent');
withRunes.runes[0].substats = [{ id: 18, value: 2.5 }];
const runeTotals = runeAttributeTotals(withRunes, catalog);
assertClose(runeTotals.get(2), 1000, 'Rune summary includes active set passive attributes');
assertClose(runeTotals.get(18), 250, 'Rune summary converts displayed substat percentages');
const firstRune = withRunes.runes[0];
const firstMainValue = catalog.runeStats.get(catalog.runes.get(firstRune.id).statTable)
  .base.find(([id]) => id === firstRune.statId)[1];
assertClose(runeTotals.get(firstRune.statId), firstMainValue, 'Rune summary includes main attributes');
withRunes.runes = [1, 2, 3, 4].map((slot) => {
  const rune = catalog.runes.get(runeFor(24, slot));
  return { id: rune.id, level: 0, statId: catalog.runeStats.get(rune.statTable).base[0][0] };
});
const twinOath = combatAttributes(hero(100041), withRunes, catalog,
  combatTeamEffects([{ hero: hero(100041), build: withRunes }], catalog));
assertClose(twinOath.get(13), 1600, 'Four-piece passive attributes apply alongside two-piece bonuses');

const emblemCatalog = {
  ...catalog, emblems: new Map(gameData.emblems.map((emblem) => [emblem.id, emblem])),
  emblemSkills: emblemData
};
const findEmblem = (group, quality = 2) => gameData.emblems.find((item) =>
  item.group === group && item.quality === quality);
const owner = makeBuild(100041, 0);
const ally = makeBuild(100009, 0);
const emblemMembers = [{ hero: hero(100041), build: owner }, { hero: hero(100009), build: ally }];
const emblemScenario = { ...scenario, shieldUptime: 0 };
const attrsFor = (member) => combatAttributes(member.hero, member.build, emblemCatalog,
  combatTeamEffects(emblemMembers, emblemCatalog, emblemScenario), emblemScenario);
const baseAttack = attrsFor(emblemMembers[0]).get(2) || 0;
const claw = findEmblem(23);
owner.emblems = [claw.id];
assertClose(attrsFor(emblemMembers[0]).get(2) - baseAttack, 700,
  'ATK Claw includes its 2% base attribute and 5% passive skill');
owner.emblems = [claw.id, findEmblem(26).id];
assertClose(emblemBaseAttributeTotals(owner, emblemCatalog).get(2), 400,
  'Emblem summary combines base stats without skill attributes');
owner.emblems = [findEmblem(26).id];
assertClose(attrsFor(emblemMembers[0]).get(18), 300, 'Exposing Lens adds skill crit rate');
owner.emblems = [findEmblem(21).id];
assertClose(attrsFor(emblemMembers[0]).get(70), -300, 'Legion Horn reduces owner total attack');
assertClose(attrsFor(emblemMembers[1]).get(70), 100, 'Legion Horn gives allies total attack');
ally.emblems = [findEmblem(21, 3).id];
assertClose(attrsFor(emblemMembers[0]).get(70), -100, 'Other wearer provides stronger ally horn buff');
assertClose(attrsFor(emblemMembers[1]).get(70), -500, 'Horn excludes its own wearer');
ally.emblems = [];
owner.emblems = [findEmblem(2).id];
emblemScenario.shieldUptime = 50;
assertClose(attrsFor(emblemMembers[0]).get(13), 300, 'Shieldbreaker scales with shielded-hit fraction');
owner.emblems = [findEmblem(1).id];
owner.simulation.emblemKillStacks = 2.5;
assertClose(attrsFor(emblemMembers[0]).get(13), 0, 'Crazy Mask skill is unavailable in Main Level');
emblemScenario.mode = 'pvp';
assertClose(attrsFor(emblemMembers[0]).get(13), 500, 'Crazy Mask averages kill stacks in Cross Arena');
emblemScenario.mode = 'single';
emblemScenario.emblemMode = '18';
assertClose(attrsFor(emblemMembers[0]).get(13), 500, 'Explicit Crusade mode enables Crazy Mask');
assertClose(attrsFor(emblemMembers[0]).get(2) - baseAttack, 200, 'Mode gating preserves emblem base attributes');
owner.emblems = [findEmblem(19, 2).id];
owner.simulation.attackType = 'normal';
const mirrorNormal = estimateTeamDamage([emblemMembers[0]], emblemCatalog, emblemScenario).dps;
owner.simulation.attackType = 'weapon';
const mirrorWeapon = estimateTeamDamage([emblemMembers[0]], emblemCatalog, emblemScenario).dps;
assert(mirrorWeapon < mirrorNormal * 0.25, 'Paradox Mirror reduces EX-Weapon damage but not ordinary hits');
owner.simulation.attackType = 'normal';
owner.emblems = [findEmblem(43, 4).id];
emblemScenario.emblemMode = 'auto';
owner.simulation.exCastInterval = 0;
const beforeCasts = estimateTeamDamage([emblemMembers[0]], emblemCatalog, emblemScenario).dps;
owner.simulation.exCastInterval = 2;
const withCasts = estimateTeamDamage([emblemMembers[0]], emblemCatalog, emblemScenario).dps;
assertClose(withCasts / beforeCasts, 1.0851220980633303, 'Captain stacks build up on EX cast events and stop at the cap');
owner.emblems.push(findEmblem(2).id);
emblemScenario.shieldUptime = 50;
emblemScenario.duration = 7;
const captain = emblemData[owner.emblems[0]].captain;
const captainEffects = combatTeamEffects(emblemMembers, emblemCatalog, emblemScenario);
captainEffects.timed = timedTeamAttributes(emblemMembers, emblemCatalog);
let expectedCaptainDps = 0;
let expectedCaptainHit = 0;
for (let time = 0; time < emblemScenario.duration; time += owner.simulation.exCastInterval) {
  const stacks = Math.min(time / owner.simulation.exCastInterval, captain.maxStacks);
  const effects = { ...captainEffects, captainBonus: new Map([[emblemMembers[0].hero.id, captain.damage * stacks]]) };
  const estimate = estimateCharacterDamage(emblemMembers[0].hero, owner, emblemCatalog, emblemScenario, effects);
  const elapsed = Math.min(owner.simulation.exCastInterval, emblemScenario.duration - time);
  expectedCaptainDps += estimate.dps * elapsed;
  expectedCaptainHit += estimate.hit * elapsed;
}
const captainTeam = estimateTeamDamage(emblemMembers, emblemCatalog, emblemScenario);
assertClose(captainTeam.results[0].dps, expectedCaptainDps / emblemScenario.duration,
  'Cached captain attributes preserve the independently calculated stack DPS');
assertClose(captainTeam.results[0].hit, expectedCaptainHit / emblemScenario.duration,
  'Cached captain attributes preserve the independently calculated stack hit');
owner.characterLevel = 2;
const changedCaptainTeam = estimateTeamDamage(emblemMembers, emblemCatalog, emblemScenario);
assert(changedCaptainTeam.results[0].attack > captainTeam.results[0].attack,
  'Captain attribute cache reflects build changes between estimates');
owner.characterLevel = 1;
owner.emblems.pop();
emblemScenario.duration = 10;
owner.simulation.exCastInterval = 10;
assertClose(estimateTeamDamage([emblemMembers[0]], emblemCatalog, emblemScenario).dps / beforeCasts, 1,
  'A cast at the end of the encounter adds no damage');
owner.emblems = [findEmblem(43, 2).id];
assert(!emblemData[owner.emblems[0]].captain, 'Unavailable low-quality Captain skill is not invented');
assert(!emblemData[owner.emblems[0]].configured && !emblemData[owner.emblems[0]].season.configured,
  'Unconfigured low-quality base and seasonal skills are identified');
const seasonalFleet = emblemData[findEmblem(45, 8).id].season;
assert(seasonalFleet.configured && seasonalFleet.upgradeChanges[0].BulletID.includes(604507),
  'Seasonal Fleet effect follows the upgrade table to its projectile change');
const appleSkill = emblemData[findEmblem(54, 8).id];
assert(appleSkill.upgradeChanges[0].BulletParam.includes('605407') &&
  appleSkill.season.upgradeChanges[0].BulletParam.includes('605417'),
  'Base and seasonal toxin upgrades are both retained');
print('Progression combat tests passed');
