const ipaSource = {
  name: 'Wittle Defender 2.0.5 IPA',
  tableCount: 678
};

const characterLevelLadder = ['Base', '1★', '2★', '3★', '4★', '5★', '1☾', '2☾', '3☾', '4☾', '5☾', '1◆', '2◆', '3◆', '4◆', '5◆', 'Sublime'];
const weaponStarLadder = characterLevelLadder.slice(0, 11);
const progressionAttributeNames = {
  70: 'Total ATK', 71: 'Total HP', 128: 'EX-Weapon DMG',
  151: 'EX-Weapon Recharge SPD', 162: 'Main Skill, Talent, Passive DMG', 163: 'Final Healing Bonus'
};
const gearById = new Map(equipmentData.gear.map((item) => [item.id, item]));
const refinementById = new Map(equipmentData.refinements.map((item) => [item.id, item]));
const curiosById = new Map(equipmentData.curios.map((item) => [item.id, item]));
const curioSkillsById = new Map(equipmentData.curioSkills.map((skill) => [skill.id, skill]));
const runeSetsById = new Map(gameData.runeSets.map((set) => [set.id, set]));
const runesById = new Map(gameData.runes.map((rune) => [rune.id, rune]));
const runeStatsById = new Map(gameData.runeStats.map((stats) => [stats.id, stats]));
const emblemsById = new Map(gameData.emblems.map((emblem) => [emblem.id, emblem]));
const emblemGroups = [...new Map(gameData.emblems.map((emblem) => [
  emblem.group, { id: emblem.group, name: emblem.name }
])).values()].sort((a, b) => a.name.localeCompare(b.name));

function createBuild(characterId) {
  const progression = progressionData.characters[characterId];
  return {
    characterId,
    characterLevel: 1,
    characterLevelIndex: Math.min(5, progression.stars.length - 1),
    weaponUpgrade: progression.weapon ? 42 : 0,
    weaponStarIndex: progression.weapon ? 2 : 0,
    gear: Object.fromEntries(equipmentData.slots.map((slot) => [slot.id, null])),
    curios: Object.fromEntries(equipmentData.curioSlots.map((slot) => [slot.id, null])),
    runes: Array(6).fill(null),
    emblems: Array(5).fill(null),
    simulation: { coefficient: 100, hitsPerSecond: 1, targetsPerHit: 1, extraAttack: 0,
      mainUptime: 0, weaponUptime: 0, healUptime: 0, dodgeUptime: 0, emblemKillStacks: 0, exCastInterval: 0 }
  };
}

const team = [100034, null, null, null, null];
const builds = new Map([[team[0], createBuild(team[0])]]);
let activeSlot = 0;
let state = builds.get(team[0]);
const scenario = {
  mode: 'single',
  duration: 60,
  defence: 100,
  health: 100000,
  critResistance: 100,
  targets: 5,
  pvpTargets: 1,
  pvpMultiplier: 1,
  teamBonus: 0,
  emblemMode: 'auto',
  shieldUptime: 0
};
const combatCatalog = {
  gear: gearById,
  refinements: refinementById,
  curios: curiosById,
  curioSkills: curioSkillsById,
  runes: runesById,
  runeStats: runeStatsById,
  runeSets: runeSetsById,
  emblems: emblemsById,
  emblemSkills: emblemData,
  attributes: gameData.attributes,
  links: teamLinks,
  progression: progressionData
};

const characterStarSelect = document.getElementById('characterStarSelect');
const weaponStarSelect = document.getElementById('weaponStarSelect');
const gearSlotGrid = document.getElementById('gearSlotGrid');
const curioGrid = document.getElementById('curioGrid');
const runeGrid = document.getElementById('runeGrid');
const emblemGrid = document.getElementById('emblemGrid');
const summaryList = document.getElementById('summaryList');
const notesPanel = document.getElementById('notesPanel');
const weaponUpgradeInput = document.getElementById('weaponUpgradeInput');

function progressionEntry(container, title, description) {
  const entry = document.createElement('li');
  entry.className = 'progression-entry';
  if (title) {
    const heading = document.createElement('strong');
    heading.textContent = title;
    entry.appendChild(heading);
  }
  const detail = document.createElement('p');
  detail.textContent = description;
  entry.appendChild(detail);
  container.appendChild(entry);
}

function appendProgressionSkills(container, entries, ascendEffectsStack = false) {
  consolidateProgressionSkills(entries, progressionData.skills).forEach((group) => {
    if (group.attributes) {
      const target = ['Self', 'Allies', 'Enemies'][group.target];
      const heading = `${group.name || 'Bonuses'} · ${target}${group.deployed ? ' (active when deployed)' : ''}`;
      const values = [...group.attributes].map(([id, value]) => formatAttribute(id, value)).join(' · ');
      progressionEntry(container, heading, values);
      return;
    }
    const descriptions = group.descriptions.map(({ text, count }) =>
      count > 1 ? `${text} (${count} unlocks; total not specified)` : text
    );
    if (descriptions.length > 1 && !(ascendEffectsStack && group.name === 'Ascend')) {
      descriptions.push('Multiple effects; stacking is not verified.');
    }
    progressionEntry(container, group.name, descriptions.join('\n\n'));
  });
}

