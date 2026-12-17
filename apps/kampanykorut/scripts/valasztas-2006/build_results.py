"""Builds the 2006 parliamentary election results from the static.valasztas.hu pages.

Usage: python3 build_results.py <folder with round1/ejkMMOO.htm, round1/ljkMM.htm, round2/ejkMMOO.htm, 2010/ejkMMOO.htm>
"""

import html
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
CAMPAIGN = ROOT / "public" / "campaigns" / "2010_az-orban-faktor"
SECOND_ROUND = ROOT.parents[1] / "shared" / "validation" / "fixtures" / "2006_second_round.json"
SEATS = json.loads((ROOT / "scripts" / "valasztokerulet-1990" / "districts.json").read_text(encoding="utf-8"))
SEAT = {(int(d["maz"]), int(d["evk"])): d["seat"] for d in SEATS}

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

CANDIDATE_PARTIES = {
    "FIDESZ-KDNP": "fidesz",
    "MSZP": "mszp",
    "SZDSZ-A MAGYAR LIBERÁLIS PÁRT": "szdsz",
    "MDF": "mdf",
    "MDF-ÖSSZEFOGÁS MEGYÉNKÉRT": "mdf",
    "MDF-M NY P": "mdf",
    "MIÉP-Jobbik": "jobbik_miep",
    "SOMOGYÉRT": "somogyert",
}

# Joint candidates are split between their parties by the county's list votes:
# in this campaign the alliances come from play, not from 2006.
JOINT_CANDIDATES = {
    "MSZP-SZDSZ-A MAGYAR LIBERÁLIS PÁRT": ["mszp", "szdsz"],
    "SZDSZ-A MAGYAR LIBERÁLIS PÁRT-MSZP": ["mszp", "szdsz"],
    "MDF-FIDESZ-KDNP": ["mdf", "fidesz"],
}

# Candidate names come from 2010 (same districts); a party without a 2010
# candidate keeps its 2006 one (SZDSZ did not run in 2010).
CANDIDATES_2010 = {
    "FIDESZ-KDNP": "fidesz",
    "MSZP": "mszp",
    "Jobbik": "jobbik_miep",
    "MDF": "mdf",
    "LEHET MÁS A POLITIKA": "lmp",
}
JOINT_LEADS = {
    "MSZP-SZDSZ-A MAGYAR LIBERÁLIS PÁRT": "mszp",
    "SZDSZ-A MAGYAR LIBERÁLIS PÁRT-MSZP": "szdsz",
    "MDF-FIDESZ-KDNP": "mdf",
}
LIST_PARTIES = [
    ("FIDESZ", "fidesz"),
    ("MSZP", "mszp"),
    ("MAGYAR SZOCIALISTA", "mszp"),
    ("SZDSZ", "szdsz"),
    ("SZABAD DEMOKRATÁK", "szdsz"),
    ("MDF", "mdf"),
    ("MAGYAR DEMOKRATA FÓRUM", "mdf"),
    ("MIÉP", "jobbik_miep"),
]

OTHER = "_other"
# Every party of the 2010 campaign gets a (zero) entry, so swings reach the
# districts where it had no candidate in 2006 (and LMP, which did not exist yet).
CAMPAIGN_PARTIES = ["fidesz", "mszp", "jobbik_miep", "mdf", "szdsz", "lmp"]


def rows(path):
    text = path.read_bytes().decode("cp1250")
    out = []
    for tr in re.findall(r"<tr[^>]*>(.*?)</tr>", text, re.S | re.I):
        cells = re.findall(r"<td[^>]*>(.*?)</td>", tr, re.S | re.I)
        cells = [html.unescape(re.sub(r"<[^>]+>", " ", c)).replace("\xa0", " ") for c in cells]
        out.append([re.sub(r"\s+", " ", c).strip() for c in cells])
    return out


def number(text):
    return int(text.replace(" ", ""))


def registered(table):
    letters = next(i for i, r in enumerate(table) if r[:6] == ["A", "B", "C", "D", "E", "F"])
    return number(table[letters + 1][4])


