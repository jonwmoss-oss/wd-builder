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
assertClose(first.dps, 50.24986267089844, 'Expected hit includes fixed-point base crit chance');

catalog.gear.set(99, { base: [[18, 4900], [20, 10000], [44, 5000]], growth: [] });
build.gear.weapon = { id: 99, level: 1, refineLevel: 0, refinements: [] };
const resistantTarget = estimateCharacterDamage(hero, build, catalog, {
  ...scenario, critRateResistance: 10, critDamageReduction: 100, critDamageResistance: 25
});
assertClose(resistantTarget.critChance, 0.4000091552734375, 'Target crit rate resistance reduces crit chance');
assertClose(resistantTarget.critMultiplier, 2.25, 'Target crit damage reduction and resistance use distinct formulas');
assertClose(estimateCharacterDamage(hero, build, catalog, { ...scenario, critDamageReduction: 100 }).critMultiplier,
  2.5, 'Crit damage reduction divides the crit damage bonus');
assertClose(estimateCharacterDamage(hero, build, catalog, { ...scenario, critDamageResistance: 25 }).critMultiplier,
  2.75, 'Crit damage resistance subtracts from the crit multiplier');
const cappedTarget = estimateCharacterDamage(hero, build, catalog, {
  ...scenario, critRateResistance: 100, critDamageResistance: 1000
});
assertClose(cappedTarget.critChance, 0, 'Crit resistance cannot make crit chance negative');
assertClose(cappedTarget.critMultiplier, 1, 'Crit damage resistance cannot lower the multiplier below one');
delete build.gear.weapon;

hero.element = 'Fire';
hero.role = 'Ranger';
catalog.gear.set(9, { base: [[52, 500], [27, 1000], [162, 2000]], growth: [] });
build.gear.weapon = { id: 9, level: 1, refineLevel: 0, refinements: [] };
const enemyAura = { allies: new Map(), enemies: new Map([[28, -400]]) };
assertClose(estimateCharacterDamage(hero, build, catalog, scenario, enemyAura).dps,
  72.35980224609375, 'Class, elemental, resistance and normal-hit bonuses with per-hit truncation');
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
assertClose(equipped.critChance, 0.1099853515625, 'Equipment crit chance');

catalog.attributes = { 1: { percent: false }, 18: { percent: true } };
build.runes[0].substats = [{ id: 1, value: 10 }, { id: 18, value: 2 }];
const withSubstats = estimateCharacterDamage(hero, build, catalog, scenario);
assertClose(withSubstats.attack, 385, 'Flat rune substat contributes to attack');
assertClose(withSubstats.critChance, 0.1299896240234375, 'Percentage rune substat uses displayed percent units');

