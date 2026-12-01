# 1990-es választási eredmények

A `build_results.py` a valasztas.hu 1990-es országgyűlési adatállományaiból (`evkfej.txt`, `evktet.txt`, `terfej.txt`, `tertet.txt`, cp1250 kódolás) készíti a `public/campaigns/1990/` fájljait:

- `oevk_1990_round1.json`, `oevk_1990_round2.json`: egyéni körzetek fordulónként, a 2. fordulóban csak a 171 megismételt körzet. A `megyekod` a térkép (`valasztokerulet_1990.json`) számozását követi, ezért a forrás 11–16-os megyekódjait átszámozza.
- `list_1990.json`: területi listás szavazatok megyénként.
- `regions_1990.json`: a 20 terület helyszáma az 1989. évi XXXIV. törvény eredeti 2. melléklete szerint (152).
- `parties_1990.json`: listás pártok, közös jelöltek (`jointOf`, a töredék egyenlő arányban oszlik) és függetlenek (`fuggetlen_1` a körzet legerősebb független jelöltje az 1. fordulóban).

Csak területi listán nem induló, egyéni jelöltet állító kis szervezetek szavazatai `_other`-be kerülnek. Németh Miklós az adatállományban MSZP-s támogatással szerepel, a hivatalos mandátumtábla függetlenként számolja, ezért itt is független.

```sh
python3 apps/kampanykorut/scripts/valasztas-1990/build_results.py <a letöltött txt-k mappája>
npx prettier --write apps/kampanykorut/public/campaigns/1990/
```

A `shared/validation/election1990.test.ts` ellenőrzi, hogy a motor a valós második fordulóval a hivatalos eredményt adja (static.valasztas.hu/v98stata/1990pmand.htm): MDF 164, SZDSZ 92, FKgP 44, MSZP 33, Fidesz 21, KDNP 21, Agrárszövetség 1, független 6, közös jelölt 4.