def results(table, header):
    start = next((i for i, r in enumerate(table) if r[1 : 1 + len(header)] == header), None)
    if start is None:
        return
    for r in table[start + 1 :]:
        if len(r) != len(header) + 2 or not r[0].isdigit():
            break
        yield r[1:]


def list_party(name):
    upper = name.upper()
    return next((pid for prefix, pid in LIST_PARTIES if upper.startswith(prefix)), OTHER)


def split_joint(votes, parties, list_votes):
    weights = [list_votes.get(pid, 0) for pid in parties]
    shares = [votes * w // sum(weights) for w in weights]
    shares[0] += votes - sum(shares)
    return zip(parties, shares)


def candidate_names(path, organisations):
    names = {}
    if not path.exists():
        return names
    for name, support, _, _ in results(rows(path), ["Jelölt neve", "Jelölő szervezet(ek)", "Kapott érvényes szavazat"]):
        pid = organisations.get(support)
        if pid and pid not in names:
            names[pid] = [name]
    return names


def districts(folder, county_lists, all_parties=True, folder_2010=None):
    out = []
    for path in sorted(folder.glob("ejk*.htm")):
        maz, oevk = int(path.stem[3:5]), int(path.stem[5:7])
        table = rows(path)
        votes = {}
        if not any(r[1:3] == ["Jelölt neve", "Jelölő szervezet(ek)"] for r in table):
            continue
        for _, support, v, _ in results(table, ["Jelölt neve", "Jelölő szervezet(ek)", "Kapott érvényes szavazat"]):
            if support in JOINT_CANDIDATES:
                for pid, share in split_joint(number(v), JOINT_CANDIDATES[support], county_lists[maz]):
                    votes[pid] = votes.get(pid, 0) + share
                continue
            pid = CANDIDATE_PARTIES.get(support, OTHER)
            votes[pid] = votes.get(pid, 0) + number(v)
        if all_parties:
            votes = {**dict.fromkeys(CAMPAIGN_PARTIES, 0), **votes}
        row = {
            "megyekod": maz,
            "megye": COUNTY_NAMES[maz],
            "oevk": oevk,
            "telepules": SEAT[(maz, oevk)],
            "valasztopolgar": registered(table),
            "partok": dict(sorted(votes.items(), key=lambda kv: -kv[1])),
        }
        if folder_2010:
            names = {
                **candidate_names(path, {**CANDIDATE_PARTIES, **JOINT_LEADS}),
                **candidate_names(folder_2010 / path.name, CANDIDATES_2010),
            }
            names.pop("somogyert", None)
            row["jeloltek"] = {pid: names[pid] for pid in row["partok"] if pid in names}
        out.append(row)
    return out


def lists(folder):
    out = []
    for path in sorted(folder.glob("ljk*.htm")):
        maz = int(path.stem[3:5])
        votes = {}
        for name, v, _ in results(rows(path), ["Lista neve", "Kapott érvényes szavazat"]):
            pid = list_party(name)
            votes[pid] = votes.get(pid, 0) + number(v)
        votes = {**dict.fromkeys(CAMPAIGN_PARTIES, 0), **votes}
        out.append({"megyekod": maz, "megye": COUNTY_NAMES[maz], "oevk": 0, "partok": votes})
    return out


def write(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def main():
    folder = Path(sys.argv[1])
    list_rows = lists(folder / "round1")
    county_lists = {row["megyekod"]: row["partok"] for row in list_rows}
    write(CAMPAIGN / "oevk_constituency_results.json", districts(folder / "round1", county_lists, folder_2010=folder / "2010"))
    write(CAMPAIGN / "oevk_list_results.json", list_rows)
    write(SECOND_ROUND, districts(folder / "round2", county_lists, all_parties=False))
    totals = {}
    for row in list_rows:
        for pid, v in row["partok"].items():
            totals[pid] = totals.get(pid, 0) + v
    print("partyListVotes:", json.dumps(dict(sorted(totals.items(), key=lambda kv: -kv[1]))))


if __name__ == "__main__":
    main()
