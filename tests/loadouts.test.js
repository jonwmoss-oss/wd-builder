function assert(condition, message) {
  if (!condition) throw new Error(message);
}

const catalog = {
  characters: new Set(gameData.characters.map((hero) => hero.id)),
  progression: progressionData.characters,
  slots: equipmentData.slots,
  curioSlots: equipmentData.curioSlots,
  gear: new Map(equipmentData.gear.map((item) => [item.id, item])),
  curios: new Map(equipmentData.curios.map((item) => [item.id, item])),
  curioSkillsFor: (item) => equipmentData.curioSkills.filter((skill) => item.pools.includes(skill.pool)),
  runes: new Map(gameData.runes.map((rune) => [rune.id, rune])),
  runeStats: new Map(gameData.runeStats.map((stats) => [stats.id, stats])),
  emblems: new Map(gameData.emblems.map((emblem) => [emblem.id, emblem])),
  treasures: new Map(treasureData.items.map((treasure) => [treasure.id, treasure])),
  skins: new Map(skinData.items.map((skin) => [skin.id, skin])),
  runeMaxLevel: gameData.runeMaxLevel,
  maxGearLevel: equipmentData.maxLevel,
  maxRefine: equipmentData.maxRefine
};
const item = equipmentData.gear[0];
const rune = gameData.runes[0];
const build = {
  characterId: 100041,
  characterLevel: 40, characterLevelIndex: 4, weaponUpgrade: 5, weaponStarIndex: 2,
  gear: Object.fromEntries(equipmentData.slots.map(({ id }) => [id, null])),
  curios: Object.fromEntries(equipmentData.curioSlots.map(({ id }) => [id, null])),
  runes: Array(6).fill(null), emblems: Array(5).fill(null),
  simulation: { coefficient: 150, hitsPerSecond: 2, targetsPerHit: 1, extraAttack: 10 }
};
build.gear[item.slot] = { id: item.id, level: 2, refineLevel: 0, refinements: Array(item.purifyCount).fill(null) };
build.runes[rune.slot - 1] = {
  id: rune.id, level: 0, statId: catalog.runeStats.get(rune.statTable).base[0][0]
};
const snapshot = createTeamLoadout([100041, null, null, null, null], new Map([[100041, build]]), 0);
assert(isValidTeamLoadout(snapshot, catalog), 'Valid team snapshot is accepted');
build.gear[item.slot].level = 3;
build.simulation.coefficient = 200;
assert(snapshot.slots[0].gear[item.slot].level === 2 && snapshot.slots[0].simulation.coefficient === 150,
  'Saved snapshot does not change with the current build');

const copy = () => JSON.parse(JSON.stringify(snapshot));
const duplicate = copy();
duplicate.slots[1] = duplicate.slots[0];
assert(!isValidTeamLoadout(duplicate, catalog), 'Duplicate characters are rejected');
const missingGear = copy();
missingGear.slots[0].gear[item.slot].id = -1;
assert(!isValidTeamLoadout(missingGear, catalog), 'Unknown equipment is rejected');
const wrongRune = copy();
wrongRune.slots[0].runes[rune.slot - 1].statId = -1;
assert(!isValidTeamLoadout(wrongRune, catalog), 'Invalid rune stats are rejected');
const incompatible = copy();
incompatible.version = 2;
assert(!isValidTeamLoadout(incompatible, catalog), 'Unsupported snapshot version is rejected');
const invalidLevel = copy();
invalidLevel.slots[0].characterLevel = 201;
assert(!isValidTeamLoadout(invalidLevel, catalog), 'Invalid character level is rejected');
const legacy = copy();
delete legacy.slots[0].characterLevel;
delete legacy.treasures;
delete legacy.ownedSkins;
assert(isValidTeamLoadout(legacy, catalog), 'Earlier loadouts without character level are accepted');
const monkeySkin = skinData.items.find((skin) => skin.hero === build.characterId);
const collection = { [monkeySkin.id]: 1, 62: 9 };
build.skinId = monkeySkin.id;
const skinSnapshot = createTeamLoadout([100041, null, null, null, null],
  new Map([[100041, build]]), 0, Array(12).fill(null), collection);
