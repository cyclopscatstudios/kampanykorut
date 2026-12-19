# Rendszerváltás, vagy amit akartok (stratégiai): győztes utak

Minden fókuszúthoz egy válaszsor, amellyel mind a 4 fókusz teljesül, és létrejön a kormány. A `winningPaths.test.ts` ezeket játssza végig. Hangolás után: `UPDATE_WINNING_PATHS=1 yarn test winningPaths`.

Az út neve az ág, amelyre a játék a fordulóponton fut. A `*` jelű fókusz abban az ágban nem teljesülhet, a „nincs kormány” sor pedig egy nem nyerhető ág legjobb útja.

## MDF: Antall József

1. Duna-gate · 2. Pártidentitás · 3. Kampányarc, jelszó · 4. A rendszerváltás lezárása · 5. Állambiztonsági múlt · 6. Belső hangok · 7. Gazdasági átmenet · 8. Televízió, ismertség · 9. Polgári blokk: körzetek · 10. Közös nagygyűlés · 11. A jelöltek múltja · 12. Média, nyilvánosság · 13. MSZP és állampárti örökség · 14. Nyugat, nemzetpolitika · 15. Első forduló, március 25. · 16. Az első forduló után · 17. Eldurvuló kampány · 18. Szövetségesek · 19. Visszalépések · 20. Közös jelöltek · 21. A polgári kormány · 22. Az együttműködés határai · 23. Antall–Kis vita · 24. A választás napja

| Út                                                                    | Partner                                                               | Válaszok                       |
| --------------------------------------------------------------------- | --------------------------------------------------------------------- | ------------------------------ |
| Nyugodt erő → Békés átmenet → Polgári blokk → Jobbközép kormány       | önálló többség                                                        | `BAABA AABCA AAAAC ACAAA AAAA` |
| Nyugodt erő → Elszámoltatás → Polgári blokk → Jobbközép kormány       | önálló többség                                                        | `BAABC AABCA AAAAC AAAAA AAAB` |
| Nemzeti megújulás → Békés átmenet → Polgári blokk → Jobbközép kormány | önálló többség                                                        | `BCABA AABCB AAAAC AAAAA BAAD` |
| Nemzeti megújulás → Elszámoltatás → Polgári blokk → Jobbközép kormány | Vörös Vince vagy Vörös Vince + Keresztes Sándor vagy Keresztes Sándor | `BBABC AABCA AAAAC AAABA AAAD` |

1. Duna-gate · 2. Pártidentitás · 3. Kampányarc, jelszó · 4. A rendszerváltás lezárása · 5. Állambiztonsági múlt · 6. Belső hangok · 7. Gazdasági átmenet · 8. Televízió, ismertség · 9. Polgári blokk: körzetek · 10. Közös nagygyűlés · 11. A jelöltek múltja · 12. Média, nyilvánosság · 13. MSZP és állampárti örökség · 14. Nyugat, nemzetpolitika · 15. Első forduló, március 25. · 16. Az első forduló után · 17. Eldurvuló kampány · 18. Szövetségesek · 19. Visszalépések · 20. Csurka vidéki körútja · 21. Két hang · 22. Az együttműködés határai · 23. Antall–Kis vita · 24. A választás napja

| Út                                                                 | Partner                                                               | Válaszok                       |
| ------------------------------------------------------------------ | --------------------------------------------------------------------- | ------------------------------ |
| Nyugodt erő → Békés átmenet → Polgári blokk → Nemzeti egység       | Vörös Vince vagy Vörös Vince + Keresztes Sándor vagy Keresztes Sándor | `BAABA AABCA AAAAC ACAAA AAAA` |
| Nyugodt erő → Elszámoltatás → Polgári blokk → Nemzeti egység       | önálló többség                                                        | `BAABC AABCB AAAAC AAAAA AAAD` |
| Nemzeti megújulás → Békés átmenet → Polgári blokk → Nemzeti egység | Vörös Vince vagy Vörös Vince + Keresztes Sándor vagy Keresztes Sándor | `BCABA AABCA AAAAC AAAAA AAAD` |
| Nemzeti megújulás → Elszámoltatás → Polgári blokk → Nemzeti egység | Vörös Vince vagy Vörös Vince + Keresztes Sándor vagy Keresztes Sándor | `BBABC AABCA AAAAC AAAAA AAAB` |

