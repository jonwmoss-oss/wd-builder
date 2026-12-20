function assert(condition, message) {
  if (!condition) throw new Error(message);
}
function assertEqual(actual, expected, message) {
  if (actual !== expected) throw new Error(`${message}: expected ${expected}, got ${actual}`);
}

const catalog = {
  gear: new Map(), refinements: new Map(), curios: new Map(), curioSkills: new Map(),
  runes: new Map(), runeStats: new Map(), runeSets: new Map(), emblems: new Map(),
  skins: new Map(skinData.items.map((skin) => [skin.id, skin])), progression: progressionData
};
const hero = (id) => gameData.characters.find((character) => character.id === id);
const makeBuild = (id) => ({
  characterId: id, skinId: null, characterLevel: 1, characterLevelIndex: 0, weaponUpgrade: 0, weaponStarIndex: 0,
  gear: {}, curios: {}, runes: [], emblems: [],
  simulation: { coefficient: 100, hitsPerSecond: 1, targetsPerHit: 1, extraAttack: 0 }
});
const member = (id) => ({ hero: hero(id), build: makeBuild(id) });
const scenario = {
  mode: 'single', duration: 10, defence: 100, health: 1000,
  critResistance: 100, targets: 1, pvpMultiplier: 1, teamBonus: 0
};
assertEqual(skinData.items.length, 83, 'All extracted skins are present');
assertEqual(skinCollectionAttributes({ 62: 1 }, catalog).get(2), 150, 'One-star base stat');
assertEqual(skinCollectionAttributes({ 62: 9 }, catalog).get(2), 1350, 'Star stats accumulate after one star');
const unrelated = member(100041);
const noSkins = estimateTeamDamage([unrelated], catalog, scenario);
const undeployedOwner = estimateTeamDamage([unrelated], catalog, scenario, [], { 62: 9 });
assert(undeployedOwner.dps > noSkins.dps, 'Undeployed owner still grants collection stats');
assertEqual(combatTeamEffects([unrelated], catalog, scenario, { 62: 9 }).allies.get(70), undefined,
  'Undeployed owner does not grant deployed team skills');

const snow = member(100037);
let effects = combatTeamEffects([snow], catalog, scenario, { 45: 1 });
assertEqual(effects.skinSelf.get(snow.hero.id).get(18), 300, 'Unequipped off-field skill adds self crit');
assertEqual(activeSkinSkills(100002, null, { 4: 1 }, catalog).length, 0, 'Equipped-only skill is inactive when unequipped');
assertEqual(activeSkinSkills(100002, 4, { 4: 1 }, catalog)[0].id, 600001, 'Equipped-only skill activates on equip');

const warriorBuff = member(100030);
effects = combatTeamEffects([warriorBuff, unrelated], catalog, scenario, { 46: 1 });
assertEqual(effects.allies.get(48), 300, 'Unequipped off-field skill grants deployed team bonus');
const withoutWarriorSkill = {
  ...catalog, skins: new Map(catalog.skins).set(46, { ...catalog.skins.get(46), skills: [] })
};
const withSkillDamage = estimateTeamDamage([warriorBuff, unrelated], catalog, scenario, [], { 46: 1 });
const withoutSkillDamage = estimateTeamDamage([warriorBuff, unrelated], withoutWarriorSkill, scenario, [], { 46: 1 });
assert(withSkillDamage.results[0].dps > withoutSkillDamage.results[0].dps, 'Team skill increases Fighter damage');
assertEqual(withSkillDamage.results[1].dps, withoutSkillDamage.results[1].dps, 'Team Fighter bonus does not increase Ranger damage');
const savory = member(100031);
effects = combatTeamEffects([savory, unrelated], catalog, scenario, { 62: 9 });
assertEqual(effects.allies.get(70), 500, 'All unlocked team star skills stack even when unequipped');
const phantom = member(100043);
effects = combatTeamEffects([phantom, unrelated], catalog, scenario, { 70: 5 });
assertEqual(effects.skinSelf.get(phantom.hero.id).get(13), 1500,
  'Direct self bonus is preserved for a skill with additional triggered effects');
const withSelf = combatAttributes(phantom.hero, phantom.build, catalog, effects).get(13);
const withoutSelf = combatAttributes(phantom.hero, phantom.build, catalog, { ...effects, skinSelf: new Map() }).get(13) || 0;
assertEqual(withSelf - withoutSelf, 1500, 'Direct skin skill is included in combat attributes');
assertEqual(effects.skinSelf.get(unrelated.hero.id).get(13), undefined, 'Unsupported triggered teammate bonus is not invented');
print('Skin tests passed');
