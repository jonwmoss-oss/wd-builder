function assert(condition, message) {
  if (!condition) throw new Error(message);
}
function assertEqual(actual, expected, message) {
  if (actual !== expected) throw new Error(`${message}: expected ${expected}, got ${actual}`);
}

// Ritual Woodmask (630001): level 0 gives ATK +9 per trigger (max 30); star 10 doubles it.
const woodmask = (star, stacks) => accountAttributeTotals(
  { collections: { 630001: { star, level: 0, stacks } } }, accountData);
assertEqual(woodmask(0, 0).get(1), undefined, 'Untriggered passive adds nothing');
assertEqual(woodmask(0, 0).get(2), 135, 'Star base stats apply on unlock');
assertEqual(woodmask(10, 2).get(1), 36, 'Passive scales by stars and triggers');
assertEqual(woodmask(0, 99).get(1), 270, 'Passive triggers are capped');

const suit = accountData.suits[0];
const members = accountData.collections.filter((item) => item.suits.includes(suit.id));
const owned = (star) => Object.fromEntries(members.map((item) => [item.id, { star, level: 0, stacks: 0 }]));
assertEqual(activeCollectionSets(owned(10), accountData)[0].star, suit.tiers.at(-1)[0], 'Highest set tier');
const lagging = owned(10);
lagging[members[0].id].star = 2;
assertEqual(activeCollectionSets(lagging, accountData)[0].star, 2, 'Lowest member star limits the set tier');
delete lagging[members[0].id];
assertEqual(activeCollectionSets(lagging, accountData).length, 0, 'Incomplete set is inactive');

const animarchs = { 33001: { star: 2, level: 3 } };
assertEqual(animarchGalleryPoints(animarchs, accountData), 100, 'Unlock and star-up Gallery Points');
assertEqual(accountAttributeTotals({ animarchs }, accountData).get(1), 17 + 23 * 3, 'Animarch base and growth');
const gallery = Object.fromEntries([33001, 33002, 33005, 33006].map((id) => [id, { star: 3, level: 1 }]));
assertEqual(accountAttributeTotals({ animarchs: gallery }, accountData).get(25), 200, 'Gallery threshold bonus');

const array = accountAttributeTotals({ arrayLevel: 2, stones: { 36001: 2 } }, accountData);
assertEqual(array.get(1), 60, 'Array level stats are totals, not increments');
assertEqual(array.get(2), 10, 'Mana Stone level stats');

const catalog = {
  gear: new Map(), refinements: new Map(), curios: new Map(), curioSkills: new Map(),
  runes: new Map(), runeStats: new Map(), runeSets: new Map(), emblems: new Map(),
  progression: progressionData, accountData, talentData, treasures: new Map(), statueLevels: []
};
const team = [{ hero: gameData.characters[0], build: {
  characterId: gameData.characters[0].id, characterLevel: 1, characterLevelIndex: 0,
  weaponUpgrade: 0, weaponStarIndex: 0, gear: {}, curios: {}, runes: [], emblems: [],
  simulation: { coefficient: 100, hitsPerSecond: 1, targetsPerHit: 1, extraAttack: 0 }
} }];
const scenario = { mode: 'single', targetKind: 'boss', defence: 0, critResistance: 100, duration: 10,
  health: 1000, teamBonus: 0, targets: 1, emblemMode: 'auto' };
const estimate = (account) => estimateTeamDamage(team, catalog, scenario, [], {}, null, account).results[0];
assert(estimate({ arrayLevel: 200 }).attack > estimate(null).attack, 'Account stats reach hero estimates');

const talentStats = talentAttributeTotals({ 1: 2, 14: 1, 18: 4, 5: 1 }, talentData);
assertEqual(talentStats.get(1), 72, 'Talent levels replace earlier levels and different cards stack');
assertEqual(talentStats.get(2), 2000, 'Percentage talent uses table units');
assertEqual(talentStats.size, 2, 'Non-attribute card does not invent a stat');
const withTalents = { ...emptyAccount(), talents: { 1: 2, 18: 4 } };
assert(estimate(withTalents).attack > estimate(emptyAccount()).attack, 'Talent bonuses reach hero estimates');
const secondHero = gameData.characters[1];
const twoHeroes = [...team, { hero: secondHero, build: { ...team[0].build, characterId: secondHero.id } }];
const teamEstimate = (account) => estimateTeamDamage(twoHeroes, catalog, scenario, [], {}, null, account).results;
assert(teamEstimate(withTalents).every((result, index) => result.attack > teamEstimate(emptyAccount())[index].attack),
  'Talent bonuses apply to every team member');

const loadoutCatalog = { ...catalog, characters: new Set(), statueAttributes: [] };
const saved = (account) => isValidTeamLoadout(
  { ...createTeamLoadout(Array(5).fill(null), new Map(), 0), account }, loadoutCatalog);
