// Collection, Animarch and Array editors.
function accountNumber(label, value, min, max, onChange) {
  return labeledField(label, numberField(value, min, max, onChange));
}

function accountSelect(label, options, selected, onChange) {
  const select = document.createElement('select');
  select.className = 'catalog-select';
  addOptions(select, options, selected);
  select.addEventListener('change', () => onChange(Number(select.value)));
  return labeledField(label, select);
}

function accountCheckbox(text, checked, disabled, onChange) {
  const label = document.createElement('label');
  label.className = 'skin-ownership';
  const checkbox = document.createElement('input');
  checkbox.type = 'checkbox';
  checkbox.checked = checked;
  checkbox.disabled = disabled;
  checkbox.addEventListener('change', () => onChange(checkbox.checked));
  const name = document.createElement('span');
  name.textContent = text;
  label.append(checkbox, name);
  return label;
}

function accountOwnershipCard(title, owned, onToggle) {
  const card = document.createElement('div');
  card.className = 'slot-card';
  card.appendChild(accountCheckbox(title, owned, false, onToggle));
  return card;
}

function starOptions(first, last) {
  return Array.from({ length: last - first + 1 }, (_, index) => [first + index, `${first + index}★`]);
}

function animarchBattleControls(item, selection) {
  const position = account.deployed.indexOf(item.id);
  const deployed = position !== -1;
  const controls = [accountCheckbox(deployed ? `Deployed (release #${position + 1})` : 'Deploy', deployed,
    !deployed && account.deployed.length >= 3, (checked) => {
      if (checked) account.deployed.push(item.id);
      else account.deployed.splice(position, 1);
      render();
    })];
  if (!deployed) return controls;
  item.skillStars.forEach((_, index) => {
    const cap = animarchSkillCap(item, index + 1, selection.star);
    if (!cap) return;
    const levels = Array.from({ length: cap }, (__, level) => [level + 1, `Level ${level + 1}`]);
    controls.push(accountSelect(`Skill ${index + 1}`, levels, Math.min(selection.skills?.[index] || 1, cap),
      (level) => {
        selection.skills ??= item.skillStars.map(() => 1);
        selection.skills[index] = level;
        render();
      }));
  });
  return controls;
}

function renderAnimarchs() {
  const grid = document.getElementById('animarchGrid');
  grid.innerHTML = '';
  accountData.animarchs.forEach((item) => {
    const selection = account.animarchs[item.id];
    const card = accountOwnershipCard(item.name, Boolean(selection), (checked) => {
      if (checked) account.animarchs[item.id] = { star: 1, level: 1 };
      else {
        delete account.animarchs[item.id];
        account.deployed = account.deployed.filter((id) => id !== item.id);
      }
      render();
    });
    if (selection) {
      card.append(
        accountSelect('Stars', starOptions(1, item.stars.length), selection.star, (star) => {
          selection.star = star;
          selection.level = Math.min(selection.level, item.stars[star - 1][1]);
          render();
        }),
        accountNumber('Level', selection.level, 1, item.stars[selection.star - 1][1], (level) => {
          selection.level = level;
        }),
        ...animarchBattleControls(item, selection)
      );
    }
    grid.appendChild(card);
  });
  document.getElementById('animarchPoints').textContent =
    `Gallery Points: ${animarchGalleryPoints(account.animarchs, accountData)}`;
  renderAttributeSummary('animarchStatsSummary',
    accountAttributeTotals({ animarchs: account.animarchs }, accountData));
}

function renderArray() {
  const levelField = document.getElementById('arrayLevel');
  levelField.max = String(accountData.arrayLevels.length);
  levelField.value = String(account.arrayLevel);
  const grid = document.getElementById('stoneGrid');
  grid.innerHTML = '';
  const slots = arraySlotCount(account.arrayLevel, accountData);
  accountData.stones.forEach((stone) => {
    const card = document.createElement('div');
    card.className = 'slot-card';
    card.appendChild(accountNumber(stone.name, account.stones[stone.id] ?? 0, 0, stone.levels.length, (level) => {
      if (level) account.stones[stone.id] = level;
      else {
        delete account.stones[stone.id];
        account.equippedStones = account.equippedStones.filter((id) => id !== stone.id);
      }
    }));
    if (account.stones[stone.id]) {
      const position = account.equippedStones.indexOf(stone.id);
      const equipped = position !== -1;
      const inactive = equipped && position >= slots;
      card.appendChild(accountCheckbox(inactive ? 'Equipped (slot locked)' : 'Equipped', equipped,
        !equipped && account.equippedStones.length >= slots, (checked) => {
          if (checked) account.equippedStones.push(stone.id);
          else account.equippedStones.splice(position, 1);
          render();
        }));
      if (stone.effects) {
        const note = document.createElement('small');
        note.textContent = 'Has simulated damage skills.';
        card.appendChild(note);
      }
    }
    grid.appendChild(card);
  });
  renderAttributeSummary('arrayStatsSummary',
    accountAttributeTotals({ arrayLevel: account.arrayLevel, stones: account.stones }, accountData));
}

