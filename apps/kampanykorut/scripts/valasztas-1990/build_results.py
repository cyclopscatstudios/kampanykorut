"""Builds the 1990 parliamentary election results from the valasztas.hu files.

Usage: python3 build_results.py <folder with evkfej.txt, evktet.txt, terfej.txt, tertet.txt>
"""

import json
import sys
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
CAMPAIGN = ROOT / "public" / "campaigns" / "1990_rendszervaltas"
SECOND_ROUND = ROOT.parents[1] / "shared" / "validation" / "fixtures" / "1990_second_round.json"
SEATS = json.loads((ROOT / "scripts" / "valasztokerulet-1990" / "districts.json").read_text(encoding="utf-8"))
SEAT = {(int(d["maz"]), int(d["evk"])): d["seat"] for d in SEATS}

# The 1990 files number Jász-Nagykun-Szolnok 16, the map orders the counties by name.
MAP_COUNTY = {11: 12, 12: 13, 13: 14, 14: 15, 15: 16, 16: 11}

COUNTY_NAMES = {
    1: "Budapest",
    2: "Baranya",
    3: "Bács-Kiskun",
    4: "Békés",
    5: "Borsod-Abaúj-Zemplén",
    6: "Csongrád",
    7: "Fejér",
    8: "Győr-Moson-Sopron",
    9: "Hajdú-Bihar",
    10: "Heves",
    11: "Jász-Nagykun-Szolnok",
    12: "Komárom-Esztergom",
    13: "Nógrád",
    14: "Pest",
    15: "Somogy",
    16: "Szabolcs-Szatmár-Bereg",
    17: "Tolna",
    18: "Vas",
    19: "Veszprém",
    20: "Zala",
}

PARTY_IDS = {
    "MAGYAR DEMOKRATA FÓRUM": "mdf",
    "SZABAD DEMOKRATÁK SZÖVETSÉGE": "szdsz",
    "FÜGG. KISGAZDA FÖLDM. POLG. P.": "fkgp",
    "FÜGG.KISGAZDA FÖLDM. POLG. P.": "fkgp",
    "MAGYAR SZOCIALISTA PÁRT": "mszp",
    "FIATAL DEMOKRATÁK SZÖVETSÉGE": "fidesz",
    "KERESZTÉNYDEMOKRATA NÉPPÁRT": "kdnp",
    "MAGYAR SZOCIALISTA MUNKÁSPÁRT": "mszmp",
    "MO.-I SZOCIÁLDEMOKRATA PÁRT": "mszdp",
    "AGRÁRSZÖVETSÉG": "agrar",
    "HAZAFIAS VÁLASZTÁSI KOALÍCIÓ": "hvk",
    "VÁLLALKOZÓK PÁRTJA": "vp",
    "FIDESZ-SZDSZ": "fidesz_szdsz",
    "FIDESZ-KDNP-SZDSZ": "fidesz_kdnp_szdsz",
    "AGRÁRSZÖV.-HAZAFIAS VÁL.KOAL.": "agrar_hvk",
    "HAZAFIAS VÁL.KOAL.-MSZP": "hvk_mszp",
    "AGRÁRSZÖVETSÉG-MSZP": "agrar_mszp",
    "AGRÁRSZÖVETSÉG-SZÖV.FALU.VIDÉK": "agrar_szfv",
}

INDEPENDENT = "FÜGGETLEN JELÖLT"
# The official seat table counts this MSZP-backed winner as independent.
RUN_AS_INDEPENDENT = {"Németh Miklós"}
OTHER = "_other"



def read(folder, name):
    text = (folder / name).read_bytes().decode("cp1250")
    return [[cell.strip() for cell in line.split("|")] for line in text.splitlines() if line.strip()]


def county(code):
    code = int(code)
    return MAP_COUNTY.get(code, code)


def title(name):
    return " ".join(
        "-".join(part[:1].upper() + part[1:].lower() for part in word.split("-"))
        for word in name.split()
    )


def candidate(prefix, name):
    return title(f"{prefix} {name}".strip())


def district_rounds(folder):
    heads = {}
    for row in read(folder, "evkfej.txt"):
        rnd, maz, _, oevk = row[:4]
        heads[(rnd, county(maz), int(oevk))] = int(row[7])

    rounds = {"1": defaultdict(list), "2": defaultdict(list)}
    for rnd, maz, _, oevk, prefix, name, votes, support in read(folder, "evktet.txt"):
        name = candidate(prefix, name)
        if name in RUN_AS_INDEPENDENT:
            support = INDEPENDENT
        rounds[rnd][(county(maz), int(oevk))].append((name, int(votes), support))

    independent_ids = {}
    for key, candidates in rounds["1"].items():
        ranked = sorted((c for c in candidates if c[2] == INDEPENDENT), key=lambda c: -c[1])
        for n, (name, _, _) in enumerate(ranked, 1):
            independent_ids[(key, name)] = f"fuggetlen_{n}"
    independents = max((int(pid.split("_")[1]) for pid in independent_ids.values()), default=0)

    out = {}
    for rnd, districts in rounds.items():
        rows = []
        for (maz, oevk), candidates in sorted(districts.items()):
            votes, names = {}, {}
            for name, v, support in sorted(candidates, key=lambda c: -c[1]):
                if support == INDEPENDENT:
                    pid = independent_ids[((maz, oevk), name)]
                else:
                    pid = PARTY_IDS.get(support, OTHER)
                votes[pid] = votes.get(pid, 0) + v
                if pid != OTHER:
                    names[pid] = [name]
            rows.append(
                {
                    "megyekod": maz,
                    "megye": COUNTY_NAMES[maz],
                    "oevk": oevk,
                    "telepules": SEAT[(maz, oevk)],
                    "valasztopolgar": heads[(rnd, maz, oevk)],
                    "partok": votes,
                    "jeloltek": names,
                }
            )
        out[rnd] = rows
    return out, independents


def lists(folder):
    rows = defaultdict(dict)
    for _, maz, _, name, votes in read(folder, "tertet.txt"):
        pid = PARTY_IDS.get(name, OTHER)
        rows[county(maz)][pid] = rows[county(maz)].get(pid, 0) + int(votes)
    return [
        {"megyekod": maz, "megye": COUNTY_NAMES[maz], "oevk": 0, "partok": votes}
        for maz, votes in sorted(rows.items())
    ]


def write(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def main():
    folder = Path(sys.argv[1])
    rounds, independents = district_rounds(folder)
    write(CAMPAIGN / "oevk_constituency_results.json", rounds["1"])
    write(CAMPAIGN / "oevk_list_results.json", lists(folder))
    write(SECOND_ROUND, rounds["2"])
    print("independents per district:", independents)


if __name__ == "__main__":
    main()
