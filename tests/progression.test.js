function assert(condition, message) {
  if (!condition) throw new Error(message);
}

const monkey = progressionData.characters[100041];
const beforeFour = characterProgression(monkey, 3);
const fourStar = characterProgression(monkey, 4);
const later = characterProgression(monkey, 13);
assert(!beforeFour.skills.some(({ skill }) => skill === 205217), 'Ranger bonus must not unlock before 4 stars');
assert(fourStar.skills.some(({ unlock, skill }) => unlock === 5 && skill === 205217), '4-star Ranger bonus unlock');
assert(progressionData.skills[205217].description.includes('Ranger DMG +5%'), '4-star Ranger description');
assert(progressionData.skills[205218].description.includes('increases to 12%') &&
  progressionData.skills[205219].description.includes('increases to 27%'), 'Later Ranger bonus descriptions');
assert(later.skills.some(({ skill }) => skill === 205217) &&
  later.skills.some(({ skill }) => skill === 205218) &&
  later.skills.some(({ skill }) => skill === 205219), 'Later stars retain earlier unlock descriptions');
assert(monkey.stars.length === 17, 'Monkey King maximum star');
assert(progressionData.characters[100007].stars.length === 1 &&
  progressionData.characters[100007].weapon === null, 'Character without progression data');

const weapon = monkey.weapon;
const zero = weaponProgression(weapon, 0, 3);
assert(zero.attributes.length === 0 && zero.levelSkills.length === 0 && zero.starSkills.length === 0,
  'Locked weapon has no active modifiers');
const one = weaponProgression(weapon, 1, 0);
const five = weaponProgression(weapon, 5, 2);
const ten = weaponProgression(weapon, 10, 2);
assert(one.attributes.find(([id]) => id === 2)[1] === 90, 'Level 1 weapon ATK percent');
assert(five.attributes.find(([id]) => id === 2)[1] === 480, 'Weapon attributes accumulate through level 5');
assert(five.levelSkills.some(({ unlock }) => unlock === 1) &&
  five.levelSkills.some(({ unlock }) => unlock === 5) &&
  !five.levelSkills.some(({ unlock }) => unlock === 10), 'Weapon level unlock boundaries');
assert(ten.levelSkills.some(({ unlock }) => unlock === 10), 'Level 10 weapon skill unlock');
assert(five.starSkills.length === 2 && five.starSkills[0].unlock === 1 && five.starSkills[1].unlock === 2,
  'Weapon stars accumulate through selected star');
const maximum = weaponProgression(weapon, 100, 10);
assert(maximum.levelSkills.some(({ unlock }) => unlock === 100) &&
  maximum.starSkills.some(({ unlock }) => unlock === 10), 'Maximum weapon level and star');

function groups(entries) {
  return consolidateProgressionSkills(entries, progressionData.skills);
}
function attribute(group, id) {
  return group.attributes.get(id);
}
const rangerAt = (index) => groups(characterProgression(monkey, index).skills)
  .find((group) => group.name === "Heaven's Equal");
assert(attribute(rangerAt(4), 52) === 500 && attribute(rangerAt(8), 52) === 1200 &&
  attribute(rangerAt(13), 52) === 2700, 'Combine cumulative Ranger bonuses at each unlock');
assert(rangerAt(13).target === 1 && rangerAt(13).deployed, 'Retain team target and deployment condition');
const characterGroups = groups(characterProgression(monkey, 16).skills);
const stats = characterGroups.find((group) => group.name === 'Stats');
const assistance = characterGroups.find((group) => group.name === 'Battle Assistance');
assert(attribute(stats, 1) === 1080 && attribute(stats, 2) === 3700,
  'Combine flat and percentage character stats');
assert(assistance.target === 1 && attribute(assistance, 2) === 2600,
  'Keep ally bonuses separate from self stats');
const starsAtSix = groups(weaponProgression(weapon, 100, 6).starSkills);
const starsAtSeven = groups(weaponProgression(weapon, 100, 7).starSkills);
assert(attribute(starsAtSix.find((group) => group.attributes), 162) === 2000,
  'Combine repeated weapon star attributes');
assert(starsAtSix.some((group) => group.descriptions.some(({ text }) => text.includes('6s'))) &&
  starsAtSeven.filter((group) => group.descriptions.some(({ text }) => text.includes('12s'))).length === 2 &&
  !starsAtSeven.some((group) => group.descriptions.some(({ text }) => text.includes('extend to 12s'))),
  'Apply the duration upgrade to both weapon effects');
const weaponGroups = groups(maximum.levelSkills);
const mightyForce = weaponGroups.find((group) => group.name === 'Mighty Force+');
assert(mightyForce.descriptions.length === 5, 'Preserve weapon effects whose stacking is not verified');
const targets = consolidateProgressionSkills([{ skill: 1 }, { skill: 2 }], {
  1: { name: 'Aura', description: 'Self', attributes: [[2, 100]], target: [] },
  2: { name: 'Aura', description: 'Allies', attributes: [[2, 200]], target: [1] }
});
assert(targets.length === 2 && targets[0].target === 0 && targets[1].target === 1,
  'Do not combine effects with different targets');
print('Progression tests passed');
