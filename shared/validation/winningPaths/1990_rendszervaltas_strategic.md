# Rendszerváltás, vagy amit akartok (stratégiai): győztes utak

Minden fókuszúthoz egy válaszsor, amellyel mind a 4 fókusz teljesül, és létrejön a kormány. A `winningPaths.test.ts` ezeket játssza végig. Hangolás után: `UPDATE_WINNING_PATHS=1 yarn test winningPaths`.

Az út neve az ág, amelyre a játék a fordulóponton fut. A `*` jelű fókusz abban az ágban nem teljesülhet, a „nincs kormány” sor pedig egy nem nyerhető ág legjobb útja.

## MDF: Antall József

1. Duna-gate · 2. Gazdasági átmenet · 3. Pártidentitás · 4. Kampányarc, jelszó · 5. A rendszerváltás lezárása · 6. Állambiztonsági múlt · 7. Belső hangok · 8. Televízió, ismertség · 9. Polgári blokk: körzetek · 10. Közös nagygyűlés · 11. A jelöltek múltja · 12. Média, nyilvánosság · 13. MSZP és állampárti örökség · 14. Nyugat, nemzetpolitika · 15. Első forduló, március 25. · 16. Az első forduló után · 17. Eldurvuló kampány · 18. Szövetségesek · 19. Visszalépések · 20. Az együttműködés határai · 21. Közös jelöltek · 22. A polgári kormány · 23. Antall–Kis vita · 24. A választás napja

| Út                                                                    | Partner                                                               | Válaszok                       |
| --------------------------------------------------------------------- | --------------------------------------------------------------------- | ------------------------------ |
| Nyugodt erő → Békés átmenet → Polgári blokk → Jobbközép kormány       | önálló többség                                                        | `BAAAB AABCA AAAAC ACAAA AAAA` |
| Nyugodt erő → Elszámoltatás → Polgári blokk → Jobbközép kormány       | önálló többség                                                        | `BAAAB CABCA AAAAC AAAAA AAAB` |
| Nemzeti megújulás → Békés átmenet → Polgári blokk → Jobbközép kormány | önálló többség                                                        | `BACAB AABCB AAAAC AAAAA ABAD` |
| Nemzeti megújulás → Elszámoltatás → Polgári blokk → Jobbközép kormány | Vörös Vince vagy Vörös Vince + Keresztes Sándor vagy Keresztes Sándor | `BABAB CABCA AAAAC AAABA AAAD` |

1. Duna-gate · 2. Gazdasági átmenet · 3. Pártidentitás · 4. Kampányarc, jelszó · 5. A rendszerváltás lezárása · 6. Állambiztonsági múlt · 7. Belső hangok · 8. Televízió, ismertség · 9. Polgári blokk: körzetek · 10. Közös nagygyűlés · 11. A jelöltek múltja · 12. Média, nyilvánosság · 13. MSZP és állampárti örökség · 14. Nyugat, nemzetpolitika · 15. Első forduló, március 25. · 16. Az első forduló után · 17. Eldurvuló kampány · 18. Szövetségesek · 19. Visszalépések · 20. Az együttműködés határai · 21. Csurka vidéki körútja · 22. Két hang · 23. Antall–Kis vita · 24. A választás napja

| Út                                                                 | Partner                                                               | Válaszok                       |
| ------------------------------------------------------------------ | --------------------------------------------------------------------- | ------------------------------ |
| Nyugodt erő → Békés átmenet → Polgári blokk → Nemzeti egység       | Vörös Vince vagy Vörös Vince + Keresztes Sándor vagy Keresztes Sándor | `BAAAB AABCA AAAAC ACAAA AAAA` |
| Nyugodt erő → Elszámoltatás → Polgári blokk → Nemzeti egység       | önálló többség                                                        | `BAAAB CABCB AAAAC AAAAA AAAD` |
| Nemzeti megújulás → Békés átmenet → Polgári blokk → Nemzeti egység | Vörös Vince vagy Vörös Vince + Keresztes Sándor vagy Keresztes Sándor | `BACAB AABCA AAAAC AAAAA AAAD` |
| Nemzeti megújulás → Elszámoltatás → Polgári blokk → Nemzeti egység | Vörös Vince vagy Vörös Vince + Keresztes Sándor vagy Keresztes Sándor | `BABAB CABCA AAAAC AAAAA AAAB` |