1. Duna-gate · 2. Pártidentitás · 3. Kampányarc, jelszó · 4. A rendszerváltás lezárása · 5. Állambiztonsági múlt · 6. Belső hangok · 7. Gazdasági átmenet · 8. Televízió, ismertség · 9. Az antikommunista paktum · 10. Árulást kiáltanak · 11. A jelöltek múltja · 12. Média, nyilvánosság · 13. MSZP és állampárti örökség · 14. Nyugat, nemzetpolitika · 15. Első forduló, március 25. · 16. Az első forduló után · 17. Az SZDSZ ultimátuma · 18. A kisgazda szavazók · 19. Visszalépések · 20. A közös program · 21. A program bemutatása · 22. Meddig tart a paktum? · 23. Antall–Kis vita · 24. A választás napja

| Út                                                                                                | Partner        | Válaszok                       |
| ------------------------------------------------------------------------------------------------- | -------------- | ------------------------------ |
| Nyugodt erő → Békés átmenet → Antikommunista paktum → Közös program                               | önálló többség | `BAABA AABBC AAAAC ACABB CBAD` |
| Nyugodt erő → Elszámoltatás → Antikommunista paktum → Közös program                               | önálló többség | `BAABD AABAA AAAAC ACABA CAAD` |
| Nemzeti megújulás → Békés átmenet → Antikommunista paktum → Közös program                         | Kis János      | `BBABA AABBB AAAAC AAABA CBAB` |
| Nemzeti megújulás → Elszámoltatás → Antikommunista paktum → Közös program                         | Kis János      | `BBABD AABAC AAAAC AAAAA AAAA` |
| Az MSZP a küszöb alatt: Nyugodt erő → Elszámoltatás → Antikommunista paktum → Közös program       | önálló többség | `BAACA AABBC AAAAC ACAAA BBAA` |
| Az MSZP a küszöb alatt: Nemzeti megújulás → Elszámoltatás → Antikommunista paktum → Közös program | Kis János      | `BCABD AABBC AAAAC AAAAA CBAD` |

1. Duna-gate · 2. Pártidentitás · 3. Kampányarc, jelszó · 4. A rendszerváltás lezárása · 5. Állambiztonsági múlt · 6. Belső hangok · 7. Gazdasági átmenet · 8. Televízió, ismertség · 9. Az antikommunista paktum · 10. Árulást kiáltanak · 11. A jelöltek múltja · 12. Média, nyilvánosság · 13. MSZP és állampárti örökség · 14. Nyugat, nemzetpolitika · 15. Első forduló, március 25. · 16. Az első forduló után · 17. Az SZDSZ ultimátuma · 18. A kisgazda szavazók · 19. Visszalépések · 20. Visszaút a kisgazdákhoz · 21. Válasz az SZDSZ-nek · 22. Meddig tart a paktum? · 23. Antall–Kis vita · 24. A választás napja

| Út                                                                       | Partner                                                               | Válaszok                       |
| ------------------------------------------------------------------------ | --------------------------------------------------------------------- | ------------------------------ |
| Nyugodt erő → Békés átmenet → Antikommunista paktum → Nyitott ajtó       | Vörös Vince vagy Vörös Vince + Keresztes Sándor vagy Keresztes Sándor | `BAABA AABBA AAAAC ACAAA AAAA` |
| Nyugodt erő → Elszámoltatás → Antikommunista paktum → Nyitott ajtó       | önálló többség                                                        | `BAABD AABAA AAAAC ACAAA ABAA` |
| Nemzeti megújulás → Békés átmenet → Antikommunista paktum → Nyitott ajtó | Vörös Vince vagy Vörös Vince + Keresztes Sándor vagy Keresztes Sándor | `BBABA AABCA AAAAC ACAAA ABAB` |
| Nemzeti megújulás → Elszámoltatás → Antikommunista paktum → Nyitott ajtó | Vörös Vince vagy Vörös Vince + Keresztes Sándor vagy Keresztes Sándor | `BBACA AABAA AAAAC ACAAA ABAB` |

## SZDSZ: Kis János

