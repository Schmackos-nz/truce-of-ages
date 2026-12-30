# Truce of Ages

A browser strategy game that runs from the first hearth to pulsar warships over the moon. Realms start at peace and stay that way until something happens.

Play: https://schmackos-nz.github.io/truce-of-ages/

- Eight ages, twelve peoples (humans, dwarves, elves, orcs, merfolk, birdfolk, clockwork, star seers, witches, werewolves, vampires, dragonkin) with their own perks, unique units and voices
- Land, sea, vehicle, air and moon combat
- Diplomacy with reasons you can read: trade pacts, alliances, ultimatums, incidents, truces
- Win by conquest, Wonder, relics, Concord (everyone allied) or score
- Invite friends by link: New game, Invite friends. The host's browser runs the match.

## Develop

    npm install
    npm run build     # bundles src/ into game.js, which is committed and served
    npm test          # rules and full computer matches, no browser
    npm run smoke     # muted headless Chrome checks, pictures in test/shots
