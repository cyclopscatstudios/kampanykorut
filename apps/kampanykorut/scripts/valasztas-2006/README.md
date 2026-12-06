# 2006-os választási eredmények

A 2010-es alternatív kampány (`2010_az-orban-faktor`) alapja a 2006-os valós országgyűlési választás: az alternatív történet csak utána (Őszöd) tér el. A körzethatárok 1990 és 2010 között nem változtak, ezért a kampány az 1990-es térképet (`districtMap: "1990"`) és a kétfordulós motort használja.

A `fetch.sh` letölti a static.valasztas.hu `parval2006` archívumából az egyéni körzetek két fordulóját (`ejkMMOO.htm`) és a területi listákat (`ljkMM.htm`), a 2010-es archívumból az első forduló körzeti lapjait, a `build_results.py` ezekből írja:

- `oevk_constituency_results.json`: az 1. forduló körzetenként. A székhely a `valasztokerulet-1990/districts.json`-ból jön. A jelöltnevek a valós 2010-es első fordulóból (`dyn/pv10`, ugyanazok a körzetek) jönnek; ahol egy párt 2010-ben nem indított jelöltet (az SZDSZ sehol), ott a 2006-os jelöltje marad.
- `oevk_list_results.json`: területi listás szavazatok megyénként.
- `shared/validation/fixtures/2006_second_round.json`: a valós 2. forduló, csak az arany teszthez.

Közös jelöltek nincsenek, mert a kampányban a szövetségek a játékon múlnak: a 2006-os MSZP–SZDSZ és MDF–Fidesz–KDNP közös jelöltek szavazatai a megye listás arányában oszlanak meg a pártok között. A Somogyért független (`somogyert`), a többi kis szervezet és a független jelöltek `_other`-ként szerepelnek.

```sh
apps/kampanykorut/scripts/valasztas-2006/fetch.sh /tmp/valasztas-2006
python3 apps/kampanykorut/scripts/valasztas-2006/build_results.py /tmp/valasztas-2006
npx prettier --write apps/kampanykorut/public/campaigns/2010_az-orban-faktor shared/validation/fixtures
```

A `shared/validation/election2006.test.ts` a valós második fordulóval futtatja a motort. A területi mandátumok pontosan a hivatalos eredményt adják (static.valasztas.hu/parval2006/outroot/vdin2/hu/l50.htm). A hivatalos 6 közös jelölti egyéni mandátumból a szétosztás után 3 az MSZP-é, 3 a Fideszé, és ettől az országos lista is kicsit eltér: MSZP 191, Fidesz–KDNP 166, SZDSZ 17, MDF 11, Somogyért 1.
