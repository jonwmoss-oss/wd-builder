// Expected normal-hit estimates based on Wittle Defender 2.0.5 battle logic.
const combatClassStats = {
  Fighter: { attack: 103, crit: 115, damage: 48, resistance: 49, levelDamage: 138 },
  Mage: { attack: 106, crit: 116, damage: 50, resistance: 51, levelDamage: 139 },
  Ranger: { attack: 109, crit: 117, damage: 52, resistance: 53, levelDamage: 140 },
  Support: { attack: 112, crit: 118, damage: 54, resistance: 55, levelDamage: 141 }
};
const combatElements = {
  Ice: { damage: 25, resistance: 26, levelDamage: 132 },
  Fire: { damage: 27, resistance: 28, levelDamage: 133 },
  Electro: { damage: 29, resistance: 30, levelDamage: 134 },
  Arcane: { damage: 31, resistance: 32, levelDamage: 135 },
  Wind: { damage: 33, resistance: 34, levelDamage: 136 },
  Xenoscape: { damage: 59, resistance: 60, levelDamage: 137 }
};
const treasureElementNames = { 1: 'Ice', 2: 'Fire', 3: 'Electro', 5: 'Wind', 6: 'Xenoscape' };
const combatSpecialElements = {
  pierce: { damage: 35, resistance: 36 },
  explosion: { damage: 37, resistance: 38 },
  ricochet: { damage: 39, resistance: 40 }
};
// Rune_RuneAttribute uses this pool for every rune stat table in version 2.0.5.
const runeSubstatIds = [1, 3, 6, 2, 7, 4, 47, 18, 44, 57, 11];
function runeSubstatLimit(statTable) {
  return Math.min(4, statTable % 10 || 4);
}

// Skill_AttributeChange and Skill_Buff groups for damage-relevant curio effects.
const timedCurioGroups = {
  7001: [157, 'mainUptime', false], 7002: [70, 'mainUptime', false],
  7003: [157, 'weaponUptime', false], 7004: [70, 'weaponUptime', false],
  7011: [157, 'healUptime', true], 7012: [70, 'healUptime', true],
  7013: [157, 'weaponUptime', true], 7014: [70, 'weaponUptime', true],
  7019: [18, 'mainUptime', false], 7020: [44, 'mainUptime', false],
  7021: [2, 'mainUptime', false], 7022: [18, 'weaponUptime', false],
  7023: [44, 'weaponUptime', false], 7024: [2, 'weaponUptime', false]
};

// [attribute ID, probe size]: +100 for flat stats, +10 percentage points (1000) for percent stats.
// Stats that don't apply to the hero or scenario gain nothing and are omitted from priorities.
const statPriorityProbes = [
  [1, 100], [42, 100], [23, 100],
  ...[2, 13, 157, 18, 20, 44, 56, 101, 102, 25, 27, 29, 31, 33, 59, 35, 37, 39, 48, 50, 52, 54]
    .map((id) => [id, 1000])
];

function addAttribute(attributes, id, value) {
  attributes.set(id, (attributes.get(id) || 0) + value);
}

function timedTeamAttributes(members, catalog) {
  const result = new Map(members.map(({ hero }) => [hero.id, new Map()]));
  const groups = new Map(members.map(({ hero }) => [hero.id, new Map()]));
  members.forEach(({ hero, build }) => {
    Object.values(build.curios).filter(Boolean).forEach((curio) => {
      (curio.skills || []).filter((id) => id !== null).forEach((id) => {
        const skill = catalog.curioSkills && catalog.curioSkills.get(id);
        const group = skill && Math.floor(skill.skillId / 100);
        const definition = timedCurioGroups[group];
        if (!definition) return;
        const [attribute, uptimeKey, teamWide] = definition;
        const value = skill.value * 100 * (build.simulation[uptimeKey] || 0) / 100;
        (teamWide ? members : [{ hero }]).forEach(({ hero: recipient }) => {
          const effects = groups.get(recipient.id);
          const previous = effects.get(group);
          if (!previous || previous.value < value) effects.set(group, { attribute, value });
        });
      });
    });
    const zephyr = (catalog.links || []).find((link) => link.skill === 204820 &&
      link.owners.includes(hero.id) && link.heroes.every((id) => result.has(id)));
    if (zephyr) {
      groups.get(hero.id).set(204820, {
        attribute: 13, value: 1000 * (build.simulation.dodgeUptime || 0) / 100
      });
    }
  });
  groups.forEach((effects, heroId) => effects.forEach(({ attribute, value }) => {
    const attributes = result.get(heroId);
    addAttribute(attributes, attribute, value);
  }));
  return result;
}

function progressionEffects(build, catalog) {
  const character = catalog.progression.characters[build.characterId];
  const star = characterProgression(character, build.characterLevelIndex);
  const weapon = character.weapon && weaponProgression(character.weapon, build.weaponUpgrade, build.weaponStarIndex);
  const skills = [...star.skills, ...(weapon ? [...weapon.levelSkills, ...weapon.starSkills] : [])]
    .map(({ skill }) => catalog.progression.skills[skill])
    .filter((skill) => skill.combatAttributes);
  return { character, star: star.star, weapon, skills: [...character.baseSkillAttributes, ...skills.map((skill) => ({
    attributes: skill.combatAttributes, target: skill.combatTarget
  }))] };
}

