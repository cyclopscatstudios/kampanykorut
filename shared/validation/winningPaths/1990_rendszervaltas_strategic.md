# Rendszerváltás, vagy amit akartok (stratégiai): győztes utak

Minden fókuszúthoz egy válaszsor, amellyel mind a 4 fókusz teljesül, és létrejön a kormány. A `winningPaths.test.ts` ezeket játssza végig. Hangolás után: `UPDATE_WINNING_PATHS=1 yarn test winningPaths`.

Az út neve az ág, amelyre a játék a fordulóponton fut. A `*` jelű fókusz abban az ágban nem teljesülhet, a „nincs kormány” sor pedig egy nem nyerhető ág legjobb útja.

## MDF: Antall József

1. Duna-gate · 2. A rendszerváltás lezárása · 3. Állambiztonsági múlt · 4. Pártidentitás · 5. Belső hangok · 6. Gazdasági átmenet · 7. Kampányarc, jelszó · 8. Televízió, ismertség · 9. Jelöltállítás · 10. Helyi szervezetek · 11. A jelöltek múltja · 12. Média, nyilvánosság · 13. MSZP és állampárti örökség · 14. Nyugat, nemzetpolitika · 15. Első forduló, március 25. · 16. Az első forduló után · 17. Eldurvuló kampány · 18. Szövetségesek · 19. Visszalépések · 20. Az együttműködés határai · 21. A tábor egyben tartása · 22. Antall–Kis vita · 23. Utolsó napok, részvétel · 24. A választás napja

| Út                                                                    | Partner                                                               | Válaszok                       |
| --------------------------------------------------------------------- | --------------------------------------------------------------------- | ------------------------------ |
| Nyugodt erő → Békés átmenet → Polgári blokk → Jobbközép kormány       | Vörös Vince vagy Vörös Vince + Keresztes Sándor                       | `DBCAC AABCA AAABB ACAAA BAAA` |
| Nyugodt erő → Békés átmenet → Polgári blokk → Nemzeti egység          | Vörös Vince vagy Vörös Vince + Keresztes Sándor                       | `DBCAC AABCA AAABB ACAAA BAAA` |
| Nyugodt erő → Elszámoltatás → Polgári blokk → Jobbközép kormány       | Vörös Vince vagy Vörös Vince + Keresztes Sándor vagy Keresztes Sándor | `BBCAA AABCA BAAAC AAAAA BAAA` |
| Nyugodt erő → Elszámoltatás → Polgári blokk → Nemzeti egység          | Vörös Vince vagy Vörös Vince + Keresztes Sándor vagy Keresztes Sándor | `BBAAA AABCA BAAAB AAAAA BAAA` |
| Nemzeti megújulás → Békés átmenet → Polgári blokk → Jobbközép kormány | Vörös Vince vagy Vörös Vince + Keresztes Sándor vagy Keresztes Sándor | `BBAAA AABCB AAAAB AAAAA BAAA` |
| Nemzeti megújulás → Békés átmenet → Polgári blokk → Nemzeti egység    | Vörös Vince vagy Vörös Vince + Keresztes Sándor vagy Keresztes Sándor | `BBAAA AABCB AAAAB AAAAA BAAA` |
| Nemzeti megújulás → Elszámoltatás → Polgári blokk → Jobbközép kormány | Vörös Vince vagy Vörös Vince + Keresztes Sándor vagy Keresztes Sándor | `BBAAA AABCB BAAAC AAABA AAAA` |
| Nemzeti megújulás → Elszámoltatás → Polgári blokk → Nemzeti egység    | Vörös Vince vagy Vörös Vince + Keresztes Sándor vagy Keresztes Sándor | `BBAAA AABCC BAAAC AAAAA AABB` |