assert(isValidTeamLoadout(skinSnapshot, catalog), 'Owned and equipped skins are accepted');
collection[62] = 2;
assert(skinSnapshot.ownedSkins[62] === 9, 'Saved skin collection is independent of current state');
const badSkin = JSON.parse(JSON.stringify(skinSnapshot));
delete badSkin.ownedSkins[monkeySkin.id];
assert(!isValidTeamLoadout(badSkin, catalog), 'Equipped skin must be unlocked');
badSkin.ownedSkins[monkeySkin.id] = 1;
badSkin.slots[0].skinId = 62;
assert(!isValidTeamLoadout(badSkin, catalog), 'Equipped skin must belong to the character');
badSkin.slots[0].skinId = monkeySkin.id;
badSkin.ownedSkins[62] = 11;
assert(!isValidTeamLoadout(badSkin, catalog), 'Invalid skin stars are rejected');
badSkin.ownedSkins = { 999999: 1 };
badSkin.slots[0].skinId = null;
assert(!isValidTeamLoadout(badSkin, catalog), 'Unknown unlocked skins are rejected');
build.skinId = null;
const treasureSelections = Array.from({ length: 12 }, (_, index) =>
  ({ id: treasureData.items[index].id, quality: index + 1 }));
const treasureSnapshot = createTeamLoadout([100041, null, null, null, null],
  new Map([[100041, build]]), 0, treasureSelections);
assert(isValidTeamLoadout(treasureSnapshot, catalog), 'Twelve distinct treasures are accepted');
treasureSelections[0].quality = 15;
assert(treasureSnapshot.treasures[0].quality === 1, 'Treasure selections are copied into loadouts');
const duplicateTreasure = JSON.parse(JSON.stringify(treasureSnapshot));
duplicateTreasure.treasures[1].id = duplicateTreasure.treasures[0].id;
assert(!isValidTeamLoadout(duplicateTreasure, catalog), 'Duplicate treasures are rejected');
duplicateTreasure.treasures[1] = { id: -1, quality: 1 };
assert(!isValidTeamLoadout(duplicateTreasure, catalog), 'Unknown treasures are rejected');
duplicateTreasure.treasures[1] = { id: treasureData.items[1].id, quality: 16 };
assert(!isValidTeamLoadout(duplicateTreasure, catalog), 'Invalid treasure quality is rejected');
duplicateTreasure.treasures[1].quality = 2;
duplicateTreasure.treasures.push(null);
assert(!isValidTeamLoadout(duplicateTreasure, catalog), 'More than twelve treasure slots are rejected');
const withSubstats = copy();
withSubstats.slots[0].runes[rune.slot - 1].substats = [{ id: 1, value: 10 }, { id: 18, value: 2 }];
withSubstats.slots[0].simulation.mainUptime = 50;
assert(isValidTeamLoadout(withSubstats, catalog), 'Rune substats and uptimes are saved');
withSubstats.slots[0].simulation.emblemKillStacks = 2.5;
withSubstats.slots[0].simulation.exCastInterval = 3;
assert(isValidTeamLoadout(withSubstats, catalog), 'Average emblem stacks survive validation');
withSubstats.slots[0].simulation.attackType = 'weapon';
withSubstats.slots[0].simulation.projectileElement = 'none';
withSubstats.slots[0].simulation.specialElement = 'pierce';
withSubstats.slots[0].simulation.projectileCritBonus = 25;
withSubstats.slots[0].simulation.guaranteedHit = true;
assert(isValidTeamLoadout(withSubstats, catalog), 'Projectile assumptions survive validation');
const invalidProjectile = JSON.parse(JSON.stringify(withSubstats));
invalidProjectile.slots[0].simulation.projectileElement = 'unknown';
assert(!isValidTeamLoadout(invalidProjectile, catalog), 'Unknown projectile elements are rejected');
const invalidStacks = JSON.parse(JSON.stringify(withSubstats));
invalidStacks.slots[0].simulation.emblemKillStacks = 100;
assert(!isValidTeamLoadout(invalidStacks, catalog), 'Emblem stacks above the game maximum are rejected');
invalidStacks.slots[0].simulation.emblemKillStacks = 0;
invalidStacks.slots[0].simulation.exCastInterval = -1;
assert(!isValidTeamLoadout(invalidStacks, catalog), 'Negative EX cast intervals are rejected');
const duplicateSubstats = JSON.parse(JSON.stringify(withSubstats));
duplicateSubstats.slots[0].runes[rune.slot - 1].substats[1].id = 1;
assert(!isValidTeamLoadout(duplicateSubstats, catalog), 'Duplicate rune substats are rejected');
withSubstats.slots[0].simulation.mainUptime = 101;
assert(!isValidTeamLoadout(withSubstats, catalog), 'Out-of-range uptime is rejected');
print('Loadout tests passed');
