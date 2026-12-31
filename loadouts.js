function createTeamLoadout(team, builds, activeSlot, treasures = Array(12).fill(null), ownedSkins = {}, statue = null,
  account = null) {
  return JSON.parse(JSON.stringify({
    version: 1,
    slots: team.map((id) => id === null ? null : builds.get(id)),
    activeSlot,
    treasures,
    ownedSkins,
    statue,
    account
  }));
}

function emptyAccount() {
  return { collections: {}, animarchs: {}, arrayLevel: 0, stones: {}, deployed: [], equippedStones: [], talents: {} };
}

function isValidAccount(account, data, talents) {
  const integer = (value, min, max) => Number.isInteger(value) && value >= min && value <= max;
  const every = (owned, items, valid) => owned && typeof owned === 'object' && !Array.isArray(owned) &&
    Object.entries(owned).every(([id, selection]) => {
      const item = items.find((entry) => String(entry.id) === id);
      return item && valid(selection, item);
    });
  const picked = (ids, owned, max) => ids === undefined || (Array.isArray(ids) && ids.length <= max &&
    new Set(ids).size === ids.length && ids.every((id) => Number.isInteger(id) && Object.hasOwn(owned, id)));
  return Boolean(account && data && integer(account.arrayLevel, 0, data.arrayLevels.length) &&
    every(account.collections, data.collections, (selection, item) => selection &&
      integer(selection.star, 0, item.stars.length - 1) &&
      integer(selection.level, 0, item.levels.length - 1) &&
      integer(selection.stacks, 0, item.levels[selection.level][2])) &&
    every(account.animarchs, data.animarchs, (selection, item) => selection &&
      integer(selection.star, 1, item.stars.length) &&
      integer(selection.level, 1, item.stars[selection.star - 1][1]) &&
      (selection.skills === undefined || (Array.isArray(selection.skills) &&
        selection.skills.length <= item.skillStars.length &&
        selection.skills.every((level, index) => level === null ||
          integer(level, 1, item.skillStars[index].length))))) &&
    every(account.stones, data.stones, (level, item) => integer(level, 1, item.levels.length)) &&
    picked(account.deployed, account.animarchs, 3) && picked(account.equippedStones, account.stones, 4) &&
    (account.talents === undefined ||
      (Array.isArray(talents) && every(account.talents, talents,
        (level, item) => integer(level, 1, item.maxLevel)))));
}

