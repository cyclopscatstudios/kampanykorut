# Kampánykörút – <Rövid, beszédes cím>

> **Státusz:** Tervezet | Jóváhagyva | Folyamatban | Megvalósítva
> **Érintett workspace-ek:** `shared` / `apps/kampanykorut` / `apps/campaign-api` / `apps/campaign-maker` / `apps/campaign-mcp`

<!-- Implementáció közbeni eltérések esetén (csak ha releváns):
> **Megvalósítva (<fázis>) – eltérések a tervtől:**
> - ...
-->

## 1. Összefoglaló és cél

Rövid, 3–6 soros összefoglaló: milyen problémát oldunk meg, mi a javasolt megközelítés lényege, és miért most.

**Nem cél (out of scope):**

- ...

## 2. Jelenlegi állapot

Konkrét, ellenőrzött kódhelyek, adatfolyamok és jelenlegi korlátok.

| Fájl / modul      | Jelenlegi felelősség | Miért érintett / mi a korlát |
| ----------------- | -------------------- | ---------------------------- |
| `path/to/file.ts` | ...                  | ...                          |

## 3. Célarchitektúra és kulcsdöntések

### 3.1 Réteghatárok és komponensek

- `shared/domain/` (tiszta, determinisztikus logika): ...
- `shared/types/` / `shared/validation/`: ...
- `apps/kampanykorut/src/logic/application/` / `logic/infra/` / `logic/view/`: ...
- `apps/kampanykorut/src/components/`: ...
- `apps/campaign-api/`: ...

### 3.2 Adatmodellek, típusok és szerződések

Csak a ténylegesen változó típusok, JSON-sémák, IDB táblák vagy API endpointok (RFC 9457 hibakezeléssel, ha API).

### 3.3 Döntések és elvetett alternatívák

- **Döntés:** ... — _Miért:_ ... (_Elvetett alternatíva:_ ..., mert ...)

### 3.4 Invariánsok, migráció, privacy és kompatibilitás

Csak az érintett pontokat tartsd meg:

- **Domain invariánsok:** szavazatösszeg = 1.0, tömegmegmaradás, $\sum \Delta \approx 0$, determinizmus.
- **Migráció és visszafelé kompatibilitás:** meglévő mentések / kampány-JSON-ok kezelése, hibaág.
- **Privacy & analitika:** milyen adat hagyja el az eszközt (vagy expliciten: semmilyen PII / válaszszöveg / politikai választás nem távozik).
- **i18n & mobil UX:** HU/EN kulcsok, `< md` viewport kockázatok.

## 4. Elfogadási kritériumok

Objektíven ellenőrizhető pontok (a `kk-code-review` skill ezek ellen ellenőrzi a diffet):

- [ ] **AC-1:** ...
- [ ] **AC-2:** ...
- [ ] **AC-3:** ...

## 5. Ütemezés

| Fázis | Tartalom | Kockázat | Verifikáció              |
| ----- | -------- | -------- | ------------------------ |
| **A** | ...      | alacsony | `yarn test`, `yarn lint` |
| **B** | ...      | közepes  | ...                      |

## 6. Tesztelési terv

Csak a releváns tesztrétegeket sorold fel konkrét esetekkel:

- **Domain (`shared/domain`, Vitest):** happy path, zero-delta, edge redistribution, determinizmus.
- **Validáció / szimuláció (`shared/validation`, `campaign-mcp`):** `yarn validate:campaigns`, ágak kérdésszáma, playthrough/szimuláció.
- **App réteg (`apps/kampanykorut`, Vitest):** DI singleton cleanup (`vi.restoreAllMocks()`, `localStorage.clear()`, `fake-indexeddb`), loader hidratálás.
- **UI / E2E (Playwright CT / E2E):** konkrét user flow + mobil viewport mérés (`scrollWidth <= innerWidth`, `scrollHeight`).
- **Backend (`apps/campaign-api`, `yarn test:api`):** `fastify.inject`, séma-validáció, `application/problem+json`, `mongodb-memory-server`.

## 7. Nyitott kérdések

- ...
