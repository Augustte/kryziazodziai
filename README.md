# Kryžiažodžiai

Lietuviškų kryžiažodžių PWA. Veikia naršyklėje, įsirašo į iPhone, iPad ir Android, sprendžiama ir be interneto.

- Naujas kryžiažodis: failas `puzzles/<id>.json` ir įrašas `puzzles/index.json`.
- `"play": true` žymi žaismą: klausimas rodomas pasvirai su ✱.
- Paleidimas: `python3 -m http.server`. Testai: `node --test`.
- Teminio kryžiažodžio fonas: `theme.art` (`bell`, `wow`, `tail`, `door`; raštai – style.css, `.art-…`). Be jo lieka vienspalvis. Fonas neturi išduoti atsakymo.
- Spalvos: Mini žydra, Midi turkio, Maxi žalia, teminiai violetiniai. `color` kryžiažodžio faile nebenaudojamas.
- Pakeitus appso ikoną, duok failams naują vardą: telefonai senąją ikoną laiko įsiminę.