1. Duna-gate · 2. Pártidentitás · 3. Kampányarc, jelszó · 4. A rendszerváltás lezárása · 5. Állambiztonsági múlt · 6. Politikus leszek? · 7. Gazdasági átmenet · 8. Beszélő és szamizdat · 9. Közös jelöltek a Fidesszel · 10. Közös kampány · 11. A jelöltek múltja · 12. Média, nyilvánosság · 13. Igazságtétel · 14. Marosvásárhely után · 15. Első forduló, március 25. · 16. Erőforrások a második fordulóra · 17. Apák és fiúk · 18. Közös program · 19. A Fidesz kiszólása · 20. Elvek vagy alku · 21. Az első száz nap · 22. Visszalépések · 23. Antall–Kis vita · 24. A választás napja

| Út                                                             | Partner      | Válaszok                       |
| -------------------------------------------------------------- | ------------ | ------------------------------ |
| Tudjuk → Nincs bocsánat → Liberális blokk → Árnyékkormány      | Orbán Viktor | `BBABB ABABA ADBAA ACACB AACA` |
| Tudjuk → Jogállami elégtétel → Liberális blokk → Árnyékkormány | Orbán Viktor | `BBACB ADAAA BCBAC ACACB AACA` |
| Merjük → Nincs bocsánat → Liberális blokk → Árnyékkormány      | Orbán Viktor | `BBBBB ABAAA ABCAC ACACB AACA` |
| Merjük → Jogállami elégtétel → Liberális blokk → Árnyékkormány | Orbán Viktor | `BBBCB ABAAA BDBAC ACACB AACA` |

1. Duna-gate · 2. Pártidentitás · 3. Kampányarc, jelszó · 4. A rendszerváltás lezárása · 5. Állambiztonsági múlt · 6. Politikus leszek? · 7. Gazdasági átmenet · 8. Beszélő és szamizdat · 9. Közös jelöltek a Fidesszel · 10. Közös kampány · 11. A jelöltek múltja · 12. Média, nyilvánosság · 13. Igazságtétel · 14. Marosvásárhely után · 15. Első forduló, március 25. · 16. Erőforrások a második fordulóra · 17. Apák és fiúk · 18. Közös program · 19. A Fidesz kiszólása · 20. Vidéki körút · 21. Falusi fórumok · 22. Visszalépések · 23. Antall–Kis vita · 24. A választás napja

| Út                                                            | Partner      | Válaszok                       |
| ------------------------------------------------------------- | ------------ | ------------------------------ |
| Tudjuk → Nincs bocsánat → Liberális blokk → Vidéki körút      | Orbán Viktor | `BDABB ADAAA ADBAB ACACA AACA` |
| Tudjuk → Jogállami elégtétel → Liberális blokk → Vidéki körút | Orbán Viktor | `BBACB ABAAA BDBAB ACACA AACA` |
| Merjük → Nincs bocsánat → Liberális blokk → Vidéki körút      | Orbán Viktor | `BBBBB ADAAA ABBAB ACACA AACA` |
| Merjük → Jogállami elégtétel → Liberális blokk → Vidéki körút | Orbán Viktor | `BBBCB ABAAA BDBAB ACACA AACA` |

1. Duna-gate · 2. Pártidentitás · 3. Kampányarc, jelszó · 4. A rendszerváltás lezárása · 5. Állambiztonsági múlt · 6. Politikus leszek? · 7. Gazdasági átmenet · 8. Beszélő és szamizdat · 9. Tárgyalás a kisgazdákkal · 10. Vidéki jelöltek · 11. A jelöltek múltja · 12. Média, nyilvánosság · 13. Igazságtétel · 14. Marosvásárhely után · 15. Első forduló, március 25. · 16. Erőforrások a második fordulóra · 17. Apák és fiúk · 18. A földkérdés · 19. A Fidesz kiszólása · 20. Elvek vagy alku · 21. Az első száz nap · 22. Visszalépések · 23. Antall–Kis vita · 24. A választás napja

| Út                                                         | Partner     | Válaszok                       |
| ---------------------------------------------------------- | ----------- | ------------------------------ |
| Tudjuk → Nincs bocsánat → Polgári híd → Árnyékkormány      | Vörös Vince | `BDABB ABAAB ADBAA ACBCB ACCA` |
| Tudjuk → Jogállami elégtétel → Polgári híd → Árnyékkormány | Vörös Vince | `BBACB ABAAA BBBAA ACBCB ACCA` |
| Merjük → Nincs bocsánat → Polgári híd → Árnyékkormány      | Vörös Vince | `BBBBB ABAAB ACCAA ACBCB ACCA` |
| Merjük → Jogállami elégtétel → Polgári híd → Árnyékkormány | Vörös Vince | `BBBCB ABAAA BDBAC ACBCB ACCA` |