1. Duna-gate · 2. Gazdasági átmenet · 3. Pártidentitás · 4. Kampányarc, jelszó · 5. A rendszerváltás lezárása · 6. Állambiztonsági múlt · 7. Belső hangok · 8. Televízió, ismertség · 9. Az antikommunista paktum · 10. Árulást kiáltanak · 11. A jelöltek múltja · 12. Média, nyilvánosság · 13. MSZP és állampárti örökség · 14. Nyugat, nemzetpolitika · 15. Első forduló, március 25. · 16. Az első forduló után · 17. Az SZDSZ ultimátuma · 18. A kisgazda szavazók · 19. Visszalépések · 20. Meddig tart a paktum? · 21. A közös program · 22. A program bemutatása · 23. Antall–Kis vita · 24. A választás napja

| Út                                                                                                | Partner        | Válaszok                       |
| ------------------------------------------------------------------------------------------------- | -------------- | ------------------------------ |
| Nyugodt erő → Békés átmenet → Antikommunista paktum → Közös program                               | önálló többség | `BAAAB AABBC AAAAC ACABB BCAD` |
| Nyugodt erő → Elszámoltatás → Antikommunista paktum → Közös program                               | önálló többség | `BAAAB DABAA AAAAC ACABA ACAD` |
| Nemzeti megújulás → Békés átmenet → Antikommunista paktum → Közös program                         | Kis János      | `BABAB AABBB AAAAC AAABB ACAB` |
| Nemzeti megújulás → Elszámoltatás → Antikommunista paktum → Közös program                         | Kis János      | `BABAB DABAC AAAAC AAAAA AAAA` |
| Az MSZP a küszöb alatt: Nyugodt erő → Elszámoltatás → Antikommunista paktum → Közös program       | önálló többség | `BAAAC AABBC AAAAC ACAAB ABAA` |
| Az MSZP a küszöb alatt: Nemzeti megújulás → Elszámoltatás → Antikommunista paktum → Közös program | Kis János      | `BACAB DABBC AAAAC AAAAB ACAD` |

1. Duna-gate · 2. Gazdasági átmenet · 3. Pártidentitás · 4. Kampányarc, jelszó · 5. A rendszerváltás lezárása · 6. Állambiztonsági múlt · 7. Belső hangok · 8. Televízió, ismertség · 9. Az antikommunista paktum · 10. Árulást kiáltanak · 11. A jelöltek múltja · 12. Média, nyilvánosság · 13. MSZP és állampárti örökség · 14. Nyugat, nemzetpolitika · 15. Első forduló, március 25. · 16. Az első forduló után · 17. Az SZDSZ ultimátuma · 18. A kisgazda szavazók · 19. Visszalépések · 20. Meddig tart a paktum? · 21. Visszaút a kisgazdákhoz · 22. Válasz az SZDSZ-nek · 23. Antall–Kis vita · 24. A választás napja

| Út                                                                       | Partner                                                               | Válaszok                       |
| ------------------------------------------------------------------------ | --------------------------------------------------------------------- | ------------------------------ |
| Nyugodt erő → Békés átmenet → Antikommunista paktum → Nyitott ajtó       | Vörös Vince vagy Vörös Vince + Keresztes Sándor vagy Keresztes Sándor | `BAAAB AABBA AAAAC ACAAA AAAA` |
| Nyugodt erő → Elszámoltatás → Antikommunista paktum → Nyitott ajtó       | önálló többség                                                        | `BAAAB DABAA AAAAC ACAAB AAAA` |
| Nemzeti megújulás → Békés átmenet → Antikommunista paktum → Nyitott ajtó | Vörös Vince vagy Vörös Vince + Keresztes Sándor vagy Keresztes Sándor | `BABAB AABCA AAAAC ACAAB AAAB` |
| Nemzeti megújulás → Elszámoltatás → Antikommunista paktum → Nyitott ajtó | Vörös Vince vagy Vörös Vince + Keresztes Sándor vagy Keresztes Sándor | `BABAC AABAA AAAAC ACAAB AAAB` |

## SZDSZ: Kis János

