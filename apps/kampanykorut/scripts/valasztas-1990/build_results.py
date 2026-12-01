"""Builds the 1990 parliamentary election results from the valasztas.hu files.

Usage: python3 build_results.py <folder with evkfej.txt, evktet.txt, terfej.txt, tertet.txt>
"""

import json
import sys
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "public" / "campaigns" / "1990"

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

PARTIES = [
    ("mdf", "MDF", "Magyar Demokrata Fórum", "#2e7d32", ["MAGYAR DEMOKRATA FÓRUM"]),
    ("szdsz", "SZDSZ", "Szabad Demokraták Szövetsége", "#1565c0", ["SZABAD DEMOKRATÁK SZÖVETSÉGE"]),
    ("fkgp", "FKgP", "Független Kisgazdapárt", "#9e9d24", ["FÜGG. KISGAZDA FÖLDM. POLG. P.", "FÜGG.KISGAZDA FÖLDM. POLG. P."]),
    ("mszp", "MSZP", "Magyar Szocialista Párt", "#d32f2f", ["MAGYAR SZOCIALISTA PÁRT"]),
    ("fidesz", "Fidesz", "Fiatal Demokraták Szövetsége", "#ef6c00", ["FIATAL DEMOKRATÁK SZÖVETSÉGE"]),
    ("kdnp", "KDNP", "Kereszténydemokrata Néppárt", "#f9a825", ["KERESZTÉNYDEMOKRATA NÉPPÁRT"]),
    ("mszmp", "MSZMP", "Magyar Szocialista Munkáspárt", "#7f0000", ["MAGYAR SZOCIALISTA MUNKÁSPÁRT"]),
    ("mszdp", "MSZDP", "Magyarországi Szociáldemokrata Párt", "#e57373", ["MO.-I SZOCIÁLDEMOKRATA PÁRT"]),
    ("agrar", "ASZ", "Agrárszövetség", "#6d4c41", ["AGRÁRSZÖVETSÉG"]),
    ("hvk", "HVK", "Hazafias Választási Koalíció", "#8d6e63", ["HAZAFIAS VÁLASZTÁSI KOALÍCIÓ"]),
    ("vp", "VP", "Vállalkozók Pártja", "#00838f", ["VÁLLALKOZÓK PÁRTJA"]),
    ("mnp", "MNP", "Magyar Néppárt", "#558b2f", ["MAGYAR NÉPPÁRT"]),
    ("zold", "MZP", "Magyarországi Zöld Párt", "#43a047", ["MAGYARORSZÁGI ZÖLD PÁRT"]),
    ("nkgp", "NKgP", "Nemzeti Kisgazda és Polgári Párt", "#827717", ["NEMZETI KISGAZDA ÉS POLG. PÁRT"]),
    ("szabadsagpart", "Szabadságpárt", "Szabadságpárt", "#5c6bc0", ["SZABADSÁGPÁRT"]),
    ("skk", "SKK", "Somogyi Keresztény Koalíció", "#ffb300", ["SOMOGYI KERESZTÉNY KOALÍCIÓ", "SOMOGYI KERESZTÉNY KOALICIÓ"]),
    ("mszap", "MSZAP", "Magyarországi Szövetkezeti Agrárpárt", "#a1887f", ["MO.-I SZÖVETKEZETI AGRÁRPÁRT"]),
    ("mfp", "MFP", "Magyar Függetlenségi Párt", "#78909c", ["MAGYAR FÜGGETLENSÉGI PÁRT"]),
    ("fmdp", "FMDP", "Független Magyar Demokrata Párt", "#90a4ae", ["FÜGGETL. MAGYAR DEMOKRATA PÁRT"]),
]

JOINT = [
    ("fidesz_szdsz", "Fidesz–SZDSZ", {"fidesz": 50, "szdsz": 50}, ["FIDESZ-SZDSZ"]),
    ("fidesz_kdnp_szdsz", "Fidesz–KDNP–SZDSZ", {"fidesz": 33, "kdnp": 33, "szdsz": 33}, ["FIDESZ-KDNP-SZDSZ"]),
    ("agrar_hvk", "Agrárszövetség–HVK", {"agrar": 50, "hvk": 50}, ["AGRÁRSZÖV.-HAZAFIAS VÁL.KOAL."]),
    ("hvk_mszp", "HVK–MSZP", {"hvk": 50, "mszp": 50}, ["HAZAFIAS VÁL.KOAL.-MSZP"]),
    ("agrar_mszp", "Agrárszövetség–MSZP", {"agrar": 50, "mszp": 50}, ["AGRÁRSZÖVETSÉG-MSZP"]),
    ("agrar_szfv", "Agrárszövetség–SZFV", {"agrar": 50}, ["AGRÁRSZÖVETSÉG-SZÖV.FALU.VIDÉK"]),
]

INDEPENDENT = "FÜGGETLEN JELÖLT"
# The official seat table counts this MSZP-backed winner as independent.
RUN_AS_INDEPENDENT = {"Németh Miklós"}
OTHER = "_other"

BY_NAME = {name: pid for pid, _, _, _, names in PARTIES for name in names}
BY_NAME.update({name: pid for pid, _, _, names in JOINT for name in names})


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
                    pid = BY_NAME.get(support, OTHER)
                votes[pid] = votes.get(pid, 0) + v
                if pid != OTHER:
                    names[pid] = [name]
            rows.append(
                {
                    "megyekod": maz,
                    "megye": COUNTY_NAMES[maz],
                    "oevk": oevk,
                    "telepules": f"{COUNTY_NAMES[maz]} {oevk}.",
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
        pid = BY_NAME[name]
        rows[county(maz)][pid] = int(votes)
    return [
        {"megyekod": maz, "megye": COUNTY_NAMES[maz], "oevk": 0, "partok": votes}
        for maz, votes in sorted(rows.items())
    ]


def parties(independents):
    out = [
        {"id": pid, "name": short, "fullName": full, "color": color}
        for pid, short, full, color, _ in PARTIES
    ]
    out += [
        {"id": pid, "name": name, "color": "#9e9e9e", "jointOf": members}
        for pid, name, members, _ in JOINT
    ]
    out += [
        {"id": f"fuggetlen_{n}", "name": "Független", "color": "#bdbdbd", "independent": True}
        for n in range(1, independents + 1)
    ]
    return out


def write(name, data):
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / name).write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def main():
    folder = Path(sys.argv[1])
    rounds, independents = district_rounds(folder)
    write("oevk_1990_round1.json", rounds["1"])
    write("oevk_1990_round2.json", rounds["2"])
    write("list_1990.json", lists(folder))
    write("parties_1990.json", parties(independents))


if __name__ == "__main__":
    main()
