// Wittle Defender 2.0.5 GameMember_connectSkill, Role and Skill_LearnSkill tables.
const teamLinks = [
  { id: 1, heroes: [100005, 100004], owners: [100005, 100004], skill: 201320, name: 'Conductive', effect: 'Casting Thunderfall or Spinning Orb triggers Conductive.' },
  { id: 2, heroes: [100001, 100003], owners: [100001, 100003], skill: 201520, name: 'Fireball Splash', effect: 'Boulder and Meteor generate Splash Fireballs.' },
  { id: 3, heroes: [100002, 100006], owners: [100002, 100006], skill: 201720, name: 'Ice Shard', effect: 'Frost Nova and Icicle Sweep spawn Ice Shards.' },
  { id: 4, heroes: [100014, 100016], owners: [100014, 100016], skill: 202320, name: 'Scatter Shot', effect: 'Musket Burst and Dart hits trigger Scatter Shot, attacking random enemies.' },
  { id: 5, heroes: [100008, 100017], owners: [100008, 100017], skill: 202820, name: 'Burning Ground', effect: 'Flame Blade and Flame Arrow hits ignite Burning Ground, dealing massive damage.' },
  { id: 6, heroes: [100018, 100022], owners: [100018], skill: 202920, name: 'Multi Lightning', effect: 'Lightning Chain hits may trigger Multi Lightning.' },
  { id: 7, heroes: [100015, 100019], owners: [100015, 100019], skill: 203020, name: 'Wind Blade', effect: 'Whirlwind Slash and Thrust continuously spawn Wind Blades.' },
  { id: 8, heroes: [100020, 100019], owners: [100020], skill: 203120, name: 'Blade Tempest', effect: 'Casting Flying Sword also summons falling Flying Swords.' },
  { id: 9, heroes: [100010, 100024], owners: [100010, 100024], skill: 203220, name: 'Icicle Storm', effect: "Frost Summon's summoned unit and Ice Storm attacks generate massive Icicle Storm." },
  { id: 10, heroes: [100012, 100022], owners: [100012, 100022], skill: 203320, name: 'Lightning Orb', effect: 'Pulse Laser and Volt Fist hits generate Lightning Orbs.' },
  { id: 11, heroes: [100023, 100008], owners: [100023], skill: 203420, name: 'Focused Fireball', effect: 'Firestream emits Focused Fireballs.' },
  { id: 12, heroes: [100021, 100024], owners: [100021], skill: 203520, name: 'Icebound Abyss', effect: 'Summoned units in Tide can Freeze enemies.' },
  { id: 13, heroes: [100031, 100023], owners: [100031], skill: 204220, name: 'Flavor Symphony', effect: 'Bunzooka ignites Burning Ground on landing.' },
  { id: 14, heroes: [100032, 100023], owners: [100032], skill: 204320, name: 'Evil Cleaver', effect: 'Soulflare Blade also casts Evil Cleaver around.' },
  { id: 15, heroes: [100033, 100020], owners: [100033], skill: 204420, name: 'Blade & Ballad', effect: 'Tunes grant 8% Dodge bonus to the team for 5s.' },
  { id: 16, heroes: [100035, 100018], owners: [100035], skill: 204620, name: 'Afterimage Tempest', effect: 'When Afterimage ends, trigger an extra electric explosion.' },
  { id: 17, heroes: [100036, 100021], owners: [100036], skill: 204720, name: 'Freezing Exhale', effect: 'Increase Frost Wyvern attack range with a chance to Freeze enemies for 3s.' },
  { id: 18, heroes: [100037, 100033], owners: [100037], skill: 204820, name: 'Zephyr Grace', effect: 'Each time Dodge is triggered, gain 10% DMG bonus for 10s (cannot stack).' },
  { id: 19, heroes: [100038, 100018], owners: [100038], skill: 204920, name: 'War blessing', effect: 'When own HP is below 15%, Tempest Onslaught will always CRIT until the main skill ends.' },
  { id: 20, heroes: [100039, 100032], owners: [100039], skill: 205020, name: 'Dance of Flames', effect: 'Team Burn DMG greatly increased.' }
];
