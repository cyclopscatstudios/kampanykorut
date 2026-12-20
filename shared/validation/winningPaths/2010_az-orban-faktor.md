# Orbán-faktor: győztes utak

Minden fókuszúthoz egy válaszsor, amellyel mind a 4 fókusz teljesül, és létrejön a kormány. A `winningPaths.test.ts` ezeket játssza végig. Hangolás után: `UPDATE_WINNING_PATHS=1 yarn test winningPaths`.

Az út neve az ág, amelyre a játék a fordulóponton fut. A `*` jelű fókusz abban az ágban nem teljesülhet, a „nincs kormány” sor pedig egy nem nyerhető ág legjobb útja.

## Fidesz: Kósa Lajos

1. A vereség másnapja · 2. Ki vezeti a kampányt? · 3. Kövér üzenete · 4. A Gárda feloszlatása · 5. Válságkezelés · 6. A polgári körök · 7. A KDNP feltételei · 8. Dávid Ibolya ajánlata · 9. Országjárás · 10. Csurka és Vona · 11. A devizahitelesek · 12. A BKV-ügy · 13. Kósa vagy Orbán? · 14. Jelöltállítás · 15. Orbán beszéde · 16. A hármas vacsorája · 17. A visszatérés · 18. Semjén Zsolt feltételei · 19. Dávid Ibolya üzenete · 20. Válságprogram · 21. Gyurcsány támadása · 22. Tévévita · 23. Kampányzárás · 24. Az első forduló után · 25. Visszalépések · 26. Mozgósítás · 27. Az utolsó hét

| Út                                                                                             | Partner        | Válaszok                           |
| ---------------------------------------------------------------------------------------------- | -------------- | ---------------------------------- |
| Orbán visszaveszi a Fideszt: Nemzeti fordulat → A hármas kormányoz\* → Nyílt harc → Leszámolás | önálló többség | `BCCCD ABAAA ABBCC AABAB AAAAA AA` |
| Orbán visszaveszi a Fideszt: Nemzeti fordulat → A hármas kormányoz\* → Nyílt harc → Megbékélés | önálló többség | `BCCCD ABAAA ABBCC AABAB AAAAA AA` |

1. A vereség másnapja · 2. Ki vezeti a kampányt? · 3. Kövér üzenete · 4. A Gárda feloszlatása · 5. Válságkezelés · 6. A polgári körök · 7. A KDNP feltételei · 8. Dávid Ibolya ajánlata · 9. Országjárás · 10. Csurka és Vona · 11. A devizahitelesek · 12. A BKV-ügy · 13. Kósa vagy Orbán? · 14. Jelöltállítás · 15. Orbán beszéde · 16. A hármas vacsorája · 17. Orbán a radikálisok élén · 18. A KDNP sorsa · 19. Tárgyalás az MDF-fel · 20. Válságprogram · 21. Orbán támadása · 22. Tévévita · 23. Kampányzárás · 24. Az első forduló után · 25. Visszalépések · 26. Mozgósítás · 27. Az utolsó hét

| Út                                                                                | Partner        | Válaszok                           |
| --------------------------------------------------------------------------------- | -------------- | ---------------------------------- |
| Orbán a radikálisok élén: Polgári centrum → Kósa a vezér → Nyílt harc → Tűzfal    | önálló többség | `BBAAD BBAAA ABBAA AAAAB AAAAA AA` |
| Orbán a radikálisok élén: Polgári centrum → Kósa a vezér → Nyílt harc → Hídépítés | önálló többség | `BCACD BBDAA ABBCA AAAAB AAAAA AB` |

1. A vereség másnapja · 2. Ki vezeti a kampányt? · 3. Kövér üzenete · 4. A Gárda feloszlatása · 5. Válságkezelés · 6. A polgári körök · 7. A KDNP feltételei · 8. Dávid Ibolya ajánlata · 9. Országjárás · 10. Csurka és Vona · 11. A devizahitelesek · 12. A BKV-ügy · 13. Kósa vagy Orbán? · 14. Jelöltállítás · 15. Orbán beszéde · 16. A hármas vacsorája · 17. A Polgári Mozgalom · 18. Átállók · 19. A szorongatott MDF · 20. Válságprogram · 21. Orbán ajánlata · 22. Tévévita · 23. Kampányzárás · 24. Az első forduló után · 25. Visszalépések · 26. Mozgósítás · 27. Az utolsó hét

| Út                                                                             | Partner       | Válaszok                           |
| ------------------------------------------------------------------------------ | ------------- | ---------------------------------- |
| Orbán új pártot alapít: Polgári centrum → Kósa a vezér → Ékverés → Különút     | nincs kormány | `BBAAD BBAAA ABACB AAADB AAAAA AD` |
| Orbán új pártot alapít: Polgári centrum → Kósa a vezér → Ékverés → Visszahívás | nincs kormány | `BBAAB BBAAA ABBCB ABADB AAAAA AB` |