1. Duna-gate · 2. Pártidentitás · 3. Kampányarc, jelszó · 4. A rendszerváltás lezárása · 5. Állambiztonsági múlt · 6. Politikus leszek? · 7. Gazdasági átmenet · 8. Beszélő és szamizdat · 9. Tárgyalás a kisgazdákkal · 10. Vidéki jelöltek · 11. A jelöltek múltja · 12. Média, nyilvánosság · 13. Igazságtétel · 14. Marosvásárhely után · 15. Első forduló, március 25. · 16. Erőforrások a második fordulóra · 17. Apák és fiúk · 18. A földkérdés · 19. A Fidesz kiszólása · 20. Vidéki körút · 21. Falusi fórumok · 22. Visszalépések · 23. Antall–Kis vita · 24. A választás napja

| Út                                                        | Partner     | Válaszok                       |
| --------------------------------------------------------- | ----------- | ------------------------------ |
| Tudjuk → Nincs bocsánat → Polgári híd → Vidéki körút      | Vörös Vince | `BDABB ABAAA ADBAB ACBCA ACCA` |
| Tudjuk → Jogállami elégtétel → Polgári híd → Vidéki körút | Vörös Vince | `BBACB ADAAB BDBAB ACBCA ACCA` |
| Merjük → Nincs bocsánat → Polgári híd → Vidéki körút      | Vörös Vince | `BBBBB ABAAB ADBAD ACBCA ACCA` |
| Merjük → Jogállami elégtétel → Polgári híd → Vidéki körút | Vörös Vince | `BDBCB ADAAB BDBAB ACBCA ACCA` |

## SZDSZ: Tölgyessy Péter

1. Duna-gate · 2. Pártidentitás · 3. Kampányarc, jelszó · 4. A rendszerváltás lezárása · 5. Állambiztonsági múlt · 6. A párt arca, de nem elnöke · 7. Gazdasági átmenet · 8. A kerekasztal jogásza · 9. Közös jelöltek a Fidesszel · 10. Közös kampány · 11. A jelöltek múltja · 12. Média, nyilvánosság · 13. Alkotmány · 14. Marosvásárhely után · 15. Első forduló, március 25. · 16. Erőforrások a második fordulóra · 17. Apák és fiúk · 18. Közös program · 19. A Fidesz kiszólása · 20. Szakértői kormány · 21. Az első száz nap · 22. Visszalépések · 23. Antall–Tölgyessy vita · 24. A választás napja

| Út                                                             | Partner      | Válaszok                       |
| -------------------------------------------------------------- | ------------ | ------------------------------ |
| Tudjuk → Nincs bocsánat → Liberális blokk → Árnyékkormány      | Orbán Viktor | `BDABA BDBCA ABBAA BCACA ACBA` |
| Tudjuk → Jogállami elégtétel → Liberális blokk → Árnyékkormány | Orbán Viktor | `BBACB BDBBA BDBAC BCACA ACBA` |
| Merjük → Nincs bocsánat → Liberális blokk → Árnyékkormány      | Orbán Viktor | `BBBBB BDBAA ADDAD BCACA ACBA` |
| Merjük → Jogállami elégtétel → Liberális blokk → Árnyékkormány | Orbán Viktor | `BBACB BBBAA BDDAD BCACA ACBA` |

1. Duna-gate · 2. Pártidentitás · 3. Kampányarc, jelszó · 4. A rendszerváltás lezárása · 5. Állambiztonsági múlt · 6. A párt arca, de nem elnöke · 7. Gazdasági átmenet · 8. A kerekasztal jogásza · 9. Közös jelöltek a Fidesszel · 10. Közös kampány · 11. A jelöltek múltja · 12. Média, nyilvánosság · 13. Alkotmány · 14. Marosvásárhely után · 15. Első forduló, március 25. · 16. Erőforrások a második fordulóra · 17. Apák és fiúk · 18. Közös program · 19. A Fidesz kiszólása · 20. Vidéki körút · 21. Falusi fórumok · 22. Visszalépések · 23. Antall–Tölgyessy vita · 24. A választás napja

