function assertClose(actual, expected, message) {
  if (Math.abs(actual - expected) > 1e-8) {
    throw new Error(`${message}: expected ${expected}, got ${actual}`);
  }
}

const hero = { id: 100001, name: 'Test', role: 'Mage', baseStats: [[1, 100]] };
const build = {
  characterId: 100001, characterLevel: 1, characterLevelIndex: 0, weaponUpgrade: 0, weaponStarIndex: 0,
  gear: {}, curios: {}, runes: [], emblems: [],
  simulation: { coefficient: 100, hitsPerSecond: 1, targetsPerHit: 1, extraAttack: 0 }
};
const catalog = {
  gear: new Map(), refinements: new Map(), curios: new Map(),
  runes: new Map(), runeStats: new Map(), runeSets: new Map(), emblems: new Map(),
  progression: {
    characters: { 100001: { stars: [{ attributes: [], growth: 10000 }], levelGrowth: [],
      baseSkillAttributes: [], skills: [], weapon: null } },
    skills: {}, campInheritedAttributes: [], runeSetAttributes: {}
  }
};
const scenario = {
  mode: 'single', duration: 10, defence: 100, health: 1000,
  critResistance: 100, targets: 3, pvpMultiplier: 0.5, teamBonus: 0
};
const first = estimateCharacterDamage(hero, build, catalog, scenario);
assertClose(first.dps, 50.25, 'Expected hit includes base crit chance');

hero.element = 'Fire';
hero.role = 'Ranger';
catalog.gear.set(9, { base: [[52, 500], [27, 1000], [162, 2000]], growth: [] });
build.gear.weapon = { id: 9, level: 1, refineLevel: 0, refinements: [] };
const enemyAura = { allies: new Map(), enemies: new Map([[28, -400]]) };
assertClose(estimateCharacterDamage(hero, build, catalog, scenario, enemyAura).dps,
  50.25 * 1.05 * 1.1 * 1.04 * 1.2, 'Class, elemental, resistance and normal-hit bonuses');
delete build.gear.weapon;
hero.role = 'Mage';
delete hero.element;

catalog.gear.set(1, { base: [[1, 50], [2, 5000]], growth: [[1, 10]] });
catalog.refinements.set(2, { stat: 1, base: 5, growth: 2 });
build.gear.weapon = { id: 1, level: 2, refineLevel: 3, refinements: [2] };
assertClose(estimateCharacterDamage(hero, build, catalog, scenario).attack, 256, 'Gear, growth, purification and attack percent');

catalog.curios.set(3, { attributes: [[1, 20], [18, 1000]] });
catalog.runes.set(4, { statTable: 5, set: 1 });
catalog.runeSets.set(1, { id: 1, family: 1, tier: 1 });
catalog.runeStats.set(5, { base: [[1, 30]], growth: [[1, 5]] });
catalog.emblems.set(6, { attributes: [[2, 1000]] });
build.curios.bracelet = { id: 3 };
build.runes.push({ id: 4, statId: 1, level: 2 });
build.emblems.push(6);
const equipped = estimateCharacterDamage(hero, build, catalog, scenario);
assertClose(equipped.attack, 369, 'Curio, rune and emblem attributes');
assertClose(equipped.critChance, 0.11, 'Equipment crit chance');

catalog.attributes = { 1: { percent: false }, 18: { percent: true } };
build.runes[0].substats = [{ id: 1, value: 10 }, { id: 18, value: 2 }];
const withSubstats = estimateCharacterDamage(hero, build, catalog, scenario);
assertClose(withSubstats.attack, 385, 'Flat rune substat contributes to attack');
assertClose(withSubstats.critChance, 0.13, 'Percentage rune substat uses displayed percent units');

delete build.gear.weapon;
delete build.curios.bracelet;
build.runes = [];
build.emblems = [];
catalog.curioSkills = new Map([
  [10, { skillId: 701901, value: 2 }],
  [11, { skillId: 701201, value: 1 }],
  [12, { skillId: 701902, value: 4 }]
]);
catalog.curios.set(7, { attributes: [] });
build.curios.one = { id: 7, skills: [10, 11] };
build.simulation.mainUptime = 50;
build.simulation.healUptime = 100;
const timed = estimateCharacterDamage(hero, build, catalog, scenario);
assertClose(timed.critChance, 0.02, 'Main-skill crit buff is scaled by uptime');
assertClose(timed.attack, 101, 'Healed-team total attack buff applies to owner');
build.curios.two = { id: 7, skills: [12] };
assertClose(estimateCharacterDamage(hero, build, catalog, scenario).critChance, 0.03,
  'Duplicate buff group uses the highest uptime-weighted bonus');
delete build.curios.one;
delete build.curios.two;
const partner = { ...hero, id: 100002 };
const partnerBuild = { ...build, characterId: 100002, curios: {}, simulation: { ...build.simulation } };
catalog.progression.characters[100002] = catalog.progression.characters[100001];
build.curios.one = { id: 7, skills: [11] };
const healedTeam = estimateTeamDamage([{ hero, build }, { hero: partner, build: partnerBuild }], catalog, scenario);
assertClose(healedTeam.results[0].attack, 101, 'Healed-team buff applies to source');
assertClose(healedTeam.results[1].attack, 101, 'Healed-team buff applies to teammate');
build.simulation.healUptime = 0;
assertClose(estimateTeamDamage([{ hero, build }, { hero: partner, build: partnerBuild }], catalog, scenario).results[1].attack,
  100, 'Zero uptime disables team buff');
delete build.curios.one;
catalog.links = [{ skill: 204820, owners: [hero.id], heroes: [hero.id, partner.id] }];
build.simulation.dodgeUptime = 100;
const linked = estimateTeamDamage([{ hero, build }, { hero: partner, build: partnerBuild }], catalog, scenario);
assertClose(linked.results[0].dps, 50.25 * 1.1, 'Unlocked link buffs owner');
assertClose(linked.results[1].dps, 50.25, 'Unlocked link does not buff partner');
assertClose(estimateTeamDamage([{ hero, build }], catalog, scenario).dps, 50.25, 'Missing partner disables link');
scenario.defence = 200;
const highDefence = 100 * (0.4 + 0.1 * Math.pow(1.5, -2)) * 1.005;
assertClose(estimateCharacterDamage(hero, build, catalog, scenario).dps, highDefence, 'High-defense branch');

scenario.mode = 'waves';
scenario.defence = 100;
scenario.teamBonus = 20;
build.simulation.targetsPerHit = 5;
const wave = estimateTeamDamage([{ hero, build }, { hero, build }], catalog, scenario);
assertClose(wave.dps, 50.25 * 3 * 1.2 * 2, 'Wave target cap and team sum');
assertClose(wave.potentialDamage, wave.dps * 10, 'Duration');
assertClose(wave.timeToDefeat, 3000 / wave.dps, 'Target health');

scenario.mode = 'pvp';
assertClose(estimateCharacterDamage(hero, build, catalog, scenario).dps, 50.25 * 3 * 1.2 * 0.5, 'PvP assumption');
build.simulation.hitsPerSecond = 0;
if (estimateTeamDamage([{ hero, build }], catalog, scenario).timeToDefeat !== null) {
  throw new Error('Zero DPS must not produce a defeat time');
}
print('Damage scenario tests passed');
