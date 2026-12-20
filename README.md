# Wittle Defender Build Simulator

A browser-based build planner prototype.

## Run

```bash
python3 -m http.server 8000
```

Open http://localhost:8000.

## Desktop test builds

The desktop app runs offline; testers do not need Python, Node.js, or a server.
It stores loadouts locally, separately from any loadouts saved in a browser.
Keep the app's name and application ID stable between releases so its local
storage remains accessible. Scenario settings are not saved.

To build the unsigned test ZIPs, install Node.js 24 and run:

```bash
npm ci
npm run package:mac
npm run package:win
```

The macOS command produces separate Apple silicon (`arm64`) and Intel (`x64`)
ZIPs; the Windows command produces an `x64` ZIP. All appear in `release/`.
The Windows ZIP can be built on macOS, but should also be tested on Windows.
Build and test each macOS architecture on a matching machine where possible.
To smoke-test a packaged executable on its native platform, run
`npm run test:desktop -- "path/to/packaged/executable"`. This checks startup
and saved-loadout persistence using temporary app data.

Testers should extract the ZIP before running the app: open the `.app` on macOS,
or open the `.exe` inside the extracted folder on Windows. The ZIP builds are
not signed or notarized, so macOS Gatekeeper and Windows SmartScreen may warn
or block them. Use signed and, for macOS, notarized builds for smoother
distribution. New versions must be distributed and installed manually.

Only the listed runtime files are packaged; the IPA is not included. Verify
permission to redistribute the game-derived data before sharing a build.

## Game data

The character roster, gear, curios, rune sets and item variants, rune main attributes and level growth, emblems, and treasures come from the local data tables in the Wittle Defender 2.0.5 IPA. Gear shows base and purification stats at the selected levels. Upgrade and purification unlock requirements are not enforced. Curios show their three base attributes and named skills from the selected item's pools; changing the curio resets its skills.

Rune-set passive attributes use the game's mixed-tier activation rules in the normal-hit estimate. The rune summary combines main and substats with active set passive attributes and lists active and inactive bonuses for equipped set tiers. A set being active means its piece requirement is met, not that any conditional effect is currently triggered. Seasonal set bonuses are listed separately but are not simulated. Rune substats can be entered as displayed in-game (percent values are in percentage points). Their allowed attributes and maximum counts come from the game tables; exact rolls, upgrades and main-stat restrictions are not validated. The emblem summary combines base attributes; skills remain alongside each emblem and are excluded from that summary. Damage-relevant timed curio and certain emblem skills can be estimated as described below. Triggered rune skills are not simulated.

## Character and weapon progression

Character star attributes, level-growth coefficients, unlocked skills, weapon upgrade attributes and skills, and weapon star skills come from the 2.0.5 tables. Character attributes are the selected star's table values, not the sum of earlier stars. Level-growth coefficients are decoded using the game's fixed-point scale. Attribute-only skill bonuses are combined by skill and target; Ascend effects stack, while other effects are grouped without assuming whether they stack or replace one another. Weapon upgrade attributes are accumulated through the selected level. Weapon star effects require a weapon upgrade level above zero.

The IPA contains weapon progression for 31 of the 47 playable characters; the planner marks other weapons unavailable. Character-star and weapon unlock prerequisites are not enforced, so selections can represent combinations that are not yet attainable in-game. The normal-hit estimate includes character level growth, selected star attributes, weapon upgrade attributes and passive progression skill attributes.

## Team planner

Select one of five slots and choose a character; select Empty to remove one. A character can appear only once. Each character's build is kept independently when switching slots, removing or reselecting a character, for the current browser session. Random build changes only the selected character's build. Refreshing the page resets the unsaved team and builds.

Save named team loadouts to this browser's local storage and load or delete them later. A loadout includes the five slots, selected slot, character builds (including Sigils), team treasures, Statue preset, skin collection and per-character simulation assumptions; shared scenario settings are not saved. Saving under an existing name replaces it. Loading replaces the current team, treasures, Statue, skin collection and the builds for its characters, while builds for characters outside the loaded team remain available until refresh. Equipped skins on retained builds are cleared if they are not in the loaded collection. Older loadouts without treasures, skins, Sigils or a Statue load with those features empty. Loadouts are local to the browser and device and can be lost when browser storage is cleared.

Character-link names, descriptions and requirements come from the 2.0.5 tables. Links are unlocked when their required characters are present, as in the game's formation logic; other mode-specific restrictions are not modeled.

## Team treasures