function emblemSkillAvailable(emblem, catalog, scenario) {
  const skill = catalog.emblemSkills && catalog.emblemSkills[emblem.id];
  if (!skill) return false;
  const battleType = scenario.emblemMode && scenario.emblemMode !== 'auto'
    ? Number(scenario.emblemMode) : scenario.mode === 'pvp' ? 12 : 1;
  return !skill.battleTypes.length || skill.battleTypes.includes(battleType);
}

function skinCollectionAttributes(ownedSkins, catalog) {
  const attributes = new Map();
  Object.entries(ownedSkins).forEach(([id, star]) => {
    const skin = catalog.skins.get(Number(id));
    skin.attributes.forEach(([stat, value]) => addAttribute(attributes, stat, value));
    skin.starAttributes.forEach(([stat, value]) =>
      addAttribute(attributes, stat, value * (star - 1))
    );
  });
  return attributes;
}

function activeSkinSkills(heroId, equippedSkin, ownedSkins, catalog) {
  const skills = [];
  Object.entries(ownedSkins).forEach(([id, star]) => {
    const skin = catalog.skins.get(Number(id));
    if (skin.hero !== heroId) return;
    if (skin.offField || skin.id === equippedSkin) skills.push(...skin.skills);
    skills.push(...skin.starSkills.filter((skill) => skill.star <= star));
  });
  return skills;
}

function combatTeamEffects(members, catalog, scenario = { mode: 'single' }, ownedSkins = {}) {
  const allies = new Map();
  const enemies = new Map();
  const emblemAllies = new Map(members.map(({ hero }) => [hero.id, 0]));
  const skinSelf = new Map(members.map(({ hero }) => [hero.id, new Map()]));
  const skinGlobal = Object.keys(ownedSkins).length ? skinCollectionAttributes(ownedSkins, catalog) : new Map();
  const inherited = new Set(catalog.progression.campInheritedAttributes);
  members.forEach(({ hero, build }) => {
    const skinSkills = activeSkinSkills(hero.id, build.skinId, ownedSkins, catalog);
    skinSkills.filter(({ target }) => target.length === 0).forEach(({ attributes }) =>
      attributes.forEach(([id, value]) => {
        const stats = skinSelf.get(hero.id);
        addAttribute(stats, id, value);
      })
    );
    [...progressionEffects(build, catalog).skills, ...skinSkills].forEach(({ attributes, target }) => {
      if (target.length !== 1 || (target[0] !== 1 && target[0] !== 2)) return;
      const destination = target[0] === 1 ? allies : enemies;
      attributes.forEach(([id, value]) => {
        if (inherited.has(id)) addAttribute(destination, id, value);
      });
    });
    build.emblems.filter((id) => id !== null).forEach((id) => {
      const emblem = catalog.emblems.get(id);
      if (emblem.group !== 21 || !emblemSkillAvailable(emblem, catalog, scenario)) return;
      const bonus = catalog.emblemSkills[id].triggeredAttributes[0][1];
      members.filter((member) => member.hero.id !== hero.id).forEach((member) => {
        emblemAllies.set(member.hero.id, Math.max(emblemAllies.get(member.hero.id), bonus));
      });
    });
  });
  return { allies, enemies, emblemAllies, skinGlobal, skinSelf };
}

function runeFamilyEffects(sets) {
  const effects = [];
  const counts = new Map();
  sets.forEach((set) => counts.set(set.tier, (counts.get(set.tier) || 0) + 1));
  const tiers = [...counts.keys()].sort((a, b) => b - a);
  const maxEffects = sets.length >= 6 ? 3 : sets.length >= 4 ? 2 : 1;
  let active = 0;
  const availableAt = (tier) => tiers.filter((level) => level >= tier)
    .reduce((sum, level) => sum + counts.get(level), 0);
  const setFor = (tier) => sets.find((set) => set.tier === tier);
  for (const tier of tiers) {
    const count = counts.get(tier);
    if ((tier === tiers[0] ? count : availableAt(tier)) >= 4) {
      effects.push({ id: setFor(tier).id, type: 'four' });
      counts.set(tier, Math.max(0, count - (count < 5 ? 1 : 2)));
      active++;
      break;
    }
  }
  for (const tier of tiers) {
    while (active < maxEffects && (tier === tiers[0] ? counts.get(tier) : availableAt(tier)) >= 2) {
      effects.push({ id: setFor(tier).id, type: 'two' });
      let remaining = 2;
      [tier, ...tiers.filter((level) => level > tier).sort((a, b) => a - b)].forEach((level) => {
        const used = Math.min(counts.get(level), remaining);
        counts.set(level, counts.get(level) - used);
        remaining -= used;
      });
      active++;
    }
  }
  return effects;
}

function activeRuneSetEffects(build, catalog) {
  const families = new Map();
  build.runes.filter(Boolean).forEach(({ id }) => {
    const rune = catalog.runes.get(id);
    const set = catalog.runeSets.get(rune.set);
    if (!families.has(set.family)) families.set(set.family, []);
    families.get(set.family).push(set);
  });
  return [...families.values()].flatMap(runeFamilyEffects);
}