function renderProgression() {
  const data = progressionData.characters[state.characterId];
  const character = characterProgression(data, state.characterLevelIndex);
  characterStarSelect.innerHTML = '';
  addOptions(characterStarSelect, data.stars.map((_, index) => [index, characterLevelLadder[index]]), state.characterLevelIndex);
  const characterModifiers = document.getElementById('characterModifiers');
  characterModifiers.innerHTML = '';
  progressionEntry(characterModifiers, 'Current star attributes', character.star.attributes.map(([id, value]) => formatAttribute(id, value)).join(' · ') || 'None');
  progressionEntry(characterModifiers, 'Character level growth coefficient', `×${character.star.growth / 10000}`);
  appendProgressionSkills(characterModifiers, character.skills, true);

  const weapon = data.weapon;
  const upgradeModifiers = document.getElementById('weaponUpgradeModifiers');
  const starModifiers = document.getElementById('weaponStarModifiers');
  document.getElementById('weaponName').textContent = weapon ? weapon.name : 'No weapon progression data for this character.';
  weaponUpgradeInput.disabled = !weapon;
  weaponStarSelect.disabled = !weapon;
  weaponUpgradeInput.value = String(state.weaponUpgrade);
  upgradeModifiers.innerHTML = '';
  starModifiers.innerHTML = '';
  weaponStarSelect.innerHTML = '';
  addOptions(weaponStarSelect, (weapon ? weaponStarLadder.slice(0, weapon.stars.length + 1) : ['Unavailable']).map((label, index) => [index, label]), state.weaponStarIndex);
  if (!weapon) return;

  const progress = weaponProgression(weapon, state.weaponUpgrade, state.weaponStarIndex);
  progressionEntry(upgradeModifiers, 'Cumulative weapon attributes', progress.attributes.map(([id, value]) => formatAttribute(id, value)).join(' · ') || 'None');
  appendProgressionSkills(upgradeModifiers, progress.levelSkills);
  if (state.weaponUpgrade === 0) {
    progressionEntry(starModifiers, 'Weapon inactive', 'Weapon star effects require a weapon upgrade level above 0.');
  } else if (!progress.starSkills.length) {
    progressionEntry(starModifiers, 'Weapon star effects', 'None unlocked.');
  } else {
    appendProgressionSkills(starModifiers, progress.starSkills);
  }
}

function renderGearSlots() {
  gearSlotGrid.innerHTML = '';
  equipmentData.slots.forEach((slot) => {
    const card = document.createElement('div');
    card.className = 'slot-card equipment-card';
    const heading = document.createElement('h3');
    heading.textContent = slot.name;
    const selection = state.gear[slot.id];
    const item = selection && gearById.get(selection.id);
    const itemSelect = document.createElement('select');
    const options = equipmentData.gear.filter((gear) => gear.slot === slot.id);
    addOptions(itemSelect, [['', 'Empty'], ...options.map((gear) => [
      gear.id, `${gear.name} (${equipmentData.quality[gear.quality]})`
    ])], item ? item.id : '');
    itemSelect.addEventListener('change', () => {
      const selectedItem = gearById.get(Number(itemSelect.value));
      state.gear[slot.id] = selectedItem ? {
        id: selectedItem.id,
        level: selection ? selection.level : 1,
        refineLevel: selection ? selection.refineLevel : 0,
        refinements: Array(selectedItem.purifyCount).fill(null)
      } : null;
      render();
    });
    card.append(heading, labeledField('Item', itemSelect));

    if (item) {
      const level = numberField(selection.level, 1, equipmentData.maxLevel, (value) => {
        selection.level = value;
      });
      card.append(labeledField('Gear level', level));
      const base = document.createElement('p');
      base.className = 'equipment-stats';
      base.textContent = `Base: ${item.base.map(([id, value]) => {
        const growth = item.growth.find(([stat]) => stat === id);
        return formatAttribute(id, value + (growth ? growth[1] : 0) * (selection.level - 1));
      }).join(' · ')}`;
      card.appendChild(base);

      const refineLevel = numberField(selection.refineLevel, 0, equipmentData.maxRefine, (value) => {
        selection.refineLevel = value;
      });
      card.append(labeledField('Purification level', refineLevel));
      selection.refinements.forEach((id, index) => {
        const select = document.createElement('select');
        const refinements = item.purifyPool.map((refineId) => refinementById.get(refineId));
        addOptions(select, [['', 'Empty'], ...refinements.map((refine) => [
          refine.id, `${formatAttribute(refine.stat, refine.base + refine.growth * selection.refineLevel)} (#${refine.id})`
        ])], id === null ? '' : id);
        select.addEventListener('change', () => {
          selection.refinements[index] = select.value ? Number(select.value) : null;
          render();
        });
        card.append(labeledField(`Purification stat ${index + 1}`, select));
      });
    }
    gearSlotGrid.appendChild(card);
  });
}