delete build.gear.weapon;
delete build.curios.bracelet;
build.runes = [];
build.emblems = [];
catalog.curioSkills = new Map([
  [10, { skillId: 701901, value: 2 }],
  [11, { skillId: 701201, value: 2 }],
  [12, { skillId: 701902, value: 4 }]
]);
catalog.curios.set(7, { attributes: [] });
build.curios.one = { id: 7, skills: [10, 11] };
build.simulation.mainUptime = 50;
build.simulation.healUptime = 100;
const timed = estimateCharacterDamage(hero, build, catalog, scenario);
assertClose(timed.critChance, 0.019989013671875, 'Main-skill crit buff is scaled by uptime');
assertClose(timed.attack, 101, 'Healed-team total attack buff is rounded in fixed point');
build.curios.two = { id: 7, skills: [12] };
assertClose(estimateCharacterDamage(hero, build, catalog, scenario).critChance, 0.029998779296875,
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
assertClose(linked.results[0].dps, 54.27984619140625, 'Unlocked link buffs owner');
assertClose(linked.results[1].dps, first.dps, 'Unlocked link does not buff partner');
assertClose(estimateTeamDamage([{ hero, build }], catalog, scenario).dps, first.dps, 'Missing partner disables link');
scenario.defence = 200;
const highDefence = 44 * (1 - 655 / 65536) + 66 * (655 / 65536);
assertClose(estimateCharacterDamage(hero, build, catalog, scenario).dps, highDefence, 'High-defense branch');

scenario.mode = 'waves';
scenario.defence = 100;
scenario.teamBonus = 20;
build.simulation.targetsPerHit = 5;
const wave = estimateTeamDamage([{ hero, build }, { hero, build }], catalog, scenario);
assertClose(wave.dps, 355.79901123046875, 'Wave target cap and team sum');
assertClose(wave.potentialDamage, wave.dps * 10, 'Duration');
assertClose(wave.timeToDefeat, 3000 / wave.dps, 'Target health');

scenario.mode = 'pvp';
assertClose(estimateCharacterDamage(hero, build, catalog, scenario).dps, 87.44975280761719, 'PvP assumption');
build.simulation.hitsPerSecond = 0;
if (estimateTeamDamage([{ hero, build }], catalog, scenario).timeToDefeat !== null) {
  throw new Error('Zero DPS must not produce a defeat time');
}

const sampleHero = { ...hero, role: 'Mage', element: 'Fire' };
const sampleBuild = {
  ...build, gear: {}, curios: {}, runes: [], emblems: [],
  simulation: { coefficient: 100, hitsPerSecond: 1, targetsPerHit: 1, extraAttack: 0 }
};
const sampleScenario = { ...scenario, mode: 'single', defence: 100, critRateResistance: 1, teamBonus: 0 };
const sampleEffects = { allies: new Map(), enemies: new Map() };
const hit = (stats = [], changes = {}, settings = {}, enemies = []) => {
  catalog.gear.set(100, { base: stats, growth: [] });
  sampleBuild.gear = { weapon: { id: 100, level: 1, refinements: [] } };
  sampleBuild.simulation = { coefficient: 100, hitsPerSecond: 1, targetsPerHit: 1, extraAttack: 0, ...changes };
  return estimateCharacterDamage(sampleHero, sampleBuild, catalog,
    { ...sampleScenario, ...settings }, { ...sampleEffects, enemies: new Map(enemies) });
};
assertClose(hit([[101, 10000]], {}, { targetKind: 'boss' }).hit, 100, 'Boss damage bonus is applied');
assertClose(hit([[101, 10000]], {}, { targetKind: 'monster' }).hit, 50, 'Boss bonus excludes minions');
assertClose(hit([], {}, { classResistance: 50 }).hit, 25, 'Target class resistance reduces damage');
assertClose(hit([], {}, {}, [[51, -2000]]).hit, 59, 'Enemy class resistance debuffs increase damage');
assertClose(hit([], {}, { damageReduction: 20, levelDamageReduction: 25, finalDamageReduction: 50 }).hit,
  15, 'Target damage reductions apply in separate stages');
assertClose(hit([], {}, { damageDivisor: 2 }).hit, 25, 'Target damage divisor applies');
assertClose(hit([[128, 10000], [142, -5000], [162, 3000]], { attackType: 'weapon' }).hit,
  50, 'EX-Weapon modifiers use their own damage stages');
assertClose(hit([[128, 10000], [142, -5000], [162, 3000]]).hit, 64,
  'Non-EX attacks use their own damage stage');
assertClose(hit([[27, 10000]], { projectileElement: 'none' }).hit, 50, 'Non-elemental projectile ignores hero element');
assertClose(hit([[35, 10000]], { specialElement: 'pierce' }, { specialResistance: 50 }).hit,
  50, 'Special projectile damage and resistance apply together');
assertClose(hit([[18, 7400]], { projectileCritBonus: 25 }, { critRateResistance: 0 }).critChance,
  1, 'Projectile crit bonus applies after the normal crit cap');
assertClose(hit([[20, 10000]], {}, {}, [[41, -10000]]).critMultiplier, 1.5,
  'Zero crit-reduction divisor follows the game fixed-point division behavior');
assertClose(hit([[160, 10000], [161, 10000]]).hit, 100, 'Destroy chance and damage affect expected hits');
assertClose(hit([], {}, { evasion: 1 }).hit, 50 * 32769 / 65536,
  'Evasion includes the game inclusive accuracy-roll boundary');
assertClose(hit([], {}, { evasion: 1000000000, extraEvasion: 20 }).hitChance, 1 / 65536,
  'A zero accuracy threshold still hits on a zero roll');
assertClose(hit([], {}, { evasion: 1000000000, extraEvasion: 20.01 }).hitChance, 0,
  'A negative accuracy threshold cannot hit');
assertClose(hit([], { guaranteedHit: true }, { evasion: 1 }).hit, 50, 'Guaranteed projectiles bypass evasion');
assertClose(hit([], { coefficient: 33 }).hit, 16, 'Individual normal hits are truncated before averaging');
const referenceStats = [[2, 500], [106, 1000], [70, 100], [13, 2500], [27, 2000],
  [50, 2000], [101, 1000], [20, 10000], [44, 1000], [161, 5000]];
const referenceTarget = { defence: 200, damageReduction: 5, elementResistance: 5, classResistance: 5,
  critDamageReduction: 50, critDamageResistance: 10, targetKind: 'boss' };
const referenceHit = hit(referenceStats, { coefficient: 33 }, referenceTarget);
assertClose(referenceHit.attack, 116, 'Fixed-point reference attack with multiple bonuses');
assertClose(referenceHit.hit, 29, 'Game reference normal hit with high defense and resistances');
assertClose(hit(referenceStats, { coefficient: 33, projectileCritBonus: 100 }, referenceTarget).hit,
  64, 'Game reference critical hit');
assertClose(hit([...referenceStats, [160, 10000]], { coefficient: 33 }, referenceTarget).hit,
  44, 'Game reference destroy hit');
assertClose(hit([...referenceStats, [160, 10000]], { coefficient: 33, projectileCritBonus: 100 },
  referenceTarget).hit, 97, 'Game reference critical and destroy hit');
print('Damage scenario tests passed');
