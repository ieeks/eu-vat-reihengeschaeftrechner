# Art. 141 MwStSystRL — Dreiecksgeschäft

## Rechtsgrundlage
Art. 141 lit. a–e MwStSystRL: Vereinfachungsregel für innergemeinschaftliche
Dreiecksgeschäfte. Ergänzt durch Art. 42 (Erwerb gilt als besteuert) und
Art. 197 (Steuerschuld geht auf C über, Reverse Charge).

## 5 Bedingungen (lit. a–e)
- **(a)** B (Erwerber) ist NICHT im Bestimmungsland (dest) registriert
  > Richtlinienwortlaut ist „nicht **niedergelassen**". Dass das Tool schon die
  > bloße Registrierung blocken lässt, ist bewusste Policy (D1) — Länderstand und
  > Belege: [`art141_dest_registration.md`](art141_dest_registration.md)
- **(b)** Erwerb erfolgt zum Zweck der anschließenden Weiterlieferung
- **(c)** Direkte Warenbewegung aus einem anderen Mitgliedstaat als dem UID-Staat des Erwerbers, unter Beachtung von T‑646/24
- **(d)** Der Abnehmer der anschließenden Lieferung ist im Bestimmungsland für Umsatzsteuerzwecke erfasst
- **(e)** Der Abnehmer ist als Steuerschuldner nach Art. 197 bestimmt

## EuGH-Rechtsprechung
- **C-247/21 Luxury Trust**: Fehlende Pflichtangaben auf Rechnung = materieller
  Mangel, nicht rückwirkend heilbar → `luxuryTrustWarning` im Return-Objekt
- **EuG T-646/24**: Dreiecksgeschäft auch in 4-Parteien-Ketten anwendbar →
  `_detectTriangle4()` implementiert first3/last3

## Implementierung — _detectTriangle3()
1. `transport === 'customer'` → sofort `_noTriangle()` (lit. e verletzt)
2. `usedUidCountry === s1` → blockiert (B nutzt UID aus Land des Lieferanten)
3. `vatIds[dest]` → `'blocked-by-dest-vat'` (lit. a verletzt)
4. `s4 !== dest` → blockiert (lit. c verletzt)
5. NL-Sonderfall: `dest === 'NL' && s1 === 'NL'` → Art. 37c Wet OB 1968

## Implementierung — _detectTriangle4()
- **last3**: `s2→s3→s4`, Bedingung: `movingIndex===1 && s4===dest && !bHasDestVat`
  → `deRecognized:true`, klassisch anerkannt
- Für **first3** muss L1 bewegt sein. B benötigt eine geeignete UID außerhalb des Abgangs- und Bestimmungslands. Die konservative Sperre bei eigener Ziel-UID von B bleibt bestehen. C muss seine Ziel-UID gegenüber B verwenden und D muss im selben Staat registriert sein. Der Sitz von C kann mit dem von B übereinstimmen.
- Die Direktlieferung an D bei Weiterverkauf C → D ist unter diesen Voraussetzungen mit Art. 141 lit. c vereinbar. Siehe [EuG T‑646/24, Tenor 1](https://eur-lex.europa.eu/legal-content/DE/TXT/?uri=CELEX:62024TJ0646). Die vierte Partei ist hier ein Käufer. Ein reiner Bearbeitungsauftrag ist ein anderer Sachverhalt.
- Primary = erstes `deRecognized`-Ergebnis, sonst erstes Ergebnis

## UID-Land-Check
`usedUidCountry = uidOverride || companyHome` — wenn B eine UID aus dem Land
von A verwendet, kann A nicht steuerfrei fakturieren → Dreiecksgeschäft blockiert.