function renderCurioGrid() {
  curioGrid.innerHTML = '';
  equipmentData.curioSlots.forEach((slot) => {
    const card = document.createElement('div');
    card.className = 'slot-card equipment-card';
    const heading = document.createElement('h3');
    heading.textContent = slot.name;
    const selection = state.curios[slot.id];
    const curio = selection && curiosById.get(selection.id);
    const itemSelect = document.createElement('select');
    const options = equipmentData.curios.filter((item) => item.slot === slot.id);
    addOptions(itemSelect, [['', 'Empty'], ...options.map((item) => [item.id, item.name])], curio ? curio.id : '');
    itemSelect.addEventListener('change', () => {
      const selectedItem = curiosById.get(Number(itemSelect.value));
      state.curios[slot.id] = selectedItem ? {
        id: selectedItem.id, skills: Array(selectedItem.skillCount).fill(null)
      } : null;
      render();
    });
    card.append(heading, labeledField('Curio', itemSelect));
    if (curio) {
      const base = document.createElement('p');
      base.className = 'equipment-stats';
      base.textContent = `Base: ${curio.attributes.map(([id, value]) => formatAttribute(id, value)).join(' · ')}`;
      card.appendChild(base);
      const options = getCurioSkills(curio);
      selection.skills.forEach((id, index) => {
        const select = document.createElement('select');
        addOptions(select, [['', 'Empty'], ...options.map((skill) => [
          skill.id, `${skill.name} (${equipmentData.curioQuality[skill.quality]})`
        ])], id === null ? '' : id);
        select.addEventListener('change', () => {
          selection.skills[index] = select.value ? Number(select.value) : null;
          render();
        });
        card.append(labeledField(`Skill ${index + 1}`, select));
        if (id !== null) {
          const skill = curioSkillsById.get(id);
          const details = document.createElement('p');
          details.className = 'equipment-stats';
          details.textContent = `${skill.effect.replace('{0}', String(skill.value))}. Maximum 1 stack.`;
          card.appendChild(details);
        }
      });
    }
    curioGrid.appendChild(card);
  });
}

function getCurioSkills(curio) {
  const skills = equipmentData.curioSkills.filter((skill) => curio.pools.includes(skill.pool));
  return [...new Map(skills.map((skill) => [skill.skillId, skill])).values()]
    .sort((a, b) => a.name.localeCompare(b.name) || a.quality - b.quality);
}

function labeledField(text, control) {
  const label = document.createElement('label');
  label.textContent = text;
  label.appendChild(control);
  return label;
}

function numberField(value, min, max, onChange) {
  const input = document.createElement('input');
  input.type = 'number';
  input.min = String(min);
  input.max = String(max);
  input.step = '1';
  input.value = String(value);
  input.addEventListener('change', () => {
    if (input.value === '' || !input.validity.valid) {
      input.reportValidity();
      input.value = String(value);
      return;
    }
    onChange(Number(input.value));
    render();
  });
  return input;
}

function addOptions(select, options, selected) {
  options.forEach(([value, label]) => {
    const option = document.createElement('option');
    option.value = String(value);
    option.textContent = label;
    option.selected = String(value) === String(selected);
    select.appendChild(option);
  });
}

function formatAttribute(id, value) {
  const attribute = gameData.attributes[id] || (progressionAttributeNames[id] && { name: progressionAttributeNames[id], percent: true });
  if (!attribute) return `Attribute #${id}: ${value}`;
  return `${attribute.name}: ${value >= 0 ? '+' : ''}${attribute.percent ? value / 100 : value}${attribute.percent ? '%' : ''}`;
}

function renderCharacter() {
  const select = document.getElementById('heroSelect');
  const hero = state && gameData.characters.find((character) => character.id === state.characterId);
  select.innerHTML = '';
  addOptions(select, [['', 'Empty'], ...gameData.characters.map((character) => [character.id, character.name])], hero ? hero.id : '');
  [...select.options].forEach((option) => {
    if (option.value && team.some((id, index) => index !== activeSlot && id === Number(option.value))) {
      option.disabled = true;
      option.textContent += ' (in team)';
    }
  });
  document.getElementById('heroName').textContent = hero ? hero.name : 'Empty slot';
  document.getElementById('heroPortrait').textContent = hero ? hero.name.charAt(0) : '+';
  document.getElementById('heroDetails').textContent = hero
    ? `${hero.element} · ${hero.role} · Base table values: ${hero.baseStats.map(([id, value]) => formatAttribute(id, value)).join(', ')}`
    : 'Select a character to edit this slot.';
}

function finishSimulationEdit() {
  const active = document.activeElement;
  if (active && active.matches('[data-simulation-character] input')) active.blur();
}

function renderTeam() {
  const grid = document.getElementById('teamGrid');
  team.forEach((id, index) => {
    const hero = gameData.characters.find((character) => character.id === id);
    let button = grid.children[index];
    if (!button) {
      button = document.createElement('button');
      button.type = 'button';
      button.className = 'team-slot';
      const label = document.createElement('small');
      label.textContent = `Slot ${index + 1}`;
      const name = document.createElement('strong');
      button.append(label, name);
      button.addEventListener('click', () => {
        finishSimulationEdit();
        activeSlot = index;
        state = builds.get(team[index]) || null;
        render();
      });
      grid.appendChild(button);
    }
    button.setAttribute('aria-pressed', String(index === activeSlot));
    button.querySelector('strong').textContent = hero ? hero.name : 'Empty';
  });

  const links = document.getElementById('teamLinks');
  links.innerHTML = '';
  const available = teamLinks.filter((link) => link.owners.some((id) => team.includes(id)));
  if (!available.length) {
    links.textContent = 'No character links available for this team.';
    return;
  }
  available.forEach((link) => {
    const missing = link.heroes.filter((id) => !team.includes(id));
    const card = document.createElement('div');
    card.className = 'team-link';
    const title = document.createElement('strong');
    title.textContent = `${missing.length ? 'Missing partner' : 'Unlocked'}: ${link.name}`;
    const requirements = document.createElement('p');
    requirements.textContent = `${link.heroes.map((id) => gameData.characters.find((hero) => hero.id === id).name).join(' + ')} · Skill #${link.skill}`;
    const effect = document.createElement('p');
    effect.textContent = link.effect;
    card.append(title, requirements);
    if (missing.length) {
      const needed = document.createElement('p');
      needed.textContent = `Need: ${missing.map((id) => gameData.characters.find((hero) => hero.id === id).name).join(', ')}`;
      card.appendChild(needed);
    }
    card.appendChild(effect);
    links.appendChild(card);
  });
}

