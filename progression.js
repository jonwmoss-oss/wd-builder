function characterProgression(character, starIndex) {
  return {
    star: character.stars[starIndex],
    skills: character.skills
      .filter(([unlock]) => unlock <= starIndex + 1)
      .map(([unlock, skill]) => ({ unlock, skill }))
  };
}

function weaponProgression(weapon, level, starIndex) {
  const attributes = new Map();
  const levelSkills = [];
  const starSkills = [];
  function collect(rows, limit, skills) {
    rows.slice(0, limit).forEach(([pairs, skill], index) => {
      pairs.forEach(([id, value]) => attributes.set(id, (attributes.get(id) || 0) + value));
      if (skill) skills.push({ unlock: index + 1, skill });
    });
  }
  collect(weapon.levels, level, levelSkills);
  if (level > 0) collect(weapon.stars, starIndex, starSkills);
  return { attributes: [...attributes], levelSkills, starSkills };
}

function consolidateProgressionSkills(entries, skills) {
  const groups = [];
  const byKey = new Map();
  const descriptions = new Map(entries.map(({ skill }) => [skill, skills[skill].description]));
  const durationUpgrade = entries.find(({ skill }) =>
    descriptions.get(skill) === '1-star and 3-star effects extend to 12s.'
  );
  const first = entries.find(({ unlock }) => unlock === 1);
  const third = entries.find(({ unlock }) => unlock === 3);
  if (durationUpgrade && first && third &&
      [first, third].every(({ skill }) => /\b6s\b/.test(descriptions.get(skill)))) {
    [first, third].forEach(({ skill }) => descriptions.set(skill, descriptions.get(skill).replace(/\b6s\b/g, '12s')));
    descriptions.delete(durationUpgrade.skill);
  }

  entries.forEach(({ skill }) => {
    const data = skills[skill];
    if (!descriptions.has(skill)) return;
    const name = data.name.replace(/\s+lv\.?\s*\d+$/i, '').trim();
    const target = data.target && data.target.length === 1 ? data.target[0] : 0;
    const knownTarget = data.target && (data.target.length === 0 || (data.target.length === 1 && (target === 1 || target === 2)));
    const attributes = data.attributes && knownTarget;
    const key = attributes ? `attributes:${name}:${target}` : name ? `skill:${name}` : `effect:${skill}`;
    let group = byKey.get(key);
    if (!group) {
      group = { name, target, attributes: attributes ? new Map() : null, descriptions: [], deployed: false };
      byKey.set(key, group);
      groups.push(group);
    }
    if (attributes) {
      data.attributes.forEach(([id, value]) => group.attributes.set(id, (group.attributes.get(id) || 0) + value));
      group.deployed ||= /active when deployed/i.test(data.description);
    } else {
      const description = descriptions.get(skill).replace(/^\[(?:\+\d+|Activation)\]\s*/i, '');
      const existing = group.descriptions.find((entry) => entry.text === description);
      if (existing) existing.count += 1;
      else group.descriptions.push({ text: description, count: 1 });
    }
  });
  return groups;
}
