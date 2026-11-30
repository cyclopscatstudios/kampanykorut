# 1990-es választókerület-térkép

A `valasztokerulet_1990.json` az 1990 és 2010 között használt 176 egyéni választókerületet rajzolja ki (`maz` 01–20 a 2011-es megyekódok szerint, `evk` a megyén belüli sorszám). A körzetbeosztás forrása a 2/1990. (I. 11.) MT rendelet. A határok forrása a Wikimedia Commons „Választókerületek 1990-2011.png” térképe. A felhasználás és a forrásmegjelölés feltételei a fájl Commons-oldalán vannak.

A `build_map.py` a PNG fehér területeiből rajzolja ki a körzeteket. A `districts.json` minden körzethez megadja a székhelyét, a településeit és egy vagy több pixelpontot a képen, ezekből a pontokból indul a kitöltés. A fő térképet a 2011-es OEVK-térkép országhatárára, a jobb alsó budapesti kiemelést a 2011-es budapesti körzetek határára vetíti. Mivel a térképformátum nem kezel lyukat, a körülzárt körzetek (például Zalaegerszeg, Kaposvár) körül egy hajszálvékony rés köti össze a lyukat a külső határral.

```sh
pip install opencv-python-headless pillow numpy shapely
python3 apps/kampanykorut/scripts/valasztokerulet-1990/build_map.py <letöltött png>
```

Bizonytalan pontok: a több körzetre osztott városokon belül a sorszámok, a budapesti kerülethatárt átlépő körzetek pontos számozása, és a Pest megyei 13. körzet székhelye. Ezeket a valós 1990-es körzeti eredményekkel érdemes egyeztetni.

A configban: `"districtMap": "1990"`, a körzeti adatsorok `megyekod` 1–20, `oevk` a megyén belüli sorszám.