function isValidTeamLoadout(loadout, catalog) {
  const integer = (value, min, max) => Number.isInteger(value) && value >= min && value <= max;
  const number = (value, min, max) => typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max;
  if (!loadout || loadout.version !== 1 || !Array.isArray(loadout.slots) || loadout.slots.length !== 5 ||
      !integer(loadout.activeSlot, 0, 4)) return false;
  if (loadout.treasures !== undefined) {
    if (!Array.isArray(loadout.treasures) || loadout.treasures.length !== 12) return false;
    const treasureIds = new Set();
    if (!loadout.treasures.every((selection) => {
      if (selection === null) return true;
      if (!selection || !catalog.treasures || !catalog.treasures.has(selection.id) ||
          !integer(selection.quality, 1, 15) || treasureIds.has(selection.id)) return false;
      treasureIds.add(selection.id);
      return true;
    })) return false;
  }
  if (loadout.ownedSkins !== undefined) {
    if (!loadout.ownedSkins || typeof loadout.ownedSkins !== 'object' || Array.isArray(loadout.ownedSkins)) return false;
    if (!Object.entries(loadout.ownedSkins).every(([id, star]) => {
      const skin = catalog.skins && catalog.skins.get(Number(id));
      return String(Number(id)) === id && skin && integer(star, 1, skin.maxStar);
    })) return false;
  }
  if (loadout.statue !== undefined && loadout.statue !== null) {
    const statue = loadout.statue;
    if (!statue || !catalog.statueLevels.some((entry) => entry.level === statue.level) ||
        !Array.isArray(statue.entries) || statue.entries.length !== 5 ||
        !statue.entries.every((entry) => {
          if (entry === null) return true;
          if (!entry || !integer(entry.id, 1, 1000000) || !integer(entry.quality, 1, 10)) return false;
          const option = catalog.statueAttributes.find((item) => item.id === entry.id && item.quality === entry.quality);
          return option && integer(entry.value, 0, option.maximum);
        })) return false;
  }
  if (loadout.account !== undefined && loadout.account !== null &&
      !isValidAccount(loadout.account, catalog.accountData, catalog.talentData)) return false;
  const seen = new Set();
  return loadout.slots.every((build) => {
    if (build === null) return true;
    if (!build || !catalog.characters.has(build.characterId) || seen.has(build.characterId)) return false;
    seen.add(build.characterId);
    if (build.sigils !== undefined) {
      if (!build.sigils || typeof build.sigils !== 'object' || Array.isArray(build.sigils) ||
          !Object.entries(build.sigils).every(([id, level]) => {
            const node = catalog.sigils && catalog.sigils.get(Number(id));
            return String(Number(id)) === id && node && node.hero === build.characterId &&
              integer(level, 1, node.levels.length);
          })) return false;
    }
    if (build.skinId !== undefined && build.skinId !== null) {
      const skin = catalog.skins && catalog.skins.get(build.skinId);
      if (!skin || skin.hero !== build.characterId || !loadout.ownedSkins ||
          !Object.hasOwn(loadout.ownedSkins, build.skinId)) return false;
    }
    const progression = catalog.progression[build.characterId];
    if (!progression || !integer(build.characterLevelIndex, 0, progression.stars.length - 1) ||
        (build.characterLevel !== undefined && !integer(build.characterLevel, 1, 200)) ||
        !integer(build.weaponUpgrade, 0, progression.weapon ? progression.weapon.levels.length : 0) ||
        !integer(build.weaponStarIndex, 0, progression.weapon ? progression.weapon.stars.length : 0)) return false;
    if (!build.gear || !build.curios || !Array.isArray(build.runes) || build.runes.length !== 6 ||
        !Array.isArray(build.emblems) || build.emblems.length !== 5 || !build.simulation) return false;
    if (!catalog.slots.every(({ id }) => {
      const selected = build.gear[id];
      if (selected === null) return true;
      const item = selected && catalog.gear.get(selected.id);
      return item && item.slot === id && integer(selected.level, 1, catalog.maxGearLevel) &&
        integer(selected.refineLevel, 0, catalog.maxRefine) && Array.isArray(selected.refinements) &&
        selected.refinements.length === item.purifyCount &&
        selected.refinements.every((refinement) => refinement === null || item.purifyPool.includes(refinement));
    })) return false;
    if (!catalog.curioSlots.every(({ id }) => {
      const selected = build.curios[id];
      if (selected === null) return true;
      const item = selected && catalog.curios.get(selected.id);
      return item && item.slot === id && Array.isArray(selected.skills) && selected.skills.length === item.skillCount &&
        selected.skills.every((skill) => skill === null || catalog.curioSkillsFor(item).some((entry) => entry.id === skill));
    })) return false;
    if (!build.runes.every((selected, index) => {
      if (selected === null) return true;
      const rune = selected && catalog.runes.get(selected.id);
      const stats = rune && catalog.runeStats.get(rune.statTable);
      return rune && rune.slot === index + 1 && stats && integer(selected.level, 0, catalog.runeMaxLevel[rune.quality]) &&
        stats.base.some(([id]) => id === selected.statId) &&
        (selected.substats === undefined || (Array.isArray(selected.substats) &&
          selected.substats.length <= runeSubstatLimit(rune.statTable) &&
          selected.substats.every((stat) => stat === null || (stat && runeSubstatIds.includes(stat.id) &&
            number(stat.value, 0, 1000000000))) &&
          new Set(selected.substats.filter(Boolean).map((stat) => stat.id)).size === selected.substats.filter(Boolean).length));
    })) return false;
    return build.emblems.every((id) => id === null || catalog.emblems.has(id)) &&
      number(build.simulation.coefficient, 0, 100000) &&
      number(build.simulation.hitsPerSecond, 0, 1000) &&
      number(build.simulation.targetsPerHit, 0, 100) &&
      number(build.simulation.extraAttack, 0, 1000000000) &&
      ['mainUptime', 'weaponUptime', 'healUptime', 'dodgeUptime'].every((key) =>
        build.simulation[key] === undefined || number(build.simulation[key], 0, 100)) &&
      (build.simulation.emblemKillStacks === undefined || number(build.simulation.emblemKillStacks, 0, 99)) &&
      (build.simulation.exCastInterval === undefined || number(build.simulation.exCastInterval, 0, 3600)) &&
      (build.simulation.attackType === undefined || ['normal', 'weapon'].includes(build.simulation.attackType)) &&
      (build.simulation.projectileElement === undefined ||
        ['hero', 'none', 'Ice', 'Fire', 'Electro', 'Arcane', 'Wind', 'Xenoscape'].includes(build.simulation.projectileElement)) &&
      (build.simulation.specialElement === undefined ||
        ['none', 'pierce', 'explosion', 'ricochet'].includes(build.simulation.specialElement)) &&
      (build.simulation.projectileCritBonus === undefined || number(build.simulation.projectileCritBonus, -100, 100)) &&
      (build.simulation.guaranteedHit === undefined || typeof build.simulation.guaranteedHit === 'boolean');
  });
}