Select up to 12 different treasures and their qualities for the team. Slot unlock levels and acquisition or fusion requirements are not enforced. The shared summary combines the base attributes with the selected quality's attribute values; the game's quality values replace earlier quality values rather than accumulating.

The estimate also applies the latest unlocked treasure skill's direct attribute changes to its configured hero or element targets. Earlier descriptions remain visible for context, but their direct attribute values are not added again. Skill-projectile changes, summons, timed effects and other non-attribute treasure effects are not simulated. Some table values differ from their text descriptions; calculations use the configured values. One treasure has no English name in the extracted tables and is identified by its ID.

## Character skins

The skin collection contains 83 skins from the 2.0.5 tables, including all 10 star levels for upgradeable skins. Filter by character and mark every owned skin as unlocked, including skins for characters outside the team. Selecting a skin in the character editor also unlocks it at one star. Unchecking a skin clears it from any character build where it was equipped.

All unlocked skins contribute shared base stats to every deployed hero, plus the skin's per-star stats for each star after the first. Unlock skills marked as requiring only the hero to be deployed apply even when the skin is not equipped; equipped-only skills require that skin to be selected. All unlocked star skills apply when their owner is deployed, regardless of the equipped skin. The estimator includes applicable direct self, team and enemy attributes; triggered effects, skill upgrades and other non-attribute effects are not simulated. Some skills include both direct and unsupported effects, so their full descriptions do not imply their complete effect is simulated. The tables lack an English name for one skin and descriptions for two skills; the planner identifies these by ID rather than inventing text.

## Hero Sigils and Statue

The 2.0.5 tables provide 27 Sigil nodes for each of 30 characters. Open the Sigil tree, select a node, and choose its current level. The tree uses the game's node positions and prerequisite links; illuminated nodes have a selected level, not necessarily a valid unlock path. The selected level's attributes replace earlier levels, and the sum applies to that character. Unlock prerequisites, resource costs and character progression requirements are not enforced. The five triggered Sigil skills are displayed but not simulated. Characters without Sigil tables in this IPA are marked unavailable.

Enter the observed attributes and values from the team's Statue preset. Statue levels 1–4 unlock two through five slots; levels 4–10 have five slots. Unlocked slots contribute to every deployed character. Reducing the selected level retains higher-slot entries but excludes them from estimates until their slots are unlocked again. Quality and allowed attribute options come from the tables; precise random-roll ranges and the qualities obtainable at a given level are not validated.

## Damage scenarios

The damage simulator estimates expected damage for a manually specified projectile, using the game's attack/defense curve, critical-hit calculation and per-hit integer truncation. It supports single-target PvE, identical-target waves and an identical-target PvP estimate. Set the target's defense, health, critical resistances, duration, and each character's assumed damage coefficient, hits per second and average targets hit. The advanced target controls add target type, elemental, class and special projectile resistances, damage reductions, the enemy damage divisor and evasion. Target attributes and scenario settings are not saved with loadouts.

Choose whether the projectile is an EX-Weapon attack, its element and special type, its additional crit chance and whether it always hits. These selections are saved per character; old loadouts default to a non-EX projectile using the character's element. EX-Weapon and non-EX damage modifiers apply to their respective projectiles. The game adds the projectile's crit bonus after the normal 75% crit cap. Accuracy, destroy chance, boss/minion bonuses, target reductions and resistances are applied when relevant.

The default assumes one 100%-ATK hit per second, not the character's actual skill rotation. Coefficients, projectile properties and hit rate are supplied manually and are not derived from skills or adjusted automatically for attack speed or cooldown effects. Potential damage assumes continuous uptime; time to defeat assumes damage is evenly applied without overkill or downtime. Base character attack and relevant selected gear, purification, curio, rune, emblem, treasure, skin, Sigil and Statue attributes contribute. Character level and star growth, weapon attributes, passive progression skills, passive rune-set attributes, team-wide passive attributes, and class and elemental bonuses are included. Target resistance changes from the team are added to the entered target attributes.

Enter per-character uptime percentages for the selected character's damage-related main-skill, EX-Weapon and ally-healed curio buffs, and the Zephyr Grace link's dodge buff. Team curio buffs affect each teammate; Zephyr Grace affects its owner only when its link is unlocked. Uptime represents the portion of the encounter with the buff active, not a trigger probability; all uptimes default to zero and are saved with the build. The estimator scales each buff's attributes by uptime before calculating damage. Overlap, crit caps, attack rounding and defense make this an approximation; for duplicate buff groups it uses the highest uptime-weighted bonus, rather than simulating replacement or alternating uptime.

