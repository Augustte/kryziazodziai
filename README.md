# Kryžiažodžiai

Lietuviškų kryžiažodžių PWA. Veikia naršyklėje, įsirašo į iPhone, iPad ir Android, sprendžiama ir be interneto.

- Naujas kryžiažodis: failas `puzzles/<id>.json` ir įrašas `puzzles/index.json`.
- `"play": true` žymi žaismą: klausimas rodomas pasvirai su ✱.
- Paleidimas: `python3 -m http.server`. Testai: `node --test`.
- Teminio kryžiažodžio ikonėlė sąraše: `theme.icon` (`bell`, `wow`, `tail`, `door`; piešiniai – `ICONS`, app.js). Be jos rodomas numeris. Ikonėlė neturi išduoti atsakymo.
- Spalvos: Mini mėlyna, Midi žalia, teminis raudonas, išspręstas auksinis. `color` kryžiažodžio faile nebenaudojamas.