1. Duna-gate · 2. A rendszerváltás lezárása · 3. Állambiztonsági múlt · 4. Pártidentitás · 5. Belső hangok · 6. Gazdasági átmenet · 7. Kampányarc, jelszó · 8. Televízió, ismertség · 9. Jelöltállítás · 10. Helyi szervezetek · 11. A jelöltek múltja · 12. Média, nyilvánosság · 13. MSZP és állampárti örökség · 14. Nyugat, nemzetpolitika · 15. Első forduló, március 25. · 16. Az első forduló után · 17. Az SZDSZ ultimátuma · 18. Szövetségesek · 19. Visszalépések · 20. Az együttműködés határai · 21. A tábor egyben tartása · 22. Antall–Kis vita · 23. Utolsó napok, részvétel · 24. A választás napja

| Út                                                                                                | Partner     | Válaszok                       |
| ------------------------------------------------------------------------------------------------- | ----------- | ------------------------------ |
| Nyugodt erő → Békés átmenet → Antikommunista paktum → Közös program                               | Kis János   | `BBAAA AABCB AAAAC AAABB AABD` |
| Nyugodt erő → Békés átmenet → Antikommunista paktum → Nyitott ajtó                                | Kis János   | `ABAAA AABCB AAAAC AAAAC BAAA` |
| Nyugodt erő → Elszámoltatás → Antikommunista paktum → Közös program                               | Kis János   | `BBAAA AABCC AACAC AAABB AABD` |
| Nyugodt erő → Elszámoltatás → Antikommunista paktum → Nyitott ajtó                                | Kis János   | `ABDAA AABCB AACAC AAAAC BAAA` |
| Nemzeti megújulás → Békés átmenet → Antikommunista paktum → Közös program                         | Kis János   | `BBAAA AABCB AAAAC AAAAB AABA` |
| Nemzeti megújulás → Békés átmenet → Antikommunista paktum → Nyitott ajtó                          | Vörös Vince | `ABAAA AABCC AAAAD ABAAC AABB` |
| Nemzeti megújulás → Elszámoltatás → Antikommunista paktum → Közös program                         | Kis János   | `BBAAA AABCA AACAC AAAAB BAAA` |
| Nemzeti megújulás → Elszámoltatás → Antikommunista paktum → Nyitott ajtó                          | Kis János   | `ACAAA AABCB AACAC AAAAC AABB` |
| Az MSZP a küszöb alatt: Nyugodt erő → Elszámoltatás → Antikommunista paktum → Közös program       | Kis János   | `BCAAA AABCC AACAC AAAAD BAAA` |
| Az MSZP a küszöb alatt: Nemzeti megújulás → Elszámoltatás → Antikommunista paktum → Közös program | Kis János   | `BCDAA AABCB AACAC AAAAB AAAA` |

## SZDSZ: Kis János

1. Duna-gate · 2. A rendszerváltás lezárása · 3. Állambiztonsági múlt · 4. Pártidentitás · 5. Politikus leszek? · 6. Gazdasági átmenet · 7. Kampányarc, jelszó · 8. Beszélő és szamizdat · 9. Jelöltállítás · 10. Helyi szervezetek · 11. A jelöltek múltja · 12. Média, nyilvánosság · 13. Igazságtétel · 14. Marosvásárhely után · 15. Első forduló, március 25. · 16. Erőforrások a második fordulóra · 17. Apák és fiúk · 18. Közös program · 19. A Fidesz kiszólása · 20. Visszalépések · 21. Elvek vagy alku · 22. Antall–Kis vita · 23. Utolsó napok, részvétel · 24. A választás napja

