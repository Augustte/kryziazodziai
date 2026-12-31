# Kryžiažodžiai

Lietuviškų kryžiažodžių PWA. Veikia naršyklėje, įsirašo į iPhone, iPad ir Android, sprendžiama ir be interneto.

- Naujas kryžiažodis: failas `puzzles/<id>.json` ir `node build.mjs`: jis atnaujina sąrašą ir pats sudeda numerius (`Mini Nr. 5`). Teminiai numerio neturi (`"title": "Mini"`), rodomas temos vardas.
- `"play": true` žymi žaismą: klausimas rodomas pasvirai su ✱.
- Paleidimas: `python3 -m http.server`. Testai: `node --test`.
- Teminio kryžiažodžio fonas: `theme.art` (`bell`, `wow`, `tail`, `door`; style.css, `.art-…`) parenka violetinės atspalvį. Vaizdas už tinklelio (kaip `door` mėnulis) tinka tik retam tinkleliui: tankiame jis virsta dėmėmis. Fonas neturi išduoti atsakymo.
- Spalvos: Mini žydra, Midi turkio, Maxi žalia, teminiai violetiniai. `color` kryžiažodžio faile nebenaudojamas.
- Pakeitus appso ikoną, duok failams naują vardą: telefonai senąją ikoną laiko įsiminę.