Emblem descriptions and passive skill attributes are taken from the game tables. The estimator also supports Crazy Mask using the wearer's assumed average hero-kill stacks, Shieldbreaker using the shared percentage of hits on shielded targets, and Legion's Horn's bonus to other allies (the strongest horn bonus per recipient). Stacks and shield uptime default to zero; fractional stacks are encounter averages, not an actual in-game stack count. Duplicate Crazy Mask and Shieldbreaker effects use the strongest selected value. Set the emblem battle mode to enforce skill availability: automatic uses Main Level for PvE estimates and Cross Arena for PvP estimates; other available modes can be selected explicitly. Emblem base attributes remain active even when their skills are unavailable. Scenario settings, including battle mode and shield uptime, are not saved with loadouts; Crazy Mask stacks are saved per character.

Captain's Saber uses an EX-Weapon cast interval entered per character. The first cast occurs after that interval and later casts occur at the same interval; each cast adds a game-table-derived stack up to its cap. Damage is averaged over the selected duration, including the buildup. An interval of zero means no casts; old loadouts default to zero. This is a limited event timeline, not a full battle simulation.

Other triggered curio, rune, emblem, treasure, skin, Sigil, character and weapon effects, seasonal emblem bonuses, other link effects, automatic skill damage and rotations, summons, movement, shields, healing and survival are not simulated. Seasonal emblem descriptions and upgrade references are shown from the IPA but are not simulated. For the 13 seasonal emblem families, Uncommon and Excellent skill records contain no configured effect or numeric values; their base attributes still apply. Extra flat ATK, team damage bonus and the PvP multiplier are manual assumptions. The PvP setting does not simulate an opposing team's attacks or game-mode rules. The hit calculation uses the game's Q16 fixed-point arithmetic and defense curve. Accuracy accounts for the inclusive boundary of its discrete hit roll. Individual isolated hit cases have been checked against the extracted battle engine, but uptime averages and DPS remain estimates. It has not been validated against complete live-game battles; these results are not a full PvE/PvP battle simulation.

## Local game reference

For development, `tools/game-hit-reference` runs isolated normal-damage calculations using the original 2.0.5 battle assembly and extracted tables, without distributing them. It requires the .NET 11 SDK and a local directory containing `FrameworkBattleRuntime.dll.dll`, `HotFixBattle.dll.dll`, `Attribute_attribute.bytes`, `Skill_Bullet.bytes`, `Skill_Buff.bytes` and `Skill_BulletComponent.bytes`. It does not extract these files from the IPA.

It reads one JSON case per line and returns the game engine's attack, defense, damage, critical and destroy results:

```bash
printf '%s\n' '{"attacker":{"1":100},"target":{"6":100}}' |
  dotnet run --project tools/game-hit-reference -- /path/to/extracted/files
```

Attributes are game attribute IDs and integer table values; percentage attributes use 10000 for 100%. The default uses fire projectile 3001, a Mage attacker and a boss target. Optional `profession`, `targetProfession`, `targetType`, `projectile`, `bulletType`, `coefficient`, `projectileCritBonus` and `seed` fields override these defaults; coefficients and projectile crit bonuses also use 10000 for 100%. `levelGrowth` accepts an attribute-ID map, with `characterLevel` and `growthCoefficient` for the level and star growth coefficient. This invokes the game's isolated `CountDamage`, not a battle: it does not apply hit checks, temporary hit attributes, skill upgrades, buffs or event timing.

## Files

- `index.html` — app shell
- `style.css` — UI styling
- `game-data.js` — selected values from the 2.0.5 game tables
- `equipment-data.js` — gear and curio values from the 2.0.5 game tables
- `team-data.js` — character-link requirements and skill descriptions from the 2.0.5 game tables
- `emblem-data.js` — emblem and seasonal skill descriptions, attributes, upgrade changes and battle-mode restrictions from the 2.0.5 tables
- `progression-data.js` — character and weapon progression from the 2.0.5 game tables
- `treasure-data.js` — treasure attributes, qualities and skill descriptions from the 2.0.5 tables
- `skin-data.js` — skin ownership attributes, star progression and skill descriptions from the 2.0.5 tables
- `sigil-statue-data.js` — per-character Sigil nodes and Statue attribute options from the 2.0.5 tables
- `progression.js` — progression unlock and cumulative-attribute calculations
- `loadouts.js` — team loadout snapshot and validation
- `game-math.js` — fixed-point arithmetic for estimated hits
- `damage-simulation.js` — limited normal-hit scenario estimates
- `app.js` — planner logic and rendering