const loadoutStorageKey = 'wittle-defender-team-loadouts-v1';
const loadoutCatalog = {
  characters: new Set(gameData.characters.map((hero) => hero.id)),
  progression: progressionData.characters,
  slots: equipmentData.slots,
  curioSlots: equipmentData.curioSlots,
  gear: gearById,
  curios: curiosById,
  curioSkillsFor: getCurioSkills,
  runes: runesById,
  runeStats: runeStatsById,
  emblems: emblemsById,
  runeMaxLevel: gameData.runeMaxLevel,
  maxGearLevel: equipmentData.maxLevel,
  maxRefine: equipmentData.maxRefine
};

function readLoadouts() {
  const saved = localStorage.getItem(loadoutStorageKey);
  if (saved === null) return [];
  const entries = JSON.parse(saved);
  if (!Array.isArray(entries) || entries.some((entry) =>
    !entry || typeof entry.name !== 'string' || !entry.name.trim() || !entry.loadout ||
    typeof entry.loadout !== 'object'
  ) || new Set(entries.map((entry) => entry.name)).size !== entries.length) {
    throw new Error('Saved loadout data is invalid.');
  }
  return entries;
}

function refreshLoadouts(selectedName = '') {
  const entries = readLoadouts();
  const select = document.getElementById('loadoutSelect');
  select.innerHTML = '';
  addOptions(select, [['', 'Choose a saved team'], ...entries.map((entry) => [entry.name, entry.name])], selectedName);
  document.getElementById('loadLoadout').disabled = !select.value;
  document.getElementById('deleteLoadout').disabled = !select.value;
}

function setLoadoutStatus(message, isError = false) {
  const status = document.getElementById('loadoutStatus');
  status.textContent = message;
  status.classList.toggle('loadout-error', isError);
}

function reportLoadoutError(action, error) {
  setLoadoutStatus(`${action}: ${error instanceof Error ? error.message : String(error)}`, true);
}

function initLoadouts() {
  const nameInput = document.getElementById('loadoutName');
  const select = document.getElementById('loadoutSelect');
  try {
    refreshLoadouts();
  } catch (error) {
    document.getElementById('loadLoadout').disabled = true;
    document.getElementById('deleteLoadout').disabled = true;
    reportLoadoutError('Could not read saved loadouts', error);
  }

  select.addEventListener('change', () => {
    document.getElementById('loadLoadout').disabled = !select.value;
    document.getElementById('deleteLoadout').disabled = !select.value;
    if (select.value) nameInput.value = select.value;
    setLoadoutStatus('');
  });
  document.getElementById('saveLoadout').addEventListener('click', () => {
    const name = nameInput.value.trim();
    if (!name) {
      setLoadoutStatus('Enter a loadout name before saving.', true);
      nameInput.focus();
      return;
    }
    try {
      const entries = readLoadouts();
      const loadout = createTeamLoadout(team, builds, activeSlot);
      if (!isValidTeamLoadout(loadout, loadoutCatalog)) throw new Error('The current team contains invalid build data.');
      const index = entries.findIndex((entry) => entry.name === name);
      if (index < 0) entries.push({ name, loadout });
      else entries[index] = { name, loadout };
      localStorage.setItem(loadoutStorageKey, JSON.stringify(entries));
      nameInput.value = name;
      refreshLoadouts(name);
      setLoadoutStatus(`Saved "${name}".`);
    } catch (error) {
      reportLoadoutError('Could not save team', error);
    }
  });
  document.getElementById('loadLoadout').addEventListener('click', () => {
    try {
      const entry = readLoadouts().find((item) => item.name === select.value);
      if (!entry) throw new Error('That loadout is no longer available.');
      if (!isValidTeamLoadout(entry.loadout, loadoutCatalog)) throw new Error('This loadout is invalid or incompatible with this version.');
      if (!window.confirm(`Load "${entry.name}" and replace the current team and its character builds?`)) return;
      finishSimulationEdit();
      entry.loadout.slots.forEach((build, index) => {
        team[index] = build ? build.characterId : null;
        if (build) {
          if (build.characterLevel === undefined) build.characterLevel = 1;
          builds.set(build.characterId, build);
        }
      });
      activeSlot = entry.loadout.activeSlot;
      state = builds.get(team[activeSlot]) || null;
      render();
      setLoadoutStatus(`Loaded "${entry.name}".`);
    } catch (error) {
      reportLoadoutError('Could not load team', error);
    }
  });
  document.getElementById('deleteLoadout').addEventListener('click', () => {
    try {
      const entries = readLoadouts();
      const index = entries.findIndex((entry) => entry.name === select.value);
      if (index < 0) throw new Error('That loadout is no longer available.');
      const name = entries[index].name;
      if (!window.confirm(`Delete saved team "${name}"?`)) return;
      entries.splice(index, 1);
      localStorage.setItem(loadoutStorageKey, JSON.stringify(entries));
      refreshLoadouts();
      setLoadoutStatus(`Deleted "${name}".`);
    } catch (error) {
      reportLoadoutError('Could not delete team', error);
    }
  });
}

