# 2006-os választási eredmények

A 2010-es alternatív kampány (`2010_az-orban-faktor`) alapja a 2006-os valós országgyűlési választás: az alternatív történet csak utána (Őszöd) tér el. A körzethatárok 1990 és 2010 között nem változtak, ezért a kampány az 1990-es térképet (`districtMap: "1990"`) és a kétfordulós motort használja.

A `fetch.sh` letölti a static.valasztas.hu `parval2006` archívumából az egyéni körzetek két fordulóját (`ejkMMOO.htm`) és a területi listákat (`ljkMM.htm`), a `build_results.py` ezekből írja:

- `oevk_constituency_results.json`: az 1. forduló körzetenként, jelöltnevek nélkül (az alternatív 2010-ben mások indulnak). A székhely a `valasztokerulet-1990/districts.json`-ból jön.
- `oevk_list_results.json`: területi listás szavazatok megyénként.
- `shared/validation/fixtures/2006_second_round.json`: a valós 2. forduló, csak az arany teszthez.

A közös jelöltek `mszp_szdsz` és `mdf_fidesz` néven `jointOf`-fal, a Somogyért független (`somogyert`), a többi kis szervezet és a független jelöltek `_other`-ként szerepelnek.

```sh
apps/kampanykorut/scripts/valasztas-2006/fetch.sh /tmp/valasztas-2006
python3 apps/kampanykorut/scripts/valasztas-2006/build_results.py /tmp/valasztas-2006
npx prettier --write apps/kampanykorut/public/campaigns/2010_az-orban-faktor shared/validation/fixtures
```

A `shared/validation/election2006.test.ts` ellenőrzi, hogy a motor a valós második fordulóval a hivatalos eredményt adja (static.valasztas.hu/parval2006/outroot/vdin2/hu/l50.htm): MSZP 186, Fidesz–KDNP 164, SZDSZ 18, MDF 11, MSZP–SZDSZ közös jelölt 6, Somogyért 1.
