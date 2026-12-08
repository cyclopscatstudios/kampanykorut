# A harmadik Magyar Köztársaság (stratégiai): győztes utak

Minden fókuszúthoz egy válaszsor, amellyel mind a 4 fókusz teljesül, és létrejön a kormány. A `winningPaths.test.ts` ezeket játssza végig. Hangolás után: `UPDATE_WINNING_PATHS=1 yarn test winningPaths`.

## MDF: Antall József

1. Duna-gate · 2. A rendszerváltás lezárása · 3. Állambiztonsági múlt · 4. Pártidentitás · 5. Belső hangok · 6. Gazdasági átmenet · 7. Kampányarc, jelszó · 8. Televízió, ismertség · 9. Jelöltállítás · 10. Helyi szervezetek · 11. A jelöltek múltja · 12. Média, nyilvánosság · 13. MSZP és állampárti örökség · 14. Nyugat, nemzetpolitika · 15. Első forduló, március 25. · 16. Az első forduló után · 17. Eldurvuló kampány · 18. Szövetségesek · 19. Visszalépések · 20. Az együttműködés határai · 21. A tábor egyben tartása · 22. Antall–Kis vita · 23. Utolsó napok, részvétel · 24. A választás napja

| Út                                                                       | Partner                                                                                    | Válaszok                       |
| ------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------ | ------------------------------ |
| Nyugodt erő → Kerekasztal útja → Polgári blokk → Jobbközép kormány       | Vörös Vince vagy Vörös Vince + Keresztes Sándor                                            | `DBCAC AABCA AAABB ACAAA BAAA` |
| Nyugodt erő → Kerekasztal útja → Polgári blokk → Nemzeti egység          | Vörös Vince vagy Vörös Vince + Keresztes Sándor                                            | `DBCAC AABCA AAABB ACAAA BAAA` |
| Nyugodt erő → Kerekasztal útja → Nagykoalíció → Közös program            | Tölgyessy Péter                                                                            | `BBAAA AABCA AAAAB AAAAD BAAA` |
| Nyugodt erő → Kerekasztal útja → Nagykoalíció → Nyitott ajtó             | Tölgyessy Péter vagy Vörös Vince vagy Vörös Vince + Keresztes Sándor vagy Keresztes Sándor | `ABAAA AABCA AAAAB AAAAC BAAA` |
| Nyugodt erő → Elszámoltatás → Polgári blokk → Jobbközép kormány          | Vörös Vince vagy Vörös Vince + Keresztes Sándor                                            | `DBCAC AABCA AAABB ACAAA BAAA` |
| Nyugodt erő → Elszámoltatás → Polgári blokk → Nemzeti egység             | Vörös Vince + Keresztes Sándor                                                             | `DBCAC AABCA AAABB ACAAA BAAA` |
| Nyugodt erő → Elszámoltatás → Nagykoalíció → Közös program               | Tölgyessy Péter                                                                            | `BBAAA AABCA AAAAB AAAAB BAAA` |
| Nyugodt erő → Elszámoltatás → Nagykoalíció → Nyitott ajtó                | Tölgyessy Péter vagy Vörös Vince vagy Vörös Vince + Keresztes Sándor vagy Keresztes Sándor | `ABAAA AABCA AAAAB AAAAC BAAA` |
| Nemzeti megújulás → Kerekasztal útja → Polgári blokk → Jobbközép kormány | Vörös Vince vagy Vörös Vince + Keresztes Sándor vagy Keresztes Sándor                      | `BBAAA AABCB AAAAB AAAAA BAAA` |
| Nemzeti megújulás → Kerekasztal útja → Polgári blokk → Nemzeti egység    | Vörös Vince vagy Vörös Vince + Keresztes Sándor vagy Keresztes Sándor                      | `BBAAA AABCB AAAAB AAAAA BAAA` |
| Nemzeti megújulás → Kerekasztal útja → Nagykoalíció → Közös program      | Tölgyessy Péter                                                                            | `DBCAA AABCB AAAAB AAAAB AAAA` |
| Nemzeti megújulás → Kerekasztal útja → Nagykoalíció → Nyitott ajtó       | Vörös Vince vagy Vörös Vince + Keresztes Sándor vagy Keresztes Sándor                      | `ABACA AABCA AAAAB AAAAC BAAA` |
| Nemzeti megújulás → Elszámoltatás → Polgári blokk → Jobbközép kormány    | Vörös Vince vagy Vörös Vince + Keresztes Sándor vagy Keresztes Sándor                      | `BBAAA AABCA AAAAC AAAAA BAAA` |
| Nemzeti megújulás → Elszámoltatás → Polgári blokk → Nemzeti egység       | Vörös Vince vagy Vörös Vince + Keresztes Sándor vagy Keresztes Sándor                      | `BBAAA AABCA AAAAC AAAAA BAAA` |
| Nemzeti megújulás → Elszámoltatás → Nagykoalíció → Közös program         | Tölgyessy Péter                                                                            | `BBAAA AABCA AAAAB AAAAB BAAA` |
| Nemzeti megújulás → Elszámoltatás → Nagykoalíció → Nyitott ajtó          | Vörös Vince vagy Vörös Vince + Keresztes Sándor vagy Keresztes Sándor                      | `ABAAA AABCB AAAAB ACAAC BAAA` |