function runeAttributeTotals(build, catalog) {
  const attributes = new Map();
  const add = (id, value) => addAttribute(attributes, id, value);
  build.runes.filter(Boolean).forEach((selection) => {
    const rune = catalog.runes.get(selection.id);
    const stats = catalog.runeStats.get(rune.statTable);
    const base = stats.base.find(([id]) => id === selection.statId)[1];
    const growth = stats.growth.find(([id]) => id === selection.statId);
    add(selection.statId, base + (growth ? growth[1] : 0) * selection.level);
    (selection.substats || []).filter(Boolean).forEach(({ id, value }) =>
      add(id, value * (catalog.attributes[id].percent ? 100 : 1))
    );
  });
  activeRuneSetEffects(build, catalog).forEach(({ id, type }) =>
    catalog.progression.runeSetAttributes[id][type].forEach(([stat, value]) => add(stat, value))
  );
  return attributes;
}

function emblemBaseAttributeTotals(build, catalog) {
  const attributes = new Map();
  build.emblems.filter((id) => id !== null).forEach((id) => {
    catalog.emblems.get(id).attributes.forEach(([stat, value]) =>
      addAttribute(attributes, stat, value)
    );
  });
  return attributes;
}

function sigilAttributeTotals(build, catalog) {
  const attributes = new Map();
  Object.entries(build.sigils || {}).forEach(([id, level]) => {
    const node = catalog.sigils.get(Number(id));
    node.levels[level - 1].attributes.forEach(([stat, value]) =>
      addAttribute(attributes, stat, value)
    );
  });
  return attributes;
}

function statueAttributeTotals(statue, catalog) {
  const attributes = new Map();
  if (!statue) return attributes;
  const slots = catalog.statueLevels.find((entry) => entry.level === statue.level).slots;
  statue.entries.slice(0, slots).filter(Boolean).forEach(({ id, value }) =>
    addAttribute(attributes, id, value)
  );
  return attributes;
}

function animarchGalleryPoints(animarchs, data) {
  return Object.entries(animarchs).reduce((total, [id, { star }]) => {
    const [unlock, starUp] = data.animarchPoints[data.animarchs.find((item) => item.id === Number(id)).quality];
    return total + unlock + starUp * (star - 1);
  }, 0);
}

function activeCollectionSets(owned, data) {
  return data.suits.flatMap((suit) => {
    const members = data.collections.filter((item) => item.suits.includes(suit.id));
    if (!members.length || !members.every((item) => owned[item.id])) return [];
    const star = Math.min(...members.map((item) => owned[item.id].star));
    const tier = suit.tiers.filter(([required]) => required <= star).at(-1);
    return tier ? [{ name: suit.name, star: tier[0], attributes: tier[1] }] : [];
  });
}

function talentAttributeTotals(talents, data) {
  const attributes = new Map();
  Object.entries(talents).forEach(([id, level]) => {
    const item = data.find((entry) => entry.id === Number(id));
    if (item.attribute) addAttribute(attributes, item.attribute[0], item.attribute[1] * level);
  });
  return attributes;
}

// Account-wide Collection, Animarch and Array stats shared by every hero.
function accountAttributeTotals({ collections = {}, animarchs = {}, arrayLevel = 0, stones = {} }, data) {
  const attributes = new Map();
  const addPairs = (pairs, multiplier = 1) => pairs.forEach(([id, value]) =>
    addAttribute(attributes, id, value * multiplier)
  );

  Object.entries(collections).forEach(([id, { star, level, stacks }]) => {
    const item = data.collections.find((entry) => entry.id === Number(id));
    const [base, scale] = item.stars[star];
    const [bonus, , maxStacks] = item.levels[level];
    addPairs(base);
    const times = item.condition ? Math.min(stacks, maxStacks) : 1;
    if (times) addPairs(bonus.map(([stat, value]) => [stat, Math.floor(value * scale / 10000)]), times);
  });
  activeCollectionSets(collections, data).forEach((set) => addPairs(set.attributes));

  Object.entries(animarchs).forEach(([id, { star, level }]) => {
    const item = data.animarchs.find((entry) => entry.id === Number(id));
    addPairs(item.attributes);
    addPairs(item.stars[star - 1][0], level);
  });
  const points = animarchGalleryPoints(animarchs, data);
  data.gallery.filter(([required]) => required <= points).forEach(([, bonus]) => addPairs(bonus));

  if (arrayLevel) addPairs(data.arrayLevels[arrayLevel - 1]);
  Object.entries(stones).forEach(([id, level]) =>
    addPairs(data.stones.find((entry) => entry.id === Number(id)).levels[level - 1])
  );
  return attributes;
}

// Season collection skills only work in the season that their collection belongs to.
function seasonAttributeTotals(collections, season, data) {
  const attributes = new Map();
  data.collections.filter((item) => season && item.season === season && collections[item.id])
    .forEach((item) => (item.seasonAttributes || []).forEach(([id, value]) =>
      addAttribute(attributes, id, value)
    ));
  return attributes;
}

function arraySlotCount(arrayLevel, data) {
  return data.arraySlotLevels.filter((level) => arrayLevel >= level).length;
}