function renderDamageSimulation() {
  document.getElementById('simulationTargetsLabel').hidden = scenario.mode !== 'waves';
  document.getElementById('simulationPvpTargetsLabel').hidden = scenario.mode !== 'pvp';
  document.getElementById('simulationPvpLabel').hidden = scenario.mode !== 'pvp';
  document.getElementById('simulationEmblemMode').value = scenario.emblemMode;
  if (state) {
    document.getElementById('simulationCoefficient').value = state.simulation.coefficient;
    document.getElementById('simulationHits').value = state.simulation.hitsPerSecond;
    document.getElementById('simulationTargetsPerHit').value = state.simulation.targetsPerHit;
    document.getElementById('simulationExtraAttack').value = state.simulation.extraAttack;
    document.getElementById('simulationEmblemStacks').value = state.simulation.emblemKillStacks ?? 0;
    document.getElementById('simulationExCastInterval').value = state.simulation.exCastInterval ?? 0;
    ['main', 'weapon', 'heal', 'dodge'].forEach((key) => {
      document.getElementById(`simulation${key[0].toUpperCase()}${key.slice(1)}Uptime`).value =
        state.simulation[`${key}Uptime`] ?? 0;
    });
  }
  const container = document.getElementById('teamDamageResults');
  container.innerHTML = '';
  const members = team.filter((id) => id !== null).map((id) => ({
    hero: gameData.characters.find((character) => character.id === id),
    build: builds.get(id)
  }));
  if (!members.length) {
    container.textContent = 'Add a character to estimate damage.';
    return;
  }
  const estimate = estimateTeamDamage(members, combatCatalog, {
    ...scenario,
    targets: scenario.mode === 'pvp' ? scenario.pvpTargets : scenario.targets
  });
  const format = (number) => number.toLocaleString(undefined, { maximumFractionDigits: 2 });
  const rows = [
    ['Team estimated DPS', format(estimate.dps)],
    [`Potential damage over ${scenario.duration}s`, format(estimate.potentialDamage)],
    ['Time to defeat all targets (idealized)', estimate.timeToDefeat === null ? 'Not achievable' : `${format(estimate.timeToDefeat)}s`],
    ...estimate.results.map((result) => [
      result.hero.name,
      `${format(result.dps)} DPS · ATK ${format(result.attack)} · ${format(result.critChance * 100)}% crit · ${format(result.targets)} targets/hit`
    ])
  ];
  const list = document.createElement('div');
  list.className = 'simulation-results';
  rows.forEach(([label, amount]) => {
    const row = document.createElement('div');
    row.className = 'simulation-row';
    const name = document.createElement('span');
    const result = document.createElement('strong');
    name.textContent = label;
    result.textContent = amount;
    row.append(name, result);
    list.appendChild(row);
  });
  container.appendChild(list);
}

function bindDamageSimulation() {
  const mode = document.getElementById('simulationMode');
  mode.addEventListener('change', () => {
    scenario.mode = mode.value;
    render();
  });
  const emblemMode = document.getElementById('simulationEmblemMode');
  emblemMode.addEventListener('change', () => {
    scenario.emblemMode = emblemMode.value;
    render();
  });
  const fields = [
    ['simulationDuration', 'duration', false],
    ['simulationDefence', 'defence', false],
    ['simulationHealth', 'health', false],
    ['simulationCritResistance', 'critResistance', false],
    ['simulationTargets', 'targets', false],
    ['simulationPvpTargets', 'pvpTargets', false],
    ['simulationPvpMultiplier', 'pvpMultiplier', false],
    ['simulationTeamBonus', 'teamBonus', false],
    ['simulationShieldUptime', 'shieldUptime', false],
    ['simulationCoefficient', 'coefficient', true],
    ['simulationHits', 'hitsPerSecond', true],
    ['simulationTargetsPerHit', 'targetsPerHit', true],
    ['simulationExtraAttack', 'extraAttack', true],
    ['simulationMainUptime', 'mainUptime', true],
    ['simulationWeaponUptime', 'weaponUptime', true],
    ['simulationHealUptime', 'healUptime', true],
    ['simulationDodgeUptime', 'dodgeUptime', true],
    ['simulationEmblemStacks', 'emblemKillStacks', true],
    ['simulationExCastInterval', 'exCastInterval', true]
  ];
  fields.forEach(([id, key, perCharacter]) => {
    const input = document.getElementById(id);
    input.addEventListener('change', () => {
      const target = perCharacter ? state.simulation : scenario;
      if (input.value === '' || !input.validity.valid) {
        input.reportValidity();
        input.value = String(target[key] ?? 0);
        return;
      }
      target[key] = Number(input.value);
      render();
    });
  });
}