1. Duna-gate · 2. Gazdasági átmenet · 3. Pártidentitás · 4. Kampányarc, jelszó · 5. A rendszerváltás lezárása · 6. Állambiztonsági múlt · 7. Politikus leszek? · 8. Beszélő és szamizdat · 9. Közös jelöltek a Fidesszel · 10. Közös kampány · 11. A jelöltek múltja · 12. Média, nyilvánosság · 13. Igazságtétel · 14. Marosvásárhely után · 15. Első forduló, március 25. · 16. Erőforrások a második fordulóra · 17. Apák és fiúk · 18. Közös program · 19. A Fidesz kiszólása · 20. Visszalépések · 21. Elvek vagy alku · 22. Az első száz nap · 23. Antall–Kis vita · 24. A választás napja

| Út                                                             | Partner      | Válaszok                       |
| -------------------------------------------------------------- | ------------ | ------------------------------ |
| Tudjuk → Nincs bocsánat → Liberális blokk → Árnyékkormány      | Orbán Viktor | `BBBAB BAABA ADBAA ACACA BACA` |
| Tudjuk → Jogállami elégtétel → Liberális blokk → Árnyékkormány | Orbán Viktor | `BDBAC BAAAA BCBAC ACACA BACA` |
| Merjük → Nincs bocsánat → Liberális blokk → Árnyékkormány      | Orbán Viktor | `BBBBB BAAAA ABCAC ACACA BACA` |
| Merjük → Jogállami elégtétel → Liberális blokk → Árnyékkormány | Orbán Viktor | `BBBBC BAAAA BDBAC ACACA BACA` |

1. Duna-gate · 2. Gazdasági átmenet · 3. Pártidentitás · 4. Kampányarc, jelszó · 5. A rendszerváltás lezárása · 6. Állambiztonsági múlt · 7. Politikus leszek? · 8. Beszélő és szamizdat · 9. Közös jelöltek a Fidesszel · 10. Közös kampány · 11. A jelöltek múltja · 12. Média, nyilvánosság · 13. Igazságtétel · 14. Marosvásárhely után · 15. Első forduló, március 25. · 16. Erőforrások a második fordulóra · 17. Apák és fiúk · 18. Közös program · 19. A Fidesz kiszólása · 20. Visszalépések · 21. Vidéki körút · 22. Falusi fórumok · 23. Antall–Kis vita · 24. A választás napja

| Út                                                            | Partner      | Válaszok                       |
| ------------------------------------------------------------- | ------------ | ------------------------------ |
| Tudjuk → Nincs bocsánat → Liberális blokk → Vidéki körút      | Orbán Viktor | `BDDAB BAAAA ADBAB ACACA AACA` |
| Tudjuk → Jogállami elégtétel → Liberális blokk → Vidéki körút | Orbán Viktor | `BBBAC BAAAA BDBAB ACACA AACA` |
| Merjük → Nincs bocsánat → Liberális blokk → Vidéki körút      | Orbán Viktor | `BDBBB BAAAA ABBAB ACACA AACA` |
| Merjük → Jogállami elégtétel → Liberális blokk → Vidéki körút | Orbán Viktor | `BBBBC BAAAA BDBAB ACACA AACA` |

1. Duna-gate · 2. Gazdasági átmenet · 3. Pártidentitás · 4. Kampányarc, jelszó · 5. A rendszerváltás lezárása · 6. Állambiztonsági múlt · 7. Politikus leszek? · 8. Beszélő és szamizdat · 9. Tárgyalás a kisgazdákkal · 10. Vidéki jelöltek · 11. A jelöltek múltja · 12. Média, nyilvánosság · 13. Igazságtétel · 14. Marosvásárhely után · 15. Első forduló, március 25. · 16. Erőforrások a második fordulóra · 17. Apák és fiúk · 18. A földkérdés · 19. A Fidesz kiszólása · 20. Visszalépések · 21. Elvek vagy alku · 22. Az első száz nap · 23. Antall–Kis vita · 24. A választás napja