// Without a scenario only the always-on stone skills apply, as at the start of a battle.
function stoneSkillAttributeTotals({ arrayLevel = 0, stones = {}, equippedStones = [] }, data, scenario) {
  const attributes = new Map();
  const active = (scenario?.arrayActiveUptime || 0) / 100;
  const uptimes = scenario
    ? { always: 1, active, inactive: 1 - active, exFull: (scenario.exFullUptime || 0) / 100 }
    : { always: 1 };
  equippedStones.slice(0, arraySlotCount(arrayLevel, data)).forEach((id) => {
    const stone = data.stones.find((entry) => entry.id === id);
    (stone.effects || []).filter(([required]) => required <= (stones[id] || 0)).forEach(([, state, pairs]) =>
      pairs.forEach(([stat, value]) => {
        if (uptimes[state]) addAttribute(attributes, stat, value * uptimes[state]);
      })
    );
  });
  return attributes;
}

function animarchSkillCap(item, slot, star) {
  return (item.skillStars[slot - 1] || []).filter((required) => required <= star).length;
}

// Casts start as soon as they are ready; animated skills cannot overlap each other.
function animarchCasts(skills, start, end, speed) {
  const haste = Math.max(0.2, 1 + speed / 10000);
  const pending = skills.map((skill) => ({ skill, ready: start + skill.preCd / haste, times: [] }));
  const cast = (entry, time) => {
    const { cd, cdOnStart, cast: animation } = entry.skill;
    entry.times.push(time);
    entry.ready = cd === null ? Infinity : time + (cdOnStart ? 0 : animation) + cd / haste;
  };
  pending.filter(({ skill }) => !skill.cast && skill.cd > 0).forEach((entry) => {
    while (entry.ready < end) cast(entry, entry.ready);
  });
  const animated = pending.filter(({ skill }) => skill.cast);
  let busy = start;
  while (animated.length) {
    const time = Math.max(busy, Math.min(...animated.map(({ ready }) => ready)));
    if (time >= end) break;
    const next = animated.filter(({ ready }) => ready <= time)
      .sort((a, b) => b.skill.priority - a.skill.priority || b.skill.slot - a.skill.slot)[0];
    cast(next, time);
    busy = time + next.skill.cast;
  }
  return pending;
}

// Animarchs are released in order as soon as energy is full; energy pauses while one is alive.
function animarchTimeline(account, data, scenario, attributes, speed) {
  const value = (id) => attributes.get(id) || 0;
  const rate = data.energy.charge + value(75) / 10000;
  let time = Math.max(0, data.energy.max - data.energy.initial - value(74) / 10000) / rate;
  const entries = [];
  for (const id of account.deployed || []) {
    if (time >= scenario.duration) break;
    const item = data.animarchs.find((entry) => entry.id === id);
    const selection = account.animarchs[id];
    const kit = item.kit[selection.star - 1];
    const end = time + kit.lifetime + value(76) / 10000;
    const casts = animarchCasts(kit.skills, time, Math.min(end, scenario.duration), speed)
      .map(({ skill, times }) => ({
        skill, times,
        level: Math.max(1, Math.min(selection.skills?.[skill.slot - 1] || 1,
          animarchSkillCap(item, skill.slot, selection.star)))
      }));
    entries.push({ item, start: time, casts });
    time = end + data.energy.max / rate;
  }
  return entries;
}

// Average each buff or debuff over the encounter so it can be shared by every attacker.
function animarchEffectTotals(entries, duration) {
  const groups = new Map();
  entries.forEach(({ casts }) => casts.forEach(({ skill, times }) => skill.effects.forEach((effect) => {
    const key = `${effect.side}:${effect.group}:${effect.attribute}`;
    if (!groups.has(key)) groups.set(key, { effect, intervals: [] });
    times.forEach((time) =>
      groups.get(key).intervals.push([time, Math.min(duration, time + effect.duration)])
    );
  })));
  const totals = { allies: new Map(), enemies: new Map() };
  groups.forEach(({ effect, intervals }) => {
    let covered = 0;
    let until = 0;
    intervals.sort((a, b) => a[0] - b[0]).forEach(([start, end]) => {
      covered += Math.max(0, end - Math.max(start, until));
      until = Math.max(until, end);
    });
    addAttribute(totals[effect.side], effect.attribute, effect.value * covered / duration);
  });
  return totals;
}

// Animarchs copy the attributes of the hero with the highest ATK when the battle starts.
function animarchSource(members, catalog, scenario, teamEffects, account) {
  const startAccount = new Map(teamEffects.account);
  stoneSkillAttributeTotals(account, catalog.accountData, scenario)
    .forEach((value, id) => addAttribute(startAccount, id, -value));
  stoneSkillAttributeTotals(account, catalog.accountData)
    .forEach((value, id) => addAttribute(startAccount, id, value));
  const startEffects = { ...teamEffects, account: startAccount, timed: undefined };
  return members.map(({ hero, build }) => {
    const simulation = { ...build.simulation, emblemKillStacks: 0 };
    const attributes = combatAttributes(hero, { ...build, simulation }, catalog, startEffects,
      { ...scenario, shieldUptime: 0 });
    const context = damageCalculationContext(attributes, teamEffects.enemies, scenario);
    return { hero, attributes, attack: damageAttack(hero, { ...build, simulation }, context) };
  }).reduce((best, next) => next.attack > best.attack ? next : best);
}