function renderRuneGrid() {
  if (!runeGrid) return;
  runeGrid.innerHTML = '';

  state.runes.forEach((selection, index) => {
    const card = document.createElement('div');
    card.className = 'slot-card';
    const label = document.createElement('label');
    label.textContent = `Rune slot ${index + 1}`;
    const rune = selection && runesById.get(selection.id);
    const setSelect = document.createElement('select');
    setSelect.setAttribute('aria-label', `Rune slot ${index + 1} set`);
    const availableRunes = gameData.runes.filter((item) => item.slot === index + 1);
    const availableSets = gameData.runeSets
      .filter((set) => availableRunes.some((item) => item.set === set.id))
      .sort((a, b) => a.name.localeCompare(b.name));
    addOptions(setSelect, [['', 'Empty'], ...availableSets.map((set) => [set.id, set.name])], rune ? rune.set : '');
    setSelect.addEventListener('change', () => {
      const selectedRune = availableRunes.find((item) => item.set === Number(setSelect.value));
      state.runes[index] = selectedRune
        ? { id: selectedRune.id, level: 0, statId: runeStatsById.get(selectedRune.statTable).base[0][0] }
        : null;
      render();
    });
    card.append(label, setSelect);

    if (rune) {
      const variants = availableRunes.filter((item) => item.set === rune.set);
      const variantSelect = document.createElement('select');
      variantSelect.setAttribute('aria-label', `Rune slot ${index + 1} quality and item`);
      addOptions(variantSelect, variants.map((item) => [
        item.id, `${gameData.runeQuality[item.quality]} · #${item.id}`
      ]), rune.id);
      variantSelect.addEventListener('change', () => {
        const selectedRune = runesById.get(Number(variantSelect.value));
        state.runes[index] = { id: selectedRune.id, level: 0, statId: runeStatsById.get(selectedRune.statTable).base[0][0] };
        render();
      });

      const stats = runeStatsById.get(rune.statTable);
      const statSelect = document.createElement('select');
      statSelect.setAttribute('aria-label', `Rune slot ${index + 1} main attribute`);
      addOptions(statSelect, stats.base.map(([id]) => [id, gameData.attributes[id].name]), selection.statId);
      statSelect.addEventListener('change', () => {
        selection.statId = Number(statSelect.value);
        render();
      });
      const levelInput = document.createElement('input');
      levelInput.type = 'number';
      levelInput.min = '0';
      levelInput.max = String(gameData.runeMaxLevel[rune.quality]);
      levelInput.step = '1';
      levelInput.value = String(selection.level);
      levelInput.setAttribute('aria-label', `Rune slot ${index + 1} level`);
      levelInput.addEventListener('change', () => {
        if (!levelInput.validity.valid || levelInput.value === '') {
          levelInput.reportValidity();
          levelInput.value = String(selection.level);
          return;
        }
        selection.level = Number(levelInput.value);
        render();
      });
      const base = stats.base.find(([id]) => id === selection.statId)[1];
      const growth = stats.growth.find(([id]) => id === selection.statId);
      const details = document.createElement('small');
      details.textContent = `Level ${selection.level}: ${formatAttribute(selection.statId, base + (growth ? growth[1] : 0) * selection.level)}.`;
      card.append(variantSelect, statSelect, levelInput, details);
      const substats = selection.substats || Array(runeSubstatLimit(rune.statTable)).fill(null);
      for (let subIndex = 0; subIndex < runeSubstatLimit(rune.statTable); subIndex++) {
        const selected = substats[subIndex];
        const subSelect = document.createElement('select');
        subSelect.setAttribute('aria-label', `Rune slot ${index + 1} substat ${subIndex + 1}`);
        const used = substats.filter((item, i) => item && i !== subIndex).map((item) => item.id);
        addOptions(subSelect, [['', 'No substat'], ...runeSubstatIds.filter((id) => !used.includes(id))
          .map((id) => [id, gameData.attributes[id].name])], selected ? selected.id : '');
        subSelect.addEventListener('change', () => {
          selection.substats = substats;
          substats[subIndex] = subSelect.value ? { id: Number(subSelect.value), value: 0 } : null;
          render();
        });
        card.appendChild(subSelect);
        if (selected) {
          const valueInput = document.createElement('input');
          valueInput.type = 'number';
          valueInput.min = '0';
          valueInput.max = '1000000000';
          valueInput.step = '0.01';
          valueInput.value = String(selected.value);
          valueInput.placeholder = gameData.attributes[selected.id].percent ? 'Value (%)' : 'Value (flat)';
          valueInput.setAttribute('aria-label', `Rune slot ${index + 1} substat ${subIndex + 1} value${gameData.attributes[selected.id].percent ? ' percent' : ''}`);
          valueInput.addEventListener('change', () => {
            if (valueInput.value === '' || !valueInput.validity.valid) {
              valueInput.reportValidity();
              valueInput.value = String(selected.value);
              return;
            }
            selected.value = Number(valueInput.value);
            render();
          });
          card.appendChild(valueInput);
        }
      }
    }
    runeGrid.appendChild(card);
  });
  renderRuneSummary();
}

