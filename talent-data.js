// Talent_Talent and Skill_AttributeChange, Wittle Defender 2.0.5.
// Each level's table value is a linear multiple of the first level.
const talentData = [
  { id: 1, name: 'War Fury', description: 'Team ATK +{0}', maxLevel: 25, displayStep: 20, attribute: [1, 20] },
  { id: 2, name: 'Eternal', description: 'Team Max HP +{0}', maxLevel: 25, displayStep: 40, attribute: [3, 40] },
  { id: 4, name: 'Barrier', description: 'Team DEF +{0}', maxLevel: 25, displayStep: 10, attribute: [6, 10] },
  { id: 5, name: 'Arcane Regen', description: 'Skill Reroll Chance +{0}', maxLevel: 3, displayStep: 1 },
  { id: 6, name: 'Explosive Strike', description: 'Team CRIT +{0}', maxLevel: 10, displayStep: 5, attribute: [42, 5] },
  { id: 7, name: 'Doom Strike', description: 'Team CRIT DMG Bonus +{0}%', maxLevel: 15, displayStep: 5, attribute: [20, 500] },
  { id: 12, name: 'Soul Revival', description: 'In-battle Revival Chance +{0}', maxLevel: 2, displayStep: 1 },
  { id: 14, name: 'Apex War Fury', description: 'Team ATK +{0}', maxLevel: 16, displayStep: 32, attribute: [1, 32] },
  { id: 15, name: 'Blood Oath', description: 'Team Healing from Hearts +{0}', maxLevel: 5, displayStep: 10, attribute: [45, 1000] },
  { id: 16, name: 'Eternal Vitality', description: 'Team Max HP +{0}', maxLevel: 16, displayStep: 64, attribute: [3, 64] },
  { id: 17, name: 'Fortified Barrier', description: 'Team DEF +{0}', maxLevel: 16, displayStep: 16, attribute: [6, 16] },
  { id: 18, name: 'Battle Bloodlust', description: 'Team ATK% +{0}%', maxLevel: 4, displayStep: 5, attribute: [2, 500] },
  { id: 19, name: 'Empower HP', description: 'Team Max HP% +{0}%', maxLevel: 4, displayStep: 5, attribute: [4, 500] },
  { id: 20, name: 'Indestructible', description: 'Team DEF% +{0}%', maxLevel: 4, displayStep: 5, attribute: [7, 500] },
  { id: 21, name: 'EXP Speed Up', description: 'Battle EXP Gain SPD +{0}%', maxLevel: 5, displayStep: 10 },
  { id: 22, name: 'Quick Cast', description: 'Team Skill CD SPD +{0}%', maxLevel: 5, displayStep: 2, attribute: [11, 200] },
  { id: 23, name: 'Iron Will', description: 'CRIT DMG RES +{0}%', maxLevel: 80, displayStep: 3, attribute: [58, 300] },
  { id: 24, name: 'Stone Resolve', description: 'CRIT RES +{0}%', maxLevel: 80, displayStep: 1, attribute: [19, 100] },
  { id: 25, name: 'Slayer Spirit', description: 'Team ATK +{0}', maxLevel: 120, displayStep: 96, attribute: [1, 96] },
  { id: 26, name: 'Undying Force', description: 'Team Max HP +{0}', maxLevel: 120, displayStep: 192, attribute: [3, 192] },
  { id: 27, name: 'Divine Bastion', description: 'Team DEF +{0}', maxLevel: 120, displayStep: 48, attribute: [6, 48] }
];