function animarchDamage(entry, source, scenario, teamEffects, attributes, mechaBonus) {
  let damage = 0;
  entry.casts.forEach(({ skill, times, level }) => skill.hits.forEach((hit) => {
    const simulation = {
      // Each skill level above 1 adds 20% to the skill's damage.
      coefficient: hit.scale / 100 * (1 + 0.2 * (level - 1)),
      hitsPerSecond: 1, targetsPerHit: 1, extraAttack: 0, attackType: 'summon',
      projectileElement: 'Xenoscape', projectileCritBonus: hit.crit, mechaBonus
    };
    const hitAttributes = new Map(attributes);
    if (hit.finalDamage) addAttribute(hitAttributes, 157, hit.finalDamage);
    // Animarchs have no class, so class ATK, crit, damage and resistance modifiers do not apply.
    const estimate = estimateDamageFromAttributes({ element: source.hero.element }, { simulation }, scenario,
      teamEffects, hitAttributes);
    damage += estimate.hit * hit.count * Math.floor(times.length / hit.every);
  }));
  return damage;
}

function treasureBaseAttributeTotals(selections, catalog) {
  const attributes = new Map();
  selections.filter(Boolean).forEach(({ id, quality }) => {
    const treasure = catalog.treasures.get(id);
    const qualityAttributes = quality === 1 ? [] : catalog.treasureAttributeGroups[treasure.attributeGroup][quality];
    [...treasure.attributes, ...qualityAttributes].forEach(([stat, value]) =>
      addAttribute(attributes, stat, value)
    );
  });
  return attributes;
}

function currentTreasureSkill(treasure, quality) {
  return treasure.skills.filter((skill) => skill.quality <= quality).at(-1);
}

function treasureAttributesForHero(selections, catalog, hero, baseAttributes) {
  const attributes = baseAttributes
    ? new Map(baseAttributes) : treasureBaseAttributeTotals(selections, catalog);
  selections.filter(Boolean).forEach(({ id, quality }) => {
    const skill = currentTreasureSkill(catalog.treasures.get(id), quality);
    if (!skill) return;
    const [target, ...values] = skill.target;
    const applies = target === 1 || (target === 3 && values.includes(hero.id)) ||
      (target === 4 && values.some((element) => treasureElementNames[element] === hero.element));
    if (applies) skill.attributes.forEach(([stat, value]) =>
      addAttribute(attributes, stat, value)
    );
  });
  return attributes;
}

function combatAttributes(hero, build, catalog, teamEffects, scenario = { mode: 'single' }) {
  const attributes = new Map();
  function add(id, value) {
    addAttribute(attributes, id, value);
  }
  function addPairs(pairs) {
    pairs.forEach(([id, value]) => add(id, value));
  }

  addPairs(hero.baseStats);
  // Base critical chance from GameMember_Role; Cat Assassin has 5%, others 1%.
  add(18, hero.id === 100014 ? 500 : 100);
  const progression = progressionEffects(build, catalog);
  addPairs(progression.star.attributes);
  const growthRate = gameMath.mul(gameMath.fromNumber(build.characterLevel - 1),
    gameMath.ratio(progression.star.growth, 10000));
  progression.character.levelGrowth.forEach(([id, value]) =>
    add(id, gameMath.floorInt(gameMath.mul(gameMath.fromNumber(value), growthRate)))
  );
  progression.skills.filter((skill) => skill.target.length === 0)
    .forEach((skill) => addPairs(skill.attributes));
  if (progression.weapon) addPairs(progression.weapon.attributes);
  teamEffects.allies.forEach((value, id) => add(id, value));
  if (teamEffects.skinGlobal) teamEffects.skinGlobal.forEach((value, id) => add(id, value));
  if (teamEffects.skinSelf && teamEffects.skinSelf.has(hero.id)) {
    teamEffects.skinSelf.get(hero.id).forEach((value, id) => add(id, value));
  }
  if (teamEffects.treasures && teamEffects.treasures.has(hero.id)) {
    teamEffects.treasures.get(hero.id).forEach((value, id) => add(id, value));
  }
  Object.values(build.gear).filter(Boolean).forEach((selection) => {
    const item = catalog.gear.get(selection.id);
    addPairs(item.base);
    item.growth.forEach(([id, value]) => add(id, value * (selection.level - 1)));
    selection.refinements.filter((id) => id !== null).forEach((id) => {
      const refinement = catalog.refinements.get(id);
      add(refinement.stat, refinement.base + refinement.growth * selection.refineLevel);
    });
  });
  Object.values(build.curios).filter(Boolean).forEach((selection) => {
    addPairs(catalog.curios.get(selection.id).attributes);
  });
  runeAttributeTotals(build, catalog).forEach((value, id) => add(id, value));
  sigilAttributeTotals(build, catalog).forEach((value, id) => add(id, value));
  if (teamEffects.statue) teamEffects.statue.forEach((value, id) => add(id, value));
  if (teamEffects.account) teamEffects.account.forEach((value, id) => add(id, value));
  if (teamEffects.timed && teamEffects.timed.has(hero.id)) {
    teamEffects.timed.get(hero.id).forEach((value, id) => add(id, value));
  }
  emblemBaseAttributeTotals(build, catalog).forEach((value, id) => add(id, value));
  build.emblems.filter((id) => id !== null).forEach((id) => {
    const emblem = catalog.emblems.get(id);
    if (emblemSkillAvailable(emblem, catalog, scenario)) {
      addPairs(catalog.emblemSkills[id].attributes);
    }
  });
  if (teamEffects.emblemAllies) add(70, teamEffects.emblemAllies.get(hero.id) || 0);
  const triggeredEmblems = new Map();
  build.emblems.filter((id) => id !== null).forEach((id) => {
    const emblem = catalog.emblems.get(id);
    if ((emblem.group !== 1 && emblem.group !== 2) ||
        !emblemSkillAvailable(emblem, catalog, scenario)) return;
    const effect = catalog.emblemSkills[id].triggeredAttributes[0];
    triggeredEmblems.set(emblem.group, Math.max(triggeredEmblems.get(emblem.group) || 0, effect[1]));
  });
  add(13, (triggeredEmblems.get(1) || 0) * (build.simulation.emblemKillStacks || 0));
  add(13, (triggeredEmblems.get(2) || 0) * (scenario.shieldUptime || 0) / 100);
  if (teamEffects.captainBonus) add(13, teamEffects.captainBonus.get(hero.id) || 0);
  return attributes;
}

