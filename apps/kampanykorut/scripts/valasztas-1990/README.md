# 1990-es választási eredmények

A `build_results.py` a valasztas.hu 1990-es országgyűlési adatállományaiból (`evkfej.txt`, `evktet.txt`, `terfej.txt`, `tertet.txt`, cp1250 kódolás) frissíti az `1990_rendszervaltas` kampány adatfájljait:

- `oevk_constituency_results.json`: az 1. forduló körzetenként, jelöltnevekkel. A `megyekod` a térkép (`valasztokerulet_1990.json`) számozását követi, ezért a forrás 11–16-os megyekódjait átszámozza. A székhely a `valasztokerulet-1990/districts.json`-ból jön.
- `oevk_list_results.json`: területi listás szavazatok megyénként.
- `shared/validation/fixtures/1990_second_round.json`: a valós 2. forduló a 171 megismételt körzetben, csak az arany teszthez.

A párt-azonosítók a kampány `election_config.json`-jában vannak. A közös jelöltek `jointOf`-fal, a függetlenek `fuggetlen_1`–`fuggetlen_4` néven szerepelnek (1 = a körzet legerősebb független jelöltje az 1. fordulóban). A 4% alatti, mandátumot nem szerző kis pártok `_other`-be kerülnek. Németh Miklós az adatállományban MSZP-s támogatással szerepel, a hivatalos mandátumtábla függetlenként számolja, ezért itt is független.

```sh
python3 apps/kampanykorut/scripts/valasztas-1990/build_results.py <a letöltött txt-k mappája>
npx prettier --write apps/kampanykorut/public/campaigns/1990_rendszervaltas shared/validation/fixtures
```

A `shared/validation/election1990.test.ts` ellenőrzi, hogy a motor a kampány configjával és a valós második fordulóval a hivatalos eredményt adja (static.valasztas.hu/v98stata/1990pmand.htm): MDF 164, SZDSZ 92, FKgP 44, MSZP 33, Fidesz 21, KDNP 21, Agrárszövetség 1, független 6, közös jelölt 4.
