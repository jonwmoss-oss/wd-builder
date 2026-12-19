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

The character roster, gear, curios, rune sets and item variants, rune main attributes and level growth, and emblem names, qualities and attributes come from the local data tables in the Wittle Defender 2.0.5 IPA. Gear shows base and purification stats at the selected levels. Upgrade and purification unlock requirements are not enforced. Curios show their three base attributes and named skills from the selected item's pools; changing the curio resets its skills.

Rune-set passive attributes use the game's mixed-tier activation rules in the normal-hit estimate. The rune summary combines main and substats with active set passive attributes and lists active and inactive bonuses for equipped set tiers. A set being active means its piece requirement is met, not that any conditional effect is currently triggered. Seasonal set bonuses are listed separately but are not simulated. Rune substats can be entered as displayed in-game (percent values are in percentage points). Their allowed attributes and maximum counts come from the game tables; exact rolls, upgrades and main-stat restrictions are not validated. The emblem summary combines base attributes; skills remain alongside each emblem and are excluded from that summary. Damage-relevant timed curio and certain emblem skills can be estimated as described below. Triggered rune skills are not simulated.

## Character and weapon progression

Character star attributes, level-growth coefficients, unlocked skills, weapon upgrade attributes and skills, and weapon star skills come from the 2.0.5 tables. Character attributes are the selected star's table values, not the sum of earlier stars. Level-growth coefficients are decoded using the game's fixed-point scale. Attribute-only skill bonuses are combined by skill and target; Ascend effects stack, while other effects are grouped without assuming whether they stack or replace one another. Weapon upgrade attributes are accumulated through the selected level. Weapon star effects require a weapon upgrade level above zero.

The IPA contains weapon progression for 31 of the 47 playable characters; the planner marks other weapons unavailable. Character-star and weapon unlock prerequisites are not enforced, so selections can represent combinations that are not yet attainable in-game. The normal-hit estimate includes character level growth, selected star attributes, weapon upgrade attributes and passive progression skill attributes.

## Team planner

Select one of five slots and choose a character; select Empty to remove one. A character can appear only once. Each character's build is kept independently when switching slots, removing or reselecting a character, for the current browser session. Random build changes only the selected character's build. Refreshing the page resets the unsaved team and builds.

Save named team loadouts to this browser's local storage and load or delete them later. A loadout includes the five slots, selected slot, character builds and per-character simulation assumptions; shared scenario settings are not saved. Saving under an existing name replaces it. Loading replaces the current team and the builds for its characters, while builds for characters outside the loaded team remain available until refresh. Loadouts are local to the browser and device and can be lost when browser storage is cleared.

Character-link names, descriptions and requirements come from the 2.0.5 tables. Links are unlocked when their required characters are present, as in the game's formation logic; other mode-specific restrictions are not modeled.

## Damage scenarios

The damage simulator estimates expected normal-hit damage for each character and the team, using the game's attack/defense curve and critical-hit calculation with neutral target modifiers. It supports single-target PvE, identical-target waves and an identical-target PvP estimate. Set the target's defense, health and critical resistance, the duration, and each character's assumed damage coefficient, hits per second and average targets hit. The default assumes one 100%-ATK hit per second, not the character's actual skill rotation. Hit rate is supplied manually and is not adjusted automatically for attack speed or cooldown effects. Potential damage assumes continuous uptime; time to defeat assumes damage is evenly applied without overkill or downtime.

Base character attack and relevant selected gear, purification, curio, rune and emblem attributes contribute. Character level and star growth, weapon attributes, passive progression skills, passive rune-set attributes, team-wide passive attributes, and class and elemental bonuses are included. Hits are assumed to use the character's element, and targets have zero base elemental and class resistance; passive enemy resistance changes from the team are included.

Enter per-character uptime percentages for the selected character's damage-related main-skill, EX-Weapon and ally-healed curio buffs, and the Zephyr Grace link's dodge buff. Team curio buffs affect each teammate; Zephyr Grace affects its owner only when its link is unlocked. Uptime represents the portion of the encounter with the buff active, not a trigger probability; all uptimes default to zero and are saved with the build. The estimator scales each buff's attributes by uptime before calculating damage. Overlap, crit caps, attack rounding and defense make this an approximation; for duplicate buff groups it uses the highest uptime-weighted bonus, rather than simulating replacement or alternating uptime.

Emblem descriptions and passive skill attributes are taken from the game tables. The estimator also supports Crazy Mask using the wearer's assumed average hero-kill stacks, Shieldbreaker using the shared percentage of hits on shielded targets, and Legion's Horn's bonus to other allies (the strongest horn bonus per recipient). Stacks and shield uptime default to zero; fractional stacks are encounter averages, not an actual in-game stack count. Duplicate Crazy Mask and Shieldbreaker effects use the strongest selected value. Set the emblem battle mode to enforce skill availability: automatic uses Main Level for PvE estimates and Cross Arena for PvP estimates; other available modes can be selected explicitly. Emblem base attributes remain active even when their skills are unavailable. Scenario settings, including battle mode and shield uptime, are not saved with loadouts; Crazy Mask stacks are saved per character.

Captain's Saber uses an EX-Weapon cast interval entered per character. The first cast occurs after that interval and later casts occur at the same interval; each cast adds a game-table-derived stack up to its cap. Damage is averaged over the selected duration, including the buildup. An interval of zero means no casts; old loadouts default to zero. This is a limited event timeline, not a full battle simulation.

Other triggered curio, rune, emblem, character and weapon effects, seasonal emblem bonuses, other link effects, skill damage and rotations, enemy evasion, movement, healing and survival are not simulated. Seasonal emblem descriptions and upgrade references are shown from the IPA but are not simulated. For the 13 seasonal emblem families, Uncommon and Excellent skill records contain no configured effect or numeric values; their base attributes still apply. Extra flat ATK, team damage bonus and the PvP multiplier are manual assumptions. The PvP setting does not simulate an opposing team's attacks or game-mode rules. These scenario results are estimates, not complete PvE or PvP battle simulations.

## Files

- `index.html` — app shell
- `style.css` — UI styling
- `game-data.js` — selected values from the 2.0.5 game tables
- `equipment-data.js` — gear and curio values from the 2.0.5 game tables
- `team-data.js` — character-link requirements and skill descriptions from the 2.0.5 game tables
- `emblem-data.js` — emblem and seasonal skill descriptions, attributes, upgrade changes and battle-mode restrictions from the 2.0.5 tables
- `progression-data.js` — character and weapon progression from the 2.0.5 game tables
- `progression.js` — progression unlock and cumulative-attribute calculations
- `loadouts.js` — team loadout snapshot and validation
- `damage-simulation.js` — limited normal-hit scenario estimates
- `app.js` — planner logic and rendering
