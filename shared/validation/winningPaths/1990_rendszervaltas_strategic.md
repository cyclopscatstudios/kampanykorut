# A harmadik Magyar Köztársaság (stratégiai): győztes utak

Minden fókuszúthoz egy válaszsor, amellyel mind a 4 fókusz teljesül, és létrejön a kormány. A `winningPaths.test.ts` ezeket játssza végig. Hangolás után: `UPDATE_WINNING_PATHS=1 yarn test winningPaths`.

Az út neve az ág, amelyre a játék a fordulóponton fut. A `*` jelű fókusz abban az ágban nem teljesülhet, a „nincs kormány” sor pedig egy nem nyerhető ág legjobb útja.

## MDF: Antall József

1. Duna-gate · 2. A rendszerváltás lezárása · 3. Állambiztonsági múlt · 4. Pártidentitás · 5. Belső hangok · 6. Gazdasági átmenet · 7. Kampányarc, jelszó · 8. Televízió, ismertség · 9. Jelöltállítás · 10. Helyi szervezetek · 11. A jelöltek múltja · 12. Média, nyilvánosság · 13. MSZP és állampárti örökség · 14. Nyugat, nemzetpolitika · 15. Első forduló, március 25. · 16. Az első forduló után · 17. Eldurvuló kampány · 18. Szövetségesek · 19. Visszalépések · 20. Az együttműködés határai · 21. A tábor egyben tartása · 22. Antall–Kis vita · 23. Utolsó napok, részvétel · 24. A választás napja

| Út                                                                       | Partner                                                               | Válaszok                       |
| ------------------------------------------------------------------------ | --------------------------------------------------------------------- | ------------------------------ |
| Nyugodt erő → Kerekasztal útja → Polgári blokk → Jobbközép kormány       | Vörös Vince vagy Vörös Vince + Keresztes Sándor                       | `DBCAC AABCA AAABB ACAAA BAAA` |
| Nyugodt erő → Kerekasztal útja → Polgári blokk → Nemzeti egység          | Vörös Vince vagy Vörös Vince + Keresztes Sándor                       | `DBCAC AABCA AAABB ACAAA BAAA` |
| Nyugodt erő → Elszámoltatás → Polgári blokk → Jobbközép kormány          | Vörös Vince vagy Vörös Vince + Keresztes Sándor                       | `DBCAC AABCA AAABB ACAAA BAAA` |
| Nyugodt erő → Elszámoltatás → Polgári blokk → Nemzeti egység             | Vörös Vince + Keresztes Sándor                                        | `DBCAC AABCA AAABB ACAAA BAAA` |
| Nemzeti megújulás → Kerekasztal útja → Polgári blokk → Jobbközép kormány | Vörös Vince vagy Vörös Vince + Keresztes Sándor vagy Keresztes Sándor | `BBAAA AABCB AAAAB AAAAA BAAA` |
| Nemzeti megújulás → Kerekasztal útja → Polgári blokk → Nemzeti egység    | Vörös Vince vagy Vörös Vince + Keresztes Sándor vagy Keresztes Sándor | `BBAAA AABCB AAAAB AAAAA BAAA` |
| Nemzeti megújulás → Elszámoltatás → Polgári blokk → Jobbközép kormány    | Vörös Vince vagy Vörös Vince + Keresztes Sándor vagy Keresztes Sándor | `BBAAA AABCA AAAAC AAAAA BAAA` |
| Nemzeti megújulás → Elszámoltatás → Polgári blokk → Nemzeti egység       | Vörös Vince vagy Vörös Vince + Keresztes Sándor vagy Keresztes Sándor | `BBAAA AABCA AAAAC AAAAA BAAA` |

1. Duna-gate · 2. A rendszerváltás lezárása · 3. Állambiztonsági múlt · 4. Pártidentitás · 5. Belső hangok · 6. Gazdasági átmenet · 7. Kampányarc, jelszó · 8. Televízió, ismertség · 9. Jelöltállítás · 10. Helyi szervezetek · 11. A jelöltek múltja · 12. Média, nyilvánosság · 13. MSZP és állampárti örökség · 14. Nyugat, nemzetpolitika · 15. Első forduló, március 25. · 16. Az első forduló után · 17. Az SZDSZ ultimátuma · 18. Szövetségesek · 19. Visszalépések · 20. Az együttműködés határai · 21. A tábor egyben tartása · 22. Antall–Kis vita · 23. Utolsó napok, részvétel · 24. A választás napja

| Út                                                                                       | Partner         | Válaszok                       |
| ---------------------------------------------------------------------------------------- | --------------- | ------------------------------ |
| Nyugodt erő → Kerekasztal útja → Nagykoalíció → Közös program                            | Tölgyessy Péter | `BBAAA AABCB AAAAC ACABD AABA` |
| Nyugodt erő → Kerekasztal útja → Nagykoalíció → Nyitott ajtó                             | Tölgyessy Péter | `ABAAA AABCB AAAAC AAAAC BAAA` |
| Nyugodt erő → Elszámoltatás → Nagykoalíció → Közös program                               | önálló többség  | `BBAAA AABCC AAAAC ACAAB AABD` |
| Nyugodt erő → Elszámoltatás → Nagykoalíció → Nyitott ajtó                                | Tölgyessy Péter | `ABAAA AABCA AAAAB AAAAC BAAA` |
| Nemzeti megújulás → Kerekasztal útja → Nagykoalíció → Közös program                      | Tölgyessy Péter | `BBAAA AABCB AAAAC AAAAB AABA` |
| Nemzeti megújulás → Kerekasztal útja → Nagykoalíció → Nyitott ajtó                       | Vörös Vince     | `ABAAA AABCC AAAAD ABAAC AABB` |
| Nemzeti megújulás → Elszámoltatás → Nagykoalíció → Közös program                         | Tölgyessy Péter | `BBAAA AABCA AAAAB AAAAB BAAA` |
| Nemzeti megújulás → Elszámoltatás → Nagykoalíció → Nyitott ajtó                          | Tölgyessy Péter | `ABAAA AABCB AAAAC AAAAC AABB` |
| Az MSZP a küszöb alatt: Nyugodt erő → Elszámoltatás → Nagykoalíció → Közös program       | Tölgyessy Péter | `BCAAA AABCC AACAC ACAAD BAAA` |
| Az MSZP a küszöb alatt: Nemzeti megújulás → Elszámoltatás → Nagykoalíció → Közös program | Tölgyessy Péter | `BCDAA AABCB AAAAC ACAAD BAAA` |