function damageCalculationContext(attributes, enemies, scenario) {
  const value = (id) => attributes.get(id) || 0;
  const f = gameMath;
  const one = f.scale;
  const percent = (id) => f.ratio(value(id), 10000);
  const minPercent = f.ratio(-8000, 10000);
  const scaled = (id) => f.max(minPercent, percent(id));
  const factor = (bonus) => f.add(one, bonus);
  const multiplyAll = (initial, factors) => factors.reduce((result, next) => f.mul(result, next), initial);
  const enemyValue = (id) => enemies.get(id) || 0;
  const targetPercent = (key, id) => f.ratio((scenario[key] ?? 0) * 100 + enemyValue(id), 10000);
  return { value, percent, scaled, factor, multiplyAll, enemyValue, targetPercent };
}

function damageAttack(hero, build, context) {
  const { value, percent, scaled, factor, multiplyAll } = context;
  const f = gameMath;
  const classStats = combatClassStats[hero.role] || {};
  const attackPercent = f.add(scaled(2), f.max(0n, percent(classStats.attack)));
  return Math.max(0, f.floorInt(multiplyAll(
    f.fromNumber(Math.max(1, value(1) + build.simulation.extraAttack)),
    [f.fromNumber(Math.max(1, value(67))), factor(scaled(129)), factor(scaled(70)),
      factor(attackPercent), factor(scaled(154)), factor(percent(78))]
  )));
}

function damageCriticalStats(hero, build, scenario, context) {
  const { value, percent, factor, enemyValue, targetPercent } = context;
  const f = gameMath;
  const one = f.scale;
  const classStats = combatClassStats[hero.role] || {};
  const critRating = value(42);
  const targetCritRating = scenario.critResistance + enemyValue(43);
  const critAttribute = f.add(percent(18), percent(classStats.crit));
  const critRatingChance = f.divide(f.fromNumber(critRating), f.fromNumber(critRating + 3 * targetCritRating));
  const baseCritChance = critRating > 0 || critAttribute > 0n
    ? f.min(f.ratio(75, 100), f.max(0n,
      f.sub(f.add(critRatingChance, critAttribute), targetPercent('critRateResistance', 19)))) : 0n;
  const critChance = f.number(f.max(0n, f.min(one,
    f.add(baseCritChance, f.ratio(build.simulation.projectileCritBonus ?? 0, 100)))));
  const critMultiplier = f.min(f.fromNumber(4), f.max(one,
    f.add(f.sub(f.add(f.divide(percent(20), factor(targetPercent('critDamageReduction', 41))), percent(44)),
      targetPercent('critDamageResistance', 58)), f.ratio(15, 10))));
  return { critChance, critMultiplier };
}

function damageElementFactor(hero, build, context) {
  const { scaled, factor, targetPercent } = context;
  const f = gameMath;
  const one = f.scale;
  let elementName = build.simulation.projectileElement;
  if (!elementName || elementName === 'hero') elementName = hero.element;
  else if (elementName === 'none') elementName = null;
  const element = combatElements[elementName];
  let elementBonus = element ? scaled(element.damage) : 0n;
  let levelElementBonus = element ? scaled(element.levelDamage) : 0n;
  if (elementName === 'Xenoscape') {
    elementBonus = f.add(elementBonus, [25, 27, 29, 31, 33].map(scaled).reduce(f.max));
    levelElementBonus = f.add(levelElementBonus, [132, 133, 134, 135, 136].map(scaled).reduce(f.max));
  }
  const enemyResistance = element ? f.min(f.ratio(8000, 10000),
    targetPercent('elementResistance', element.resistance)) : 0n;
  let elementFactor = f.mul(factor(elementBonus), f.max(f.ratio(4, 10), f.sub(one, enemyResistance)));
  elementFactor = f.mul(elementFactor, factor(levelElementBonus));
  const specialElement = combatSpecialElements[build.simulation.specialElement];
  if (specialElement) {
    const specialResistance = f.min(f.ratio(8000, 10000),
      targetPercent('specialResistance', specialElement.resistance));
    elementFactor = f.mul(elementFactor, f.mul(factor(scaled(specialElement.damage)),
      f.max(f.ratio(4, 10), f.sub(one, specialResistance))));
  }
  return elementFactor;
}