| Út                                                                 | Partner      | Válaszok                       |
| ------------------------------------------------------------------ | ------------ | ------------------------------ |
| Tudjuk → Valódi rendszerváltás → Liberális blokk → Árnyékkormány   | Orbán Viktor | `BABDA BAACD ADBAA ACACA BCBA` |
| Tudjuk → Valódi rendszerváltás → Liberális blokk → Vidéki körút    | Orbán Viktor | `BABDA BAACD ADBAB ACACA BCBA` |
| Tudjuk → Nincs boszorkányüldözés → Liberális blokk → Árnyékkormány | Orbán Viktor | `BBBDA BAACD BCBAC ACACA BCBA` |
| Tudjuk → Nincs boszorkányüldözés → Liberális blokk → Vidéki körút  | Orbán Viktor | `BBBDA BAAAD BDBAB ACACA BCBA` |
| Merjük → Valódi rendszerváltás → Liberális blokk → Árnyékkormány   | Orbán Viktor | `BBBBA BBACD ABCAC ACACA BCBA` |
| Merjük → Valódi rendszerváltás → Liberális blokk → Vidéki körút    | Orbán Viktor | `BABDA BBACD ABBAB ACACA BCBA` |
| Merjük → Nincs boszorkányüldözés → Liberális blokk → Árnyékkormány | Orbán Viktor | `BABBA BBACD BDBAC ACACA BCBA` |
| Merjük → Nincs boszorkányüldözés → Liberális blokk → Vidéki körút  | Orbán Viktor | `BABDA BBAAD BDBAB ACACA BCBA` |

1. Duna-gate · 2. A rendszerváltás lezárása · 3. Állambiztonsági múlt · 4. Pártidentitás · 5. Politikus leszek? · 6. Gazdasági átmenet · 7. Kampányarc, jelszó · 8. Beszélő és szamizdat · 9. Jelöltállítás · 10. Helyi szervezetek · 11. A jelöltek múltja · 12. Média, nyilvánosság · 13. Igazságtétel · 14. Marosvásárhely után · 15. Első forduló, március 25. · 16. Erőforrások a második fordulóra · 17. Apák és fiúk · 18. A földkérdés · 19. A Fidesz kiszólása · 20. Visszalépések · 21. Elvek vagy alku · 22. Antall–Kis vita · 23. Utolsó napok, részvétel · 24. A választás napja

| Út                                                             | Partner     | Válaszok                       |
| -------------------------------------------------------------- | ----------- | ------------------------------ |
| Tudjuk → Valódi rendszerváltás → Polgári híd → Árnyékkormány   | Vörös Vince | `BABDA BAACD ADBAA ACBCC BCBA` |
| Tudjuk → Valódi rendszerváltás → Polgári híd → Vidéki körút    | Vörös Vince | `BABDA BAACD ADBAB ACBCC BCBA` |
| Tudjuk → Nincs boszorkányüldözés → Polgári híd → Árnyékkormány | Vörös Vince | `BABBA BAACD BBBAA ACBCC BCBA` |
| Tudjuk → Nincs boszorkányüldözés → Polgári híd → Vidéki körút  | Vörös Vince | `BABDA BAACD BDBAB ACBCC BCBA` |
| Merjük → Valódi rendszerváltás → Polgári híd → Árnyékkormány   | Vörös Vince | `BBBBA BBACD ACBAA ACBCC BCBA` |
| Merjük → Valódi rendszerváltás → Polgári híd → Vidéki körút    | Vörös Vince | `BABDA BBACD ADBAB ACBCC BCBA` |
| Merjük → Nincs boszorkányüldözés → Polgári híd → Árnyékkormány | Vörös Vince | `BBBDA BBACD BDBAC ACBCC BCBA` |
| Merjük → Nincs boszorkányüldözés → Polgári híd → Vidéki körút  | Vörös Vince | `BABDA BBACD BDBAB ACBCC BCBA` |

## SZDSZ: Tölgyessy Péter

1. Duna-gate · 2. A rendszerváltás lezárása · 3. Állambiztonsági múlt · 4. Pártidentitás · 5. A párt arca, de nem elnöke · 6. Gazdasági átmenet · 7. Kampányarc, jelszó · 8. A kerekasztal jogásza · 9. Jelöltállítás · 10. Helyi szervezetek · 11. A jelöltek múltja · 12. Média, nyilvánosság · 13. Alkotmány · 14. Marosvásárhely után · 15. Első forduló, március 25. · 16. Erőforrások a második fordulóra · 17. Apák és fiúk · 18. Közös program · 19. A Fidesz kiszólása · 20. Visszalépések · 21. Szakértői kormány · 22. Antall–Tölgyessy vita · 23. Utolsó napok, részvétel · 24. A választás napja