assert(saved({ collections: owned(10), animarchs, arrayLevel: 200, stones: { 36001: 60 } }), 'Account saves');
assert(!saved({ ...emptyAccount(), animarchs: { 33001: { star: 1, level: 11 } } }), 'Star level limit');
assert(!saved({ ...emptyAccount(), collections: { 630001: { star: 0, level: 0, stacks: 31 } } }), 'Stack cap');
assert(saved(withTalents), 'Talent card levels are saved');
assert(!saved({ ...emptyAccount(), talents: { 1: 26 } }), 'Talent maximum is enforced');
assert(!saved({ ...emptyAccount(), talents: { 999: 1 } }), 'Unknown talent is rejected');
assert(!saved({ ...emptyAccount(), talents: { 1: 0 } }), 'Locked talents are omitted');
const oldAccount = emptyAccount();
delete oldAccount.talents;
assert(saved(oldAccount), 'Older account loadouts without talents remain valid');
const legacy = createTeamLoadout(Array(5).fill(null), new Map(), 0);
delete legacy.account;
assert(isValidTeamLoadout(legacy, loadoutCatalog), 'Older loadouts stay valid');

// Season skills only apply to their own season.
const seasonal = accountData.collections.find((item) => item.seasonAttributes);
const seasonOwned = { [seasonal.id]: { star: 0, level: 0, stacks: 0 } };
assert(seasonAttributeTotals(seasonOwned, seasonal.season, accountData).size > 0, 'Matching season applies');
assertEqual(seasonAttributeTotals(seasonOwned, seasonal.season + 1, accountData).size, 0, 'Other season');
assertEqual(seasonAttributeTotals(seasonOwned, 0, accountData).size, 0, 'Season mode off');

// Frenzy Stone L10 gives active +16% or inactive +8% DMG, weighted by Array uptime.
const frenzy = { arrayLevel: 1, stones: { 36010: 10 }, equippedStones: [36010] };
const stoneDamage = (account, arrayActiveUptime) =>
  stoneSkillAttributeTotals(account, accountData, { arrayActiveUptime }).get(13);
assertEqual(stoneDamage(frenzy, 0), 800, 'Inactive Array');
assertEqual(stoneDamage(frenzy, 50), 1200, 'Half uptime');
assertEqual(stoneDamage({ ...frenzy, arrayLevel: 0 }, 50), undefined, 'Locked slot');

// Energy starts at 85/100 and charges 2.5/s; the next release waits for the first to expire.
const deploy = { ...emptyAccount(), deployed: [33001, 33002],
  animarchs: { 33001: { star: 1, level: 1 }, 33002: { star: 1, level: 1 } } };
const battle = (account, extra) => estimateTeamDamage(team, catalog, { ...scenario, duration: 90, ...extra },
  [], {}, null, account);
const released = battle(deploy);
assertEqual(released.animarchs.map((entry) => entry.start).join(), '6,60', 'Release timeline');
assert(released.animarchs.every((entry) => entry.dps > 0), 'Animarchs deal damage');
assertEqual(released.dps, released.results[0].dps + released.animarchs[0].dps + released.animarchs[1].dps,
  'Team DPS includes Animarchs');
assertEqual(battle(deploy, { duration: 5 }).animarchs.length, 0, 'Not released before energy is full');
const skilled = { ...deploy, deployed: [33001], animarchs: { 33001: { star: 1, level: 1, skills: [3] } } };
const base = battle({ ...skilled, animarchs: { 33001: { star: 1, level: 1 } } }).animarchs[0].dps;
assert(Math.abs(battle(skilled).animarchs[0].dps / base - 1.2) < 0.01, 'Skill level is capped by star');
const fastAnimarch = { ...skilled, animarchs: { 33001: { star: 10, level: 1 } } };
assert(battle({ ...fastAnimarch, talents: { 22: 5 } }).animarchs[0].dps > battle(fastAnimarch).animarchs[0].dps,
  'Quick Cast affects Animarch cast timing');

// The Infernal Demon's aura buffs heroes while it is deployed.
const aura = { ...emptyAccount(), deployed: [33002], animarchs: { 33002: { star: 3, level: 1 } } };
assert(battle(aura).results[0].dps > battle({ ...aura, deployed: [] }).results[0].dps, 'Ally aura');

// Five deployed hero stars unlock a +500% Animarch damage bonus.
const starred = (characterLevelIndex) => estimateTeamDamage(
  [{ ...team[0], build: { ...team[0].build, characterLevelIndex } }], catalog, { ...scenario, duration: 90 },
  [], {}, null, skilled).animarchs[0].dps;
assert(starred(4) > starred(3) * 5, 'Hero star bonus');

assert(saved(skilled), 'Deployment saves');
assert(!saved({ ...skilled, deployed: [33002] }), 'Only owned Animarchs deploy');
assert(!saved({ ...skilled, deployed: [33001, 33001] }), 'Each Animarch deploys once');
print('Account tests passed');