| Út                                                         | Partner     | Válaszok                       |
| ---------------------------------------------------------- | ----------- | ------------------------------ |
| Tudjuk → Nincs bocsánat → Polgári híd → Árnyékkormány      | Vörös Vince | `BBDAB BAAAB ADBAA ACBCC BACA` |
| Tudjuk → Jogállami elégtétel → Polgári híd → Árnyékkormány | Vörös Vince | `BBBAC BAAAA BBBAA ACBCC BACA` |
| Merjük → Nincs bocsánat → Polgári híd → Árnyékkormány      | Vörös Vince | `BBBBB BAAAB ACCAA ACBCC BACA` |
| Merjük → Jogállami elégtétel → Polgári híd → Árnyékkormány | Vörös Vince | `BBBBC BAAAA BDBAC ACBCC BACA` |

1. Duna-gate · 2. Gazdasági átmenet · 3. Pártidentitás · 4. Kampányarc, jelszó · 5. A rendszerváltás lezárása · 6. Állambiztonsági múlt · 7. Politikus leszek? · 8. Beszélő és szamizdat · 9. Tárgyalás a kisgazdákkal · 10. Vidéki jelöltek · 11. A jelöltek múltja · 12. Média, nyilvánosság · 13. Igazságtétel · 14. Marosvásárhely után · 15. Első forduló, március 25. · 16. Erőforrások a második fordulóra · 17. Apák és fiúk · 18. A földkérdés · 19. A Fidesz kiszólása · 20. Visszalépések · 21. Vidéki körút · 22. Falusi fórumok · 23. Antall–Kis vita · 24. A választás napja

| Út                                                        | Partner     | Válaszok                       |
| --------------------------------------------------------- | ----------- | ------------------------------ |
| Tudjuk → Nincs bocsánat → Polgári híd → Vidéki körút      | Vörös Vince | `BBDAB BAAAA ADBAB ACBCC AACA` |
| Tudjuk → Jogállami elégtétel → Polgári híd → Vidéki körút | Vörös Vince | `BDBAC BAAAB BDBAB ACBCC AACA` |
| Merjük → Nincs bocsánat → Polgári híd → Vidéki körút      | Vörös Vince | `BBBBB BAAAB ADBAD ACBCC AACA` |
| Merjük → Jogállami elégtétel → Polgári híd → Vidéki körút | Vörös Vince | `BDDBC BAAAB BDBAB ACBCC AACA` |

## SZDSZ: Tölgyessy Péter

1. Duna-gate · 2. Gazdasági átmenet · 3. Pártidentitás · 4. Kampányarc, jelszó · 5. A rendszerváltás lezárása · 6. Állambiztonsági múlt · 7. A párt arca, de nem elnöke · 8. A kerekasztal jogásza · 9. Közös jelöltek a Fidesszel · 10. Közös kampány · 11. A jelöltek múltja · 12. Média, nyilvánosság · 13. Alkotmány · 14. Marosvásárhely után · 15. Első forduló, március 25. · 16. Erőforrások a második fordulóra · 17. Apák és fiúk · 18. Közös program · 19. A Fidesz kiszólása · 20. Visszalépések · 21. Szakértői kormány · 22. Az első száz nap · 23. Antall–Tölgyessy vita · 24. A választás napja

| Út                                                             | Partner      | Válaszok                       |
| -------------------------------------------------------------- | ------------ | ------------------------------ |
| Tudjuk → Nincs bocsánat → Liberális blokk → Árnyékkormány      | Orbán Viktor | `BDDAB ABBCA ABBAA BCACC AABA` |
| Tudjuk → Jogállami elégtétel → Liberális blokk → Árnyékkormány | Orbán Viktor | `BDBAC BBBBA BDBAC BCACC AABA` |
| Merjük → Nincs bocsánat → Liberális blokk → Árnyékkormány      | Orbán Viktor | `BDBBB BBBAA ADDAD BCACC AABA` |
| Merjük → Jogállami elégtétel → Liberális blokk → Árnyékkormány | Orbán Viktor | `BBBAC BBBAA BDDAD BCACC AABA` |

1. Duna-gate · 2. Gazdasági átmenet · 3. Pártidentitás · 4. Kampányarc, jelszó · 5. A rendszerváltás lezárása · 6. Állambiztonsági múlt · 7. A párt arca, de nem elnöke · 8. A kerekasztal jogásza · 9. Közös jelöltek a Fidesszel · 10. Közös kampány · 11. A jelöltek múltja · 12. Média, nyilvánosság · 13. Alkotmány · 14. Marosvásárhely után · 15. Első forduló, március 25. · 16. Erőforrások a második fordulóra · 17. Apák és fiúk · 18. Közös program · 19. A Fidesz kiszólása · 20. Visszalépések · 21. Vidéki körút · 22. Falusi fórumok · 23. Antall–Tölgyessy vita · 24. A választás napja

