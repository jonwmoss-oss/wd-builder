// Expected normal-hit estimates based on Wittle Defender 2.0.5 battle logic.
const combatClassStats = {
  Fighter: { attack: 103, crit: 115, damage: 48, levelDamage: 138 },
  Mage: { attack: 106, crit: 116, damage: 50, levelDamage: 139 },
  Ranger: { attack: 109, crit: 117, damage: 52, levelDamage: 140 },
  Support: { attack: 112, crit: 118, damage: 54, levelDamage: 141 }
};
const combatElements = {
  Ice: { damage: 25, resistance: 26, levelDamage: 132 },
  Fire: { damage: 27, resistance: 28, levelDamage: 133 },
  Electro: { damage: 29, resistance: 30, levelDamage: 134 },
  Wind: { damage: 33, resistance: 34, levelDamage: 136 },
  Xenoscape: { damage: 59, resistance: 60, levelDamage: 137 }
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
    attributes.set(attribute, (attributes.get(attribute) || 0) + value);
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

function combatTeamEffects(members, catalog, scenario = { mode: 'single' }) {
  const allies = new Map();
  const enemies = new Map();
  const emblemAllies = new Map(members.map(({ hero }) => [hero.id, 0]));
  const inherited = new Set(catalog.progression.campInheritedAttributes);
  members.forEach(({ hero, build }) => {
    progressionEffects(build, catalog).skills.forEach(({ attributes, target }) => {
      if (target.length !== 1 || (target[0] !== 1 && target[0] !== 2)) return;
      const destination = target[0] === 1 ? allies : enemies;
      attributes.forEach(([id, value]) => {
        if (inherited.has(id)) destination.set(id, (destination.get(id) || 0) + value);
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
  return { allies, enemies, emblemAllies };
}

function activeRuneSetEffects(build, catalog) {
  const families = new Map();
  build.runes.filter(Boolean).forEach(({ id }) => {
    const rune = catalog.runes.get(id);
    const set = catalog.runeSets.get(rune.set);
    if (!families.has(set.family)) families.set(set.family, []);
    families.get(set.family).push(set);
  });
  const effects = [];
  families.forEach((sets) => {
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
  });
  return effects;
}

function runeAttributeTotals(build, catalog) {
  const attributes = new Map();
  const add = (id, value) => attributes.set(id, (attributes.get(id) || 0) + value);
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
      attributes.set(stat, (attributes.get(stat) || 0) + value)
    );
  });
  return attributes;
}

function combatAttributes(hero, build, catalog, teamEffects, scenario = { mode: 'single' }) {
  const attributes = new Map();
  function add(id, value) {
    attributes.set(id, (attributes.get(id) || 0) + value);
  }
  function addPairs(pairs) {
    pairs.forEach(([id, value]) => add(id, value));
  }

  addPairs(hero.baseStats);
  // Base critical chance from GameMember_Role; Cat Assassin has 5%, others 1%.
  add(18, hero.id === 100014 ? 500 : 100);
  const progression = progressionEffects(build, catalog);
  addPairs(progression.star.attributes);
  progression.character.levelGrowth.forEach(([id, value]) =>
    add(id, Math.floor(value * (build.characterLevel - 1) * progression.star.growth / 10000))
  );
  progression.skills.filter((skill) => skill.target.length === 0)
    .forEach((skill) => addPairs(skill.attributes));
  if (progression.weapon) addPairs(progression.weapon.attributes);
  teamEffects.allies.forEach((value, id) => add(id, value));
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

function estimateCharacterDamage(hero, build, catalog, scenario, teamEffects) {
  if (!teamEffects) {
    const members = [{ hero, build }];
    teamEffects = combatTeamEffects(members, catalog, scenario);
    teamEffects.timed = timedTeamAttributes(members, catalog);
  }
  const attributes = combatAttributes(hero, build, catalog, teamEffects, scenario);
  const value = (id) => attributes.get(id) || 0;
  const percent = (id) => value(id) / 10000;
  const classStats = combatClassStats[hero.role];
  const attackPercent = Math.max(-0.8, percent(2)) + percent(classStats.attack);
  const attack = Math.max(0, Math.floor(
    Math.max(1, value(1) + build.simulation.extraAttack) *
    Math.max(1, value(67)) *
    (1 + Math.max(-0.8, percent(129))) *
    (1 + Math.max(-0.8, percent(70))) *
    (1 + attackPercent) *
    (1 + Math.max(-0.8, percent(154)))
  ));
  const defence = scenario.defence;
  const defenceFactor = attack === 0 ? 0 : defence > attack
    ? 0.4 + 0.1 * Math.pow(1.5, -2 * (defence / attack - 1))
    : attack / (attack + defence);
  const critRating = value(42);
  const critRatingChance = critRating > 0 ? critRating / (critRating + 3 * scenario.critResistance) : 0;
  const critChance = Math.min(0.75, Math.max(0, critRatingChance + percent(18) + percent(classStats.crit)));
  const critMultiplier = Math.min(4, Math.max(1, 1.5 + percent(20) + percent(44)));
  const damageBonus = Math.max(0.1, 1 + percent(13)) *
    Math.max(0.1, 1 + percent(130)) * Math.max(0.1, 1 + percent(157)) *
    (1 + Math.max(-0.8, percent(162)));
  const element = combatElements[hero.element];
  const elementPercent = (id) => Math.max(-0.8, percent(id));
  let elementBonus = element ? elementPercent(element.damage) : 0;
  let levelElementBonus = element ? elementPercent(element.levelDamage) : 0;
  if (hero.element === 'Xenoscape') {
    elementBonus += Math.max(...[25, 27, 29, 31, 33].map(elementPercent));
    levelElementBonus += Math.max(...[132, 133, 134, 135, 136].map(elementPercent));
  }
  const enemyResistance = element ? Math.min(0.8, (teamEffects.enemies.get(element.resistance) || 0) / 10000) : 0;
  const elementFactor = (1 + elementBonus) * Math.max(0.4, 1 - enemyResistance) * (1 + levelElementBonus);
  const classFactor = (1 + percent(classStats.damage)) * (1 + Math.max(-0.8, percent(classStats.levelDamage)));
  const hit = attack * defenceFactor * build.simulation.coefficient / 100 * damageBonus *
    elementFactor * classFactor * (1 + critChance * (critMultiplier - 1));
  const targets = Math.min(scenario.mode === 'single' ? 1 : scenario.targets, build.simulation.targetsPerHit);
  const modeMultiplier = scenario.mode === 'pvp' ? scenario.pvpMultiplier : 1;
  const dps = hit * build.simulation.hitsPerSecond * targets *
    (1 + scenario.teamBonus / 100) * modeMultiplier;
  return { attack, critChance, critMultiplier, hit, targets, dps };
}

function estimateTeamDamage(members, catalog, scenario) {
  const teamEffects = combatTeamEffects(members, catalog, scenario);
  teamEffects.timed = timedTeamAttributes(members, catalog);
  const results = members.map(({ hero, build }) => {
    const base = estimateCharacterDamage(hero, build, catalog, scenario, teamEffects);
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
        sum + skill.damage * Math.min(stacks, skill.maxStacks), 0);
      const effects = { ...teamEffects, captainBonus: new Map([[hero.id, bonus]]) };
      const estimate = estimateCharacterDamage(hero, build, catalog, scenario, effects);
      dpsTime += estimate.dps * (end - start);
      hitTime += estimate.hit * (end - start);
    }
    return { hero, ...base, dps: dpsTime / scenario.duration, hit: hitTime / scenario.duration };
  });
  const dps = results.reduce((sum, member) => sum + member.dps, 0);
  const targetCount = scenario.mode === 'single' ? 1 : scenario.targets;
  return {
    results,
    dps,
    potentialDamage: dps * scenario.duration,
    timeToDefeat: dps > 0 ? scenario.health * targetCount / dps : null
  };
}
