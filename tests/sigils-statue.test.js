function assert(condition, message) {
  if (!condition) throw new Error(message);
}

const sigils = new Map(sigilStatueData.nodes.map((node) => [node.id, node]));
const catalog = {
  gear: new Map(), refinements: new Map(), curios: new Map(), curioSkills: new Map(),
  runes: new Map(), runeStats: new Map(), runeSets: new Map(), emblems: new Map(),
  progression: progressionData, sigils,
  statueLevels: sigilStatueData.statueLevels,
  statueAttributes: sigilStatueData.statueAttributes
};
const makeBuild = (id) => ({
  characterId: id, characterLevel: 1, characterLevelIndex: 0, weaponUpgrade: 0, weaponStarIndex: 0,
  gear: {}, curios: {}, runes: [], emblems: [], sigils: {},
  simulation: { coefficient: 100, hitsPerSecond: 1, targetsPerHit: 1, extraAttack: 0 }
});
const hero = gameData.characters.find((entry) => entry.id === 100008);
const partner = gameData.characters.find((entry) => entry.id === 100010);
const build = makeBuild(hero.id);
const partnerBuild = makeBuild(partner.id);
const members = [{ hero, build }, { hero: partner, build: partnerBuild }];
const scenario = {
  mode: 'single', duration: 10, defence: 100, health: 1000,
  critResistance: 100, targets: 1, pvpMultiplier: 1, teamBonus: 0
};

build.sigils = { 1: 2, 4: 1, 19: 1 };
const totals = sigilAttributeTotals(build, catalog);
assert(totals.get(1) === 90 && totals.get(2) === 500,
  'Sigils use the selected level, not the sum of previous levels');
assert(!totals.has(3), 'Inactive nodes do not contribute');
const withSigils = estimateTeamDamage(members, catalog, scenario);
build.sigils = {};
const without = estimateTeamDamage(members, catalog, scenario);
assert(withSigils.results[0].attack > without.results[0].attack, 'Sigils affect their owner');
assert(withSigils.results[1].attack === without.results[1].attack, 'Sigils do not affect teammates');

const statue = { level: 1, entries: [
  { id: 2, quality: 1, value: 500 }, { id: 2, quality: 1, value: 300 },
  { id: 2, quality: 1, value: 1000 }, null, null
] };
assert(statueAttributeTotals(statue, catalog).get(2) === 800, 'Locked Statue slots are excluded');
const withStatue = estimateTeamDamage(members, catalog, scenario, [], {}, statue);
assert(withStatue.results.every((entry, index) => entry.attack > without.results[index].attack),
  'Statue attributes affect all team members');
statue.level = 2;
assert(statueAttributeTotals(statue, catalog).get(2) === 1800, 'Higher Statue levels unlock retained entries');

const validationCatalog = {
  ...catalog,
  characters: new Set(gameData.characters.map((entry) => entry.id)),
  progression: progressionData.characters,
  slots: equipmentData.slots, curioSlots: equipmentData.curioSlots,
  gear: new Map(), curios: new Map(), runes: new Map(), runeStats: new Map(), emblems: new Map(),
  runeMaxLevel: gameData.runeMaxLevel, maxGearLevel: equipmentData.maxLevel, maxRefine: equipmentData.maxRefine
};
build.gear = Object.fromEntries(equipmentData.slots.map(({ id }) => [id, null]));
build.curios = Object.fromEntries(equipmentData.curioSlots.map(({ id }) => [id, null]));
build.runes = Array(6).fill(null);
build.emblems = Array(5).fill(null);
build.sigils = { 1: 2 };
const loadout = createTeamLoadout([hero.id, null, null, null, null], new Map([[hero.id, build]]), 0,
  Array(12).fill(null), {}, statue);
assert(isValidTeamLoadout(loadout, validationCatalog), 'Sigil and Statue selections are saved');
statue.entries[0].value = 1;
assert(loadout.statue.entries[0].value === 500, 'Saved Statue entries are independent');
loadout.slots[0].sigils = { 28: 1 };
assert(!isValidTeamLoadout(loadout, validationCatalog), 'Another hero’s Sigil is rejected');
loadout.slots[0].sigils = { 1: 3 };
assert(!isValidTeamLoadout(loadout, validationCatalog), 'Out-of-range Sigil levels are rejected');
loadout.slots[0].sigils = {};
loadout.statue.entries[0].quality = 6;
assert(!isValidTeamLoadout(loadout, validationCatalog), 'Unavailable Statue qualities are rejected');
loadout.statue.entries[0].quality = 1;
loadout.statue.entries[0].value = 2501;
assert(!isValidTeamLoadout(loadout, validationCatalog), 'Statue values above the table maximum are rejected');
delete loadout.statue;
delete loadout.slots[0].sigils;
assert(isValidTeamLoadout(loadout, validationCatalog), 'Older loadouts remain valid');
print('Sigil and Statue tests passed');