function collectionCard(item) {
  const selection = account.collections[item.id];
  const season = item.season ? ' · Seasonal' : '';
  const card = accountOwnershipCard(`${item.name}${season}`, Boolean(selection), (checked) => {
    if (checked) account.collections[item.id] = { star: 0, level: 0, stacks: 0 };
    else delete account.collections[item.id];
    render();
  });
  if (!selection) return card;
  const [bonus, onceNum, maxStacks] = item.levels[selection.level];
  card.append(
    accountSelect('Stars', starOptions(0, item.stars.length - 1), selection.star, (star) => {
      selection.star = star;
      render();
    }),
    accountSelect('Level', item.levels.map((_, level) => [level, `Level ${level}`]), selection.level, (level) => {
      selection.level = level;
      selection.stacks = Math.min(selection.stacks, item.levels[level][2]);
      render();
    })
  );
  if (item.condition) {
    card.appendChild(accountNumber(`Passive triggers (0–${maxStacks})`, selection.stacks, 0, maxStacks, (stacks) => {
      selection.stacks = stacks;
    }));
    const [[stat, value]] = bonus;
    const [name, amount] = formatAttribute(stat, Math.floor(value * item.stars[selection.star][1] / 10000)).split(': ');
    const condition = document.createElement('small');
    condition.textContent = item.condition.replace('{0}', onceNum).replace('{1}', amount).replace('{2}', name);
    card.appendChild(condition);
  }
  return card;
}

function renderCollections() {
  const search = document.getElementById('collectionSearch').value.trim().toLowerCase();
  const filter = document.getElementById('collectionFilter').value;
  const grid = document.getElementById('collectionGrid');
  const { scrollTop } = grid;
  grid.innerHTML = '';
  const items = accountData.collections.filter((item) =>
    item.name.toLowerCase().includes(search) &&
    (filter === 'all' || (filter === 'owned' ? account.collections[item.id] : item.quality === Number(filter))));
  items.forEach((item) => grid.appendChild(collectionCard(item)));
  if (!items.length) grid.textContent = 'No collections match.';
  grid.scrollTop = scrollTop;

  const sets = document.getElementById('collectionSets');
  sets.innerHTML = '';
  activeCollectionSets(account.collections, accountData).forEach((set) => progressionEntry(sets,
    `${set.name} set · ${set.star}★ tier`, set.attributes.map(([id, value]) => formatAttribute(id, value)).join(' · ')));
  renderAttributeSummary('collectionStatsSummary',
    accountAttributeTotals({ collections: account.collections }, accountData));
}

function renderTalents() {
  const grid = document.getElementById('talentGrid');
  grid.innerHTML = '';
  talentData.forEach((item) => {
    const level = account.talents[item.id] || 0;
    const card = document.createElement('div');
    card.className = 'slot-card';
    const title = document.createElement('h3');
    title.textContent = item.name;
    const effect = document.createElement('small');
    const description = item.description.replace('{0}', String((level || 1) * item.displayStep));
    effect.textContent = level ? description : `Locked · Level 1: ${description}`;
    card.append(title, accountNumber(`${item.name} level`, level, 0, item.maxLevel, (value) => {
      if (value) account.talents[item.id] = value;
      else delete account.talents[item.id];
    }), effect);
    grid.appendChild(card);
  });
  renderAttributeSummary('talentStatsSummary', talentAttributeTotals(account.talents, talentData));
}

function bindAccountEditors() {
  document.getElementById('collectionSearch').addEventListener('input', renderCollections);
  document.getElementById('collectionFilter').addEventListener('change', renderCollections);
  const levelField = document.getElementById('arrayLevel');
  levelField.addEventListener('change', () => {
    if (levelField.value === '' || !levelField.validity.valid) {
      levelField.reportValidity();
      levelField.value = String(account.arrayLevel);
      return;
    }
    account.arrayLevel = Number(levelField.value);
    render();
  });
}