| Út                                                            | Partner      | Válaszok                       |
| ------------------------------------------------------------- | ------------ | ------------------------------ |
| Tudjuk → Nincs bocsánat → Liberális blokk → Vidéki körút      | Orbán Viktor | `BBABB ABBAA ADAAB ACACA AABA` |
| Tudjuk → Jogállami elégtétel → Liberális blokk → Vidéki körút | Orbán Viktor | `BBABC ADBCA BDBAB ACACA AABA` |
| Merjük → Nincs bocsánat → Liberális blokk → Vidéki körút      | Orbán Viktor | `BDBBB BBBAA ADBAB ACACA AABA` |
| Merjük → Jogállami elégtétel → Liberális blokk → Vidéki körút | Orbán Viktor | `BBBCB ABBAA BBBAB ACACA AABA` |

1. Duna-gate · 2. Pártidentitás · 3. Kampányarc, jelszó · 4. A rendszerváltás lezárása · 5. Állambiztonsági múlt · 6. A párt arca, de nem elnöke · 7. Gazdasági átmenet · 8. A kerekasztal jogásza · 9. Tárgyalás a kisgazdákkal · 10. Vidéki jelöltek · 11. A jelöltek múltja · 12. Média, nyilvánosság · 13. Alkotmány · 14. Marosvásárhely után · 15. Első forduló, március 25. · 16. Erőforrások a második fordulóra · 17. Apák és fiúk · 18. A földkérdés · 19. A Fidesz kiszólása · 20. Szakértői kormány · 21. Az első száz nap · 22. Visszalépések · 23. Antall–Tölgyessy vita · 24. A választás napja

| Út                                                         | Partner     | Válaszok                       |
| ---------------------------------------------------------- | ----------- | ------------------------------ |
| Tudjuk → Nincs bocsánat → Polgári híd → Árnyékkormány      | Vörös Vince | `BBABB ABBAB ADAAA ACBCA ACBA` |
| Tudjuk → Jogállami elégtétel → Polgári híd → Árnyékkormány | Vörös Vince | `BBACB ABBAB BDAAA ACBCA ACBA` |
| Merjük → Nincs bocsánat → Polgári híd → Árnyékkormány      | Vörös Vince | `BBBBB ABBAB ADAAA ACBCA ACBA` |
| Merjük → Jogállami elégtétel → Polgári híd → Árnyékkormány | Vörös Vince | `BDBCB ABBAB BDAAA ACBCA ACBA` |

1. Duna-gate · 2. Pártidentitás · 3. Kampányarc, jelszó · 4. A rendszerváltás lezárása · 5. Állambiztonsági múlt · 6. A párt arca, de nem elnöke · 7. Gazdasági átmenet · 8. A kerekasztal jogásza · 9. Tárgyalás a kisgazdákkal · 10. Vidéki jelöltek · 11. A jelöltek múltja · 12. Média, nyilvánosság · 13. Alkotmány · 14. Marosvásárhely után · 15. Első forduló, március 25. · 16. Erőforrások a második fordulóra · 17. Apák és fiúk · 18. A földkérdés · 19. A Fidesz kiszólása · 20. Vidéki körút · 21. Falusi fórumok · 22. Visszalépések · 23. Antall–Tölgyessy vita · 24. A választás napja

| Út                                                        | Partner     | Válaszok                       |
| --------------------------------------------------------- | ----------- | ------------------------------ |
| Tudjuk → Nincs bocsánat → Polgári híd → Vidéki körút      | Vörös Vince | `BBABB ABBAA ADAAB ACBCA ACBA` |
| Tudjuk → Jogállami elégtétel → Polgári híd → Vidéki körút | Vörös Vince | `BDACB ABBAA BDAAB ACBCA ACBA` |
| Merjük → Nincs bocsánat → Polgári híd → Vidéki körút      | Vörös Vince | `BBBBB ABBAB ADAAB ACBCA ACBA` |
| Merjük → Jogállami elégtétel → Polgári híd → Vidéki körút | Vörös Vince | `BBBCB ABBAA BDAAB ACBCA ACBA` |