| Út                                                                 | Partner      | Válaszok                       |
| ------------------------------------------------------------------ | ------------ | ------------------------------ |
| Tudjuk → Valódi rendszerváltás → Liberális blokk → Árnyékkormány   | Orbán Viktor | `BBADB DABCD ABAAA BCACC ABBA` |
| Tudjuk → Valódi rendszerváltás → Liberális blokk → Vidéki körút    | Orbán Viktor | `BBBBA BABCD ADAAB ACACA ABBA` |
| Tudjuk → Nincs boszorkányüldözés → Liberális blokk → Árnyékkormány | Orbán Viktor | `BBBBB DABCD BDAAC BCACC ABBA` |
| Tudjuk → Nincs boszorkányüldözés → Liberális blokk → Vidéki körút  | Orbán Viktor | `BBBBA DABCD BDAAB ACACA ABBA` |
| Merjük → Valódi rendszerváltás → Liberális blokk → Árnyékkormány   | Orbán Viktor | `BBBBB BBBCD ADDAD BCACC ABBA` |
| Merjük → Valódi rendszerváltás → Liberális blokk → Vidéki körút    | Orbán Viktor | `BBBDB BBBCD ADAAB ACACA ABBA` |
| Merjük → Nincs boszorkányüldözés → Liberális blokk → Árnyékkormány | Orbán Viktor | `BBBDB BBBCD BDDAD BCACC ABBA` |
| Merjük → Nincs boszorkányüldözés → Liberális blokk → Vidéki körút  | Orbán Viktor | `BABBA BBBCD BBAAB ACACA ABBA` |

1. Duna-gate · 2. A rendszerváltás lezárása · 3. Állambiztonsági múlt · 4. Pártidentitás · 5. A párt arca, de nem elnöke · 6. Gazdasági átmenet · 7. Kampányarc, jelszó · 8. A kerekasztal jogásza · 9. Jelöltállítás · 10. Helyi szervezetek · 11. A jelöltek múltja · 12. Média, nyilvánosság · 13. Alkotmány · 14. Marosvásárhely után · 15. Első forduló, március 25. · 16. Erőforrások a második fordulóra · 17. Apák és fiúk · 18. A földkérdés · 19. A Fidesz kiszólása · 20. Visszalépések · 21. Szakértői kormány · 22. Antall–Tölgyessy vita · 23. Utolsó napok, részvétel · 24. A választás napja

| Út                                                             | Partner     | Válaszok                       |
| -------------------------------------------------------------- | ----------- | ------------------------------ |
| Tudjuk → Valódi rendszerváltás → Polgári híd → Árnyékkormány   | Vörös Vince | `BABDA BABCD ADAAA ACBCC ABBA` |
| Tudjuk → Valódi rendszerváltás → Polgári híd → Vidéki körút    | Vörös Vince | `BABDA BABCD ADAAB ACBCC ABBA` |
| Tudjuk → Nincs boszorkányüldözés → Polgári híd → Árnyékkormány | Vörös Vince | `BBBDA BABCD BDAAA ACBCC ABBA` |
| Tudjuk → Nincs boszorkányüldözés → Polgári híd → Vidéki körút  | Vörös Vince | `BABDA BABCD BDAAB ACBCC ABBA` |
| Merjük → Valódi rendszerváltás → Polgári híd → Árnyékkormány   | Vörös Vince | `BABDA BBBCD ADAAA ACBCC ABBA` |
| Merjük → Valódi rendszerváltás → Polgári híd → Vidéki körút    | Vörös Vince | `BABDA BBBCD ADAAB ACBCC ABBA` |
| Merjük → Nincs boszorkányüldözés → Polgári híd → Árnyékkormány | Vörös Vince | `BABDA BBBCD BDAAA ACBCC ABBA` |
| Merjük → Nincs boszorkányüldözés → Polgári híd → Vidéki körút  | Vörös Vince | `BABDA BBBCD BDAAB ACBCC ABBA` |