function renderAttributeSummary(id, attributes) {
  const list = document.getElementById(id);
  list.innerHTML = '';
  if (!attributes.size) {
    progressionEntry(list, 'None', '');
    return;
  }
  attributes.forEach((value, stat) => progressionEntry(list, formatAttribute(stat, Number(value.toFixed(8))), ''));
}

function renderRuneSummary() {
  renderAttributeSummary('runeStatsSummary', runeAttributeTotals(state, combatCatalog));
  const activeList = document.getElementById('activeRuneBonuses');
  const inactiveList = document.getElementById('inactiveRuneBonuses');
  const seasonList = document.getElementById('seasonRuneBonuses');
  activeList.innerHTML = '';
  inactiveList.innerHTML = '';
  seasonList.innerHTML = '';
  const counts = new Map();
  activeRuneSetEffects(state, combatCatalog).forEach(({ id, type }) => {
    const key = `${id}:${type}`;
    counts.set(key, (counts.get(key) || 0) + 1);
  });
  const equippedSets = [...new Set(state.runes.filter(Boolean).map(({ id }) => runesById.get(id).set))]
    .map((id) => runeSetsById.get(id))
    .sort((a, b) => a.family - b.family || b.tier - a.tier);
  equippedSets.forEach((set) => {
    ['two', 'four'].forEach((type) => {
      const count = counts.get(`${set.id}:${type}`) || 0;
      const description = progressionData.runeSetAttributes[set.id][`${type}Description`];
      progressionEntry(count ? activeList : inactiveList, `${set.name}${count > 1 ? ` ×${count}` : ''}`, description);
    });
    const data = progressionData.runeSetAttributes[set.id];
    data.seasonDescriptions.forEach((description) => {
      const unlocked = counts.has(`${set.id}:four`) ? '4-piece set active' : '4-piece set inactive';
      progressionEntry(seasonList, `${set.name} · Season #${data.season}`, `${description} (${unlocked}; season not simulated)`);
    });
  });
  if (!activeList.children.length) progressionEntry(activeList, 'None', '');
  if (!inactiveList.children.length) progressionEntry(inactiveList, 'None', '');
  if (!seasonList.children.length) progressionEntry(seasonList, 'None', '');
}

function renderEmblemGrid() {
  if (!emblemGrid) return;
  emblemGrid.innerHTML = '';

  state.emblems.forEach((id, index) => {
    const card = document.createElement('div');
    card.className = 'slot-card';
    const label = document.createElement('label');
    label.textContent = `Emblem ${index + 1}`;
    const emblem = emblemsById.get(id);
    const select = document.createElement('select');
    select.setAttribute('aria-label', `Emblem ${index + 1} name`);
    addOptions(select, [['', 'Empty'], ...emblemGroups.map((group) => [group.id, group.name])], emblem ? emblem.group : '');
    select.addEventListener('change', () => {
      const selected = gameData.emblems.find((item) => item.group === Number(select.value));
      state.emblems[index] = selected ? selected.id : null;
      render();
    });
    card.append(label, select);
    if (emblem) {
      const qualitySelect = document.createElement('select');
      qualitySelect.setAttribute('aria-label', `Emblem ${index + 1} quality`);
      const variants = gameData.emblems.filter((item) => item.group === emblem.group);
      addOptions(qualitySelect, variants.map((item) => [item.id, gameData.emblemQuality[item.quality]]), emblem.id);
      qualitySelect.addEventListener('change', () => {
        state.emblems[index] = Number(qualitySelect.value);
        render();
      });
      const details = document.createElement('small');
      const skill = emblemData[emblem.id];
      const modeled = skill.attributes.length || [1, 2, 21].includes(emblem.group) || skill.captain;
      const active = emblemSkillAvailable(emblem, combatCatalog, scenario);
      const status = !skill.configured ? 'No skill effect configured for this quality in the IPA.'
        : !active ? 'Skill inactive in the selected emblem battle mode.'
          : modeled ? 'Supported in the estimate where relevant.' : 'Not simulated.';
      const season = skill.season
        ? ` Season #${skill.season.id}: ${skill.season.description} ${skill.season.configured ? 'Not simulated.' : 'No seasonal effect configured for this quality in the IPA.'}`
        : '';
      details.textContent = `${skill.description} ${status}${season}`;
      card.append(qualitySelect, details);
    }
    emblemGrid.appendChild(card);
  });
  renderAttributeSummary('emblemStatsSummary', emblemBaseAttributeTotals(state, combatCatalog));
}

function renderSummaryRows() {
  const weapon = progressionData.characters[state.characterId].weapon;
  const rows = [
    ['Character', gameData.characters.find((character) => character.id === state.characterId).name],
    ['Character level', state.characterLevel],
    ['Character star', characterLevelLadder[state.characterLevelIndex]],
    ['Weapon upgrade', weapon ? state.weaponUpgrade : 'Unavailable'],
    ['Weapon star', weapon ? weaponStarLadder[state.weaponStarIndex] : 'Unavailable'],
    ['Gear', `${Object.values(state.gear).filter(Boolean).length} / ${equipmentData.slots.length}`],
    ['Curios', `${Object.values(state.curios).filter(Boolean).length} / ${equipmentData.curioSlots.length}`],
    ['Runes', `${state.runes.filter(Boolean).length}`],
    ['Emblems', `${state.emblems.filter((id) => id !== null).length}`]
  ];

  if (summaryList) {
    summaryList.innerHTML = rows
      .map(([label, value]) => `<div class="summary-row"><span>${label}</span><strong>${value}</strong></div>`)
      .join('');
  }
}