function damageHitChance(build, scenario, context) {
  const { value, percent, enemyValue, targetPercent } = context;
  const f = gameMath;
  const one = f.scale;
  const targetEvasion = Math.max(0, (scenario.evasion ?? 0) + enemyValue(24));
  const hitStrength = f.fromNumber(Math.max(0, value(23)));
  const accuracy = f.sub(f.max(f.ratio(2, 10),
    f.add(f.sub(percent(56), targetPercent('evasionChance', 57)),
      f.divide(f.add(one, hitStrength), f.add(f.add(one, hitStrength), f.fromNumber(targetEvasion))))),
  targetPercent('extraEvasion', 73));
  return build.simulation.guaranteedHit ? 1 : f.number(f.max(0n, f.min(one, f.add(accuracy, 1n))));
}

function calculateFinalDamage(baseHit, options) {
  const { critChance, critMultiplier, destroyChance, destroyMultiplier, divisor, factors, hitChance } = options;
  const f = gameMath;
  const fixedDivisor = BigInt(divisor);
  const damageFor = (critical, destroy) => {
    let raw = critical ? f.mul(baseHit, critMultiplier) : baseHit;
    raw = f.divideInt(raw, fixedDivisor);
    raw = factors.reduce((result, factor) => f.mul(result, factor), raw);
    if (destroy) raw = f.mul(raw, destroyMultiplier);
    const amount = Number(raw >> 16n);
    return amount < 0 ? 2147483647 : amount;
  };
  const expectedFor = (critical) => (1 - destroyChance) * damageFor(critical, false) +
    destroyChance * damageFor(critical, true);
  return hitChance * ((1 - critChance) * expectedFor(false) + critChance * expectedFor(true));
}

function estimateDamageFromAttributes(hero, build, scenario, teamEffects, attributes) {
  const context = damageCalculationContext(attributes, teamEffects.enemies, scenario);
  const { percent, scaled, factor, multiplyAll, enemyValue, targetPercent } = context;
  const f = gameMath;
  const one = f.scale;
  const classStats = combatClassStats[hero.role];
  const attack = damageAttack(hero, build, context);
  const defenceFactor = f.defenseFactor(attack, scenario.defence);
  const { critChance, critMultiplier } = damageCriticalStats(hero, build, scenario, context);
  const damageFactors = [[13, 'damageReduction', 14], [130, 'levelDamageReduction', 131],
    [157, 'finalDamageReduction', 158]].map(([id, key, enemy]) =>
    f.max(f.ratio(1, 10), f.sub(factor(percent(id)), targetPercent(key, enemy))));
  const weaponFactors = build.simulation.attackType === 'weapon'
    ? [factor(scaled(128)), factor(scaled(142))] : [factor(scaled(162))];
  if (build.simulation.mechaBonus) weaponFactors.push(factor(f.ratio(build.simulation.mechaBonus, 10000)));
  const elementFactor = damageElementFactor(hero, build, context);
  const classFactor = classStats ? f.mul(f.mul(factor(percent(classStats.damage)),
    f.max(f.ratio(4, 10), f.sub(one, targetPercent('classResistance', classStats.resistance)))),
  factor(scaled(classStats.levelDamage))) : one;
  const targetBonus = scenario.targetKind === 'boss' ? f.mul(factor(scaled(101)), factor(scaled(148)))
    : scenario.targetKind === 'monster' ? f.mul(factor(scaled(102)), factor(scaled(149))) : one;
  const hitChance = damageHitChance(build, scenario, context);
  const destroyChance = f.number(f.max(0n, f.min(one, percent(160))));
  const destroyMultiplier = f.max(one, factor(percent(161)));
  const modeMultiplier = f.fromNumber(scenario.mode === 'pvp' ? scenario.pvpMultiplier : 1);
  const divisor = Math.max(1, Math.floor((scenario.damageDivisor ?? 1) + enemyValue(66)));
  const baseHit = multiplyAll(f.fromNumber(attack), [defenceFactor, modeMultiplier,
    f.ratio(build.simulation.coefficient, 100), ...damageFactors]);
  const factors = [elementFactor, classFactor, targetBonus, factor(f.ratio(scenario.teamBonus, 100)),
    ...weaponFactors];
  const hit = calculateFinalDamage(baseHit, {
    critChance, critMultiplier, destroyChance, destroyMultiplier, divisor, factors, hitChance
  });
  const targets = Math.min(scenario.mode === 'single' ? 1 : scenario.targets, build.simulation.targetsPerHit);
  const dps = hit * build.simulation.hitsPerSecond * targets;
  return { attack, critChance, critMultiplier: f.number(critMultiplier), hitChance, hit, targets, dps };
}

function estimateCharacterDamage(hero, build, catalog, scenario, teamEffects) {
  if (!teamEffects) {
    const members = [{ hero, build }];
    teamEffects = combatTeamEffects(members, catalog, scenario);
    teamEffects.timed = timedTeamAttributes(members, catalog);
  }
  const attributes = combatAttributes(hero, build, catalog, teamEffects, scenario);
  return estimateDamageFromAttributes(hero, build, scenario, teamEffects, attributes);
}