| Út                                                            | Partner      | Válaszok                       |
| ------------------------------------------------------------- | ------------ | ------------------------------ |
| Tudjuk → Nincs bocsánat → Liberális blokk → Vidéki körút      | Orbán Viktor | `BBBAB BABAA ADAAB ACACA AABA` |
| Tudjuk → Jogállami elégtétel → Liberális blokk → Vidéki körút | Orbán Viktor | `BDBAB CABCA BDBAB ACACA AABA` |
| Merjük → Nincs bocsánat → Liberális blokk → Vidéki körút      | Orbán Viktor | `BBDBB BBBAA ADBAB ACACA AABA` |
| Merjük → Jogállami elégtétel → Liberális blokk → Vidéki körút | Orbán Viktor | `BBBBC BABAA BBBAB ACACA AABA` |

1. Duna-gate · 2. Gazdasági átmenet · 3. Pártidentitás · 4. Kampányarc, jelszó · 5. A rendszerváltás lezárása · 6. Állambiztonsági múlt · 7. A párt arca, de nem elnöke · 8. A kerekasztal jogásza · 9. Tárgyalás a kisgazdákkal · 10. Vidéki jelöltek · 11. A jelöltek múltja · 12. Média, nyilvánosság · 13. Alkotmány · 14. Marosvásárhely után · 15. Első forduló, március 25. · 16. Erőforrások a második fordulóra · 17. Apák és fiúk · 18. A földkérdés · 19. A Fidesz kiszólása · 20. Visszalépések · 21. Szakértői kormány · 22. Az első száz nap · 23. Antall–Tölgyessy vita · 24. A választás napja

| Út                                                         | Partner     | Válaszok                       |
| ---------------------------------------------------------- | ----------- | ------------------------------ |
| Tudjuk → Nincs bocsánat → Polgári híd → Árnyékkormány      | Vörös Vince | `BBBAB BABAB ADAAA ACBCC AABA` |
| Tudjuk → Jogállami elégtétel → Polgári híd → Árnyékkormány | Vörös Vince | `BBBAC BABAB BDAAA ACBCC AABA` |
| Merjük → Nincs bocsánat → Polgári híd → Árnyékkormány      | Vörös Vince | `BBBBB BABAB ADAAA ACBCC AABA` |
| Merjük → Jogállami elégtétel → Polgári híd → Árnyékkormány | Vörös Vince | `BBDBC BABAB BDAAA ACBCC AABA` |

1. Duna-gate · 2. Gazdasági átmenet · 3. Pártidentitás · 4. Kampányarc, jelszó · 5. A rendszerváltás lezárása · 6. Állambiztonsági múlt · 7. A párt arca, de nem elnöke · 8. A kerekasztal jogásza · 9. Tárgyalás a kisgazdákkal · 10. Vidéki jelöltek · 11. A jelöltek múltja · 12. Média, nyilvánosság · 13. Alkotmány · 14. Marosvásárhely után · 15. Első forduló, március 25. · 16. Erőforrások a második fordulóra · 17. Apák és fiúk · 18. A földkérdés · 19. A Fidesz kiszólása · 20. Visszalépések · 21. Vidéki körút · 22. Falusi fórumok · 23. Antall–Tölgyessy vita · 24. A választás napja

| Út                                                        | Partner     | Válaszok                       |
| --------------------------------------------------------- | ----------- | ------------------------------ |
| Tudjuk → Nincs bocsánat → Polgári híd → Vidéki körút      | Vörös Vince | `BBBAB BABAA ADAAB ACBCC AABA` |
| Tudjuk → Jogállami elégtétel → Polgári híd → Vidéki körút | Vörös Vince | `BBDAC BABAA BDAAB ACBCC AABA` |
| Merjük → Nincs bocsánat → Polgári híd → Vidéki körút      | Vörös Vince | `BBBBB BABAB ADAAB ACBCC AABA` |
| Merjük → Jogállami elégtétel → Polgári híd → Vidéki körút | Vörös Vince | `BBBBC BABAA BDAAB ACBCC AABA` |