function renderNotes() {
  if (!notesPanel) return;

  notesPanel.innerHTML = `
    • IPA source: ${ipaSource.name}. ${ipaSource.tableCount} LocalModel tables were identified.<br>
    • Character, gear, curio, rune and emblem data comes from version ${gameData.version}.<br>
    • Rune substats use the game's allowed attributes and slot limits; exact rolls and upgrades are not validated.<br>
    • Emblem passive attributes and selected conditional effects are included when their battle mode permits them; other emblem effects remain excluded.<br>
    • Supported damage-related curio buffs and Zephyr Grace use the entered uptimes. Other triggered effects and links remain excluded.<br>
    • Character level, stars, weapon progression and passive team attributes affect normal-hit estimates. Combat AI and skill rotations are not simulated.
  `;
}

function render() {
  renderTeam();
  renderCharacter();
  renderDamageSimulation();
  document.querySelectorAll('[data-build-editor]').forEach((element) => {
    element.hidden = !state;
  });
  renderNotes();
  if (!state) return;
  document.getElementById('characterLevelInput').value = String(state.characterLevel);
  renderProgression();
  renderGearSlots();
  renderCurioGrid();
  renderRuneGrid();
  renderEmblemGrid();
  renderSummaryRows();
}

function randomizeBuild() {
  const progression = progressionData.characters[state.characterId];
  state.characterLevelIndex = Math.floor(Math.random() * progression.stars.length);
  state.weaponUpgrade = progression.weapon ? Math.floor(Math.random() * (progression.weapon.levels.length + 1)) : 0;
  state.weaponStarIndex = progression.weapon ? Math.floor(Math.random() * (progression.weapon.stars.length + 1)) : 0;

  equipmentData.slots.forEach((slot) => {
    const options = equipmentData.gear.filter((item) => item.slot === slot.id);
    const item = options[Math.floor(Math.random() * options.length)];
    state.gear[slot.id] = {
      id: item.id, level: 1, refineLevel: 0,
      refinements: Array(item.purifyCount).fill(null)
    };
  });

  equipmentData.curioSlots.forEach((slot) => {
    const options = equipmentData.curios.filter((item) => item.slot === slot.id);
    const item = options[Math.floor(Math.random() * options.length)];
    const skills = getCurioSkills(item);
    const selected = [];
    while (selected.length < item.skillCount && skills.length) {
      selected.push(skills.splice(Math.floor(Math.random() * skills.length), 1)[0].id);
    }
    state.curios[slot.id] = { id: item.id, skills: selected };
  });

  state.runes = Array.from({ length: 6 }, (_, index) => {
    const options = gameData.runes.filter((rune) => rune.slot === index + 1);
    const rune = options[Math.floor(Math.random() * options.length)];
    return { id: rune.id, level: 0, statId: runeStatsById.get(rune.statTable).base[0][0] };
  });
  state.emblems = Array.from({ length: 5 }, () =>
    gameData.emblems[Math.floor(Math.random() * gameData.emblems.length)].id
  );

  render();
}

function init() {
  const heroSelect = document.getElementById('heroSelect');
  heroSelect.addEventListener('change', () => {
    const id = heroSelect.value ? Number(heroSelect.value) : null;
    if (id !== null && team.some((heroId, index) => index !== activeSlot && heroId === id)) {
      renderCharacter();
      document.getElementById('heroDetails').textContent = 'That character is already in another team slot.';
      return;
    }
    finishSimulationEdit();
    team[activeSlot] = id;
    if (id !== null && !builds.has(id)) builds.set(id, createBuild(id));
    state = id === null ? null : builds.get(id);
    render();
  });
  characterStarSelect.addEventListener('change', () => {
    state.characterLevelIndex = Number(characterStarSelect.value);
    render();
  });
  const characterLevelInput = document.getElementById('characterLevelInput');
  characterLevelInput.addEventListener('change', () => {
    if (characterLevelInput.value === '' || !characterLevelInput.validity.valid) {
      characterLevelInput.reportValidity();
      characterLevelInput.value = String(state.characterLevel);
      return;
    }
    state.characterLevel = Number(characterLevelInput.value);
    render();
  });
  weaponStarSelect.addEventListener('change', () => {
    state.weaponStarIndex = Number(weaponStarSelect.value);
    render();
  });
  weaponUpgradeInput.addEventListener('change', () => {
    if (weaponUpgradeInput.value === '' || !weaponUpgradeInput.validity.valid) {
      weaponUpgradeInput.reportValidity();
      weaponUpgradeInput.value = String(state.weaponUpgrade);
      return;
    }
    state.weaponUpgrade = Number(weaponUpgradeInput.value);
    render();
  });
  bindDamageSimulation();
  initLoadouts();
  render();

  const randomButton = document.getElementById('randomizeBtn');

  if (randomButton) randomButton.addEventListener('click', randomizeBuild);
}

init();
