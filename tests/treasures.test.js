function assert(condition, message) {
  if (!condition) throw new Error(message);
}
function assertEqual(actual, expected, message) {
  if (actual !== expected) throw new Error(`${message}: expected ${expected}, got ${actual}`);
}

const catalog = {
  gear: new Map(), refinements: new Map(), curios: new Map(), curioSkills: new Map(),
  runes: new Map(), runeStats: new Map(), runeSets: new Map(), emblems: new Map(),
  progression: progressionData,
  treasures: new Map(treasureData.items.map((treasure) => [treasure.id, treasure])),
  treasureAttributeGroups: treasureData.attributeGroups
};
const hero = (id) => gameData.characters.find((character) => character.id === id);
const makeBuild = (id) => ({
  characterId: id, characterLevel: 1, characterLevelIndex: 0, weaponUpgrade: 0, weaponStarIndex: 0,
  gear: {}, curios: {}, runes: [], emblems: [],
  simulation: { coefficient: 100, hitsPerSecond: 1, targetsPerHit: 1, extraAttack: 0 }
});
const ice = hero(100010);
const fire = hero(100001);
const voidHero = hero(100029);
const gyro = [{ id: 441011, quality: 1 }];
assertEqual(treasureBaseAttributeTotals(gyro, catalog).get(2), 50, 'Common treasure base ATK');
assertEqual(treasureAttributesForHero(gyro, catalog, ice).get(25), undefined, 'Common treasure skill is locked');
gyro[0].quality = 3;
assertEqual(treasureBaseAttributeTotals(gyro, catalog).get(2), 300, 'Quality stats replace earlier quality stats');
assertEqual(treasureAttributesForHero(gyro, catalog, ice).get(25), 500, 'Latest Ice skill tier replaces earlier tier');
assertEqual(treasureAttributesForHero(gyro, catalog, fire).get(25), undefined, 'Ice skill excludes Fire heroes');
assertEqual(treasureAttributesForHero(gyro, catalog, voidHero).get(25), 500, 'Ice skill targets Xenoscape heroes');

const malefurn = [{ id: 441061, quality: 3 }];
assertEqual(treasureAttributesForHero(malefurn, catalog, ice).get(2), 1800,
  'Character-specific skill includes its direct game-table ATK bonus');
assertEqual(treasureAttributesForHero(malefurn, catalog, fire).get(2), 300,
  'Character-specific skill does not affect other heroes');
assertEqual(treasureAttributesForHero([...gyro, ...malefurn], catalog, fire).get(2), 600,
  'Base and quality stats from different treasures add together');

const members = [ice, fire].map((entry) => ({ hero: entry, build: makeBuild(entry.id) }));
const scenario = {
  mode: 'single', duration: 10, defence: 100, health: 1000,
  critResistance: 100, targets: 1, pvpMultiplier: 1, teamBonus: 0
};
const without = estimateTeamDamage(members, catalog, scenario);
const withTreasure = estimateTeamDamage(members, catalog, scenario, gyro);
assert(withTreasure.results[0].dps > without.results[0].dps, 'Treasure increases Ice hero damage');
assert(withTreasure.results[1].dps > without.results[1].dps, 'Shared treasure ATK increases Fire hero damage');
assert(withTreasure.dps > without.dps, 'Treasure damage is reflected in the team total');

const selections = [...gyro, ...malefurn];
const expectedEffects = combatTeamEffects(members, catalog, scenario);
expectedEffects.timed = timedTeamAttributes(members, catalog);
expectedEffects.treasures = new Map(members.map(({ hero: member }) =>
  [member.id, treasureAttributesForHero(selections, catalog, member)]
));
const expected = members.map(({ hero: member, build }) =>
  estimateCharacterDamage(member, build, catalog, scenario, expectedEffects)
);
let treasureLookups = 0;
const trackingTreasures = new Map(catalog.treasures);
trackingTreasures.get = (id) => {
  treasureLookups++;
  return catalog.treasures.get(id);
};
const trackedCatalog = { ...catalog, treasures: trackingTreasures };
const combined = estimateTeamDamage(members, trackedCatalog, scenario, selections);
combined.results.forEach((result, index) =>
  assertEqual(result.dps, expected[index].dps, 'Shared base attributes preserve hero-specific treasure effects')
);
assert(treasureLookups <= selections.length * (members.length + 1),
  'Treasure base attributes are calculated at most once per team estimate');
gyro[0].quality = 1;
const reduced = estimateTeamDamage(members, catalog, scenario, selections);
assert(reduced.results[0].dps < combined.results[0].dps, 'A quality change invalidates shared base attributes');
gyro[0].quality = 3;
assertEqual(estimateTeamDamage(members, catalog, scenario, selections).dps, combined.dps,
  'Restoring treasure quality restores the estimate');
const { topDealer } = combined;
const best = combined.results.reduce((a, b) => b.dps > a.dps ? b : a);
assertEqual(topDealer.hero, best.hero, 'Priorities target the highest-DPS hero');
assert(topDealer.priorities.every((entry, index, all) => entry.gain > 0 && (!index || all[index - 1].gain >= entry.gain)),
  'Priorities contain only gains, largest first');
assert(topDealer.priorities.some(({ id }) => id === 2), 'ATK% is a priority');
assert(!topDealer.priorities.some(({ id }) => id === 101), 'Boss bonus is omitted without a boss target');
assert(estimateTeamDamage(members, catalog, { ...scenario, targetKind: 'boss' }).topDealer.priorities
  .some(({ id }) => id === 101), 'Boss bonus is ranked against a boss');
const idle = members.map(({ hero: member, build }) =>
  ({ hero: member, build: { ...build, simulation: { ...build.simulation, hitsPerSecond: 0 } } }));
assertEqual(estimateTeamDamage(idle, catalog, scenario).topDealer, null, 'No top dealer without damage');
print('Treasure tests passed');