function estimateTeamDamage(members, catalog, scenario, treasures = [], ownedSkins = {}, statue = null,
  account = null) {
  const teamEffects = combatTeamEffects(members, catalog, scenario, ownedSkins);
  teamEffects.timed = timedTeamAttributes(members, catalog);
  if (statue) teamEffects.statue = statueAttributeTotals(statue, catalog);
  if (account) {
    const data = catalog.accountData;
    teamEffects.account = accountAttributeTotals(account, data);
    [talentAttributeTotals(account.talents || {}, catalog.talentData),
      seasonAttributeTotals(account.collections || {}, scenario.season, data),
      stoneSkillAttributeTotals(account, data, scenario)].forEach((totals) =>
      totals.forEach((value, id) => addAttribute(teamEffects.account, id, value))
    );
  }
  if (members.length && treasures.some(Boolean)) {
    const baseAttributes = treasureBaseAttributeTotals(treasures, catalog);
    teamEffects.treasures = new Map(members.map(({ hero }) =>
      [hero.id, treasureAttributesForHero(treasures, catalog, hero, baseAttributes)]
    ));
  }
  let source = null;
  let timeline = [];
  if (members.length && account?.deployed?.length) {
    source = animarchSource(members, catalog, scenario, teamEffects, account);
    timeline = animarchTimeline(account, catalog.accountData, scenario, teamEffects.account,
      source.attributes.get(11) || 0);
    const effects = animarchEffectTotals(timeline, scenario.duration);
    ['allies', 'enemies'].forEach((side) => {
      const totals = new Map(teamEffects[side]);
      effects[side].forEach((value, id) => addAttribute(totals, id, value));
      teamEffects[side] = totals;
    });
    effects.allies.forEach((value, id) => addAttribute(source.attributes, id, value));
  }
  const estimateMember = ({ hero, build }, statBonus) => {
    const attributes = combatAttributes(hero, build, catalog, teamEffects, scenario);
    if (statBonus) addAttribute(attributes, ...statBonus);
    const base = estimateDamageFromAttributes(hero, build, scenario, teamEffects, attributes);
    const interval = build.simulation.exCastInterval || 0;
    const skills = new Map();
    build.emblems.filter((id) => id !== null).forEach((id) => {
      const emblem = catalog.emblems.get(id);
      const skill = catalog.emblemSkills && catalog.emblemSkills[id];
      if (emblem.group === 43 && skill && skill.captain && emblemSkillAvailable(emblem, catalog, scenario)) {
        skills.set(emblem.skillId, skill.captain);
      }
    });
    if (!interval || !skills.size) return { hero, ...base };
    const maxStacks = Math.max(...[...skills.values()].map((skill) => skill.maxStacks));
    let dpsTime = 0;
    let hitTime = 0;
    for (let stacks = 0; stacks <= maxStacks; stacks++) {
      const start = stacks * interval;
      if (start >= scenario.duration) break;
      const end = stacks === maxStacks ? scenario.duration : Math.min(scenario.duration, start + interval);
      const bonus = [...skills.values()].reduce((sum, skill) =>
        sum + skill.damage * Math.min(stacks, skill.maxStacks), 0) || 0;
      let estimate = base;
      if (bonus !== 0) {
        const stackAttributes = new Map(attributes);
        stackAttributes.set(13, (stackAttributes.get(13) || 0) + bonus);
        estimate = estimateDamageFromAttributes(hero, build, scenario, teamEffects, stackAttributes);
      }
      dpsTime += estimate.dps * (end - start);
      hitTime += estimate.hit * (end - start);
    }
    return { hero, ...base, dps: dpsTime / scenario.duration, hit: hitTime / scenario.duration };
  };
  const results = members.map((member) => estimateMember(member));
  let animarchs = [];
  if (timeline.length) {
    // Deployed hero stars (and other sources) raise attribute 77, the Animarch damage bonus.
    const stars = members.reduce((sum, { build }) => sum + build.characterLevelIndex + 1, 0);
    const starBonus = catalog.accountData.heroStarBonus
      .find(([min, max]) => stars >= min && stars <= max)?.[2] || 0;
    const mechaBonus = starBonus + (source.attributes.get(77) || 0);
    animarchs = timeline.map((entry) => ({
      id: entry.item.id,
      name: entry.item.name,
      start: entry.start,
      source: source.hero,
      dps: animarchDamage(entry, source, scenario, teamEffects, source.attributes, mechaBonus) / scenario.duration
    }));
  }
  const dps = [...results, ...animarchs].reduce((sum, member) => sum + member.dps, 0);
  const targetCount = scenario.mode === 'single' ? 1 : scenario.targets;
  const top = results.reduce((best, result) => result.dps > (best ? best.dps : 0) ? result : best, null);
  let topDealer = null;
  if (top) {
    const member = members.find(({ hero }) => hero === top.hero);
    const priorities = statPriorityProbes
      .map(([id, amount]) => ({ id, amount, gain: estimateMember(member, [id, amount]).dps / top.dps - 1 }))
      .filter(({ gain }) => gain > 0)
      .sort((a, b) => b.gain - a.gain);
    topDealer = { hero: top.hero, priorities };
  }
  return {
    results,
    animarchs,
    topDealer,
    dps,
    potentialDamage: dps * scenario.duration,
    timeToDefeat: dps > 0 ? scenario.health * targetCount / dps : null
  };
}
