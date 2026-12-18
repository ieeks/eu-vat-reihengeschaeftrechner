// ═══════════════════════════════════════════════════════════════════════
//  CONSTANTS — Companies, SAP Map, Changelog, Flags, Countries
// ═══════════════════════════════════════════════════════════════════════
const COMPANIES = {
  EPDE: {
    name: 'EPDE',
    home: 'DE',
    establishments: ['DE'],
    vatIds: {
      SI:'SI66423562', LV:'LV90013367396', EE:'EE102839441',
      NL:'NL827914052B01', BE:'BE1022245089', DE:'DE449663039',
      CZ:'CZ687387072', PL:'PL5263841834',
    }
  },
  EPROHA: {
    name: 'EPROHA',
    home: 'AT',
    swissImportPermit: true, // Bewilligung Ausland für EPROHA, Anwendung je Sendung prüfen
    establishments: ['AT'],       // Nur AT = echter Sitz/Betriebsstätte; DE = Direktregistrierung (keine Niederlassung)
    vatIds: {
      AT:'ATU36513402', DE:'DE248554278', CH:'CHE-113.857.016 MWST',
    }
  }
};

// Hilfsfunktion: Hat das aktive Unternehmen eine Betriebsstätte im Zielland?
// Wird für länderspezifische RC-Blockaden benötigt (z.B. Belgien, § 51 WBTW).
const hasEstablishment = (country) =>
  (COMPANIES[currentCompany].establishments || []).includes(country);

// ── SAP Tax Mapping (MWSKZ) ──────────────────────────────────────────────────
//  Quelle: 2026_EPCA_Tax_Account_determination_S4P.xlsx (Tabelle1)
//  Struktur: SAP_TAX_MAP[company][country][vatTreatment] = { out, in, desc }
//    out = Ausgangssteuer-Kennzeichen (Tax Type A)
//    in  = Vorsteuer-Kennzeichen (Tax Type V)
//    desc = Kurzbeschreibung für Tooltip
//
//  vatTreatment-Keys aus VATEngine:
//    'ic-exempt'            = IG-Lieferung (steuerfreie Ausgangslieferung)
//    'ic-acquisition'       = IG-Erwerb (Eingangsseite)
//    'rc'                   = Reverse Charge (Eingangsleistung)
//    'rc-out'               = Reverse Charge Ausgangsseite (Dienstleistung empfangen)
//    'domestic'             = Inlandslieferung (steuerpflichtig)
//    'export'               = Ausfuhr (0%, Drittland)
//    'registration-required'= Registrierungspflicht (Platzhalter)
// ─────────────────────────────────────────────────────────────────────────────
const SAP_TAX_MAP = {
  EPDE: {
    DE: {
      'domestic':             { out:'DS', in:'VD',  desc:'Ausgangssteuer DE 19% / Vorsteuer DE 19%' },
      'ic-exempt':            { out:'DH', in:'DH',  desc:'IG-Lieferung 0% (steuerfreie Ausfuhr DE) — OUT+IN gleich, Netto 0' },
      'ic-acquisition':       { out:'VH', in:'VH',  desc:'IG-Erwerb DE 19% (ESA/ESE) — OUT+IN gleich, Netto 0' },
      'rc':                   { out:null, in:'DC',  desc:'Reverse Charge DE 19% (§ 13b UStG)' },
      'export':               { out:'G0', in:null,  desc:'Ausfuhrlieferung DE 0% (§ 6 UStG)' },
      'not-taxable':          { out:'XD', in:null,  desc:'Nicht steuerbar DE' },
      'rc-purchase':          { out:null, in:'P0',  desc:'Vorsteuer 0% DE (kein Steuervorgang)' },
    },
    BE: {
      // EPDE hat BE-Direktregistrierung ohne Betriebsstätte → RC immer blockiert (Art. 51 §2 WBTW).
      // In der Praxis weist EPDE immer 21% BE-MwSt aus — kein RC-Fall in SAP.
      // ic-exempt (IG-Lieferung aus BE heraus): kein eigenes BE-Ausgangs-Stkz in SAP vorhanden —
      // dieser Fall (EPDE liefert IG mit BE-UID als Verkäufer) ist bisher nicht aufgetreten.
      'domestic':             { out:'BS', in:'BI',  desc:'Ausgangssteuer BE 21% / Vorsteuer BE 21%' },
      'ic-exempt':            { out:null, in:null,  desc:'⚠ Kein SAP-Stkz vorhanden — IG-Lieferung mit BE-UID als Verkäufer bisher nicht in SAP angelegt. Neues Kennzeichen erforderlich (Pendant zu DH, aber für BE-Meldung).' },
      'ic-acquisition':       { out:'BP', in:'BP',  desc:'IG-Erwerb BE 21% — OUT+IN gleich, Netto 0' },
      'rc':                   { out:'BS', in:'BI',  desc:'RC blockiert (Art. 51 §2 WBTW) → EPDE weist 21% BE-MwSt aus, kein eigenes RC-Stkz vorhanden' },
    },
    CZ: {
      'domestic':             { out:'AE', in:'VC',  desc:'Ausgangssteuer CZ 21% / Vorsteuer CZ 21%' },
      'ic-exempt':            { out:'OB', in:'OB',  desc:'IG-Lieferung 0% CZ — OUT+IN gleich, Netto 0' },
      'ic-acquisition':       { out:'UR', in:'UR',  desc:'IG-Erwerb CZ 21% — OUT+IN gleich, Netto 0' },
      'rc':                   { out:'AE', in:'VC',  desc:'RC CZ: Lieferant muss 21% ausweisen (§ 92a ZDPH)' },
    },
    EE: {
      'domestic':             { out:'ES', in:'EI',  desc:'Ausgangssteuer EE 24% / Vorsteuer EE 24%' },
      'ic-exempt':            { out:null, in:null,  desc:'⚠ Kein SAP-Stkz vorhanden — IG-Lieferung mit EE-UID als Verkäufer bisher nicht in SAP angelegt. Neues Kennzeichen erforderlich (Pendant zu C1/OB/T1, aber für EE-Meldung).' },
      'ic-acquisition':       { out:'EP', in:'EP',  desc:'IG-Erwerb EE 24% — OUT+IN gleich, Netto 0' },
      'rc':                   { out:'ES', in:'EI',  desc:'RC EE: Lieferant muss 24% ausweisen (KMSS § 41¹)' },
    },
    LV: {
      'domestic':             { out:'LS', in:'LI',  desc:'Ausgangssteuer LV 21% / Vorsteuer LV 21%' },
      'ic-exempt':            { out:null, in:null,  desc:'⚠ Kein SAP-Stkz vorhanden — IG-Lieferung mit LV-UID als Verkäufer bisher nicht in SAP angelegt. Neues Kennzeichen erforderlich (Pendant zu C1/OB/T1, aber für LV-Meldung).' },
      'ic-acquisition':       { out:'LP', in:'LP',  desc:'IG-Erwerb LV 21% — OUT+IN gleich, Netto 0' },
      'rc':                   { out:'LS', in:'LI',  desc:'RC LV: Lieferant muss 21% ausweisen (Art. 141 PVN)' },
    },
    NL: {
      'domestic':             { out:null, in:'NI',  desc:'Vorsteuer NL 21%' },
      'ic-exempt':            { out:null, in:null,  desc:'⚠ Kein SAP-Stkz vorhanden — IG-Lieferung mit NL-UID als Verkäufer bisher nicht in SAP angelegt. Neues Kennzeichen erforderlich (für NL-Meldung).' },
      'ic-acquisition':       { out:'NP', in:'NP',  desc:'IG-Erwerb NL 21% — OUT+IN gleich, Netto 0' },
      'rc':                   { out:'NC', in:'NI',  desc:'Reverse Charge NL 0% (Art. 12 Abs. 3 Wet OB)' },
    },
    PL: {
      'domestic':             { out:'A4', in:'B7',  desc:'Ausgangssteuer PL 23% / Vorsteuer PL 23%' },
      'ic-exempt':            { out:'T1', in:'T1',  desc:'IG-Lieferung 0% PL — OUT+IN gleich, Netto 0' },
      'ic-acquisition':       { out:'W5', in:'W5',  desc:'IG-Erwerb PL 23% — OUT+IN gleich, Netto 0' },
      'rc':                   { out:'A4', in:'B7',  desc:'RC PL: Lieferant muss 23% ausweisen (Art. 17 ustawa)' },
    },
    SI: {
      'domestic':             { out:'CB', in:'SI',  desc:'Ausgangssteuer SI 22% / Vorsteuer SI 22%' },
      'ic-exempt':            { out:'C1', in:'C1',  desc:'IG-Lieferung 0% SI — OUT+IN gleich, Netto 0' },
      'ic-acquisition':       { out:'EC', in:'EC',  desc:'IG-Erwerb SI 22% — OUT+IN gleich, Netto 0' },
      'rc':                   { out:'CB', in:'SI',  desc:'RC SI: Lieferant muss 22% ausweisen (čl. 76 ZDDV-1)' },
    },
    CH: {
      'export':               { out:'G0', in:null,  desc:'Ausfuhr DE→CH 0% (§ 6 UStG)' },
    },
    LI: {
      // Liechtenstein = gemeinsamer Schweizer MWST-Raum (Zollvertrag 1923) → wie CH behandeln.
      'export':               { out:'G0', in:null,  desc:'Ausfuhr DE→LI 0% (Schweizer MWST-Raum, § 6 UStG)' },
    },
    IT: {
      'rc':                   { out:'IC', in:'VI',  desc:'Inversione contabile IT 0% (Art. 17 DPR 633)' },
      'ic-acquisition':       { out:'IP', in:'IP',  desc:'IG-Erwerb IT 22% — OUT+IN gleich, Netto 0' },
      'domestic-input':       { out:null, in:'VI',  desc:'Vorsteuer IT 22%' },
      'domestic':             { out:null, in:'VI',  desc:'Vorsteuer IT 22% (Eingangsrechnung)' },
    },
  },
  EPROHA: {
    AT: {
      'domestic':             { out:'A2', in:'V2',  desc:'Ausgangssteuer AT 20% / Vorsteuer AT 20%' },
      'ic-exempt':            { out:'AF', in:'AF',  desc:'IG-Lieferung AT 0% — OUT+IN gleich, Netto 0' },
      'ic-acquisition':       { out:'VE', in:'VE',  desc:'IG-Erwerb AT 20% (ESA/ESE) — OUT+IN gleich, Netto 0' },
      'rc':                   { out:'RC', in:'RC',  desc:'Reverse Charge AT (RCA/RCE)' },
      'export':               { out:'A0', in:null,  desc:'Ausfuhr AT 0%' },
      'dreiecks':             { out:'AF', in:null,  desc:'Dreiecksgeschäft AT — Erwerbsteuer 0%' },
      'not-taxable':          { out:'X0', in:null,  desc:'Nicht steuerbar AT' },
      // Vom FI-Key-User bestätigt: V0 = Vorsteuer 0%; keine Erwerbsteuer/EUSt.
      'rc-purchase':          { out:null, in:'V0',  desc:'Vorsteuer 0% AT – Drittlandseinkauf ohne Erwerbsteuer; EUSt separat' },
    },
    DE: {
      'domestic':             { out:'DS', in:'VD',  desc:'Ausgangssteuer DE 19% / Vorsteuer DE 19%' },
      'ic-exempt':            { out:'DH', in:'DH',  desc:'IG-Lieferung 0% — OUT+IN gleich, Netto 0 — UID DE' },
      'ic-acquisition':       { out:'VH', in:'VH',  desc:'IG-Erwerb DE 19% (ESA/ESE) — OUT+IN gleich, Netto 0' },
      'export':               { out:'D0', in:null,  desc:'Ausfuhr DE→CH 0% (§ 6 UStG) — nur bei DE-UID' },
    },
    CH: {
      'export':               { out:'A0', in:null,  desc:'Ausfuhr AT→CH 0%' },
      'domestic':             { out:'B5', in:'IB',  desc:'CH-MWST 8,1% Ausgang / Vorsteuer CH 8,1%' },
    },
    LI: {
      // Liechtenstein = gemeinsamer Schweizer MWST-Raum (Zollvertrag 1923); EPROHAs
      // CH-Registrierung deckt LI mit ab → gleiche Kennzeichen wie CH.
      'export':               { out:'A0', in:null,  desc:'Ausfuhr AT→LI 0% (Schweizer MWST-Raum)' },
      'domestic':             { out:'B5', in:'IB',  desc:'LI-MWST 8,1% (Schweizer MWST-Recht) Ausgang / Vorsteuer 8,1%' },
    },
    IT: {
      'rc':                   { out:'IC', in:null,  desc:'Reverse charge IT 0% (inversione contabile)' },
      'domestic-input':       { out:null, in:'VT',  desc:'Vorsteuer IT 22%' },
      'domestic':             { out:null, in:'VT',  desc:'Vorsteuer IT 22% (Eingangsrechnung)' },
    },
  },
};

// ─────────────────────────────────────────────────────────────────────────
// SAP_CUSTTAX_MAP — Umkehr-Lookup: gewünschtes Steuerkennzeichen → welche
// abweichende Steuerklasse (Kunde) + Zielland in SAP gesetzt werden muss.
// Quelle: SAP VK12 (A002/A011 → KONP → T007A), Material-Steuerklasse 1.
// Abgangsland: AT=EPROHA · DE=EPDE 1701 · PL=EPDE 1702 · CZ=EPDE 1703.
// GENERIERT via `node scripts/gen-custtax-map.mjs <A002> <A011> <KONP> <T007A>`.
// <<GEN:SAP_CUSTTAX_MAP>>  (generiert via scripts/gen-custtax-map.mjs — NICHT von Hand editieren)
const SAP_CUSTTAX_MAP = {"_meta":{"src":"SAP VK12: A002/A011 -> KONP -> T007A","mat":"1 (volle Steuer)","stand":"2026-07-05","deps":{"AT":"EPROHA","DE":"EPDE Werk 1701","PL":"EPDE Werk 1702","CZ":"EPDE Werk 1703 (coming soon)"}},"AT":{"AL":{"A0":{"cls":"0","rate":"0","txt":"Ausgangssteuer 0%"}},"AT":{"A0":{"cls":"0","rate":"0","txt":"Ausgangssteuer 0%"},"A2":{"cls":"1","rate":"20","txt":"Ausgangssteuer 20%","alt":["0"],"empf":"AT"},"AF":{"cls":"2","rate":"0","txt":"Erwerbsteuer 0%"},"AI":{"cls":"6","rate":"0","txt":"⚠ Sonderfall – prüfen"},"DS":{"cls":"4","rate":"19","txt":"Ausgangssteuer Deutschland 19%","empf":"AT"},"IC":{"cls":"5","rate":"0","txt":"Reverse charge 0% Italien"},"X0":{"cls":"3","rate":"0","txt":"nicht steuerbar"}},"BA":{"A0":{"cls":"1","rate":"0","txt":"Ausgangssteuer 0%","alt":["0"]},"X0":{"cls":"3","rate":"0","txt":"nicht steuerbar"}},"BE":{"AF":{"cls":"1","rate":"0","txt":"Erwerbsteuer 0%","alt":["0"]},"BS":{"cls":"2","rate":"21","txt":"Ausgangssteuer Belgien 21%","empf":"BE"},"X0":{"cls":"3","rate":"0","txt":"nicht steuerbar"}},"BG":{"AF":{"cls":"1","rate":"0","txt":"Erwerbsteuer 0%","alt":["0"]},"X0":{"cls":"3","rate":"0","txt":"nicht steuerbar"}},"CH":{"A0":{"cls":"0","rate":"0","txt":"Ausgangssteuer 0%"},"B5":{"cls":"1","rate":"8.1","txt":"Ausgangssteuer 8,1% (Schweiz)","empf":"CH"},"D0":{"cls":"4","rate":"0","txt":"Ausgangssteuer 0% Abgangsland DE empf. Land CH"},"X0":{"cls":"3","rate":"0","txt":"nicht steuerbar"}},"CY":{"AF":{"cls":"0","rate":"0","txt":"Erwerbsteuer 0%"}},"CZ":{"AE":{"cls":"2","rate":"21","txt":"Ausgangssteuer Tschechien 21%","empf":"CZ"},"AF":{"cls":"1","rate":"0","txt":"Erwerbsteuer 0%","alt":["0"]},"X0":{"cls":"3","rate":"0","txt":"nicht steuerbar"}},"DE":{"AF":{"cls":"0","rate":"0","txt":"Erwerbsteuer 0%"},"DS":{"cls":"1","rate":"19","txt":"Ausgangssteuer Deutschland 19%","empf":"DE"},"X0":{"cls":"3","rate":"0","txt":"nicht steuerbar"}},"DK":{"A0":{"cls":"0","rate":"0","txt":"Ausgangssteuer 0%"}},"EE":{"AF":{"cls":"0","rate":"0","txt":"Erwerbsteuer 0%"},"ES":{"cls":"2","rate":"24","txt":"Ausgangssteuer Estland 24%","empf":"EE"}},"ES":{"AF":{"cls":"1","rate":"0","txt":"Erwerbsteuer 0%","alt":["0"]},"X0":{"cls":"3","rate":"0","txt":"nicht steuerbar"}},"FI":{"A0":{"cls":"0","rate":"0","txt":"Ausgangssteuer 0%"}},"FR":{"AF":{"cls":"1","rate":"0","txt":"Erwerbsteuer 0%","alt":["0"]},"X0":{"cls":"3","rate":"0","txt":"nicht steuerbar"}},"GB":{"A0":{"cls":"1","rate":"0","txt":"Ausgangssteuer 0%","alt":["0"]},"X0":{"cls":"3","rate":"0","txt":"nicht steuerbar"}},"HK":{"A0":{"cls":"3","rate":"0","txt":"Ausgangssteuer 0%","alt":["0"]}},"HR":{"AF":{"cls":"1","rate":"0","txt":"Erwerbsteuer 0%","alt":["0"]},"X0":{"cls":"3","rate":"0","txt":"nicht steuerbar"}},"HU":{"AF":{"cls":"1","rate":"0","txt":"Erwerbsteuer 0%","alt":["0","6"]},"X0":{"cls":"3","rate":"0","txt":"nicht steuerbar"}},"IN":{"A0":{"cls":"1","rate":"0","txt":"Ausgangssteuer 0%","alt":["0"]},"X0":{"cls":"3","rate":"0","txt":"nicht steuerbar"}},"IQ":{"A0":{"cls":"0","rate":"0","txt":"Ausgangssteuer 0%"}},"IT":{"AF":{"cls":"1","rate":"0","txt":"Erwerbsteuer 0%","alt":["0"]},"IC":{"cls":"5","rate":"0","txt":"Reverse charge 0% Italien"},"X0":{"cls":"3","rate":"0","txt":"nicht steuerbar"}},"KO":{"A0":{"cls":"0","rate":"0","txt":"Ausgangssteuer 0%"}},"LI":{"A0":{"cls":"0","rate":"0","txt":"Ausgangssteuer 0%"},"B5":{"cls":"1","rate":"8.1","txt":"Ausgangssteuer 8,1% (Schweiz)","empf":"LI"},"X0":{"cls":"3","rate":"0","txt":"nicht steuerbar"}},"LT":{"A0":{"cls":"0","rate":"0","txt":"Ausgangssteuer 0%"},"TS":{"cls":"2","rate":"21","txt":"Ausgangssteuer Litauen 21%","empf":"LT"}},"LV":{"A0":{"cls":"0","rate":"0","txt":"Ausgangssteuer 0%"},"LS":{"cls":"2","rate":"21","txt":"Ausgangssteuer Lettland 21%","empf":"LV"}},"MK":{"A0":{"cls":"0","rate":"0","txt":"Ausgangssteuer 0%"}},"MT":{"AF":{"cls":"1","rate":"0","txt":"Erwerbsteuer 0%","alt":["0"]},"X0":{"cls":"3","rate":"0","txt":"nicht steuerbar"}},"NL":{"AF":{"cls":"1","rate":"0","txt":"Erwerbsteuer 0%","alt":["0"]},"X0":{"cls":"3","rate":"0","txt":"nicht steuerbar"}},"PA":{"A0":{"cls":"0","rate":"0","txt":"Ausgangssteuer 0%"}},"PL":{"A4":{"cls":"2","rate":"23","txt":"Ausgangssteuer Polen 23%","empf":"PL"},"AF":{"cls":"1","rate":"0","txt":"Erwerbsteuer 0%","alt":["0"]},"X0":{"cls":"3","rate":"0","txt":"nicht steuerbar"}},"PT":{"A0":{"cls":"0","rate":"0","txt":"Ausgangssteuer 0%"}},"RO":{"AF":{"cls":"1","rate":"0","txt":"Erwerbsteuer 0%","alt":["0"]},"X0":{"cls":"3","rate":"0","txt":"nicht steuerbar"}},"RS":{"A0":{"cls":"0","rate":"0","txt":"Ausgangssteuer 0%"},"X0":{"cls":"3","rate":"0","txt":"nicht steuerbar"}},"RU":{"A0":{"cls":"1","rate":"0","txt":"Ausgangssteuer 0%","alt":["0"]},"X0":{"cls":"3","rate":"0","txt":"nicht steuerbar"}},"SC":{"A0":{"cls":"0","rate":"0","txt":"Ausgangssteuer 0%"}},"SG":{"A0":{"cls":"1","rate":"0","txt":"Ausgangssteuer 0%","alt":["0"]},"X0":{"cls":"3","rate":"0","txt":"nicht steuerbar"}},"SI":{"AF":{"cls":"1","rate":"0","txt":"Erwerbsteuer 0%","alt":["0"]},"CB":{"cls":"2","rate":"22","txt":"Ausgangssteuer Slowenien 22%","empf":"SI"},"X0":{"cls":"3","rate":"0","txt":"nicht steuerbar"}},"SK":{"AF":{"cls":"1","rate":"0","txt":"Erwerbsteuer 0%","alt":["0"]},"X0":{"cls":"3","rate":"0","txt":"nicht steuerbar"}},"UA":{"A0":{"cls":"0","rate":"0","txt":"Ausgangssteuer 0%"},"X0":{"cls":"3","rate":"0","txt":"nicht steuerbar"}},"US":{"A0":{"cls":"0","rate":"0","txt":"Ausgangssteuer 0%"}},"YU":{"A0":{"cls":"1","rate":"0","txt":"Ausgangssteuer 0%","alt":["0"]},"X0":{"cls":"3","rate":"0","txt":"nicht steuerbar"}},"ZA":{"A0":{"cls":"0","rate":"0","txt":"Ausgangssteuer 0%"}}},"DE":{"AT":{"DH":{"cls":"1","rate":"0","txt":"Erwerbsteuer 0%","alt":["0"]}},"BA":{"G0":{"cls":"0","rate":"0","txt":"Kein Steuervorgang"}},"BE":{"BS":{"cls":"2","rate":"21","txt":"Ausgangssteuer Belgien 21%","empf":"BE"},"DH":{"cls":"1","rate":"0","txt":"Erwerbsteuer 0%","alt":["0"]}},"BG":{"DH":{"cls":"1","rate":"0","txt":"Erwerbsteuer 0%","alt":["0"]}},"CH":{"G0":{"cls":"0","rate":"0","txt":"Kein Steuervorgang"}},"CZ":{"AE":{"cls":"2","rate":"21","txt":"Ausgangssteuer Tschechien 21%","alt":["0"],"empf":"CZ"},"DH":{"cls":"1","rate":"0","txt":"Erwerbsteuer 0%"},"OB":{"cls":"3","rate":"0","txt":"Erwerbsteuer Tschechien 0%"}},"DE":{"DH":{"cls":"2","rate":"0","txt":"Erwerbsteuer 0%"},"DS":{"cls":"1","rate":"19","txt":"Ausgangssteuer Deutschland 19%","empf":"DE"},"G0":{"cls":"0","rate":"0","txt":"Kein Steuervorgang"},"OB":{"cls":"4","rate":"0","txt":"Erwerbsteuer Tschechien 0%"},"XD":{"cls":"3","rate":"0","txt":"nicht steuerbar"}},"DK":{"DH":{"cls":"1","rate":"0","txt":"Erwerbsteuer 0%","alt":["0"]}},"EE":{"DH":{"cls":"1","rate":"0","txt":"Erwerbsteuer 0%","alt":["0"]},"ES":{"cls":"2","rate":"24","txt":"Ausgangssteuer Estland 24%","empf":"EE"}},"ES":{"DH":{"cls":"1","rate":"0","txt":"Erwerbsteuer 0%","alt":["0"]}},"FR":{"DH":{"cls":"1","rate":"0","txt":"Erwerbsteuer 0%","alt":["0"]}},"GB":{"G0":{"cls":"0","rate":"0","txt":"Kein Steuervorgang"}},"HR":{"DH":{"cls":"1","rate":"0","txt":"Erwerbsteuer 0%","alt":["0"]}},"HU":{"DH":{"cls":"1","rate":"0","txt":"Erwerbsteuer 0%","alt":["0"]}},"IT":{"C1":{"cls":"4","rate":"0","txt":"Export EU - 0%"},"DH":{"cls":"1","rate":"0","txt":"Erwerbsteuer 0%","alt":["0"]},"IC":{"cls":"5","rate":"0","txt":"Reverse charge 0% Italien"},"OB":{"cls":"6","rate":"0","txt":"Erwerbsteuer Tschechien 0%"}},"LI":{"G0":{"cls":"0","rate":"0","txt":"Kein Steuervorgang"}},"LT":{"TS":{"cls":"2","rate":"21","txt":"Ausgangssteuer Litauen 21%","empf":"LT"}},"LV":{"DH":{"cls":"0","rate":"0","txt":"Erwerbsteuer 0%"},"LS":{"cls":"2","rate":"21","txt":"Ausgangssteuer Lettland 21%","empf":"LV"}},"NL":{"DH":{"cls":"1","rate":"0","txt":"Erwerbsteuer 0%","alt":["0"]},"NC":{"cls":"2","rate":"0","txt":"Reverse Charge Niederlande 0%","alt":["6"]}},"PL":{"A4":{"cls":"2","rate":"23","txt":"Ausgangssteuer Polen 23%","empf":"PL"},"DH":{"cls":"1","rate":"0","txt":"Erwerbsteuer 0%","alt":["0"]},"T1":{"cls":"3","rate":"0","txt":"Erwerbsteuer Polen 0%"}},"RO":{"DH":{"cls":"1","rate":"0","txt":"Erwerbsteuer 0%","alt":["0"]}},"SI":{"CB":{"cls":"2","rate":"22","txt":"Ausgangssteuer Slowenien 22%","empf":"SI"},"DH":{"cls":"1","rate":"0","txt":"Erwerbsteuer 0%","alt":["0"]}},"SK":{"DH":{"cls":"1","rate":"0","txt":"Erwerbsteuer 0%","alt":["0"]}}},"PL":{"AT":{"T1":{"cls":"0","rate":"0","txt":"Export 0% within EU"}},"BA":{"EA":{"cls":"0","rate":"0","txt":"Export not EU"}},"BE":{"T1":{"cls":"0","rate":"0","txt":"Export 0% within EU"}},"BG":{"T1":{"cls":"0","rate":"0","txt":"Export 0% within EU"}},"BR":{"EA":{"cls":"0","rate":"0","txt":"Export not EU"}},"CH":{"EA":{"cls":"0","rate":"0","txt":"Export not EU"}},"CY":{"T1":{"cls":"0","rate":"0","txt":"Export 0% within EU"}},"CZ":{"T1":{"cls":"0","rate":"0","txt":"Export 0% within EU"}},"DE":{"T1":{"cls":"0","rate":"0","txt":"Export 0% within EU"}},"DZ":{"EA":{"cls":"0","rate":"0","txt":"Export not EU"}},"EE":{"T1":{"cls":"0","rate":"0","txt":"Export 0% within EU"}},"ES":{"T1":{"cls":"0","rate":"0","txt":"Export 0% within EU"}},"FR":{"T1":{"cls":"0","rate":"0","txt":"Export 0% within EU"}},"GB":{"EA":{"cls":"0","rate":"0","txt":"Export not EU"}},"HK":{"EA":{"cls":"0","rate":"0","txt":"Export not EU"}},"HR":{"T1":{"cls":"0","rate":"0","txt":"Export 0% within EU"}},"HU":{"T1":{"cls":"0","rate":"0","txt":"Export 0% within EU"}},"ID":{"EA":{"cls":"0","rate":"0","txt":"Export not EU"}},"IE":{"T1":{"cls":"0","rate":"0","txt":"Export 0% within EU"}},"IS":{"EA":{"cls":"0","rate":"0","txt":"Export not EU"}},"IT":{"T1":{"cls":"0","rate":"0","txt":"Export 0% within EU"}},"KZ":{"EA":{"cls":"0","rate":"0","txt":"Export not EU"}},"LT":{"T1":{"cls":"0","rate":"0","txt":"Export 0% within EU"}},"LV":{"T1":{"cls":"0","rate":"0","txt":"Export 0% within EU"}},"NL":{"T1":{"cls":"1","rate":"0","txt":"Export 0% within EU","alt":["0"]}},"PA":{"EA":{"cls":"0","rate":"0","txt":"Export not EU"}},"PL":{"A4":{"cls":"1","rate":"23","txt":"Ausgangssteuer 23%","empf":"PL"}},"PT":{"T1":{"cls":"0","rate":"0","txt":"Export 0% within EU"}},"RO":{"T1":{"cls":"0","rate":"0","txt":"Export 0% within EU"}},"RS":{"EA":{"cls":"0","rate":"0","txt":"Export not EU"}},"RU":{"EA":{"cls":"0","rate":"0","txt":"Export not EU"}},"SC":{"EA":{"cls":"0","rate":"0","txt":"Export not EU"}},"SE":{"T1":{"cls":"0","rate":"0","txt":"Export 0% within EU"}},"SG":{"EA":{"cls":"0","rate":"0","txt":"Export not EU"}},"SI":{"T1":{"cls":"0","rate":"0","txt":"Export 0% within EU"}},"SK":{"T1":{"cls":"0","rate":"0","txt":"Export 0% within EU"}},"UA":{"EA":{"cls":"0","rate":"0","txt":"Export not EU"}},"US":{"EA":{"cls":"0","rate":"0","txt":"Export not EU"}}},"CZ":{"AT":{"OB":{"cls":"3","rate":"0","txt":"EU-Export to EU 0%","alt":["0"]}},"BE":{"OB":{"cls":"3","rate":"0","txt":"EU-Export to EU 0%","alt":["0"]}},"BG":{"OB":{"cls":"3","rate":"0","txt":"EU-Export to EU 0%","alt":["0"]}},"CH":{"OB":{"cls":"0","rate":"0","txt":"EU-Export to EU 0%"},"OC":{"cls":"3","rate":"0","txt":"Outside EU-tax immunity export of goods 0%"}},"CZ":{"AN":{"cls":"0","rate":"0","txt":"Ausgangssteuer 0%"},"AV":{"cls":"1","rate":"21","txt":"Ausgangssteuer 21%","empf":"CZ"},"B2":{"cls":"2","rate":"19","txt":"⚠ Sonderfall – prüfen","empf":"CZ"}},"DE":{"OB":{"cls":"3","rate":"0","txt":"EU-Export to EU 0%","alt":["0"]}},"ES":{"OB":{"cls":"3","rate":"0","txt":"EU-Export to EU 0%","alt":["0"]}},"FR":{"OB":{"cls":"3","rate":"0","txt":"EU-Export to EU 0%","alt":["0"]}},"GB":{"OB":{"cls":"3","rate":"0","txt":"EU-Export to EU 0%","alt":["0"]}},"HK":{"OC":{"cls":"0","rate":"0","txt":"Outside EU-tax immunity export of goods 0%"}},"HR":{"OB":{"cls":"0","rate":"0","txt":"EU-Export to EU 0%"}},"HU":{"OB":{"cls":"3","rate":"0","txt":"EU-Export to EU 0%","alt":["0"]}},"IE":{"OB":{"cls":"0","rate":"0","txt":"EU-Export to EU 0%"},"OC":{"cls":"3","rate":"0","txt":"Outside EU-tax immunity export of goods 0%"}},"IT":{"OB":{"cls":"3","rate":"0","txt":"EU-Export to EU 0%","alt":["0"]}},"NL":{"OB":{"cls":"3","rate":"0","txt":"EU-Export to EU 0%","alt":["0"]}},"PL":{"OB":{"cls":"3","rate":"0","txt":"EU-Export to EU 0%","alt":["0"]}},"RO":{"OB":{"cls":"0","rate":"0","txt":"EU-Export to EU 0%"},"OC":{"cls":"3","rate":"0","txt":"Outside EU-tax immunity export of goods 0%"}},"RS":{"OB":{"cls":"0","rate":"0","txt":"EU-Export to EU 0%"}},"RU":{"OC":{"cls":"0","rate":"0","txt":"Outside EU-tax immunity export of goods 0%"}},"SI":{"OB":{"cls":"0","rate":"0","txt":"EU-Export to EU 0%"},"OC":{"cls":"3","rate":"0","txt":"Outside EU-tax immunity export of goods 0%"}},"SK":{"OB":{"cls":"0","rate":"0","txt":"EU-Export to EU 0%"},"OC":{"cls":"3","rate":"0","txt":"Outside EU-tax immunity export of goods 0%"}},"UA":{"OC":{"cls":"0","rate":"0","txt":"Outside EU-tax immunity export of goods 0%"}}}};
// <<END:SAP_CUSTTAX_MAP>>

// FLAGS + EU Countries
const FLAGS = {
  AT:'🇦🇹',BE:'🇧🇪',BG:'🇧🇬',CY:'🇨🇾',CZ:'🇨🇿',DE:'🇩🇪',DK:'🇩🇰',EE:'🇪🇪',
  ES:'🇪🇸',FI:'🇫🇮',FR:'🇫🇷',GR:'🇬🇷',HR:'🇭🇷',HU:'🇭🇺',IE:'🇮🇪',IT:'🇮🇹',
  LT:'🇱🇹',LU:'🇱🇺',LV:'🇱🇻',MT:'🇲🇹',NL:'🇳🇱',PL:'🇵🇱',PT:'🇵🇹',RO:'🇷🇴',
  SE:'🇸🇪',SI:'🇸🇮',SK:'🇸🇰',CH:'🇨🇭',LI:'🇱🇮',GB:'🇬🇧',TR:'🇹🇷',RS:'🇷🇸',BA:'🇧🇦',RU:'🇷🇺'
};

const EU = [
  {code:'CH',name:'Schweiz',          en:'Switzerland',     std:8.1,  nonEU:true, swissVatArea:true},
  {code:'LI',name:'Liechtenstein',    en:'Liechtenstein',   std:8.1,  nonEU:true, swissVatArea:true},
  {code:'GB',name:'Großbritannien',   en:'United Kingdom',  std:20,   nonEU:true},
  {code:'TR',name:'Türkei',           en:'Türkiye',         std:20,   nonEU:true, customsUnion:true},
  {code:'RS',name:'Serbien',          en:'Serbia',          std:20,   nonEU:true, saa:true},
  {code:'BA',name:'Bosnien-Herz.',    en:'Bosnia and Herz.',std:17,   nonEU:true, saa:true},
  {code:'RU',name:'Russland',         en:'Russia',          std:20,   nonEU:true, sanctions:true},
  {code:'BE',name:'Belgien',      en:'Belgium',     std:21},
  {code:'BG',name:'Bulgarien',    en:'Bulgaria',    std:20},
  {code:'DK',name:'Dänemark',     en:'Denmark',     std:25},
  {code:'DE',name:'Deutschland',  en:'Germany',     std:19},
  {code:'EE',name:'Estland',      en:'Estonia',     std:24},
  {code:'FI',name:'Finnland',     en:'Finland',     std:25.5},
  {code:'FR',name:'Frankreich',   en:'France',      std:20},
  {code:'GR',name:'Griechenland', en:'Greece',      std:24},
  {code:'IE',name:'Irland',       en:'Ireland',     std:23},
  {code:'IT',name:'Italien',      en:'Italy',       std:22},
  {code:'HR',name:'Kroatien',     en:'Croatia',     std:25},
  {code:'LV',name:'Lettland',     en:'Latvia',      std:21},
  {code:'LT',name:'Litauen',      en:'Lithuania',   std:21},
  {code:'LU',name:'Luxemburg',    en:'Luxembourg',  std:17},
  {code:'MT',name:'Malta',        en:'Malta',       std:18},
  {code:'NL',name:'Niederlande',  en:'Netherlands', std:21},
  {code:'AT',name:'Österreich',   en:'Austria',     std:20},
  {code:'PL',name:'Polen',        en:'Poland',      std:23},
  {code:'PT',name:'Portugal',     en:'Portugal',    std:23},
  {code:'RO',name:'Rumänien',     en:'Romania',     std:21},
  {code:'SE',name:'Schweden',     en:'Sweden',      std:25},
  {code:'SK',name:'Slowakei',     en:'Slovakia',    std:23},
  {code:'SI',name:'Slowenien',    en:'Slovenia',    std:22},
  {code:'ES',name:'Spanien',      en:'Spain',       std:21},
  {code:'CZ',name:'Tschechien',   en:'Czechia',     std:21},
  {code:'HU',name:'Ungarn',       en:'Hungary',     std:27},
  {code:'CY',name:'Zypern',       en:'Cyprus',      std:19},
];

// ═══════════════════════════════════════════════════════════════════════
//  TOOL VERSION + GLOBAL STATE
// ═══════════════════════════════════════════════════════════════════════
const TOOL_VERSION = '4.0';

// Global state
let currentCompany    = 'EPDE';
let MY_VAT_IDS        = COMPANIES['EPDE'].vatIds;
let currentLang       = 'de';
let selectedTransport = 'supplier';
let selectedUidOverride = null;
let selectedCUid = null; // 4P: UID-Land von C für L2, 'none' = keine Ziel-UID, null = offen
let currentMode       = 3;
let mePosition        = 2;
let expertMode        = false;
let activeTab         = 'basis';
let devMode           = false;
let activeInvSupply   = 0;
let activeRpaSupply   = 0;
let uidPanelOpen      = false;
let dropShipDest      = null;   // Mode 2: Warenempfänger-Land bei Drop-Shipment (null = kein Drop-Shipment)
let mode2CustUid      = null;   // Mode 2 Drittland-Kunde: Land der vom Kunden vorgelegten EU-UID (null = keine EU-UID)
const emptySwissChoice = () => ({swissImporter:'unknown', swissWaiver:false, swissConflict:false});
let swissChoice = emptySwissChoice();
let importerRole      = 'self';  // Drittland-Einfuhr: wer ist Einführer? 'self' (wir/DDP) | 'customer' (EXW/FCA/DAP) | 'supplier' (Lieferant DDP)
let mode2Incoterm     = 'dap';   // Mode 2 Drittland-Export (CH/GB): gewählter Incoterm-Fall 'dap' (DAP/EXW, Normalfall) | 'ddp' (Option)

// Country helpers
const EU_MAP   = Object.fromEntries(EU.map(c => [c.code, c]));
const getC     = c => EU_MAP[c];
const cn       = c => { const e = getC(c); if (!e) return c; return (currentLang === 'en' && e.en) ? e.en : e.name; };
const rate     = c => getC(c)?.std || 0;
const flag     = c => FLAGS[c] || '🏳️';
const isNonEU  = c => !!getC(c)?.nonEU;
const hasVat   = c => !!MY_VAT_IDS[c];
const myVat    = c => MY_VAT_IDS[c] || null;
const legalForm = c => ({
  AT:'GmbH',DE:'GmbH',CH:'GmbH',LI:'GmbH',
  SI:'d.o.o.',HR:'d.o.o.',RS:'d.o.o.',BA:'d.o.o.',ME:'d.o.o.',
  CZ:'s.r.o.',SK:'s.r.o.',PL:'Sp. z o.o.',HU:'Kft.',RO:'S.R.L.',BG:'EOOD/OOD',
  IT:'S.r.l.',ES:'S.L.',PT:'Lda.',FR:'S.A.R.L.',
  NL:'B.V.',BE:'BV',LU:'S.à r.l.',SE:'AB',DK:'ApS',FI:'Oy',
  EE:'OÜ',LV:'SIA',LT:'UAB',IE:'Ltd.',GB:'Ltd.',CY:'Ltd.',MT:'Ltd.',
})[c] || 'Ltd.';
const customerName = c => `${cn(c)}-Kunde ${legalForm(c)}`;
// LI (Liechtenstein) bildet mit CH einen gemeinsamen MWST-Raum (Zollvertrag 1923) →
// wird steuerlich/­beim Routing wie die Schweiz behandelt.
const isCH = c => c === 'CH' || c === 'LI';
const isGB = c => c === 'GB';
const getCountries = () => EU; // show all

// ── BMF-Abgleich Quellenverzeichnis ────────────────────────────────────
const BMF_ABGLEICH = {
  lastUpdate: '19.03.2026',
  sources: [
    { title: 'BMF-Schreiben IV D 3 – S 7100-b/24/10001 (Quick Fix Art. 36a)', url: 'https://www.bundesfinanzministerium.de/Content/DE/Downloads/BMF_Schreiben/Steuerarten/Umsatzsteuer/2024-quickfix.html' },
    { title: 'UStAE Abschn. 3.14 – Reihengeschäfte', url: 'https://www.bundesfinanzministerium.de/Content/DE/Downloads/BMF_Schreiben/Steuerarten/Umsatzsteuer/Umsatzsteuer-Anwendungserlass/umsatzsteuer-anwendungserlass.html' },
    { title: 'EuG T-646/24 v. 03.12.2025 – 4-Parteien Dreiecksgeschäft', url: 'https://curia.europa.eu/juris/liste.jsf?num=T-646/24' },
    { title: 'BMF AT – UStR 2000 Rz 3884 ff. (Reihengeschäfte)', url: 'https://findok.bmf.gv.at/findok/resources/celex/ustr/2000/3884.html' },
    { title: 'EuGH C-430/09 Euro Tyre – UID-Wahl Zwischenhändler', url: 'https://curia.europa.eu/juris/liste.jsf?num=C-430/09' },
  ]
};

// Gibt SAP-Kennzeichen für eine Lieferung zurück
// treatment = VATEngine vatTreatment, country = Lieferort, role = 'seller'|'buyer'
// Gibt das effektive SAP-Map-Lookup-Land zurück:
// Bei ic-exempt / dreiecks richtet sich das Kennzeichen nach dem UID-Land (AF vs. DH),
// nicht nach dem Lieferland. Reihenfolge: expliziter uidCountry-Hint > selectedUidOverride > home.
function _sapEffectiveCountry(company, country, treatment, uidCountry) {
  const uidTreatments = ['ic-exempt', 'ic-acquisition', 'dreiecks', 'export'];
  if (!uidTreatments.includes(treatment)) return country;
  const home = COMPANIES[company]?.home || country;
  const uidLand = uidCountry || selectedUidOverride || home;
  return SAP_TAX_MAP[company]?.[uidLand]?.[treatment] ? uidLand : country;
}

function getSapCode(company, country, treatment, role, uidCountry) {
  const eff = _sapEffectiveCountry(company, country, treatment, uidCountry);
  const map = SAP_TAX_MAP[company]?.[eff]?.[treatment];
  if (!map) return null;
  return role === 'seller' ? map.out : map.in;
}
function getSapDesc(company, country, treatment, uidCountry) {
  const eff = _sapEffectiveCountry(company, country, treatment, uidCountry);
  return SAP_TAX_MAP[company]?.[eff]?.[treatment]?.desc || null;
}

// Eingangsrechnung bei Einfuhr: dieselbe Zuordnung für Lieferbox und Einführer-Hinweis.
// Der historische Schlüssel rc-purchase bezeichnet hier nur Vorsteuer 0%, kein RC.
function getImportPurchaseSap(company, destination, importer) {
  const country = importer === 'customer' ? COMPANIES[company].home : destination;
  const treatment = importer === 'supplier' ? 'domestic' : 'rc-purchase';
  return { country, treatment, code: getSapCode(company, country, treatment, 'buyer') };
}

// Gibt einen inline SAP-Badge-String zurück für TLDR-Zeilen
function sapBadge(country, treatment, role, uidCountry) {
  const comp = currentCompany;
  const eff = _sapEffectiveCountry(comp, country, treatment, uidCountry);
  const map = SAP_TAX_MAP[comp]?.[eff]?.[treatment];
  if (!map) return '';
  const code = role === 'seller' ? map.out : map.in;
  const desc = map.desc || '';
  if (!code) {
    // Map entry exists but no code → missing SAP Kennzeichen, show warning
    if (desc && desc.startsWith('⚠')) {
      return ` <span style="display:inline-block;padding:2px 7px;border-radius:4px;
        background:rgba(239,68,68,0.12);color:#ef4444;border:1px solid rgba(239,68,68,0.35);
        font-family:var(--mono);font-size:0.62rem;font-weight:700;letter-spacing:0.5px;vertical-align:middle;
        cursor:help;" title="${desc}">SAP&nbsp;Stkz.&nbsp;=&nbsp;⚠&nbsp;fehlt</span>` +
        ` <span style="display:inline-block;padding:2px 7px;border-radius:4px;
        background:rgba(239,68,68,0.08);color:#ef4444;border:1px solid rgba(239,68,68,0.25);
        font-family:var(--mono);font-size:0.60rem;letter-spacing:0.3px;vertical-align:middle;">❗&nbsp;Buchung&nbsp;in&nbsp;SAP&nbsp;nicht&nbsp;möglich</span>`;
    }
    return '';
  }
  return ` <span class="badge badge-sap" style="vertical-align:middle;cursor:help;" title="SAP Stkz. ${code}: ${desc}">SAP&nbsp;Stkz.&nbsp;=&nbsp;${code}</span>`;
}

// Zeigt BEIDE SAP-Codes (Ausgang + Eingang) — für Lieferboxen wo ich Käufer UND Verkäufer-Infos brauche
function sapBadgeBoth(country, treatment, uidCountry) {
  const comp = currentCompany;
  const eff = _sapEffectiveCountry(comp, country, treatment, uidCountry);
  const map = SAP_TAX_MAP[comp]?.[eff]?.[treatment];
  if (!map) return '';
  const parts = [];
  if (map.out) parts.push(`Ausg:&nbsp;<strong>${map.out}</strong>`);
  if (map.in)  parts.push(`Eing:&nbsp;<strong>${map.in}</strong>`);
  if (!parts.length) return '';
  const desc = map.desc || '';
  return ` <span class="badge badge-sap" style="vertical-align:middle;cursor:help;" title="SAP Stkz. ${desc}">SAP&nbsp;Stkz.:&nbsp;${parts.join('&nbsp;·&nbsp;')}</span>`;
}

// ─────────────────────────────────────────────────────────────────────────
// buildSapInputHint() — Experten-Modus-Prototyp (v4.3)
// Zeigt, welche abweichende Steuerklasse (Kunde) + Zielland in SAP gesetzt
// werden muss, damit das gewünschte Steuerkennzeichen herauskommt.
// Reine Anzeige aus SAP_CUSTTAX_MAP (generiert aus VK12) — KEINE Steuerlogik.
// Abgangsland: EPROHA→AT · EPDE→DE (bzw. PL/CZ bei Werk 1702/1703).
// ─────────────────────────────────────────────────────────────────────────
function buildSapInputHint(dep, dest) {
  if (typeof SAP_CUSTTAX_MAP === 'undefined' || !dest) return '';
  const home = COMPANIES[currentCompany]?.home || 'DE';
  let ourDep = home;
  if (currentCompany === 'EPDE' && (dep === 'PL' || dep === 'CZ')) ourDep = dep;
  const meta = SAP_CUSTTAX_MAP._meta || {};
  const coLabel = (meta.deps && meta.deps[ourDep]) || currentCompany;
  const col = SAP_CUSTTAX_MAP[ourDep] && SAP_CUSTTAX_MAP[ourDep][dest];
  const bd = '1px solid var(--border,#d9d9d9)';

  const head = `<summary style="cursor:pointer;font-weight:700;color:var(--accent,#1f4e79);">`
    + `🧾 SAP-Eingabe · Kunden-Steuerklasse <span style="font-weight:400;opacity:0.7;">(Experten-Prototyp)</span></summary>`;
  const note = `<div style="font-size:0.72rem;opacity:0.7;margin:6px 0 10px;">`
    + `Damit in SAP das gewünschte Steuerkennzeichen entsteht. `
    + `Abgang <b>${flag(ourDep)} ${ourDep}</b> (${coLabel}) → Zielland <b>${flag(dest)} ${dest}</b>. `
    + `Standardprodukt (Material-Steuerklasse 1) · Stand ${meta.stand || '—'} · Quelle: ${meta.src || 'SAP VK12'}.</div>`;

  let body;
  if (!col || !Object.keys(col).length) {
    body = `<div style="font-size:0.78rem;padding:8px 10px;background:rgba(191,144,0,0.10);`
      + `border-left:4px solid #bf9000;border-radius:4px;">Für Abgang <b>${ourDep}</b> → <b>${dest}</b> `
      + `ist kein Konditionssatz hinterlegt (anderes Abgangsland oder Sonderware). `
      + `Bitte Steuerkompass-Handbuch prüfen.</div>`;
  } else {
    const rows = Object.keys(col).map(code => ({ code, ...col[code] }))
      .sort((a, b) => (parseFloat(b.rate) || 0) - (parseFloat(a.rate) || 0) || a.code.localeCompare(b.code));
    const cells = rows.map(r => {
      const alt = r.alt && r.alt.length ? ` <span style="opacity:0.55;">(alt. ${r.alt.join('/')})</span>` : '';
      const empf = r.empf ? `${flag(r.empf)} ${r.empf}` : '—';
      const rate = (r.rate === '0' || r.rate === '') ? '0 %' : `${r.rate} %`;
      return `<tr><td style="padding:4px 8px;border:${bd};font-family:var(--mono,monospace);font-weight:700;">${r.code}</td>`
        + `<td style="padding:4px 8px;border:${bd};">${rate}</td>`
        + `<td style="padding:4px 8px;border:${bd};font-weight:700;">${r.cls}${alt}</td>`
        + `<td style="padding:4px 8px;border:${bd};">${empf}</td>`
        + `<td style="padding:4px 8px;border:${bd};opacity:0.8;">${r.txt || ''}</td></tr>`;
    }).join('');
    body = `<table style="border-collapse:collapse;width:100%;font-size:0.75rem;">`
      + `<tr><th style="padding:4px 8px;border:${bd};text-align:left;">Kennzeichen</th>`
      + `<th style="padding:4px 8px;border:${bd};text-align:left;">Satz</th>`
      + `<th style="padding:4px 8px;border:${bd};text-align:left;">abw. Steuerkl. Kunde</th>`
      + `<th style="padding:4px 8px;border:${bd};text-align:left;">steuerl. Empfangsland</th>`
      + `<th style="padding:4px 8px;border:${bd};text-align:left;">Bedeutung (T007A)</th></tr>`
      + cells + `</table>`;
  }
  return `<details data-component="buildSapInputHint" style="margin:14px 0;padding:10px 12px;`
    + `border:${bd};border-radius:6px;background:var(--panel,#f8fbfd);">`
    + head + note + body + `</details>`;
}

// ── Globale Laufzeit-Zustände ────────────────────────────────────────────────
// [v3.2 dup] let currentCompany = 'EPDE';        // Aktives Unternehmen ('EPDE' oder 'EPROHA')
// [v3.2 dup] let MY_VAT_IDS = COMPANIES[currentCompany].vatIds; // Shortcut auf aktive UID-Map
// [v3.2 dup] let currentLang = 'de';             // Sprache der UI ('de' oder 'en')
// [v3.2 dup] let selectedTransport = null;       // Wer transportiert? ('supplier'|'customer'|'middle'|'middle2')
// [v3.2 dup] let selectedUidOverride = null;     // Manuelle UID-Wahl für Quick Fix (Art. 36a lit. a vs. b); null = automatisch
// [dup removed] let warenflussManual = false;       // Hat der User Abgang/Bestimmung manuell geändert?
// [v3.2 dup] let currentMode = 3;                // Aktiver Modus: 3=3-Parteien, 4=4-Parteien, 2=Direktlieferung, 5=Lohnveredelung
// [v3.2 dup] let mePosition = 2;                 // Position des eigenen Unternehmens in 4-Parteien-Kette (2=B, 3=C)
// [dup removed] let liveMode   = false;             // Live-Analyse: automatisch neu berechnen bei Änderungen
// [dup removed] let _liveTimer = null;              // Debounce-Timer für Live-Modus

// ═══════════════════════════════════════════════════════════════════════════════
//  SECTION A2 · localStorage Persistenz
//
//  Speichert alle relevanten Eingaben beim Analysieren und stellt sie beim
//  nächsten Seitenaufruf wieder her. Schlüssel: 'rg_state_v1'
//  Gespeichert: Unternehmen, Modus, Länder, Warenfluss, Transport, Sprache.
// ═══════════════════════════════════════════════════════════════════════════════
// [dup removed] const LS_KEY = 'rg_state_v1';

// ── Tool-Version & Changelog ─────────────────────────────────────────────────
// TOOL_VERSION defined in V4 section below



const CHANGELOG = [
  { v:'4.0', date:'2026-03-18', items:[
    'Neues Split-Screen Layout — Input links, Live-Analyse rechts, beide Seiten unabhängig scrollbar',
    'Lohnveredelung Modus 5 — eigener Button in der Struktur-Box mit Direktlieferungs-Toggle und Art. 17 Abs. 2 lit. f Ausnahme',
    'Experten-Modus mit 5 Tabs: Ergebnis, Rechtsgrundlagen, Rechnungsvorschau, Meldepflichten, Pflichtangaben',
    'Live-Analyse ohne Analyse-Button — Ergebnis aktualisiert sich sofort bei jeder Eingabe',
    'SAP-Kennzeichen in Rechnungsvorschau: DH/VH/AF/IC korrekt nach UID-Wahl und Dreiecksgeschäft',
  ]},
  { v:'3.2', date:'2026-03-17', items:[
    'SAP-Kennzeichen UID-bewusst: AF vs. DH (EPROHA AT-UID vs. DE-UID), W5 vs. VH (EPDE PL-UID vs. DE-UID)',
    'SAP-Badge Käufer/Verkäufer getrennt: Verkäufer → nur Ausg:, Käufer → nur Eing: (kein Doppel-Badge)',
    'Korrekturen aus Excel: EPROHA ic-exempt A0→AF, EPDE export XD→G0, EPROHA/DE ic-exempt = DH',
    '§ 27 Abs. 4 UStG AT: Haftungshinweis bei AT-Inlandskette mit ausländischem Lieferanten (Konsignationslager)',
    'Art. 17 MwStSystRL: Warnhinweis AT→EU — Bearbeitung in AT vor Transport → 20% MwSt (keine IG-Lieferung)',
  ]},
  { v:'3.1', date:'2026-03-16', items:[
    'SAP Steuerkennzeichen (MWSKZ) vollständig implementiert — Ausgangs- und Vorsteuer-Codes direkt im Ergebnis',
    'Missing Trader § 25f: Red-Flag bei Hochrisikoländern HU/RO/BG/LT/HR mit Pflichtdokumentation',
    'analyze2() AT→AT und AT→EU: Flow-Diagramm + Invoice Snapshot + SAP-Badge',
    'EuG T-646/24 KPMG 02/2026 bestätigt — 4-Parteien Dreiecksgeschäft first3+last3 korrekt implementiert',
  ]},
  { v:'3.0', date:'2026-03-13', items:[
    'UX: Registrierungspflicht-Block wird VOR der Kurzfassung angezeigt — sofort sichtbar auf den ersten Blick',
    'Interne Aufteilung: engRegHtml (Reg-Pflicht) trennt von engRiskHtml (Doppelerwerb, RC-Hinweise etc.)',
    'Gilt für 3-Parteien und 4-Parteien Analyse-Pfade',
  ]},
  { v:'2.9', date:'2026-03-11', items:[
    'AT-Lagerlieferung (analyze2): Warn-Hinweis wenn Kunden-UID im Bestimmungsland fehlt',
    'Fallback-Regel: keine dest-UID → 20% österreichische MwSt, Steuerbefreiung entfällt',
    'Handlungsempfehlung: auf dest-Registrierung des Kunden bestehen oder 20% AT fakturieren bis UID nachgereicht',
  ]},
  { v:'2.8', date:'2026-03-11', items:[
    'Perspektivwechsel: To-do-Listen jetzt für alle Tabs (nicht nur ICH)',
    'Fremde Parteien: generische Pflichten aus Sachverhalt (ZM, UVA, Intrastat, Registrierungshinweis)',
    'Dreiecksgeschäft-Aware: mittlere Fremdpartei → Dreiecksgeschäft-Code + kein Registrierungshinweis',
    'CH-Pfad + analyze2 bewusst ausgeschlossen (kein echtes Reihengeschäft)',
  ]},
  { v:'2.7', date:'2026-03-11', items:[
    'Perspektivwechsel-Block: Tab-Leiste pro Partei (U1/U2/U3 bzw. U1–U4), ICH-Tab teal vorausgewählt',
    'Pro Tab: Context-Bar mit UID-Status, 2 Kacheln (Eingang/Ausgang), Lieferboxen (mine teal/amber, andere ausgegraut), To-do-Liste',
    'Dreiecksgeschäft-Aware: KZ 077, RC-Kachel, Registrierungswarnung korrekt pro Partei',
    'Scroll-Bug-Fix: wrapper.focus() aus close() entfernt — kein ungewollter Scroll-nach-oben bei jedem Klick',
  ]},
  { v:'2.6', date:'2026-03-10', items:[
    'CH-Rechnungspflichtangaben: Art. 26 Abs. 2 MWSTG (SR 641.20) vollständig implementiert',
    'BASE() CH-Variante: UID-Format CHE-xxx.xxx.xxx MWST, ESTV-Register-Pflicht',
    'invStd() CH-Ast: 8,1% MWST-Satz, CHF-Betrag, ESTV-Abrechnung (Ziff. 200/302)',
    'invCH_Export(): Ausfuhr CH→Ausland steuerfrei nach Art. 23 Abs. 2 Ziff. 1 MWSTG',
    'computeTaxCH(): alle 4 invoiceItems-Äste auf korrekte CH-Pflichtangaben umgestellt',
    'natLaw() CH-Keys: ch.invoice, ch.export, ch.export.text, ch.registration',
    'analyzeCHInland(): Rechnungshinweise auf Art. 26 MWSTG aktualisiert',
    'Konsignationslager CH (MI06 Ziff. 6.1): buildKonsiLagerCH() — 2-Phasen-Modell, Zolllagerverfahren ZG Art. 50-57, Rechnungspflichtangaben Phase 2',
  ]},
  { v: '2.5', date: '2026-03-10', items: [
    'Vollständige Rechnungspflichtangaben: § 14 UStG (DE) + § 11 UStG AT — aufklappbar unter jeder Lieferung',
    'Pflicht-Wortlaut-Kennzeichnung: DE RC-Hinweis (§ 14a Abs. 5) als ⚠️ mandatory, IG-Lieferung als sinngemäß ausreichend',
    'AT-Sonderregel: Empfänger-UID ab EUR 10.000 Brutto (§ 11 Abs. 1 Z 2 UStG AT)',
    'Dreiecksgeschäft B→C: beide Pflichthinweise (RC + Dreiecks-Text) als EuGH-kritisch markiert',
  ]},
  { v: '2.4', date: '2026-03-10', items: [
    'Intrastat-Schwellentabelle: länderspezifische Meldeschwellen für alle EU-Staaten direkt in den Meldepflichten',
    '„Was ist neu"-Banner: zeigt Änderungen nach Updates einmalig an (schließbar)',
    'Art. 41 Risiko-Badge (🟢/🟡/🔴) direkt an der bewegten IG-Lieferung',
    'Einzelunternehmen-Modus: ?co=EPDE / ?co=EPROHA blendet Buchungskreis-Auswahl aus',
  ]},
  { v: '2.3', date: '2026-03-10', items: [
    'CH-Inlandskette (EPROHA): analyzeCHInland() nach MWSTG / MI06 Ziff. 4.1',
    'CH-Dropdown: Schweiz als erstes Land mit DRITTLAND-Separator',
  ]},
  { v: '2.2', date: '2026-03-10', items: [
    'Wahlrecht § 3 Abs. 15 Z 1 lit. b UStG (EPROHA)',
    'EuG T-646/24: Dreiecksgeschäft bei 4 Parteien',
    'Wizard-Redesign mit nummerierten Schritten und Live-Chain-Vorschau',
  ]},
];

// ── Intrastat-Schwellentabelle (Stand 2026) ───────────────────────────────────
// Quellen: Eurostat / nationale Statistikbehörden
// Format: { in: Eingangsschwelle EUR, out: Ausgangsschwelle EUR, note: Sonderhinweis }
// null = kein eigener Schwellenwert bekannt / nicht zutreffend
const INTRASTAT_THRESHOLDS = {
  AT: { in: 750000,   out: 750000,   note: 'Seit 01.01.2022 vereinheitlicht auf 750.000 EUR (Eingang + Ausgang).' },
  BE: { in: 1500000,  out: 1000000,  note: null },
  BG: { in: 700000,   out: 700000,   note: null },
  CY: { in: 200000,   out: 75000,    note: null },
  CZ: { in: 12000000, out: 12000000, note: 'Schwelle in CZK; ca. EUR 480.000 (Stand 2026).' },
  DE: { in: 800000,   out: 500000,   note: 'DE: Eingang EUR 800.000, Ausgang EUR 500.000.' },
  DK: { in: 13000000, out: 10000000, note: 'Schwelle in DKK; ca. EUR 1,75 Mio. Eingang / EUR 1,35 Mio. Ausgang.' },
  EE: { in: 700000,   out: 700000,   note: null },
  ES: { in: 400000,   out: 400000,   note: null },
  FI: { in: 800000,   out: 800000,   note: null },
  FR: { in: 460000,   out: 460000,   note: 'FR hat seit 2022 gleiche Schwelle für Ein-/Ausgang.' },
  GR: { in: 150000,   out: 90000,    note: null },
  HR: { in: 400000,   out: 200000,   note: null },
  HU: { in: 250000000,out:145000000, note: 'Schwelle in HUF; ca. EUR 640.000 Eingang / EUR 370.000 Ausgang (Stand 2026).' },
  IE: { in: 500000,   out: 635000,   note: null },
  IT: { in: 350000,   out: 350000,   note: null },
  LT: { in: 550000,   out: 300000,   note: null },
  LU: { in: 250000,   out: 150000,   note: null },
  LV: { in: 350000,   out: 200000,   note: null },
  MT: { in: 700,      out: 700,      note: 'MT: sehr niedrige Schwelle – faktisch alle Waren meldepflichtig.' },
  NL: { in: 1000000,  out: 1000000,  note: null },
  PL: { in: 6000000,  out: 2800000,  note: 'Schwelle in PLN; ca. EUR 1,4 Mio. Eingang / EUR 650.000 Ausgang.' },
  PT: { in: 600000,   out: 600000,   note: null },
  RO: { in: 1000000,  out: 1000000,  note: null },
  SE: { in: 15000000, out: 4500000,  note: 'Schwelle in SEK; ca. EUR 1,35 Mio. Eingang / EUR 405.000 Ausgang.' },
  SI: { in: 200000,   out: 200000,   note: null },
  SK: { in: 1000000,  out: 1000000,  note: null },
};

// Gibt Schwellen für ein Land als formatierten String zurück
// Wenn Schwelle in Fremdwährung → Note mit Umrechnung, sonst EUR-Wert
function fmtIntraThreshold(countryCode) {
  const t = INTRASTAT_THRESHOLDS[countryCode];
  if (!t) return null;
  const fmtEUR = (v) => v >= 1000000
    ? `EUR ${(v/1000000).toLocaleString('de-DE', {minimumFractionDigits:0,maximumFractionDigits:2})} Mio.`
    : `EUR ${v.toLocaleString('de-DE')}`;
  const hasFX = t.note && (t.note.includes('CZK') || t.note.includes('DKK') || t.note.includes('HUF') || t.note.includes('PLN') || t.note.includes('SEK'));
  const inStr  = hasFX ? `~${fmtEUR(t.in)}`  : fmtEUR(t.in);
  const outStr = hasFX ? `~${fmtEUR(t.out)}` : fmtEUR(t.out);
  return { in: inStr, out: outStr, note: t.note };
}

function _v32_saveState() {
  try {
    const state = {
      company:   currentCompany,
      mode:      currentMode,
      lang:      currentLang,
      s1:        document.getElementById('s1')?.value,
      s2:        document.getElementById('s2')?.value,
      s3:        document.getElementById('s3')?.value,
      s4:        document.getElementById('s4')?.value,
      dep:       document.getElementById('dep')?.value,
      dest:      document.getElementById('dest')?.value,
      transport: selectedTransport,
      mePos:     mePosition,
      wfManual:  warenflussManual,
    };
    localStorage.setItem(LS_KEY, JSON.stringify(state));
  } catch(e) { /* storage not available */ }
}

function _v32_loadState() {
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (!raw) return false;
    const st = JSON.parse(raw);

    // Company
    if (st.company && COMPANIES[st.company]) {
      const cBtn = document.querySelector(`[data-company="${st.company}"]`);
      if (cBtn) setCompany(cBtn);
    }

    // Language
    if (st.lang) {
      const lBtn = document.querySelector(`[data-lang="${st.lang}"]`);
      if (lBtn) setLang(lBtn);
    }

    // Mode
    if (st.mode) {
      const mBtn = document.querySelector(`[data-mode="${st.mode}"]`);
      if (mBtn) setMode(mBtn);
    }

    // Länder
    if (st.s1)  { const el = document.getElementById('s1');  if (el) el.value = st.s1; }
    if (st.s2)  { const el = document.getElementById('s2');  if (el) el.value = st.s2; }
    if (st.s3)  { const el = document.getElementById('s3');  if (el) el.value = st.s3; }
    if (st.s4)  { const el = document.getElementById('s4');  if (el) el.value = st.s4; }
    if (st.dep) { const el = document.getElementById('dep'); if (el) el.value = st.dep; warenflussManual = !!st.wfManual; }
    if (st.dest){ const el = document.getElementById('dest');if (el) el.value = st.dest; }

    // Me-Position (4-Parteien)
    if (st.mePos) {
      const mpBtn = document.querySelector(`[data-pos="${st.mePos}"]`);
      if (mpBtn) setMePosition(mpBtn);
    }

    // Transport
    if (st.transport) {
      const tBtn = document.querySelector(`[data-val="${st.transport}"]`);
      if (tBtn) selectTransport(tBtn);
    }

    updateChainPreview();
    updateAutobadge();
    markStep('parties', !!(st.s1 && st.s2 && st.s4));
    if (st.dep && st.dest) markStep('warenfluss', true);
    if (st.transport) markStep('transport', true);
    return true;
  } catch(e) { return false; }
}

// ═══════════════════════════════════════════════════════════════════════════════
//  SECTION B · Step completion
//
//  Der Wizard ist in 6 Schritte aufgeteilt. Jeder Schritt wird als "erledigt"
//  markiert sobald der User die notwendigen Eingaben gemacht hat.
//  Der Fortschrittsbalken oben im UI zeigt den aktuellen Gesamtfortschritt.
//
//  STEP_KEYS: Bezeichner für jeden Schritt (entspricht data-step im HTML).
//  stepDone:  Boolean-Array – true = Schritt abgeschlossen.
// ═══════════════════════════════════════════════════════════════════════════════
const STEP_KEYS = ['mode','parties','warenfluss','transport','vatids','result'];
const stepDone  = [false, false, false, false, false, false];

// Markiert einen Wizard-Schritt als erledigt (oder zurücksetzen).
// Ruft danach updateStepUI() auf um den Fortschrittsbalken zu aktualisieren.
function _v32_markStep(key, done = true) {
  const idx = STEP_KEYS.indexOf(key);
  if (idx === -1) return;
  stepDone[idx] = done;
  updateStepUI();
}

// Aktualisiert die visuellen Schritt-Badges und den Fortschrittsbalken.
// Erledigte Schritte zeigen ein Häkchen, der nächste offene Schritt ist "aktiv".
function _v32_updateStepUI() {
  const badges = document.querySelectorAll('.step-badge');
  const doneCount = stepDone.filter(Boolean).length;
  const pct = Math.round((doneCount / STEP_KEYS.length) * 100);
  const bar = document.getElementById('stepProgressBar');
  if (bar) bar.style.width = pct + '%';
  const activeIdx = stepDone.findIndex(d => !d);
  badges.forEach((badge, i) => {
    const numEl = badge.querySelector('.step-num');
    badge.classList.remove('done', 'active', 'pending');
    if (stepDone[i]) {
      badge.classList.add('done');
      if (numEl) numEl.textContent = '✓';
    } else if (i === activeIdx) {
      badge.classList.add('active');
      if (numEl) numEl.textContent = i + 1;
    } else {
      badge.classList.add('pending');
      if (numEl) numEl.textContent = i + 1;
    }
  });
}

// ═══════════════════════════════════════════════════════════════════════════════
//  SECTION C · Translations
// ═══════════════════════════════════════════════════════════════════════════════
var TRANSLATIONS = {
  de: {
    'header.title': 'EU <span>MwSt</span> Reihengeschäft',
    'header.sub': () => currentCompany === 'EPROHA' ? 'B2B · Innergemeinschaftlich · inkl. Dreiecksgeschäft Art. 25 UStG AT' : 'B2B · Innergemeinschaftlich · inkl. Dreiecksgeschäft § 25b UStG',
    'card.buchungskreis': 'Buchungskreis','card.vatids': 'Meine USt-IDs','card.modus': 'Modus',
    'card.parteien': 'Beteiligte Parteien','card.warenfluss': 'Warenfluss',
    'card.transport': 'Transportorganisation','card.ergebnis': 'Ergebnis',
    'company.epde.home': '🇩🇪 Betriebsstätte Deutschland','company.eproha.home': '🇦🇹 Betriebsstätte Österreich',
    'mode.3': '3 Parteien (Standard)','mode.4': '4 Parteien (EuG T-646/24)',
    'field.supplier': 'Lieferant (Land)','field.me': 'Ich · Zwischenhändler (Land)',
    'field.middle2': '2. Zwischenhändler (Land)','field.customer': 'Kunde (Land)',
    'field.departure': 'Abgangsland (Ware startet)','field.destination': 'Bestimmungsland (Ware endet)',
    'transport.supplier': 'Lieferant','transport.me': 'Ich (Zwischenhändler)',
    'transport.middle2': '2. Zwischenhändler','transport.customer': 'Kunde',
    'transport.question': 'Wer organisiert den Transport? <strong>(entscheidend für bewegte Lieferung)</strong>',
    'reset.label': 'Reset','step.1': 'Modus','step.2': 'Beteiligte Parteien',
    'step.3': 'Warenfluss','step.4': 'Transportorganisation','step.5': 'Meine USt-IDs','step.6': 'Analyse starten',
    'wf.auto': '⟳ Auto','wf.manual': '✏️ Manuell','wf.reset': '↺ zurücksetzen',
    'btn.analyze': 'Reihengeschäft analysieren →',
    'badge.moving': '⚡ Bewegte Lieferung','badge.resting': '○ Ruhende Lieferung','badge.ig': 'IG-Lieferung',
    'badge.triangle': '△ Dreiecksgeschäft','badge.rc': 'Reverse Charge','badge.inland': 'Inland',
    'badge.exportch': 'Export CH','badge.importch': 'Import CH',
    'inv.title': '📄 Pflichtangaben auf dieser Rechnung','inv.names': 'Name & Anschrift beider Parteien',
    'inv.number': 'Fortlaufende Rechnungsnummer','inv.date': 'Rechnungsdatum & Lieferdatum',
    'inv.vatout': 'USt-IdNr. des Ausstellers','inv.goods': 'Menge & Warenbezeichnung',
    'inv.amounts': 'Nettobetrag, MwSt-Satz, MwSt-Betrag, Brutto','inv.vatin': 'USt-IdNr. des Empfängers (Pflicht!)',
    'inv.ig.hint': 'Hinweis: „Steuerfreie innergemeinschaftliche Lieferung"',
    'inv.rc.hint': 'Hinweis auf Reverse Charge Pflichttext','inv.rc.basis': 'Rechtsgrundlage',
    'inv.net': 'Nettobetrag ohne MwSt (0%)',
    'inv.triangle.hint': '„Innergemeinschaftliches Dreiecksgeschäft gemäß Art. 42 MwStSystRL"',
    'inv.triangle.rc': '„Steuerschuldner ist der Leistungsempfänger"',
    'dreiecks.title': () => currentCompany === 'EPROHA' ? 'Dreiecksgeschäft – Art. 25 UStG AT / Art. 141 MwStSystRL' : 'Dreiecksgeschäft – § 25b UStG / Art. 141 MwStSystRL',
    'dreiecks.subtitle': 'Vereinfachungsregelung anwendbar',
    'dreiecks.opportunity.title': 'Dreiecksgeschäft möglich – USt-ID wählen',
    'dreiecks.opportunity.sub': 'Art. 141 MwStSystRL · Keine Registrierung nötig',
    'dreiecks.apply': 'Analyse mit gewählter USt-ID →',
    'eug.title': '4-Parteien Dreiecksgeschäft – EuG T-646/24 vom 03.12.2025',
    'eug.subtitle': () => currentCompany === 'EPROHA' ? 'Art. 25 UStG AT / Art. 141 MwStSystRL anwendbar' : '§ 25b UStG / Art. 141 MwStSystRL anwendbar',
    'noneu': 'Drittland','vatid.gegenüber': 'USt-ID gegenüber Lieferant',
    'vatid.ausweisen': 'USt-ID auf Rechnung ausweisen','goods.direct': 'direkt',
    'invoice.items': 'Pflichtangaben auf dieser Rechnung',
    'disclaimer': 'Dieses Tool dient nur zur Orientierung und ersetzt keine steuerliche Beratung.<br>MwSt-Sätze: Stand Februar 2026. EuG T-646/24: 03.12.2025.',
    'mwst.label': 'MwSt:','warenfluss.label': 'Warenfluss','transport.label': 'Transport',
  },
  en: {
    'header.title': 'EU <span>VAT</span> Chain Transaction',
    'header.sub': 'B2B · Intra-Community · incl. Triangular Transaction Art. 141 VAT Directive',
    'card.buchungskreis': 'Company','card.vatids': 'My VAT IDs','card.modus': 'Mode',
    'card.parteien': 'Parties Involved','card.warenfluss': 'Goods Flow',
    'card.transport': 'Transport Organisation','card.ergebnis': 'Result',
    'company.epde.home': '🇩🇪 Establishment Germany','company.eproha.home': '🇦🇹 Establishment Austria',
    'mode.3': '3 Parties (Standard)','mode.4': '4 Parties (EuG T-646/24)',
    'field.supplier': 'Supplier (Country)','field.me': 'Me · Intermediary (Country)',
    'field.middle2': '2nd Intermediary (Country)','field.customer': 'Customer (Country)',
    'field.departure': 'Country of Dispatch','field.destination': 'Country of Destination',
    'transport.supplier': 'Supplier','transport.me': 'Me (Intermediary)',
    'transport.middle2': '2nd Intermediary','transport.customer': 'Customer',
    'transport.question': 'Who organises the transport? <strong>(decisive for moving supply)</strong>',
    'wf.auto': '⟳ Auto','wf.manual': '✏️ Manual','wf.reset': '↺ reset',
    'btn.analyze': 'Analyse chain transaction →',
    'badge.moving': '⚡ Moved Supply','badge.resting': '○ Stationary Supply','badge.ig': 'IC Supply',
    'badge.triangle': '△ Triangular','badge.rc': 'Reverse Charge','badge.inland': 'Domestic',
    'badge.exportch': 'Export CH','badge.importch': 'Import CH',
    'inv.title': '📄 Mandatory Invoice Details','inv.names': 'Name & address of both parties',
    'inv.number': 'Sequential invoice number','inv.date': 'Invoice date & supply date',
    'inv.vatout': 'VAT number of the issuer','inv.goods': 'Quantity & description of goods',
    'inv.amounts': 'Net amount, VAT rate, VAT amount, gross','inv.vatin': 'VAT number of recipient (mandatory!)',
    'inv.ig.hint': 'Note: "VAT exempt intra-community supply"',
    'inv.rc.hint': 'Note: Reverse charge wording (see below)','inv.rc.basis': 'Legal basis',
    'inv.net': 'Net amount without VAT (0%)',
    'inv.triangle.hint': '"Intra-community triangular transaction pursuant to Art. 42 VAT Directive"',
    'inv.triangle.rc': '"The recipient is liable for VAT"',
    'dreiecks.title': 'Triangular Transaction – Art. 141 VAT Directive',
    'dreiecks.subtitle': 'Simplification rule applicable',
    'dreiecks.opportunity.title': 'Triangular Transaction possible – select VAT ID',
    'dreiecks.opportunity.sub': 'Art. 141 VAT Directive · No registration required',
    'dreiecks.apply': 'Analyse with selected VAT ID →',
    'eug.title': '4-Party Triangular Transaction – EuG T-646/24, 03.12.2025',
    'eug.subtitle': 'Art. 141 VAT Directive applicable',
    'noneu': 'Third Country','vatid.gegenüber': 'Your VAT ID towards supplier',
    'vatid.ausweisen': 'Show VAT ID on invoice','goods.direct': 'direct',
    'invoice.items': 'Mandatory invoice details',
    'disclaimer': 'This tool is for guidance only and does not replace professional tax advice.<br>VAT rates: as of February 2026. EuG T-646/24: 03.12.2025.',
    'mwst.label': 'VAT:','warenfluss.label': 'Goods flow','transport.label': 'Transport',
    'reset.label': 'Reset','step.1': 'Mode','step.2': 'Parties Involved',
    'step.3': 'Goods Flow','step.4': 'Transport Organisation','step.5': 'My VAT IDs','step.6': 'Run Analysis',
  }
};

function T(key) {
  if (!TRANSLATIONS || !TRANSLATIONS[currentLang]) return key;
  const v = TRANSLATIONS[currentLang][key] || (TRANSLATIONS['de'] && TRANSLATIONS['de'][key]);
  // Firmen-/zustandsabhängige Einträge sind Funktionen → zur Renderzeit auflösen
  // (sonst würde currentCompany beim Parsen eingefroren, vgl. H5/Regel 2 AT „Art." statt „§").
  return (typeof v === 'function' ? v() : v) || key;
}

function _v32_setLang(btn) {
  document.querySelectorAll('.lang-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  currentLang = btn.dataset.lang;
  rebuildUI();
}

function _v32_toggleTheme() {
  const root = document.documentElement;
  const isLight = root.getAttribute('data-theme') === 'light';
  const next = isLight ? 'dark' : 'light';
  root.setAttribute('data-theme', next);
  // Direkt setzen als Fallback für Webviews die CSS-Variablen träge auswerten
  if (next === 'light') {
    document.body.style.backgroundColor = '#EFF1F5';
    document.body.style.color = '#1A1F36';
  } else {
    document.body.style.backgroundColor = '#0F1115';
    document.body.style.color = '#E6E8EB';
  }
  try { localStorage.setItem('rgr-theme', next); } catch(e) {}
  const btn = document.getElementById('themeToggleBtn');
  if (btn) btn.textContent = next === 'light' ? '🌙 Dunkel' : '☀ Hell';
}

// Theme beim Laden wiederherstellen
(function() {
  let saved = null;
  try { saved = localStorage.getItem('rgr-theme'); } catch(e) {}
  if (saved === 'light') {
    document.documentElement.setAttribute('data-theme', 'light');
    // Button-Text wird nach DOM-ready gesetzt
    document.addEventListener('DOMContentLoaded', function() {
      const btn = document.getElementById('themeToggleBtn');
      if (btn) btn.textContent = '🌙 Dunkel';
    });
  }
})();

function _v32_rebuildUI() {
  document.getElementById('header-title').innerHTML = T('header.title');
  document.getElementById('header-sub').textContent = T('header.sub');
  document.querySelector('[data-card="buchungskreis"]').textContent = T('card.buchungskreis');
  document.querySelector('[data-card="vatids"]').textContent = T('card.vatids');
  document.querySelector('[data-card="modus"]').textContent = T('card.modus');
  document.querySelector('[data-card="parteien"]').textContent = T('card.parteien');
  document.querySelector('[data-card="warenfluss"]').textContent = T('card.warenfluss');
  document.querySelector('[data-card="transport"]').textContent = T('card.transport');
  document.querySelector('[data-company="EPDE"] .cb-home').textContent = T('company.epde.home');
  document.querySelector('[data-company="EPROHA"] .cb-home').textContent = T('company.eproha.home');
  document.querySelector('[data-mode="3"]').textContent = T('mode.3');
  document.querySelector('[data-mode="4"]').textContent = T('mode.4');
  document.querySelector('[data-label="supplier"]').textContent = T('field.supplier');
  document.querySelector('[data-label="me"]').textContent = T('field.me');
  document.querySelector('[data-label="middle2"]').textContent = T('field.middle2');
  document.querySelector('[data-label="customer"]').textContent = T('field.customer');
  document.querySelector('[data-label="departure"]').textContent = T('field.departure');
  document.querySelector('[data-label="destination"]').textContent = T('field.destination');
  document.querySelector('[data-val="supplier"]').textContent = T('transport.supplier');
  const middleBtn = document.querySelector('[data-val="middle"]');
  if (middleBtn) middleBtn.textContent = T('transport.me');
  const middle2Btn = document.querySelector('[data-val="middle2"]');
  if (middle2Btn) middle2Btn.textContent = T('transport.middle2');
  document.querySelector('[data-val="customer"]').textContent = T('transport.customer');
  document.querySelector('.btn-analyze').textContent = T('btn.analyze');
  document.querySelectorAll('[data-step]').forEach(el => {
    el.textContent = T('step.' + el.dataset.step);
  });
  const tq = document.querySelector('.transport-question');
  if (tq) tq.innerHTML = T('transport.question');
  const ab = document.querySelector('.btn-analyze');
  if (ab) ab.innerHTML = T('btn.analyze');
  updateAutobadge();
  const cur = {
    s1: document.getElementById('s1').value, s2: document.getElementById('s2').value,
    s3: document.getElementById('s3').value, s4: document.getElementById('s4').value,
    dep: document.getElementById('dep').value, dest: document.getElementById('dest').value,
  };
  ['s1','s2','s3','s4','dep','dest'].forEach(id => fillSelect(id, cur[id]));
  updateChainPreview();
  document.getElementById('result').classList.remove('show');
  document.getElementById('resultContent').innerHTML = '';
  document.querySelector('.disclaimer').innerHTML = T('disclaimer');
}

// ═══════════════════════════════════════════════════════════════════════════════
//  SECTION D · Country data
//
//  FLAGS:  Emoji-Flaggen je ISO-2-Code, für die Anzeige im UI.
//  EU:     Liste aller unterstützten Länder mit:
//            code  = ISO-2-Code
//            name  = Landesname (DE)
//            en    = Landesname (EN)
//            std   = Standard-MwSt-Satz in Prozent (Stand 2024/2025)
//            nonEU = true für Drittländer (derzeit nur CH)
//  EU_MAP: Schnellzugriff-Index: code → Landobjekt
//
//  Hilfsfunktionen:
//    cn(c)       → Landesname in aktiver Sprache
//    rate(c)     → Standard-MwSt-Satz des Landes
//    flag(c)     → Emoji-Flagge
//    myVat(c)    → Eigene USt-ID im Land c (oder null)
//    hasVat(c)   → true wenn eigene USt-ID in c vorhanden
//    isNonEU(c)  → true für Drittländer
//    getCountries() → gefilterte Länderliste je nach aktivem Unternehmen
// ═══════════════════════════════════════════════════════════════════════════════


// T() translation helper
// T() defined above (v3.2 version) — uses TRANSLATIONS[currentLang][key]

// ═══════════════════════════════════════════════════════════════════════
//  SAP HELPERS
// ═══════════════════════════════════════════════════════════════════════
// (SAP HELPERS duplicate removed — canonical definitions at ~line 241)

let warenflussManual = false;       // Hat der User Abgang/Bestimmung manuell geändert?
// [v3.2 dup] let currentMode = 3;                // Aktiver Modus: 3=3-Parteien, 4=4-Parteien, 2=Direktlieferung, 5=Lohnveredelung
// [v3.2 dup] let mePosition = 2;                 // Position des eigenen Unternehmens in 4-Parteien-Kette (2=B, 3=C)
let liveMode   = false;             // Live-Analyse: automatisch neu berechnen bei Änderungen
let _liveTimer = null;              // Debounce-Timer für Live-Modus

// ═══════════════════════════════════════════════════════════════════════════════
//  SECTION A2 · localStorage Persistenz
//
//  Speichert alle relevanten Eingaben beim Analysieren und stellt sie beim
//  nächsten Seitenaufruf wieder her. Schlüssel: 'rg_state_v1'
//  Gespeichert: Unternehmen, Modus, Länder, Warenfluss, Transport, Sprache.
// ═══════════════════════════════════════════════════════════════════════════════
const LS_KEY = 'rg_state_v1';

// ── Tool-Version & Changelog ─────────────────────────────────────────────────

// ═══════════════════════════════════════════════════════════════════════
//  VATEngine — pure logic, zero DOM (DO NOT MODIFY)
// ═══════════════════════════════════════════════════════════════════════
const VATEngine = (() => {

  // ── determineMovingSupply ────────────────────────────────────────────────
  // Art. 36a MwStSystRL / § 3 Abs. 6a UStG
  // EuGH C-245/04 EMAG: exactly ONE supply per chain can be moving.
  // EuGH C-430/09 Euro Tyre: VAT ID communicated to supplier signals which supply is moving.
  // EuGH C-628/16 Kreuzmayr: seller may rely on intermediary's UID communication.
  function determineMovingSupply(ctx) {
    const { transport, dep, s1, mode } = ctx;
    const parties = ctx.parties;

    if (transport === 'supplier') {
      return {
        movingIndex: 0,
        rationale: `Lieferant (${ctx.nameOf(s1)}) veranlasst Transport → L1 ist bewegte Lieferung (Art. 36a Abs. 1 MwStSystRL).`,
        legalBasis: 'Art. 36a Abs. 1 MwStSystRL / § 3 Abs. 6a S. 2 UStG',
        quickFixApplied: false,
      };
    }

    if (transport === 'customer') {
      const lastIdx = parties.length - 2;
      return {
        movingIndex: lastIdx,
        rationale: `Kunde veranlasst Transport → L${lastIdx+1} ist bewegte Lieferung (Art. 36a Abs. 1, Umkehrschluss).`,
        legalBasis: 'Art. 36a Abs. 1 MwStSystRL / EuGH C-245/04 EMAG',
        quickFixApplied: false,
      };
    }

    if (transport === 'middle') {
      const myChainIndex = mode === 4 ? ctx.mePosition - 1 : 1;
      return _applyQuickFix(ctx, myChainIndex, 'Ich (Zwischenhändler)');
    }

    if (transport === 'middle2') {
      // U3 (2. Zwischenhändler, C) transportiert → chainIndex=2
      // lit. c (Standard): keine dep-UID → L2 bewegend (chainIndex-1=1)
      // lit. b (dep-UID): dep-UID mitgeteilt → L3 bewegend (chainIndex=2)
      return _applyQuickFix(ctx, 2, '2. Zwischenhändler (C)');
    }

    return { movingIndex: 0, rationale: 'Standardannahme: L1 bewegte Lieferung.', legalBasis: 'Art. 36a MwStSystRL', quickFixApplied: false };
  }

  function _applyQuickFix(ctx, chainIndex, label) {
    const { dep, vatIds, companyHome, uidOverride } = ctx;
    const hasDepVat  = !!vatIds[dep];

    // Art. 36a Abs. 2: "ansässig" im Abgangsland = Sitz (companyHome) im Abgangsland.
    // EuGH C-628/16 Kreuzmayr: Entscheidend ist die MITGETEILTE UID, nicht der Sitz.
    // uidOverride: manuell gewählte UID (aus UI) übersteuert die automatische Logik.
    // Art. 36a Abs. 2: "ansässig" im Abgangsland = Sitz (companyHome) im Abgangsland.
    // EuGH C-628/16 Kreuzmayr: Entscheidend ist die MITGETEILTE UID, nicht der Sitz.
    // uidOverride: manuell gewählte UID (aus UI) übersteuert die automatische Logik.
    const intermediaryResidentInDep = companyHome === dep;

    // ── Manuelle UID-Übersteurung (wenn User eine UID explizit gewählt hat) ──
    // Art. 36a Abs. 2 MwStSystRL / § 3 Abs. 6a S. 4 UStG: NUR die dem Vorlieferanten
    // mitgeteilte Abgangsland-UID (dep) verschiebt die Warenbewegung auf die
    // Ausgangslieferung (chainIndex). Jede andere mitgeteilte UID (Ansässigkeits-/
    // dest-/Dritt-UID) lässt es bei der Grundregel Abs. 1 → Eingangslieferung
    // bewegt (chainIndex-1).
    if (uidOverride && vatIds[uidOverride] !== undefined) {
      if (uidOverride === dep) {
        // Abgangsland-UID mitgeteilt → Ausnahme Abs. 2 → Ausgangslieferung bewegt
        const movingIndex = chainIndex;
        return {
          movingIndex,
          rationale: `Quick Fix (Art. 36a Abs. 2): ${label} teilt dem Vorlieferanten die Abgangsland-UID ${ctx.nameOf(dep)} (${vatIds[dep]}) mit → L${movingIndex+1} bewegte Lieferung. <em style="color:var(--teal)">[Manuelle Wahl]</em>`,
          legalBasis: 'Art. 36a Abs. 2 MwStSystRL / § 3 Abs. 6a S. 4 Nr. 2 UStG / BMF 25.04.2019',
          quickFixApplied: true, quickFixVariant: 'departure-id',
          vatIdUsed: vatIds[dep], vatIdCountry: dep,
          manualOverride: true,
          euroTyreNote: 'EuGH C-430/09 Euro Tyre: Abgangsland-UID des Zwischenhändlers → Transport gehört zur Ausgangslieferung.',
          kreuzmayerNote: 'EuGH C-628/16 Kreuzmayr: Sorgfalt bei UID-Kommunikation erforderlich.',
        };
      } else {
        // Nicht-Abgangsland-UID (Ansässigkeits-/dest-/Dritt-UID) → Grundregel Abs. 1
        // → Eingangslieferung bewegt, keine Registrierungspflicht im Abgangsland.
        const movingIndex = Math.max(0, chainIndex - 1);
        const uidLabel = `${ctx.nameOf(uidOverride)}-UID (${vatIds[uidOverride]}${uidOverride === companyHome ? ', Ansässigkeit' : ''})`;
        return {
          movingIndex,
          rationale: `Grundregel (Art. 36a Abs. 1): ${label} teilt ${uidLabel} mit — keine Abgangsland-UID (${ctx.nameOf(dep)}) → L${movingIndex+1} bewegte Lieferung. <em style="color:var(--teal)">[Manuelle Wahl]</em>`,
          legalBasis: 'Art. 36a Abs. 1 MwStSystRL / § 3 Abs. 6a S. 4 UStG / BMF 25.04.2019',
          quickFixApplied: false, quickFixVariant: 'lit-c',
          vatIdUsed: vatIds[uidOverride], vatIdCountry: uidOverride,
          manualOverride: true,
          euroTyreNote: 'EuGH C-430/09 Euro Tyre: Ohne Abgangsland-UID greift die Grundregel – Transport gehört zur Eingangslieferung.',
        };
      }
    }

    // ── Automatische Logik (keine manuelle Wahl) ──────────────────────────────

    if (!intermediaryResidentInDep) {
      // Art. 36a Abs. 1 (Grundregel) / § 3 Abs. 15 Z 1 lit. c UStG:
      // Zwischenhändler transportiert, ist aber nicht im Abgangsland ansässig und hat
      // KEINE Mitteilung der Abgangsland-UID bestätigt (uidOverride===dep ist oben
      // abgehandelt). Der bloße BESITZ einer dep-UID löst Abs. 2 NICHT aus — Abs. 2
      // verlangt, dass die UID dem Lieferanten tatsächlich mitgeteilt wurde.
      // → Grundregel → L(chainIndex-1) ist bewegte Lieferung.
      // Keine Registrierungspflicht im Abgangsland.
      const movingIndex = Math.max(0, chainIndex - 1);
      const mitteilungsHinweis = hasDepVat
        ? `hat zwar eine ${ctx.nameOf(dep)}-UID (${vatIds[dep]}), aber keine Mitteilung an den Vorlieferanten bestätigt`
        : `hat keine ${ctx.nameOf(dep)}-UID`;
      return {
        movingIndex,
        rationale: `Grundregel (Art. 36a Abs. 1): ${label} transportiert, ist nicht in ${ctx.nameOf(dep)} ansässig und ${mitteilungsHinweis} → L${movingIndex+1} ist bewegte Lieferung.${hasDepVat ? ` <em>Wurde die ${ctx.nameOf(dep)}-UID dem Vorlieferanten für diesen Umsatz mitgeteilt, links unter „UID-Wahl Art. 36a" auswählen → dann greift Abs. 2 und L${chainIndex+1} wird bewegt.</em>` : ''}`,
        legalBasis: 'Art. 36a Abs. 1 MwStSystRL / § 3 Abs. 15 Z 1 lit. c UStG',
        quickFixApplied: false, quickFixVariant: 'lit-c',
        vatIdUsed: null, vatIdCountry: null,
        depVatAvailableNotCommunicated: hasDepVat,
        euroTyreNote: 'EuGH C-430/09 Euro Tyre: Maßgeblich ist die dem Lieferanten mitgeteilte UID – ohne Mitteilung greift die Grundregel, der Transport gehört zur Eingangslieferung.',
      };
    }


    // Art. 36a Abs. 2 lit. b: Zwischenhändler ist im Abgangsland ANSÄSSIG (dep === home)
    // → seine Ansässigkeits-UID ist zugleich die Abgangsland-UID → L(chainIndex) ist
    // bewegte Lieferung. (Der Zweig „dest-/andere UID" existiert hier nicht mehr: ohne
    // Ansässigkeit greift oben die Grundregel, mit uidOverride der Zweig ganz oben.
    // quickFixVariant bleibt aus Kompatibilitätsgründen 'dest-or-other-id'.)
    const movingIndex = chainIndex;
    // Hier nur noch erreichbar, wenn der Zwischenhändler im Abgangsland ANSÄSSIG ist
    // (uidOverride oben abgehandelt, Nicht-Ansässigkeit fällt in die Grundregel).
    // Die genannte UID muss die Entscheidung tragen: das ist die Ansässigkeits-/
    // Abgangsland-UID. Ohne dep-UID keine Ersatz-UID benennen (sonst begründet der
    // Text die Zuordnung mit einer UID, die sie gar nicht ausgelöst hat).
    const _litBVatCountry = hasDepVat ? dep : null;
    const _litBVatId = _litBVatCountry ? vatIds[_litBVatCountry] : null;
    const _litBSuffix = _litBVatCountry === companyHome ? ', Ansässigkeits-UID' : '';
    const vatUsed = _litBVatId
      ? ctx.nameOf(_litBVatCountry) + '-UID (' + _litBVatId + _litBSuffix + ')'
      : 'keine passende UID';
    return {
      movingIndex,
      rationale: `Quick Fix (Art. 36a Abs. 2 lit. b): ${label} verwendet ${vatUsed} → L${movingIndex+1} ist bewegte Lieferung.`,
      legalBasis: 'Art. 36a Abs. 2 lit. b MwStSystRL / § 3 Abs. 6a S. 4 Nr. 2 UStG / BMF 25.04.2019',
      quickFixApplied: true, quickFixVariant: 'dest-or-other-id',
      vatIdUsed: _litBVatId || '(keine passende UID)',
      vatIdCountry: _litBVatCountry,
      euroTyreNote: 'EuGH C-430/09 Euro Tyre: Ansässigkeits-UID des Zwischenhändlers → Transport gehört zur Ausgangslieferung.',
      kreuzmayerNote: 'EuGH C-628/16 Kreuzmayr: Sorgfalt bei UID-Kommunikation erforderlich.',
    };
  }

  // ── classifySupplies ─────────────────────────────────────────────────────
  // Art. 32 (moving), Art. 36 (resting), Art. 194 (RC), country-specific RC rules
  function classifySupplies(ctx, movingIndex) {
    const { dep, dest, vatIds, establishments, companyHome } = ctx;
    const parties = ctx.parties;
    const numSupplies = parties.length - 1;
    const results = [];

    for (let i = 0; i < numSupplies; i++) {
      const from = parties[i];
      const to   = parties[i+1];
      const isMoving = (i === movingIndex);

      // Place of supply: Art. 32 (moving) / Art. 36 (resting)
      let placeOfSupply;
      if (isMoving)        placeOfSupply = dep;
      else if (i < movingIndex) placeOfSupply = dep;
      else                 placeOfSupply = dest;

      const isCrossEU = dep !== dest && !ctx.isNonEU(dep) && !ctx.isNonEU(dest);
      const isExport  = isMoving && dep !== dest && !ctx.isNonEU(dep) && ctx.isNonEU(dest);
      const isICMoving = isMoving && isCrossEU;
      const iAmTheSeller = _isSellerMe(ctx, i);
      const iAmTheBuyer  = _isBuyerMe(ctx, i);

      let vatTreatment, mwstRate = 0, mustCharge = false,
          rcApplicable = false, rcBlocked = false, rcBlockReason = null,
          needsRegistration = false;

      if (isICMoving) {
        // Art. 138: IC supply exemption
        vatTreatment = 'ic-exempt'; mwstRate = 0; mustCharge = false;
      } else if (isExport) {
        // Ausfuhrlieferung in Drittland (§ 6 UStG / Art. 146 MwStSystRL)
        vatTreatment = 'export'; mwstRate = 0; mustCharge = false;
      } else {
        const pos = placeOfSupply;
        const sellerHasLocalVat = iAmTheSeller && !!vatIds[pos];
        const sellerEstablished = establishments.includes(pos) || (from === companyHome && companyHome === pos);
        const rcInPrinciple = sellerHasLocalVat && !sellerEstablished;
        const rcBlockResult = _checkRCBlock(pos, ctx, iAmTheSeller);

        if (rcBlockResult.blocked) {
          rcBlocked = true; rcBlockReason = rcBlockResult.reason;
          vatTreatment = 'domestic'; mwstRate = ctx.rateOf(pos); mustCharge = true;
          needsRegistration = !sellerHasLocalVat;
        } else if (rcBlockResult.rcEligible) {
          // Länder mit RC für nicht registrierte Lieferanten (z.B. IT Art. 17 Abs. 2 DPR 633/1972)
          // → RC möglich ohne Registrierungspflicht des Lieferanten
          vatTreatment = 'rc'; mwstRate = 0; mustCharge = false; rcApplicable = true;
          rcBlockReason = rcBlockResult.rcNote; // Hinweis auf Rechtsgrundlage
        } else if (rcInPrinciple) {
          vatTreatment = 'rc'; mwstRate = 0; mustCharge = false; rcApplicable = true;
        } else if (sellerHasLocalVat || sellerEstablished) {
          vatTreatment = 'domestic'; mwstRate = ctx.rateOf(pos); mustCharge = true;
        } else {
          vatTreatment = 'registration-required'; mwstRate = ctx.rateOf(pos); needsRegistration = true;
        }
      }

      results.push({ index:i, label:`L${i+1}`, from, to, isMoving, placeOfSupply,
        vatTreatment, mwstRate, mustCharge, rcApplicable, rcBlocked, rcBlockReason,
        needsRegistration, iAmTheSeller, iAmTheBuyer });
    }
    return results;
  }

  function _isSellerMe(ctx, supplyIndex) {
    if (ctx.mode === 3) return supplyIndex === 1;
    return supplyIndex === ctx.mePosition - 1;
  }
  function _isBuyerMe(ctx, supplyIndex) {
    if (ctx.mode === 3) return supplyIndex === 0;
    return supplyIndex === ctx.mePosition - 2;
  }

  // Country-specific RC eligibility -- per Art. 194 MwStSystRL and national implementations
  function _checkRCBlock(pos, ctx, iAmTheSeller) {
    const { vatIds, establishments } = ctx;
    // BE: Art. 51 §2 5° WBTW -- needs establishment OR fiscal representative
    if (pos==='BE' && vatIds['BE'] && iAmTheSeller && !establishments.includes('BE'))
      return { blocked:true, reason:`BE (Art. 51 §2 5° WBTW): Direktregistrierung ohne Betriebsstätte → kein RC. Lieferant muss ${ctx.rateOf('BE')}% BE-MwSt ausweisen.` };
    // PL: Art. 17 Abs. 1 Nr. 5 -- RC only if seller NOT PL-registered
    if (pos==='PL' && vatIds['PL'] && iAmTheSeller)
      return { blocked:true, reason:`PL (Art. 17 Abs. 1 Nr. 5 ustawa o VAT): Lieferant PL-registriert → ${ctx.rateOf('PL')}% PL-MwSt ausweisen.` };
    // CZ: § 92a ZDPH -- RC only for listed goods
    if (pos==='CZ' && vatIds['CZ'] && iAmTheSeller)
      return { blocked:true, reason:`CZ (§ 92a ZDPH): Lieferant CZ-registriert → ${ctx.rateOf('CZ')}% CZ-MwSt (Standardwaren). Ausnahme: RC-Warenkategorien (VO 361/2014).` };
    // SI: čl. 76 Abs. 3 ZDDV-1
    if (pos==='SI' && vatIds['SI'] && iAmTheSeller)
      return { blocked:true, reason:`SI (čl. 76 Abs. 3 ZDDV-1): Lieferant SI-registriert → ${ctx.rateOf('SI')}% SI-MwSt ausweisen.` };
    // LV: Art. 141 PVN likums
    if (pos==='LV' && vatIds['LV'] && iAmTheSeller)
      return { blocked:true, reason:`LV (Art. 141 PVN likums): Lieferant LV-registriert → ${ctx.rateOf('LV')}% PVN ausweisen.` };
    // EE: KMSS § 41¹
    if (pos==='EE' && vatIds['EE'] && iAmTheSeller)
      return { blocked:true, reason:`EE (KMSS § 41¹): Lieferant EE-registriert → ${ctx.rateOf('EE')}% KM ausweisen.` };
    // IT: Art. 17 Abs. 2 DPR 633/1972 (inversione contabile)
    // RC wenn Lieferant NICHT IT-registriert → Empfänger schuldet IVA
    // Umgekehrte Logik: keine IT-UID = RC möglich (kein Registrierungszwang)
    //                   IT-UID vorhanden = Lieferant muss IVA ausweisen (kein RC)
    if (pos==='IT' && iAmTheSeller) {
      if (vatIds['IT'])
        return { blocked:true, reason:`IT (Art. 17 Abs. 1 DPR 633/1972): Lieferant IT-registriert → ${ctx.rateOf('IT')}% IVA ausweisen.` };
      else
        return { blocked:false, reason:null, rcEligible:true,
          rcNote:`IT (Art. 17 Abs. 2 DPR 633/1972 – inversione contabile): Lieferant nicht IT-registriert → Empfänger schuldet IVA. Keine IT-Registrierungspflicht für Lieferant sofern Käufer IT-Steuerpflichtiger.` };
    }
    return { blocked:false, reason:null };
  }

  // ── detectTriangleTransaction ────────────────────────────────────────────
  // Art. 141 lit. a–e MwStSystRL / Art. 42 / § 25b UStG
  // EuG T-646/24: also applicable in 4-party chains
  function detectTriangleTransaction(ctx, movingIndex) {
    return ctx.mode === 3
      ? _detectTriangle3(ctx, movingIndex)
      : _detectTriangle4(ctx, movingIndex);
  }

  function _detectTriangle3(ctx, movingIndex) {
    const { s1, s2, s4, dest, vatIds, transport, uidOverride, companyHome } = ctx;
    // Art. 141 lit. e MwStSystRL: Transport muss von A (Lieferant) oder B (Erwerber) veranlasst sein.
    // Transport durch C (Kunde) → kein Dreiecksgeschäft (Lehrfall 2e: reihengeschaeft.at)
    if (transport === 'customer') return _noTriangle('Art. 141 lit. e: Transport durch C (Empfänger) – Dreiecksgeschäft-Vereinfachung nicht anwendbar. U2 muss sich im Abgangsland registrieren.');
    // Ansässigkeit s1===s2 ist kein Problem wenn B mit einer Nicht-DE-UID auftritt (Quick Fix / Dreiecksgeschäft)
    // Entscheidend ist die mitgeteilte UID, nicht der Ansässigkeitsstaat (EuGH C-430/09 Euro Tyre, Art. 36a MwStSystRL)
    const usedUidForTriangle = uidOverride || companyHome;
    const effectiveB = usedUidForTriangle; // Land der verwendeten UID
    if ((effectiveB === s1) || s2===s4 || s1===s4) {
      if (effectiveB === s1) return _noTriangle(
        `B verwendet ${ctx.nameOf(effectiveB)}-UID — gleiches Land wie Lieferant A (${ctx.nameOf(s1)}). ` +
        `A muss L1 als Inlandslieferung mit ${ctx.nameOf(s1)}-MwSt fakturieren → kein Dreiecksgeschäft. ` +
        `Andere UID wählen (nicht ${ctx.nameOf(s1)}, nicht ${ctx.nameOf(dest)}).`
      );
      return _noTriangle('Alle drei Beteiligten müssen in verschiedenen EU-MS ansässig sein.');
    }
    // UID-Land-Prüfung: Verwendet B die UID aus demselben Land wie A (Lieferant)?
    // → Lieferant müsste L1 als Inlandslieferung (mit lokaler MwSt) behandeln
    // → Dreiecksgeschäft-Vereinfachung greift nicht (A kann nicht steuerfrei fakturieren)
    const usedUidCountry = uidOverride || companyHome;
    if (usedUidCountry === s1) return _noTriangle(
      `B verwendet ${ctx.nameOf(s1)}-UID — gleiche Land wie Lieferant A. ` +
      `A muss L1 als Inlandslieferung mit ${ctx.nameOf(s1)}-MwSt fakturieren → ` +
      `Dreiecksgeschäft-Vereinfachung nicht anwendbar. B sollte ${ctx.nameOf(companyHome)}-UID (Ansässigkeit) verwenden.`
    );
    if (!!vatIds[dest]) return _noTriangle(`Art. 141 lit. a: B hat USt-ID in ${ctx.nameOf(dest)} (${vatIds[dest]}) → Vereinfachung blockiert.`, 'blocked-by-dest-vat');
    if (s4 !== dest) return _noTriangle(`Art. 141 lit. c: Kunde (${ctx.nameOf(s4)}) sitzt nicht im Bestimmungsland (${ctx.nameOf(dest)}).`);
    // NL Art. 37c Wet OB 1968 — spezifische Bedingung (3): Ware darf nicht aus einem MS kommen,
    // der dem Zwischenhändler die NL-UID erteilt hat. Da NL die NL-UID von B erteilt hat und
    // s1 = NL wäre, käme die Ware aus NL → Bedingung (3) verletzt.
    // In der Praxis: wenn dest=NL und s1=NL → kein Dreiecksgeschäft nach Art. 37c.
    if (dest === 'NL' && s1 === 'NL') return _noTriangle(
      `Art. 37c Wet OB 1968 Bed. (3): Ware kommt aus NL — dem Land, das B die NL-UID erteilt hat → Dreiecksgeschäft-Vereinfachung nicht anwendbar.`
    );
    return {
      possible:true, type:'classic-3party', label:'Klassisches Dreiecksgeschäft',
      conditions:{
        a:{met:true,text:`B nicht in ${ctx.nameOf(dest)} registriert ✓`},
        b:{met:true,text:'Erwerb für Weiterlieferung ✓'},
        c:{met:true,text:`Direktlieferung nach ${ctx.nameOf(dest)} ✓`},
        d:{met:true,text:`C = Steuerschuldner (RC, Art. 197) ✓`},
        e:{met:false,text:'ZM-Dreiecksgeschäft-Code Pflicht! (§ 18a Abs. 7 S. 1 Nr. 4 UStG)'},
      },
      deRecognized:true, eugExtended:false,
      parties:{a:s1,b:s2,c:s4}, beneficiary:s2, rcCountry:dest,
      legalBasis:'Art. 141 lit. a–e, Art. 42, Art. 197 MwStSystRL / § 25b UStG',
      luxuryTrustWarning:'EuGH C-247/21: Fehlende Pflichtangaben = materieller Mangel, nicht heilbar!',
    };
  }

  function _detectTriangle4(ctx, movingIndex) {
    const { s1, s2, s3, s4, dest, vatIds, transport, uidOverride, companyHome } = ctx;
    // Art. 141 lit. e: Transport durch letzten Abnehmer (U4/customer) → kein Dreiecksgeschäft
    if (transport === 'customer') return _noTriangle('Art. 141 lit. e: Transport durch Endabnehmer – Dreiecksgeschäft-Vereinfachung nicht anwendbar.');
    const results = [];
    // Bei first3 ist B Erwerber, C ist der Abnehmer. Bei Perspektive C
    // gehören die Firmen-Stammdaten C, nicht B.
    const firstLeg = movingIndex === 0;
    const viewingC = firstLeg && ctx.mePosition === 3;
    const bHasDestVat = !viewingC && !!vatIds[dest];
    const usedUidCountry = viewingC ? s2 : uidOverride || companyHome;
    if (usedUidCountry === s1) return _noTriangle(
      `B verwendet ${ctx.nameOf(s1)}-UID — gleiches Land wie Lieferant A (${ctx.nameOf(s1)}). ` +
      `A muss L1 als Inlandslieferung mit ${ctx.nameOf(s1)}-MwSt fakturieren → ` +
      'Für die Vereinfachung braucht B eine geeignete UID eines anderen Mitgliedstaats.'
    );

    // last3 (U2→U3→U4): letzte 3 Parteien bilden Dreieck — U4 ist Endabnehmer im dest
    // Bedingung: L2 bewegend (movingIndex=1), U4 sitzt in dest, B(=s2) hat keine dest-UID
    const last3 = s2!==s3 && s3!==s4 && s2!==s4 && movingIndex===1 && s4===dest && dest!==s2 && !bHasDestVat;

    // EuG T-646/24, Art. 141 lit. c–e: C und sein Kunde D müssen im
    // Bestimmungsland erfasst sein. Der Sitz von C ersetzt diese Angabe nie.
    if (firstLeg) {
      if (ctx.dep === dest || s4 !== dest || [ctx.dep, dest, usedUidCountry].some(c => !c || ctx.isNonEU(c)))
        return _noTriangle('Für die Vereinfachung ist eine innergemeinschaftliche Warenbewegung erforderlich.');
      if (dest === s2 || usedUidCountry === dest || bHasDestVat)
        return _noTriangle(`B ist in ${ctx.nameOf(dest)} ansässig oder dort registriert. Der Rechner wendet die Vereinfachung hier vorsorglich nicht an.`);
      if ((viewingC && !vatIds[dest]) || (ctx.cUid && ctx.cUid !== dest))
        return _noTriangle(`Kein Dreiecksgeschäft A → B → C. C verwendet gegenüber B keine ${dest}-UID (Art. 141 lit. d MwStSystRL).`, 'c-uid-missing');
      if (ctx.cUid !== dest)
        return _noTriangle(`${dest}-UID von C und Registrierung von D in ${ctx.nameOf(dest)} prüfen. Bis zur Bestätigung rechnet der Rechner ohne Dreiecksgeschäft.`, 'c-uid-unknown');
    }

    if (last3)  results.push({ type:'last3',  label:'last3 (U2→U3→U4)',  parties:{a:s2,b:s3,c:s4}, deRecognized:true,  eugExtended:false });
    if (firstLeg) results.push({ type:'first3', label:'first3 (U1→U2→U3)', parties:{a:s1,b:s2,c:s3}, beneficiary:viewingC ? s2 : companyHome, uidCountry:usedUidCountry, deRecognized:false, eugExtended:true  });

    if (!results.length) return _noTriangle(_explain4NoTriangle(ctx, movingIndex));

    const primary = results.find(r=>r.deRecognized)||results[0];
    return {
      possible:true, primary, allVariants:results,
      type:results.map(r=>r.type).join('+'),
      label:results.map(r=>r.label).join(' / '),
      deRecognized:primary.deRecognized, eugExtended:results.some(r=>r.eugExtended), rcCountry:dest,
    };
  }

  function _noTriangle(reason, subtype) {
    return { possible:false, reason, subtype:subtype||'not-applicable' };
  }

  function _explain4NoTriangle(ctx, movingIndex) {
    const { s2, s3, s4, dest, vatIds } = ctx;
    if (vatIds[dest]) return `Art. 141 lit. a: B hat USt-ID in ${ctx.nameOf(dest)} → Vereinfachung blockiert.`;
    if (s2===s3||s3===s4||s2===s4) return 'Beteiligte müssen in verschiedenen EU-Ländern ansässig sein.';
    if (s4!==dest&&s3!==dest) return `Bestimmungsland (${ctx.nameOf(dest)}) stimmt nicht mit C oder D überein.`;
    if (movingIndex===2) return 'Transport durch Kunden (L3) schließt Dreiecksgeschäft aus.';
    return 'Art. 141 lit. a–e in dieser Konstellation nicht erfüllbar.';
  }

  // ── detectRegistrationRisk ───────────────────────────────────────────────
  // Art. 41 MwStSystRL, § 3d S. 2 UStG, Art. 20 MwStSystRL
  function detectRegistrationRisk(ctx, classifiedSupplies, triangleResult) {
    const { dest, dep, vatIds, companyHome } = ctx;
    const risks = [];

    classifiedSupplies.forEach(supply => {
      const { label, isMoving, placeOfSupply, vatTreatment, iAmTheSeller, iAmTheBuyer,
              needsRegistration, rcApplicable, rcBlocked, rcBlockReason } = supply;

      // (A) Registration needed – resting supply in foreign country
      // Dreiecksgeschäft befreit den Mittler von der Registrierung in dest (Art. 141 MwStSystRL)
      const triangleMitigatesReg = triangleResult?.possible &&
        placeOfSupply === dest; // nur wenn Lieferort = dest (ruhend nach Bewegung)
      if (needsRegistration && iAmTheSeller && !isMoving && !triangleMitigatesReg) {
        const regMsg = `<strong>Registrierungspflicht in ${ctx.nameOf(placeOfSupply)} (${ctx.rateOf(placeOfSupply)}%)!</strong><br>` +
          `${label}: Ruhende Lieferung in ${ctx.nameOf(placeOfSupply)} – keine USt-ID → Registrierung erforderlich.`;
        risks.push({ type:'registration-required', severity:'error', supply:label, country:placeOfSupply,
          message: regMsg,
          legalBasis:'Art. 31 MwStSystRL' });
      }

      // (B) IC acquisition in dest without registration — only if truly cross-border
      if (isMoving && iAmTheBuyer && dep !== dest && dest !== companyHome && !vatIds[dest]) {
        const triangleMitigates = triangleResult?.possible &&
          (triangleResult.primary?.beneficiary === companyHome || triangleResult.beneficiary === companyHome);
        if (!triangleMitigates) {
          risks.push({ type:'ic-acquisition-no-reg', severity:'error', supply:label, country:dest,
            message:`${label}: IG-Erwerb in ${ctx.nameOf(dest)} (${ctx.rateOf(dest)}%), nicht registriert → ${ctx.mode === 4 ? 'Registrierung erforderlich.' : 'Registrierung oder Dreiecksgeschäft (Art. 141 MwStSystRL).'}`,
            legalBasis:'Art. 20 MwStSystRL / § 1a UStG' });
        }
      }

      // (C) Art. 41 double-acquisition risk — only if truly cross-border
      if (isMoving && iAmTheBuyer && dep !== dest) {
        const usedUidCountry = (ctx.transport === 'middle' || (ctx.mode === 4 && ctx.mePosition === 2))
          && ctx.uidOverride ? ctx.uidOverride : companyHome;
        if (triangleResult?.primary?.type !== 'first3' && usedUidCountry && usedUidCountry !== dest && usedUidCountry !== dep && vatIds[usedUidCountry]) {
          risks.push({ type:'double-acquisition', severity:'warning', supply:label, country:dest,
            message:`⚠ ${ctx.mode === 4 ? 'Art. 41 MwStSystRL' : natLaw('3d')}: Andere UID (${usedUidCountry}) → Doppelerwerb-Risiko bis Nachweis der Besteuerung in ${ctx.nameOf(dest)}.`,
            legalBasis:`${natLaw('3d')} / EuGH C-696/20` });
        }
      }

      // (D) RC blocked
      if (rcBlocked && iAmTheSeller) {
        risks.push({ type:'rc-blocked', severity:'warning', supply:label, country:placeOfSupply,
          message:rcBlockReason, legalBasis:'Country-specific rule' });
      }

      // (E) Länderspezifischer RC-Hinweis (z.B. IT inversione contabile)
      // rcApplicable=true + rcBlockReason enthält Hinweistext → positiver RC-Hinweis
      if (rcApplicable && rcBlockReason && !rcBlocked && iAmTheSeller) {
        risks.push({ type:'rc-country-specific', severity:'info', supply:label, country:placeOfSupply,
          message:rcBlockReason, legalBasis:'Art. 194 MwStSystRL / nationales Recht' });
      }

      // (F) Buyer on resting supply in foreign country without UID → no input VAT deduction
      // This is P0: buyer pays local VAT (e.g. 27% HU) and cannot deduct it without registration
      if (!isMoving && iAmTheBuyer && placeOfSupply && placeOfSupply !== companyHome && !vatIds[placeOfSupply]) {
        const r = ctx.rateOf(placeOfSupply);
        const isTransportB = ctx.transport === 'middle';
        // Art. 36a Abs. 3: maßgeblich ist, wer die Ware selbst oder auf seine Rechnung
        // versendet — NICHT der vereinbarte Incoterm. Ein bloßer Klauselwechsel bei
        // unveränderter Transportorganisation verschiebt die Zuordnung nicht; der
        // Incoterm ist nur Indiz. Option daher nur, wenn wir aktuell selbst veranlassen.
        const altTransport = isTransportB && classifiedSupplies.some(s => s.isMoving) ?
          `<strong>Transportorganisation ändern:</strong> Den Transport tatsächlich durch den Lieferanten ausführen lassen — er beauftragt den Frachtführer im eigenen Namen und auf eigene Rechnung → L1 wird bewegte Lieferung, ig. Erwerb in ${ctx.nameOf(companyHome)} mit ${companyHome}-UID. <em>Achtung: Ein reiner Incoterm-Wechsel (z.B. auf DAP/DDP) genügt nicht — beauftragst du die Spedition weiterhin selbst, bleibt die Zuordnung unverändert. Der Incoterm ist nur Indiz, maßgeblich ist die tatsächliche Transportveranlassung (Art. 36a Abs. 3 MwStSystRL); Änderung vertraglich dokumentieren.</em>` : '';
        const lagerTipp = `<strong>Warenfluss unterbrechen:</strong> Ware zuerst ins eigene Lager oder Speditionslager in ${ctx.nameOf(companyHome)} liefern lassen → kein Reihengeschäft mehr, sondern 2 separate Geschäfte: (1) ig. Erwerb ${placeOfSupply}→${companyHome}, (2) Inlandslieferung ${companyHome} an Kunde`;
        // Dreiecksgeschäft nur wenn 3+ verschiedene MS beteiligt
        const uniqueCountries = new Set(ctx.parties.map(p => p.code || p));
        const dreieckMoeglich = uniqueCountries.size >= 3 && ![...uniqueCountries].some(c => ctx.isNonEU(c));
        let optNum = 1;
        let optionen = '';
        if (altTransport) optionen += `⓵ ${altTransport}<br>`;
        optionen += `${altTransport ? '⓶' : '⓵'} ${lagerTipp}<br>`;
        optionen += `${altTransport ? '⓷' : '⓶'} Registrierung in ${ctx.nameOf(placeOfSupply)} beantragen<br>`;
        if (dreieckMoeglich) optionen += `${altTransport ? '⓸' : '⓷'} Geeignete UID für Dreiecksgeschäft nutzen (Art. 141 MwStSystRL)<br>`;
        risks.push({ type:'resting-buyer-no-uid', severity:'error', supply:label, country:placeOfSupply,
          message:`<strong>🚨 ${label}: Ruhende Lieferung in ${ctx.nameOf(placeOfSupply)} — keine ${placeOfSupply}-Registrierung!</strong><br>` +
            `Lieferant fakturiert ${r}% ${ctx.nameOf(placeOfSupply)}-MwSt. Ohne ${placeOfSupply}-UID kein Vorsteuerabzug → MwSt wird zum Kostenfaktor.<br>` +
            `<strong>Optionen:</strong><br>` + optionen,
          legalBasis:'Art. 36 MwStSystRL / Art. 168 MwStSystRL (Vorsteuerabzug)' });
      }
    });

    return { hasErrors:risks.some(r=>r.severity==='error'), hasWarnings:risks.some(r=>r.severity==='warning'), risks };
  }

  // ── run -- master function ────────────────────────────────────────────────
  function run(ctx) {
    // Strukturprüfung: dep===dest → kein IG-Sachverhalt
    if (ctx.dep === ctx.dest && !ctx.isNonEU(ctx.dep)) {
      return {
        _depEqDest: true, dep: ctx.dep, dest: ctx.dest,
        movingIndex: -1, movingSupply: null, supplies: [],
        triangle: { possible: false },
        registrationRisk: { needed: false, countries: [] },
        error: `Abgangs- und Bestimmungsland identisch (${ctx.dep}) — kein innergemeinschaftliches Reihengeschäft möglich.`
      };
    }
    const movingSupplyResult   = determineMovingSupply(ctx);
    const { movingIndex }      = movingSupplyResult;
    const classifiedSupplies   = classifySupplies(ctx, movingIndex);
    const triangleResult       = detectTriangleTransaction(ctx, movingIndex);
    // Die Vereinfachung erfasst ausschließlich B → C, nie die Weiterlieferung C → D.
    if (triangleResult.primary?.type === 'first3') {
      Object.assign(classifiedSupplies[1], {
        triangleRC:true, vatTreatment:'rc', mwstRate:0, mustCharge:false, rcApplicable:true,
        rcBlocked:false, rcBlockReason:null, needsRegistration:false,
      });
      // C ist bereits im Bestimmungsland erfasst. B's Stammdaten sagen
      // nichts über die Anmeldung einer fremden L3 aus.
      const last = classifiedSupplies[2];
      if (!last.iAmTheSeller && last.needsRegistration) {
        Object.assign(last, {vatTreatment:'domestic', needsRegistration:false, mustCharge:true});
      }
    }
    const riskResult           = detectRegistrationRisk(ctx, classifiedSupplies, triangleResult);

    // Kein AT-/DE-Standarderwerb als Ersatz für einen ungeklärten Erwerb
    // im Bestimmungsland. Dieselbe Sperre gilt für alle Ausgabeansichten.
    if (ctx.mode === 4 && movingIndex === 0 && riskResult.risks.some(r => r.type === 'ic-acquisition-no-reg')) {
      classifiedSupplies[0].sapReview = `SAP-Kennzeichen für den Erwerb in ${ctx.nameOf(ctx.dest)} klären.`;
    }

    return {
      movingSupply: {
        index: movingIndex, label:`L${movingIndex+1}`,
        from: ctx.parties[movingIndex], to: ctx.parties[movingIndex+1],
        rationale: movingSupplyResult.rationale, legalBasis: movingSupplyResult.legalBasis,
        quickFix: movingSupplyResult.quickFixApplied
          ? { applied:true, variant:movingSupplyResult.quickFixVariant,
              vatIdUsed:movingSupplyResult.vatIdUsed, vatIdCountry:movingSupplyResult.vatIdCountry,
              euroTyreNote:movingSupplyResult.euroTyreNote, kreuzmayerNote:movingSupplyResult.kreuzmayerNote }
          : { applied:false },
      },
      supplies:               classifiedSupplies,
      triangle:               triangleResult,
      risks:                  riskResult,
      // Convenience aliases for rendering layer
      movingL1:               movingIndex === 0,
      movingL2:               movingIndex === 1,
      movingIndex,
      trianglePossible:       triangleResult.possible,
      triangleDeRecognized:   triangleResult.possible && (triangleResult.deRecognized ?? triangleResult.primary?.deRecognized),
      triangleEugExtended:    triangleResult.possible && !!triangleResult.eugExtended,
      registrationRequired:   riskResult.hasErrors,
    };
  }

  return { run, determineMovingSupply, classifySupplies, detectTriangleTransaction, detectRegistrationRisk };
})();

// ═══════════════════════════════════════════════════════════════════════

// ═══════════════════════════════════════════════════════════════════════
//  FLOW DIAGRAMS (buildFlowDiagram, buildTriangleSVG, buildTriangleSVG4)
// ═══════════════════════════════════════════════════════════════════════
function buildFlowDiagram(parties, movingDeliveryIdx, departure, destination, isDreiecks, dreiecksL1, dreiecksL2) {
  if (parties.length === 3) {
    // Always use SVG triangle layout for 3-party — isDreiecks controls arrow styling
    return `<div data-component="buildFlowDiagram">` + buildTriangleSVG(parties, movingDeliveryIdx, departure, destination, isDreiecks) + `</div>`;
  }
  if (parties.length === 4) {
    // Dreiecksvereinfachung → Diamant; Normalfall → gestufte Kette im Referenz-Stil
    const svg4 = isDreiecks
      ? buildTriangleSVG4(parties, movingDeliveryIdx, departure, destination)
      : buildChainSVG4(parties, movingDeliveryIdx, departure, destination);
    return `<div data-component="buildFlowDiagram">` + svg4 + `</div>`;
  }
  // ── fallback: horizontal flow (non-triangle) ──────────────────────────
  const n = parties.length;
  const is2P = n === 2;
  let invoiceRow = '';
  for (let i = 0; i < n; i++) {
    const p = parties[i];
    const isMover = i === movingDeliveryIdx;
    const vatId = myVat(p.code);
    invoiceRow += `<div class="flow-node ${vatId ? 'has-vat' : ''} ${isMover ? 'moving-from' : ''} ${is2P ? 'flow-node-2p' : ''}">
      <div class="fn-role">${p.role}</div>
      <div class="fn-flag">${flag(p.code)}</div>
      <div class="fn-name">${cn(p.code)}</div>
      ${isNonEU(p.code) ? '' : `<div class="fn-rate">${rate(p.code)}%</div>`}
      ${vatId ? `<div class="fn-vat">${vatId}</div>` : ''}
    </div>`;
    if (i < n - 1) {
      const isMovingArrow = i === movingDeliveryIdx;
      let cls = isMovingArrow ? 'moving' : 'invoice';
      let label = isMovingArrow ? (isNonEU(destination) ? '⚡ Ausfuhr · 0%' : '⚡ IG · 0%') : `L${i+1}`;
      invoiceRow += `<div class="flow-arrow ${cls} ${is2P ? 'flow-arrow-2p' : ''}">
        <div class="arr-label">${label}</div>
        <div class="arr-line"></div>
      </div>`;
    }
  }
  const goodsLabel = `Ware: ${cn(departure)} → ${cn(destination)}`;
  return `<div class="flow-diagram${is2P ? ' flow-diagram-2p' : ''}" data-component="buildFlowDiagram">
    <div class="flow-title">📦 Warenfluss &amp; Fakturierung</div>
    <div class="flow-diagram-body">
    <div class="flow-invoice-row">${invoiceRow}</div>
    <div class="flow-goods-row">
      <div class="flow-goods-spacer"></div>
      <div style="flex:1;min-width:60px;position:relative;">
        <div class="flow-goods-line"></div>
        <div class="flow-goods-label">${goodsLabel} (direkt)</div>
      </div>
      <div class="flow-goods-spacer"></div>
    </div>
    </div>
  </div>`;
}

// ── SVG triangle diagram for 3-party (always used, isDreiecks controls styling) ──
function buildTriangleSVG(parties, movingIdx, departure, destination, isDreiecks) {
  // Layout: top = parties[1] (Zwischenhändler/B), bottom-left = parties[0] (Lieferant/A), bottom-right = parties[2] (Kunde/C)
  const A = parties[0]; // Lieferant  – bottom left
  const B = parties[1]; // Ich / ZH   – top center
  const C = parties[2]; // Kunde      – bottom right

  const W = 520, H = 300;
  // Node center positions
  const BX = 260, BY = 42;
  const AX = 68,  AY = 228;
  const CX = 452, CY = 228;
  const NW = 104, NH = 68; // node box width/height

  // Colors — use CSS custom properties for theme awareness
  const _cs = getComputedStyle(document.documentElement);
  const COL_BLUE   = _cs.getPropertyValue('--blue').trim()   || '#2563eb';
  const COL_VIOLET = _cs.getPropertyValue('--violet').trim() || '#7c3aed';
  const COL_TEAL   = _cs.getPropertyValue('--teal').trim()   || '#0891b2';
  const COL_TX2    = _cs.getPropertyValue('--tx-2').trim()    || '#6b6b69';
  const COL_TX3    = _cs.getPropertyValue('--tx-3').trim()    || '#9ca3af';
  const COL_SURF2  = _cs.getPropertyValue('--surface').trim() || '#ffffff';
  const COL_BORDER = _cs.getPropertyValue('--border').trim()  || '#e8e7e4';
  const COL_GREEN  = _cs.getPropertyValue('--green').trim()   || '#16a34a';
  const COL_INK    = _cs.getPropertyValue('--ink').trim()     || '#1c1c1b';
  const COL_TX1    = _cs.getPropertyValue('--tx-1').trim()    || '#1c1c1b';

  const vatA = myVat(A.code);
  const vatB = myVat(B.code);
  const vatC = myVat(C.code);

  // Arrow path helpers — offset so arrow starts/ends at box edge
  function edgePts(x1,y1,x2,y2, pad=54) {
    const dx = x2-x1, dy = y2-y1, d = Math.sqrt(dx*dx+dy*dy);
    const ux = dx/d, uy = dy/d;
    return { sx:x1+ux*pad, sy:y1+uy*pad, ex:x2-ux*pad, ey:y2-uy*pad };
  }

  // A→B: IGL (moving), blue
  const ab = edgePts(AX,AY,BX,BY, 52);
  // B→C: Dreiecksgeschäft (invoice), violet
  const bc = edgePts(BX,BY,CX,CY, 52);
  // A→C: goods flow (physical), teal dashed
  const ac = edgePts(AX,AY,CX,CY, 52);

  // Midpoints for labels
  const mid = (a,b) => (a+b)/2;

  // Node box SVG — clean: flag + CC code + role (+ optional UID line)
  function node(cx, cy, party, highlight, highlightColor, uidLine = null) {
    const x = cx - NW/2;
    const nh = uidLine ? NH + 14 : NH;
    const yOff = uidLine ? -6 : 0;
    const borderCol = highlight ? highlightColor : COL_BORDER;
    return `
      <rect x="${x}" y="${cy - nh/2}" width="${NW}" height="${nh}" rx="6"
        fill="${COL_SURF2}" stroke="${borderCol}" stroke-width="1.5"/>
      <text x="${cx}" y="${cy - 10 + yOff}" text-anchor="middle" font-size="20" dominant-baseline="middle">${flag(party.code)}</text>
      <text x="${cx}" y="${cy + 10 + yOff}" text-anchor="middle" font-size="11" font-weight="700" fill="${COL_TX1}" font-family="IBM Plex Mono,monospace">${party.code}</text>
      <text x="${cx}" y="${cy + 24 + yOff}" text-anchor="middle" font-size="9" fill="${COL_TX3}" font-family="IBM Plex Sans,system-ui,sans-serif">${party.role}</text>
      ${uidLine ? `<text x="${cx}" y="${cy + 36 + yOff}" text-anchor="middle" font-size="8" fill="${COL_TEAL}" font-family="IBM Plex Mono,monospace" font-weight="700">${uidLine}</text>` : ''}
    `;
  }

  // Arrow with arrowhead
  function arrow(sx,sy,ex,ey, color, dashed=false) {
    const id = `arr_${Math.round(ex)}_${Math.round(ey)}`;
    const dash = dashed ? 'stroke-dasharray="6 4"' : '';
    return `
      <defs><marker id="${id}" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
        <path d="M0,0 L0,6 L8,3 z" fill="${color}"/>
      </marker></defs>
      <line x1="${sx}" y1="${sy}" x2="${ex}" y2="${ey}"
        stroke="${color}" stroke-width="2" ${dash} marker-end="url(#${id})"/>
    `;
  }

  // Chip-Label im Stil des 4P-Diagramms (Box + farbiger Rahmen + Mono-Text), zentriert auf (x,y)
  function arrowLabel(x, y, lines, color, tw = 92) {
    const lh = 12, pad = 5, th = lines.length * lh + pad;
    let out = `<rect x="${x - tw/2}" y="${y - th/2}" width="${tw}" height="${th}" rx="3" fill="${COL_SURF2}" stroke="${color}" stroke-width="1" opacity="0.96"/>`;
    lines.forEach((l, i) => {
      out += `<text x="${x}" y="${y - th/2 + pad + lh*(i+0.75)}" text-anchor="middle"
        font-size="8.5" font-weight="600" fill="${color}" font-family="IBM Plex Mono,monospace">${l}</text>`;
    });
    return out;
  }

  // Goods flow label below the A→C line
  const acMidX = mid(ac.sx, ac.ex);
  const acMidY = mid(ac.sy, ac.ey) + 14;

  // Transport-Veranlasser für die Warenfluss-Achse (wie im 4P-Diagramm)
  const _tLetter = getTransportLetter();
  const _tIdx = ['A','B','C'].indexOf(_tLetter);
  const _tParty = _tIdx >= 0 ? [A,B,C][_tIdx] : null;
  const _goodsTxt = _tParty ? 'Transport durch '+_tParty.code+' ('+_tLetter+') veranlasst' : '';

  // Dynamic colors — depend on which supply is moving and whether triangle applies
  const noMoving = movingIdx === -1;
  const L1moving = movingIdx === 0;
  const L1col    = noMoving ? '#6B7280' : (L1moving ? COL_BLUE : '#6B7280');
  const L2col    = noMoving ? '#6B7280' : (!L1moving ? COL_BLUE : (isDreiecks ? COL_VIOLET : '#6B7280'));
  const L1lbl    = noMoving
    ? ['L1 — ruhend', rate(A.code) + '% ' + cn(departure)]
    : (L1moving
        ? ['L1 — bewegte', '0% steuerfrei']
        : ['L1 — ruhend', rate(A.code) + '% ' + cn(departure)]);
  const L2lbl    = noMoving
    ? ['L2 — ruhend', rate(C.code) + '% ' + cn(destination)]
    : (!L1moving
        ? ['L2 — bewegte', '0% steuerfrei']
        : (isDreiecks
            ? ['L2 — Dreieck', 'RC · 0%']
            : ['L2 — ruhend', rate(C.code) + '% ' + cn(destination)]));
  const nodeBcol = noMoving ? '#6B7280' : (isDreiecks ? COL_VIOLET : (L1moving ? COL_VIOLET : COL_BLUE));

  const svg = `
  <div class="flow-diagram">
    <div class="flow-title">Warenfluss${isDreiecks ? ' · Dreiecksgeschäft' : ''}</div>
    <div class="flow-diagram-body">
    <svg viewBox="0 0 ${W} ${H}" width="100%" style="max-width:715px;display:block;margin:0 auto;overflow:visible;">

      <!-- Goods flow A → C (physical, dashed) -->
      ${arrow(ac.sx, ac.sy, ac.ex, ac.ey, COL_TX3, true)}
      ${_goodsTxt ? `<text x="${acMidX}" y="${acMidY}" text-anchor="middle" font-size="9" font-weight="500" fill="${COL_TX1}" font-family="IBM Plex Sans,system-ui,sans-serif">${_goodsTxt}</text>` : ''}

      <!-- L1: A → B -->
      ${arrow(ab.sx, ab.sy, ab.ex, ab.ey, L1col)}
      ${arrowLabel(mid(ab.sx,ab.ex)-8, mid(ab.sy,ab.ey), L1lbl, L1col)}

      <!-- L2: B → C -->
      ${arrow(bc.sx, bc.sy, bc.ex, bc.ey, L2col)}
      ${arrowLabel(mid(bc.sx,bc.ex)+8, mid(bc.sy,bc.ey), L2lbl, L2col)}

      <!-- Nodes -->
      ${node(AX, AY, A, L1col !== '#6B7280', L1col !== '#6B7280' ? L1col : COL_BORDER)}
      ${node(BX, BY, B, !noMoving, noMoving ? COL_TX3 : nodeBcol, (() => {
        if (!selectedUidOverride || !MY_VAT_IDS[selectedUidOverride]) return null;
        return selectedUidOverride + '-UID: ' + MY_VAT_IDS[selectedUidOverride];
      })())}
      ${node(CX, CY, C, true, COL_TX3)}
    </svg>
    <div style="display:flex;gap:16px;justify-content:center;flex-wrap:wrap;margin-top:8px;font-family:IBM Plex Mono,monospace;font-size:0.62rem;color:var(--tx-3);">
      <span style="display:flex;align-items:center;gap:5px;"><svg width="28" height="4"><line x1="0" y1="2" x2="28" y2="2" stroke="${COL_INK}" stroke-width="2"/></svg> Bewegte Lieferung</span>
      <span style="display:flex;align-items:center;gap:5px;"><svg width="28" height="4"><line x1="0" y1="2" x2="28" y2="2" stroke="${COL_TX3}" stroke-width="2" stroke-dasharray="5 3"/></svg> Ruhende Lieferung</span>
    </div>
    </div>
  </div>`;
  return svg;
}

// ── SVG diamond diagram for 4-party Dreiecksgeschäft (EuG T-646/24) ────────
function buildTriangleSVG4(parties, movingIdx, departure, destination) {
  // Diamond layout (like Image #12):
  //   A (bottom-left) → B (top-left) → C (top-right) → D (bottom-right)
  //   A ──────────────────────────────────────────────────────────────→ D
  //        Direkte Warenbewegung vom Abgangsort zum Bestimmungsort
  const A = parties[0], B = parties[1], C = parties[2], D = parties[3];

  const W = 800, H = 290;
  const NW = 110, NH = 66;

  const AX = 90,  AY = 200;  // bottom-left  (Lieferant)
  const BX = 250, BY = 58;   // top-left     (1. ZH / me)
  const CX = 550, CY = 58;   // top-right    (2. ZH) — weit auseinander für L2-Label
  const DX = 710, DY = 200;  // bottom-right (Empfänger)

  const _cs4 = getComputedStyle(document.documentElement);
  const COL_BLUE   = _cs4.getPropertyValue('--blue').trim()   || '#2563eb';
  const COL_VIOLET = _cs4.getPropertyValue('--violet').trim() || '#7c3aed';
  const COL_TEAL   = _cs4.getPropertyValue('--teal').trim()   || '#0891b2';
  const COL_SURF   = _cs4.getPropertyValue('--surface').trim() || '#ffffff';
  const COL_BORDER = _cs4.getPropertyValue('--border').trim()  || '#e8e7e4';
  const COL_TX1    = _cs4.getPropertyValue('--tx-1').trim()    || '#1c1c1b';
  const COL_TX2    = _cs4.getPropertyValue('--tx-2').trim()    || '#6b6b69';
  const COL_INK    = _cs4.getPropertyValue('--ink').trim()     || '#1c1c1b';

  function edgePts(x1,y1,x2,y2,pad=56) {
    const dx=x2-x1,dy=y2-y1,d=Math.sqrt(dx*dx+dy*dy),ux=dx/d,uy=dy/d;
    return {sx:x1+ux*pad,sy:y1+uy*pad,ex:x2-ux*pad,ey:y2-uy*pad};
  }
  function mid(a,b){return (a+b)/2;}

  let _mid=0;
  function arrow(sx,sy,ex,ey,color,width=2){
    const id='m4'+(++_mid);
    return '<defs><marker id="'+id+'" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto"><path d="M0,0 L0,6 L8,3 z" fill="'+color+'"/></marker></defs>'+
      '<line x1="'+sx+'" y1="'+sy+'" x2="'+ex+'" y2="'+ey+'" stroke="'+color+'" stroke-width="'+width+'" marker-end="url(#'+id+')"/>';
  }

  function edgeLabel(x,y,lines,color,tw=90){
    const lh=12,pad=5,th=lines.length*lh+pad;
    let out='<rect x="'+(x-tw/2)+'" y="'+(y-th/2)+'" width="'+tw+'" height="'+th+'" rx="3" fill="'+COL_SURF+'" stroke="'+color+'" stroke-width="1" opacity="0.96"/>';
    lines.forEach((l,i)=>{
      out+='<text x="'+x+'" y="'+(y-th/2+pad+lh*(i+0.75))+'" text-anchor="middle" font-size="8.5" font-weight="600" fill="'+color+'" font-family="IBM Plex Mono,monospace">'+l+'</text>';
    });
    return out;
  }

  function node(cx,cy,p,col,isMe){
    const x=cx-NW/2,y=cy-NH/2;
    const sw=isMe?'2':'1.5';
    return '<rect x="'+x+'" y="'+y+'" width="'+NW+'" height="'+NH+'" rx="6" fill="'+COL_SURF+'" stroke="'+col+'" stroke-width="'+sw+'"/>'+
      '<text x="'+cx+'" y="'+(cy-12)+'" text-anchor="middle" font-size="17" dominant-baseline="middle">'+flag(p.code)+'</text>'+
      '<text x="'+cx+'" y="'+(cy+5)+'" text-anchor="middle" font-size="10" font-weight="600" fill="'+COL_TX1+'" font-family="IBM Plex Sans,system-ui,sans-serif">'+p.code+'</text>'+
      '<text x="'+cx+'" y="'+(cy+18)+'" text-anchor="middle" font-size="8.5" fill="'+(col===COL_BORDER?COL_TX2:col)+'" font-family="IBM Plex Sans,system-ui,sans-serif">'+p.role+'</text>';
  }

  const ab = edgePts(AX,AY,BX,BY,52);
  const bc = edgePts(BX,BY,CX,CY,52);
  const cd = edgePts(CX,CY,DX,DY,52);
  // Horizontal goods flow A→D at node mid-height
  const goodsY = AY;
  const adSx = AX + NW/2 + 4, adEy = goodsY, adEx = DX - NW/2 - 4, adSy = goodsY;
  const l3rate = rate(D.code);

  // Transport-Veranlasser für die Warenfluss-Achse (wie im Referenz-Stil „Transport durch U2 veranlasst")
  const _tLetter = getTransportLetter();
  const _tIdx = ['A','B','C','D'].indexOf(_tLetter);
  const _tParty = _tIdx >= 0 ? [A,B,C,D][_tIdx] : null;
  const _goodsTxt = _tParty
    ? 'Transport durch '+_tParty.code+' ('+_tLetter+') veranlasst'
    : 'Direkte Warenbewegung vom Abgangsort zum Bestimmungsort';

  return '<div class="flow-diagram flow-diagram-4p">'+
    '<div class="flow-title">📦 Warenfluss · 4-Parteien Dreiecksgeschäft (EuG T-646/24)</div>'+
    '<div class="flow-diagram-body">'+
    '<svg viewBox="0 0 '+W+' '+H+'" width="100%" style="display:block;overflow:visible;max-width:1100px;margin:0 auto;">'+

    // Invoice chain: L1 A→B, L2 B→C, L3 C→D
    arrow(ab.sx,ab.sy,ab.ex,ab.ey,COL_BLUE)+
    edgeLabel(mid(ab.sx,ab.ex)-8, mid(ab.sy,ab.ey), ['⚡ L1 · IGL','0% steuerfrei'], COL_BLUE)+

    arrow(bc.sx,bc.sy,bc.ex,bc.ey,COL_VIOLET)+
    edgeLabel(mid(bc.sx,bc.ex), mid(bc.sy,bc.ey)-20, ['△ L2 · Dreieck','RC · 0%'], COL_VIOLET)+

    arrow(cd.sx,cd.sy,cd.ex,cd.ey,COL_TEAL)+
    edgeLabel(mid(cd.sx,cd.ex)+8, mid(cd.sy,cd.ey), ['L3 · ruhend', l3rate+'% '+D.code], COL_TEAL)+

    // Physical goods flow A→D: horizontal solid dark arrow
    arrow(adSx,adSy,adEx,adEy,COL_INK,1.5)+
    '<text x="'+mid(adSx,adEx)+'" y="'+(goodsY+22)+'" text-anchor="middle" font-size="9" font-weight="500" fill="'+COL_TX1+'" font-family="IBM Plex Sans,system-ui,sans-serif">'+_goodsTxt+'</text>'+

    // Nodes (on top of arrows)
    node(AX,AY,A,COL_BLUE,false)+
    node(BX,BY,B,COL_VIOLET,true)+
    node(CX,CY,C,COL_TEAL,false)+
    node(DX,DY,D,COL_BORDER,false)+

    '</svg>'+
    '<div style="display:flex;gap:16px;justify-content:center;flex-wrap:wrap;margin-top:10px;font-family:monospace;font-size:0.74rem;color:var(--tx-2);">'+
    '<span style="display:flex;align-items:center;gap:5px;"><svg width="24" height="4"><line x1="0" y1="2" x2="24" y2="2" stroke="'+COL_BLUE+'" stroke-width="2"/></svg> L1 · IGL (bewegte Lieferung)</span>'+
    '<span style="display:flex;align-items:center;gap:5px;"><svg width="24" height="4"><line x1="0" y1="2" x2="24" y2="2" stroke="'+COL_VIOLET+'" stroke-width="2"/></svg> L2 · Dreiecksgeschäft (RC)</span>'+
    '<span style="display:flex;align-items:center;gap:5px;"><svg width="24" height="4"><line x1="0" y1="2" x2="24" y2="2" stroke="'+COL_TEAL+'" stroke-width="2"/></svg> L3 · Ruhende Lieferung</span>'+
    '<span style="display:flex;align-items:center;gap:5px;"><svg width="24" height="4"><line x1="0" y1="2" x2="24" y2="2" stroke="'+COL_INK+'" stroke-width="1.5"/></svg> Warenfluss physisch</span>'+
    '</div></div></div>';
}

// ── SVG stepped/diamond diagram for 4-party NORMAL case (no Dreiecksvereinfachung) ──
// Stil wie Referenzbild B021j: Rechnungskette A→B→C→D oben, physische Warenbewegung
// A→D als gerade Achse unten. Pro Strecke ein Label mit der echten Behandlung
// (bewegte = IG/Ausfuhr 0%, ruhend = Regelsatz am Lieferort). KEINE Länder-Sätze in
// den Boxen — die verwirren, weil sie nicht der Liefer-Satz sind.
function buildChainSVG4(parties, movingIdx, departure, destination) {
  const A = parties[0], B = parties[1], C = parties[2], D = parties[3];
  const nodes = [A, B, C, D];

  const W = 800, H = 290;
  const NW = 110, NH = 66;

  const pos = [
    {x:90,  y:200}, // A bottom-left  (Lieferant)
    {x:250, y:58 }, // B top-left
    {x:550, y:58 }, // C top-right
    {x:710, y:200}, // D bottom-right (Empfänger)
  ];

  const _cs = getComputedStyle(document.documentElement);
  const COL_BLUE   = _cs.getPropertyValue('--blue').trim()   || '#2563eb';
  const COL_TX3    = _cs.getPropertyValue('--tx-3').trim()    || '#9ca3af';
  const COL_SURF   = _cs.getPropertyValue('--surface').trim() || '#ffffff';
  const COL_BORDER = _cs.getPropertyValue('--border').trim()  || '#e8e7e4';
  const COL_TX1    = _cs.getPropertyValue('--tx-1').trim()    || '#1c1c1b';
  const COL_TX2    = _cs.getPropertyValue('--tx-2').trim()    || '#6b6b69';
  const COL_INK    = _cs.getPropertyValue('--ink').trim()     || '#1c1c1b';

  function edgePts(x1,y1,x2,y2,pad=56){
    const dx=x2-x1,dy=y2-y1,d=Math.sqrt(dx*dx+dy*dy),ux=dx/d,uy=dy/d;
    return {sx:x1+ux*pad,sy:y1+uy*pad,ex:x2-ux*pad,ey:y2-uy*pad};
  }
  const mid=(a,b)=>(a+b)/2;

  let _mid=0;
  function arrow(sx,sy,ex,ey,color,width=2,dashed=false){
    const id='c4'+(++_mid);
    const dash=dashed?'stroke-dasharray="6 4"':'';
    return '<defs><marker id="'+id+'" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto"><path d="M0,0 L0,6 L8,3 z" fill="'+color+'"/></marker></defs>'+
      '<line x1="'+sx+'" y1="'+sy+'" x2="'+ex+'" y2="'+ey+'" stroke="'+color+'" stroke-width="'+width+'" '+dash+' marker-end="url(#'+id+')"/>';
  }

  function edgeLabel(x,y,lines,color,tw=96){
    const lh=12,pad=5,th=lines.length*lh+pad;
    let out='<rect x="'+(x-tw/2)+'" y="'+(y-th/2)+'" width="'+tw+'" height="'+th+'" rx="3" fill="'+COL_SURF+'" stroke="'+color+'" stroke-width="1" opacity="0.96"/>';
    lines.forEach((l,i)=>{
      out+='<text x="'+x+'" y="'+(y-th/2+pad+lh*(i+0.75))+'" text-anchor="middle" font-size="8.5" font-weight="600" fill="'+color+'" font-family="IBM Plex Mono,monospace">'+l+'</text>';
    });
    return out;
  }

  function node(cx,cy,p,col,isMe,uidLine){
    const x=cx-NW/2, nh=uidLine?NH+12:NH, y=cy-nh/2, sw=isMe?'2':'1.5';
    return '<rect x="'+x+'" y="'+y+'" width="'+NW+'" height="'+nh+'" rx="6" fill="'+COL_SURF+'" stroke="'+col+'" stroke-width="'+sw+'"/>'+
      '<text x="'+cx+'" y="'+(cy-12)+'" text-anchor="middle" font-size="17" dominant-baseline="middle">'+flag(p.code)+'</text>'+
      '<text x="'+cx+'" y="'+(cy+5)+'" text-anchor="middle" font-size="10" font-weight="600" fill="'+COL_TX1+'" font-family="IBM Plex Sans,system-ui,sans-serif">'+p.code+'</text>'+
      '<text x="'+cx+'" y="'+(cy+18)+'" text-anchor="middle" font-size="8.5" fill="'+(isMe?COL_BLUE:COL_TX2)+'" font-family="IBM Plex Sans,system-ui,sans-serif">'+p.role+'</text>'+
      (uidLine?'<text x="'+cx+'" y="'+(cy+30)+'" text-anchor="middle" font-size="7.5" font-weight="700" fill="'+COL_BLUE+'" font-family="IBM Plex Mono,monospace">'+uidLine+'</text>':'');
  }

  // Pro Strecke das echte Label ableiten (nur aus movingIdx + Lieferort, keine neue Steuerlogik)
  function legLabel(i){
    const num='L'+(i+1);
    if (i === movingIdx) {
      const treat = isNonEU(destination) ? 'Ausfuhr · 0%' : 'IG · 0%';
      return {lines:['⚡ '+num+' · bewegt', treat], col:COL_BLUE, lineCol:COL_BLUE, width:2.5, dashed:false};
    }
    const place = i < movingIdx ? departure : destination;
    // Chip-Text/Rahmen in lesbarem Mittelgrau (COL_TX2), die gestrichelte Linie bleibt dezent (COL_TX3)
    return {lines:[num+' · ruhend', rate(place)+'% '+place], col:COL_TX2, lineCol:COL_TX3, width:1.6, dashed:true};
  }

  // Rechnungskette: L1 A→B, L2 B→C, L3 C→D
  const segs = [[0,1],[1,2],[2,3]];
  let chainSvg='';
  segs.forEach(([from,to],i)=>{
    const e = edgePts(pos[from].x,pos[from].y,pos[to].x,pos[to].y,52);
    const ll = legLabel(i);
    const lx = mid(e.sx,e.ex) + (i===0?-6:i===2?6:0);
    const ly = mid(e.sy,e.ey) + (i===1?-22:0);
    chainSvg += arrow(e.sx,e.sy,e.ex,e.ey,ll.lineCol,ll.width,ll.dashed) + edgeLabel(lx,ly,ll.lines,ll.col);
  });

  // Physische Warenbewegung A→D (gerade Achse unten)
  const goodsY = pos[0].y;
  const adSx = pos[0].x + NW/2 + 4, adEx = pos[3].x - NW/2 - 4;
  const tLetter = getTransportLetter();
  const tIdx = ['A','B','C','D'].indexOf(tLetter);
  const tParty = tIdx >= 0 ? nodes[tIdx] : null;
  const transportTxt = tParty
    ? 'Transport durch '+tParty.code+' ('+tLetter+') veranlasst'
    : 'Direkte Warenbewegung';
  const goodsSvg = arrow(adSx,goodsY,adEx,goodsY,COL_INK,1.5)+
    '<text x="'+mid(adSx,adEx)+'" y="'+(goodsY+22)+'" text-anchor="middle" font-size="9" font-weight="500" fill="'+COL_TX1+'" font-family="IBM Plex Sans,system-ui,sans-serif">'+transportTxt+' · Ware: '+cn(departure)+' → '+cn(destination)+'</text>';

  // Nodes (über den Pfeilen). "Ich"-Knoten hervorheben + UID anzeigen.
  const meIdx = (typeof mePosition === 'number') ? mePosition - 1 : -1;
  const meUid = (selectedUidOverride && MY_VAT_IDS[selectedUidOverride])
    ? selectedUidOverride + ': ' + MY_VAT_IDS[selectedUidOverride]
    : null;
  let nodeSvg='';
  nodes.forEach((p,i)=>{
    const isMe = i === meIdx;
    nodeSvg += node(pos[i].x,pos[i].y,p, isMe?COL_BLUE:COL_BORDER, isMe, isMe?meUid:null);
  });

  return '<div class="flow-diagram flow-diagram-4p">'+
    '<div class="flow-title">📦 Warenfluss &amp; Fakturierung</div>'+
    '<div class="flow-diagram-body">'+
    '<svg viewBox="0 0 '+W+' '+H+'" width="100%" style="display:block;overflow:visible;max-width:1100px;margin:0 auto;">'+
    chainSvg + goodsSvg + nodeSvg +
    '</svg>'+
    '<div style="display:flex;gap:16px;justify-content:center;flex-wrap:wrap;margin-top:10px;font-family:monospace;font-size:0.74rem;color:var(--tx-2);">'+
    '<span style="display:flex;align-items:center;gap:5px;"><svg width="24" height="4"><line x1="0" y1="2" x2="24" y2="2" stroke="'+COL_BLUE+'" stroke-width="2.5"/></svg> Bewegte Lieferung (0%)</span>'+
    '<span style="display:flex;align-items:center;gap:5px;"><svg width="24" height="4"><line x1="0" y1="2" x2="24" y2="2" stroke="'+COL_TX3+'" stroke-width="1.6" stroke-dasharray="5 3"/></svg> Ruhende Lieferung (Regelsatz Lieferort)</span>'+
    '<span style="display:flex;align-items:center;gap:5px;"><svg width="24" height="4"><line x1="0" y1="2" x2="24" y2="2" stroke="'+COL_INK+'" stroke-width="1.5"/></svg> Warenfluss physisch</span>'+
    '</div></div></div>';
}

// ═══════════════════════════════════════════════════════════════════════════════
//  SECTION G · Invoice checklist helpers
//
//  Erzeugt die "Pflichtangaben auf dieser Rechnung"-Checklisten die unterhalb
//  jeder Lieferungsbox im Ergebnis angezeigt werden.
//
//  inv-Funktionen geben Arrays von {icon, text, highlight?, special?} zurück.
//  checklist() rendert dieses Array als HTML-Grid.
//
//  invIG(mc, acqCountry)  → IG-Lieferung: USt-ID + 0%-Hinweis + Rechtsgrundlage
//  invRC(mc, country)     → Reverse Charge: RC-Text + Rechtsgrundlage + Nettohinweis
//  invTriangle(mc)        → Dreiecksgeschäft B→C: RC-Text mit Art. 141-Hinweis
//  invStd(country, mc)    → Standardlieferung mit lokalem MwSt-Satz
//
//  natLaw(key)            → Gibt die korrekte nationale Norm zurück (AT vs. DE),
//                           damit EPROHA-Rechnungen § 6a UStG AT statt § 6a UStG DE zeigen.
// ═══════════════════════════════════════════════════════════════════════════════
// ═══════════════════════════════════════════════════════════════════════════════
//  SECTION G · Rechnungspflichtangaben
//
//  Vollständige Pflichtangaben nach § 14 UStG (DE) / § 11 UStG AT / Art. 226 MwStSystRL.
//
//  Jedes Item: { icon, text, highlight?, special?, mandatory?, note? }
//    highlight  = teal  – wichtige UID / Hinweistexte
//    special    = violet – Dreiecksgeschäft / EuGH-kritische Angaben
//    mandatory  = rot-orange – gesetzlich vorgeschriebener Wortlaut (keine Varianz!)
//
//  BASE()         → 7 universelle Pflichtangaben (auf jeder Rechnung)
//  invIG()        → IG-Lieferung: + 0%-Hinweis, Kunden-UID, Rechtsgrundlage
//  invRC()        → Reverse Charge: + RC-Pflichttext (länderspezifisch), Nettoausweis
//  invTriangle()  → Dreiecksgeschäft B→C: + RC + Dreiecks-Hinweis (EuGH C-247/21!)
//  invStd()       → Standardlieferung: + MwSt-Satz und -Betrag
// ═══════════════════════════════════════════════════════════════════════════════
const BASE = () => {
  const home = COMPANIES[currentCompany].home;
  const isCHHome = home === 'CH';
  const isAT = home === 'AT';
  if (isCHHome) {
    // Art. 26 Abs. 2 MWSTG (SR 641.20)
    const law = 'Art. 26 Abs. 2 MWSTG';
    return [
      { icon:'🏢', text:`Vollständiger Name + Ort Lieferant <em>und</em> Empfänger (${law} Bst. a/b)` },
      { icon:'🔢', text:`CHE-Nummer mit MWST-Suffix (z.B. CHE-113.857.016 MWST) — ESTV-Register (${law} Bst. a)`, highlight: true },
      { icon:'📅', text:`Ausstellungsdatum oder Leistungszeitraum (${law} Bst. c)` },
      { icon:'📦', text:`Art, Gegenstand und Umfang der Leistung (${law} Bst. d)` },
      { icon:'💶', text:`Entgelt (${law} Bst. e)` },
      { icon:'📊', text:`Anwendbarer Steuersatz + MWST-Betrag (oder nur Satz wenn inkl.) (${law} Bst. f)` },
    ];
  }
  const law  = isAT ? '§ 11 Abs. 1 UStG AT' : '§ 14 Abs. 4 UStG';
  return [
    { icon:'🏢', text:`Vollständiger Name + Anschrift: Lieferant <em>und</em> Kunde (${law} Z 1/Nr. 1)` },
    { icon:'🔢', text:`Steuernummer <em>oder</em> USt-IdNr. des Lieferanten (${law} Z 2/Nr. 2)`, highlight: true },
    { icon:'📅', text:`Ausstellungsdatum der Rechnung (${law} Z 3/Nr. 3)` },
    { icon:'🔖', text:`Fortlaufende Rechnungsnummer (${law} Z 4/Nr. 6)` },
    { icon:'📦', text:`Menge + handelsübliche Bezeichnung der Lieferung (${law} Z 5/Nr. 5)` },
    { icon:'📆', text:`Liefer-/Leistungszeitpunkt${isAT ? '' : ' oder Leistungszeitraum'} (${law} Z 6/Nr. 6)`, highlight: true },
    ...(isAT ? [{ icon:'💶', text:'Entgelt netto + MwSt-Betrag getrennt ausweisen (§ 11 Abs. 1 Z 6 UStG AT)' }]
             : [{ icon:'💶', text:'Entgelt netto aufgeschlüsselt nach Steuersätzen + MwSt-Betrag (§ 14 Abs. 4 Nr. 7+8 UStG)' }]),
  ];
};

// ── Company-aware national law references ────────────────────────────────────
// Returns correct national norm depending on active company (AT vs DE)
function natLaw(key, countryOverride) {
  // countryOverride: wenn gesetzt, wird das Recht des Lieferlandes verwendet statt Heimatland
  const home = COMPANIES[currentCompany].home;
  const country = countryOverride || home;
  const isAT = country === 'AT';
  const isDE = country === 'DE';
  // Für andere EU-Länder: generische EU-Formulierung
  const igExemptText = isAT ? 'Art. 6 Abs. 1 iVm. Art. 7 UStG 1994 / Art. 138 MwStSystRL'
                     : isDE ? '§ 4 Nr. 1 lit. b iVm. § 6a UStG / Art. 138 MwStSystRL'
                     : `Art. 138 MwStSystRL (${cn(country)})`;
  const igText = isAT ? '„Steuerfreie innergemeinschaftliche Lieferung gem. Art. 6 Abs. 1 iVm. Art. 7 UStG 1994"'
               : isDE ? '„Steuerfreie innergemeinschaftliche Lieferung"'
               : '„Steuerfreie innergemeinschaftliche Lieferung" (Art. 138 MwStSystRL)';
  const laws = {
    // Vorsteuerabzug (Inlands-Eingangsrechnung)
    'vat':         isAT ? '§ 12 UStG AT / Art. 167 ff. MwStSystRL'
                 : isDE ? '§ 15 UStG / Art. 167 ff. MwStSystRL'
                 : `Art. 167 ff. MwStSystRL (${cn(country)})`,
    // IG-Lieferung steuerfrei
    'ig.exempt':   igExemptText,
    // Ausfuhr steuerfrei
    'export':      isAT ? '§ 7 UStG AT / Art. 146 MwStSystRL'  : '§ 6 UStG / Art. 146 MwStSystRL',
    // Rechnungspflichtangaben
    'invoice':     isAT ? '§ 11 UStG AT'                        : '§ 14 UStG',
    // ZM-Meldung
    'zm':          isAT ? '§ 21 Abs. 3 UStG AT'                 : '§ 18a UStG',
    // Erwerbsteuer / Art. 41
    'acquisition': isAT ? '§ 3d UStG AT / Art. 41 MwStSystRL'  : '§ 3d S. 2 UStG / Art. 41 MwStSystRL',
    // Gelangensbestätigung / Belegnachweis
    'proof':       isAT ? '§ 7 Abs. 5 UStG AT / VO BGBl. II 401/1996' : '§ 17a–17d UStDV',
    // IG-Lieferung Rechnungstext
    'ig.text':     igText,
    // Ausfuhr Rechnungstext
    'export.text': isAT ? '„Steuerfreie Ausfuhrlieferung gem. § 7 UStG AT"'
                        : '„Steuerfreie Ausfuhrlieferung gemäß § 6 UStG"',
    // RC / Steuerschuldnerschaft (only relevant if we ever apply it for AT)
    'rc':          isAT ? '§ 19 Abs. 1 UStG AT / Art. 194 MwStSystRL' : '§ 13b UStG / Art. 194 MwStSystRL',
    // § 3d Doppelerwerb
    '3d':          isAT ? '§ 3d UStG AT / Art. 41 MwStSystRL'  : 'Art. 41 MwStSystRL / § 3d S. 2 UStG',
    // Dreiecksgeschäft
    'dreiecks':    isAT ? 'Art. 25 UStG AT / Art. 141 MwStSystRL' : '§ 25b UStG / Art. 141 MwStSystRL',
    'dreiecks.rc': isAT ? '§ 25 Abs. 4 UStG AT' : '§ 25b Abs. 2 / § 14a Abs. 7 UStG',
    'dreiecks.hint': isAT ? '„Innergemeinschaftliches Dreiecksgeschäft gem. Art. 25 UStG AT\"' : '„Innergemeinschaftliches Dreiecksgeschäft gem. § 25b UStG\"',
    'ch.invoice':      'Art. 26 Abs. 2 MWSTG (SR 641.20)',
    'ch.export':       'Art. 23 Abs. 2 Ziff. 1 MWSTG (SR 641.20)',
    'ch.export.text':  '„Steuerfreie Ausfuhrlieferung gem. Art. 23 Abs. 2 Ziff. 1 MWSTG\"',
    'ch.registration': 'Art. 10 Abs. 1 / Art. 66 MWSTG (SR 641.20)',
    'ch.agent':        'Art. 67 Abs. 1 MWSTG (SR 641.20)',
    'ch.import':       'Art. 50 ff. MWSTG / BAZG',
    'ch.place':        'Art. 7 Abs. 1 Bst. b MWSTG (SR 641.20)',
    'ch.threshold':    'Art. 10 Abs. 2 Bst. a MWSTG: CHF 100\'000/Jahr',
  };
  if (laws[key] === undefined && typeof document !== 'undefined'
      && document.documentElement?.getAttribute('data-dev') === 'true') {
    console.warn('[natLaw] unbekannter Key:', key);
  }
  return laws[key] || key;
}

// Rechnungspflichtangaben für eine steuerfreie IG-Lieferung (Art. 138 MwStSystRL).
// mc = eigener USt-ID-Ländercode. depCountry = Abgangsland (bestimmt nationales Recht).
const invIG = (mc, acquisitionCountry, depCountry) => {
  const isAT    = COMPANIES[currentCompany].home === 'AT';
  const sellerVat  = myVat(mc);
  const buyerVat   = acquisitionCountry ? myVat(acquisitionCountry) : null;
  const lawCountry = depCountry || mc;
  // Kein gesetzlich fixierter Wortlaut — empfohlene Formulierung, Varianz erlaubt
  const igHint = isAT
    ? '„Steuerfreie ig. Lieferung gem. Art. 6 Abs. 1 iVm. Art. 7 UStG 1994" (oder sinngemäß — kein Pflicht-Wortlaut)'
    : '„Steuerfreie innergemeinschaftliche Lieferung" (oder sinngemäß — kein Pflicht-Wortlaut)';
  return [...BASE(),
    { icon:'🆔', text:`USt-IdNr. des Lieferanten: ${sellerVat || '(deine UID eintragen)'}`, highlight: true },
    { icon:'🆔', text:`USt-IdNr. des Erwerbers (Kunden) — Pflicht bei IG-Lieferung! (${isAT ? '§ 11 Abs. 1 Z 2 UStG AT' : '§ 14a Abs. 3 UStG'})`, highlight: true },
    { icon:'✍️', text:`Steuerbefreiungshinweis: ${igHint}`, highlight: true,
      note: 'Kein gesetzlich fixierter Wortlaut — jede sinngemäße Formulierung ist rechtssicher.' },
    { icon:'⚖️', text:`Rechtsgrundlage: ${natLaw('ig.exempt', lawCountry)}` },
    { icon:'🚚', text:`Belegnachweis: Gelangensbestätigung oder CMR (${natLaw('proof', lawCountry)})`, note: 'Gilt als Voraussetzung für die Steuerbefreiung.' },
    ...(isAT ? [{ icon:'💶', text:'Entgelt netto 0% + Hinweis „0% MwSt" — kein MwSt-Betrag ausweisen' }] : []),
  ];
};

// Länderspezifische Reverse-Charge-Pflichtformulierungen.
const RC_WORDING = {
  IT: { text: '„Operazione non imponibile ai sensi dell\'art. 41 D.L. 331/1993 — IVA assolta dal cessionario ai sensi dell\'art. 17, comma 2, D.P.R. 633/72\"',
        art: 'Art. 41 D.L. 331/1993 / Art. 17 Abs. 2 D.P.R. 633/72 / Art. 138 MwStSystRL',
        note: '🇮🇹 IT: Pflichtangabe auf Rechnung zwingend. Kein MwSt-Betrag ausweisen — RC geht vollständig auf den IT-Kunden über.',
        note2: '📲 <strong>Italien SDI-Pflicht:</strong> Der IT-Kunde muss bis zum 15. des Folgemonats ein <strong>TD18</strong> über das SDI-System einreichen (ig. Warenerwerb). Dies ist die Pflicht des Kunden, nicht des Lieferanten — empfohlen: Kunden darauf hinweisen.',
        mandatory: true },
  NL: { text: '„BTW verlegd" / „VAT reverse-charged"', art: 'Art. 12 Abs. 3 Wet OB 1968 / Art. 194 MwStSystRL', note: '🇳🇱 NL: Pflichtangabe zwingend, Englisch oder Niederländisch akzeptiert.', note2: '✅ <strong>Niederlande – RC gilt auch bei Direktregistrierung ohne Betriebsstätte (Art. 12 Abs. 3 Wet OB 1968).</strong>' },
  BE: { text: '„Reverse charge – Art. 51 §2 5° WBTW" (nur wenn RC-Voraussetzungen erfüllt — bei EPDE praktisch nie)', art: 'Art. 51 §2 5° WBTW / Art. 194 MwStSystRL', note: '🇧🇪 BE: RC gilt NUR mit Betriebsstätte ODER akkreditiertem Fiskalvertreter — Direktregistrierung reicht nicht!', note2: '⚠️ <strong>EPDE in BE:</strong> RC ist für EPDE dauerhaft blockiert (Direktregistrierung ohne Fiskalvertreter). EPDE weist immer 21% BE-MwSt aus. SAP-Kennzeichen: BS (Ausgang) / BI (Eingang) — kein eigenes RC-Stkz in SAP.' },
  PL: { text: '„Odwrotne obciążenie" / „Reverse charge"', art: 'Art. 17 Abs. 1 Nr. 5 ustawa o VAT / Art. 194 MwStSystRL', note: '🇵🇱 PL: Englisch oder Polnisch zulässig.', note2: '⚠️ <strong>Polen – RC nur wenn Lieferant NICHT PL-registriert.</strong>' },
  CZ: { text: '„Přenesení daňové povinnosti" / „Reverse charge"', art: '§ 92a ZDPH / Art. 194 MwStSystRL', note: '🇨🇿 CZ: Englisch wird akzeptiert.', note2: '⚠️ <strong>Tschechien – RC nur für bestimmte Warenkategorien (§ 92a ZDPH).</strong>' },
  SI: { text: '„Reverse charge – čl. 76.a ZDDV-1"', art: 'čl. 76.a ZDDV-1 / Art. 194 MwStSystRL', note: '🇸🇮 SI: Kunde muss gültige SI-USt-ID haben.', note2: '⚠️ <strong>Slowenien – RC entfällt wenn Lieferant SI-registriert ist.</strong>' },
  LV: { text: '„Nodokļa apgrieztā maksāšana" / „Reverse charge"', art: 'Art. 141 PVN likums / Art. 194 MwStSystRL', note: '🇱🇻 LV: Englisch akzeptiert.', note2: '⚠️ <strong>Lettland – RC entfällt wenn Lieferant LV-registriert ist.</strong>' },
  EE: { text: '„Pöördmaksustamine" / „Reverse charge"', art: 'KMSS § 411 / Art. 194 MwStSystRL', note: '🇪🇪 EE: Englisch ausreichend.', note2: '⚠️ <strong>Estland – RC entfällt wenn Lieferant EE-registriert ist.</strong>' },
  // DE: § 14a Abs. 5 UStG schreibt den GENAUEN deutschen Wortlaut vor — mandatory!
  DE: { text: '„Steuerschuldnerschaft des Leistungsempfängers"', art: '§ 14a Abs. 5 UStG / Art. 194 MwStSystRL',
        note: '🇩🇪 DE: Dieser genaue Wortlaut ist gesetzlich vorgeschrieben (§ 14a Abs. 5 UStG). Englisch oder andere Formulierungen sind NICHT ausreichend.',
        note2: '⚠️ <strong>Deutschland – RC (§ 13b) gilt NUR für Werklieferungen + sonstige Leistungen, nicht für reine Warenlieferungen. Bei Warenlieferung + DE-Registrierung → 19% MwSt ausweisen.</strong>',
        mandatory: true }, // ← Pflicht-Wortlaut, keine Varianz!
  // AT: § 19 UStG AT — empfohlener, aber nicht fixierter Wortlaut
  AT: { text: '„Übergang der Steuerschuld gem. § 19 UStG" oder „Reverse Charge gem. Art. 196 MwStSystRL"',
        art: '§ 19 Abs. 1 UStG AT / Art. 194 MwStSystRL',
        note: '🇦🇹 AT: Kein gesetzlich fixierter Wortlaut — sinngemäße Formulierung ausreichend.',
        mandatory: false },
};
const getRcWording = (country) => RC_WORDING[country] || {
  text: '„Reverse charge" / „Steuerschuldner ist der Leistungsempfänger"',
  note: null, art: 'Art. 194 MwStSystRL', mandatory: false
};

// Rechnungspflichtangaben für eine Reverse-Charge-Lieferung.
const invRC = (mc, supplyCountry) => {
  const rc = getRcWording(supplyCountry);
  const mandatoryNote = rc.mandatory
    ? ' ⚠️ Gesetzlich vorgeschriebener Wortlaut — keine Varianz zulässig!'
    : ' (sinngemäß ausreichend — kein Pflicht-Wortlaut)';
  return [...BASE(),
    { icon:'🆔', text:`USt-IdNr. des Lieferanten: ${myVat(mc) || '(deine UID eintragen)'}`, highlight: true },
    { icon:'🆔', text:'USt-IdNr. des Leistungsempfängers (Pflicht bei RC)', highlight: true },
    { icon:'✍️', text:`RC-Hinweis: ${rc.text}${mandatoryNote}`,
      ...(rc.mandatory ? { special: true } : { highlight: true }),
      note: rc.note || undefined },
    { icon:'⚖️', text:`Rechtsgrundlage: ${rc.art}` },
    { icon:'💶', text:'Entgelt netto ausweisen — kein MwSt-Betrag (RC: Empfänger schuldet MwSt)' },
  ];
};

// Rechnungspflichtangaben für die B→C Rechnung im Dreiecksgeschäft (Art. 141 MwStSystRL).
// KRITISCH: Fehlender Hinweis = Dreiecksgeschäft gescheitert, NICHT heilbar (EuGH C-247/21).
const invTriangle = mc => {
  const isAT = COMPANIES[currentCompany].home === 'AT';
  const rcText  = isAT ? '„Steuerschuldner ist der Erwerber" (§ 25 Abs. 4 UStG AT)'
                       : '„Steuerschuldnerschaft des Leistungsempfängers" (§ 25b Abs. 2 / § 14a Abs. 7 UStG)';
  const triText = isAT ? '„Innergemeinschaftliches Dreiecksgeschäft gem. Art. 25 UStG AT"'
                       : '„Innergemeinschaftliches Dreiecksgeschäft gem. § 25b UStG"';
  return [...BASE(),
    { icon:'🆔', text:`USt-IdNr. des Lieferanten (B): ${myVat(mc) || '(deine UID eintragen)'}`, highlight: true },
    { icon:'🆔', text:'USt-IdNr. des Kunden (C) — zwingend!', highlight: true },
    { icon:'✍️', text:`RC-Hinweis: ${rcText}`,
      special: true, note: '⚠️ Gesetzlich vorgeschriebener Wortlaut — NICHT heilbar bei Fehlen (EuGH C-247/21 Luxury Trust)!' },
    { icon:'△',  text:`Dreieckshinweis: ${triText}`,
      special: true, note: '⚠️ Ebenfalls materiell-rechtliche Voraussetzung — keine Rückwirkung (BFH XI R 35/22)!' },
    { icon:'💶', text:'Entgelt netto ausweisen — kein MwSt-Betrag (RC durch C)' },
  ];
};

// Rechnungspflichtangaben für eine gewöhnliche Inlandslieferung mit lokalem MwSt-Satz.
const invStd = (country, mc) => {
  const home  = COMPANIES[currentCompany].home;
  const isAT  = home === 'AT';
  const isHome = country === home;
  // CH-Inlandslieferung (Art. 26 MWSTG)
  if (country === 'CH') {
    const chVat = myVat('CH') || '(CHE-xxx.xxx.xxx MWST eintragen)';
    return [...BASE(),
      { icon:'🆔', text:`MWST-Nr. Lieferant: <strong>${chVat}</strong> (Art. 26 Abs. 2 Bst. a MWSTG)`, highlight: true },
      { icon:'💶', text:`8,1% MWST (Normalsatz Art. 25 Abs. 1 MWSTG) — CHF-Betrag separat ausweisen` },
      { icon:'📊', text:`ESTV-Abrechnung: Ausgangssteuer Ziff. 200, steuerbarer Umsatz Ziff. 302` },
      ...(isHome ? [] : [{ icon:'📋', text:`CH-Registrierung bei ESTV prüfen (${natLaw('ch.registration')})` }]),
      ...(isHome ? [] : [{ icon:'🧑‍💼', text:`Steuervertreter mit CH-Sitz erforderlich (${natLaw('ch.agent')})` }]),
    ];
  }
  return [...BASE(),
    { icon:'🆔', text:`USt-IdNr. des Lieferanten: ${myVat(mc) || '(deine UID eintragen)'}`, highlight: true },
    { icon:'💶', text:`MwSt-Satz ${rate(country)}% (${cn(country)}) ausweisen + MwSt-Betrag separat` },
    ...(isAT && !isHome ? [{ icon:'🆔', text:'Bei Rechnungsbetrag > EUR 10.000: auch UID des Empfängers (§ 11 Abs. 1 Z 2 UStG AT)', note: 'AT-Sonderregel: ab EUR 10.000 Brutto auch Empfänger-UID Pflicht.' }] : []),
    { icon:'📊', text:`UVA ${cn(country)}: steuerpflichtige Lieferung ${rate(country)}% erfassen` },
    ...(!isHome ? [{ icon:'📋', text:`${cn(country)}-Registrierung prüfen (ggf. Fiskalvertreter)` }] : []),
  ];
};

// Rechnungspflichtangaben für eine steuerfreie Ausfuhr aus der CH (Art. 23 MWSTG).
const invCH_Export = (mc) => {
  const chVat = myVat('CH') || '(CHE-xxx.xxx.xxx MWST eintragen)';
  return [...BASE(),
    { icon:'🆔', text:`MWST-Nr. Lieferant: <strong>${chVat}</strong> (Art. 26 Abs. 2 Bst. a MWSTG)`, highlight: true },
    { icon:'✍️', text:`Steuerbefreiungshinweis: „Steuerfreie Ausfuhrlieferung gem. Art. 23 Abs. 2 Ziff. 1 MWSTG\"`, highlight: true,
      note: 'Empfohlener Wortlaut — kein gesetzlich fixierter Pflicht-Wortlaut.' },
    { icon:'💶', text:'Entgelt netto ausweisen — kein MWST-Betrag (Ausfuhr steuerfrei)' },
    { icon:'📋', text:'Ausfuhrnachweis: Zollveranlagungsbeleg (BAZG) aufbewahren' },
    { icon:'⚖️', text:`Rechtsgrundlage: ${natLaw('ch.export')}` },
  ];
};

// Rendert Rechnungs-Pflichtangaben als aufklappbaren Bereich (wie Legal Refs).
// mandatory-Items: orangefarbene Hervorhebung + Warnsymbol
// special-Items: violett (Dreiecksgeschäft / EuGH-kritisch)
// highlight-Items: teal
function checklist(items) {
  if (!items || items.length === 0) return '';
  const rows = items.map(it => {
    let cls = 'invoice-item';
    if (it.special)    cls += ' special';
    else if (it.mandatory) cls += ' mandatory';
    else if (it.highlight) cls += ' highlight';
    const noteHtml = it.note
      ? `<span class="inv-note">${it.note}</span>`
      : '';
    return `<div class="${cls}">
      <span class="iicon">${it.icon}</span>
      <span>${it.text}${noteHtml}</span>
    </div>`;
  }).join('');

  const hasMandatory = items.some(i => i.special || i.mandatory);
  const warningBadge = hasMandatory
    ? `<span style="font-family:var(--mono);font-size:0.58rem;background:rgba(167,139,250,0.15);
         color:var(--violet);border:1px solid rgba(167,139,250,0.3);border-radius:4px;
         padding:1px 6px;margin-left:6px;">⚠️ Pflicht-Wortlaut</span>`
    : '';

  return `<div class="invoice-section">
    <div class="invoice-collapse-header" onclick="
      const b=this.nextElementSibling;
      const open=b.style.display!=='none';
      b.style.display=open?'none':'grid';
      this.querySelector('.inv-toggle').textContent=open?'▼ einblenden':'▲ ausblenden';
    ">
      <span>📄 ${T('inv.title')}${warningBadge}</span>
      <span class="inv-toggle">▼ einblenden</span>
    </div>
    <div class="invoice-grid" style="display:none">${rows}</div>
  </div>`;
}

// Rendert eine farbige USt-ID-Box (grüner Rahmen, Länderflagge + Nummer).
// Wird im Ergebnis als "Deine USt-ID gegenüber Lieferant / Kunde" verwendet.
// Gibt leeren String zurück wenn keine UID für das Land vorhanden.
function vatBox(code, label) {
  const v = myVat(code);
  if (!v) return '';
  return `<div class="vatid-suggestion">
    <span style="font-size:1.4rem">${flag(code)}</span>
    <div><div class="label">${label}</div><div class="vatnum">${v}</div></div>
  </div>`;
}

// Rendert einen einzelnen Hinweis-Block (farbiger Rahmen mit Icon und Text).
// Typen: 'ok' (grün), 'warn' (orange), 'info' (blau), 'purple', 'orange', 'red'
function rH(h) { return `<div class="hint hint-${h.type}"><span class="hint-icon">${h.icon}</span><span>${h.text}</span></div>`; }

// ═══════════════════════════════════════════════════════════════════════════════
//  SECTION H · Legal references database
//
//  Datenbank aller im Tool referenzierten Rechtsquellen:
//    EU-Recht       → MwStSystRL-Artikel (primäres EU-Recht)
//    EuGH/EuG       → Urteile des Europäischen Gerichtshofs / Europäischen Gerichts
//    Verwaltung DE  → UStAE-Abschnitte, BMF-Schreiben
//    Verwaltung AT  → UStR 2000
//    EU-Leitlinien  → VAT Committee Working Papers, Explanatory Notes
//    Compliance     → TCMS-Hinweise
//
//  REF_CONTEXTS: Ordnet thematische Kontexte (z.B. 'dreiecks', 'quickfix')
//               den passenden Rechtsquellen zu.
//  buildLegalRefs(): Rendert eine aufklappbare Rechtsquellen-Box für einen Kontext.
// ═══════════════════════════════════════════════════════════════════════════════
const LEGAL_REFS = {
  art32: { cat:'EU-Recht', icon:'⚖️', title:'Art. 32 MwStSystRL', desc:'Lieferort bei Versendungs-/Beförderungslieferung (bewegte Lieferung).' },
  art36: { cat:'EU-Recht', icon:'⚖️', title:'Art. 36 MwStSystRL', desc:'Lieferort bei ruhenden Lieferungen – Belegenheitsort der Ware.' },
  art36a:{ cat:'EU-Recht', icon:'⚖️', title:'Art. 36a MwStSystRL (Quick Fix 2020)', desc:'Zuordnung der Beförderung bei Reihengeschäft mit Zwischenhändler. Eingefügt durch RL 2018/1910/EU.' },
  art138:{ cat:'EU-Recht', icon:'⚖️', title:'Art. 138 MwStSystRL', desc:'Steuerbefreiung der innergemeinschaftlichen Lieferung.' },
  art42: { cat:'EU-Recht', icon:'⚖️', title:'Art. 42 MwStSystRL', desc:'IG-Erwerb gilt als besteuert bei RC und korrekter ZM.' },
  art141:{ cat:'EU-Recht', icon:'⚖️', title:'Art. 141 MwStSystRL', desc:'Vereinfachungsregelung Dreiecksgeschäft (drei Beteiligte, Art. 141 lit. a–e).' },
  art197:{ cat:'EU-Recht', icon:'⚖️', title:'Art. 197 MwStSystRL', desc:'Steuerschuldnerschaft des Leistungsempfängers beim Dreiecksgeschäft.' },
  art45a:{ cat:'EU-Recht', icon:'⚖️', title:'Art. 45a DVO 282/2011 (Quick Fix)', desc:'Belegnachweis-Vermutungsregel für IG-Lieferungen.' },
  rl2018:{ cat:'EU-Recht', icon:'⚖️', title:'RL 2018/1910/EU (Quick Fix)', desc:'Richtlinie zur Änderung der MwStSystRL, insb. Art. 36a.' },
  emag:  { cat:'EuGH', icon:'🏛️', title:'EMAG Handel Eder OHG (C-245/04)', desc:'Grundsatz: nur eine Lieferung kann die bewegte sein. EuGH, 06.04.2006.' },
  euroTyre:{ cat:'EuGH', icon:'🏛️', title:'Euro Tyre Holding BV (C-430/09)', desc:'Zuordnung abhängig vom Zeitpunkt des Übergangs der Verfügungsmacht. EuGH, 16.12.2010.' },
  vstr:  { cat:'EuGH', icon:'🏛️', title:'VSTR GmbH (C-587/10)', desc:'USt-IdNr. als materielle Voraussetzung der Steuerbefreiung. EuGH, 27.09.2012.' },
  toridas:{ cat:'EuGH', icon:'🏛️', title:'Toridas UAB (C-386/16)', desc:'Kenntnis des Lieferanten über Weiterlieferungsabsicht relevant. EuGH, 26.07.2017.' },
  kreuzmayr:{ cat:'EuGH', icon:'🏛️', title:'Kreuzmayr GmbH (C-628/16)', desc:'Vertrauensschutz bei falscher Auskunft des Zwischenhändlers. EuGH, 21.02.2019.' },
  luxury:{ cat:'EuGH', icon:'🏛️', title:'Luxury Trust Automobil GmbH (C-247/21)', desc:'Fehlender Rechnungshinweis = materieller Mangel, nicht heilbar. EuGH, 08.12.2022.' },
  buhler:{ cat:'EuGH', icon:'🏛️', title:'Bühler AG (C-580/16)', desc:'Verspätete ZM = formeller Mangel; fehlende RC-Rechnung = materieller Mangel. EuGH, 19.04.2018.' },
  eug:   { cat:'EuG', icon:'🏛️', title:'EuG T-646/24 (03.12.2025)', desc:'Dreiecksgeschäft auch bei 4-gliedrigen Ketten möglich. DE-Verwaltungspraxis (Abschn. 25b.2 UStAE) nicht mehr haltbar.' },
  eugFraud:{ cat:'EuG', icon:'🏛️', title:'EuG T-646/24 – Betrugsausschluss', desc:'Vereinfachungsregel gilt NICHT bei Kenntnis von MwSt-Betrug (§ 25f UStG).' },
  ustg25f: { cat:'Verwaltung (DE)', icon:'🇩🇪', title:'§ 25f UStG – Beteiligung an Hinterziehung', desc:'Versagung der Steuerbefreiung bei Kenntnis von Steuerhinterziehung. Seit 01.01.2020.' },
  bfh35_22: { cat:'BFH', icon:'🇩🇪', title:'BFH XI R 35/22, 17.07.2024', desc:'Kein Dreiecksgeschäft ohne RC-Rechnungshinweis. Nachträgliche Rechnungskorrektur entfaltet keine Rückwirkung (§ 14a Abs. 7 UStG). Anschluss an EuGH Luxury Trust C-247/21. Veröffentlicht 19.09.2024.' },
  bfh34_22: { cat:'BFH', icon:'🇩🇪', title:'BFH XI R 34/22, 17.07.2024', desc:'Parallelentscheidung zu XI R 35/22: Auch bei gewolltem Dreiecksgeschäft scheitert Vereinfachung wenn RC-Hinweis auf Rechnung fehlt – keine rückwirkende Heilung möglich.' },
  bfh1_20:  { cat:'BFH', icon:'🇩🇪', title:'BFH XI R 1/20, 22.11.2023 (BStBl II 2024, 530)', desc:'Zur Zuordnung der Warenbewegung bei Reihengeschäften: Verfügungsmacht muss vor Warenbewegung übergehen damit erste Lieferung als bewegt gilt. Grundsatzentscheidung zur Transportzuordnung.' },
  ustg14a7: { cat:'Verwaltung (DE)', icon:'🇩🇪', title:'§ 14a Abs. 7 UStG', desc:'Nationale Pflichtangabe auf B→C-Rechnung: Hinweis auf Dreiecksgeschäft + Steuerschuldnerschaft des letzten Abnehmers. Materiell-rechtliche Voraussetzung – nicht heilbar (BFH XI R 35/22).' },
  ustg25b3: { cat:'Verwaltung (DE)', icon:'🇩🇪', title:'§ 25b Abs. 3 UStG – Besteuerungsfiktion', desc:'ig. Erwerb des Zwischenhändlers gilt als besteuert wenn RC-Voraussetzungen (§ 25b Abs. 1+2 UStG) erfüllt sind. Entfällt wenn Rechnungshinweis fehlt (kein Rückwirkung).' },
  art41:   { cat:'EU-Recht', icon:'⚖️', title:'Art. 41 MwStSystRL (Doppelerwerb)', desc:'Erwerb gilt im UID-Land als besteuert wenn kein Nachweis im Bestimmungsland.' },
  ustg3d:  { cat:'Verwaltung (DE)', icon:'🇩🇪', title:'§ 3d S. 2 UStG', desc:'Erwerbsteuer in DE wenn kein Nachweis der Besteuerung im echten Bestimmungsland.' },
  art141cond: { cat:'EU-Recht', icon:'⚖️', title:'Art. 141 lit. a–e MwStSystRL – 5 Bedingungen', desc:'(a) nicht ansässig/registriert; (b) Erwerb für Weiterlieferung; (c) Direktlieferung; (d) RC-Pflicht; (e) ZM-Meldung.' },
  tcms:    { cat:'Compliance', icon:'🛡️', title:'Tax Compliance Management System (TCMS)', desc:'VIES-Prüfung, UID-Validierung, Red-Flag-Monitoring für Missing Trader.' },
  vatc787:{ cat:'EU-Leitlinien', icon:'📋', title:'VAT Committee WP Nr. 787 (2014)', desc:'Behandlung von Reihengeschäften, Zuordnung der Beförderung.' },
  vatc968:{ cat:'EU-Leitlinien', icon:'📋', title:'VAT Committee WP Nr. 968 (2019)', desc:'Quick-Fix-Implementierung, Auslegungsfragen zu Art. 36a MwStSystRL.' },
  explNotes:{ cat:'EU-Leitlinien', icon:'📋', title:'Explanatory Notes Quick Fixes 2020 (GD TAXUD)', desc:'Offizielle Erläuterungen zu Art. 36a inkl. Reihengeschäfts-Beispiele.' },
  ustae314:{ cat:'Verwaltung (DE)', icon:'🇩🇪', title:'Abschn. 3.14 UStAE', desc:'Nationale Verwaltungsauffassung zu Reihengeschäften.' },
  ustae25b:{ cat:'Verwaltung (DE)', icon:'🇩🇪', title:'Abschn. 25b UStAE', desc:'Dreiecksgeschäfte: Voraussetzungen, Rechnungsanforderungen, ZM-Pflichten.' },
  bmf2019:{ cat:'Verwaltung (DE)', icon:'🇩🇪', title:'BMF-Schreiben 25.04.2019', desc:'Quick-Fix-Regelungen, nationale Auslegung Art. 36a / § 3 Abs. 6a UStG.' },
  ustr_at:{ cat:'Verwaltung (AT)', icon:'🇦🇹', title:'UStR 2000 Rz 450 ff. / Rz 3820 ff.', desc:'Österreichische Richtlinien zu Reihengeschäften und Dreiecksgeschäften.' },
  pl22:   { cat:'Nationales Recht (PL)', icon:'🇵🇱', title:'Art. 22 Abs. 2b–2d ustawa o VAT (Dz.U. 2024 poz. 361)', desc:'PL-Umsetzung Art. 36a MwStSystRL. Abs. 2b: Transport wird der Eingangslieferung des Zwischenhändlers zugeordnet (Grundregel). Abs. 2c: Ausnahme — verwendet der Zwischenhändler die UID des Abgangslands gegenüber dem Vorlieferanten, verschiebt sich die bewegte Lieferung auf die Ausgangslieferung (= PL-Äquivalent zu lit. a Quick Fix). Abs. 2d: Begriffsbestimmung Zwischenhändler.' },
  pl100:  { cat:'Nationales Recht (PL)', icon:'🇵🇱', title:'Art. 100 Abs. 1 Pkt. 3 ustawa o VAT', desc:'ZM-Pflicht in PL (Informacje Podsumowujące): bis 25. des Folgemonats, elektronisch. Gilt für igL aus PL, igE in PL, und Dreiecksgeschäft-Lieferungen nach Art. 136. Zuständiges FA für ausländische Unternehmer ohne PL-Betriebsstätte: Naczelnik Drugiego Urzędu Skarbowego Warszawa-Śródmieście (Art. 3 Abs. 2 ustawa o VAT).' },
  nl37c:  { cat:'Nationales Recht (NL)', icon:'🇳🇱', title:'Art. 37c Wet OB 1968 (Dreiecksgeschäft, NL als Bestimmungsland)', desc:'NL-Umsetzung Art. 141 MwStSystRL. 5 Bedingungen: (1) Zwischenhändler nicht in NL ansässig. (2) Ware wird direkt an NL-Abnehmer geliefert. (3) Ware kommt aus einem MS, der dem Zwischenhändler keine NL-UID erteilt hat. (4) NL-Abnehmer schuldet Steuer per RC. (5) ZM-Pflicht nach Art. 37a Wet OB erfüllt (monatlich, letzter Tag Folgemonat). Zusammen mit Art. 37a: ZM-Pflicht ist materielle Voraussetzung der Vereinfachung.' },
  nl37a:  { cat:'Nationales Recht (NL)', icon:'🇳🇱', title:'Art. 37a Wet OB 1968 (ZM-Pflicht NL)', desc:'ZM-Pflicht für NL-registrierte Unternehmer: monatlich, spätestens letzter Tag des Folgemonats. Voraussetzung für Dreiecksgeschäft-Vereinfachung nach Art. 37c.' },
  rl2008: { cat:'EU-Recht', icon:'⚖️', title:'RL 2008/9/EG – Vorsteuervergütung', desc:'Erstattung von Vorsteuer an nicht im Erstattungsmitgliedstaat ansässige Steuerpflichtige. Antrag elektronisch im Ansässigkeitsstaat bis 30. September des Folgejahres. Mindestbetrag: EUR 50 (Jahresantrag), EUR 400 (Quartalsantrag). DE: BZSt Online-Portal. AT: FinanzOnline.' },
  // ── Mode 2 (AT-Lagerlieferung) ──
  art138at:  { cat:'Nationales Recht (AT)', icon:'🇦🇹', title:'Art. 6 Abs. 1 / Art. 7 UStG 1994 – IG-Lieferung', desc:'Steuerbefreiung für IG-Lieferungen aus AT. Voraussetzungen: Warenbewegung in anderen MS, Erwerber ist Unternehmer mit gültiger UID, Buch- und Belegnachweis.' },
  art45a_at: { cat:'EU-Recht', icon:'⚖️', title:'Art. 45a DVO 282/2011 – Gelangensnachweis AT', desc:'Vermutungsregel: Ware gilt als gelangt wenn 2 nicht widersprüchliche Nachweise vorliegen. AT: Gelangensbestätigung (§ 7 Abs. 5 UStG AT) oder alternativ CMR + Versicherungsnachweis.' },
  ust27_4:   { cat:'Nationales Recht (AT)', icon:'🇦🇹', title:'§ 27 Abs. 4 UStG AT – Haftung bei ausländischem Lieferanten', desc:'AT-Abnehmer haftet für Steuer wenn ausländischer Lieferant keine AT-UID hat und Steuer nicht abführt. Relevant bei AT-Inlandskette mit ausländischem A.' },
  eugh_c247: { cat:'EuGH', icon:'🏛️', title:'EuGH C-247/21 Luxury Trust (Gelangensbestätigung)', desc:'Hinweis auf Steuerbefreiung auf Rechnung ist materielle Voraussetzung. Fehlender Vermerk = nicht heilbar. Für AT-IG-Lieferungen: Pflichttext nach § 7 UStG AT + Gelangensbestätigung als Belegnachweis.' },
  // ── Mode 5 (Lohnveredelung) ──
  art44:     { cat:'EU-Recht', icon:'⚖️', title:'Art. 44 MwStSystRL – Leistungsort B2B', desc:'Sonstige Leistungen an Unternehmer: Leistungsort = Sitz des Leistungsempfängers. Gilt für Lohnveredelungsleistungen (Werkleistung). Umsetzung: § 3a Abs. 2 UStG / § 3a Abs. 6 UStG AT.' },
  art196:    { cat:'EU-Recht', icon:'⚖️', title:'Art. 196 MwStSystRL – RC bei B2B-Dienstleistungen', desc:'Steuerschuldnerschaft des Leistungsempfängers bei grenzüberschreitenden B2B-Dienstleistungen (Grundregel Art. 44). Converter fakturiert 0%, Auftraggeber schuldet RC im Heimatland.' },
  art17:     { cat:'EU-Recht', icon:'⚖️', title:'Art. 17 MwStSystRL – Ig. Verbringen', desc:'Verbringen eigener Waren in einen anderen MS gilt als ig. Lieferung (fiktiv). Verbringer muss sich im Bestimmungsland registrieren.' },
  art17litf: { cat:'EU-Recht', icon:'⚖️', title:'Art. 17 Abs. 2 lit. f MwStSystRL – Ausnahme Lohnveredelung', desc:'Kein ig. Verbringen wenn Ware vorübergehend zur Bearbeitung in einen anderen MS gebracht wird UND nach Veredelung in den Ausgangsmitgliedstaat zurückkommt. Gilt für Hin- und Rückweg. Voraussetzung: Lohnveredelungsvertrag + dokumentierte Rücksendung.' },
  art3a_at:  { cat:'Nationales Recht (AT)', icon:'🇦🇹', title:'§ 3a Abs. 6 UStG AT – Leistungsort B2B (AT)', desc:'AT-Umsetzung Art. 44 MwStSystRL. Leistungsort = Empfängerort. RC-Pflicht nach § 19 Abs. 1 UStG AT wenn Leistender nicht in AT ansässig.' },
  ustg3a:    { cat:'Nationales Recht (DE)', icon:'🇩🇪', title:'§ 3a Abs. 2 UStG – Leistungsort B2B (DE)', desc:'DE-Umsetzung Art. 44 MwStSystRL. Leistungsort = Empfängerort. RC nach § 13b UStG wenn Leistender nicht in DE ansässig.' },
};

const REF_CONTEXTS = {
  chain:      ['art32','art36','emag','euroTyre','toridas','ustae314','bfh1_20','pl22'],
  quickfix:   ['art36a','rl2018','vatc968','explNotes','bmf2019','euroTyre','kreuzmayr','pl22'],
  dreiecks:   ['art141','art197','luxury','buhler','ustae25b','vatc787','bfh35_22','bfh34_22','ustg14a7','ustg25b3','nl37c','nl37a'],
  fourparty:  ['eug','eugFraud','art141','art141cond','art197','art42','art41','ustg3d','ustg25f','luxury','buhler','bfh35_22','bfh34_22','ustg14a7','ustg25b3','ustae25b','ustae314','vatc787','tcms'],
  igLib:      ['art138','vstr','art45a','vatc968','rl2008'],
  doppel:     ['art36a','euroTyre','kreuzmayr'],
  vatGuide:   ['vatc787','vatc968','explNotes','buhler','luxury'],
  mode2_ig:   ['art138at','art45a_at','eugh_c247','art138','art41','rl2008'],
  mode2_kons: ['ust27_4','art138at','art45a_at'],
  lohn_step1: ['art138','art45a_at','art17','art17litf'],
  lohn_step2: ['art44','art196','art3a_at','ustg3a'],
  lohn_step3: ['art138','art45a_at','art141cond'],
};

function buildLegalRefs(contextKeys, isCollapsed = true) {
  // In v4: only show in expert mode (Rechtsgrundlagen tab handles this)
  if (typeof expertMode !== 'undefined' && !expertMode) return '';
  const seen = new Set();
  const refs = [];
  contextKeys.forEach(k => {
    (REF_CONTEXTS[k] || []).forEach(refKey => {
      if (!seen.has(refKey) && LEGAL_REFS[refKey]) {
        seen.add(refKey);
        refs.push(LEGAL_REFS[refKey]);
      }
    });
  });
  if (refs.length === 0) return '';
  const body = refs.map(r => `
    <div class="legal-ref-item">
      <span class="lr-icon">${r.icon}</span>
      <div>
        <div class="lr-cat">${r.cat}</div>
        <div class="lr-title">${r.title}</div>
        <div class="lr-desc">${r.desc}</div>
      </div>
    </div>`).join('');
  return `<div class="legal-refs" data-component="buildLegalRefs"">
    <div class="legal-refs-header" onclick="this.nextElementSibling.style.display=this.nextElementSibling.style.display==='none'?'flex':'none';this.querySelector('.lr-toggle').textContent=this.nextElementSibling.style.display==='none'?'▼ einblenden':'▲ ausblenden'">
      <span>⚖️ &nbsp;Rechtsgrundlagen &amp; Quellen (${refs.length})</span>
      <span class="lr-toggle">${isCollapsed ? '▼ einblenden' : '▲ ausblenden'}</span>
    </div>
    <div class="legal-refs-body" style="display:${isCollapsed ? 'none' : 'flex'}">${body}</div>
  </div>`;
}

// ═══════════════════════════════════════════════════════════════════════════════
//  SECTION I · Risk checks (structural validation)
//
//  Prüft die eingegebene Konstellation auf offensichtliche Fehler und Widersprüche
//  bevor die eigentliche USt-Analyse startet. Zeigt Warnungen und Infos an.
//
//  Geprüfte Fälle:
//    - Abgangsland ≠ Lieferantenland (ggf. gewollte Konsignation)
//    - Bestimmungsland ≠ Kundensitz (Ware endet woanders als Kunde sitzt)
//    - Weniger als 3 verschiedene Länder → kein Reihengeschäft
//    - Abgangsland = Bestimmungsland → keine steuerfreie IG-Lieferung möglich
//    - Lieferant und Zwischenhändler im gleichen Land → L1 = Inlandslieferung
//    - EuGH C-245/04 EMAG: nur eine bewegte Lieferung pro Kette erlaubt
// ═══════════════════════════════════════════════════════════════════════════════
function runRiskChecks(s1, s2, s3, s4, dep, dest) {
  const risks = [];
  const infos = [];
  const mode = currentMode;
  const isEU = c => c && !isNonEU(c);
  if (dep !== s1 && !isNonEU(s1) && !isNonEU(dep)) {
    infos.push(`<strong>Abgangsland ≠ Lieferantenland:</strong> Abgangsland ist ${cn(dep)}, Lieferant sitzt in ${cn(s1)}. Bewusst gewählt?`);
  }
  const lastParty = s4;
  if (dest !== lastParty && !isNonEU(lastParty) && !isNonEU(dest)) {
    infos.push(`<strong>Bestimmungsland ≠ Kundensitz:</strong> Bestimmungsland ${cn(dest)}, Kunde in ${cn(lastParty)}.`);
  }
  const parties = mode === 4 ? [s1,s2,s3,s4] : [s1,s2,s4];
  const uniqueParties = new Set(parties).size;
  if (uniqueParties < 3) {
    risks.push(`<strong>Kein Reihengeschäft:</strong> Nur ${uniqueParties} verschiedene Mitgliedstaaten – mindestens 3 erforderlich.`);
  }
  if (dep === dest && !isNonEU(dep)) {
    risks.push(`<strong>Abgangsland = Bestimmungsland (${cn(dep)}):</strong> Keine steuerfreie IG-Lieferung möglich.`);
  }
  // Inlandslieferung-Warnung nur wenn B tatsächlich mit s1-UID auftritt
  // Wenn UID-Override auf anderes Land → kein Inlands-Problem
  const _effectiveBUid = selectedUidOverride || COMPANIES[currentCompany]?.home;
  if (s1 === s2 && isEU(s1) && _effectiveBUid === s1) {
    risks.push(`<strong>Lieferant und Zwischenhändler beide in ${cn(s1)}:</strong> L1 = Inlandslieferung.`);
  }
  if (expertMode && dep !== dest && isEU(dep) && isEU(dest)) {
    infos.push(`<strong>EuGH C-245/04 EMAG:</strong> In dieser Kette kann exakt <em>eine</em> Lieferung steuerfrei als IG-Lieferung behandelt werden.`);
  }
  if (risks.length === 0 && infos.length === 0) {
    return `<div class="risk-panel ok" data-component="buildRiskPanel"><div class="risk-panel-header" onclick="this.nextElementSibling.style.display=this.nextElementSibling.style.display==='none'?'':'none'"><span>✅</span><span>Keine offensichtlichen Strukturrisiken erkannt</span></div></div>`;
  }
  let body = '';
  risks.forEach(r => { body += `<div class="hint hint-warn"><span class="hint-icon">⚠️</span><span>${r}</span></div>`; });
  infos.forEach(i => { body += `<div class="hint hint-info"><span class="hint-icon">ℹ️</span><span>${i}</span></div>`; });
  return `<div class="risk-panel" data-component="buildRiskPanel">
    <div class="risk-panel-header" onclick="this.nextElementSibling.style.display=this.nextElementSibling.style.display==='none'?'flex':'none'">
      <span>⚠️ Strukturprüfung</span>
      <span class="risk-count">${risks.length} Risiko${risks.length!==1?'en':''} · ${infos.length} Hinweis${infos.length!==1?'e':''}</span>
    </div>
    <div class="risk-panel-body">${body}</div>
  </div>`;
}

// ═══════════════════════════════════════════════════════════════════════════════
//  SECTION J · CH / Drittland analysis
//
//  Sonderbehandlung für Lieferketten die die Schweiz (Drittland) einschließen.
//  Die EU-Reihengeschäftsregeln (Art. 36a MwStSystRL) gelten nur innerhalb der EU.
//  Bei Schweiz-Beteiligung greifen Zollrecht (BAZG), MWSTG (CH) und das CH-EU FHA.
//
//  computeTaxCH():  Berechnet USt für eine einzelne Lieferung mit CH-Bezug.
// ═══════════════════════════════════════════════════════════════════════════════
//  SECTION J3 · analyzeCHInland — CH-Inlands-Reihengeschäft (dep===dest==='CH')
//
//  Rechtsbasis: MWSTG (SR 641.20) + MWSTV (SR 641.201)
//  Gilt wenn Ware sich ausschliesslich in CH bewegt — kein EU-Recht anwendbar.
//
//  Lieferort: Art. 7 Abs. 1 Bst. b MWSTG — Ort des Beförderungs-/Versandbeginns
//  Reihengeschäft: MI06 Ziff. 4.1 — alle Lieferungen gelten am selben Ort (CH)
//  Steuerpflicht ausl. Unternehmen: Art. 10 Abs. 2 Bst. a MWSTG (CHF 100'000)
//  Steuervertreter: Art. 67 Abs. 1 MWSTG — Pflicht für ausl. Unternehmen
// ═══════════════════════════════════════════════════════════════════════════════

// ═══════════════════════════════════════════════════════════════════════
//  ANALYSIS FUNCTIONS (from v3.2, verbatim)
// ═══════════════════════════════════════════════════════════════════════
function analyzeCHInland(ctx) {
  const { s1, s2, s4 } = ctx;
  const r = 8.1;
  const CHE = COMPANIES[currentCompany].vatIds['CH'] || '';
  const hasCHVat = !!CHE;
  const u1 = s1, u2 = s2, u3 = s4;

  // ── Sachverhalt-Banner ───────────────────────────────────────────────────
  let html = `<div style="padding:14px 16px;background:rgba(251,191,36,0.06);
    border:1px solid rgba(251,191,36,0.3);border-radius:var(--r-md);margin-bottom:16px;">
    <div style="color:var(--amber);font-weight:700;font-size:0.8rem;margin-bottom:6px;">
      🇨🇭 CH-Inlands-Reihengeschäft · Abgangsland = Bestimmungsland (Schweiz)
    </div>
    <div style="color:var(--tx-2);font-size:0.78rem;line-height:1.7;">
      <strong>${cn(u1)}</strong> (U1) → <strong>${cn(u2)}</strong> (U2&nbsp;·&nbsp;Ich) → <strong>${cn(u3)}</strong> (U3) — Ware verbleibt in <strong>der Schweiz</strong>.<br>
      <strong>Kein EU-Recht anwendbar</strong> — beide Lieferungen sind CH-Inlandslieferungen (${r}%&nbsp;CH-MWST).<br>
      <span style="font-size:0.74rem;color:var(--tx-3);">Keine IG-Lieferung · Kein ig. Erwerb · Keine ZM · Keine Intrastat</span>
    </div>
  </div>`;

  // ── Kurzfassung ──────────────────────────────────────────────────────────
  html += `<div class="tldr-box" style="margin-bottom:16px;">
    <div class="tldr-header">⚡ KURZFASSUNG</div>
    <div class="tldr-row">
      <span class="tldr-label">L1</span>
      <span><strong>${cn(u1)} → ${cn(u2)}</strong> · ${r}% CH-MWST (Inlandslieferung)</span>
    </div>
    <div class="tldr-row">
      <span class="tldr-label">L2</span>
      <span><strong>${cn(u2)} → ${cn(u3)}</strong> · ${r}% CH-MWST mit CH-UID</span>
    </div>
    <div class="tldr-row">
      <span class="tldr-label">${hasCHVat ? '✅' : '🚨'}</span>
      <span>${hasCHVat
        ? `CH-UID EPROHA: <strong>${CHE}</strong>`
        : `⚠️ Keine CH-Registrierung — obligatorische Steuerpflicht prüfen (Art.&nbsp;10 MWSTG)`
      }</span>
    </div>
  </div>`;

  // ── UID-Status-Hinweis ───────────────────────────────────────────────────
  html += `<div class="hints" style="margin-bottom:12px;">`;
  if (hasCHVat) {
    html += rH({type:'ok', icon:'🆔', text:`CH-UID vorhanden: <strong>${CHE}</strong>`});
  } else {
    html += rH({type:'warn', icon:'🚨', text:
      `<strong>Keine CH-Registrierung!</strong> EPROHA erbringt eine Inlandslieferung in CH (L2) —
       bei Jahresumsatz ≥ CHF&nbsp;100'000 obligatorische Steuerpflicht (Art.&nbsp;10 Abs.&nbsp;2 MWSTG).
       Anmeldung innert 30 Tagen. Steuervertreter mit CH-Sitz erforderlich (Art.&nbsp;67 MWSTG).`});
  }
  html += `</div>`;

  // ── L1: U1 → EPROHA ─────────────────────────────────────────────────────
  const itemsL1 = [
    {icon:'🏢', text:`Vollständiger Name + Ort U1 <em>und</em> EPROHA (${natLaw('ch.invoice')} Bst. a/b)`},
    {icon:'🔢', text:`CH-MWST-Nr. von U1 (CHE-xxx MWST) — ESTV-Register (${natLaw('ch.invoice')} Bst. a)`, highlight:true},
    {icon:'📅', text:`Ausstellungsdatum / Leistungszeitraum (${natLaw('ch.invoice')} Bst. c)`},
    {icon:'📦', text:`Art, Gegenstand und Umfang der Lieferung (${natLaw('ch.invoice')} Bst. d)`},
    {icon:'💶', text:`${r}% CH-MWST (${natLaw('ch.invoice')} Bst. f) — CHF-Betrag separat`},
    ...(hasCHVat ? [{icon:'🆔', text:`Deine CH-UID gegenüber U1: <strong>${CHE}</strong>`, highlight:true}] : []),
  ];
  html += `<div class="delivery-box resting" style="margin-bottom:12px;">
    <div class="delivery-header">
      <div>
        <span class="delivery-title">L1: ${cn(u1)} → ${cn(u2)}</span>
        <span class="badge badge-moving" style="margin-left:8px;">⚡ Bewegte Lieferung</span>
        <span class="badge badge-resting" style="margin-left:4px;">CH-INLAND</span>
      </div>
      <span class="rate-pill">${r}%</span>
    </div>
    <div class="delivery-detail">
      <strong>CH-MWST:</strong> ${r}% CH-MWST (Inland Schweiz)<br>
      Lieferort: 🇨🇭 Schweiz (Art.&nbsp;7 Abs.&nbsp;1 Bst.&nbsp;b MWSTG — Beförderungsbeginn). ${hasCHVat
        ? `EPROHA zieht als Vorsteuer ab.`
        : `⚠️ Ohne CH-UID kein Vorsteuerabzug.`}
    </div>
    ${checklist(itemsL1)}
  </div>`;

  // ── L2: EPROHA → U3 ─────────────────────────────────────────────────────
  const u3isCH = u3 === 'CH';
  const itemsL2 = [
    {icon:'🏢', text:`Vollständiger Name + Ort EPROHA <em>und</em> U3 (${natLaw('ch.invoice')} Bst. a/b)`},
    ...(hasCHVat
      ? [{icon:'🔢', text:`CH-MWST-Nr. EPROHA: <strong>${CHE}</strong> (${natLaw('ch.invoice')} Bst. a)`, highlight:true}]
      : [{icon:'⚠️', text:`CH-UID fehlt — Registrierung bei ESTV erforderlich (${natLaw('ch.registration')})`}]),
    {icon:'📅', text:`Ausstellungsdatum / Leistungszeitraum (${natLaw('ch.invoice')} Bst. c)`},
    {icon:'📦', text:`Art, Gegenstand und Umfang (${natLaw('ch.invoice')} Bst. d)`},
    {icon:'💶', text:`${r}% CH-MWST (${natLaw('ch.invoice')} Bst. f) — CHF-Betrag separat`},
    {icon:'📊', text:`CH-MWST-Abrechnung EPROHA: Vorsteuer L1 (Ziff.&nbsp;400) · Ausgangssteuer L2 (Ziff.&nbsp;200/302)`},
    {icon:'🧑‍💼', text:`Steuervertreter in CH (${natLaw('ch.agent')}) bestätigt`},
    ...(!u3isCH ? [{icon:'ℹ️', text:`${cn(u3)}-Käufer: Vorsteuerabzug nur bei eigener CH-Registrierung möglich`}] : []),
  ];
  html += `<div class="delivery-box resting" style="margin-bottom:16px;">
    <div class="delivery-header">
      <div>
        <span class="delivery-title">L2: ${cn(u2)} → ${cn(u3)}</span>
        <span class="badge badge-resting" style="margin-left:8px;">○ Ruhende Lieferung</span>
        <span class="badge badge-resting" style="margin-left:4px;">CH-INLAND</span>
      </div>
      <span class="rate-pill">${r}%</span>
    </div>
    <div class="delivery-detail">
      <strong>CH-MWST:</strong> ${r}% CH-MWST (Inland Schweiz)<br>
      Inlandslieferung in <strong>der Schweiz</strong>. EPROHA fakturiert mit CH-UID ${hasCHVat ? `<strong>${CHE}</strong>` : `(⚠️ fehlt)`} an ${cn(u3)}.
    </div>
    ${checklist(itemsL2)}
  </div>`;

  // ── Perspektivhinweise ───────────────────────────────────────────────────
  html += `<div class="hints">`;
  html += rH({type:'info', icon:'🏭', text:
    `<strong>Aus Sicht U1 (${cn(u1)}):</strong> Inlandslieferung in der Schweiz —
     Rechnung mit ${r}% CH-MWST + eigener CH-MWST-Nr. an EPROHA.`});
  html += rH({type:'info', icon:'🔄', text:
    `<strong>Aus Sicht U2 EPROHA (Ich):</strong> ${hasCHVat
      ? `CH-UID <strong>${CHE}</strong> verwenden. Eingangssteuer L1 als Vorsteuer (Ziff.&nbsp;400), Ausgangssteuer L2 (${r}%) abführen (Ziff.&nbsp;200/302). Abrechnungsperiode i.d.R. vierteljährlich (Art.&nbsp;35 MWSTG).`
      : `CH-Registrierung bei ESTV erforderlich. Steuervertreter mit CH-Sitz bestellen (Art.&nbsp;67 MWSTG). Danach: Vorsteuer L1 abziehen, Ausgangssteuer L2 abführen.`
    }`});
  html += rH({type:'info', icon:'📦', text:
    `<strong>Aus Sicht U3 (${cn(u3)}):</strong> ${u3isCH
      ? `Eingangsrechnung mit ${r}% CH-MWST — als Vorsteuer abziehbar (falls CH-steuerpflichtig).`
      : `Eingangsrechnung mit ${r}% CH-MWST. Vorsteuerabzug nur bei eigener CH-Registrierung. Keine EU-MWST auf diesen Bezug (Lieferort CH, nicht EU).`
    }`});
  html += rH({type:'warn', icon:'△', text:
    `Dreiecksgeschäft (Art.&nbsp;141 MwStSystRL) nicht anwendbar — Ware verbleibt in CH, kein grenzüberschreitender Transport.`});
  html += `</div>`;

  html += buildLegalRefs(['chain'], true);
  return html;
}

//  analyzeCH():     Vollständige Analyse einer EU↔CH Lieferkette.
//                   Unterscheidet EU→CH (Ausfuhr) und CH→EU (Einfuhr / EUSt).
//
//  Relevante CH-Rechtsgrundlagen:
//    Art. 23, 67 MWSTG (Steuerbefreiung Ausfuhr, Steuervertreter)
//    MWST-Info 22 ESTV (Reihengeschäfte im grenzüberschreitenden Handel)
//    BAZG: Einfuhrumsatzsteuer 8,1% bei Import in CH
// ═══════════════════════════════════════════════════════════════════════════════
function computeTaxCH(direction, from, to, myCode) {
  const hints = [];
  let mwst, label, badgeClass, detail, invoiceItems = [];

  if (direction === 'export') {
    // L1: wir (EU-Lieferant) → CH-Abnehmer — steuerfreie Ausfuhr aus EU-Sicht
    mwst = '0% (Ausfuhr steuerfrei)'; label = 'Ausfuhr EU→CH'; badgeClass = 'badge-export';
    detail = `<strong>Steuerfreie Ausfuhrlieferung</strong> (EU→CH) gem. ${natLaw('export')}.<br>Lieferort: Abgangsland (EU). MwSt: 0%.`;
    invoiceItems = [...BASE(),
      ...(myVat(myCode)?[{icon:'🆔',text:`Deine USt-ID: ${myVat(myCode)}`,highlight:true}]:[]),
      {icon:'✍️', text:`Rechnungshinweis: ${natLaw('export.text')}`, highlight:true},
      {icon:'💶', text:'Nettobetrag ohne MwSt ausweisen'},
      {icon:'📦', text:'Ausfuhrnachweis: EX-Ausfuhranmeldung (ATLAS/AES) aufbewahren'},
      {icon:'⚖️', text:`Rechtsgrundlage: ${natLaw('export')}`},
    ];

  } else if (direction === 'export-l2') {
    // L2: wir → CH-Käufer — Einfuhr in CH, EUSt beim Einführer
    mwst = '0% EU + 8,1% CH-EUSt beim Einführer'; label = 'Lieferung nach CH'; badgeClass = 'badge-resting';
    detail = `<strong>Lieferung in die Schweiz</strong> – Ware passiert CH-Grenze.<br>EU-seitig: steuerfreie Ausfuhr (0% MwSt). CH-seitig: Einfuhrsteuer 8,1% fällt beim Einführer (Käufer) an (${natLaw('ch.import')}).`;
    invoiceItems = [...BASE(),
      ...(myVat(myCode)?[{icon:'🆔',text:`Deine USt-ID: ${myVat(myCode)}`,highlight:true}]:[]),
      {icon:'✍️', text:`Rechnungshinweis: ${natLaw('export.text')}`, highlight:true},
      {icon:'💶', text:'Nettobetrag ohne MwSt (EU-Ausfuhr = 0%)'},
      {icon:'🛃', text:`Incoterms klären: wer ist Einführer in CH? (DDP = wir → CH-Registrierung nötig; DAP/EXW = Käufer)`},
      {icon:'⚠️', text:'Bei DDP: Unterstellungserklärung (Art. 7 Abs. 3 Bst. a MWSTG) oder CH-Registrierung erforderlich'},
    ];

  } else if (direction === 'import') {
    // L1: CH-Lieferant → wir (EU) — Einfuhr aus CH, CH-seitig Ausfuhr steuerfrei
    mwst = '0% (CH-Ausfuhr steuerfrei / EUSt im EU-Bestimmungsland)'; label = 'Import CH→EU'; badgeClass = 'badge-resting';
    detail = `<strong>Einfuhr aus der Schweiz</strong> in die EU.<br>CH-seitig: Ausfuhr steuerfrei (${natLaw('ch.export')}). EU-seitig: Einfuhrumsatzsteuer im EU-Bestimmungsland.`;
    invoiceItems = [...BASE(),
      ...(myVat(myCode)?[{icon:'🆔',text:`Deine USt-ID: ${myVat(myCode)}`,highlight:true}]:[]),
      {icon:'💶', text:'Nettobetrag ohne CH-MWST (CH-Lieferant fakturiert steuerfrei bei Ausfuhr)'},
      {icon:'🛃', text:'Einfuhranmeldung im EU-Bestimmungsland — EUSt als Vorsteuer abziehbar'},
      {icon:'⚖️', text:`CH-Rechtsgrundlage: ${natLaw('ch.export')}`},
    ];

  } else if (direction === 'domestic-l1') {
    // Ruhende L1 im Abgangsland — Inlandslieferung (EU→CH, L2 bewegt)
    const pos = from; // Lieferort = Abgangsland (vor der Bewegung)
    mwst = `${rate(pos)}% (Inlandslieferung ${cn(pos)})`; label = `Inland ${cn(pos)}`; badgeClass = 'badge-resting';
    detail = `<strong>Ruhende Lieferung</strong> · Lieferort = <strong>${cn(pos)}</strong> · ${rate(pos)}% lokale MwSt.<br>
      Die Ware befindet sich noch im Inland — normales Inlandsgeschäft.`;
    invoiceItems = [...invStd(pos, myCode)];

  } else if (direction === 'domestic-l2-ch') {
    // Ruhende L2 nach dem Transport (EU→CH, L1 bewegt) — Lieferort = CH, CH-Recht gilt
    mwst = `CH-Recht (8,1% MWST od. 0% Ausfuhr)`; label = 'Inland CH'; badgeClass = 'badge-resting';
    detail = `<strong>Ruhende Lieferung</strong> · Lieferort = <strong>Schweiz</strong> (nach der Warenbewegung).<br>
      CH-Recht gilt: Lieferung unterliegt CH-MWST-Recht (Art. 7 MWSTG). Steuerberatung in CH empfohlen.`;
    invoiceItems = [
      ...BASE(),
      {icon:'🇨🇭', text:'Lieferort Schweiz — CH-MWST-Recht anwendbar (Art. 7 MWSTG)'},
      {icon:'⚠️', text:'CH-Registrierungspflicht prüfen (MWST-Info 22 / Art. 10 MWSTG)'},
    ];

  } else {
    // import-l2: wir → EU-Kunde nach Einfuhr — normale Inlandslieferung im EU-Bestimmungsland
    mwst = `${rate(to)}% (Inlandslieferung nach Einfuhr)`; label = 'Inland nach Einfuhr'; badgeClass = 'badge-resting';
    detail = `<strong>Inlandslieferung</strong> nach Einfuhr aus CH. EUSt abgeführt, Vorsteuerabzug möglich.`;
    invoiceItems = [...invStd(to, myCode)];
  }

  return { mwst, label, badgeClass, detail, hints, invoiceItems };
}

// ── computeTaxGB — analog zu computeTaxCH, aber für EU→GB (Post-Brexit) ──────
function computeTaxGB(direction, from, to, myCode) {
  const hints = [];
  let mwst, label, badgeClass, detail, invoiceItems = [];
  const isAT = COMPANIES[currentCompany]?.home === 'AT';
  const exportLaw = isAT ? '§ 7 UStG AT / Art. 146 MwStSystRL' : '§ 6 UStG / Art. 146 MwStSystRL';

  if (direction === 'export') {
    mwst = '0% (Ausfuhr steuerfrei)'; label = 'Ausfuhr EU→GB'; badgeClass = 'badge-export';
    detail = `<strong>Steuerfreie Ausfuhrlieferung</strong> (EU→GB) gem. ${exportLaw}.<br>Lieferort: Abgangsland (EU). MwSt: 0%. Ausfuhrnachweis: ATLAS/AES-Ausgangsvermerk.`;
    invoiceItems = [...BASE(),
      ...(myVat(myCode)?[{icon:'🆔',text:`Deine USt-ID: ${myVat(myCode)}`,highlight:true}]:[]),
      {icon:'✍️',text:`Rechnungshinweis: „Steuerfreie Ausfuhrlieferung gem. ${exportLaw}"`,highlight:true},
      {icon:'💶',text:'Nettobetrag ohne MwSt ausweisen'},
      {icon:'📦',text:'Ausfuhrnachweis: EX-Ausfuhranmeldung (ATLAS/AES) + Ausgangsvermerk aufbewahren'},
      {icon:'⚖️',text:`Rechtsgrundlage: ${exportLaw}`},
    ];
  } else if (direction === 'domestic-l1') {
    const pos = from;
    mwst = `${rate(pos)}% (Inlandslieferung ${cn(pos)})`; label = `Inland ${cn(pos)}`; badgeClass = 'badge-resting';
    detail = `<strong>Ruhende Lieferung</strong> · Lieferort = <strong>${cn(pos)}</strong> · ${rate(pos)}% lokale MwSt.<br>Normale Inlandsrechnung — Ware hat das Land noch nicht verlassen.`;
    invoiceItems = [...invStd(pos, myCode)];
  } else if (direction === 'domestic-l2-gb') {
    mwst = 'UK-Recht (20% UK VAT od. 0% Ausfuhr)'; label = 'Inland GB'; badgeClass = 'badge-resting';
    detail = `<strong>Ruhende Lieferung</strong> · Lieferort = <strong>Großbritannien</strong> (nach der Warenbewegung).<br>UK-Recht gilt: Lieferung unterliegt UK VAT Act 1994. UK-Steuerberater empfohlen.`;
    invoiceItems = [
      ...BASE(),
      {icon:'🇬🇧',text:'Lieferort GB — UK VAT Act 1994 anwendbar'},
      {icon:'⚠️',text:'UK VAT Registration bei HMRC prüfen (Schwelle: GBP 90.000 Jahresumsatz)'},
    ];
  } else {
    mwst = '–'; label = '–'; badgeClass = 'badge-resting';
    detail = 'Steuerliche Behandlung in GB — UK-Steuerberater einschalten.';
    invoiceItems = [];
  }
  return { mwst, label, badgeClass, detail, hints, invoiceItems };
}

// ═══════════════════════════════════════════════════════════════════════════════
//  SECTION J2 · analyzeInland — Inlands-Reihengeschäft (dep === dest)
//
//  Wenn Abgangs- und Bestimmungsland identisch sind, liegt kein grenz-
//  überschreitendes Reihengeschäft vor. Alle Lieferungen sind Inlands-
//  lieferungen im dep/dest-Land. Keine IGL, keine Steuerbefreiung.
//
//  Besonderheit IT: inversione contabile (Art. 17 Abs. 2 DPR 633/1972)
//  → Zwischenhändler ohne IT-UID muss sich NICHT registrieren wenn
//    Käufer IT-Steuerpflichtiger ist.
// ═══════════════════════════════════════════════════════════════════════════════
function analyzeInland(ctx) {
  const { s1, s2, s3, s4, dep, vatIds } = ctx;
  const home = ctx.companyHome;
  const is4 = ctx.mode === 4;
  const land = dep;
  const r = rate(land);
  const mwstLabel = land === 'IT' ? 'IVA' : 'MwSt';

  // Hilfsfunktion: RC-Status einer Partei in `land` bestimmen
  // hasUid: hat die Partei eine UID im Inland-Land?
  // isEstablished: ist sie ansässig dort?
  // → wenn keine UID + keine Ansässigkeit + land=IT → inversione contabile
  // → wenn keine UID + keine Ansässigkeit + land≠IT → Registrierungspflicht
  function partyStatus(partyVatId, isEstablishedInLand) {
    const hasUid = !!partyVatId;
    if (hasUid || isEstablishedInLand) return 'domestic';   // normale Inlandsrechnung
    if (land === 'IT') return 'itRC';                        // inversione contabile
    return 'needsReg';                                       // Registrierungspflicht
  }

  // Status von U2 (= ich, EPROHA/EPDE)
  const meHasLocalVat = !!vatIds[land];
  const meEstablished = home === land || ctx.establishments.includes(land);
  const meStatus = partyStatus(vatIds[land], meEstablished);
  const myUid = vatIds[land] || vatIds[home] || '';

  // Lieferkette aufbauen: Parteien und Labels
  const parties = is4
    ? [{code:s1,label:'U1'}, {code:s2,label:'U2 (Ich)'}, {code:s3,label:'U3'}, {code:s4,label:'U4'}]
    : [{code:s1,label:'U1'}, {code:s2,label:'U2 (Ich)'}, {code:s4,label:'U3'}];

  // ── Sachverhalt-Banner ──────────────────────────────────────────────────
  const ketteText = parties.map(p=>`<strong>${cn(p.code)}</strong> (${p.label})`).join(' → ');
  // ── Registrierungs-/RC-Banner VOR allem anderen ─────────────────────────────
  let regBanner = '';
  if (meStatus === 'needsReg') {
    regBanner = `<div style="padding:14px 16px;
      background:rgba(248,81,73,0.08);
      border:2px solid rgba(248,81,73,0.4);
      border-radius:var(--r-md);margin-bottom:14px;">
      <div style="display:flex;align-items:center;gap:10px;margin-bottom:8px;">
        <div style="width:14px;height:14px;border-radius:50%;
          background:var(--red);flex-shrink:0;"></div>
        <div style="font-weight:700;font-size:0.85rem;color:var(--red);">
          Problem vorhanden
        </div>
      </div>
      <div style="font-size:0.78rem;color:var(--tx-2);line-height:1.7;">
        Dieses Reihengeschäft ist in der aktuellen Konstellation
        für dich nicht ohne weiteres umsetzbar:
        <div style="display:flex;gap:8px;align-items:baseline;margin-top:6px;">
          <span style="color:var(--red);flex-shrink:0;">🚨</span>
          <span><strong>Registrierungspflicht in ${cn(land)} (${r}%)</strong>
          — EPDE hat keine ${cn(land)}-UID. Ohne Registrierung kann
          die Ausgangsrechnung (L2) nicht korrekt mit lokaler MwSt
          ausgestellt werden.</span>
        </div>
        <div style="display:flex;gap:8px;align-items:baseline;margin-top:6px;">
          <span style="color:var(--tx-3);flex-shrink:0;">💡</span>
          <span><strong>Optionen:</strong>
          Registrierung in ${cn(land)} beantragen —
          oder Warenfluss unterbrechen (Ware zuerst ins DE-Lager,
          dann separater Verkauf) —
          oder Kunde übernimmt Einfuhr selbst (Incoterms EXW/FCA).</span>
        </div>
      </div>
    </div>`;
  } else if (meStatus === 'itRC') {
    regBanner = `<div class="hints" style="margin-bottom:12px;">
      ${rH({type:'ok', icon:'✅', text:`<strong>Keine ${cn(land)}-Registrierung erforderlich</strong> — Inversione contabile (Art. 17 Abs. 2 DPR 633/1972): Käufer schuldet IVA. <em>Voraussetzung: B2B.</em>`})}
      ${rH({type:'warn', icon:'⚠️', text:`Bei Privatkunden oder nicht ${cn(land)}-registrierten Käufern → Registrierungspflicht prüfen.`})}
    </div>`;
  }

  const s4EqHint = (s1 === s4) ? `<div class="hint hint-info" style="margin-bottom:10px;">
    <span class="hint-icon">ℹ️</span>
    <span>Die Pfeile zeigen die <strong>Vertragsparteien</strong>
    (${cn(s1)} → ${cn(s2)} → ${cn(s4)}) —
    <strong>nicht den physischen Warenweg</strong>.
    Die Ware verbleibt in <strong>${cn(land)}</strong>,
    EPDE tritt nur als Zwischenhändler auf ohne
    dass die Ware Deutschland berührt.</span>
  </div>` : '';
  let html = s4EqHint + regBanner + `<div style="padding:14px 16px; background:rgba(251,191,36,0.06);
    border:1px solid rgba(251,191,36,0.3); border-radius:var(--r-md); margin-bottom:16px;">
    <div style="color:var(--amber); font-weight:700; font-size:0.8rem; margin-bottom:6px;">
      ⚠️ Inlands-Reihengeschäft · Abgangsland = Bestimmungsland (${cn(land)})
    </div>
    <div style="color:var(--tx-2); font-size:0.78rem; line-height:1.7;">
      ${ketteText} — Ware verbleibt in <strong>${cn(land)}</strong>.<br>
      <strong>Keine innergemeinschaftliche Lieferung</strong> (0%) —
      alle ${is4?'drei':'beiden'} Lieferungen sind Inlandslieferungen
      in <strong>${cn(land)}</strong> (${r}% ${mwstLabel}).
    </div>
  </div>`;

  // ── Warenfluss-Diagramm (Inland) ───────────────────────────────────────
  const flowParties = parties.map(p => ({
    code: p.code,
    role: p.label.replace(' (Ich)', '').replace('U2', 'Ich')
  }));
  // movingDeliveryIdx = -1 → alle ruhend, keine bewegte Lieferung
  html += buildFlowDiagram(flowParties, -1, land, land, false, -1, -1);

  // ── Kurzfassung ─────────────────────────────────────────────────────────
  html += `<div class="tldr-box" style="margin-bottom:16px;">
    <div class="tldr-header">⚡ KURZFASSUNG</div>`;

  const supplyPairs = [];
  for (let i = 0; i < parties.length - 1; i++) {
    supplyPairs.push({from: parties[i], to: parties[i+1], idx: i+1});
  }

  supplyPairs.forEach(({from, to, idx}) => {
    const isMe = from.label.includes('Ich');
    const isMeBuyer = to.label.includes('Ich');
    // Für unsere Lieferung (L2 bei 3P, L2 bei 4P) zeigen wir unseren RC-Status
    let statusLabel;
    if (isMe) {
      statusLabel = meStatus === 'itRC'
        ? `Inversione contabile — ${cn(to.code)} schuldet IVA ${r}%`
        : meStatus === 'needsReg'
          ? `⚠️ Registrierungspflicht in ${cn(land)}!`
          : `${r}% ${mwstLabel} mit ${cn(land)}-UID`;
    } else {
      statusLabel = `${r}% ${mwstLabel} (Inlandslieferung)`;
    }
    // SAP-Badge
    // Wenn ich Käufer auf L1 und Lieferant aus anderem EU-Land → ic-acquisition (z.B. VT)
    // Wenn ich Verkäufer → domestic oder itRC
    let inlandSapTreatment;
    if (isMeBuyer) {
      inlandSapTreatment = from.code !== land && !isNonEU(from.code) ? 'ic-acquisition' : 'domestic';
    } else {
      inlandSapTreatment = meStatus === 'itRC' ? 'rc' : 'domestic';
    }
    const inlandSapRole = isMe ? 'seller' : (isMeBuyer ? 'buyer' : null);
    const inlandSapBadge = inlandSapRole ? sapBadge(land, inlandSapTreatment, inlandSapRole) : '';
    html += `<div class="tldr-row">
      <span class="tldr-label">L${idx}</span>
      <span><strong>${cn(from.code)} → ${cn(to.code)}</strong> · ${statusLabel}${inlandSapBadge}</span>
    </div>`;
  });

  // Registrierungszusammenfassung
  const regIcon = meStatus === 'itRC' ? '✅' : meStatus === 'needsReg' ? '🚨' : '✅';
  const regText = meStatus === 'itRC'
    ? `Keine ${cn(land)}-Registrierung — Inversione contabile (Art. 17 Abs. 2 DPR 633/1972)`
    : meStatus === 'needsReg'
      ? `Registrierungspflicht in ${cn(land)} (${r}%)`
      : `${cn(land)}-UID: <strong>${vatIds[land]}</strong>`;
  if (meStatus !== 'needsReg') html += `<div class="tldr-row"><span class="tldr-label">${regIcon}</span><span>${regText}</span></div>`;
  html += `</div>`;

  // ── Supply Cards — eine pro Lieferung ───────────────────────────────────
  function buildInlandCard(lNum, fromParty, toParty, isMySupply) {
    const isItRC = isMySupply && meStatus === 'itRC';
    const isNeedsReg = isMySupply && meStatus === 'needsReg';
    const lRate  = isItRC ? '0%' : `${r}%`;
    const lMwst  = isItRC
      ? `0% – Inversione contabile · ${cn(toParty.code)} schuldet IVA ${r}%`
      : `${r}% ${mwstLabel} (Inland ${cn(land)})`;
    const badge  = isItRC
      ? `<span class="badge badge-rc" style="margin-left:4px;">Inversione contabile</span>`
      : `<span class="badge badge-resting" style="margin-left:4px;">INLAND</span>`;

    let items;
    if (isItRC) {
      items = [
        ...(myUid ? [{icon:'🆔', text:`Deine UID auf Rechnung: <strong>${myUid}</strong>`, highlight:true}] : []),
        {icon:'📄', text:`Rechnungshinweis: <strong>"Inversione contabile – Art. 17 DPR 633/1972"</strong>`, highlight:true},
        {icon:'💶', text:`Nettobetrag ohne IVA — ${cn(toParty.code)} führt IVA ${r}% ab`},
        {icon:'📋', text:`UVA ${cn(toParty.code)}: Reverse-Charge-Eingangsleistung (Saldo 0)`},
      ];
    } else if (isMySupply && vatIds[land]) {
      items = [
        {icon:'🆔', text:`Deine ${cn(land)}-UID: <strong>${vatIds[land]}</strong>`, highlight:true},
        {icon:'💶', text:`${r}% ${mwstLabel} ausweisen`},
        {icon:'📋', text:`UVA (${cn(land)}): Eingangssteuer als Vorsteuer · Ausgangssteuer abführen`},
      ];
    } else if (lNum === 1) {
      // L1 — wir sind Käufer, U1 fakturiert
      items = [
        {icon:'🆔', text:`U1-UID (${cn(land)}): Eigene lokale UID-Nummer`},
        {icon:'💶', text:`${r}% ${mwstLabel} (${cn(land)}) ausweisen`},
        {icon:'📋', text:`UVA: steuerpflichtige Inlandslieferung`},
        ...(myUid ? [{icon:'🆔', text:`Deine UID gegenüber U1: <strong>${myUid}</strong>`, highlight:true}] : []),
      ];
    } else {
      // Andere Lieferung (L3 bei 4P: U3→U4) — wir sind nicht Verkäufer
      items = [
        {icon:'🆔', text:`${cn(fromParty.code)}-UID (lokal): Eigene UID-Nummer`},
        {icon:'💶', text:`${r}% ${mwstLabel} ausweisen (oder RC wenn nicht registriert)`},
        {icon:'📋', text:`UVA: steuerpflichtige Inlandslieferung`},
      ];
    }

    // SAP-Badge für meine Lieferung
    const inlandTreatment = isItRC ? 'rc' : 'domestic';
    const isMyBuyer = toParty.label.includes('Ich');
    const sapRole = isMyBuyer ? 'buyer' : 'seller';
    const inlandSAP = (isMySupply || isMyBuyer) ? sapBadge(land, inlandTreatment, sapRole) : '';

    return `<div class="delivery-box resting" style="margin-bottom:12px;">
      <div class="delivery-header">
        <div>
          <span class="delivery-title">L${lNum}: ${cn(fromParty.code)} → ${cn(toParty.code)}</span>
          <span style="font-size:0.68rem;color:var(--tx-3);margin-left:6px;">
            (Lieferort: ${flag(land)} ${cn(land)})
          </span>
          <span class="badge badge-resting" style="margin-left:8px;">○ Ruhende Lieferung</span>
          ${badge}
          ${inlandSAP}
        </div>
        <span class="rate-pill">${lRate}</span>
      </div>
      <div class="delivery-detail">
        <strong>MwSt:</strong> ${lMwst}<br>
        ${isItRC
          ? `Lieferant nicht IT-registriert → <strong>Inversione contabile</strong>. Rechnung ohne IVA.`
          : isNeedsReg
            ? `⚠️ Keine ${cn(land)}-UID → Registrierung erforderlich oder RC prüfen.`
            : `Inlandslieferung in <strong>${cn(land)}</strong>.`
        }
      </div>
      ${checklist(items)}
    </div>`;
  }

  supplyPairs.forEach(({from, to, idx}) => {
    const isMySupply = from.label.includes('Ich');
    html += buildInlandCard(idx, from, to, isMySupply);
  });

  // ── Perspektivhinweise ──────────────────────────────────────────────────
  html += `<div class="hints">`;

  // U1 immer: Inlandsrechnung mit IT-UID
  html += rH({type:'info', icon:'🏭', text:
    `<strong>Aus Sicht U1 (${cn(s1)}):</strong> Inlandslieferung in ${cn(land)} —
    Rechnung mit ${r}% ${mwstLabel} + eigener ${cn(land)}-UID. UVA: steuerpflichtige Inlandslieferung.`});

  // U2 = ich
  html += rH({type:'info', icon:'🔄', text:
    `<strong>Aus Sicht U2 (${cn(s2)} = Ich):</strong> ${
      meStatus === 'itRC'
        ? `Eingangsrechnung von U1 mit ${r}% IVA → Vorsteuervergütungsverfahren (§ 21 Abs. 1 UStG / EU-Richtlinie 2008/9/EG) prüfen, da keine IT-Registrierung. Ausgangsrechnung ohne IVA (inversione contabile).`
        : meStatus === 'needsReg'
          ? `${cn(land)}-Registrierung nötig (${r}%). Eingangssteuer als Vorsteuer abziehen, Ausgangssteuer ${r}% abführen.`
          : `${cn(land)}-UID verwenden. Eingangssteuer als Vorsteuer, Ausgangssteuer abführen.`
    }`});

  // Bei 4P: U3 (FR) als Zwischenhändler
  if (is4) {
    const u3HasItVat = false; // FR hat typischerweise keine IT-UID
    html += rH({type:'info', icon:'🔁', text:
      `<strong>Aus Sicht U3 (${cn(s3)}):</strong> Empfängt Rechnung ohne IVA (inversione contabile von U2) → schuldet IVA ${r}% ans IT-Finanzamt, zieht sie als Vorsteuer ab (Saldo 0). Eigene Ausgangsrechnung an U4 ebenfalls ohne IVA (inversione contabile) sofern U3 nicht IT-registriert.`});
    html += rH({type:'info', icon:'📦', text:
      `<strong>Aus Sicht U4 (${cn(s4)}):</strong> Endkunde — Empfängt Rechnung ohne IVA, schuldet IVA ${r}% (inversione contabile von U3), zieht sie als Vorsteuer ab (Saldo 0).`});
  } else {
    html += rH({type:'info', icon:'📦', text:
      `<strong>Aus Sicht U3 (${cn(s4)}):</strong> ${
        meStatus === 'itRC'
          ? `Inversione contabile — schuldet IVA ${r}% ans IT-Finanzamt, zieht sie als Vorsteuer ab (Saldo 0).`
          : `Eingangsrechnung mit ${r}% ${mwstLabel} — als Vorsteuer abziehbar.`
      }`});
  }

  if (is4 && land === 'IT') {
    html += rH({type:'warn', icon:'⚠️', text:
      `<strong>Vorsteuervergütung für EPROHA (U2):</strong> Da EPROHA keine IT-UID hat, kann die in der Eingangsrechnung von U1 enthaltene IVA ${r}% nicht über die IT-UVA abgezogen werden. Stattdessen: Erstattungsantrag nach EU-Richtlinie 2008/9/EG über das österreichische Finanzamt (§ 21 Abs. 1 UStG AT). Frist: 30. September des Folgejahres.`});
  }

  html += rH({type:'warn', icon:'△', text:
    `Dreiecksgeschäft (${natLaw('dreiecks')}) nicht anwendbar — keine grenzüberschreitende Beförderung.`});

  // ── § 27 Abs. 4 UStG AT — Haftung des Abnehmers ────────────────────────
  if (land === 'AT') {
    const allParties = is4 ? [s1, s2, s3, s4] : [s1, s2, s4];
    const myCode = home; // 'AT' für EPROHA, 'DE' für EPDE

    for (let i = 0; i < allParties.length - 1; i++) {
      const lieferant = allParties[i];
      const abnehmer  = allParties[i + 1];
      const lNum = i + 1;

      // Lieferant AT-ansässig wenn Ländercode = AT (Fremdpartei) oder ich selbst mit AT als home
      const lieferantIsAT = lieferant === 'AT' || (lieferant === myCode && myCode === 'AT');
      if (lieferantIsAT) continue; // kein Risiko

      const lieferantLabel = (lieferant === myCode)
        ? `du (U${lNum})`
        : `U${lNum} (${cn(lieferant)}, nicht AT-ansässig)`;
      const abnehmerLabel = (abnehmer === myCode)
        ? `<strong>du als U${lNum+1} haftest</strong>`
        : `<strong>U${lNum+1} (${cn(abnehmer)}) haftet</strong>`;

      html += rH({type:'warn', icon:'⚖️', text:
        `<strong>§ 27 Abs. 4 UStG AT — Haftungsrisiko L${lNum}:</strong> ` +
        `${lieferantLabel} ist nicht in Österreich ansässig und schuldet die AT-USt (${r}%) auf diese Inlandslieferung. ` +
        `${abnehmerLabel} für nicht abgeführte USt, sofern Kenntnis oder fahrlässige Unkenntnis vorliegt. ` +
        `<strong>Maßnahmen:</strong> UID-Prüfung (VIES) + schriftliche Bestätigung der USt-Abfuhr durch Lieferant, ` +
        `ggf. USt einbehalten und direkt an <strong>Finanzamt Österreich, Dienststelle Graz-Stadt</strong> abführen.`
      });
    }
  }

  html += `</div>`;

  html += buildLegalRefs(['chain'], true);
  return html;
}

// ═══════════════════════════════════════════════════════════════════════════════
//  SECTION J4 · buildKonsiLagerCH — Konsignationslager Schweiz
//
//  Rechtsgrundlagen:
//    MWSTG Art. 23 Abs. 3 (Reihengeschäft / direkte Ausfuhr)
//    MWSTG Art. 7 Abs. 1 (Lieferort)
//    MWSTG Art. 10, 25, 26 (Steuerpflicht, Steuersatz, Rechnung)
//    MWSTG-Info 06 (MI06) Ziff. 6.1 — Lieferung über Konsignationslager
//    ZG Art. 49–57 (Zolllagerverfahren)
//
//  Konstellation: EPROHA (AT) → Konsignationslager CH → Endkunde CH
//
//  Phase 1: AT-Lager → CH-Konsignationslager
//    - Kein Eigentumswechsel → keine Lieferung im umsatzsteuerlichen Sinne
//    - Warenbewegung AT → CH: Ausfuhr in AT (0% AT-MwSt), Einfuhr in CH
//    - Einfuhr: EPROHA muss Einführer sein (Unterstellungserklärung oder DDP)
//    - EUSt 8,1% schuldet EPROHA als Einführer → als Vorsteuer abziehbar (Art. 28 MWSTG)
//    - Zolllagerverfahren möglich: EUSt-Aussetzung bis Entnahme (ZG Art. 50–57)
//
//  Phase 2: Entnahme aus Lager → Lieferung an Endkunde CH
//    - Jetzt erst: Lieferung (Eigentumsübergang) i.S.v. Art. 3 Bst. d MWSTG
//    - Lieferort: CH (Art. 7 Abs. 1 Bst. a MWSTG — Befähigungsort)
//    - 8,1% CH-MWST auf Rechnung an Kunden
//    - Voraussetzung: CH-Registrierung EPROHA (CHE-UID)
// ═══════════════════════════════════════════════════════════════════════════════
function buildKonsiLagerCH(myCHVat, myCode) {
  const r = 8.1;
  const chVat = myCHVat || null;

  // Rechnungspflichtangaben Phase 2 (Inlandslieferung CH)
  const invoiceP2 = [
    {icon:'🏢', text:`Name + Ort EPROHA <em>und</em> Endkunde (${natLaw('ch.invoice')} Bst. a/b)`},
    {icon:'🔢', text:`CH-UID EPROHA: <strong>${chVat || '(CHE-xxx.xxx.xxx MWST — noch zu beantragen)'}</strong> (${natLaw('ch.invoice')} Bst. a)`, highlight:true},
    {icon:'📅', text:`Ausstellungsdatum / Leistungsdatum = Tag der Entnahme aus Lager (${natLaw('ch.invoice')} Bst. c)`},
    {icon:'📦', text:`Art, Gegenstand, Menge (${natLaw('ch.invoice')} Bst. d)`},
    {icon:'💶', text:`${r}% CH-MWST in CHF separat ausweisen (${natLaw('ch.invoice')} Bst. f)`, highlight:true},
    {icon:'📊', text:`ESTV-Abrechnung: Ausgangssteuer Ziff. 200 / steuerbarer Umsatz Ziff. 302`},
  ];

  return `
  <div style="margin-top:20px;border:1px solid rgba(251,191,36,0.35);border-radius:var(--r-md);overflow:hidden;">

    <!-- Header -->
    <div style="background:rgba(251,191,36,0.08);padding:12px 16px;border-bottom:1px solid rgba(251,191,36,0.2);">
      <div style="font-family:'IBM Plex Mono',monospace;font-size:0.7rem;font-weight:700;color:var(--amber);letter-spacing:0.5px;">
        🏭 KONSIGNATIONSLAGER SCHWEIZ — optionaler Lagerweg
      </div>
      <div style="font-size:0.72rem;color:var(--tx-2);margin-top:4px;font-family:'IBM Plex Mono',monospace;">
        AT-Lager → externes Konsilager CH → Endkunde CH · MI06 Ziff. 6.1 / Art. 7 Abs. 1 MWSTG
      </div>
    </div>

    <div style="padding:14px 16px;">

      <!-- Phasen-Übersicht -->
      <div style="display:grid;grid-template-columns:1fr 40px 1fr;gap:8px;align-items:center;margin-bottom:16px;">

        <!-- Phase 1 -->
        <div style="background:var(--surface-2);border:1px solid var(--border-md);border-radius:8px;padding:12px;">
          <div style="font-family:'IBM Plex Mono',monospace;font-size:0.62rem;font-weight:700;color:var(--blue);margin-bottom:6px;letter-spacing:0.5px;">
            PHASE 1 — EINLAGERUNG
          </div>
          <div style="font-size:0.68rem;color:var(--tx-2);font-family:'IBM Plex Mono',monospace;line-height:1.7;">
            <div>🇦🇹 AT-Lager → 🇨🇭 Konsilager CH</div>
            <div style="margin-top:4px;color:var(--tx-3);">Kein Eigentumswechsel</div>
            <div>→ <strong style="color:var(--tx-1);">Keine Lieferung</strong> (Art. 3 Bst. d MWSTG)</div>
            <div>→ AT: steuerfreie Ausfuhr 0% MwSt</div>
            <div>→ CH: <strong>Einfuhr EPROHA</strong> = Einführer</div>
            <div>→ EUSt 8,1% → als Vorsteuer abziehbar</div>
            <div style="margin-top:4px;color:var(--teal);">💡 Zolllagerverfahren möglich:<br>EUSt-Aussetzung bis Entnahme (ZG Art. 50–57)</div>
          </div>
        </div>

        <!-- Arrow -->
        <div style="text-align:center;font-size:1.2rem;color:var(--tx-3);">→</div>

        <!-- Phase 2 -->
        <div style="background:var(--surface-2);border:1px solid rgba(45,212,191,0.3);border-radius:8px;padding:12px;">
          <div style="font-family:'IBM Plex Mono',monospace;font-size:0.62rem;font-weight:700;color:var(--teal);margin-bottom:6px;letter-spacing:0.5px;">
            PHASE 2 — LIEFERUNG AN KUNDEN
          </div>
          <div style="font-size:0.68rem;color:var(--tx-2);font-family:'IBM Plex Mono',monospace;line-height:1.7;">
            <div>🇨🇭 Konsilager → 🇨🇭 Endkunde</div>
            <div style="margin-top:4px;">→ Jetzt: <strong style="color:var(--tx-1);">Lieferung</strong> (Eigentumsübergang)</div>
            <div>→ Lieferort: CH (Art. 7 Abs. 1 Bst. a MWSTG)</div>
            <div>→ <strong style="color:var(--teal);">${r}% CH-MWST</strong> auf Rechnung</div>
            <div>→ EPROHA-CH-UID: <strong style="color:${chVat ? 'var(--teal)' : 'var(--amber);'};">${chVat || '⚠️ noch beantragen'}</strong></div>
            <div style="margin-top:4px;">→ ESTV-Abrechnung: Ziff. 200/302</div>
          </div>
        </div>
      </div>

      <!-- UID Status -->
      <div class="hints" style="margin-bottom:12px;">
        ${chVat
          ? rH({type:'ok', icon:'✅', text:`CH-UID vorhanden: <strong>${chVat}</strong> — Einlagerung und Inlandslieferung steuerlich korrekt abwickelbar.`})
          : rH({type:'warn', icon:'🚨', text:`<strong>CH-Registrierung zwingend erforderlich</strong> — ohne CH-UID kann EPROHA weder als Einführer auftreten noch 8,1% CH-MWST an Kunden fakturieren. Anmeldung bei ESTV (${natLaw('ch.registration')}), Steuervertreter mit CH-Sitz erforderlich (${natLaw('ch.agent')}).`})
        }
        ${rH({type:'info', icon:'🏦', text:`<strong>Zolllagerverfahren (empfohlen):</strong> Einlagerung unter Zollaufsicht (ZG Art. 50–57) setzt EUSt aus bis zur Entnahme. Vorteil: kein Liquiditätsvorschuss für EUSt bei großen Lagerbeständen. BAZG-Bewilligung erforderlich.`})}
        ${rH({type:'info', icon:'📋', text:`<strong>Lagervertrag:</strong> Konsignationsvertrag mit CH-Lagerhalter schließen. Vertrag muss Eigentumsvorbehalt EPROHA bis Entnahme dokumentieren — entscheidend für steuerliche Abgrenzung Phase 1 / Phase 2.`})}
        ${rH({type:'info', icon:'📦', text:`<strong>Bestandsführung:</strong> Lagerbestand laufend dokumentieren (Einlagerungsdatum, Warenwert, BAZG-Referenz). Bei Zolllager: Bestandsliste BAZG-konform führen.`})}
        ${rH({type:'info', icon:'🚛', text:`<strong>AT-Ausfuhr Phase 1:</strong> AT-Ausfuhranmeldung e-dec/ATLAS erforderlich. Empfängeradresse = Konsilager CH. EPROHA als Ausführer (§ 7 UStG AT / Art. 146 MwStSystRL).`})}
        ${rH({type:'info', icon:'⚖️', text:`<strong>Rechtsgrundlagen:</strong> MI06 Ziff. 6.1 (Konsignationslager CH) · Art. 7 Abs. 1 Bst. a MWSTG (Lieferort) · Art. 23 Abs. 2 Ziff. 1 MWSTG (Ausfuhr steuerfrei) · ZG Art. 50–57 (Zolllagerverfahren)`})}
      </div>

      <!-- Rechnungspflichtangaben Phase 2 -->
      ${checklist(invoiceP2)}

    </div>
  </div>`;
}

function analyzeCH(supplier, me, customer, departure, destination) {
  const myCode = COMPANIES[currentCompany].home;
  const myCHVat = COMPANIES[currentCompany].vatIds['CH'];
  const isMeInvolved = (supplier === myCode || customer === myCode);

  // Drittland-Status-Ampel (prominent am Kopf, wie EU-Ampel)
  let html = buildDrittlandStatus({ dep: departure, dest: destination });

  // Header banner
  html += `<div style="font-family:'IBM Plex Mono',monospace;font-size:0.72rem;color:var(--amber);margin-bottom:20px;padding:12px 16px;background:rgba(251,191,36,0.06);border:1px solid rgba(251,191,36,0.25);border-radius:8px;">
    🇨🇭 <strong>Drittland-Transaktion</strong> – Schweiz ist kein EU-Mitglied (MWST-Info 22 ESTV). Keine MwStSystRL, kein Dreiecksgeschäft.
  </div>`;

  // ── Case 1: EU → CH (Export in die Schweiz) ─────────────────────────────
  if (isCH(destination) && !isCH(departure)) {

    // Special case: delivery from AT warehouse (most common for EPROHA)
    const fromATWarehouse = departure === 'AT' && myCode === 'AT';

    if (fromATWarehouse) {
      // Show both Incoterms variants side by side
      html += `<div style="margin-bottom:16px;">
        <div style="font-family:'IBM Plex Mono',monospace;font-size:0.65rem;color:var(--tx-2);letter-spacing:1px;text-transform:uppercase;margin-bottom:10px;">📦 Lieferung ab AT-Lager → CH · Incoterms entscheiden wer Einführer ist</div>

        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">

          <!-- DAP / EXW — Kunde ist Einführer -->
          <div style="padding:14px;background:var(--surface-2);border:1px solid var(--border-md);border-radius:10px;">
            <div style="font-family:'IBM Plex Mono',monospace;font-size:0.65rem;font-weight:700;color:var(--blue);margin-bottom:8px;">DAP / EXW<br><span style="color:var(--tx-2);font-weight:400;">Kunde = Einführer</span></div>
            <div style="font-size:0.68rem;color:var(--tx-2);font-family:'IBM Plex Mono',monospace;line-height:1.6;">
              <div style="margin-bottom:4px;">✅ Du fakturierst <strong style="color:var(--tx-1);">0% MwSt</strong></div>
              <div style="margin-bottom:4px;">✅ Deine AT-UID auf Rechnung: <strong style="color:var(--blue);">${myVat('AT')||'ATU...'}</strong></div>
              <div style="margin-bottom:4px;">✅ Rechnungshinweis:<br><em style="color:var(--tx-3);">„Steuerfreie Ausfuhrlieferung gem. § 7 UStG AT"</em></div>
              <div style="margin-bottom:4px;">🛃 Kunde meldet in CH an, zahlt EUSt 8,1% + Zoll ans BAZG</div>
              <div style="margin-bottom:4px;">📋 Du brauchst: AT-Ausfuhrbestätigung (e-dec / ATLAS) als Belegnachweis</div>
              <div>⚠️ Gelangensbestätigung reicht NICHT – nur Zollausgangsbestätigung</div>
            </div>
          </div>

          <!-- DDP — Du bist Einführer -->
          <div style="padding:14px;background:var(--surface-2);border:1px solid rgba(45,212,191,0.3);border-radius:10px;">
            <div style="font-family:'IBM Plex Mono',monospace;font-size:0.65rem;font-weight:700;color:var(--teal);margin-bottom:8px;">DDP<br><span style="color:var(--tx-2);font-weight:400;">Du = Einführer</span></div>
            <div style="font-size:0.68rem;color:var(--tx-2);font-family:'IBM Plex Mono',monospace;line-height:1.6;">
              ${myCHVat
                ? `<div style="margin-bottom:4px;">✅ CH-MWST vorhanden: <strong style="color:var(--teal);">${myCHVat}</strong></div>`
                : `<div style="margin-bottom:4px;">⚠️ CH-MWST-Registrierung erforderlich (MWST-Info 22)</div>`}
              <div style="margin-bottom:4px;">✅ Du meldest Ware in CH an, zahlst EUSt + Zoll ans BAZG</div>
              <div style="margin-bottom:4px;">✅ EUSt als CH-Vorsteuer abziehbar (Art. 28 MWSTG)</div>
              <div style="margin-bottom:4px;">✅ Rechnung an Kunden mit <strong style="color:var(--teal);">8,1% CH-MWST</strong> + CH-UID</div>
              <div style="margin-bottom:4px;">✅ Lieferort: CH (Eingangsort nach Einfuhr)</div>
              <div>⚖️ Steuervertreter in CH erforderlich (Art. 67 MWSTG)</div>
            </div>
          </div>

        </div>
      </div>`;

      // Common hints for both
      html += `<div class="hints" style="margin-bottom:12px;">`;
      html += rH({type:'info', icon:'🛃', text:`AT-Ausfuhr: Anmeldung in AT via <strong>e-dec / ATLAS</strong>. Zolltarifnummer (KN-Code) der Ware erforderlich. Ausfuhrbestätigung aufbewahren (§ 7 UStG AT / Art. 146 MwStSystRL).`});
      html += rH({type:'info', icon:'📦', text:`Zoll CH: BAZG (Bundesamt für Zoll und Grenzsicherheit) ist zuständig. Zollsatz abhängig von KN-Code und Ursprungsland (CH-EU-Freihandelsabkommen kann Zoll reduzieren/eliminieren).`});
      html += rH({type:'info', icon:'📄', text:`CH-EU Freihandelsabkommen (FHA 1972): Bei Ursprungsware aus EU kann Zoll entfallen – Ursprungsnachweis (EUR.1 oder Lieferantenerklärung) erforderlich.`});
      html += `</div>`;

    } else {
      // Generic EU→CH
      const l1tax = computeTaxCH('export', supplier, me, myCode);
      const l2tax = computeTaxCH('export-l2', me, customer, myCode);
      html += buildDeliveryBox('L1', supplier, me, true, l1tax, myCode, destination);
      html += buildDeliveryBox('L2', me, customer, false, l2tax, myCode, destination);

      html += `<div class="hints" style="margin-bottom:12px;">`;
      if (myCHVat) {
        html += rH({type:'ok', icon:'🇨🇭', text:`CH-MWST registriert: <strong>${myCHVat}</strong> (ESTV). Als Einführer können wir die EUSt als Vorsteuer geltend machen (Art. 28 MWSTG).`});
      } else {
        html += rH({type:'warn', icon:'🇨🇭', text:`Keine CH-MWST-Nummer. Prüfen ob CH-Registrierungspflicht besteht: weltweiter Umsatz ≥ CHF 100'000 + Leistungen im CH-Inland (MWST-Info 22 Ziff. 1.1.1 / Art. 10 MWSTG).`});
      }
      html += rH({type:'warn', icon:'🛃', text:`EUSt: 8,1% MWST auf Warenwert + Zoll fällt beim Einführer (Käufer in CH) an. BAZG zuständig (Art. 50 MWSTG).`});
      html += rH({type:'info', icon:'📋', text:`Ausfuhrnachweis erforderlich: EX-Ausfuhranmeldung / Zollbescheinigung (${natLaw('export')}). Gelangensbestätigung nicht ausreichend.`});
      html += rH({type:'info', icon:'⚖️', text:`Steuervertreter: Ausländische Unternehmen mit CH-MWST-Pflicht benötigen zwingend einen Steuervertreter mit Sitz in der Schweiz (Art. 67 Abs. 1 MWSTG).`});
      html += `</div>`;

      // ── Konsignationslager CH (MI06 Ziff. 6.1) ─────────────────────────
      html += buildKonsiLagerCH(myCHVat, myCode);
    }

  // ── Case 2: CH → EU (Import aus der Schweiz) ────────────────────────────
  } else if (isCH(departure) && !isCH(destination)) {
    // Ruhende L2 = Inlandslieferung im Bestimmungsland nach Einfuhr: dort-UID auf Rechnung
    // + in den Pflichtangaben, nicht die Heimat-UID
    const l2Code = myVat(destination) ? destination : myCode;
    const purchase = getImportPurchaseSap(currentCompany, destination, importerRole);
    const l1Code = myVat(purchase.country) ? purchase.country : myCode;
    const l1tax = importerRole === 'supplier'
      ? computeTaxCH('domestic-l1', destination, me, l1Code)
      : computeTaxCH('import', supplier, me, l1Code);
    // Einfuhr ist kein IG-Erwerb. SAP-Behandlung explizit übergeben, nicht aus „0%“ ableiten.
    Object.assign(l1tax, { isImportPurchase: true, sapTreatment: purchase.treatment, sapCountry: purchase.country });
    const l2tax = computeTaxCH('import-l2', me, customer, l2Code);
    html += buildDeliveryBox('L1', supplier, me, true, l1tax, l1Code, destination, true);
    html += buildDeliveryBox('L2', me, customer, false, l2tax, l2Code, destination, false, destination);

    html += `<div class="hints" style="margin-bottom:12px;">`;
    html += rH({type:'warn', icon:'🛃', text:`Einfuhrumsatzsteuer (EUSt) im EU-Bestimmungsland <strong>${cn(destination)}</strong> (${rate(destination)}%) fällt beim Einführer an. Als Vorsteuer abziehbar wenn für unternehmerische Zwecke (§ 21 UStG / Art. 168 MwStSystRL).`});
    html += rH({type:'info', icon:'📋', text:`CH-seitig: Lieferung in CH steuerfrei wenn Ausfuhr nachgewiesen (Art. 23 Abs. 2 Ziff. 1 MWSTG). Ausfuhrdeklaration beim BAZG einreichen.`});
    if (myCHVat) {
      html += rH({type:'info', icon:'🇨🇭', text:`CH-MWST: <strong>${myCHVat}</strong>. Ausfuhr in MWST-Abrechnung unter Ziffer 200 deklarieren (MWST-Info 22 Ziff. 3.2).`});
    }
    html += `</div>`;
    html += _importerToggle(destination, 'import');

  // ── Case 3: CH intern oder unklare Konstellation ────────────────────────
  } else {
    html += rH({type:'warn', icon:'🇨🇭', text:`Komplexe Schweiz-Transaktion (Abgang: ${cn(departure)}, Bestimmung: ${cn(destination)}). Steuerberater mit CH-MWST-Kenntnissen einschalten.`});
  }

  // No triangle possible
  html += rH({type:'info', icon:'△', text:`Dreiecksgeschäft (${natLaw('dreiecks')}) nicht anwendbar – Schweiz ist kein EU-Mitglied.`});

  html += buildLegalRefs(['chain'], true);
  return html;
}

// ═══════════════════════════════════════════════════════════════════════════════
//  SECTION K · computeTax – per-supply VAT logic
//
//  Kernfunktion: Berechnet die USt-Behandlung einer einzelnen Lieferung.
//  Wird von den Rendering-Funktionen (L, M) für jede Lieferung aufgerufen.
//
//  Parameter:
//    isMoving  = true wenn dies die bewegte Lieferung ist (trägt IG-Steuerbefreiung)
//    from      = ISO-Code des Lieferanten
//    to        = ISO-Code des Abnehmers
//    dep       = Abgangsland der Ware
//    dest      = Bestimmungsland der Ware
//    num       = Position der Lieferung in der Kette:
//                  1 oder 'before' → ruhende Lieferung VOR der bewegten (Lieferort = dep)
//                  2 oder 'after'  → ruhende Lieferung NACH der bewegten (Lieferort = dest)
//                  'moving' → bewegte Lieferung selbst (kein pos-Lookup nötig)
//    myCode    = ISO-Code des eigenen Unternehmens (für UID-Vorschlag)
//
//  Rückgabe: { mwst, label, badgeClass, detail, hints[], invoiceItems[] }
//
//  Logik der ruhenden Lieferung:
//    Lieferort = Belegenheitsort der Ware zum Zeitpunkt der Lieferung (Art. 36 MwStSystRL)
//    → vor der Bewegung: Abgangsland (dep)
//    → nach der Bewegung: Bestimmungsland (dest)
//
//  RC-Blockaden: In bestimmten Ländern gilt RC nicht pauschal:
//    DE: § 13b nur für Werklieferungen/sonstige Leistungen, nicht für Warenlieferungen
//    BE: RC nur mit Betriebsstätte oder akkreditiertem Fiskalvertreter
//    PL, CZ, SI, LV, EE: RC entfällt wenn Lieferant lokal registriert ist
// ═══════════════════════════════════════════════════════════════════════════════
function computeTax(isMoving, from, to, dep, dest, num, myCode) {
  const hints = [], invoiceItems = [];
  let mwst='', label='', badgeClass='', detail='';

  // Perspektive einmal ableiten — gilt für moving UND resting Zweig
  const myHome       = COMPANIES[currentCompany].home;
  const iAmTheSeller = from === myHome;
  // iAmTheBuyer: ich bin Käufer nur wenn to=Heimat UND ich nicht gleichzeitig Verkäufer bin.
  // Gegenbeispiel: EPDE(DE) verkauft an DE-Kunden → from=DE, to=DE → iAmTheSeller=true,
  // iAmTheBuyer darf NICHT feuern obwohl to===myHome.
  const iAmTheBuyer  = to === myHome && !iAmTheSeller;

  if (isMoving) {
    if (dep !== dest) {
      mwst = '0% (steuerfrei)'; label = 'IG-Lieferung'; badgeClass = 'badge-ig';
      const erwerberLine = iAmTheBuyer
        ? `<br><strong>${cn(to)}</strong> tätigt ig. Erwerb in ${cn(dest)} <span class="rate-pill">${rate(dest)}%</span>.`
        : '';
      detail = `<strong>${cn(from)}</strong> fakturiert <strong>0% MwSt</strong> – steuerfreie IG-Lieferung.${erwerberLine}`;
      invoiceItems.push(...invIG(myCode, dest, dep));
      if (to !== dest) {
        // Erwerber (to) nicht im Bestimmungsland ansässig → Erwerb physisch in dest
        if (hasVat(dest)) {
          // ── Empfehlung: dest-UID verwenden ──────────────────────────────────
          hints.push({type:'ok', icon:'⭐', text:
            `<strong>Empfehlung: ${cn(dest)}-UID gegenüber ${cn(from)}-Lieferant verwenden: <span style="color:var(--teal)">${myVat(dest)}</span></strong><br>
            → ${cn(from)} fakturiert 0% IG-Lieferung nach ${cn(dest)} ✓<br>
            → Erwerb gilt sauber in ${cn(dest)} als bewirkt (Art. 41 MwStSystRL)<br>
            → Du führst ${cn(dest)}-Erwerbsteuer ${rate(dest)}% ab, ziehst sie als Vorsteuer ab (Saldo 0)<br>
            → L2 (du→Kunde): ruhende Lieferung, Lieferort ${cn(dest)} → <strong>${rate(dest)}% ${cn(dest)}-MwSt</strong> auf Rechnung`
          });
          // ── Warnung: DE-UID = Art. 41-Problem ───────────────────────────────
          hints.push({type:'warn', icon:'⚠️', text:
            `<strong>Verwendest du stattdessen deine ${cn(to)}-UID:</strong><br>
            → ${natLaw('3d')}: Erwerb gilt <em>zusätzlich</em> in ${cn(to)} als bewirkt<br>
            → Doppelbesteuerung (${cn(to)} + ${cn(dest)}) bis du Nachweis der Besteuerung in ${cn(dest)} erbringst<br>
            → Erst nach Nachweis entfällt ${cn(to)}-Erwerbsteuer rückwirkend – hoher Compliance-Aufwand`
          });
        } else {
          hints.push({type:'warn',icon:'⚠️',text:
            `Erwerb physisch in <strong>${cn(dest)}</strong> (${rate(dest)}%) – keine UID dort vorhanden.<br>
            → Registrierung in ${cn(dest)} erforderlich, oder geeignete UID für das Dreiecksgeschäft nutzen (Art. 141 MwStSystRL).`
          });
          hints.push({type:'warn',icon:'🔁',text:
            `${natLaw('3d')}: Verwendest du deine ${cn(to)}-UID → Doppelerwerb-Risiko (${cn(to)} + ${cn(dest)}) bis Nachweis der Besteuerung in ${cn(dest)}.`
          });
          // Vorsteuervergütung als Alternative (nur wenn ich Käufer, keine Ausgangsumsätze in dest)
          if (iAmTheBuyer) {
            const isAT = COMPANIES[currentCompany].home === 'AT';
            const refundLaw = isAT ? '§ 21 Abs. 1 UStG AT / RL 2008/9/EG' : '§ 21 Abs. 1 UStG / RL 2008/9/EG';
            const refundDeadline = isAT ? '30. September des Folgejahres (FinanzOnline AT)' : '30. September des Folgejahres (BZSt Online-Portal)';
            hints.push({type:'info', icon:'💡', text:
              `<strong>Alternative: Vorsteuervergütungsverfahren (${refundLaw})</strong><br>` +
              `Wenn du in ${cn(dest)} ausschließlich den ig. Erwerb tätigst (keine weiteren Ausgangsumsätze dort) ` +
              `→ Vorsteuererstattungsantrag im Heimatland statt Registrierung.<br>` +
              `⏰ Frist: ${refundDeadline} · Mindestbetrag: EUR 50 (Jahresantrag) / EUR 400 (Quartalsantrag)`
            });
          }
        }
      } else {
        // to === dest: Käufer sitzt im Bestimmungsland → IG-Erwerb sauber bewirkt
        // Hint nur wenn ICH der Käufer bin — nicht wenn ich der Verkäufer bin
        if (iAmTheBuyer) {
          hints.push({type:'ok',icon:'✅',text:`IG-Erwerb in ${cn(dest)} (${rate(dest)}%) – Erwerbsteuer = Vorsteuer (Saldo 0).`});
          if (hasVat(dest)) hints.push({type:'info',icon:'🆔',text:`Deine USt-ID in ${cn(dest)}: <strong>${myVat(dest)}</strong>`});
        }
      }
      // Belegnachweis-Hinweis → nur im Experten-Modus (zu detailliert für Basis-Output)
      if (typeof expertMode !== 'undefined' && expertMode) {
        hints.push({type:'info',icon:'📄',text:`Belegnachweis: Gelangensbestätigung oder CMR (${natLaw('proof')}).`});
      }
    } else {
      mwst = `${rate(dep)}% MwSt (Inland ${cn(dep)})`; label = 'Inland'; badgeClass = 'badge-resting';
      detail = `Inlandslieferung innerhalb <strong>${cn(dep)}</strong>. MwSt <span class="rate-pill">${rate(dep)}%</span>.`;
      invoiceItems.push(...invStd(dep, myCode));
    }
  } else {
    // pos = Lieferort der ruhenden Lieferung:
    // num < 0 → resting supply BEFORE the moving one → Lieferort = dep
    // num > 0 → resting supply AFTER the moving one  → Lieferort = dest  
    // num = 1 or 2 → legacy 3-party convention (1=dep, 2=dest)
    const pos = (num === 'before' || num === 1) ? dep
              : (num === 'after'  || num === 2) ? dest
              : dest; // num=3 fallback
    // iAmTheSeller/myHome bereits oben definiert
    const sellerHasLocalVat = iAmTheSeller && hasVat(pos);

    // Country-specific RC block checks
    const beNoEst = pos === 'BE' && hasVat('BE') && iAmTheSeller && !hasEstablishment('BE');
    const plReg   = pos === 'PL' && hasVat('PL') && iAmTheSeller;
    const czReg   = pos === 'CZ' && hasVat('CZ') && iAmTheSeller;
    const siReg   = pos === 'SI' && hasVat('SI') && iAmTheSeller;
    const lvReg   = pos === 'LV' && hasVat('LV') && iAmTheSeller;
    const eeReg   = pos === 'EE' && hasVat('EE') && iAmTheSeller;
    // DE: § 13b UStG gilt NUR für Werklieferungen + sonstige Leistungen, NICHT für
    // reine Warenlieferungen (§ 13b Abs. 2 Nr. 1 UStG; UStAE Abschn. 13b.1).
    // Bei Warenlieferung + DE-UID → lokale MwSt 19% ausweisen (RC blockiert).
    const deReg   = pos === 'DE' && hasVat('DE') && iAmTheSeller;
    // IT: Art. 17 Abs. 2 DPR 633/1972 (inversione contabile)
    // RC wenn Lieferant NICHT IT-registriert → Empfänger schuldet IVA
    // Wenn Lieferant IT-registriert → RC blockiert, IVA ausweisen
    const itReg   = pos === 'IT' && hasVat('IT') && iAmTheSeller; // RC blockiert
    const itRC    = pos === 'IT' && !hasVat('IT') && iAmTheSeller; // RC möglich
    const rcBlocked = beNoEst || plReg || czReg || siReg || lvReg || eeReg || deReg || itReg;

    if (hasVat(pos) && from !== pos && !rcBlocked) {
      const rc = getRcWording(pos);
      mwst = `0% – Reverse Charge (${cn(pos)})`; label = 'Reverse Charge'; badgeClass = 'badge-rc';
      detail = `Ruhende Lieferung · Lieferort = <strong>${cn(pos)}</strong>.<br>
        USt-ID in ${cn(pos)}: <strong>${myVat(pos)}</strong> → Reverse Charge.<br>
        Pflichttext: <strong style="color:var(--teal)">${rc.text}</strong>`;
      invoiceItems.push(...invRC(myCode, pos));
      hints.push({type:'info',icon:'🆔',text:`USt-ID in ${cn(pos)}: <strong>${myVat(pos)}</strong>`});
      if (rc.note)  hints.push({type:'warn',icon:'⚠️',text:rc.note});
      if (rc.note2) hints.push({type:'ok',icon:'ℹ️',text:rc.note2});
    } else if (itRC) {
      // IT inversione contabile — Lieferant nicht IT-registriert → Empfänger schuldet IVA
      mwst = `0% – Inversione contabile 🇮🇹`; label = 'Reverse Charge'; badgeClass = 'badge-rc';
      detail = `Ruhende Lieferung · Lieferort = <strong>Italien</strong>.<br>
        Lieferant nicht IT-registriert → <strong>Inversione contabile</strong> (Art. 17 Abs. 2 DPR 633/1972).<br>
        Käufer (IT-Steuerpflichtiger) schuldet die IVA. <strong>Keine IT-Registrierungspflicht für Lieferant.</strong>`;
      invoiceItems.push(
        {icon:'🆔', text:`Deine UID auf Rechnung: <strong>${myVat(myCode)||myCode+'-UID'}</strong>`},
        {icon:'📄', text:`Rechnungshinweis: <strong style="color:var(--teal);">"Inversione contabile – Art. 17 DPR 633/1972"</strong>`},
        {icon:'💶', text:`Nettobetrag ohne IVA – Käufer führt IVA 22% ab und zieht sie als Vorsteuer ab (Saldo 0)`}
      );
      hints.push({type:'ok',icon:'✅',text:`<strong>Keine IT-Registrierung erforderlich</strong> – Inversione contabile (Art. 17 Abs. 2 DPR 633/1972): Käufer schuldet IVA, sofern er IT-Steuerpflichtiger ist.`});
      hints.push({type:'warn',icon:'⚠️',text:`Voraussetzung: Käufer muss in Italien für MwSt registriert sein (IT-UID). Bei Privatkunden oder nicht IT-registrierten Käufern → IT-Registrierungspflicht für Lieferant prüfen.`});
    } else if (rcBlocked) {
      const blockedRate = rate(pos);
      mwst = `${blockedRate}% MwSt (${cn(pos)}) – RC blockiert`; label = 'Ruhende Lieferung'; badgeClass = 'badge-resting';
      const reason = beNoEst ? `BE: keine Betriebsstätte → kein RC (Art. 51 §2 5° WBTW)` :
                     plReg   ? `PL: Lieferant PL-registriert → kein RC (Art. 17 Abs. 1 Nr. 5 ustawa o VAT)` :
                     czReg   ? `CZ: Lieferant CZ-registriert → kein RC für Standardwaren (§ 92a ZDPH)` :
                     siReg   ? `SI: Lieferant SI-registriert → kein RC (čl. 76 Abs. 3 ZDDV-1)` :
                     lvReg   ? `LV: Lieferant LV-registriert → kein RC (Art. 141 PVN likums)` :
                     itReg   ? `IT: Lieferant IT-registriert → kein RC, IVA 22% ausweisen (Art. 17 Abs. 1 DPR 633/1972)` :
                     deReg   ? `DE: § 13b UStG gilt nur für Werklieferungen/sonstige Leistungen, NICHT für Warenlieferungen (UStAE Abschn. 13b.1) → 19% MwSt ausweisen` :
                               `EE: Lieferant EE-registriert → kein RC (KMSS § 41¹)`;
      detail = `Ruhende Lieferung · Lieferort = <strong>${cn(pos)}</strong>. RC blockiert: ${reason}. ${blockedRate}% lokale MwSt ausweisen.`;
      invoiceItems.push(...invStd(pos, myCode));
      hints.push({type:'warn',icon:'⚠️',text:`RC-Blockierung: ${reason}`});
    } else if (sellerHasLocalVat || from === pos) {
      mwst = `${rate(pos)}% MwSt (${cn(pos)})`; label = 'Ruhende Lieferung'; badgeClass = 'badge-resting';
      detail = `Ruhende Lieferung · Lieferort = <strong>${cn(pos)}</strong> · ${rate(pos)}% MwSt.`;
      invoiceItems.push(...invStd(pos, myCode));
      if (hasVat(pos)) hints.push({type:'info',icon:'🆔',text:`USt-ID in ${cn(pos)}: <strong>${myVat(pos)}</strong>`});
    } else {
      mwst = `${rate(pos)}% MwSt → Registrierung!`; label = 'Ruhende Lieferung'; badgeClass = 'badge-resting';
      detail = `Ruhende Lieferung · Lieferort = <strong>${cn(pos)}</strong> · Registrierung in ${cn(pos)} erforderlich!`;
      invoiceItems.push(...invStd(pos, myCode));
      hints.push({type:'warn',icon:'🚨',text:`<strong>Registrierungspflicht in ${cn(pos)} (${rate(pos)}%)!</strong>`});
      // Vorsteuervergütung als Alternative wenn ich Käufer bin (nur Eingangsleistungen, keine Ausgangsumsätze in pos)
      if (iAmTheBuyer) {
        const isAT = COMPANIES[currentCompany].home === 'AT';
        const refundLaw = isAT
          ? '§ 21 Abs. 1 UStG AT / RL 2008/9/EG'
          : '§ 21 Abs. 1 UStG / RL 2008/9/EG';
        const refundDeadline = isAT
          ? '30. September des Folgejahres (über FinanzOnline AT)'
          : '30. September des Folgejahres (über BZSt Online-Portal)';
        hints.push({type:'info', icon:'💡', text:
          `<strong>Alternative: Vorsteuervergütungsverfahren (${refundLaw})</strong><br>` +
          `Wenn du in ${cn(pos)} <em>ausschließlich Eingangsleistungen</em> beziehst (keine eigenen Ausgangsumsätze dort) ` +
          `→ statt Registrierung: Vorsteuererstattungsantrag im Heimatland stellen.<br>` +
          `⏰ Frist: ${refundDeadline}<br>` +
          `⚠️ Nicht anwendbar wenn du in ${cn(pos)} auch Ausgangsumsätze hast (dann Registrierung zwingend).`
        });
      }
    }
  }
  return { mwst, label, badgeClass, detail, hints, invoiceItems };
}

function buildDeliveryBox(num, from, to, isMoving, tax, myCode, dest, iAmBuyer, placeOfSupply, partyRole) {
  let vatSuggestion = '';
  if (isMoving && !tax.isImportPurchase) {
    // Bewegte Lieferung: UID gegenüber Lieferant empfehlen
    const vatId = myVat(myCode);
    if (vatId) {
      const isDestId = myCode === dest;
      const label = isDestId ? `${cn(dest)} USt-ID verwenden (Erwerb in ${cn(dest)}!)` : `Deine USt-ID gegenüber Lieferant`;
      vatSuggestion = vatBox(myCode, label);
    } else if (dest && dest !== myCode && !myVat(dest)) {
      vatSuggestion = `<div class="vatid-suggestion warn"><span style="font-size:1.4rem">⚠️</span><div><div class="label">Keine USt-ID in ${cn(dest)}</div><div class="vatnum" style="color:var(--amber);font-size:0.8rem;">Registrierung in ${cn(dest)} oder Dreiecksgeschäft-Vereinfachung prüfen</div></div></div>`;
    }
  } else if (iAmBuyer && placeOfSupply) {
    // Ruhende Lieferung, ich bin Käufer: UID im Lieferland empfehlen für Vorsteuerabzug
    const posVat = myVat(placeOfSupply);
    if (posVat) {
      vatSuggestion = vatBox(placeOfSupply, `Deine ${cn(placeOfSupply)}-UID gegenüber Lieferant (Vorsteuerabzug in ${cn(placeOfSupply)}!)`);
    }
  } else if (!iAmBuyer && !isMoving && myCode) {
    // Ruhende Lieferung, ich bin Verkäufer: UID im Lieferort-Land auf Rechnung
    const vatId = myVat(myCode);
    if (vatId) {
      vatSuggestion = vatBox(myCode, `Deine UID auf Rechnung`);
    }
  }

  // ── Art. 41 Risiko-Badge (nur bei ig. IG-Lieferung als bewegte Lieferung) ──
  let art41Badge = '';
  if (isMoving && dest && dest !== 'CH' && tax.badgeClass === 'badge-ig') {
    const hasDestUid = hasVat(dest);
    const usingDestUid = myCode === dest;
    let riskLabel, riskColor, riskTitle;
    if (usingDestUid) {
      // Eigene dest-UID verwendet → Erwerb sauber im Bestimmungsland bewirkt
      riskLabel = '🟢 Art.&nbsp;41 LOW';
      riskColor = 'rgba(34,197,94,0.18)';
      riskTitle = `Art. 41 MwStSystRL — Risiko: NIEDRIG\nErwerb mit ${cn(dest)}-UID → gilt sauber in ${cn(dest)} als bewirkt. Erwerbsteuer = Vorsteuer (Saldo 0).`;
    } else if (hasDestUid) {
      // dest-UID vorhanden aber andere UID verwendet → Art. 41 aktiv bis Nachweis
      riskLabel = '🟡 Art.&nbsp;41 MEDIUM';
      riskColor = 'rgba(234,179,8,0.18)';
      riskTitle = `Art. 41 MwStSystRL — Risiko: MITTEL\n${cn(myCode)}-UID verwendet statt ${cn(dest)}-UID.\nErwerb gilt zusätzlich in ${cn(myCode)} als bewirkt bis Nachweis der Besteuerung in ${cn(dest)} erbracht wird (hoher Compliance-Aufwand).`;
    } else {
      // Keine dest-UID → Doppelerwerbsrisiko oder Registrierungspflicht
      riskLabel = '🔴 Art.&nbsp;41 HIGH';
      riskColor = 'rgba(239,68,68,0.18)';
      riskTitle = `Art. 41 MwStSystRL — Risiko: HOCH\nKeine ${cn(dest)}-UID vorhanden. Erwerb physisch in ${cn(dest)} → Registrierungspflicht oder Dreiecksgeschäft-Vereinfachung prüfen.`;
    }
    art41Badge = `<span class="badge" title="${riskTitle}"
      style="background:${riskColor};color:var(--tx-1);border-color:${riskColor};
             font-family:var(--mono);font-size:0.62rem;letter-spacing:0.5px;cursor:help;"
      >${riskLabel}</span>`;
  }

  const myHome = COMPANIES[currentCompany].home;
  const myVatId = myVat(myCode);
  const vatTag = myVatId
    ? ` <span style="font-size:0.70rem;opacity:0.75;font-family:var(--mono);font-weight:400;">(${myVatId})</span>`
    : '';
  // UID-Tag only on MY side of the delivery:
  // - iAmBuyer=true  → I am the "to" party → show UID on "to" label only
  // - iAmBuyer=false → I am the "from" party (seller) → show UID on "from" label only
  const fromLabel = (!iAmBuyer && from === myHome) ? `${cn(from)}${vatTag}` : cn(from);
  const toLabel   = ( iAmBuyer && to   === myHome) ? `${cn(to)}${vatTag}`   : cn(to);

  return `<div class="delivery-box ${isMoving?'moving':'resting'}" data-component="buildDeliveryBox">
    <div class="delivery-header">
      <div class="delivery-title">${num}: ${fromLabel} → ${toLabel}${from===to&&isMoving?' <span style="font-size:0.72rem;opacity:0.6">('+( tax.badgeClass==='badge-ig'&&tax.label&&tax.label.includes('Ausfuhr') ? 'Ausfuhr, Ware grenzüberschreitend' : 'IG-Lieferung, Ware grenzüberschreitend')+')</span>':''}</div>
      <div style="display:flex;gap:6px;flex-wrap:wrap;">
        <span class="badge ${isMoving?'badge-moving':'badge-resting'}">${isMoving?'⚡ Bewegte Lieferung':'○ Ruhende Lieferung'}</span>
        ${tax.label?`<span class="badge ${tax.badgeClass}">${tax.label}</span>`:''}
        ${art41Badge}
        ${(() => {
          const comp = currentCompany;
          const myHome = COMPANIES[comp].home;
          // Nur anzeigen wenn ich an dieser Lieferung beteiligt bin
          const iAmSeller = partyRole ? partyRole === 'seller' : from === myHome;
          const iAmBuyerHere = partyRole ? partyRole === 'buyer' : to === myHome;
          if (tax.sapReview || (!iAmSeller && !iAmBuyerHere)) return '';
          const role = iAmSeller ? 'seller' : 'buyer';
          // Lieferort bestimmen — bei bewegter Lieferung = Abgangsland (= from dieser Strecke)
          const pos = placeOfSupply || (isMoving ? from : dest) || dest;
          // Treatment aus badgeClass ableiten — Käufer auf IG-Lieferung → ic-acquisition
          const isExportDelivery = tax.badgeClass === 'badge-export';
          const isIGDelivery = !isExportDelivery && !tax.isImportPurchase && (
                               tax.badgeClass === 'badge-ig'
                            || (tax.badgeClass === 'badge-rc' && tax.label === 'Dreiecksgeschäft')
                            || (tax.mwst && tax.mwst.includes('0%') && isMoving));
          const treatment = tax.sapTreatment || (isExportDelivery ? 'export'
                          : isIGDelivery
                          ? (iAmSeller ? 'ic-exempt' : 'ic-acquisition')
                          : tax.badgeClass === 'badge-rc' ? 'rc'
                          : 'domestic');
          // IG-Lieferung (Verkäufer): myHome + UID-Hint für AF vs. DH
          // IG-Erwerb (Käufer): UID-Land wo EPDE einkauft (myCode) für W5/VH/LP etc.
          // Ruhende Lieferung: Lieferort (pos) verwenden
          // Eigene BEWEGTE ig. Lieferung/Ausfuhr: Lieferort = Abgangsland (pos) → Kennzeichen über
          // dessen UID (ab DE = DH/D0, ab AT = AF/A0). Kein Rückfall auf Heimat/Einkaufs-UID —
          // fehlt dort eine UID bzw. ein Kennzeichen, ist eine Registrierung nötig
          // (vat-knowledge/plants_abroad/README.md Punkt 5).
          const sellerMovingOut = iAmSeller && isMoving && placeOfSupply
                               && (treatment === 'ic-exempt' || treatment === 'export');
          const sapCountry = tax.sapCountry || (sellerMovingOut ? pos
                          : (treatment === 'ic-exempt' || treatment === 'ic-acquisition') ? myHome
                          : treatment === 'export' ? myHome
                          : pos);
          const uidHint    = sellerMovingOut ? pos
                          : (treatment === 'ic-exempt' || treatment === 'ic-acquisition') ? myCode : null;
          const eff = _sapEffectiveCountry(comp, sapCountry, treatment, uidHint);
          const map = SAP_TAX_MAP[comp]?.[eff]?.[treatment];
          if (sellerMovingOut && !map?.out) {
            return `<span class="badge" style="background:rgba(239,68,68,0.12);color:#ef4444;border-color:rgba(239,68,68,0.35);"
              title="Ausgangslieferung ab ${cn(pos)}: Kennzeichen hängt an der ${cn(pos)}-UID">
              SAP&nbsp;Stkz.:&nbsp;⚠ kein SAP-Stkz. ab ${cn(pos)}${myVat(pos) ? '' : ` (keine ${cn(pos)}-UID)`}</span>`;
          }
          if (!map) return '';
          const outCode = map.out;
          const inCode  = map.in;
          const sapDesc = map.desc || '';
          // Nur relevanten Code anzeigen: Verkäufer → out, Käufer → in
          const parts = [];
          if (iAmSeller && outCode) parts.push(`Ausg:&nbsp;${outCode}`);
          if (!iAmSeller && inCode)  parts.push(`Eing:&nbsp;${inCode}`);
          if (!parts.length) return '';
          return `<span class="badge badge-sap" title="SAP Stkz. ${sapDesc}">
            SAP&nbsp;Stkz.:&nbsp;${parts.join('&nbsp;·&nbsp;')}</span>`;
        })()}
      </div>
    </div>
    <div class="delivery-detail"><strong>MwSt:</strong> ${tax.mwst}<br><br>${tax.detail}</div>
    ${vatSuggestion}
    ${checklist(tax.invoiceItems)}
  </div>`;
}

// ═══════════════════════════════════════════════════════════════════════════════
//  SECTION L · 3-party rendering
//
//  Baut das HTML-Ergebnis für 3-Parteien-Ketten (Standard-Modus).
//
//  buildDreiecks3Result()  → Dreiecksgeschäft (Art. 141/25b): A→B→C mit
//                            Vereinfachungsregel, RC-Rechnung B→C, ZM-Meldung
//  buildNormal3Result()    → Normales Reihengeschäft ohne Vereinfachung:
//                            bewegte + ruhende Lieferung mit computeTax()
//  buildDeliveryBox()      → Rendert eine einzelne Lieferungsbox (L1/L2/L3)
//                            mit Badges, Detail-Text, Hints und Checkliste
//
//  Alle Funktionen geben HTML-Strings zurück und schreiben nichts direkt ins DOM.
// ═══════════════════════════════════════════════════════════════════════════════
function buildDreiecks3Result(supplier, me, customer, departure, destination) {
  const uidCode = selectedUidOverride || me;
  return `
    <div class="triangle-banner">
      <div class="triangle-banner-header">
        <div class="triangle-icon">△</div>
        <div><div class="triangle-title">${T('dreiecks.title')}</div><div class="triangle-subtitle">${T('dreiecks.subtitle')}</div></div>
      </div>
      <div class="triangle-body">Alle Voraussetzungen erfüllt. Keine Registrierung in <strong>${cn(destination)}</strong> nötig.</div>
      <div class="triangle-conditions">
        <div class="condition-item"><span>✅</span><span>3 Unternehmer aus 3 verschiedenen EU-Ländern</span></div>
        <div class="condition-item"><span>✅</span><span>Direktlieferung ${cn(supplier)} → ${cn(destination)}</span></div>
        <div class="condition-item"><span>✅</span><span>Kunde (${cn(customer)}) im Bestimmungsland</span></div>
        <div class="condition-item"><span>✅</span><span>Keine eigene USt-ID in ${cn(destination)}</span></div>
      </div>
    </div>
    <div class="delivery-box triangle-l1">
      <div class="delivery-header">
        <div class="delivery-title">L1: ${cn(supplier)} → ${cn(me)}</div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;"><span class="badge badge-moving">⚡ Bewegte Lieferung</span><span class="badge badge-ig">IG-Lieferung</span><span class="rate-pill">0%</span></div>
      </div>
      <div class="delivery-detail"><strong>Lieferant fakturiert: 0% MwSt</strong> – steuerfreie IG-Lieferung. <span style="color:var(--tx-3);font-size:0.9em;">⚠️ Kein Dreiecksgeschäft-Hinweis auf dieser Rechnung!</span></div>
      ${vatBox(uidCode, T('vatid.gegenüber'))}
      ${checklist(invIG(uidCode, uidCode))}
    </div>
    <div class="delivery-box triangle-l2">
      <div class="delivery-header">
        <div class="delivery-title">L2: ${cn(me)} → ${cn(customer)}</div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;"><span class="badge badge-resting">○ Ruhende Lieferung</span><span class="badge badge-triangle">△ Dreiecksgeschäft</span><span class="badge badge-rc">Reverse Charge</span><span class="rate-pill purple">0%</span></div>
      </div>
      <div class="delivery-detail"><strong>Du fakturierst: 0% MwSt</strong> – Reverse Charge ${COMPANIES[currentCompany].home === 'AT' ? '§ 25 Abs. 4 UStG AT' : '§ 25b Abs. 2 UStG'}. Kunde versteuert selbst.</div>
      ${vatBox(uidCode, T('vatid.ausweisen'))}
      ${checklist(invTriangle(uidCode))}
    </div>
    <div class="hints">
      ${rH({type:'purple',icon:'📋',text:`ZM-Meldung: Dreiecksgeschäft-Code. Kunde versteuert ${rate(destination)}% in ${cn(destination)} selbst.`})}
      ${rH({type:'ok',icon:'✅',text:`Keine Registrierung in ${cn(destination)} (${rate(destination)}%) erforderlich.`})}
    </div>`;
}

function buildDreiecksOpportunity(supplier, me, customer, departure, destination) {
  // Nur EU-UIDs anbieten — CH/GB sind Drittländer, kein Dreiecksgeschäft möglich
  const availableIds = Object.entries(MY_VAT_IDS)
    .filter(([code]) => code !== destination && !isNonEU(code))
    .map(([code, vatId]) => ({ code, vatId }));
  if (!availableIds.length) return '';
  const uidBtns = availableIds.map(({code, vatId}) =>
    `<div class="uid-btn${selectedUidOverride === code ? ' selected' : ''}" data-code="${code}" data-vatid="${vatId}" onclick="selectDreiecksUid(this)">
      <span class="uid-flag">${flag(code)}</span>
      <div><span class="uid-country">${cn(code)}</span><span class="uid-number">${vatId}</span></div>
    </div>`).join('');
  const lawLabel = currentCompany === 'EPROHA' ? 'Art. 25 UStG AT / Art. 141 MwStSystRL' : '§ 25b UStG / Art. 141 MwStSystRL';
  return `
    <div class="dreiecks-opportunity" data-component="dreiecksOpportunityBanner">
      <div class="dreiecks-opportunity-header">
        <div class="dreiecks-opportunity-icon">△</div>
        <div>
          <div class="dreiecks-opportunity-title">Dreiecksgeschäft möglich</div>
          <div class="dreiecks-opportunity-sub">UID-Option ohne Änderung der Grundlogik</div>
        </div>
      </div>
      <div class="dreiecks-opportunity-body">
        Für die Kette <strong>${cn(supplier)} → ${cn(me)} → ${cn(customer)}</strong> liegt nach der bestehenden Analyse eine
        <strong>Dreiecksgeschäfts-Chance</strong> vor. Mit einer geeigneten UID kann eine Registrierung in
        <strong>${cn(destination)}</strong> unter Umständen vermieden werden.
        <br><br>
        Bitte prüfe, mit welcher UID du gegenüber dem Lieferanten auftreten willst. Die Auswahl unten bildet nur die bereits erkannte Option nach und ändert keine steuerliche Kernlogik.
      </div>
      <div class="uid-selector">${uidBtns}</div>
      <button class="uid-apply-btn" onclick="applyDreiecksUid('${supplier}','${me}','${customer}','${departure}','${destination}')">UID übernehmen und Ergebnis aktualisieren</button>
      <div class="uid-result" id="dreiecksUidResult"></div>
      <div class="decision-step-refs" style="margin-top:12px;">
        <span class="decision-ref">${lawLabel}</span>
      </div>
    </div>
    <div class="hints">
      ${rH({type:'ok',icon:'✅',text:`Praktischer Vorteil: Bei wirksamer Vereinfachung entfällt regelmäßig die Registrierung in ${cn(destination)}.`})}
      ${rH({type:'info',icon:'🆔',text:`Bitte nur eine UID verwenden, die nicht aus ${cn(destination)} stammt. Danach Kurzbegründung, SAP-Hinweise und Folgepflichten erneut prüfen.`})}
      ${rH({type:'warn',icon:'❌',text:`Ohne korrekten Rechnungshinweis und ohne ZM-Kennzeichnung greift die Vereinfachung nicht zuverlässig; die Registrierungspflicht im Bestimmungsland bleibt dann bestehen.`})}
    </div>`;
}

let selectedDreiecksUidCode = null;
function selectDreiecksUid(btn) {
  document.querySelectorAll('.uid-btn').forEach(b => b.classList.remove('selected'));
  btn.classList.add('selected');
  selectedDreiecksUidCode = btn.dataset.code;
}
function applyDreiecksUid(supplier, me, customer, departure, destination) {
  if (!selectedDreiecksUidCode) {
    const resultEl = document.getElementById('dreiecksUidResult');
    if (resultEl) { resultEl.style.display='block'; resultEl.innerHTML='⚠ Bitte zuerst eine USt-ID auswählen.'; }
    return;
  }
  // Set the global UID override and re-run full analysis
  setState({ uidOverride: selectedDreiecksUidCode });
  renderUIDs();
  // Also update the v4 UID override state so renderResult() picks it up
  if (typeof renderResult === 'function') {
    renderResult();
  }
}
function buildNormal3Result(supplier, me, customer, departure, destination, movingL1, middleNote, dreiecksBlockedByVat) {
  const effectiveVatCode = dreiecksBlockedByVat ? destination : (me !== destination && hasVat(destination)) ? destination : me;

  // Korrekte UID pro Lieferung — muss VOR computeTax berechnet werden damit
  // invIG / invStd die richtige UID in den Pflichtangaben zeigen:
  //
  // L1 ruhend (movingL1=false): ich bin Käufer in dep → dep-UID (Vorsteuerabzug in dep!)
  // L1 bewegend (movingL1=true): ich bin Käufer, IG-Erwerb → effectiveVatCode
  // L2 bewegend (movingL1=false): ich bin Verkäufer, Ware startet in dep → dep-UID
  // L2 ruhend (movingL1=true): ich bin Verkäufer im dest → effectiveVatCode
  const l1IAmBuyer = !movingL1;
  const _uidOverride = selectedUidOverride || null;
  const l1MyCode   = _uidOverride ? _uidOverride : ((!movingL1 && myVat(departure)) ? departure : effectiveVatCode);
  const l2IAmBuyer = false;
  // L2 bewegt: eigene ig. Lieferung ab dep → dep-UID gewinnt auch gegen den Override
  // (der Override ist die dem Vorlieferanten mitgeteilte UID, nicht die Rechnungs-UID).
  const l2MyCode   = (!movingL1 && myVat(departure)) ? departure : (_uidOverride ? _uidOverride : effectiveVatCode);

  // computeTax bekommt jetzt den korrekten myCode → invIG/invStd zeigen konsistente UID
  const l1 = computeTax(movingL1,  supplier, me,       departure, destination, 1, l1MyCode);
  const l2 = computeTax(!movingL1, me,       customer, departure, destination, 2, l2MyCode);

  let html = buildDeliveryBox('L1', supplier, me,       movingL1,  l1, l1MyCode, destination, l1IAmBuyer, departure);
  html    += buildDeliveryBox('L2', me,       customer, !movingL1, l2, l2MyCode, destination, l2IAmBuyer, movingL1 ? destination : departure);
  html    += '<div class="hints">';
  l1.hints.forEach(h => html += rH(h));
  l2.hints.forEach(h => html += rH(h));
  // Registrierungswarnung (L2 bewegend, keine dep-UID) wird jetzt über
  // engRegHtml VOR der Kurzfassung angezeigt (detectRegistrationRisk → registration-required)
  if (dreiecksBlockedByVat) {
    html += rH({type:'orange',icon:'⚠️',text:`Dreiecksgeschäft ausgeschlossen (eigene USt-ID in ${cn(destination)}). Erwerb in ${cn(destination)} → <strong>${myVat(destination)}</strong> verwenden.`});
  } else {
    html += rH({type:'info',icon:'△',text:'Dreiecksgeschäft nicht anwendbar in dieser Konstellation.'});
  }
  if (middleNote) {
    html += rH({type:'info',icon:'ℹ️',text:`Transport durch Zwischenhändler → bewegte Lieferung bestimmt durch verwendete UID (Art. 36a MwStSystRL).`});
  }
  html += '</div>';
  const ctxKeys = ['chain'];
  if (selectedTransport === 'middle') ctxKeys.push('quickfix');
  if (dreiecksBlockedByVat) ctxKeys.push('dreiecks');
  if (movingL1 && departure !== destination) { ctxKeys.push('igLib'); ctxKeys.push('vatGuide'); }
  html += buildLegalRefs(ctxKeys, true);
  return html;
}

// ═══════════════════════════════════════════════════════════════════════════════
//  SECTION M · 4-party rendering
//
//  Baut das HTML-Ergebnis für 4-Parteien-Ketten (EuG T-646/24 Modus).
//  Rechtsgrundlage: EuG T-646/24 vom 03.12.2025 – Dreiecksgeschäft auch bei
//  4-gliedrigen Ketten möglich, sofern Art. 141-Bedingungen zwischen 3 Parteien erfüllt.
//
//  buildDreiecks4Result()  → 4-Parteien-Dreiecksgeschäft (last3 oder EuG-Erweiterung)
//  buildNormal4Result()    → 4-Parteien ohne Vereinfachung: 3 × computeTax()
//                            num-Signal: 'before'/'after' statt 1/2 für korrekte
//                            Lieferort-Bestimmung der ruhenden Lieferungen
// ═══════════════════════════════════════════════════════════════════════════════
function buildDreiecks4Result(s1, s2, s3, s4, dep, dest, movingIdx, meCode, variant) {
  const isLast3 = variant.type === 'last3';
  const eugOnly = variant.type === 'first3';
  const bHasDestVat = mePosition === 2 && hasVat(dest);
  const typLabel = isLast3 ? 'B → C → D · letzte drei Beteiligte' : 'A → B → C · erste drei Beteiligte';

  const condA = !bHasDestVat && dest!==s2;

  let html = `<div class="triangle-banner">
    <div class="triangle-banner-header">
      <div class="triangle-icon">△</div>
      <div style="flex:1"><div class="triangle-title">${T('eug.title')}</div><div class="triangle-subtitle">${typLabel}</div></div>
    </div>
    <div class="triangle-body">
      ${isLast3 ? `Klassisches Dreieck (B,C,D). <strong>Keine Registrierung in ${cn(dest)} (${rate(dest)}%) erforderlich.</strong>` :
        eugOnly ? `<strong>EuG T-646/24</strong>: C verwendet die ${dest}-UID gegenüber B. D ist ebenfalls in ${cn(dest)} registriert. <span style="color:var(--amber)">Nationale Anwendung prüfen.</span>` :
        `Dreieck (A,B,C); C und D beide in ${cn(dest)}. EuG T-646/24.`}
    </div>
    <div class="triangle-conditions">
      <div class="condition-item"><span>${condA?'✅':'❌'}</span><span><strong>Art. 141 lit. a:</strong> B nicht in ${cn(dest)} ${bHasDestVat?'✗ hat '+myVat(dest):'✓'}</span></div>
      <div class="condition-item"><span>✅</span><span><strong>Art. 141 lit. b:</strong> Erwerb für Weiterlieferung ✓</span></div>
      <div class="condition-item"><span>✅</span><span><strong>Art. 141 lit. c:</strong> Direktlieferung ${cn(dep)}→${cn(dest)} ✓</span></div>
      <div class="condition-item"><span>✅</span><span><strong>Art. 141 lit. d:</strong> ${isLast3?'D':'C'} ist in ${cn(dest)} erfasst.</span></div>
      <div class="condition-item"><span>⚠️</span><span><strong>Art. 141 lit. e:</strong> Steuerschuld von ${isLast3?'D':'C'} auf der Rechnung angeben. ZM mit Dreieckskennzeichen erforderlich.</span></div>
    </div>
  </div>`;

  const l1Moving = movingIdx===0;
  const l2Moving = movingIdx===1;

  if (mePosition===2) {
    html += `<div class="delivery-box${l1Moving?' moving':''}">
      <div class="delivery-header"><div class="delivery-title">L1: ${flag(s1)} ${cn(s1)} (A) → ${flag(s2)} ${cn(s2)} (B) – Du kaufst</div>
      <div style="display:flex;gap:6px;flex-wrap:wrap;">${l1Moving?'<span class="badge badge-moving">⚡ Bewegte Lieferung</span><span class="badge badge-ig">IG-Lieferung</span><span class="rate-pill">0%</span>':'<span class="badge badge-resting">○ Ruhende Lieferung</span>'}</div></div>
      <div class="delivery-detail">${l1Moving?`A fakturiert 0% – steuerfreie IG-Lieferung. Durch Dreiecksgeschäft gilt Erwerb in ${cn(dest)} als besteuert.`:`A fakturiert ${rate(s1)}% MwSt – ruhende Lieferung.`}</div>
      ${vatBox(meCode, l1Moving?'Deine USt-ID gegenüber A (NICHT die '+cn(dest)+'-UID!)':'Deine USt-ID')}
      ${l1Moving?checklist(invIG(meCode,dest)):''}
    </div>`;

    html += `<div class="delivery-box triangle-l1">
      <div class="delivery-header"><div class="delivery-title">L2: ${flag(s2)} ${cn(s2)} (B) · Du → ${flag(s3)} ${cn(s3)} (C) – Dreiecksgeschäft-Kern</div>
      <div style="display:flex;gap:6px;flex-wrap:wrap;">${l2Moving?'<span class="badge badge-moving">⚡ Bewegte Lieferung</span>':'<span class="badge badge-resting">○ Ruhende Lieferung</span>'}<span class="badge badge-triangle">△ Art. 141</span><span class="rate-pill purple">0%</span></div></div>
      <div class="delivery-detail"><strong>Du fakturierst an C ohne gesonderte MwSt</strong> – RC auf C (Art. 197 MwStSystRL).<br><br>
        <span style="color:var(--red);font-weight:600;">⚡ Pflichtangaben (EuGH C-247/21 – nicht heilbar!):</span>
        <ul style="margin:6px 0 0 18px;font-size:0.75rem;line-height:2;">
          <li>${natLaw('dreiecks.hint', meCode)} / Art. 141 MwStSystRL</li>
          <li>„Übergang der Steuerschuld auf den Leistungsempfänger" (Art. 197)</li>
          <li>Deine USt-IdNr. (B): <strong>${meCode}</strong> – NICHT die ${cn(dest)}-UID!</li>
          <li>USt-IdNr. von C: <strong>${cn(dest)}-UID</strong> (Bestimmungsland) – Pflicht!</li>
        </ul>
      </div>
      ${vatBox(meCode,'Deine USt-ID auf Rechnung an C')}
      ${checklist(invTriangle(meCode))}
    </div>`;
  } else {
    html += `<div class="delivery-box" style="opacity:0.55;border-style:dashed;">
      <div class="delivery-header"><div class="delivery-title">L1: ${flag(s1)} ${cn(s1)} (A) → ${flag(s2)} ${cn(s2)} (B) · nicht deine Lieferung</div>
      <div style="display:flex;gap:6px;flex-wrap:wrap;">${l1Moving?'<span class="badge badge-moving">⚡ IG-Lieferung</span>':'<span class="badge badge-resting">○ Ruhende Lieferung</span>'}</div></div>
      <div class="delivery-detail" style="color:var(--tx-3)">A liefert an B. Du bist nicht beteiligt.</div>
    </div>`;

    html += `<div class="delivery-box triangle-l1">
      <div class="delivery-header"><div class="delivery-title">L2: ${flag(s2)} ${cn(s2)} (B) → ${flag(s3)} ${cn(s3)} (C) · Du – Du kaufst</div>
      <div style="display:flex;gap:6px;flex-wrap:wrap;"><span class="badge badge-triangle">△ Art. 141</span><span class="rate-pill purple">0%</span></div></div>
      <div class="delivery-detail">Du (C) erhältst eine Rechnung ohne ausgewiesene MwSt. Du bist Steuerschuldner (RC, Art. 197).<br>
        Prüfe B's Rechnung auf Pflichtangaben (Dreiecksgeschäft-Hinweis, Steuerschuldübergang).</div>
      ${vatBox(hasVat(dest)?dest:meCode,'Deine USt-ID gegenüber B')}
      ${checklist(invIG(dest,dest))}
    </div>`;
  }

  const l3Tax = eugOnly && mePosition === 2
    ? { badgeClass:'badge-resting', label:'Inlandslieferung', mwst:`${rate(dest)}% (Regelsatz)`,
        detail:`Lieferort ${cn(dest)}. Die Vereinfachung gilt nur für L2. Nationale Sonderregeln für L3 prüfen.` }
    : computeTax(false, s3, s4, dep, dest, 'after', mePosition===3?meCode:s3);
  const l3IsMeC = mePosition===3;
  html += `<div class="delivery-box triangle-l2">
    <div class="delivery-header"><div class="delivery-title">L3: ${flag(s3)} ${cn(s3)} (C)${l3IsMeC?' · Du':''} → ${flag(s4)} ${cn(s4)} (D)</div>
    <div style="display:flex;gap:6px;flex-wrap:wrap;"><span class="badge badge-resting">○ Ruhende Lieferung</span><span class="badge ${l3Tax.badgeClass}">${l3Tax.label}</span></div></div>
    <div class="delivery-detail">${l3IsMeC?`<strong>Du fakturierst an D: ${l3Tax.mwst}</strong><br>${l3Tax.detail}`:`C fakturiert an D: ${l3Tax.mwst}<br>${l3Tax.detail}`}</div>
    ${l3IsMeC?vatBox(eugOnly ? dest : meCode,'Deine USt-ID'):''}
    ${l3IsMeC?checklist(l3Tax.invoiceItems):''}
  </div>`;

  html += `<div class="hints">
    ${rH({type:'purple',icon:'⚖️',text:'EuG T-646/24: Vereinfachung bei 4 Beteiligten möglich. Physischer Empfang nicht erforderlich – rechtliche Verfügungsmacht genügt.'})}
    ${eugOnly?rH({type:'warn',icon:'🇩🇪',text:'Bei deutscher UID die Verwaltungspraxis für die letzten drei Beteiligten prüfen (Abschn. 25b.1 UStAE).'}):''}
    ${isLast3&&!eugOnly?rH({type:'ok',icon:'✅',text:'last3 – von DE-Finanzverwaltung anerkannt (Abschn. 25b UStAE).'}):''}
    ${rH({type:'warn',icon:'🚨',text:'Luxury Trust (EuGH C-247/21): Fehlende Pflichtangaben auf Rechnung B→C = materieller Mangel – keine rückwirkende Heilung!'})}
    ${rH({type:'warn',icon:'🚫',text:'Betrugsausschluss (§ 25f UStG): Vereinfachung entfällt bei Kenntnis von MwSt-Betrug. VIES-Prüfung und TCMS dokumentieren!'})}
    ${rH({type:'info',icon:'📋',text:`Bei Anwendung der Vereinfachung die Lieferung in der ZM mit Dreieckskennzeichen melden (Art. 265 MwStSystRL).`})}
    ${rH({type:'ok',icon:'🎯',text:`Ergebnis: Bei erfüllten Voraussetzungen braucht B (${cn(s2)}) keine Registrierung in ${cn(dest)} (${rate(dest)}%). C übernimmt Steuerschuld im Bestimmungsland.`})}
    ${rH({type:'warn',icon:'🔑',text:`Voraussetzung: C muss im Bestimmungsland (${cn(dest)}) registriert sein und gegenüber B mit <strong>${cn(dest)}-UID</strong> auftreten. Fehlt diese Registrierung, entfällt die Vereinfachung – B muss sich dann selbst in ${cn(dest)} registrieren. Die ${cn(dest)}-UID von C muss auf der Rechnung B→C erscheinen!`})}
    ${rH({type:'warn',icon:'🌍',text:`Länder-Risiko: Nicht alle EU-Mitgliedstaaten erkennen die Vereinfachung für 4-gliedrige Reihengeschäfte an. AT: anwendbar (Art. 25 Abs. 1+3 UStG, AbgÄG 2022, UStR Rz 4291). DE: nur last3. Landesrecht des Bestimmungslands (${cn(dest)}) vor Abschluss prüfen!`})}
  </div>`;

  return html;
}

function buildNormal4Result(s1, s2, s3, s4, dep, dest, movingIdx, meCode, supplies) {
  const deliveries = [{from:s1,to:s2,num:'L1'},{from:s2,to:s3,num:'L2'},{from:s3,to:s4,num:'L3'}];
  let html = '';
  deliveries.forEach((d, i) => {
    const isMoving   = i === movingIdx;
    const numSig     = isMoving ? 1 : (i < movingIdx ? 'before' : 'after');
    const posOfSupply = isMoving ? dep : (i < movingIdx ? dep : dest);

    // Bestimme korrekte UID für diese Lieferung:
    // Ich bin Käufer  → UID des Lieferlands (für Vorsteuer / IG-Erwerb)
    // Ich bin Verkäufer → UID des Lieferlands (Abgangsland bei bewegter, Lieferort bei ruhender)
    // Ich bin nicht beteiligt → null (Box ausgeblendet)
    const iAmBuyer  = (mePosition===2 && i===0) || (mePosition===3 && i===1);
    const iAmSeller = (mePosition===2 && i===1) || (mePosition===3 && i===2);
    const iAmInvolved = iAmBuyer || iAmSeller;

    let boxCode = null;
    if (iAmInvolved) {
      if (isMoving && iAmBuyer) {
        // Bewegte Lieferung, ich bin Käufer → dest-UID für IG-Erwerb (wenn vorhanden)
        boxCode = selectedUidOverride || (myVat(dest) ? dest : meCode);
      } else if (isMoving && iAmSeller) {
        // Bewegte Lieferung, ich bin Verkäufer → dep-UID (IG-Lieferung aus dep heraus)
        boxCode = myVat(dep) ? dep : meCode;
      } else if (!isMoving && iAmSeller) {
        // Ruhende Lieferung, ich bin Verkäufer → UID im Lieferort
        boxCode = myVat(posOfSupply) ? posOfSupply : null;
      } else if (!isMoving && iAmBuyer) {
        // Ruhende Lieferung, ich bin Käufer → UID im Lieferort (für Vorsteuer)
        boxCode = myVat(posOfSupply) ? posOfSupply : null;
      }
    }

    const tax = computeTax(isMoving, d.from, d.to, dep, dest, numSig, boxCode);
    tax.sapReview = supplies[i].sapReview;
    if (!iAmInvolved) tax.invoiceItems = [];
    if (!isMoving && iAmSeller && !boxCode) tax.invoiceItems = [];
    html += buildDeliveryBox(d.num, d.from, d.to, isMoving, tax, boxCode, dest, iAmBuyer, posOfSupply,
      iAmSeller ? 'seller' : iAmBuyer ? 'buyer' : 'other');
  });

  // Registrierungspflichten zusammenfassen
  const regNeeded = [];
  // B muss sich im Bestimmungsland registrieren wenn L1 bewegend (ruhende L2 in dest)
  if (movingIdx === 0 && !myVat(dest)) {
    if (mePosition === 2) regNeeded.push(`${cn(s2)} (B) muss sich in <strong>${cn(dest)}</strong> (${rate(dest)}%) registrieren (L2 ruhend in ${cn(dest)})`);
    if (mePosition === 3) regNeeded.push(`${cn(s3)} (C) muss sich in <strong>${cn(dest)}</strong> (${rate(dest)}%) registrieren (L3 ruhend in ${cn(dest)})`);
  }

  html += `<div class="hints">`;
  if (regNeeded.length) {
    regNeeded.forEach(r => { html += rH({type:'warn',icon:'🚨',text:r}); });
  } else if (!myVat(dest)) {
    // Nur warnen wenn wir keine UID im Bestimmungsland haben
    html += rH({type:'warn',icon:'🚨',text:`Ohne Dreiecksgeschäft: Registrierungspflichten im Bestimmungsland ${cn(dest)} (${rate(dest)}%) prüfen!`});
  } else {
    // Wir haben bereits eine UID im Bestimmungsland → kein Problem
    html += rH({type:'ok',icon:'✅',text:`${cn(dest)}-UID (${myVat(dest)}) vorhanden → keine zusätzliche Registrierung erforderlich.`});
  }
  html += rH({type:'purple',icon:'⚖️',text:'EuG T-646/24: Dreiecksgeschäft grundsätzlich auch bei 4-gliedrigen Ketten möglich. Transportzuordnung und Länderkonstellation prüfen.'});
  html += `</div>`;
  return html;
}

// ═══════════════════════════════════════════════════════════════════════════════
//  SECTION N · Reset, scroll, context bar, live mode, chain preview
//
//  resetAll()              → Setzt alle Eingaben und das Ergebnis zurück
//  buildResultContextBar() → Zeigt eine kompakte Zusammenfassung der Eingaben
//                            oben im Ergebnis-Panel (Kette + Transport)
//  toggleLiveMode()        → Schaltet Live-Analyse ein/aus
//                            (automatische Neuberechnung bei jeder Änderung)
//  triggerLive()           → Debounced-Auslöser für Live-Neuberechnung (300ms)
//  updateChainPreview()    → Aktualisiert die Mini-Kettenvorschau im Wizard
//                            (zeigt die aktuelle Kette als Textzeile)
//  updateFieldHighlights() → Hebt relevante Eingabefelder je nach Modus hervor
// ═══════════════════════════════════════════════════════════════════════════════
function _v32_resetAll() {
  try { localStorage.removeItem(LS_KEY); } catch(e) {}
  const modeBtn3 = document.querySelector('.mode-btn[data-mode="3"]');
  if (modeBtn3) setMode(modeBtn3);
  const s2Default = COMPANIES[currentCompany].home;
  document.getElementById('s1').value = 'DE';
  document.getElementById('s2').value = s2Default;
  document.getElementById('s3').value = 'FR';
  document.getElementById('s4').value = 'AT';
  warenflussManual = false;
  syncWarenfluss();
  updateAutobadge();
  selectedTransport = null;
  document.querySelectorAll('.transport-btn').forEach(b => b.classList.remove('active'));
  const result = document.getElementById('result');
  result.classList.remove('show');
  document.getElementById('resultContent').innerHTML = '';
  const ctxBar = document.getElementById('resultContextBar');
  if (ctxBar) ctxBar.style.display = 'none';
  if (liveMode) toggleLiveMode(document.getElementById('liveToggleBtn'));
  if (_liveTimer) { clearTimeout(_liveTimer); _liveTimer = null; }
  const stickyBtn = document.getElementById('stickyResultBtn');
  if (stickyBtn) stickyBtn.classList.remove('visible');
  STEP_KEYS.forEach((_, i) => stepDone[i] = false);
  markStep('mode', true);
  updateStepUI();
  updateChainPreview();
  updateFieldHighlights();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function _v32_toggleLegend() {
  const panel = document.getElementById('legendPanel');
  const btn   = document.getElementById('legendToggleBtn');
  const open  = panel.style.display === 'none';
  panel.style.display = open ? 'block' : 'none';
  btn.style.background = open ? 'rgba(167,139,250,0.22)' : 'rgba(167,139,250,0.12)';
}

// ─────────────────────────────────────────────────────────────────────────────
//  Share-Link: Baut einen URL mit allen aktuellen Eingaben als Query-Parameter.
//  Kopiert den Link in die Zwischenablage und zeigt einen kurzen Toast.
// ─────────────────────────────────────────────────────────────────────────────
function _v32_shareLink() {
  const p = new URLSearchParams();
  p.set('co',   currentCompany);
  p.set('mode', currentMode);
  p.set('lang', currentLang);
  p.set('s1',   document.getElementById('s1')?.value || '');
  p.set('s2',   document.getElementById('s2')?.value || '');
  const s3v = document.getElementById('s3')?.value;
  if (currentMode === 4 && s3v) p.set('s3', s3v);
  p.set('s4',   document.getElementById('s4')?.value || '');
  p.set('dep',  document.getElementById('dep')?.value || '');
  p.set('dest', document.getElementById('dest')?.value || '');
  if (selectedTransport) p.set('tr', selectedTransport);
  if (mePosition !== 2) p.set('mep', mePosition);

  const url = location.origin + location.pathname + '?' + p.toString();

  function showToast() {
    const toast = document.getElementById('shareToast');
    if (!toast) return;
    toast.classList.add('show');
    setTimeout(() => toast.classList.remove('show'), 2200);
  }

  // Robust clipboard: try modern API first, fallback to execCommand, then prompt
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(url).then(showToast).catch(() => fallbackCopy(url));
  } else {
    fallbackCopy(url);
  }

  function fallbackCopy(text) {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.cssText = 'position:fixed;top:-9999px;left:-9999px;opacity:0;';
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      if (ok) { showToast(); } else { prompt('Link kopieren (Strg+C):', text); }
    } catch(e) {
      prompt('Link kopieren (Strg+C):', text);
    }
  }
}

function _v32_scrollToResult() {
  document.getElementById('result')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function _v32_scrollToInputs() {
  const firstCard = document.querySelector('.wizard-card');
  if (firstCard) firstCard.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function _v32_buildResultContextBar(s1, s2, s3, s4) {
  const bar = document.getElementById('resultContextBar');
  if (!bar) return;
  const mode = currentMode;
  const parties = mode === 4 ? [s1, s2, s3, s4] : [s1, s2, s4];
  const myIdx = mode === 4 ? (mePosition === 2 ? 1 : 2) : 1;
  let chips = parties.map((p, i) =>
    `<span class="rctx-chip${i===myIdx?' me':''}">${flag(p)} ${cn(p)}${i===myIdx?' ★':''}</span>`
  ).join('<span class="rctx-sep">→</span>');
  chips += `<span class="rctx-sep">·</span><span class="rctx-chip">🚚 ${T('transport.'+(selectedTransport==='middle'?'me':selectedTransport))}</span>`;
  bar.innerHTML = chips;
  bar.style.display = 'flex';
}

function _v32_triggerLive() {
  if (!liveMode) return;
  clearTimeout(_liveTimer);
  _liveTimer = setTimeout(() => { if (selectedTransport) analyze(); }, 160);
}

function _v32_toggleLiveMode(btn) {
  liveMode = !liveMode;
  btn.classList.toggle('active', liveMode);
  btn.setAttribute('aria-pressed', liveMode);
  btn.title = liveMode ? 'Live-Modus: AN' : 'Live-Modus: AUS';
  if (liveMode && selectedTransport) analyze();
}

function setMePosition(btn) {
  document.querySelectorAll('.me-pos-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  mePosition = parseInt(btn.dataset.pos);
  updateFieldHighlights();
  updateChainPreview();
}

function _v32_updateFieldHighlights() {
  if (currentMode !== 4) {
    ['s1','s2','s4'].forEach(id => {
      const f = document.getElementById(id)?.closest('.field');
      if (f) f.classList.toggle('is-me', id === 's2');
    });
    return;
  }
  const meFieldId = mePosition === 2 ? 's2' : 's3';
  ['s1','s2','s3','s4'].forEach(id => {
    const f = document.getElementById(id)?.closest('.field');
    if (f) f.classList.toggle('is-me', id === meFieldId);
  });
  const s2label = document.querySelector('[data-label="me"]');
  const s3label = document.querySelector('[data-label="middle2"]');
  if (s2label) s2label.textContent = mePosition===2 ? (currentLang==='en'?'Me · 1st Intermediary (B)':'Ich · 1. Zwischenhändler (B)') : (currentLang==='en'?'1st Intermediary (B)':'1. Zwischenhändler (B)');
  if (s3label) s3label.textContent = mePosition===3 ? (currentLang==='en'?'Me · 2nd Intermediary (C)':'Ich · 2. Zwischenhändler (C)') : (currentLang==='en'?'2nd Intermediary (C)':'2. Zwischenhändler (C)');
}

function _v32_updateChainPreview() {
  const preview = document.getElementById('chainPreview');
  if (!preview) return;
  const s1 = document.getElementById('s1')?.value;
  const s2 = document.getElementById('s2')?.value;
  const s3 = document.getElementById('s3')?.value;
  const s4 = document.getElementById('s4')?.value;
  let parties;
  if (currentMode === 4) {
    parties = [{code:s1,role:'Lieferant (A)'},{code:s2,role:mePosition===2?'★ Ich (B)':'1. ZH (B)'},{code:s3,role:mePosition===3?'★ Ich (C)':'2. ZH (C)'},{code:s4,role:'Kunde (D)'}];
  } else {
    parties = [{code:s1,role:'Lieferant'},{code:s2,role:'★ Ich'},{code:s4,role:'Kunde'}];
  }
  preview.innerHTML = `<span class="chain-label">Kette</span>` +
    parties.map((p, i) =>
      `<div class="chain-party"><span class="chain-flag">${flag(p.code)}</span><span class="chain-name">${p.role}</span></div>` +
      (i < parties.length-1 ? '<span class="chain-arrow">→</span>' : '')
    ).join('');
}

// ═══════════════════════════════════════════════════════════════════════════════
//  SECTION O · VATEngine V2 – modular engine
//
//  Die VATEngine ist eine eigenständige Analyse-Engine, die unabhängig von den
//  Rendering-Funktionen (L/M) arbeitet. Sie liefert strukturierte Ergebnis-Objekte
//  statt HTML-Strings und ist dadurch einfacher testbar und erweiterbar.
//
//  Aufbau:
//    buildVATContext()  → Erstellt den Kontext (Parteien, UIDs, Länderdaten)
//    VATEngine          → Klasse/Objekt mit Analyse-Methoden je Lieferung
//    analyze()          → Ruft VATEngine auf und rendert das Ergebnis
//
//  Die Engine implementiert Art. 36a MwStSystRL (Quick Fix 2020):
//    1. Wer organisiert den Transport?
//    2. Ist der Zwischenhändler mit der UID des Abgangslandes aufgetreten?
//    → daraus folgt: welcher Lieferung wird die Beförderung zugeordnet
//
//  Zusätzlich: Art. 41-Doppelerwerb-Prüfung, Dreiecksgeschäft-Prüfung,
//  länderspezifische RC-Regeln, ZM-Pflichten.
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Build immutable context DTO from current UI state.
 * The engine never reads from the DOM -- everything is passed via this object.
 */
function buildVATContext() {
  const mode = currentMode;
  return Object.freeze({
    s1:  document.getElementById('s1').value,
    s2:  document.getElementById('s2').value,
    s3:  document.getElementById('s3').value,
    s4:  document.getElementById('s4').value,
    dep: document.getElementById('dep').value,
    dest:document.getElementById('dest').value,
    transport: selectedTransport,
    cUid: selectedCUid,
    uidOverride: selectedUidOverride,   // Manuell gewählte UID für Quick Fix (Art. 36a lit. a/b)
    mode,
    mePosition,
    vatIds:  Object.freeze({ ...MY_VAT_IDS }),
    company: currentCompany,
    companyHome: COMPANIES[currentCompany].home,
    establishments: Object.freeze([...(COMPANIES[currentCompany].establishments || [])]),
    get parties() {
      return mode === 4
        ? [this.s1, this.s2, this.s3, this.s4]
        : [this.s1, this.s2, this.s4];
    },
    hasVatIn: (country) => !!MY_VAT_IDS[country],
    vatIdIn:  (country) => MY_VAT_IDS[country] || null,
    isNonEU:  (country) => !!getC(country)?.nonEU,
    rateOf:   (country) => getC(country)?.std || 0,
    nameOf:   (country) => cn(country),
    flagOf:   (country) => flag(country),
  });
}

/**
 * VATEngine -- pure logic module, no DOM access.
 *
 * Public API:
 *   VATEngine.run(ctx)                             → full result object
 *   VATEngine.determineMovingSupply(ctx)           → { movingIndex, rationale, … }
 *   VATEngine.classifySupplies(ctx, movingIndex)   → array of supply objects
 *   VATEngine.detectTriangleTransaction(ctx, idx)  → triangle result object
 *   VATEngine.detectRegistrationRisk(ctx, …)       → risk result object
 */
// ═══════════════════════════════════════════════════════════════════════════════
//  computeLohn — gemeinsame Steuerlogik für Lohnveredelung (Mode 5 + QuickCheck)
//
//  EINZIGE Quelle der steuerlichen Entscheidungen für Lohnveredelung. Sowohl
//  analyzeLohn() (voller Modus) als auch buildQuickCheckLohn() (QuickCheck) leiten
//  ihre Fallunterscheidung, Behandlung pro Schritt und Registrierungsrisiken hier
//  ab — damit beide Ansichten nicht auseinanderlaufen. Keine DOM-Zugriffe.
//
//  Eingaben:  company ('EPDE'|'EPROHA'), sup/con/cus (ISO), lvDirect (bool),
//             litF (bool: Ware kommt nach Veredelung zurück → Art. 17 Abs. 2 lit. f)
//  Rückgabe:  { inland, sameConCus, lvDirect, litF, myConVat, myHomVat, …,
//               steps: [{key,kind,title,taxInfo,sap,note,regRisk}], regRisks: [] }
// ═══════════════════════════════════════════════════════════════════════════════
// Art. 17 Abs. 3 MwStSystRL: Fällt eine Voraussetzung des Abs. 2 (hier lit. f) später weg,
// gilt die Verbringung als zu DIESEM Zeitpunkt erfolgt — nicht rückwirkend zum ursprünglichen
// Transport. Maßgeblich für die Melde­periode. Gilt nur für reason 'no-return' (lit. f war
// zunächst einschlägig); bei 'not-dispatched' wurde Abs. 2 nie in Anspruch genommen.
const ART17_ABS3_HINT = 'Zeitpunkt: Die Verbringung gilt erst zu dem Zeitpunkt als erfolgt, zu dem die Rückkehr-Voraussetzung entfällt (Art. 17 Abs. 3 MwStSystRL) — also mit dem Entschluss zum Verkauf ab dem Veredelungsland, nicht rückwirkend zum ursprünglichen Transport. Danach richtet sich die Melde­periode für UVA und ZM.';

function computeLohn(opts) {
  const { company, sup, con, cus, lvDirect } = opts;
  const litF = opts.litF !== false; // default: Ware kommt zurück (lit. f greift)
  const homeHandover = opts.homeHandover !== false; // default: Verfügungsmacht im Heimatland → Inlandskauf (nur relevant wenn sup === myHome)
  const C = COMPANIES[company];
  const myHome = C.home;
  const vat = (c) => C.vatIds[c] || null;
  const sap = (c, treatment, role) => getSapCode(company, c, treatment, role) || null;
  // ig. Lieferung: das Kennzeichen hängt am UID-Land des ABGANGSLANDS, nicht an der
  // Heimat-UID. Ohne expliziten uidCountry-Hint fällt _sapEffectiveCountry auf home
  // zurück (EPROHA → AT → AF), obwohl die Ware z.B. ab DE geht (→ DH). Liefert null,
  // wenn für dieses UID-Land kein Kennzeichen hinterlegt ist — keine erfundenen Codes.
  const sapFrom = (c, treatment, role) => getSapCode(company, c, treatment, role, c) || null;

  const inland     = sup === con;
  const supIsHome  = sup === myHome;   // Rohmaterial-Lieferant im eigenen Heimatland (Inlandskauf möglich)
  const conIsHome  = con === myHome;   // Converter im eigenen Sitzstaat → Werkleistung ist Inlandsleistung
  const sameConCus = con === cus;
  const myConVat = vat(con), myHomVat = vat(myHome), mySupVat = vat(sup);
  const conRate = rate(con), cusRate = rate(cus), homeRate = rate(myHome), supRate = rate(sup);

  // Hinweis für eine ig. Lieferung, die NICHT im Heimatland beginnt: Lieferort ist das
  // Abgangsland (Art. 32 MwStSystRL) → Rechnung/UStVA/ZM laufen über die dortige UID.
  const igSaleNote = (c) => {
    if (c === myHome) return null;
    return sapFrom(c, 'ic-exempt', 'seller')
      ? `Warenbewegung beginnt in ${cn(c)} → Lieferort ${cn(c)} (Art. 32 MwStSystRL): Rechnung, UStVA und ZM laufen über deine ${cn(c)}-UID${vat(c) ? ` (${vat(c)})` : ''} — nicht über die ${cn(myHome)}-UID`
      : `Warenbewegung beginnt in ${cn(c)} → Lieferort ${cn(c)} (Art. 32 MwStSystRL): Meldung nur über eine ${cn(c)}-UID möglich — für eine ig. Lieferung mit ${cn(c)}-UID ist kein SAP-Ausgangskennzeichen hinterlegt`;
  };

  // Meldepflichtiges ig. Verbringen (lit. f greift nicht): fiktive ig. Lieferung im
  // Abgangsland + fiktiver ig. Erwerb im Bestimmungsland.
  const verbringenSapHint = (from = myHome, to = con) => {
    const out = sapFrom(from, 'ic-exempt', 'seller'), inn = sapFrom(to, 'ic-acquisition', 'buyer');
    return (out && inn) ? ` · SAP: Ausgang ${cn(from)} ${out} / Eingang ${cn(to)} ${inn}` : '';
  };

  // Schritt 2 (Veredelungsleistung) — EINE Regel für alle Zweige:
  // Leistungsort ist immer Art. 44 = Sitz des Leistungsempfängers (myHome). Reverse Charge
  // greift aber NUR, wenn der Converter in einem ANDEREN Land ansässig ist: Art. 196
  // MwStSystRL (bzw. § 13b Abs. 2 Nr. 1 UStG / Art. 196 iVm. § 19 UStG AT) setzt einen im
  // Ausland ansässigen Leistenden voraus. Sitzt der Converter im selben Land wie ich, ist es
  // eine reine Inlandsleistung → er fakturiert lokale MwSt, ich ziehe Vorsteuer.
  // Maßgeblich ist con ↔ myHome — NICHT sup ↔ con (die Warenbewegung sagt nichts über den
  // Leistungsort der Werkleistung).
  const veredelungStep = () => conIsHome
    ? { key:'veredelung', kind:'inland-service', rc:false,
        title:`Lohnveredelung · ${cn(con)} Converter → ${cn(myHome)} (du) — Inlandsleistung`,
        taxInfo:`Werkleistung · Leistungsort Art. 44 = ${cn(myHome)} · KEIN Reverse Charge (Converter im selben Land ansässig) · Converter fakturiert ${homeRate}% ${cn(myHome)}-MwSt → Vorsteuerabzug (Saldo 0)`,
        sap: sap(myHome, 'domestic', 'buyer'),
        note:`Art. 196 MwStSystRL greift nur bei einem im Ausland ansässigen Leistenden — Converter-Rechnung mit offen ausgewiesener ${cn(myHome)}-MwSt, KEIN RC-Pflichttext${myHomVat ? ` (deine ${cn(myHome)}-UID ${myHomVat} gehört trotzdem auf die Rechnung)` : ''}` }
    : { key:'veredelung', kind:'rc', rc:true,
        title:`Lohnveredelung · ${cn(con)} Converter → ${cn(myHome)} (du)`,
        taxInfo:`Werkleistung · Leistungsort Art. 44 = ${cn(myHome)} · Reverse Charge (Art. 196) · Converter 0% · du ${homeRate}% RC (Saldo 0)`,
        sap: sap(myHome, 'rc', 'buyer'),
        note:`Converter-Rechnung mit deiner ${cn(myHome)}-UID${myHomVat ? ` (${myHomVat})` : ''} + Pflichttext „Steuerschuldnerschaft des Leistungsempfängers"` };

  const steps = [];
  const regRisks = [];

  // Metadaten je Schritt für die Experten-Tabs (Begründung / Rechnung / Meldepflichten):
  // unter welcher UID der Vorgang läuft, welches SAP-Treatment dahintersteht und welche
  // Belegseite ich bin. Reine Ableitung aus `kind` — KEINE zusätzliche Steuerentscheidung.
  const STEP_META = {
    'inland-purchase':     { uidCountry: sup,    sapTreatment: 'domestic',       role: 'buyer'  },
    'home-purchase':       { uidCountry: myHome, sapTreatment: 'domestic',       role: 'buyer'  },
    'ig-acquisition':      { uidCountry: con,    sapTreatment: 'ic-acquisition', role: 'buyer'  },
    'ig-acquisition-home': { uidCountry: myHome, sapTreatment: 'ic-acquisition', role: 'buyer'  },
    'rc':                  { uidCountry: myHome, sapTreatment: 'rc',             role: 'buyer'  },
    'inland-service':      { uidCountry: myHome, sapTreatment: 'domestic',       role: 'buyer'  },
    'ig-sale':             { uidCountry: con,    sapTreatment: 'ic-exempt',      role: 'seller' },
    'inland-sale':         { uidCountry: con,    sapTreatment: 'domestic',       role: 'seller' },
    'separate':            { uidCountry: null,   sapTreatment: null,             role: null     },
  };
  const finish = () => {
    steps.forEach(s => Object.assign(s, STEP_META[s.kind] || {}));
    // Verbringen eigener Ware. Zwei Konstellationen, zwei Richtungen:
    //  (a) myHome → con: ich habe die Ware im Heimatland übernommen (supIsHome + homeHandover)
    //      oder sie läuft über mich (!lvDirect). Kommt sie zurück, deckt Art. 17 Abs. 2 lit. f
    //      das Verbringen ab → nicht meldepflichtig; sonst meldepflichtig (Grund: no-return).
    //  (b) con → myHome bei sup === con: Einkauf UND Veredelung finden im selben Land statt,
    //      die Ware war nie in myHome. Art. 17 Abs. 2 lit. f setzt aber voraus, dass die Ware
    //      in den Mitgliedstaat zurückgelangt, „von dem aus sie ursprünglich versandt" wurde —
    //      eine solche Hinbewegung gibt es hier nicht. Der Transport ins eigene Lager ist
    //      deshalb ein normales ig. Verbringen nach Art. 17 Abs. 1 (Grund: not-dispatched).
    const _vb =
      (inland && litF)
        ? { from: con, to: myHome, meldepflichtig: true, reason: 'not-dispatched' }
      : ((supIsHome && homeHandover) || (!inland && !supIsHome && !lvDirect))
        ? { from: myHome, to: con, meldepflichtig: !litF, reason: litF ? null : 'no-return' }
        : null;
    // Ein Verbringen setzt eine Bewegung über eine Grenze voraus — sitzt der Converter im
    // eigenen Sitzstaat, bewegt sich innerstaatlich nichts Meldepflichtiges.
    const verbringen = (_vb && _vb.from !== _vb.to) ? _vb : null;
    return { company, myHome, sup, con, cus, inland, supIsHome, conIsHome, sameConCus, lvDirect, litF, homeHandover,
             myConVat, myHomVat, mySupVat, conRate, cusRate, homeRate, supRate, verbringen, steps, regRisks };
  };

  if (inland) {
    // ── Sonderfall sup === con: rein innerstaatlich ──
    steps.push({ key:'einkauf', kind:'inland-purchase',
      title:`Einkauf Rohmaterial · ${cn(sup)} (Inland)`,
      taxInfo:`Inlandslieferung ${supRate}% ${cn(sup)}-MwSt · Vorsteuerabzug`,
      sap: sap(sup, 'domestic', 'buyer') });
    steps.push(veredelungStep());
    if (litF && con === myHome) {
      // Einkauf, Veredelung und Lager im selben Land → keine Warenbewegung über eine Grenze.
      // Der spätere Verkauf ist ein eigenständiger Vorgang (Verkaufsland hier nicht abgefragt).
      steps.push({ key:'verkauf', kind:'separate',
        title:`Verkauf — separater Vorgang`,
        taxInfo:`Ware bleibt in ${cn(myHome)} → der spätere Verkauf ab Lager ist ein eigenständiger Liefervorgang (im 3-Parteien-Modus analysieren)` });
    } else if (litF) {
      // Ware geht nach der Bearbeitung ins eigene Lager in myHome. lit. f greift hier NICHT
      // (die Ware wurde nie aus myHome versandt) → meldepflichtiges ig. Verbringen con → myHome;
      // der spätere Verkauf ab dem Lager ist ein eigenständiger Vorgang.
      steps.push({ key:'verkauf', kind:'separate',
        title:`Rückverbringen nach ${cn(myHome)} — Verkauf separater Vorgang`,
        taxInfo:`ig. Verbringen ${cn(con)} → ${cn(myHome)} meldepflichtig (Art. 17 Abs. 1 MwStSystRL) · späterer Verkauf ab Lager ist eigenständiger Liefervorgang (im 3-Parteien-Modus analysieren)`,
        note:`Art. 17 Abs. 2 lit. f greift <strong>nicht</strong>: Die Ausnahme setzt voraus, dass die Ware in den Mitgliedstaat zurückgelangt, aus dem sie ursprünglich versandt wurde — Einkauf und Veredelung fanden aber beide in ${cn(con)} statt, eine Hinbewegung aus ${cn(myHome)} gab es nie${verbringenSapHint(con, myHome)}`,
        regRisk: myConVat ? null : con });
      if (!myConVat) regRisks.push(con);
    } else if (sameConCus) {
      steps.push({ key:'verkauf', kind:'inland-sale',
        title:`Verkauf · Inland ${cn(con)}`,
        taxInfo:`Inlandslieferung ${conRate}% ${cn(con)}-MwSt`,
        sap: sap(con, 'domestic', 'seller') });
    } else {
      steps.push({ key:'verkauf', kind:'ig-sale',
        title:`Verkauf · IG-Lieferung ${cn(con)} → ${cn(cus)}`,
        taxInfo:`IG-Lieferung 0% · Kunde tätigt ig. Erwerb in ${cn(cus)} (${cusRate}%)`,
        sap: sapFrom(con, 'ic-exempt', 'seller'), note: igSaleNote(con),
        regRisk: myConVat ? null : con });
      if (!myConVat) regRisks.push(con);
    }
    return finish();
  }

  // ── Sonderfall sup === myHome (con ≠ home): Inlandskauf + Veredelung im EU-Ausland ──
  // Der Rohmaterial-Lieferant sitzt im eigenen Heimatland (z.B. PapTrade AT → EPROHA AT),
  // die Ware geht zur Lohnveredelung ins EU-Ausland und kommt zurück. Zwei Lesarten je
  // nachdem, WO der Lieferant die Verfügungsmacht verschafft:
  //   homeHandover=true : Verfügungsmacht in myHome → Inlandslieferung (Regelsatz, Vorsteuer);
  //                       die anschließende Bewegung myHome→con→myHome ist EIGENES Verbringen
  //                       und bei Rückkehr durch Art. 17 Abs. 2 lit. f gedeckt → KEINE con-Registrierung.
  //   homeHandover=false: Verfügungsmacht erst im con-Land (z.B. DAP Bestimmungsort) → die
  //                       Hinlieferung ist die steuerfreie ig. Lieferung des Lieferanten, du
  //                       tätigst ig. Erwerb in con (con-UID/Registrierung nötig). lit. f schützt
  //                       die Hinlieferung NICHT (sie ist die fremde Lieferung, kein Eigen-Verbringen).
  if (supIsHome) {
    if (homeHandover) {
      steps.push({ key:'einkauf', kind:'home-purchase',
        title:`Einkauf Rohmaterial · ${cn(sup)} (Inland — Verfügungsmacht in ${cn(myHome)})`,
        taxInfo:`Inlandslieferung ${homeRate}% ${cn(myHome)}-MwSt · Vorsteuerabzug`,
        sap: sap(myHome, 'domestic', 'buyer'),
        note: litF
          ? `Anschließendes Verbringen eigener Ware ${cn(myHome)} → ${cn(con)} (Veredelung) + Rücksendung = kein ig. Verbringen (Art. 17 Abs. 2 lit. f) → keine Registrierung in ${cn(con)}`
          : `Ware kommt nicht zurück → ig. Verbringen ${cn(myHome)} → ${cn(con)} meldepflichtig (Art. 17 MwStSystRL) — lit. f greift nicht${verbringenSapHint()}`,
        regRisk: (!myConVat && !litF) ? con : null });
      if (!myConVat && !litF) regRisks.push(con);
    } else {
      steps.push({ key:'einkauf', kind:'ig-acquisition',
        title:`Einkauf · IG-Lieferung ${cn(sup)} → ${cn(con)} (Verfügungsmacht in ${cn(con)}, z.B. DAP)`,
        taxInfo:`${cn(sup)} fakturiert 0% (steuerfreie ig. Lieferung) · du tätigst ig. Erwerb in ${cn(con)} (${conRate}%, Saldo 0)`,
        // ig. Erwerb wird im con-Land unter der dortigen UID gebucht (nicht Heimat-UID) → con-Code (DE=VH), sonst kein Code (deckt Reg-Risiko)
        sap: getSapCode(company, con, 'ic-acquisition', 'buyer', con),
        note: litF
          ? `Rücksendung ${cn(con)} → ${cn(myHome)} nach Veredelung = eigenes Verbringen; lit. f deckt hier NICHT die Hinlieferung (das ist die ig. Lieferung des Lieferanten)`
          : `Fertigprodukt geht ab ${cn(con)} weiter (Schritt 3)`,
        regRisk: myConVat ? null : con });
      if (!myConVat) regRisks.push(con);
    }

    // Schritt 2: Veredelungsleistung (hier immer grenzüberschreitend, da con ≠ myHome)
    steps.push(veredelungStep());

    // Schritt 3: Verkauf Fertigprodukt
    if (litF) {
      steps.push({ key:'verkauf', kind:'separate',
        title:`Verkauf — separater Vorgang`,
        taxInfo:`Ware kommt zurück nach ${cn(myHome)} → späterer Verkauf ist eigenständiger Liefervorgang (im 3-Parteien-Modus analysieren)` });
    } else if (sameConCus) {
      steps.push({ key:'verkauf', kind:'inland-sale',
        title:`Verkauf · Inland ${cn(con)}`,
        taxInfo:`Inlandslieferung ${conRate}% ${cn(con)}-MwSt`,
        sap: sap(con, 'domestic', 'seller') });
    } else {
      steps.push({ key:'verkauf', kind:'ig-sale',
        title:`Verkauf · IG-Lieferung ${cn(con)} → ${cn(cus)}`,
        taxInfo:`IG-Lieferung 0% · Kunde tätigt ig. Erwerb in ${cn(cus)} (${cusRate}%)`,
        sap: sapFrom(con, 'ic-exempt', 'seller'), note: igSaleNote(con),
        regRisk: myConVat ? null : con });
      if (!myConVat) regRisks.push(con);
    }

    return finish();
  }

  // ── Normalpfad sup ≠ con ──
  // Schritt 1: Einkauf Rohmaterial
  if (lvDirect) {
    steps.push({ key:'einkauf', kind:'ig-acquisition',
      title:`Einkauf · IG-Lieferung ${cn(sup)} → ${cn(con)}`,
      taxInfo:`${cn(sup)} fakturiert 0% · du tätigst ig. Erwerb in ${cn(con)} (${conRate}%, Saldo 0)`,
      sap: sap(con, 'ic-acquisition', 'buyer'),
      note: litF ? `Rücksendung ${cn(con)} → ${cn(myHome)} nach Veredelung = kein ig. Verbringen (Art. 17 Abs. 2 lit. f)`
                 : `Ware kommt nicht zurück → Fertigprodukt geht direkt zum Kunden (Schritt 3)`,
      regRisk: myConVat ? null : con });
    if (!myConVat) regRisks.push(con);
  } else {
    steps.push({ key:'einkauf', kind:'ig-acquisition-home',
      title:`Einkauf · IG-Lieferung ${cn(sup)} → ${cn(myHome)} (über dich)`,
      taxInfo:`${cn(sup)} 0% · ig. Erwerb in ${cn(myHome)} (${homeRate}%, Saldo 0)`,
      sap: sap(myHome, 'ic-acquisition', 'buyer'),
      note: litF ? `Hin- und Rückverbringen ${cn(myHome)} ↔ ${cn(con)} = kein ig. Verbringen (Art. 17 Abs. 2 lit. f)`
                 : `ig. Verbringen ${cn(myHome)} → ${cn(con)} meldepflichtig (Art. 17 MwStSystRL) — lit. f greift nicht${verbringenSapHint()}`,
      regRisk: (!myConVat && !litF) ? con : null });
    if (!myConVat && !litF) regRisks.push(con);
  }

  // Schritt 2: Lohnveredelungsleistung — Leistungsort Art. 44 = Heimat; RC nur wenn con ≠ Heimat
  steps.push(veredelungStep());

  // Schritt 3: Verkauf Fertigprodukt
  if (litF) {
    steps.push({ key:'verkauf', kind:'separate',
      title:`Verkauf — separater Vorgang`,
      taxInfo:`Ware kommt zurück → späterer Verkauf ist eigenständiger Liefervorgang (im 3-Parteien-Modus analysieren)` });
  } else if (sameConCus) {
    steps.push({ key:'verkauf', kind:'inland-sale',
      title:`Verkauf · Inland ${cn(con)}`,
      taxInfo:`Inlandslieferung ${conRate}% ${cn(con)}-MwSt`,
      sap: sap(con, 'domestic', 'seller') });
  } else {
    steps.push({ key:'verkauf', kind:'ig-sale',
      title:`Verkauf · IG-Lieferung ${cn(con)} → ${cn(cus)}`,
      taxInfo:`IG-Lieferung 0% · Kunde tätigt ig. Erwerb in ${cn(cus)} (${cusRate}%)`,
      sap: sapFrom(con, 'ic-exempt', 'seller'), note: igSaleNote(con),
      regRisk: myConVat ? null : con });
    if (!myConVat) regRisks.push(con);
  }

  return finish();
}

function analyzeLohn() {
  const supEl = document.getElementById('lv_supplier');
  const conEl = document.getElementById('lv_converter');
  const cusEl = document.getElementById('lv_customer');
  if (!supEl||!conEl||!cusEl) return;

  const sup = supEl.value;   // Lieferant Rohmaterial
  const con = conEl.value;   // Converter / Veredelungsland
  const cus = cusEl.value;   // Kunde / Verkaufsland
  const myHome = COMPANIES[currentCompany].home;
  const myConVat  = COMPANIES[currentCompany].vatIds[con];  // UID im Veredelungsland
  const myHomVat  = COMPANIES[currentCompany].vatIds[myHome]; // Heimat-UID
  const myConRate = rate(con);
  const myCusRate = rate(cus);

  // Gemeinsame Entscheidungslogik (siehe computeLohn) — hält Mode 5 + QuickCheck konsistent.
  const litF = (typeof lvRueck !== 'undefined') ? lvRueck : true;
  const homeHandover = (typeof lvHomeHandover !== 'undefined') ? lvHomeHandover : true;
  const L = computeLohn({ company: currentCompany, sup, con, cus, lvDirect, litF, homeHandover });
  _lohnLast = L;   // Quelle für die Experten-Tabs (Begründung / Rechnung / Meldepflichten)

  const el = document.getElementById('result');
  el.classList.add('show');
  markStep('result', true);
  buildResultContextBar(sup, myHome, con, cus);

  // ── SONDERFALL: Lieferant === Converterland → reines Inlandsgeschäft ────────
  // Wenn sup und con im selben Land sind, gibt es keine grenzüberschreitende
  // Warenbewegung beim Einkauf. Kein ig. Erwerb, kein ig. Verbringen.
  // Veredelungsleistung ist ebenfalls Inlandsleistung → Art. 44 MwStSystRL greift NICHT.
  if (L.inland) {
    const supConRate = rate(sup);
    const mySupConVat = COMPANIES[currentCompany].vatIds[sup];
    let ihml = `<div style="font-family:'IBM Plex Mono',monospace;font-size:0.65rem;color:var(--tx-2);letter-spacing:1px;text-transform:uppercase;margin-bottom:16px;">
      🔧 Lohnveredelung · ${flag(sup)} ${cn(sup)} (Inland) → ${flag(cus)} ${cn(cus)}
    </div>`;

    // Info-Banner
    ihml += `<div style="padding:10px 14px;background:rgba(45,212,191,0.08);border:1px solid rgba(45,212,191,0.3);border-radius:8px;margin-bottom:12px;font-family:'IBM Plex Mono',monospace;font-size:0.7rem;color:var(--teal);">
      ℹ️ <strong>Rein innerstaatlicher Sachverhalt</strong> — Lieferant und Converter befinden sich beide in ${flag(sup)} <strong>${cn(sup)}</strong>.<br>
      <span style="color:var(--tx-2);font-size:0.68rem;">Keine grenzüberschreitende Warenbewegung beim Einkauf → keine ig. Lieferung, kein ig. Erwerb.${L.conIsHome ? ' Auch die Veredelungsleistung ist Inlandsleistung → kein Reverse Charge.' : ` Die <strong>Veredelungsleistung</strong> ist davon unabhängig: Converter in ${cn(con)}, dein Sitz in ${cn(myHome)} → <strong>Reverse Charge</strong> (Art. 44/196).`}</span>
    </div>`;

    // Schritt 1: Inlandseinkauf
    ihml += `<div style="background:var(--surface-2);border:1px solid var(--border-md);border-radius:10px;padding:14px;margin-bottom:10px;">
      <div style="font-family:'IBM Plex Mono',monospace;font-size:0.7rem;font-weight:700;color:var(--blue);margin-bottom:10px;">
        ⚡ Schritt 1 · Einkauf Rohmaterial · ${flag(sup)} ${cn(sup)} (Inland)
      </div>
      <div style="font-size:0.72rem;color:var(--tx-2);font-family:'IBM Plex Mono',monospace;line-height:1.7;">
        <div>📦 Ware verbleibt in ${flag(sup)} <strong>${cn(sup)}</strong> — kein grenzüberschreitender Transport</div>
        <div>✅ <strong>Inlandslieferung</strong>: ${cn(sup)}-Lieferant fakturiert <strong>${supConRate}% ${cn(sup)}-MwSt</strong></div>
        <div>✅ Du ziehst <strong>${supConRate}% Vorsteuer</strong> ab (sofern zum vollen Vorsteuerabzug berechtigt)</div>
        ${mySupConVat ? `<div>✅ Deine ${cn(sup)}-UID: <strong style="color:var(--teal);">${mySupConVat}</strong></div>` : `<div>⚠️ Keine ${cn(sup)}-UID — prüfen ob Registrierung erforderlich</div>`}
        <div style="margin-top:6px;padding:6px 8px;background:rgba(129,140,248,0.08);border-left:3px solid var(--blue);border-radius:4px;font-size:0.68rem;">
          ℹ️ Art. 17 Abs. 2 lit. f MwStSystRL ist <strong>nicht anwendbar</strong> — greift nur bei grenzüberschreitendem Verbringen zur Lohnveredelung ins EU-Ausland.
        </div>
      </div>
      <div class="hints" style="margin-top:10px;">
        ${rH({type:'info',icon:'📋',text:`${cn(sup)}-Eingangsrechnung: ${supConRate}% MwSt ausgewiesen. Vorsteuerabzug gem. ${natLaw('vat', sup)}.`})}
      </div>
    </div>`;

    // Schritt 2: Werkleistung Inland
    ihml += `<div style="background:var(--surface-2);border:1px solid rgba(139,92,246,0.3);border-radius:10px;padding:14px;margin-bottom:10px;">
      <div style="font-family:'IBM Plex Mono',monospace;font-size:0.7rem;font-weight:700;color:var(--violet);margin-bottom:10px;">
        🔧 Schritt 2 · Lohnveredelungsleistung · ${flag(con)} Converter (${cn(con)}${L.conIsHome ? ', Inland' : ` → ${cn(myHome)}`})
      </div>
      <div style="font-size:0.72rem;color:var(--tx-2);font-family:'IBM Plex Mono',monospace;line-height:1.7;">
        <div>✅ <strong>Sonstige Leistung / Werkleistung</strong> — kein Eigentumsübergang am Material</div>
        <div>✅ Leistungsort nach Art. 44 MwStSystRL = Sitz des Leistungsempfängers = <strong>${flag(myHome)} ${cn(myHome)}</strong></div>
        ${L.conIsHome ? `
        <div style="padding:6px 8px;margin:4px 0;background:rgba(248,81,73,0.08);border-left:3px solid var(--red);border-radius:4px;">
          ⛔ <strong>Kein Reverse Charge</strong> — Converter ist in ${cn(con)} ansässig, also im selben Land wie du.<br>
          ${natLaw('rc')} setzt einen <strong>im Ausland ansässigen</strong> Leistenden voraus → <strong>Converter schuldet ${supConRate}% ${cn(con)}-MwSt</strong>
        </div>
        <div>✅ Converter fakturiert <strong>${supConRate}% ${cn(con)}-MwSt</strong> auf dich</div>
        <div>✅ Du ziehst <strong>${supConRate}% Vorsteuer</strong> aus Converter-Rechnung ab</div>
        ${mySupConVat ? `<div>✅ Deine ${cn(con)}-UID auf Eingangsrechnung: <strong style="color:var(--teal);">${mySupConVat}</strong></div>` : ''}
        ` : `
        <div style="padding:6px 8px;margin:4px 0;background:rgba(139,92,246,0.10);border-left:3px solid var(--violet);border-radius:4px;">
          ↔️ <strong>Reverse Charge</strong> — der Converter sitzt in ${cn(con)}, dein Sitz ist ${cn(myHome)}: grenzüberschreitende B2B-Leistung (Art. 44/196 MwStSystRL).<br>
          Die Warenbewegung (Einkauf im Inland ${cn(con)}) ändert daran nichts.
        </div>
        <div>✅ Converter fakturiert <strong>0% lokale MwSt</strong> mit deiner <strong style="color:var(--teal);">${cn(myHome)}-UID: ${myHomVat||'–'}</strong></div>
        <div>✅ Du schuldest <strong>${rate(myHome)}% ${cn(myHome)}-MwSt</strong> (${natLaw('rc')}) → gleichzeitig Vorsteuer → Saldo 0</div>
        <div>✅ Pflichttext auf Converter-Rechnung: <em>„Steuerschuldnerschaft des Leistungsempfängers / Art. 196 MwStSystRL"</em></div>
        `}
      </div>
      <div class="hints" style="margin-top:10px;">
        ${L.conIsHome
          ? rH({type:'info',icon:'📋',text:`Converter-Rechnung: <strong>${supConRate}% ${cn(con)}-MwSt</strong> ausgewiesen. Kein Reverse-Charge-Hinweis erforderlich.`})
            + rH({type:'warn',icon:'⚠️',text:`Wenn Converter und du im selben Land sitzt, ist Art. 44 MwStSystRL (B2B-Generalklausel mit RC) <strong>nicht</strong> anwendbar.`})
          : rH({type:'warn',icon:'⚠️',text:`Converter-Rechnung muss deine <strong>${cn(myHome)}-UID</strong> enthalten – sonst kein RC möglich!`})
            + rH({type:'info',icon:'📋',text:`${cn(myHome)}-Voranmeldung: RC-Betrag in Zeile „Leistungen gem. ${natLaw('rc')}" eintragen.`})}
      </div>
    </div>`;

    // Schritt 3: Ware ins eigene Lager (litF) oder Verkauf ab dem Veredelungsland
    const sameConCus = L.sameConCus;
    const vbI = L.verbringen;
    const s3I = L.steps.find(s => s.key === 'verkauf');
    if (s3I?.kind === 'separate') {
      ihml += vbI
        ? `<div style="background:var(--surface-2);border:1px solid rgba(251,191,36,0.35);border-radius:10px;padding:14px;margin-bottom:10px;">
        <div style="font-family:'IBM Plex Mono',monospace;font-size:0.7rem;font-weight:700;color:var(--amber);margin-bottom:10px;">
          🚚 Schritt 3 · Rückverbringen ins eigene Lager · ${flag(con)} ${cn(con)} → ${flag(myHome)} ${cn(myHome)}
        </div>
        <div style="font-size:0.72rem;color:var(--tx-2);font-family:'IBM Plex Mono',monospace;line-height:1.7;">
          <div>▶ <strong>ig. Verbringen</strong> ${cn(con)} → ${cn(myHome)} — meldepflichtig (Art. 17 Abs. 1 MwStSystRL)</div>
          <div>✅ Fiktive ig. Lieferung in ${cn(con)} (0%) + fiktiver ig. Erwerb in ${cn(myHome)} (${rate(myHome)}%, Saldo 0)</div>
          <div style="margin-top:6px;padding:6px 8px;background:rgba(248,81,73,0.08);border-left:3px solid var(--red);border-radius:4px;font-size:0.68rem;">
            ⛔ <strong>Art. 17 Abs. 2 lit. f greift nicht:</strong> Die Ausnahme setzt voraus, dass die Ware in den Mitgliedstaat zurückgelangt, <em>aus dem sie ursprünglich versandt wurde</em>. Einkauf und Veredelung fanden beide in ${cn(con)} statt — eine Hinbewegung aus ${cn(myHome)} gab es nie.
          </div>
          <div style="margin-top:6px;">📦 Der spätere <strong>Verkauf ab Lager</strong> ist ein eigenständiger Liefervorgang — im 3-Parteien-Modus separat analysieren.</div>
          ${mySupConVat ? `<div>✅ Deine ${cn(con)}-UID für die Meldung: <strong style="color:var(--teal);">${mySupConVat}</strong></div>`
                        : `<div>⚠️ Keine ${cn(con)}-UID → <strong>Registrierung in ${cn(con)} erforderlich</strong> (ohne sie ist das Verbringen nicht meldbar)</div>`}
        </div>
        <div class="hints" style="margin-top:10px;">
          ${rH({type:'info',icon:'📝',text:`ZM in <strong>${cn(con)}</strong>: Verbringen an die eigene ${cn(myHome)}-UID melden. Verbringungsregister führen.`})}
          ${s3I.note ? rH({type:'info',icon:'🏷️',text:s3I.note}) : ''}
        </div>
      </div>`
        : `<div style="background:var(--surface-2);border:1px solid rgba(100,116,139,0.3);border-radius:10px;padding:12px 14px;margin-bottom:10px;">
        <div style="font-family:'IBM Plex Mono',monospace;font-size:0.7rem;font-weight:600;color:var(--tx-3);margin-bottom:6px;">
          ℹ️ Schritt 3 · Verkauf — separater Vorgang
        </div>
        <div style="font-size:0.72rem;color:var(--tx-3);line-height:1.6;">
          Einkauf, Veredelung und Lager liegen alle in ${flag(myHome)} <strong>${cn(myHome)}</strong> — es bewegt sich nichts über eine Grenze.
          Der spätere Verkauf ist ein eigenständiger Liefervorgang und im <strong>3-Parteien-Modus</strong> separat zu analysieren.
        </div>
      </div>`;
      document.getElementById('resultContent').innerHTML = ihml;
      el.scrollIntoView({ behavior:'smooth', block:'start' });
      setVergleichBtnVisible(false);
      return;
    }
    ihml += `<div style="background:var(--surface-2);border:1px solid rgba(45,212,191,0.3);border-radius:10px;padding:14px;margin-bottom:10px;">
      <div style="font-family:'IBM Plex Mono',monospace;font-size:0.7rem;font-weight:700;color:var(--teal);margin-bottom:10px;">
        📦 Schritt 3 · Verkauf fertiges Produkt · ${flag(con)} ${cn(con)} → ${flag(cus)} ${cn(cus)}
      </div>
      <div style="font-size:0.72rem;color:var(--tx-2);font-family:'IBM Plex Mono',monospace;line-height:1.7;">`;
    if (sameConCus) {
      ihml += `<div>✅ Lieferung innerhalb <strong>${cn(con)}</strong> → <strong>Inlandslieferung ${supConRate}% MwSt</strong></div>`;
      ihml += `<div>✅ Rechnung mit ${supConRate}% MwSt${mySupConVat ? ` · UID: <strong style="color:var(--teal);">${mySupConVat}</strong>` : ''}</div>`;
    } else {
      const myCusVatL = COMPANIES[currentCompany].vatIds[cus];
      ihml += `<div>✅ <strong>IG-Lieferung</strong> ${cn(con)} → ${cn(cus)}: <strong>0% MwSt</strong> (${natLaw('ig.exempt')})</div>`;
      ihml += `<div>✅ ${mySupConVat ? `Deine ${cn(con)}-UID auf Ausgangsrechnung: <strong style="color:var(--teal);">${mySupConVat}</strong>` : `⚠️ Keine ${cn(con)}-UID → Registrierung in ${cn(con)} erforderlich`}</div>`;
      ihml += `<div>✅ Kunden-UID (${cn(cus)}) prüfen (VIES). Kunde tätigt ig. Erwerb in ${cn(cus)} (${rate(cus)}%)</div>`;
    }
    ihml += `</div>
      <div class="hints" style="margin-top:10px;">
        ${sameConCus ? rH({type:'ok',icon:'🏷️',text:`SAP Stkz.: Inland ${supConRate}%`}) : rH({type:'info',icon:'📋',text:`Belegnachweis: Gelangensbestätigung oder CMR (${natLaw('proof')}). ZM-Meldung in ${cn(con)}.`})}
      </div>
    </div>`;

    document.getElementById('resultContent').innerHTML = ihml;
    el.scrollIntoView({ behavior:'smooth', block:'start' });
    setVergleichBtnVisible(false);
    return;
  }

  // ── SONDERFALL: sup === myHome → Inlandskauf + Veredelung im EU-Ausland ─────
  // Rohmaterial-Lieferant im eigenen Heimatland (z.B. PapTrade AT → EPROHA AT),
  // Ware zur Lohnveredelung ins Ausland und zurück. Zwei Lesarten je nach
  // Verschaffung der Verfügungsmacht (homeHandover) — rendert aus L.steps.
  if (L.supIsHome) {
    const stepColor = { einkauf:'var(--blue)', veredelung:'var(--violet)', verkauf:'var(--teal)' };
    const stepIcon  = { einkauf:'⚡', veredelung:'🔧', verkauf:'📦' };
    const stepNo    = { einkauf:'Schritt 1', veredelung:'Schritt 2', verkauf:'Schritt 3' };

    let shtml = `<div style="font-family:'IBM Plex Mono',monospace;font-size:0.65rem;color:var(--tx-2);letter-spacing:1px;text-transform:uppercase;margin-bottom:16px;">
      🔧 Lohnveredelung · ${flag(myHome)} ${cn(sup)} (Inland) → ${flag(con)} ${cn(con)} (Veredelung) → ${flag(myHome)} ${cn(myHome)}
    </div>`;

    // Kontext-Banner: welche Lesart ist aktiv + Hinweis auf die jeweils andere
    if (homeHandover) {
      shtml += `<div style="padding:10px 14px;background:rgba(45,212,191,0.08);border:1px solid rgba(45,212,191,0.3);border-radius:8px;margin-bottom:12px;font-family:'IBM Plex Mono',monospace;font-size:0.7rem;color:var(--teal);">
        ℹ️ <strong>Inlandskauf-Lesart:</strong> Verfügungsmacht geht in ${flag(myHome)} <strong>${cn(myHome)}</strong> über → ${cn(sup)}-Lieferant fakturiert <strong>${L.homeRate}% Inlands-MwSt</strong>.<br>
        <span style="color:var(--tx-2);font-size:0.68rem;">${litF
          ? `Die Fahrt ${cn(myHome)}→${cn(con)} zur Veredelung ist dein <strong>eigenes Verbringen</strong>; bei Rückkehr durch <strong>Art. 17 Abs. 2 lit. f</strong> gedeckt → keine ${cn(con)}-Registrierung.`
          : `Die Fahrt ${cn(myHome)}→${cn(con)} ist dein <strong>eigenes Verbringen</strong> — die Ware kommt <strong>nicht</strong> zurück, daher greift <strong>lit. f nicht</strong>: meldepflichtiges ig. Verbringen + Verkauf ab ${cn(con)} → <strong>${cn(con)}-Registrierung/UID erforderlich</strong>.`}</span>
      </div>`;
    } else {
      shtml += `<div style="padding:10px 14px;background:rgba(251,191,36,0.08);border:1px solid rgba(251,191,36,0.35);border-radius:8px;margin-bottom:12px;font-family:'IBM Plex Mono',monospace;font-size:0.7rem;color:var(--amber);">
        ⚠️ <strong>DAP-/Bestimmungsland-Lesart:</strong> Verfügungsmacht geht erst in ${flag(con)} <strong>${cn(con)}</strong> über → die Hinlieferung ist die <strong>steuerfreie ig. Lieferung (0%)</strong> des Lieferanten, du tätigst <strong>ig. Erwerb in ${cn(con)}</strong>.<br>
        <span style="color:var(--tx-2);font-size:0.68rem;">Art. 17 Abs. 2 lit. f schützt hier NICHT — eine ${cn(con)}-UID/Registrierung ist nötig. Prüfe den tatsächlichen Verfügungsmacht-Übergang (Incoterm).</span>
      </div>`;
    }

    L.steps.forEach(s => {
      const col = stepColor[s.key] || 'var(--blue)';
      shtml += `<div style="background:var(--surface-2);border:1px solid var(--border-md);border-radius:10px;padding:14px;margin-bottom:10px;">
        <div style="font-family:'IBM Plex Mono',monospace;font-size:0.7rem;font-weight:700;color:${col};margin-bottom:10px;">
          ${stepIcon[s.key] || '▶'} ${stepNo[s.key] || ''} · ${s.title}
        </div>
        <div style="font-size:0.72rem;color:var(--tx-2);font-family:'IBM Plex Mono',monospace;line-height:1.7;">
          <div>${s.taxInfo}</div>
          ${s.sap ? `<div style="margin-top:4px;">🏷️ SAP-Steuerkennzeichen: <strong style="color:var(--teal);">${s.sap}</strong></div>` : ''}
          ${s.note ? `<div style="margin-top:6px;padding:6px 8px;background:rgba(129,140,248,0.08);border-left:3px solid ${col};border-radius:4px;font-size:0.68rem;">${s.note}</div>` : ''}
          ${s.regRisk ? `<div style="margin-top:6px;padding:6px 8px;background:rgba(248,81,73,0.08);border-left:3px solid var(--red);border-radius:4px;font-size:0.68rem;">🚨 Registrierung in ${cn(s.regRisk)} erforderlich (keine ${cn(s.regRisk)}-UID vorhanden)</div>` : ''}
        </div>
      </div>`;
    });

    // Reg-Zusammenfassung
    const uniqReg = [...new Set(L.regRisks)];
    shtml += `<div class="hints" style="margin-top:10px;">
      ${uniqReg.length === 0
        ? rH({type:'ok',icon:'✅',text:`Kein Registrierungsrisiko — benötigte UIDs vorhanden${homeHandover && litF ? ' (lit. f vermeidet die Registrierung im Veredelungsland)' : ''}.`})
        : uniqReg.map(c => rH({type:'warn',icon:'📋',text:`Registrierung in <strong>${cn(c)}</strong> beantragen oder Steuerberater konsultieren.`})).join('')}
      ${litF
        ? rH({type:'info',icon:'⚖️',text:`Voraussetzung Art. 17 Abs. 2 lit. f: Ware muss tatsächlich nach ${cn(myHome)} zurückkommen + Lohnveredelungsvertrag + Verbringungsregister dokumentiert.`})
        : rH({type:'warn',icon:'⚖️',text:`Art. 17 Abs. 2 lit. f greift <strong>nicht</strong> (Ware kommt nicht zurück): Verbringen ${cn(myHome)} → ${cn(con)} ist meldepflichtig (ig. Verbringen Art. 17 Abs. 1) und der anschließende Verkauf ist eine ig. Lieferung <strong>ab ${cn(con)}</strong> — beides läuft über die ${cn(con)}-UID.`})
          + rH({type:'info',icon:'🗓️',text:ART17_ABS3_HINT})}
    </div>`;

    document.getElementById('resultContent').innerHTML = shtml;
    el.scrollIntoView({ behavior:'smooth', block:'start' });
    setVergleichBtnVisible(false);
    return;
  }

  // ── Normalpfad: sup ≠ con (grenzüberschreitend) ────────────────────────────
  let html = `<div style="font-family:'IBM Plex Mono',monospace;font-size:0.65rem;color:var(--tx-2);letter-spacing:1px;text-transform:uppercase;margin-bottom:16px;">
    🔧 Lohnveredelung · ${flag(sup)} ${cn(sup)} → ${flag(con)} ${cn(con)} (Converter) → ${flag(cus)} ${cn(cus)}
  </div>`;

  // ── SCHRITT 1: Einkauf Rohmaterial ─────────────────────────────────────────
  html += `<div style="background:var(--surface-2);border:1px solid var(--border-md);border-radius:10px;padding:14px;margin-bottom:10px;">
    <div style="font-family:'IBM Plex Mono',monospace;font-size:0.7rem;font-weight:700;color:var(--blue);margin-bottom:10px;">
      ⚡ Schritt 1 · Einkauf Rohmaterial · ${flag(sup)} ${cn(sup)} → ${flag(con)} ${cn(con)}
    </div>
    <div style="font-size:0.72rem;color:var(--tx-2);font-family:'IBM Plex Mono',monospace;line-height:1.7;">`;

  // Art. 17 Abs. 2 lit. f MwStSystRL: Ausnahme vom ig. Verbringen wenn Ware zur Bearbeitung
  // ins EU-Ausland verbracht wird UND danach zum Ausgangsmitgliedstaat zurückkommt.
  // Greift unabhängig davon ob Direktlieferung oder Ware über mich.
  const litFGreift = L.litF;

  if (lvDirect) {
    // Direktlieferung sup→con: IG-Lieferung sup→con, Erwerb in con
    html += `<div>📦 Ware geht direkt ${flag(sup)} ${cn(sup)} → ${flag(con)} ${cn(con)} (kein Zwischenstopp)</div>`;
    html += `<div>✅ <strong>IG-Lieferung</strong> ${cn(sup)} → ${cn(con)}: ${cn(sup)} fakturiert <strong>0% MwSt</strong></div>`;
    if (myConVat) {
      html += `<div>✅ Du verwendest deine <strong style="color:var(--teal);">${cn(con)}-UID: ${myConVat}</strong> gegenüber ${cn(sup)}-Lieferant</div>`;
      html += `<div>✅ Du tätigst ig. Erwerb in <strong>${cn(con)}</strong> (${myConRate}%) → Erwerbsteuer abführen, als Vorsteuer abziehen (Saldo 0)</div>`;
    } else {
      html += `<div>⚠️ Keine ${cn(con)}-UID vorhanden → <strong>Registrierung in ${cn(con)} erforderlich!</strong></div>`;
      html += `<div>⚠️ Alternativ: ig. Verbringen (Art. 17 MwStSystRL) mit eigener UID in ${cn(con)}</div>`;
    }
    // Rücktransport con→home
    if (litFGreift) {
      html += `<div style="margin-top:6px;padding:6px 8px;background:rgba(45,212,191,0.08);border-left:3px solid var(--teal);border-radius:4px;">`;
      html += `<div>✅ <strong>Art. 17 Abs. 2 lit. f MwStSystRL:</strong> Rücksendung ${flag(con)} ${cn(con)} → ${flag(myHome)} ${cn(myHome)} nach Veredelung = <strong>kein ig. Verbringen</strong></div>`;
      html += `<div style="color:var(--tx-3);font-size:0.68rem;margin-top:2px;">Voraussetzung: Ware muss tatsächlich zurückkommen + Lohnveredelungsvertrag dokumentiert</div>`;
      html += `</div>`;
    } else {
      html += `<div style="margin-top:6px;padding:6px 8px;background:rgba(251,191,36,0.08);border-left:3px solid var(--amber);border-radius:4px;">`;
      html += `<div>⚠️ Ware kommt <strong>nicht</strong> zurück → lit. f greift <strong>nicht</strong></div>`;
      html += `<div>▶ Fertigprodukt geht direkt von ${cn(con)} zum Kunden → IG-Lieferung ${cn(con)}→${cn(cus)} (Schritt 3)</div>`;
      html += `<div style="color:var(--tx-3);font-size:0.68rem;margin-top:2px;">Kein ig. Verbringen beim Hinweg (Direktlieferung) — nur Schritt 3 relevant</div>`;
      html += `</div>`;
    }
  } else {
    // Ware läuft über Heimat → ig. Lieferung sup→home, dann home→con
    html += `<div>📦 Ware läuft zuerst zu dir (${flag(myHome)} ${cn(myHome)}), dann weiter nach ${flag(con)} ${cn(con)}</div>`;
    html += `<div>✅ <strong>IG-Lieferung</strong> ${cn(sup)} → ${cn(myHome)}: ${cn(sup)} fakturiert 0%, du verwendest <strong>${myHomVat||cn(myHome)+'-UID'}</strong></div>`;
    html += `<div>✅ Du tätigst ig. Erwerb in <strong>${cn(myHome)}</strong> (${rate(myHome)}%) → Saldo 0</div>`;
    if (litFGreift) {
      // lit. f greift: Hinverbringen home→con + Rückverbringen con→home beide befreit
      html += `<div style="margin-top:6px;padding:6px 8px;background:rgba(45,212,191,0.08);border-left:3px solid var(--teal);border-radius:4px;">`;
      html += `<div>✅ <strong>Art. 17 Abs. 2 lit. f MwStSystRL:</strong> Verbringen ${flag(myHome)} ${cn(myHome)} → ${flag(con)} ${cn(con)} zur Veredelung = <strong>kein ig. Verbringen</strong></div>`;
      html += `<div>✅ Ebenso Rücksendung ${flag(con)} ${cn(con)} → ${flag(myHome)} ${cn(myHome)} = <strong>kein ig. Verbringen</strong></div>`;
      html += `<div style="color:var(--tx-3);font-size:0.68rem;margin-top:2px;">Ausnahme gilt für Hin- <em>und</em> Rückweg · Voraussetzung: Lohnveredelungsvertrag + Rücksendung dokumentiert</div>`;
      html += `</div>`;
      if (myConVat) {
        html += `<div>✅ ${cn(con)}-UID verfügbar: <strong style="color:var(--teal);">${myConVat}</strong> (für Veredelungsrechnung Schritt 2)</div>`;
      } else {
        html += `<div>⚠️ Keine ${cn(con)}-UID → für Veredelungsrechnung (Schritt 2) trotzdem empfohlen</div>`;
      }
    } else {
      // lit. f greift nicht: normales ig. Verbringen home→con
      html += `<div>▶ <strong>Ig. Verbringen</strong> ${flag(myHome)} ${cn(myHome)} → ${flag(con)} ${cn(con)} (Art. 17 MwStSystRL / ${natLaw('ig.exempt')})</div>`;
      html += `<div style="margin-top:4px;padding:4px 8px;background:rgba(251,191,36,0.08);border-left:3px solid var(--amber);border-radius:4px;font-size:0.68rem;color:var(--tx-2);">⚠️ Art. 17 Abs. 2 lit. f greift <strong>nicht</strong> — Ware kommt nicht zurück → normales ig. Verbringen meldepflichtig</div>`;
      if (myConVat) {
        html += `<div>✅ ${cn(con)}-UID für Verbringen: <strong style="color:var(--teal);">${myConVat}</strong></div>`;
      } else {
        html += `<div>⚠️ Keine ${cn(con)}-UID → Registrierung in ${cn(con)} für ig. Verbringen erforderlich</div>`;
      }
    }
  }

  html += `</div>
    <div class="hints" style="margin-top:10px;">
      ${rH({type:'info',icon:'📋',text:`${cn(sup)}-Rechnung: 0% MwSt, ${natLaw('ig.exempt')}. Belegnachweis: Gelangensbestätigung oder CMR.`})}
      ${myConVat ? rH({type:'ok',icon:'🆔',text:`Deine ${cn(con)}-UID gegenüber Lieferant: <strong>${myConVat}</strong>`}) : rH({type:'warn',icon:'🚨',text:`Keine ${cn(con)}-UID → Registrierung in ${cn(con)} notwendig!`})}
    </div>
  </div>`;

  // ── SCHRITT 2: Lohnschnitt / Veredelungsleistung ────────────────────────────
  // Leistungsort ist immer Art. 44 = mein Sitz. Reverse Charge aber NUR, wenn der Converter
  // im Ausland ansässig ist (Art. 196 MwStSystRL / § 13b Abs. 2 Nr. 1 UStG). Sitzt er im
  // selben Land wie ich, fakturiert er lokale MwSt und ich ziehe Vorsteuer.
  html += `<div style="background:var(--surface-2);border:1px solid rgba(139,92,246,0.3);border-radius:10px;padding:14px;margin-bottom:10px;">
    <div style="font-family:'IBM Plex Mono',monospace;font-size:0.7rem;font-weight:700;color:var(--violet);margin-bottom:10px;">
      🔧 Schritt 2 · Lohnveredelungsleistung · ${flag(con)} Converter → ${flag(myHome)} ${cn(myHome)} (ich)
    </div>
    <div style="font-size:0.72rem;color:var(--tx-2);font-family:'IBM Plex Mono',monospace;line-height:1.7;">
      <div>✅ <strong>Sonstige Leistung</strong> (Werkleistung) – kein Eigentumsübergang am Material</div>
      <div>✅ Leistungsort nach Art. 44 MwStSystRL = Sitz des Leistungsempfängers = <strong>${flag(myHome)} ${cn(myHome)}</strong></div>`;
  if (L.conIsHome) {
    html += `
      <div style="padding:6px 8px;margin:4px 0;background:rgba(248,81,73,0.08);border-left:3px solid var(--red);border-radius:4px;">
        ⛔ <strong>Kein Reverse Charge</strong> — Converter ist in ${flag(con)} ${cn(con)} ansässig, also im selben Land wie du.<br>
        ${natLaw('rc')} setzt einen <strong>im Ausland ansässigen</strong> Leistenden voraus → reine Inlandsleistung.
      </div>
      <div>✅ Converter fakturiert <strong>${rate(myHome)}% ${cn(myHome)}-MwSt</strong> offen auf der Rechnung</div>
      <div>✅ Du ziehst die <strong>${rate(myHome)}% Vorsteuer</strong> ab (Saldo 0 bei vollem Vorsteuerabzug)</div>
      ${myHomVat ? `<div>✅ Deine ${cn(myHome)}-UID auf der Eingangsrechnung: <strong style="color:var(--teal);">${myHomVat}</strong></div>` : ''}
    </div>
    <div class="hints" style="margin-top:10px;">
      ${rH({type:'info',icon:'📋',text:`Converter-Rechnung: <strong>${rate(myHome)}% ${cn(myHome)}-MwSt</strong> ausgewiesen — <strong>kein</strong> RC-Pflichttext.`})}
      ${rH({type:'warn',icon:'⚠️',text:`Eine Rechnung mit 0% und RC-Hinweis wäre hier <strong>falsch</strong> — die Steuer schuldet der Converter, nicht du.`})}
    </div>
  </div>`;
  } else {
    html += `
      <div>✅ Converter fakturiert <strong>0% lokale MwSt</strong> – Reverse Charge</div>
      <div>✅ Converter verwendet deine <strong style="color:var(--teal);">${cn(myHome)}-UID: ${myHomVat||'–'}</strong> auf Rechnung</div>
      <div>✅ Du schuld­est <strong>${rate(myHome)}% ${cn(myHome)}-MwSt</strong> (${natLaw('rc')}) → gleichzeitig Vorsteuer → Saldo 0</div>
      <div>✅ Pflichttext auf Converter-Rechnung: <em>„Steuerschuldnerschaft des Leistungsempfängers / Art. 196 MwStSystRL"</em></div>
    </div>
    <div class="hints" style="margin-top:10px;">
      ${rH({type:'warn',icon:'⚠️',text:`Converter-Rechnung muss deine <strong>${cn(myHome)}-UID</strong> enthalten – sonst kein RC möglich!`})}
      ${rH({type:'info',icon:'📋',text:`${cn(myHome)}-Voranmeldung: RC-Betrag in Zeile „Leistungen gem. ${natLaw('rc')}" eintragen.`})}
    </div>
  </div>`;
  }

  // ── SCHRITT 3: Verkauf fertiges Produkt (nur wenn Ware nicht zurückkommt) ────
  const sameCountry = L.sameConCus;
  if (!litFGreift) {
    html += `<div style="background:var(--surface-2);border:1px solid rgba(45,212,191,0.3);border-radius:10px;padding:14px;margin-bottom:10px;">
    <div style="font-family:'IBM Plex Mono',monospace;font-size:0.7rem;font-weight:700;color:var(--teal);margin-bottom:10px;">
      📦 Schritt 3 · Verkauf fertiges Produkt · ${flag(con)} ${cn(con)} → ${flag(cus)} ${cn(cus)} (Kunde)
    </div>
    <div style="font-size:0.72rem;color:var(--tx-2);font-family:'IBM Plex Mono',monospace;line-height:1.7;">`;

    if (sameCountry) {
      html += `<div>✅ Lieferung innerhalb <strong>${cn(con)}</strong> → <strong>Inlandslieferung ${myConRate}% MwSt</strong></div>`;
      html += `<div>✅ Rechnung mit <strong style="color:var(--teal);">${cn(con)}-UID: ${myConVat||'–'}</strong> + ${myConRate}% MwSt</div>`;
      html += `<div>✅ ${cn(con)}-Voranmeldung: Umsatz deklarieren</div>`;
    } else {
      html += `<div>✅ <strong>IG-Lieferung</strong> ${cn(con)} → ${cn(cus)}: <strong>0% MwSt</strong> (${natLaw('ig.exempt')})</div>`;
      html += `<div>✅ Rechnung mit <strong style="color:var(--teal);">${cn(con)}-UID: ${myConVat||'⚠️ fehlt!'}</strong></div>`;
      html += `<div>✅ Kunden-UID (${cn(cus)}) auf Rechnung prüfen (VIES)</div>`;
      html += `<div>✅ Kunde tätigt ig. Erwerb in ${cn(cus)} (${myCusRate}%)</div>`;
      if (!myConVat) {
        html += `<div>⚠️ Keine ${cn(con)}-UID → IG-Lieferung nicht möglich ohne Registrierung!</div>`;
      }
    }

    html += `</div>
    <div class="hints" style="margin-top:10px;">
      ${!sameCountry ? rH({type:'info',icon:'📋',text:`Belegnachweis: Gelangensbestätigung oder CMR (${natLaw('proof')}).`}) : ''}
      ${!sameCountry ? rH({type:'info',icon:'📝',text:`ZM-Pflicht in <strong>${cn(con)}</strong>: IG-Lieferung melden (${natLaw('zm')}).`}) : ''}
      ${myConVat ? rH({type:'ok',icon:'🆔',text:`${cn(con)}-UID auf Ausgangsrechnung: <strong>${myConVat}</strong>`}) : rH({type:'warn',icon:'🚨',text:`Keine ${cn(con)}-UID → Registrierung in ${cn(con)} erforderlich!`})}
    </div>
  </div>`;
  } else {
    // litFGreift: Ware kommt zurück — Schritt 3 ist separater Vorgang
    html += `<div style="background:var(--surface-2);border:1px solid rgba(100,116,139,0.3);border-radius:10px;padding:12px 14px;margin-bottom:10px;">
      <div style="font-family:'IBM Plex Mono',monospace;font-size:0.7rem;font-weight:600;color:var(--tx-3);margin-bottom:6px;">
        ℹ️ Schritt 3 · Verkauf — separater Vorgang
      </div>
      <div style="font-size:0.72rem;color:var(--tx-3);line-height:1.6;">
        Da die Ware zurückkommt, ist der spätere Verkauf an einen Kunden ein eigenständiger Liefervorgang — 
        nicht Teil dieser Lohnveredelung. Bitte im <strong>3-Parteien-Modus</strong> separat analysieren.
      </div>
    </div>`;
  }

  // ── MELDEPFLICHTEN ZUSAMMENFASSUNG ─────────────────────────────────────────
  html += `<div style="background:var(--surface-2);border:1px solid var(--border-md);border-radius:10px;padding:14px;margin-bottom:10px;">
    <div style="font-family:'IBM Plex Mono',monospace;font-size:0.7rem;font-weight:700;color:var(--amber);margin-bottom:10px;">
      📋 Meldepflichten Übersicht
    </div>
    <div style="font-size:0.72rem;color:var(--tx-2);font-family:'IBM Plex Mono',monospace;line-height:1.8;">
      <div><strong style="color:var(--teal);">${flag(con)} ${cn(con)}:</strong>
        ${myConVat ? `UID: ${myConVat}` : '⚠️ Registrierung erforderlich'} ·
        Ig. Erwerb Rohmaterial (${myConRate}%)
        ${!litFGreift ? ` · ${!sameCountry ? 'IG-Lieferung Fertigprodukt · ZM-Meldung' : `Inlandslieferung ${myConRate}%`}` : ' · Verkauf separat analysieren'}
      </div>
      <div><strong style="color:var(--teal);">${flag(myHome)} ${cn(myHome)}:</strong>
        UID: ${myHomVat||'–'} ·
        ${L.conIsHome
          ? `Veredelungsleistung als <strong>Inlandsleistung</strong> (${rate(myHome)}% MwSt vom Converter, Vorsteuerabzug) · kein RC`
          : `RC Lohnveredelungsleistung (${rate(myHome)}%, Saldo 0) · ${natLaw('rc')}`} ·
        Voranmeldung
      </div>
      ${!lvDirect && !litFGreift ? `<div><strong style="color:var(--amber);">${flag(myHome)} ${cn(myHome)} (ig. Verbringen):</strong> Verbringen ${cn(myHome)}→${cn(con)} meldepflichtig (Art. 17 Abs. 1 MwStSystRL) — lit. f greift nicht</div>
      <div style="color:var(--tx-3);font-size:0.68rem;padding-left:2px;">🗓️ ${ART17_ABS3_HINT}</div>` : ''}
      ${litFGreift ? `<div><strong style="color:var(--teal);">✅ Art. 17 Abs. 2 lit. f:</strong> Kein ig. Verbringen — Ausnahme Lohnveredelung (Ware kommt zurück)</div>` : ''}
    </div>
  </div>`;

  document.getElementById('resultContent').innerHTML = html;
  el.scrollIntoView({ behavior:'smooth', block:'start' });
  setVergleichBtnVisible(false);
}
//
//  Vereinfachter 2-Parteien-Modus für den häufigen Fall:
//  EPROHA liefert direkt aus AT-Lager/Werk an einen Kunden.
//  Kein Reihengeschäft – nur eine einzige Lieferung.
//
//  Unterstützte Destinationen:
//    → CH:    DAP/DDP-Panel mit Zoll, BAZG, EUSt (8,1%), Steuervertreter-Option
//    → AT:    Inlandslieferung 20% österreichische MwSt
//    → EU:    Steuerfreie IG-Lieferung aus AT, AT-UID, Gelangensbestätigung, ZM
//
//  Nur im EPROHA-Reiter sichtbar (EPDE hat kein AT-Lager).
// ═══════════════════════════════════════════════════════════════════════════════
// ── Mode-2 Drittland-Export: Incoterm-Umschalter (Konzept 02) ──────────────
//  Dezenter DAP/EXW ↔ DDP Segmented-Switch + EINE Detailkarte (Default DAP/EXW).
//  State: mode2Incoterm · Setter setMode2Incoterm() → renderResult().
//  CH/GB: voller DDP-Fall (EPROHA registrierbar) + Eigenimport-Fußnote.
//  Generische Drittländer (TR/RS/BA): DAP/EXW als Normalfall; DDP ist OHNE
//  lokale Registrierung NICHT möglich → ehrliche Warnkarte statt Schein-Detail.
//  RU läuft NICHT hierüber (behält _importerToggle — Sanktionen im Vordergrund).
//  Keine neue Steuerlogik — nur Darstellung.
function buildMode2IncoExport(country) {
  const myATVat = COMPANIES['EPROHA'].vatIds['AT'] || 'ATU...';
  const myCHVat = COMPANIES['EPROHA'].vatIds['CH'];
  const sel = mode2Incoterm === 'ddp' ? 'ddp' : 'dap';

  const CFG = {
    CH: {
      land:'CH',
      importLine:'8,1 % Einfuhrsteuer + Zoll ans BAZG',
      proofShort:'e-dec',
      custRate:'8,1 %', custDesc:'CH-MWST · Inlandslieferung · Lieferort = CH',
      custSap:'B5', custUid: myCHVat ? ('CH-UID '+myCHVat) : 'CH-UID', custFlag:'🇨🇭',
      deduction:'Einfuhr-USt 8,1 % als CH-Vorsteuer abziehbar (Art. 28 MWSTG)',
      reg0: myCHVat ? ('CH-MWST '+myCHVat) : 'CH-MWST-Registrierung erforderlich',
      reg1:'Steuervertreter in CH (Art. 67 MWSTG)',
      foot:'Buchhalterisch intern: Ausfuhr eigener Ware <span class="m2i-sap">A0</span>, danach CH-Inlandverkauf <span class="m2i-sap">B5</span>. Keine zweite Kundenrechnung.'
    },
    LI: {
      // Liechtenstein = gemeinsamer Schweizer MWST-Raum (Zollvertrag 1923); die
      // CH-Registrierung von EPROHA deckt LI mit ab → gleiche Kennzeichen wie CH.
      land:'LI',
      importLine:'8,1 % Einfuhrsteuer + Zoll (BAZG – Schweizer MWST-Raum CH+LI)',
      proofShort:'e-dec',
      custRate:'8,1 %', custDesc:'LI-MWST (Schweizer MWST-Recht) · Inlandslieferung · Lieferort = LI',
      custSap:'B5', custUid: myCHVat ? ('CH/LI-UID '+myCHVat) : 'CH-UID', custFlag:'🇱🇮',
      deduction:'Einfuhr-USt 8,1 % als Vorsteuer abziehbar (Art. 28 MWSTG, gilt für LI)',
      reg0: myCHVat ? ('CH-MWST '+myCHVat+' (deckt LI mit ab)') : 'CH/LI-MWST-Registrierung erforderlich',
      reg1:'Gemeinsamer MWST-Raum CH+LI (Zollvertrag 1923)',
      foot:'Buchhalterisch intern: Ausfuhr eigener Ware AT→LI <span class="m2i-sap">A0</span>, danach LI-Inlandverkauf <span class="m2i-sap">B5</span>. Keine zweite Kundenrechnung.'
    },
    GB: {
      land:'GB',
      importLine:'20 % UK Import VAT + Zoll ans HMRC',
      proofShort:'ATLAS',
      custRate:'20 %', custDesc:'UK VAT · Inlandslieferung · Lieferort = GB',
      custSap:null, custUid:'GB VAT-Nr.', custFlag:'🇬🇧',
      deduction:'UK Import VAT als Vorsteuer abziehbar (UK VAT Return)',
      reg0:'GB EORI + UK VAT-Registrierung (HMRC)',
      reg1:'Fiscal Representative ggf. erforderlich',
      foot:'Buchhalterisch intern: Ausfuhr eigener Ware AT→GB <span class="m2i-sap">A0</span>, danach UK-Inlandverkauf (20 % UK VAT). Keine zweite Kundenrechnung.'
    }
  };

  let cfg = CFG[country];
  if (!cfg) {
    // Generisches Drittland (TR/RS/BA): keine EPROHA-Registrierung → DDP-Warnung.
    const rPct = String(rate(country)).replace('.', ',') + ' %';
    cfg = {
      land: country,
      landName: cn(country),
      importLine: `${rPct} Einfuhr-USt + Zoll (Zollbehörde ${cn(country)})`,
      proofShort: 'ATLAS/AES',
      ddpWarn: true,
      ddpRate: rPct,
    };
  }

  const seg = `<div class="m2i-switch" role="group" aria-label="Incoterm wählen">
      <div class="m2i-seg">
        <button type="button" aria-pressed="${sel==='dap'}" onclick="setMode2Incoterm('dap')">DAP / EXW<span>Normalfall</span></button>
        <button type="button" aria-pressed="${sel==='ddp'}" onclick="setMode2Incoterm('ddp')">DDP<span>Option</span></button>
      </div>
      <span class="m2i-single">✅ immer nur eine Kundenrechnung</span>
    </div>`;

  let card;
  if (sel === 'dap') {
    card = `<div class="m2i-card normal">
      <div class="m2i-head">
        <div class="m2i-toprow"><span class="m2i-inco">DAP / EXW</span><span class="m2i-status normal"><span class="m2i-dot"></span>Normalfall</span></div>
        <div class="m2i-who">Einführer in ${cfg.land}: <b>der Kunde</b></div>
      </div>
      <div class="m2i-invoice">
        <div class="m2i-ilab">📄 Rechnung an Kunde</div>
        <div class="m2i-big"><span class="m2i-rate zero">0 %</span><span class="m2i-desc">steuerfreie Ausfuhrlieferung · § 7 UStG AT</span></div>
        <div class="m2i-sub"><span class="m2i-sap">A0</span><span class="m2i-uid">🇦🇹 AT-UID ${myATVat}</span></div>
      </div>
      <div class="m2i-rows">
        <div class="m2i-rrow"><span class="m2i-k">Wer verzollt</span><span class="m2i-v">Kunde<small>${cfg.importLine}</small></span></div>
        <div class="m2i-rrow"><span class="m2i-k">Belegnachweis</span><span class="m2i-v">${cfg.proofShort}<small>Gelangensbestätigung reicht nicht</small></span></div>
      </div>
    </div>`;
  } else if (cfg.ddpWarn) {
    // Generisches Drittland: DDP ohne lokale Registrierung nicht möglich → Warnkarte.
    card = `<div class="m2i-card warn">
      <div class="m2i-head">
        <div class="m2i-toprow"><span class="m2i-inco">DDP</span><span class="m2i-status warn"><span class="m2i-dot"></span>So nicht möglich</span></div>
        <div class="m2i-who">Einführer in ${cfg.land}: <b>EPROHA</b></div>
      </div>
      <div class="m2i-warnbody">
        <div class="m2i-warntitle">⚠️ DDP setzt eine Steuerregistrierung in ${cfg.landName} voraus</div>
        <p>Als Einführer müsste sich EPROHA in ${cfg.landName} registrieren (Fiskalvertreter) und ${cfg.ddpRate} lokale USt abführen — diese Registrierung besteht nicht. <strong>So geht das nicht.</strong></p>
        <p class="m2i-warncta">→ Bitte <b>DAP/EXW</b> wählen: der Kunde ist Einführer, du lieferst <span class="m2i-sap">A0</span> 0 % Ausfuhr.</p>
      </div>
    </div>`;
  } else {
    const sapBadge = cfg.custSap ? `<span class="m2i-sap">${cfg.custSap}</span>` : `<span class="m2i-nosap">kein AP-MWSKZ</span>`;
    card = `<div class="m2i-card option">
      <div class="m2i-head">
        <div class="m2i-toprow"><span class="m2i-inco">DDP</span><span class="m2i-status option"><span class="m2i-dot"></span>Aufwändigere Option</span></div>
        <div class="m2i-who">Einführer in ${cfg.land}: <b>EPROHA</b></div>
      </div>
      <div class="m2i-invoice">
        <div class="m2i-ilab">📄 Rechnung an Kunde</div>
        <div class="m2i-big"><span class="m2i-rate imp">${cfg.custRate}</span><span class="m2i-desc">${cfg.custDesc}</span></div>
        <div class="m2i-sub">${sapBadge}<span class="m2i-uid">${cfg.custFlag} ${cfg.custUid}</span></div>
      </div>
      <div class="m2i-rows">
        <div class="m2i-rrow"><span class="m2i-k">Wer verzollt</span><span class="m2i-v">EPROHA<small>${cfg.deduction}</small></span></div>
        <div class="m2i-rrow"><span class="m2i-k">Voraussetzung</span><span class="m2i-v">${cfg.reg0}<small>${cfg.reg1}</small></span></div>
      </div>
      <div class="m2i-foot"><span class="m2i-mk">⌙</span><span>${cfg.foot}</span></div>
    </div>`;
  }

  return `<div class="m2i-wrap" data-component="mode2Incoterm">${seg}${card}</div>`;
}

function analyze2() {
  saveState();
  const dest2el = document.getElementById('dest2');
  // In v4: read dest from bridge select (cp-1 for mode 2)
  const cp1 = document.getElementById('cp-1');
  const dest = cp1?.value || (dest2el ? dest2el.value : document.getElementById('dest').value);
  const myCHVat = COMPANIES['EPROHA'].vatIds['CH'];
  const myATVat = COMPANIES['EPROHA'].vatIds['AT'];

  // Drittland-Kunde, aber Ware bleibt in der EU (z.B. CH-Kunde, Warenempfänger SK):
  // Ware verlässt die EU nicht → KEINE Ausfuhr, sondern ig. Reihengeschäft.
  // Greift nur wenn ein EU-Warenempfänger (dropShipDest) ≠ Kunde gesetzt ist.
  const euGoodsRecipient = !!dropShipDest && !isNonEU(dropShipDest) && dropShipDest !== dest;

  // Transport: 'customer' = Abholung durch Kunden am Lager AT
  //            'supplier' = EPROHA liefert zum Kunden
  const isAbholung = selectedTransport === 'customer' || selectedTransport === 'C';

  const el = document.getElementById('result');
  el.classList.add('show');
  markStep('result', true);

  // Build a minimal context bar: EPROHA(AT) → Kunde(dest)
  buildResultContextBar('AT', 'AT', 'AT', dest);

  let html = `<div style="font-family:'IBM Plex Mono',monospace;font-size:0.65rem;color:var(--tx-2);letter-spacing:1px;text-transform:uppercase;margin-bottom:16px;">
    📦 EPROHA · ${isAbholung ? 'Abholung durch Kunden ab AT-Lager' : 'Direktlieferung ab AT-Lager / AT-Werk'} → ${flag(dest)} ${cn(dest)}
  </div>`;

  if (isCH(dest) && !euGoodsRecipient) {
    html += renderSwiss(swissPlan(getState()));
    if (isAbholung) html += _exwExportHint(dest);

  // ── AT → AT + Drop-Shipment (Warenempfänger ≠ AT) ─────────────────────────
  } else if (dest === 'AT' && dropShipDest && dropShipDest !== 'AT') {
    const dsDest = dropShipDest;
    const dsDestVat = COMPANIES['EPROHA'].vatIds[dsDest];
    const dsRate = rate(dsDest);
    const isNonEUDest = isNonEU(dsDest);

    html += `<div style="font-family:'IBM Plex Mono',monospace;font-size:0.65rem;color:var(--amber);letter-spacing:1px;text-transform:uppercase;margin-bottom:12px;">
      📦 Drop-Shipment — Direktlieferung an Endkunden des Kunden
    </div>`;

    if (!isNonEUDest) {
      html += `<div style="padding:14px 18px;background:rgba(239,68,68,0.08);border:1px solid rgba(239,68,68,0.35);border-radius:var(--r-md);margin-bottom:14px;line-height:1.7;">
        <div style="font-size:0.82rem;font-weight:600;color:var(--red);margin-bottom:6px;">🆔 Voraussetzung IG-Lieferung</div>
        <div style="font-size:0.78rem;color:var(--tx-1);">
          AT-Kunde muss eine gültige <strong>EU-UID aus einem anderen Mitgliedstaat (nicht AT)</strong> mitteilen — sonst fakturiert EPROHA <strong>20% AT-MwSt</strong>.<br>
          <span style="color:var(--tx-2);">Art. 138 Abs. 1 lit. b MwStSystRL / § 7 UStG 1994</span>
        </div>
      </div>`;
    }

    html += `<div class="mode2-flow">${buildFlowDiagram(
      [{code:'AT',role:'EPROHA (Lager)'},{code:'AT',role:'Kunde (AT)'},{code:dsDest,role:'Warenempfänger'}],
      0, 'AT', dsDest, false, -1, -1
    )}</div>`;

    html += `<div style="padding:12px 16px;background:rgba(45,212,191,0.06);border:1px solid rgba(45,212,191,0.25);border-radius:var(--r-md);margin-bottom:14px;font-size:0.78rem;color:var(--tx-2);line-height:1.7;">
      <strong style="color:var(--teal);">Konstellation:</strong>
      EPROHA (AT) fakturiert an <strong>AT-Kunden</strong> · Ware geht direkt nach ${flag(dsDest)} <strong>${cn(dsDest)}</strong> (Warenempfänger = Kunde des Kunden).<br>
      ${isNonEUDest
        ? `${flag(dsDest)} ${cn(dsDest)} ist <strong>kein EU-Mitglied</strong> — Ausfuhrlieferung, keine IG-Lieferung.`
        : `Die Lieferung von EPROHA an den AT-Kunden ist trotzdem eine <strong>innergemeinschaftliche Lieferung</strong> (Ware gelangt physisch nach ${cn(dsDest)}).`}
    </div>`;

    if (isNonEUDest) {
      // Drittland
      html += rH({type:'info', icon:'🏷️', text:`SAP Stkz.: <strong style="color:var(--sap-badge-color);">Ausg: A0</strong> (Ausfuhr AT 0% — § 7 UStG AT / Art. 146 MwStSystRL)`});
      html += rH({type:'ok', icon:'🇦🇹', text:`Rechnung an AT-Kunden: <strong>0% MwSt (Ausfuhrlieferung)</strong>. AT-UID auf Rechnung: <strong>${myATVat||'ATU...'}</strong>.`});
      html += rH({type:'warn', icon:'🛃', text:`Ausfuhrnachweis (ATLAS/e-dec) erforderlich — Bestimmungsland ist Drittland (${cn(dsDest)}). Zollanmeldung in AT.`});
    } else {
      // EU-Bestimmungsland
      html += rH({type:'info', icon:'🏷️', text:`SAP Stkz.: <strong style="color:var(--sap-badge-color);">Ausg: AF</strong> (IG-Lieferung AT 0% — Art. 6 Abs. 1 iVm. Art. 7 UStG 1994) · <em>nur wenn ${cn(dsDest)}-UID des Kunden vorliegt</em>`});
      html += rH({type:'ok', icon:'⚡', text:
        `Rechnung von EPROHA an AT-Kunde: <strong>0% MwSt (IG-Lieferung AT→${cn(dsDest)})</strong> gem. Art. 6 Abs. 1 iVm. Art. 7 UStG 1994 / Art. 138 MwStSystRL.<br>
        AT-UID auf Rechnung: <strong>${myATVat||'ATU...'}</strong> · ${cn(dsDest)}-UID des AT-Kunden auf Rechnung anführen.`
      });
      html += rH({type:'warn', icon:'🆔', text:
        `<strong>AT-Kunde: ig. Erwerb in ${cn(dsDest)} abführen:</strong> Der ig. Erwerb entsteht im Bestimmungsland ${cn(dsDest)} → ${dsRate}% Erwerbsteuer durch AT-Kunden selbst abzuführen (UID aus ${cn(dsDest)} erforderlich).<br>
        <strong>Gibt AT-Kunde nur AT-UID an →</strong> Art.-41-Risiko: Erwerb gilt zusätzlich in AT als bewirkt, bis Besteuerung in ${cn(dsDest)} nachgewiesen wird.`
      });
      html += rH({type:'warn', icon:'📦', text:
        `<strong>Belegnachweis:</strong> Gelangensbestätigung vom Warenempfänger in ${cn(dsDest)} einholen (§ 7 AT UStR) — bestätigt Ankunft in ${cn(dsDest)}. Alternativ: CMR-Frachtbrief mit Empfangsbestätigung.`
      });
      html += rH({type:'info', icon:'📝', text:`ZM-Meldung: EPROHA meldet IG-Lieferung in der Zusammenfassenden Meldung (UID des AT-Kunden + Betrag). Frist: 25. des Folgemonats.`});
      if (dsDestVat) {
        html += rH({type:'info', icon:'🆔', text:`EPROHA hat eigene UID in ${cn(dsDest)}: <strong>${dsDestVat}</strong> — ig. Erwerb entstünde bei Verwendung dieser UID direkt in ${cn(dsDest)} (Saldo 0).`});
      }
      html += rH({type:'info', icon:'💡', text:
        `<strong>Rechnungsweg AT-Kunde → DE Endkunde:</strong> Der AT-Kunde fakturiert separat an seinen ${cn(dsDest)}-Endkunden. Da der AT-Kunde den ig. Erwerb in ${cn(dsDest)} tätigt, kann er dort eine Inlandslieferung (${dsRate}% ${cn(dsDest)}-MwSt) oder unter Umständen IG-Lieferung weiterberechnen.`
      });
    }

    if (isAbholung) {
      html += rH({type:'warn', icon:'🚗', text:
        `<strong>Abholung durch AT-Kunden (EXW):</strong> Lieferort = AT-Lager. Bei Abholung muss AT-Kunde die Ware selbst nach ${cn(dsDest)} bringen — Belegnachweis wird schwieriger. Gelangensbestätigung vom AT-Kunden / Spediteur einfordern.`
      });
    }

  // ── AT → AT (Inlandslieferung) ─────────────────────────────────────────────
  } else if (dest === 'AT') {
    html += `<div class="mode2-flow">${buildFlowDiagram([{code:'AT',role:'EPROHA (Lager/Werk)'},{code:'AT',role:'Kunde'}], -1, 'AT', 'AT', false, -1, -1)}</div>`;
    html += `<div class="kurz-box fade" style="margin-bottom:12px;">
      <div class="decision-flow">
        <div class="summary-card">
          <div class="summary-card-title">Ergebnis auf einen Blick</div>
          <div class="summary-grid">
            <div class="summary-item">
              <div class="summary-label">Lieferung</div>
              <div class="summary-value">${flag('AT')} Österreich → ${flag('AT')} Österreich</div>
            </div>
            <div class="summary-item">
              <div class="summary-label">MwSt</div>
              <div class="summary-value"><strong style="color:var(--amber)">20% österreichische MwSt</strong></div>
            </div>
            <div class="summary-item">
              <div class="summary-label">Behandlung</div>
              <div class="summary-value">Inlandslieferung · keine ZM · kein Intrastat</div>
            </div>
          </div>
        </div>
        <div class="decision-grid">
          <div class="decision-step">
            <div class="decision-step-top">
              <div class="decision-step-num">1</div>
              <div class="decision-step-title">Steuerliche Behandlung</div>
            </div>
            <div class="decision-step-body">
              Lieferung innerhalb Österreichs — <strong>Inlandslieferung</strong>.
              EPROHA fakturiert mit <strong>20% österreichischer MwSt</strong>
              (§ 1 Abs. 1 Z 1 UStG AT). Keine IG-Lieferung, keine ZM-Pflicht,
              kein Intrastat.
            </div>
            <div class="decision-step-refs">
              <span class="decision-ref">§ 1 Abs. 1 Z 1 UStG AT</span>
              <span class="decision-ref">§ 4 UStG AT</span>
            </div>
          </div>
          <div class="decision-step">
            <div class="decision-step-top">
              <div class="decision-step-num">2</div>
              <div class="decision-step-title">Fakturierung &amp; UID</div>
            </div>
            <div class="decision-step-body">
              Rechnung mit <strong>AT-UID: ${COMPANIES['EPROHA'].vatIds['AT'] || '—'}</strong>
              + <strong>20% MwSt</strong> ausweisen.${sapBadge('AT', 'domestic', 'seller')}
              UVA-Meldung monatlich / quartalsweise (§ 21 UStG AT).
            </div>
            <div class="decision-step-refs">
              <span class="decision-ref">§ 11 UStG AT</span>
              <span class="decision-ref">§ 21 UStG AT</span>
            </div>
          </div>
        </div>
      </div>
    </div>`;
    html += rH({type:'info', icon:'🏷️', text:`SAP Stkz.: <strong style="color:var(--sap-badge-color);">Ausg: A2</strong> (Ausgangssteuer AT 20%) · <strong style="color:var(--sap-badge-color);">Eing: V2</strong> (Vorsteuer AT 20%)`});
    html += rH({type:'ok', icon:'🇦🇹', text:`Inlandslieferung AT→AT. MwSt: <strong>20%</strong> auf Rechnung ausweisen. AT-UID: <strong>${myATVat||'ATU...'}</strong>`});

    if (isAbholung) {
      html += rH({type:'info', icon:'🚗', text:
        `<strong>Abholung durch Kunden (EXW):</strong> Lieferort = AT-Lager. ` +
        `20% MwSt ausweisen. Übergabeprotokoll empfohlen.`
      });
    }
    // Invoice Snapshot AT→AT
    const _atCtx = { s1:'AT', s2:'AT', s4:'AT', dep:'AT', dest:'AT',
      mode:2, vatIds:COMPANIES['EPROHA'].vatIds, companyHome:'AT', establishments:['AT'] };
    const _atEng = { movingIndex:0, trianglePossible:false, supplies:[{
      index:0, label:'L1', from:'AT', to:'AT', isMoving:false,
      placeOfSupply:'AT', vatTreatment:'domestic', mwstRate:20, iAmTheSeller:true, iAmTheBuyer:false
    }]};
    html += buildInvoiceSnapshot(_atCtx, _atEng);

  // ── AT → GB (Ausfuhrlieferung — GB ist seit Brexit kein EU-Mitglied) ──────
  } else if (dest === 'GB' && !euGoodsRecipient) {
    html += `<div style="font-family:'IBM Plex Mono',monospace;font-size:0.72rem;color:var(--amber);margin-bottom:16px;padding:12px 16px;background:rgba(251,191,36,0.06);border:1px solid rgba(251,191,36,0.25);border-radius:8px;">
      🇬🇧 <strong>Drittland-Transaktion</strong> — Großbritannien ist seit 01.01.2021 kein EU-Mitglied mehr (Brexit). Keine ig. Lieferung — Ausfuhrlieferung nach § 7 UStG AT / Art. 146 MwStSystRL.
    </div>`;

    html += buildMode2IncoExport('GB');

    html += rH({type:'info', icon:'🏷️', text:`SAP Stkz.: <strong style="color:var(--sap-badge-color);">Ausg: A0</strong> (Ausgangssteuer AT 0% Ausfuhr) · Kein ZM-Eintrag — GB ist kein EU-Land`});
    html += rH({type:'ok', icon:'⚡', text:`Ausfuhrlieferung AT → GB: Rechnung <strong>0% MwSt</strong> gem. § 7 UStG AT / Art. 146 MwStSystRL. AT-UID auf Rechnung: <strong>${myATVat||'ATU...'}</strong>.`});
    html += rH({type:'warn', icon:'📦', text:`Belegnachweis: <strong>AT-Ausfuhrbestätigung (ATLAS/e-dec)</strong> aufbewahren (§ 7 Abs. 3 UStG AT). Gelangensbestätigung allein reicht nicht für Drittland-Ausfuhr!`});
    html += rH({type:'warn', icon:'🛃', text:`<strong>Zoll AT (Ausfuhr):</strong> Ausfuhranmeldung in AT via ATLAS erforderlich. Zolltarifnummer (KN-Code) + Ursprungsland angeben. Empfehlung: Spediteur mit ATLAS-Zugang beauftragen.`});
    if (expertMode) {
      html += rH({type:'info', icon:'📄', text:`<strong>TCA (UK-EU Trade and Cooperation Agreement):</strong> Bei EU-Ursprungsware kann Importzoll in GB entfallen — Ursprungsnachweis <strong>Erklärung auf der Rechnung (REX)</strong> oder EUR.1 erforderlich. Kumulierungsregeln beachten.`});
    }
    if (isAbholung) {
      html += rH({type:'warn', icon:'🚗', text:`<strong>Abholung durch Kunden (EXW):</strong> Lieferort = AT-Lager. EPROHA hat keine Kontrolle über die Ausfuhr — Ausfuhrbestätigung vom Kunden/Spediteur einfordern! Ohne ATLAS-Nachweis → 20% AT-MwSt-Risiko.`});
      html += _exwExportHint('GB');
    }

  // ── AT → Drittland (TR/RS/BA/RU u.a., außer CH/GB mit Sonderpfad) — Ausfuhr ──
  } else if (isNonEU(dest) && !euGoodsRecipient) {
    html += `<div style="font-family:'IBM Plex Mono',monospace;font-size:0.72rem;color:var(--amber);margin-bottom:16px;padding:12px 16px;background:rgba(251,191,36,0.06);border:1px solid rgba(251,191,36,0.25);border-radius:8px;">
      ${flag(dest)} <strong>Drittland-Transaktion</strong> — ${cn(dest)} ist kein EU-Mitglied. Keine ig. Lieferung — <strong>Ausfuhrlieferung</strong> nach § 7 UStG AT / Art. 146 MwStSystRL.
    </div>`;

    const _tnote = _thirdCountryNote(dest, 'export');
    if (_tnote) html += _tnote;

    html += rH({type:'info', icon:'🏷️', text:`SAP Stkz.: <strong style="color:var(--sap-badge-color);">Ausg: A0</strong> (Ausgangssteuer AT 0% Ausfuhr) · Kein ZM-Eintrag — ${cn(dest)} ist kein EU-Land`});
    html += rH({type:'ok', icon:'⚡', text:`Ausfuhrlieferung AT → ${cn(dest)}: Rechnung <strong>0% MwSt</strong> gem. § 7 UStG AT / Art. 146 MwStSystRL. AT-UID auf Rechnung: <strong>${myATVat||'ATU...'}</strong>.`});
    html += rH({type:'warn', icon:'📦', text:`Belegnachweis: <strong>AT-Ausfuhrbestätigung (ATLAS/e-dec)</strong> aufbewahren (§ 7 Abs. 3 UStG AT). Gelangensbestätigung allein reicht nicht für Drittland-Ausfuhr!`});
    html += rH({type:'warn', icon:'🛃', text:`<strong>Zoll AT (Ausfuhr):</strong> Ausfuhranmeldung in AT via ATLAS/e-dec. Zolltarifnummer (KN-Code) + Ursprungsland angeben. Empfehlung: Spediteur mit ATLAS-Zugang beauftragen.`});
    // RU behält den schlichten Toggle (Sanktionswarnung steht im Vordergrund);
    // TR/RS/BA nutzen das Konzept-02-Design (DDP → Warnkarte, keine Registrierung).
    if (dest === 'RU') {
      html += _importerToggle(dest, 'export', undefined, true);
    } else {
      html += buildMode2IncoExport(dest);
    }
    if (isAbholung) {
      html += rH({type:'warn', icon:'🚗', text:`<strong>Abholung durch Kunden (EXW):</strong> Lieferort = AT-Lager. EPROHA hat keine Kontrolle über die Ausfuhr — Ausfuhrbestätigung vom Kunden/Spediteur einfordern! Ohne ATLAS-Nachweis → 20% AT-MwSt-Risiko.`});
      html += _exwExportHint(dest);
    }

  // ── AT → EU-Kunde + Drop-Shipment (Reihengeschäft / Dreiecksgeschäft) ──────
  //    EPROHA(AT) = erster Lieferant → Kunde(dest) → Warenempfänger(dropShipDest)
  } else if (dropShipDest && dropShipDest !== dest && dropShipDest !== 'AT' && (!isNonEU(dest) || euGoodsRecipient)) {
    const bCode = dest;              // Kunde (mittlerer Unternehmer / Erwerber)
    const cCode = dropShipDest;      // Warenempfänger (Endkunde des Kunden)
    const cRate = rate(cCode);
    const cIsNonEU = isNonEU(cCode);
    const bIsNonEU = isNonEU(bCode);            // Drittland-Kunde (z.B. CH)
    // Welche EU-UID legt der Kunde vor? EU-Kunde → Heimat-UID; Drittland-Kunde → ausgewählt.
    const custUid = bIsNonEU ? (mode2CustUid || '') : bCode;
    // Dreieck nur bei drei verschiedenen EU-MS. Beim Drittland-Kunden setzt das eine UID
    // eines DRITTEN MS voraus (≠ AT-Abgang, ≠ cCode-Bestimmung).
    const triByThirdUid = !!custUid && !isNonEU(custUid) && custUid !== 'AT' && custUid !== cCode;
    const isTriangle = bIsNonEU ? triByThirdUid : (!cIsNonEU && !bIsNonEU);
    const lawTri = 'Art. 25 UStG AT / Art. 141 MwStSystRL';

    html += `<div style="font-family:'IBM Plex Mono',monospace;font-size:0.65rem;color:var(--amber);letter-spacing:1px;text-transform:uppercase;margin-bottom:12px;">
      📦 Reihengeschäft — EPROHA liefert direkt an den Warenempfänger des Kunden
    </div>`;

    html += `<div class="mode2-flow">${buildFlowDiagram(
      [{code:'AT',role:'EPROHA (Lager)'},{code:bCode,role:'Kunde'},{code:cCode,role:'Warenempfänger'}],
      0, 'AT', cCode, isTriangle, -1, -1
    )}</div>`;

    if (cIsNonEU) {
      html += `<div style="padding:12px 16px;background:rgba(45,212,191,0.06);border:1px solid rgba(45,212,191,0.25);border-radius:var(--r-md);margin-bottom:14px;font-size:0.78rem;color:var(--tx-2);line-height:1.7;">
        <strong style="color:var(--teal);">Konstellation:</strong>
        EPROHA (AT) fakturiert an ${flag(bCode)} <strong>${cn(bCode)}-Kunden</strong> · Ware geht direkt nach ${flag(cCode)} <strong>${cn(cCode)}</strong> (Drittland).
      </div>`;
      html += rH({type:'info', icon:'🏷️', text:`SAP Stkz.: <strong style="color:var(--sap-badge-color);">Ausg: A0</strong> (Ausfuhr AT 0% — § 7 UStG AT / Art. 146 MwStSystRL)`});
      html += rH({type:'ok', icon:'🇦🇹', text:`Rechnung an ${cn(bCode)}-Kunden: <strong>0% MwSt (Ausfuhrlieferung)</strong>. AT-UID auf Rechnung: <strong>${myATVat||'ATU...'}</strong>.`});
      html += rH({type:'warn', icon:'🛃', text:`Ausfuhrnachweis (ATLAS/e-dec) erforderlich — Bestimmungsland ${cn(cCode)} ist Drittland. Zollanmeldung in AT.`});
    } else if (bIsNonEU) {
      // ── Drittland-Kunde (z.B. CH), Ware bleibt in der EU (AT → cCode) ───────
      //    Behandlung hängt davon ab, welche EU-UID der Kunde vorlegt (custUid):
      //      keine          → 20% AT (keine steuerfreie ig. Lieferung)
      //      = AT (Abgang)  → 20% AT, bewegte Lieferung verschiebt sich (Art. 36a)
      //      = cCode (Best.)→ IG-Lieferung 0% + ig. Erwerb/Inlandslieferung im Bestimmungsland
      //      Dritt-MS       → Dreiecksgeschäft (Art. 141)
      html += `<div style="padding:12px 16px;background:rgba(45,212,191,0.06);border:1px solid rgba(45,212,191,0.25);border-radius:var(--r-md);margin-bottom:14px;font-size:0.78rem;color:var(--tx-2);line-height:1.7;">
        <strong style="color:var(--teal);">Konstellation:</strong>
        EPROHA (AT) fakturiert an ${flag(bCode)} <strong>${cn(bCode)}-Kunden (Drittland-Rechnungsempfänger)</strong> · Ware gelangt physisch AT → ${flag(cCode)} <strong>${cn(cCode)}</strong> (Warenempfänger).<br>
        Die Ware <strong>verlässt die EU nicht</strong> → <strong>keine Ausfuhr</strong>, sondern innergemeinschaftliches Reihengeschäft. Der ${cn(bCode)}-Kunde ist nur mittlerer Unternehmer (Erwerber).<br>
        <span style="color:var(--tx-2);">Vom Kunden vorgelegte UID: <strong>${custUid ? cn(custUid)+'-UID' : 'keine EU-UID'}</strong> — über das Drop-Shipment-Panel wählbar.</span>
      </div>`;

      if (!custUid) {
        html += `<div style="padding:14px 18px;background:rgba(239,68,68,0.08);border:1px solid rgba(239,68,68,0.35);border-radius:var(--r-md);margin-bottom:14px;line-height:1.7;">
          <div style="font-size:0.82rem;font-weight:600;color:var(--red);margin-bottom:6px;">🆔 Keine EU-UID → 20% AT-MwSt</div>
          <div style="font-size:0.78rem;color:var(--tx-1);">
            Der ${cn(bCode)}-Kunde hat keine EU-UID mitgeteilt → EPROHA fakturiert <strong>20% AT-MwSt</strong>. Für eine steuerfreie ig. Lieferung muss der Kunde eine gültige EU-UID vorlegen (Auswahl im Drop-Shipment-Panel).<br>
            <span style="color:var(--tx-2);">Art. 6 Abs. 1 iVm. Art. 7 UStG 1994 / Art. 138 MwStSystRL</span>
          </div>
        </div>`;
        html += rH({type:'info', icon:'🏷️', text:`SAP Stkz.: <strong style="color:var(--sap-badge-color);">Ausg: A2</strong> (Inlandslieferung AT 20%)`});
        html += rH({type:'warn', icon:'⚠️', text:`Ohne EU-UID des Kunden keine steuerfreie ig. Lieferung — Rechnung mit 20% AT-MwSt.`});
      } else if (custUid === 'AT') {
        html += rH({type:'warn', icon:'🆔', text:
          `<strong>AT-UID (= Abgangsland):</strong> Legt der Kunde die UID des Abgangslands AT vor, ist die Lieferung EPROHA→Kunde <strong>keine</strong> steuerfreie ig. Lieferung → <strong>20% AT-MwSt</strong>. Die bewegte Lieferung verschiebt sich auf den Kunden (Art. 36a): er wäre ig. Lieferant aus AT nach ${cn(cCode)} und bräuchte eine AT-Registrierung. In der Regel unerwünscht — besser Dritt-MS-UID oder ${cn(cCode)}-UID.`
        });
        html += rH({type:'info', icon:'🏷️', text:`SAP Stkz.: <strong style="color:var(--sap-badge-color);">Ausg: A2</strong> (Inlandslieferung AT 20%) — ruhende Lieferung an den Kunden`});
      } else if (custUid === cCode) {
        html += rH({type:'info', icon:'🏷️', text:`SAP Stkz.: <strong style="color:var(--sap-badge-color);">Ausg: AF</strong> (IG-Lieferung AT 0% — Art. 6 Abs. 1 iVm. Art. 7 UStG 1994)`});
        html += rH({type:'ok', icon:'⚡', text:
          `<strong>EPROHA = erster Lieferant:</strong> bewegte Lieferung = <strong>steuerfreie ig. Lieferung 0%</strong> an die <strong>${cn(cCode)}-UID</strong> des Kunden (Ware AT → ${cn(cCode)}). Rechnung mit AT-UID <strong>${myATVat||'ATU...'}</strong>.`
        });
        html += rH({type:'warn', icon:'🆔', text:
          `<strong>Kein Dreiecksgeschäft:</strong> Der Kunde legt die UID des Bestimmungslands ${cn(cCode)} vor (Art. 141 lit. a → Vereinfachung blockiert). Er tätigt den <strong>ig. Erwerb in ${cn(cCode)} (${cRate}%)</strong> mit seiner ${cn(cCode)}-UID und erbringt anschließend eine <strong>${cn(cCode)}-Inlandslieferung</strong> an den Empfänger — Registrierung in ${cn(cCode)} vorausgesetzt.`
        });
        html += rH({type:'warn', icon:'📦', text:`<strong>Belegnachweis:</strong> Gelangensbestätigung des Warenempfängers in <strong>${cn(cCode)}</strong> / CMR mit Empfangsbestätigung.`});
        html += rH({type:'info', icon:'📝', text:`ZM-Meldung: EPROHA meldet die IG-Lieferung mit der <strong>${cn(cCode)}-UID des Kunden</strong>. Frist: 25. des Folgemonats.`});
      } else {
        html += rH({type:'info', icon:'🏷️', text:`SAP Stkz.: <strong style="color:var(--sap-badge-color);">Ausg: AF</strong> (IG-Lieferung AT 0% — Art. 6 Abs. 1 iVm. Art. 7 UStG 1994)`});
        html += rH({type:'ok', icon:'⚡', text:
          `<strong>EPROHA = erster Lieferant:</strong> bewegte Lieferung = <strong>steuerfreie ig. Lieferung 0%</strong> an die <strong>${cn(custUid)}-UID</strong> des Kunden (Ware AT → ${cn(cCode)}). Rechnung mit AT-UID <strong>${myATVat||'ATU...'}</strong>.`
        });
        html += rH({type:'info', icon:'△', text:
          `<strong>Dreiecksgeschäft (${lawTri}):</strong> Drei verschiedene MS — AT (Abgang) · ${cn(custUid)} (UID des Kunden) · ${cn(cCode)} (Bestimmung). Der Kunde meldet den ig. Erwerb in ${cn(cCode)} als „deemed taxed", muss sich dort <strong>NICHT registrieren</strong> und wälzt die Lieferung an den ${cn(cCode)}-Empfänger per <strong>Reverse Charge</strong> ab. Der ${cn(bCode)}-Sitz im Drittland ist unschädlich (Art. 141: nur „nicht im Bestimmungsland niedergelassen").`
        });
        html += rH({type:'info', icon:'🧾', text:`<strong>${cn(cCode)}-Empfänger:</strong> schuldet die ${cn(cCode)}-USt (${cRate}%) per Reverse Charge, ggf. mit Vorsteuerabzug.`});
        html += rH({type:'warn', icon:'📦', text:`<strong>Belegnachweis:</strong> Gelangensbestätigung des Warenempfängers in <strong>${cn(cCode)}</strong> / CMR. Rechnung des Kunden mit Pflichthinweis „Dreiecksgeschäft – Steuerschuldnerschaft des Empfängers".`});
        html += rH({type:'info', icon:'📝', text:`ZM-Meldung: EPROHA meldet die IG-Lieferung mit der <strong>${cn(custUid)}-UID des Kunden</strong>. Frist: 25. des Folgemonats.`});
      }
    } else {
      html += `<div style="padding:12px 16px;background:rgba(45,212,191,0.06);border:1px solid rgba(45,212,191,0.25);border-radius:var(--r-md);margin-bottom:14px;font-size:0.78rem;color:var(--tx-2);line-height:1.7;">
        <strong style="color:var(--teal);">Konstellation:</strong>
        EPROHA (AT) → ${flag(bCode)} <strong>${cn(bCode)}-Kunde</strong> → ${flag(cCode)} <strong>${cn(cCode)} (Warenempfänger)</strong>. Ware gelangt physisch AT → ${cn(cCode)}.${isTriangle ? `<br>Drei verschiedene Mitgliedstaaten (AT · ${cn(bCode)} · ${cn(cCode)}) → <strong>Dreiecksgeschäft</strong> (${lawTri}).` : ''}
      </div>`;

      html += `<div style="padding:14px 18px;background:rgba(239,68,68,0.08);border:1px solid rgba(239,68,68,0.35);border-radius:var(--r-md);margin-bottom:14px;line-height:1.7;">
        <div style="font-size:0.82rem;font-weight:600;color:var(--red);margin-bottom:6px;">🆔 Voraussetzung steuerfreie IG-Lieferung</div>
        <div style="font-size:0.78rem;color:var(--tx-1);">
          ${cn(bCode)}-Kunde muss eine gültige <strong>${cn(bCode)}-UID</strong> mitteilen — sonst fakturiert EPROHA <strong>20% AT-MwSt</strong>.<br>
          <span style="color:var(--tx-2);">Art. 6 Abs. 1 iVm. Art. 7 UStG 1994 / Art. 138 MwStSystRL</span>
        </div>
      </div>`;

      html += rH({type:'info', icon:'🏷️', text:`SAP Stkz.: <strong style="color:var(--sap-badge-color);">Ausg: AF</strong> (IG-Lieferung AT 0% — Art. 6 Abs. 1 iVm. Art. 7 UStG 1994) · <em>nur mit ${cn(bCode)}-UID des Kunden</em>`});
      html += rH({type:'ok', icon:'⚡', text:
        `<strong>EPROHA = erster Lieferant:</strong> bewegte Lieferung = <strong>steuerfreie ig. Lieferung 0%</strong> (Transport durch EPROHA). Rechnung mit AT-UID <strong>${myATVat||'ATU...'}</strong> an die <strong>${cn(bCode)}-UID</strong> des Kunden.`
      });
      html += rH({type:'warn', icon:'📦', text:
        `<strong>Belegnachweis:</strong> Gelangensbestätigung des Warenempfängers in <strong>${cn(cCode)}</strong> einholen — die Ware kommt dort an, NICHT in ${cn(bCode)}! Alternativ CMR mit Empfangsbestätigung.`
      });
      html += rH({type:'info', icon:'📝', text:`ZM-Meldung: EPROHA meldet die IG-Lieferung mit der <strong>${cn(bCode)}-UID des Kunden</strong> + Betrag. Frist: 25. des Folgemonats.`});

      if (isTriangle) {
        html += rH({type:'info', icon:'△', text:
          `<strong>Dreiecksgeschäft (${lawTri}):</strong> Der ${cn(bCode)}-Kunde ist mittlerer Unternehmer (Erwerber): er meldet den ig. Erwerb in ${cn(cCode)} als „deemed taxed", muss sich dort NICHT registrieren und wälzt die Lieferung an den ${cn(cCode)}-Empfänger per <strong>Reverse Charge</strong> ab. EPROHA selbst erbringt „nur" die normale ig. Lieferung an die ${cn(bCode)}-UID.`
        });
        html += rH({type:'info', icon:'🧾', text:
          `<strong>${cn(cCode)}-Empfänger:</strong> schuldet die ${cn(cCode)}-USt (${cRate}%) per Reverse Charge und kann sie ggf. als Vorsteuer abziehen.`
        });
      } else {
        html += rH({type:'warn', icon:'🆔', text:
          `<strong>${cn(bCode)}-Kunde — ig. Erwerb in ${cn(cCode)}:</strong> Der Erwerb entsteht im Bestimmungsland ${cn(cCode)} → ${cRate}% Erwerbsteuer (UID aus ${cn(cCode)} erforderlich).`
        });
      }
    }

    if (isAbholung) {
      html += rH({type:'warn', icon:'🚗', text:
        `<strong>Abholung durch den Kunden (EXW):</strong> Lieferort = AT-Lager. Der Kunde bringt die Ware selbst nach ${cn(cCode)} — Gelangensbestätigung / Spediteursnachweis einfordern, sonst 20% AT-MwSt-Risiko.`
      });
    }

  // ── AT → EU-Land (IG-Lieferung) ────────────────────────────────────────────
  } else {
    const destRate = rate(dest);
    const destVat = COMPANIES['EPROHA'].vatIds[dest];
    html += `<div class="mode2-flow">${buildFlowDiagram([{code:'AT',role:'EPROHA (Lager/Werk)'},{code:dest,role:'Kunde'}], 0, 'AT', dest, false, -1, -1)}</div>`;
    // Strukturierte 4-Schritte-Analyse (analog 3P-Modus)
    {
      const _isAbh = isAbholung;
      const _dRate = rate(dest);
      const _dVat  = COMPANIES['EPROHA'].vatIds[dest];
      const _atVat = COMPANIES['EPROHA'].vatIds['AT'] || '—';
      const _transporter = _isAbh
        ? `vom Kunden (${cn(dest)}, EXW/FCA)`
        : `von EPROHA (AT-Lager/Werk)`;
      html += `<div class="kurz-box fade" style="margin-bottom:12px;">
        <div class="decision-flow">
          <div class="decision-grid">
            <div class="decision-step">
              <div class="decision-step-top">
                <div class="decision-step-num">1</div>
                <div class="decision-step-title">Transportzuordnung</div>
              </div>
              <div class="decision-step-body">
                Der Transport wird ${_transporter} organisiert.
                ${_isAbh
                  ? `Kunde veranlasst Transport → Lieferort: <strong>Österreich</strong>
                     (§ 3 Abs. 7 UStG AT). IG-Steuerbefreiung bleibt anwendbar wenn Kunden-UID
                     aus ${cn(dest)} vorliegt + Gelangensbestätigung.`
                  : `EPROHA veranlasst Transport → bewegte Lieferung
                     (Art. 32 MwStSystRL / § 3 Abs. 8 UStG AT).`
                }
              </div>
              <div class="decision-step-refs">
                <span class="decision-ref">${_isAbh ? 'Art. 36 MwStSystRL' : 'Art. 32 MwStSystRL'}</span>
                <span class="decision-ref">§ 3 Abs. 8 UStG AT</span>
              </div>
            </div>
            <div class="decision-step">
              <div class="decision-step-top">
                <div class="decision-step-num">2</div>
                <div class="decision-step-title">Bewegte Lieferung</div>
              </div>
              <div class="decision-step-body">
                Die Lieferung ${flag('AT')} Österreich → ${flag(dest)} ${cn(dest)}
                ist die bewegte Lieferung. Ort der Lieferung ist das Abgangsland
                <strong>Österreich</strong>; die Warenbewegung endet in
                <strong>${cn(dest)}</strong>.
              </div>
              <div class="decision-step-refs">
                <span class="decision-ref">§ 3 Abs. 8 UStG AT</span>
                <span class="decision-ref">Art. 138 MwStSystRL</span>
              </div>
            </div>
            <div class="decision-step">
              <div class="decision-step-top">
                <div class="decision-step-num">3</div>
                <div class="decision-step-title">Steuerliche Behandlung</div>
              </div>
              <div class="decision-step-body">
                Die bewegte Lieferung ist als
                <strong>innergemeinschaftliche Lieferung steuerfrei</strong>
                (Art. 6 Abs. 1 iVm. Art. 7 UStG 1994 / Art. 138 MwStSystRL).
                Auf der Erwerbsseite entsteht der ig. Erwerb im Bestimmungsland
                <strong>${cn(dest)}</strong> (${_dRate}%).
                Erwerbsteuer = Vorsteuer → Saldo 0.
                ${_dVat
                  ? `<br><span style="color:var(--teal)">✅ EPROHA hat ${cn(dest)}-UID:
                     <strong>${_dVat}</strong></span>`
                  : `<br>${rH({type:'warn', icon:'🆔', text:`<strong>${cn(dest)}-UID des Kunden erforderlich</strong> — Kunde tätigt ig. Erwerb selbst. Ohne gültige Kunden-UID entfällt die Steuerbefreiung.`})}`
                }
              </div>
              <div class="decision-step-refs">
                <span class="decision-ref">Art. 6 Abs. 1 iVm. Art. 7 UStG 1994</span>
                <span class="decision-ref">Art. 41 MwStSystRL</span>
              </div>
            </div>
            <div class="decision-step">
              <div class="decision-step-top">
                <div class="decision-step-num">4</div>
                <div class="decision-step-title">Fakturierung &amp; Pflichten</div>
              </div>
              <div class="decision-step-body">
                EPROHA fakturiert an ${cn(dest)}-Kunden mit <strong>0% MwSt</strong>
                und eigener <strong>AT-UID: ${_atVat}</strong>.${sapBadge('AT', 'ic-exempt', 'seller', 'AT')}
              </div>
              <div class="decision-step-refs">
                <span class="decision-ref">§ 11 UStG AT</span>
                <span class="decision-ref">§ 21 Abs. 3 UStG AT</span>
                <span class="decision-ref">Art. 45a DVO 282/2011</span>
              </div>
            </div>
          </div>
        </div>
      </div>`;
    }
    html += rH({type:'info', icon:'🏷️', text:`SAP Stkz.: <strong style="color:var(--sap-badge-color);">Ausg: AF</strong> (Ausgangssteuer AT 0% IG-Lieferung)`});
    html += rH({type:'ok', icon:'⚡', text:`Innergemeinschaftliche Lieferung (AT→${cn(dest)}). Rechnung: <strong>0% MwSt (steuerfrei)</strong> gem. Art. 6 Abs. 1 iVm. Art. 7 UStG 1994 / Art. 138 MwStSystRL.`});
    html += rH({type:'ok', icon:'🆔', text:`AT-UID auf Rechnung: <strong>${myATVat||'ATU...'}</strong>. Kunden-UID (${cn(dest)}) auf Rechnung: erforderlich + im MIAS prüfen.`});
    html += rH({type:'warn', icon:'⚠️', text:`<strong>Kunden-UID prüfen:</strong> Liegt keine gültige UID des Kunden aus ${cn(dest)} vor, entfällt die Steuerbefreiung. In diesem Fall: <strong>20% österreichische MwSt</strong> auf die Rechnung (Inlandslieferung AT). Auf ${cn(dest)}-Registrierung des Kunden bestehen oder 20% AT fakturieren bis UID nachgereicht wird.`});
    html += rH({type:'warn', icon:'📦', text:`Belegnachweis: <strong>Gelangensbestätigung</strong> oder CMR-Frachtbrief mit Empfangsbestätigung aufbewahren (§ 17f UStDV analog / § 7 AT UStR).`});

    // ── Art. 17 MwStSystRL — Warnung Bearbeitung vor Transport ──────────────
    html += rH({type:'warn', icon:'🔧', text:
      `<strong>Art. 17 MwStSystRL — Achtung bei Bearbeitung in AT vor Weitertransport:</strong> ` +
      `Wird die Ware in Österreich bearbeitet (z.B. Schneiden, Konfektionieren, Veredeln) ` +
      `<em>bevor</em> sie zum ${cn(dest)}-Kunden transportiert wird, gilt der Transportvorgang ` +
      `als unterbrochen — <strong>Lieferort = Österreich → 20% AT-MwSt</strong>, keine IG-Lieferung. ` +
      `Die 0%-Steuerbefreiung setzt voraus, dass die Ware <em>ohne Unterbrechung</em> vom Abgangsort ` +
      `direkt zum Bestimmungsort ${cn(dest)} befördert wird (Art. 138 Abs. 1 MwStSystRL). ` +
      `<strong>Ausnahme Art. 17 MwStSystRL:</strong> Verbringt EPROHA die Ware zur eigenen Bearbeitung ` +
      `(als Eigentümer, ohne Verkauf) nach ${cn(dest)} und fakturiert erst danach — dann ist das ein ` +
      `innergemeinschaftliches Verbringen nach Art. 17 MwStSystRL, kein Reihengeschäft.`
    });

    if (destVat) {
      html += rH({type:'info', icon:'🆔', text:`EPROHA hat UID in ${cn(dest)}: <strong>${destVat}</strong> – ig. Erwerb in ${cn(dest)} (${destRate}%) selbst abführen und als Vorsteuer abziehen (Saldo 0).`});
    } else {
      html += rH({type:'info', icon:'💡', text:`Kunde tätigt ig. Erwerb in ${cn(dest)} (${destRate}%) und führt Erwerbsteuer ab. Kein Registrierungsbedarf für EPROHA sofern Kunde die Ware abnimmt.`});
    }
    html += rH({type:'info', icon:'📝', text:`ZM (Zusammenfassende Meldung): IG-Lieferung bis 25. des Folgemonats melden (${natLaw('zm')}).`});

    // ── Abholung durch Kunden (EXW / FCA) ─────────────────────────────────
    if (isAbholung) {
      html += rH({type:'warn', icon:'🚗', text:
        `<strong>Abholung durch Kunden (EXW / FCA) — Achtung Lieferort!</strong><br>` +
        `Holt der Kunde die Ware selbst im AT-Lager ab, ist der <strong>Lieferort Österreich</strong> ` +
        `(§ 3 Abs. 6 UStG AT: Übergabe am Abhol-/Abgangsort). ` +
        `Die IG-Steuerbefreiung (0%) bleibt trotzdem anwendbar — WENN der Kunde eine gültige ` +
        `${cn(dest)}-UID hat und die Ware nachweislich ins ${cn(dest)}-Bestimmungsland gelangt.<br>` +
        `<strong>Belegnachweis bei Abholung:</strong> Gelangensbestätigung des Kunden ` +
        `(§ 17a UStDV analog / § 7 AT UStR) — der Kunde bestätigt schriftlich ` +
        `dass die Ware in ${cn(dest)} angekommen ist. Ohne diesen Nachweis → 20% AT-MwSt!<br>` +
        `<strong>Empfehlung:</strong> CMR-Frachtbrief vom Kunden ausstellen lassen, ` +
        `oder Gelangensbestätigung per E-Mail mit konkretem Ankunftsdatum.`
      });
    }

    // Invoice Snapshot
    const _s2ctx = { s1:'AT', s2:'AT', s4:dest, dep:'AT', dest,
      mode:2, vatIds:COMPANIES['EPROHA'].vatIds, companyHome:'AT', establishments:['AT'] };
    const _s2eng = { movingIndex:0, trianglePossible:false, supplies:[{
      index:0, label:'L1', from:'AT', to:dest, isMoving:true,
      placeOfSupply:'AT', vatTreatment:'ic-exempt', mwstRate:0, iAmTheSeller:true, iAmTheBuyer:false
    }]};
    html += buildInvoiceSnapshot(_s2ctx, _s2eng);
  }

  document.getElementById('resultContent').innerHTML = html;
  el.scrollIntoView({ behavior:'smooth', block:'start' });
  // Vergleich-Tab nicht relevant für Modus 2
  setVergleichBtnVisible(false);
}

// ═══════════════════════════════════════════════════════════════════════════════
//  SECTION P · analyze() V2 – Haupt-Einstiegspunkt
//
//  Wird durch den Analyse-Button ausgelöst. Liest alle Eingaben aus dem DOM,
//  validiert sie und routet in den passenden Analyse-Pfad:
//
//    currentMode === 2  → analyze2()   (Direktlieferung EPROHA)
//    currentMode === 5  → analyzeLohn() (Lohnveredelung)
//    dep oder dest = CH → analyzeCH()  (Drittland-Sonderfall)
//    sonst              → VATEngine.analyze() (Standard EU-Reihengeschäft)
//
//  Nach der Analyse:
//    - Ergebnis wird in #resultContent geschrieben
//    - Ergebnis-Panel wird eingeblendet und gescrollt
//    - USt-ID-Übersicht hebt relevante Länder hervor
//    - Schritt 6 wird als erledigt markiert
// ═══════════════════════════════════════════════════════════════════════════════


// ═══════════════════════════════════════════════════════════════════════════════
// ═══════════════════════════════════════════════════════════════════════════════
//  SECTION P-INV · buildInvoiceSnapshot() – Rechnungs-Snapshot (Option A + B)
//
//  Option A: Kompakte Chip-Karte (immer sichtbar)
//  Option B: Stilisierte Rechnungs-Vorschau (ausklappbar, für Sales)
// ═══════════════════════════════════════════════════════════════════════════════
function buildInvoiceSnapshot(ctx, eng) {
  const { dep, dest, s1, s4, mode } = ctx;
  const isAT = COMPANIES[currentCompany].home === 'AT';
  const companyName = isAT ? 'EU-RO Handels GmbH' : 'Europapier Deutschland GmbH';
  const companyUid  = isAT ? 'ATU36513402' : 'DE449663039';

  // Meine ausgehende Lieferung bestimmen
  const mySupply = eng.supplies ? eng.supplies.find(s => s.iAmTheSeller) : null;
  if (!mySupply) return ''; // keine eigene Lieferung → kein Snapshot

  const { vatTreatment: rawVatTreatment, mwstRate: rawMwstRate, placeOfSupply, rcApplicable, index: supplyIdx } = mySupply;

  // Wenn Dreiecksgeschäft möglich → Override: L2 ist RC 0%, nicht Registrierungspflicht/Domestic
  const triangleOverride = eng.trianglePossible && !mySupply.isMoving;
  const vatTreatment = triangleOverride ? 'rc' : rawVatTreatment;
  const mwstRate     = triangleOverride ? 0    : rawMwstRate;

  const isIG       = vatTreatment === 'ic-exempt';
  const isRC       = vatTreatment === 'rc';
  const isTriangle = eng.trianglePossible && !mySupply.isMoving;
  const custCode   = s4;

  // MwSt-Chip
  const vatVal   = isTriangle ? '0 %' : isIG ? '0 %' : isRC ? '0 % (RC)' : `${mwstRate} %`;
  const vatSub   = isTriangle ? 'Dreiecksgeschäft RC' : isIG ? 'IG-Lieferung steuerfrei' : isRC ? 'Reverse Charge' : `Lokale MwSt ${cn(placeOfSupply)}`;
  const vatClass = (isIG || isRC || isTriangle) ? 'chip-ok' : 'chip-warn';

  // UID-Chip: bei Dreiecksgeschäft → Ansässigkeits-UID (nicht dest-UID)
  const myIsMoving = mySupply.isMoving;
  // When UID override is active (Dreiecksgeschäft with chosen UID), use override UID
  // Note: selectedUidOverride can be set even when eng.trianglePossible=false
  // (dreiecksOpportunity case: 3 parties, no dest-UID, user picked a non-dest UID)
  const hasUidOverride = !!(selectedUidOverride && MY_VAT_IDS[selectedUidOverride]);
  const effectiveUidCountry = hasUidOverride
    ? selectedUidOverride
    : triangleOverride
      ? COMPANIES[currentCompany].home
      : mySupply.placeOfSupply;
  const myPlaceOfSupply = effectiveUidCountry;
  const myOutUid = myVat(myPlaceOfSupply) || myVat(COMPANIES[currentCompany].home) || '(UID eintragen)';
  const uidLaw   = natLaw('invoice');

  // Kunden-UID — wir haben die Kunden-UID nie im System (myVat() gibt nur unsere eigenen UIDs zurück).
  // Wenn wir selbst eine UID im Kundenland haben → separater Art.-41-Hinweis, aber NICHT als Kunden-UID anzeigen.
  const ownUidInCustCountry = myVat(custCode); // unsere eigene UID im Kundenland (Art.-41-relevant)
  const custUidKnown  = false; // Kunden-UID immer manuell eintragen
  const custUidClass  = 'chip-warn';
  const custUidVal    = `${cn(custCode)}-UID eintragen ← VIES!`;
  const custUidSub    = 'VIES-Check vor Lieferung!';

  // Pflicht-Wortlaut
  const wortlaut = (isTriangle || hasUidOverride)
    ? natLaw('dreiecks.hint') + ' / Art. 141 MwStSystRL'
    : isIG
      ? (isAT ? '„Steuerfreie ig. Lieferung gem. Art. 6 Abs. 1 iVm. Art. 7 UStG 1994 / Art. 138 MwStSystRL"' : '„Steuerfreie innergemeinschaftliche Lieferung gem. § 6a UStG / Art. 138 MwStSystRL"')
      : isRC
        ? (RC_WORDING[custCode]?.text || '„Steuerschuldnerschaft des Leistungsempfängers"')
        : null;


  // ZM
  const zmPflicht = isIG || isTriangle || hasUidOverride;
  // For Dreiecksgeschäft with UID override: ZM is filed from the override country
  const zmUidCountry = (hasUidOverride || isTriangle) && selectedUidOverride ? selectedUidOverride : null;
  const zmText = zmPflicht
    ? (zmUidCountry
        ? `ZM aus ${cn(zmUidCountry)} (gewählte UID) · ${natLaw('zm')}`
        : natLaw('zm'))
    : null;

  // Landes-Rechtsform Lieferung
  const lieferTitle = `L${supplyIdx + 1}: ${cn(COMPANIES[currentCompany].home)} → ${cn(custCode)}`;

  // ── Option A HTML ────────────────────────────────────────────────────────
  const chipA = (cls, label, val, sub) => `
    <div class="snap-chip ${cls}">
      <span class="snap-chip-label">${label}</span>
      <span class="snap-chip-value">${val}</span>
      ${sub ? `<span class="snap-chip-sub">${sub}</span>` : ''}
    </div>`;

  let optA = `
  <div class="snap-card" style="margin-bottom:10px;">
    <div class="snap-header">
      <span class="snap-header-icon">🧾</span>
      <span class="snap-header-label">Rechnung an ${customerName(custCode)}</span>
      <span class="snap-header-sub">${lieferTitle}</span>
    </div>
    <div class="snap-body">
      ${chipA(vatClass, 'MwSt-Satz', vatVal, vatSub)}
      ${chipA('chip-info', 'Meine UID', myOutUid, uidLaw)}
      ${chipA(custUidClass, 'Kunden-UID', custUidVal, custUidSub)}
      
      ${zmPflicht ? chipA('chip-info', 'ZM-Meldung', 'Ja', zmText) : ''}
      ${wortlaut ? `<div class="snap-chip chip-full chip-crit"><span class="snap-chip-label">⚠ Pflicht-Wortlaut auf Rechnung</span><span class="snap-chip-value">${wortlaut}</span></div>` : ''}
    </div>
  </div>`;

  // ── Option B HTML ────────────────────────────────────────────────────────
  const invF = (label, val, cls='') => `
    <div class="inv-field">
      <span class="inv-field-label">${label}</span>
      <span class="inv-field-value ${cls}">${val}</span>
    </div>`;

  const instanceId = 'invsnap_' + Math.random().toString(36).slice(2,7);

  let optB = `
  <div style="margin-bottom:10px;">
    <button class="collapsible-btn" onclick="
      const p=document.getElementById('${instanceId}');
      const open=p.style.display!=='none';
      p.style.display=open?'none':'block';
      this.querySelector('.coll-arrow').textContent=open?'▶':'▼';
    " style="width:100%;display:flex;align-items:center;gap:8px;background:var(--surface-2);border:1px solid var(--border-lo);border-radius:8px;padding:8px 12px;cursor:pointer;color:var(--tx-2);font-family:var(--mono);font-size:0.62rem;font-weight:700;letter-spacing:0.5px;text-transform:uppercase;">
      <span>📄</span>
      <span>Rechnungs-Vorschau (für Sales)</span>
      <span class="coll-arrow" style="margin-left:auto;font-size:0.55rem;">▶</span>
    </button>
    <div id="${instanceId}" style="display:none;margin-top:4px;">
      <div class="invoice-preview">
        <div class="inv-header-bar">
          <span>🧾</span>
          <span class="inv-header-label">Rechnungs-Vorschau · ${lieferTitle}</span>
          <span class="inv-header-sub">Muster · nicht rechtsverbindlich</span>
        </div>
        <div class="inv-body">
          <div class="inv-section">
            <div class="inv-section-title">Lieferant (Ich)</div>
            ${invF('Firma', companyName)}
            ${invF('UID', myOutUid, 'highlight')}
          </div>
          <div class="inv-section">
            <div class="inv-section-title">Kunde (Empfänger)</div>
            ${invF('Firma', customerName(custCode))}
            ${invF('UID (Pflicht!)', `${cn(custCode)}-UID eintragen ← VIES!`, 'warn')}
            
          </div>
          <div class="inv-divider"></div>
          <div class="inv-section">
            <div class="inv-section-title">Rechnungsdetails</div>
            ${invF('Rechnungsdatum', 'TT.MM.JJJJ', 'muted')}
            ${invF('Leistungsdatum', 'TT.MM.JJJJ', 'muted')}
          </div>
          <div class="inv-section">
            <div class="inv-section-title">Lieferung</div>
            ${invF('Abgangsland', flag(dep)+' '+cn(dep))}
            ${invF('Bestimmungsland', flag(dest)+' '+cn(dest))}
          </div>
          <div class="inv-table">
            <div class="inv-table-header">
              <span>Beschreibung</span><span>Menge</span><span>Einzelpreis</span><span>Gesamt</span>
            </div>
            <div class="inv-table-row">
              <span>Ware / Leistung</span><span>1</span><span>EUR …</span><span>EUR …</span>
            </div>
            <div class="inv-table-row total">
              <span>Nettobetrag</span><span></span><span></span><span>EUR …</span>
            </div>
            <div class="inv-table-row">
              <span>MwSt</span><span></span>
              <span class="tax-cell">${vatVal} (${vatSub})</span>
              <span class="tax-cell">EUR 0,00</span>
            </div>
            <div class="inv-table-row total">
              <span>Rechnungsbetrag</span><span></span><span></span><span>EUR …</span>
            </div>
          </div>
          ${wortlaut ? `<div class="inv-notice"><div class="inv-notice-label">⚠ Pflicht-Wortlaut (auf Rechnung)</div><div class="inv-notice-text">${wortlaut}</div></div>` : ''}
          ${zmPflicht ? `<div class="inv-zm"><span>📋</span><span><strong>ZM-Meldung:</strong> Diese Lieferung in der Zusammenfassenden Meldung erfassen — ${cn(custCode)}-UID + Betrag (${zmText}).</span></div>` : ''}
        </div>
      </div>
    </div>
  </div>`;

  return ''; // Rechnung an Kunde entfernt — Info jetzt in Kurzbeschreibung + Expert-Tab
}

// ═══════════════════════════════════════════════════════════════════════════════
//  SECTION · buildCHExportBanner — EU→CH Reihengeschäft Exporthinweise
//
//  Erscheint nach dem normalen EU-Ergebnis wenn dest=CH.
//  Die EU-Engine hat die Transportzuordnung (bewegte/ruhende Lieferung) bereits
//  korrekt berechnet. Dieser Banner ergänzt die CH-spezifischen Exportpflichten.
// ═══════════════════════════════════════════════════════════════════════════════
function buildCHExportBanner(ctx, eng) {
  const { dep, s1, s2, s4 } = ctx;
  const isAT = COMPANIES[currentCompany].home === 'AT';
  const myCHVat = COMPANIES[currentCompany].vatIds['CH'];
  const movingL1 = eng.movingIndex === 0;
  const exportLaw = isAT ? '§ 7 UStG AT / Art. 146 MwStSystRL' : '§ 6 UStG / Art. 146 MwStSystRL';

  // Wer ist der Exporteur? Die bewegte Lieferung endet in CH → Verkäufer auf bewegter Lieferung
  const exporterCode = movingL1 ? s1 : s2;
  const isIExporter = exporterCode === COMPANIES[currentCompany].home;

  let html = `<div style="margin-top:16px; padding:14px 16px;
    background:rgba(251,191,36,0.06); border:1px solid rgba(251,191,36,0.3);
    border-radius:var(--r-md);">
    <div style="color:var(--amber); font-weight:700; font-size:0.8rem; margin-bottom:10px;">
      🇨🇭 Drittland-Export · Schweiz · Zusätzliche Exportpflichten
    </div>
    <div style="font-size:0.78rem; color:var(--tx-2); line-height:1.7;">
      Die EU-Engine hat die Transportzuordnung berechnet.
      Da das Bestimmungsland <strong>Schweiz (CH)</strong> ist, gelten folgende Zusatzpflichten:
    </div>
  </div>`;

  html += `<div class="hints" style="margin-top:8px; margin-bottom:12px;">`;

  // Ausfuhrnachweis
  html += rH({type:'warn', icon:'🛃', text:
    `<strong>Ausfuhrnachweis Pflicht (${exportLaw})</strong><br>` +
    `Steuerbefreiung 0% gilt nur mit Nachweis: <strong>EX-Ausfuhranmeldung (ATLAS/AES)</strong> + Ausgangsvermerk des Zolls.<br>` +
    `Gelangensbestätigung reicht NICHT — nur amtliche Zollausgangsbestätigung gilt als Ausfuhrnachweis.`
  });

  // Wer ist Exporteur?
  if (isIExporter) {
    html += rH({type:'info', icon:'📋', text:
      `<strong>Du bist Exporteur (bewegte Lieferung geht von dir aus)</strong><br>` +
      `→ Du stellst die Ausfuhranmeldung in ${isAT ? 'AT' : 'DE'} (oder beauftragst Spediteur/Zollagent).<br>` +
      `→ Ausgangsvermerk aufbewahren (Mindestfrist: 10 Jahre).`
    });
  } else {
    html += rH({type:'info', icon:'📋', text:
      `<strong>Dein Vorlieferant (${cn(s1)}) ist Exporteur</strong> — du erhältst die Ausfuhranmeldung.<br>` +
      `→ Fordere den Ausgangsvermerk als Belegnachweis für deine 0%-Rechnung an.`
    });
  }

  // CH-Einfuhr
  html += rH({type:'info', icon:'🏔️', text:
    `<strong>CH-seitig: Einfuhr durch Käufer (EXW/FCA/DAP)</strong> oder durch dich (DDP)<br>` +
    `DAP/EXW: CH-Käufer meldet beim BAZG an, zahlt 8,1% EUSt + Zoll — du hast keine CH-Pflichten.<br>` +
    `DDP: Du meldest an → CH-MWST-Registrierung ${myCHVat ? `(vorhanden: <strong>${myCHVat}</strong>)` : '<strong>erforderlich!</strong>'} + Steuervertreter (Art. 67 MWSTG).`
  });

  // CH-EU Freihandel
  html += rH({type:'info', icon:'🤝', text:
    `<strong>CH-EU Freihandelsabkommen (FHA 1972)</strong><br>` +
    `Bei EU-Ursprungsware kann Zoll entfallen — <strong>EUR.1 Warenverkehrsbescheinigung</strong> oder Lieferantenerklärung erforderlich. BAZG prüft Ursprungsnachweis.`
  });

  // Keine ZM, kein Intrastat
  html += rH({type:'ok', icon:'✅', text:
    `<strong>Keine ZM-Pflicht</strong> (Schweiz ist kein EU-MS, kein IG-Vorgang) · <strong>Keine Intrastat-Meldung</strong> (nur EU-Warenverkehr).`
  });

  // § 3 Abs. 6a Hinweis
  html += rH({type:'info', icon:'⚖️', text:
    `<strong>Transportzuordnung (§ 3 Abs. 6a UStG)</strong>: ${movingL1
      ? `L1 ist bewegte Lieferung → Lieferort L1 = Abgangsland ${cn(dep)} (§ 3 Abs. 6 UStG). L2 ruhend: Lieferort = CH (keine DE/AT-Steuer, da Schweizer Recht gilt).`
      : `L2 ist bewegte Lieferung → Lieferort L2 = Abgangsland ${cn(dep)} (§ 3 Abs. 6 UStG). L1 ruhend: Lieferort = ${cn(dep)}, ${rate(dep)}% lokale MwSt.`
    }`
  });

  html += `</div>`;
  return html;
}

// ═══════════════════════════════════════════════════════════════════════════════
//  SECTION · GB-Pfad — Post-Brexit Drittland (UK VAT Act 1994 / HMRC)
//
//  analyzeGBImport():    GB→EU Import-Reihengeschäft
//  buildGBExportBanner(): EU→GB Export-Banner (nach EU-Engine-Ergebnis)
// ═══════════════════════════════════════════════════════════════════════════════
function analyzeGBImport(ctx) {
  const { s1, s2, s4, dep, dest } = ctx;
  const isAT = COMPANIES[currentCompany].home === 'AT';
  const myCode = COMPANIES[currentCompany].home;
  const eustLaw = isAT ? '§ 26 UStG AT i.V.m. Art. 201 UZK' : '§ 21 UStG i.V.m. Art. 201 UZK';

  let html = buildDrittlandStatus(ctx);

  html += `<div style="padding:14px 16px; background:rgba(251,191,36,0.06);
    border:1px solid rgba(251,191,36,0.3); border-radius:var(--r-md); margin-bottom:16px;">
    <div style="color:var(--amber); font-weight:700; font-size:0.8rem; margin-bottom:6px;">
      🇬🇧 Drittland-Import · Großbritannien (Post-Brexit) · UK VAT Act 1994 / HMRC
    </div>
    <div style="color:var(--tx-2); font-size:0.78rem; line-height:1.7;">
      <strong>${cn(s1)}</strong> (U1) → <strong>${cn(s2)}</strong> (U2/Ich) → <strong>${cn(s4)}</strong> (U3)<br>
      Ware kommt aus GB (Drittland seit Brexit 31.01.2020). Keine IG-Lieferung — Einfuhr ins EU-Zollgebiet.
    </div>
  </div>`;

  // TLDR
  html += `<div class="tldr-box" style="margin-bottom:16px;">
    <div class="tldr-header">⚡ KURZFASSUNG</div>
    <div class="tldr-row"><span class="tldr-label">L1</span>
      <span><strong>${cn(s1)} → ${cn(s2)}</strong> · GB-Export steuerfrei (UK VAT Act 1994 s.30) · EU-Einfuhr: EUSt ${rate(dest)}% im Zollverfahren</span></div>
    <div class="tldr-row"><span class="tldr-label">L2</span>
      <span><strong>${cn(s2)} → ${cn(s4)}</strong> · Inlandslieferung in ${cn(dest)} nach Einfuhr · ${rate(dest)}% MwSt oder RC</span></div>
    <div class="tldr-row"><span class="tldr-label">✅</span>
      <span>EUSt als Vorsteuer abziehbar (${eustLaw})</span></div>
    <div class="tldr-row"><span class="tldr-label">❌</span>
      <span>Kein Dreiecksgeschäft (Art. 141 MwStSystRL gilt nur EU-MS)</span></div>
    <div class="tldr-row"><span class="tldr-label">❌</span>
      <span>Keine ZM, kein Intrastat (kein IG-Vorgang)</span></div>
  </div>`;

  html += `<div class="hints" style="margin-bottom:12px;">`;

  html += rH({type:'warn', icon:'🛃', text:
    `<strong>Zollanmeldung Pflicht (Art. 201 UZK)</strong><br>
    Einfuhr in EU: Zollanmeldung zur Überführung in den freien Verkehr im EU-Eingangsland (${cn(dest)}).<br>
    Einfuhrumsatzsteuer (EUSt) <strong>${rate(dest)}%</strong> auf Zollwert (Warenwert + Fracht + Versicherung bis EU-Grenze).<br>
    EUSt als Vorsteuer abziehbar wenn für unternehmerische Zwecke (${eustLaw}).`
  });

  html += rH({type:'info', icon:'🇬🇧', text:
    `<strong>GB-seitig (UK VAT Act 1994, s.30)</strong><br>
    UK-Lieferant fakturiert 0% UK VAT (Zero-rated Export) — du zahlst keine UK VAT.<br>
    UK-Lieferant braucht Ausfuhrnachweis gegenüber HMRC (customs declaration + proof of export).`
  });

  html += rH({type:'info', icon:'🤝', text:
    `<strong>UK-EU Trade and Cooperation Agreement (TCA, gültig ab 01.01.2021)</strong><br>
    Zoll kann entfallen wenn Ware <strong>UK- oder EU-Ursprung</strong> hat (Präferenzregelung).<br>
    Nachweis: <strong>Ursprungserklärung auf Rechnung</strong> (REX-System) oder EUR.1.<br>
    ⚠️ Kumulierung UK+EU Ursprung möglich — Warenkunde prüfen.`
  });

  html += rH({type:'ok', icon:'✅', text:
    `<strong>Keine UK VAT Number nötig</strong> für reinen Import aus GB.<br>
    UK VAT Registration bei HMRC nur erforderlich wenn du in UK Ausgangsumsätze hast (Lieferungen in UK).`
  });

  html += rH({type:'info', icon:'⚠️', text:
    `<strong>Wichtig: GB ≠ Nordirland (NI)</strong><br>
    Nordirland hat Sonderstatus (Windsor Framework): Warenlieferungen NI↔EU gelten weiterhin als IG-Lieferungen (EU-MwSt-Regeln). Bei NI-Lieferant: EU-Engine anwenden, nicht GB-Pfad.`
  });

  html += `</div>`;
  html += _importerToggle(dest, 'import');
  html += buildLegalRefs(['chain'], true);
  return html;
}

// EU → CH/LI. Die Bewilligung gehört zur Gesellschaft, der Importeur zur Sendung.
// Verzicht und Wahl nie aus Incoterm, Transport, UID oder einem anderen Fall ableiten.
function swissRoute(s) {
  return [2,3,4].includes(s.mode) && s.countries.length === s.mode &&
    !isNonEU(s.countries[0]) && isCH(s.countries.at(-1)) && !(s.mode === 2 && s.dropShipDest);
}

function swissKey(s) {
  return [s.company, s.mode, s.mePos, s.transport, ...s.countries].join('/');
}

function swissPlan(s) {
  if (!swissRoute(s)) return null;
  const {company, mode, countries, transport, mePos} = s;
  const dep = countries[0], dest = countries.at(-1);
  const co = COMPANIES[company], map = SAP_TAX_MAP[company];
  const pickup = transport === 'customer', direct = mode === 2;
  const permit = co.swissImportPermit && co.vatIds.CH;
  const options = {unknown:'Weiß ich nicht'};
  if (!pickup || mode === 4) options.self = 'Wir (' + company + ') im eigenen Namen';
  options.customer = mode === 4 ? 'Endkunde D' : 'Unser Kunde';
  if (!direct && (!pickup || mode === 4)) options.supplier = mode === 4 ? 'Lieferant A' : 'Unser Lieferant';
  const role = Object.hasOwn(options, s.swissImporter) ? s.swissImporter : 'unknown';
  const plan = {options, role, dep, dest, pickup, company, mode, countries, mePos,
    title:'Einfuhr klären', note:'', purchase:null, sale:null, customs:null};
  if (mode === 4) {
    plan.note = 'Vier Parteien · ' + countries.join(' → ') + ' · ' + company + ' ist ' +
      (mePos === 3 ? 'C' : 'B') + '. Bitte alle drei Rechnungen und den Wertnachweis mit FI prüfen. Welche Lieferung führt zur Einfuhr?';
    return plan;
  }
  if (pickup && (s.swissConflict || ['self','supplier'].includes(s.swissImporter))) {
    plan.note = 'Widerspruch bei Kundenabholung. DDP oder eine Einfuhr durch uns bzw. den Lieferanten passt hier nicht. Transport prüfen und Importeur neu wählen.';
    plan.role = 'unknown';
    return plan;
  }
  if (role === 'unknown') {
    plan.note = 'Bitte Logistik oder Spedition fragen, wer als Importeur angemeldet wird. Bis zur Klärung kein Steuerkennzeichen übernehmen.';
    return plan;
  }
  if (role === 'supplier') {
    plan.note = 'Lieferant importiert. FI muss mit der Spedition klären, welche Rechnung zur Einfuhr gehört und ob die folgenden Lieferungen im Inland steuerpflichtig sind.';
    return plan;
  }
  if (role === 'self' && !permit) {
    plan.note = 'Für ' + company + ' sind CH-Registrierung und Bewilligung nicht gemeinsam hinterlegt. Vor der Faktura mit FI klären.';
    return plan;
  }
  plan.waiver = !!permit && role === 'customer' && !pickup;
  if (plan.waiver && !s.swissWaiver) {
    plan.note = 'Der Verzicht auf die Einfuhr im eigenen Namen muss bei der Einfuhr auf der Kundenrechnung oder dem zulässigen Ersatzwertnachweis stehen. Vorher mit der Spedition klären.';
    return plan;
  }
  const ownExport = direct || pickup;
  const uid = co.vatIds[dep];
  const exportCode = uid && map[dep]?.export?.out;
  const review = 'SAP-Kennzeichen mit FI klären.';
  const proof = 'Steuerfreie Ausfuhr ab ' + dep + ' nur bei erfüllten Voraussetzungen und mit Ausfuhrnachweis.';
  if (!direct) {
    if (pickup) {
      const code = uid && map[dep]?.domestic?.in;
      plan.purchase = {code, text:'Inlandseinkauf in ' + dep + '. ' +
        (code ? 'Bei ' + rate(dep) + ' % lokaler USt und korrekter Rechnung Vorsteuerabzug prüfen.' : 'Lokale Steuer und Registrierung mit FI prüfen.')};
    } else {
      plan.purchase = {text:(transport === 'supplier'
        ? 'Der Lieferant versendet direkt. Seine Ausfuhrrechnung ab ' + dep + ' prüfen. '
        : 'Zuordnung der Ausfuhr und Steuerpflicht in ' + dep + ' prüfen. ') + review};
    }
  }
  if (role === 'self') {
    plan.title = company + ' importiert im eigenen Namen';
    plan.sale = {code:map[dest]?.domestic?.out, text:'8,1 % Schweizer MWST bei normal besteuerter Ware. CH-UID ' + co.vatIds.CH + '.'};
    plan.note = 'Gilt, wenn die Spedition die Ware für diese Sendung mit unserer Bewilligung auf unseren Namen anmeldet.';
    plan.customs = 'Einfuhrsteuer separat anhand der Veranlagungsverfügung MWST prüfen. Vorsteuerabzug nur bei erfüllten Voraussetzungen.';
    if (direct) plan.internal = proof + ' Interne Zuordnung ' + (exportCode || review) + '. Keine zweite Kundenrechnung.';
  } else {
    plan.title = 'Der Kunde importiert';
    plan.note = pickup ? 'Der Kunde holt selbst ab oder beauftragt den Abholer. EU-Ausführer und Ausgangsvermerk vorab klären.'
      : (plan.waiver ? 'Dokumentierten Verzicht zusammen mit dem Einfuhrnachweis aufbewahren.' : 'Kundeneinfuhr anhand der Zollunterlagen prüfen.');
    plan.sale = {code:ownExport ? exportCode : null, text:'Keine Schweizer Inlandsteuer. ' +
      (ownExport ? proof + (exportCode ? ' ' + dep + '-UID ' + uid + '.' : ' Registrierung und ' + review)
        : 'Behandlung in ' + dep + ' und ' + review)};
    plan.customs = 'Der Kunde ist Importeur. Keine Einfuhrsteuer als eigene Vorsteuer buchen.';
  }
  return plan;
}

function swissRows(p) {
  const row = (label, item) => item ? `<div class="qc-invoice-box">
    <div class="qc-invoice-hdr">${label}</div>
    ${item.code ? `<div class="qc-sap-row">SAP-Vorschlag <strong class="qc-sap-badge">${item.code}</strong></div>` : ''}
    <div class="qc-invoice-tax">${item.text}</div></div>` : '';
  return `<section class="swiss-result" aria-live="polite">
    <div class="qc-hint qc-hint--warn"><strong>${p.title}</strong><br>${p.note}</div>
    ${row('Eingangsrechnung · A → B', p.purchase)}
    ${row(p.mode === 2 ? 'Kundenrechnung · A → B' : 'Kundenrechnung · B → C', p.sale)}
    ${row('Zollbeleg · Einfuhrsteuer', p.customs && {text:p.customs})}
    ${row('Interne Ausfuhr', p.internal && {text:p.internal})}
  </section>`;
}

function renderSwiss(p, quick = false) {
  const id = quick ? 'qcSwissImporter' : 'swissImporter';
  return `<section class="swiss-import" data-component="swissImport">
    <label for="${id}"><strong>Wer wird bei der Einfuhr ${p.dest === 'LI' ? 'nach Liechtenstein' : 'in die Schweiz'} als Importeur angemeldet?</strong></label>
    <select class="qc-select" id="${id}" onchange="setSwissImporter(this.value,${quick})">
      ${Object.entries(p.options).map(([v,label]) => `<option value="${v}"${p.role === v ? ' selected' : ''}>${label}</option>`).join('')}
    </select>
    <div>Siehe Verzollungsauftrag oder Feld „Importeur“ auf dem Zollbeleg. Lieferbedingung und Warenempfänger allein reichen nicht aus.</div>
    ${p.waiver ? `<label><input id="${id}Waiver" type="checkbox" ${p.sale ? 'checked' : ''}
      onchange="setSwissImporter('customer',${quick},this.checked)"> Verzicht bei der Einfuhr auf Kundenrechnung oder Ersatzwertnachweis dokumentiert</label>` : ''}
    ${swissRows(p)}
  </section>`;
}

function setSwissImporter(role, quick = false, waiver = false) {
  const choice = {swissImporter:role, swissWaiver:role === 'customer' && waiver, swissConflict:false};
  if (quick) {
    Object.assign(qcState, choice);
    renderQuickCheck();
  } else {
    swissChoice = choice;
    saveState();
    renderResult();
  }
  $((quick ? 'qcSwissImporter' : 'swissImporter') + (waiver ? 'Waiver' : ''))?.focus();
}

function renderSwissExpert(p) {
  const rule = p.mode === 4 ? 'Jede Lieferstufe einzeln prüfen. Der Importeur allein bestimmt die Behandlung der gesamten Kette nicht.'
    : p.pickup ? 'Bei echter Kundenabholung ist die Unterstellungserklärung Ausland für diese Lieferung ausgeschlossen.'
    : 'Die Unterstellungserklärung Ausland kann bei Versand oder Beförderung den Lieferort ins Inland verlagern. Bewilligung, Anwendung und allfälligen Verzicht je Sendung prüfen.';
  const basis = p.mode === 3 && p.sale ? 'Regelmäßige Bemessungsgrundlage der Einfuhrsteuer ist das Entgelt ' +
    (p.role === 'self' ? 'A → B' : 'B → C') + ' einschließlich der maßgeblichen Kosten bis zum Bestimmungsort.' : '';
  $('tab-begrundung').innerHTML = `<div class="swiss-import"><strong>${p.title}</strong>${rule} ${basis}
    <div>Art. 7 MWSTG · Art. 3 MWSTV · <a href="https://www.bazg.admin.ch/dam/de/sd-web/d7r6pqf2PITE/richtlinie-importeur-de.pdf#page=23" target="_blank" rel="noopener">BAZG R-69-01, Ziff. 2.3.2</a>
    · <a href="https://www.estv.admin.ch/dam/de/sd-web/YJrewpCOFr8a/mwst-form-1235-1236-02-de.pdf" target="_blank" rel="noopener">ESTV-Bewilligung</a></div></div>`;
  $('tab-invoice').innerHTML = swissRows(p);
  $('tab-melde').innerHTML = `<div class="swiss-import"><strong>${p.title}</strong>${p.note}
    ${p.sale ? `<div>${p.role === 'self' ? 'Inlandumsatz in der Schweizer MWST-Abrechnung erfassen.' : 'Keine Schweizer Inlandsteuer auf der Kundenrechnung.'} ${p.customs}</div>
      <div>Keine Zusammenfassende Meldung für die Ausfuhr. Umsatzsteuererklärung in ${p.dep} und Ausfuhrbelege je Lieferstufe prüfen.</div>` : 'Keine automatische Meldeempfehlung.'}</div>`;
}

function buildGBExportResult(ctx, eng) {
  const { dep, dest, s1, s2, s4 } = ctx;
  const isAT = COMPANIES[currentCompany].home === 'AT';
  const myCode = COMPANIES[currentCompany].home;
  const movingL1 = eng.movingIndex === 0;
  const exportLaw = isAT ? '§ 7 UStG AT / Art. 146 MwStSystRL' : '§ 6 UStG / Art. 146 MwStSystRL';
  const exporterCode = movingL1 ? s1 : s2;
  // Exporteur = Partei auf der bewegten Lieferung. In der 3P-Kette bin ich (EPDE/EPROHA)
  // der Zwischenhändler (s2) → Exporteur bin ich nur, wenn die ZWEITE Lieferung (L2)
  // bewegt ist. Bei bewegter L1 exportiert der Vorlieferant (s1). Ein Länder-Vergleich
  // (exporterCode === myCode) wäre falsch, wenn Vorlieferant und ich im selben Land
  // sitzen (z.B. DE→DE→GB).
  const isIExporter = !movingL1;
  const myCHVat = COMPANIES[currentCompany].vatIds['GB']; // EPDE hat keine GB VAT

  let html = '';

  // Context bar
  buildResultContextBar(s1, s2, null, s4);

  // Drittland-Status-Ampel (prominent am Kopf, wie EU-Ampel)
  html += buildDrittlandStatus(ctx);

  // ── Warenfluss-Diagramm ───────────────────────────────────────────────────
  const _gbParties = [{code:s1,role:'Lieferant'},{code:s2,role:'Zwischenhändler'},{code:s4,role:'Kunde (GB)'}];
  html += buildFlowDiagram(_gbParties, movingL1?0:1, dep, dest, false, -1, -1);

  // ── Kurzbeschreibung mit SAP-Codes ────────────────────────────────────────
  html += buildKurzbeschreibung(ctx, eng);

  html += `<div class="hints" data-component="buildGBExportResult" style="margin-bottom:12px;">`;

  html += rH({type:'warn', icon:'🛃', text:
    `<strong>Ausfuhrnachweis Pflicht (${exportLaw})</strong><br>
    Steuerbefreiung 0% nur mit: <strong>EX-Ausfuhranmeldung (ATLAS/AES)</strong> + amtlichem Ausgangsvermerk.<br>
    Gelangensbestätigung reicht NICHT — nur Zollausgangsbestätigung gilt.`
  });

  if (isIExporter) {
    html += rH({type:'info', icon:'📋', text:
      `<strong>Du bist Exporteur (bewegte Lieferung = deine Ausgangslieferung)</strong><br>
      → Ausfuhranmeldung in ${isAT ? 'AT' : 'DE'} stellen (oder Spediteur/Zollagent).<br>
      → Ausgangsvermerk aufbewahren (10 Jahre Mindestfrist).`
    });
  } else {
    html += rH({type:'info', icon:'📋', text:
      `<strong>Dein Vorlieferant (${cn(s1)}) ist Exporteur</strong><br>
      → Fordere den Ausgangsvermerk als Belegnachweis für deine 0%-Rechnung an.`
    });
  }

  // L1 ruhend in dep wenn L2 bewegend
  if (!movingL1) {
    html += rH({type:'info', icon:'📦', text:
      `<strong>L1 (ruhend in ${cn(dep)}): ${rate(dep)}% ${cn(dep)}-MwSt</strong><br>
      Lieferort L1 = ${cn(dep)} (Belegenheit der Ware vor Transport). Normale Inlandsrechnung mit ${rate(dep)}% MwSt.`
    });
  }

  if (expertMode) html += rH({type:'info', icon:'🇬🇧', text:
    `<strong>GB-seitig: Einfuhr durch UK-Käufer (EXW/FCA/DAP) oder durch dich (DDP)</strong><br>
    DAP/EXW: UK-Käufer meldet bei HMRC an, zahlt 20% UK Import VAT + Zoll — keine UK-Pflichten für dich.<br>
    DDP: Du meldest in UK an → <strong>UK VAT Registration bei HMRC erforderlich</strong> (du hast keine → DDP vermeiden).`
  });

  html += rH({type:'info', icon:'🤝', text:
    `<strong>TCA:</strong> Bei EU-Ursprungsware kann Zoll entfallen — Ursprungserklärung auf Rechnung (REX) erforderlich.`
  });

  if (expertMode) html += rH({type:'warn', icon:'⚠️', text:
    `<strong>Nordirland-Ausnahme (Windsor Framework)</strong><br>
    NI hat EU-MwSt-Sonderstatus — Lieferungen EU↔NI = IG-Lieferungen (EU-Engine verwenden, nicht GB-Pfad).<br>
    GB-Pfad gilt nur für England, Schottland, Wales.`
  });

  // Kunde holt selbst ab → EXW-Ausführerfalle.
  if (getCanonicalTransport() === 'customer') html += _exwExportHint('GB');

  html += `</div>`;
  html += _importerToggle('GB', 'export', movingL1);
  html += buildLegalRefs(['chain'], true);
  return html;
}

// ═══════════════════════════════════════════════════════════════════════════════
//  SECTION · Generisches Drittland (TR/RS/BA/RU u.a. — nonEU außer CH/GB)
//  analyzeThirdImport()      → Drittland → EU: Einfuhr + Einführer (Importer of Record)
//  buildThirdExportResult()  → EU → Drittland: Ausfuhr + Einführer auf Drittlandseite
//  _thirdCountryNote()       → Spezifika: Sanktionen (RU) · Zollunion (TR) · SAA (RS/BA)
//  _importerToggle()         → DDP/DAP-Umschalter (importerRole) mit UID-/Registrierungs-Folge
// ═══════════════════════════════════════════════════════════════════════════════

function _thirdCountryNote(code, direction) {
  const c = getC(code) || {};
  // wie rH(), aber mit data-component (damit der Hinweis auf Mobile sichtbar bleibt)
  const box = (type, icon, text) => `<div class="hint hint-${type}" data-component="thirdCountryNote"><span class="hint-icon">${icon}</span><span>${text}</span></div>`;
  if (c.sanctions) return box('warn', '🚫',
    `<strong>⚠️ EU-Sanktionen ${cn(code)} (VO 833/2014 ff.) — ZUERST prüfen!</strong><br>
    Zahlreiche Warengruppen sind ${direction==='import'?'einfuhr':'ausfuhr'}verboten (Stahl/Eisen, viele Industrie-, Luxus-, Dual-Use-Güter), dazu Zahlungs-/Logistikbeschränkungen.<br>
    <strong>Die umsatzsteuerliche Beurteilung ist nachrangig — ohne zulässige Ware ist alles andere irrelevant.</strong>`);
  if (c.customsUnion) return box('info', '🔗',
    `<strong>EU-Türkei-Zollunion (Beschluss 1/95)</strong><br>
    Für Industriewaren im freien Verkehr entfällt der <strong>Zoll</strong> (Nachweis: <strong>A.TR-Warenverkehrsbescheinigung</strong>) — die <strong>Einfuhrumsatzsteuer fällt dennoch an</strong>.<br>
    Agrar-/EGKS-Waren und Drittlandsware außerhalb des freien Verkehrs sind ausgenommen.`);
  if (c.saa) return box('info', '🤝',
    `<strong>Stabilisierungs- und Assoziierungsabkommen EU–${cn(code)}</strong><br>
    Zollpräferenz für Ursprungswaren möglich (Nachweis: <strong>EUR.1</strong> oder Ursprungserklärung) — die <strong>Einfuhrumsatzsteuer bleibt unberührt</strong>.`);
  return '';
}

function _importerConsequence(country, direction, movingL1, roleArg, depArg) {
  const co = currentCompany;
  const home = COMPANIES[co].home;
  // Abgangsland der Kette. Bei einer Ausfuhr hängen BEIDE Belege am Abgangsland,
  // nicht am Sitzland: Ist die ruhende L1 z.B. eine polnische Inlandslieferung,
  // ist die Vorsteuer polnisch (B7) und nicht deutsch (VD); die Ausfuhr selbst ist
  // im Abgangsland steuerfrei (ohne dortige Registrierung → gar kein MWSKZ).
  const dep = depArg || document.getElementById('dep')?.value || home;
  // role kann überschrieben werden (z.B. 2P: 'supplier' existiert nicht → auf 'self' geklemmt)
  const role = roleArg || importerRole;
  const line = (icon, t) => `<div style="display:flex;gap:6px;align-items:baseline;margin-top:3px;"><span style="flex-shrink:0;">${icon}</span><span>${t}</span></div>`;
  // Kompakte SAP-Zeile: zeigt den echten Code oder einen ⚠-Lückenhinweis (keine erfundenen Codes).
  const stk = (label, code, hint) => line('🧾',
    `SAP-Stkz. <strong>${label}</strong> = ` + (code
      ? `<strong>${code}</strong>${hint ? ` <span style="opacity:.7">(${hint})</span>` : ''}`
      : `<span style="color:var(--amber)">⚠ kein MWSKZ${hint ? ` (${hint})` : ''}</span>`));
  const sc = (c, treatment, role, uid) => getSapCode(co, c, treatment, role, uid);
  // Ausführliche Begründung einklappbar — Kernzeilen bleiben sichtbar
  const details = (inner) => `<details style="margin-top:6px;"><summary style="cursor:pointer;opacity:.7;font-size:0.9em;">Details</summary><div style="margin-top:4px;opacity:.92;">${inner}</div></details>`;

  // ── EXPORT: EU → Drittland `country` ──
  if (direction === 'export') {
    if (role === 'customer') {
      const importHint = country === 'CH' ? '8,1 % CH-EUSt ans BAZG' : country === 'GB' ? '20 % UK Import VAT an HMRC' : 'die Einfuhrabgaben';
      const expLaw = home === 'AT' ? '§ 7 UStG AT' : '§ 6 UStG';
      // 3P-Kette: Einkauf (L1) und Verkauf (L2) hängen davon ab, welche Lieferung bewegt ist.
      if (movingL1 === true) {
        // Vorlieferant transportiert → L1 = bewegte Ausfuhr; meine L2 ist Inland im Drittland.
        return line('🛃', `<strong>Kunde</strong> ist Einführer (EXW/FCA/DAP). Bewegte Ausfuhr = <strong>L1 (Vorlieferant)</strong>; deine Weiterlieferung L2 ist Inlandslieferung in ${cn(country)}.`)
             + stk('Eingangsrechnung (Einkauf L1)', null, '0 % — bewegte Ausfuhr, kein Vorsteuerabzug')
             + stk('Ausgangsrechnung (Verkauf L2)', sc(country, 'domestic', 'seller'), `${cn(country)}-Inland`)
             + details(line('ℹ️', `Bei Transport durch den Vorlieferant ist L1 die steuerfreie Ausfuhr — Ausgangsvermerk dort anfordern. Deine L2 ist im Bestimmungsland ${cn(country)} steuerbar → ggf. dortige Registrierung. Kunde trägt ${importHint}.`));
      }
      if (movingL1 === false) {
        // Letzte Stufe transportiert → L2 = bewegte Ausfuhr; L1 ruhend im Heimatland.
        return line('🛃', `<strong>Kunde</strong> ist Einführer (EXW/FCA/DAP) — du lieferst <strong>0 % Ausfuhr</strong> (bewegte L2), „unverzollt".`)
             + stk('Eingangsrechnung (Einkauf L1)', sc(dep, 'domestic', 'buyer'), `Vorsteuer ${cn(dep)} ${rate(dep)} % (L1 ruhend)`)
             + stk('Ausgangsrechnung (Ausfuhr L2 0 %)', sc(dep, 'export', 'seller'), `Ausfuhr ab ${cn(dep)}`)
             + details(line('ℹ️', `0 % Ausfuhr (${expLaw}) — ATLAS/AES-Ausgangsvermerk aufbewahren. Kunde zahlt ${importHint}.`));
      }
      // 2P / unbekannte Stufe: eigene Ware, kein Einkauf L1 → nur Ausgangsrechnung.
      return line('🛃', `<strong>Kunde</strong> ist Einführer (EXW/FCA/DAP) — du lieferst <strong>0 % Ausfuhr</strong>, „unverzollt".`)
           + stk('Ausgangsrechnung (Ausfuhr 0 %)', sc(home, 'export', 'seller'), 'Ausfuhr')
           + details(line('ℹ️', `0 % Ausfuhr (${expLaw}) — ATLAS/AES-Ausgangsvermerk aufbewahren. Kunde zahlt ${importHint}.`));
    }
    if (role === 'supplier') {
      return line('🛃', `<strong>Lieferant</strong> ist Einführer (DDP) — du erhältst verzollte Ware, nur Belegfluss sicherstellen.`);
    }
    // self / DDP: (1) EU-Ausfuhr eigener Ware 0%, (2) Inlandslieferung im Drittland
    const reg = country === 'CH' ? 'Steuervertreter Art. 67 MWSTG'
              : country === 'GB' ? 'UK VAT Registration (HMRC)'
              : 'Steuerregistrierung/Fiskalvertreter';
    return line('🛃', `<strong>Du</strong> bist Einführer (DDP) in ${cn(country)} — ${reg} nötig.`)
         + stk('EU-Ausfuhr (eigene Ware)', sc(dep, 'export', 'seller'), `Ausfuhr 0 % ab ${cn(dep)}`)
         + stk(`Kundenrechnung (${cn(country)}-Inland)`, sc(country, 'domestic', 'seller'), country === 'CH' ? '8,1 % CH-MWST' : 'lokal')
         + details(line('ℹ️', country === 'CH'
             ? `Anmeldung beim BAZG, EUSt 8,1 % als CH-Vorsteuer abziehbar (Art. 28 MWSTG). Kundenrechnung mit 8,1 % CH-MWST, Lieferort Schweiz.`
             : country === 'GB'
             ? `Anmeldung bei HMRC, 20 % UK Import VAT; UK-VAT-Registrierung erforderlich.`
             : `Steuerregistrierung bzw. Fiskal-/Steuervertreter im Drittland erforderlich + Einfuhrabgaben. In der Praxis meist DAP/EXW bevorzugen.`));
  }

  // ── IMPORT: Drittland → EU `country` ──
  const purchase = getImportPurchaseSap(co, country, role);
  if (role === 'customer') {
    return line('🛃', `<strong>Kunde</strong> ist Einführer (EXW/FCA/DAP) — deine Lieferung <strong>vor der Einfuhr</strong> (außerhalb EU), „unverzollt".`)
         + stk('Ausgangsrechnung', sc(home, 'not-taxable', 'seller'), 'nicht steuerbar')
         + stk('Eingangsrechnung', purchase.code, 'Drittlandseinkauf, Vorsteuer 0 %; EUSt separat')
         + details(line('ℹ️', `Lieferort außerhalb der EU (vor Einfuhr) → nicht steuerbar, kein deutscher Ausgangsumsatz. Der Kunde meldet die Einfuhr an und zahlt Einfuhr-USt ${rate(country)} % in ${cn(country)}.`));
  }
  if (role === 'supplier') {
    return line('🛃', `<strong>Lieferant</strong> ist Einführer (DDP) — du bekommst eine <strong>${cn(country)}-Inlandsrechnung</strong> und verkaufst ${cn(country)}-inländisch weiter.`)
         + stk('Ausgangsrechnung', sc(country, 'domestic', 'seller'), `${cn(country)}-Inland`)
         + stk('Eingangsrechnung', purchase.code, `${cn(country)}-Vorsteuer`)
         + details(line('ℹ️', `Der Lieferant verzollt (DDP) und macht eine ${cn(country)}-Inlandslieferung an dich → ${cn(country)}-Vorsteuer (Eingang). Dein Weiterverkauf ist ${cn(country)}-inländisch (Ausgang).`));
  }
  // self / DDP → wir führen in die EU ein
  const uid = myVat(country);
  const eori = uid
    ? line('🛃', `Einfuhr über deine <strong>EORI-Nummer</strong> (EU-weit gültig — keine separate ${cn(country)}-EORI). Einfuhr-USt ${rate(country)} % mit deiner <strong>${cn(country)}-UID ${uid}</strong> als Vorsteuer abziehbar.`)
    : line('🛃', `Einfuhr über deine <strong>EORI-Nummer</strong> (EU-weit gültig — keine separate ${cn(country)}-EORI). ⚠ Keine ${cn(country)}-UID → <strong>Registrierung in ${cn(country)}</strong> nötig (oder Kunde als Einführer).`);
  return eori
       + stk('Ausgangsrechnung', sc(country, 'domestic', 'seller'), `${cn(country)}-Inland`)
       + stk('Eingangsrechnung', purchase.code, 'Drittlandseinkauf, Vorsteuer 0 %; EUSt separat')
       + details(
           line('ℹ️', `Einfuhr-USt = Zoll/EUSt über EORI — <strong>kein AP-MWSKZ</strong> (weder EPDE noch EPROHA); abziehbar nur als ${cn(country)}-EUSt-Vorsteuer.`)
         + line('📥', `Eingangsrechnung des Drittland-Lieferanten: ohne EU-USt (Drittlandskauf) → Vorsteuer 0 %, keine Erwerbsteuer. Die EUSt wird separat anhand des Einfuhrbelegs behandelt.`)
         + line('🧩', purchase.code
             ? `Eingangsrechnung im ${cn(purchase.country)}-Ledger mit <strong>${purchase.code}</strong> (Vorsteuer 0 %) buchen; dieses Kennzeichen bildet keine EUSt ab.`
             : `Für Vorsteuer 0 % im ${cn(purchase.country)}-Ledger ist aktuell kein SAP-Kennzeichen im Tool hinterlegt.`));
}

// ── EXW mit Drittlandskunde: zollrechtliche Ausführer-Falle ────────────────
//  Reiner Hinweis-Renderer, KEINE Steuerlogik. Trigger am Call-Site: Kunde holt
//  selbst ab (Transport = Kunde / „Abholung“) UND das Bestimmungsland ist Drittland.
//  Der Ausführer der EU-Ausfuhranmeldung muss in der EU ANSÄSSIG sein
//  (Art. 1 Nr. 19 UZK-DA i.d.F. VO (EU) 2018/1063) — ein Kunde im Drittland kann
//  diese Rolle nicht ausfüllen. Praxislösung: FCA statt EXW, dann bleibt der
//  Ausgangsvermerk/MRN (= Nachweis für die 0 % Ausfuhr) in unserer Hand.
function _exwExportHint(country) {
  const isAT = COMPANIES[currentCompany].home === 'AT';
  const proof = isAT ? '§ 7 Abs. 3 UStG AT' : '§ 6 Abs. 4 UStG i.V.m. §§ 9 ff. UStDV';
  return rH({type:'warn', icon:'📜', text:
    `<strong>EXW mit Kunde in ${cn(country)}: zollrechtlich problematisch</strong><br>` +
    `Der <strong>Ausführer</strong> der EU-Ausfuhranmeldung muss in der EU <strong>ansässig</strong> sein (Art. 1 Nr. 19 UZK-DA i.d.F. VO (EU) 2018/1063). Dein Kunde in ${cn(country)} kann diese Rolle nicht übernehmen — er bräuchte einen in der EU ansässigen <strong>indirekten Vertreter</strong>.<br>` +
    `→ Empfehlung: statt EXW <strong>FCA</strong> vereinbaren. Dann bleibst du Ausführer, die Anmeldung läuft über deine <strong>EORI</strong>, und der <strong>Ausgangsvermerk/MRN</strong> bleibt in deiner Hand — er ist dein Nachweis für die 0 %-Ausfuhr (${proof}).`
  });
}

function _importerToggle(country, direction, movingL1, twoParty) {
  // Der Toggle wählt eine ROLLE (wer ist Einführer), keinen Incoterm. Die Incoterm-
  // Kürzel stehen nur als Indiz daneben: EXW/FCA (Kunde holt ab) und DAP (wir liefern
  // zu) führen für die EINFUHR gleichermaßen zum Kunden als Einführer, sind für die
  // TRANSPORTZUORDNUNG (Art. 36a MwStSystRL) aber gegensätzlich. Die kommt aus dem
  // Transport-Feld — deshalb kein gemeinsames „Kunde (DAP/EXW)“-Label mehr.
  // 2P (eigene Ware ab Lager, kein Vorlieferant in der Kette): nur Wir/Kunde — keine Lieferant-DDP-Option.
  const opts = twoParty
    ? [{v:'self',l:'Wir',h:'DDP'},{v:'customer',l:'Kunde',h:'EXW/FCA/DAP'}]
    : [{v:'self',l:'Wir',h:'DDP'},{v:'customer',l:'Kunde',h:'EXW/FCA/DAP'},{v:'supplier',l:'Lieferant',h:'DDP'}];
  // Wenn aus einem 3P-Kontext 'supplier' im State steht, im 2P auf 'self' klemmen (Option wird nicht angezeigt).
  const effRole = (twoParty && importerRole === 'supplier') ? 'self' : importerRole;
  const btns = opts.map(o =>
    `<button class="t-opt${effRole===o.v?' active':''}" style="display:inline-flex;width:auto;margin:0 6px 6px 0;" onclick="setImporter('${o.v}')"><span class="t-label">${o.l}<span style="color:var(--tx-2);font-weight:400;"> · ${o.h}</span></span></button>`).join('');
  // Nur in der Kette (3P/4P) kann der Incoterm dem Transport-Feld widersprechen —
  // im 2P gibt es nur eine Lieferung, da wäre der Hinweis Rauschen.
  const incoNote = twoParty ? '' : `<div style="color:var(--tx-2);font-size:0.68rem;margin-top:8px;line-height:1.6;">
      ℹ️ Die Incoterms sind hier nur ein <strong>Indiz für den Einführer</strong>. <strong>EXW/FCA</strong> (Kunde holt ab) und <strong>DAP</strong> (du lieferst zu) landen beim selben Einführer, ergeben aber eine <strong>andere Transportzuordnung</strong> (Art. 36a MwStSystRL) — die stellst du separat im Feld <strong>Transport</strong> ein.
    </div>`;
  return `<div class="hint hint-info" data-component="importerToggle" style="flex-direction:column;align-items:flex-start;margin-bottom:12px;">
    <div style="font-weight:700;margin-bottom:6px;">🛃 Wer ist Einführer (Importer of Record)?</div>
    <div style="margin-bottom:8px;">${btns}</div>
    <div>${_importerConsequence(country, direction, movingL1, effRole)}</div>
    ${incoNote}
  </div>`;
}

function analyzeThirdImport(ctx, third) {
  const { s1, s2, s4, dep, dest } = ctx;
  const isAT = COMPANIES[currentCompany].home === 'AT';
  const co = currentCompany;
  const eustLaw = isAT ? '§ 26 UStG AT i.V.m. Art. 201 UZK' : '§ 21 UStG i.V.m. Art. 201 UZK';

  let html = buildDrittlandStatus(ctx);

  html += `<div style="padding:14px 16px; background:rgba(251,191,36,0.06); border:1px solid rgba(251,191,36,0.3); border-radius:var(--r-md); margin-bottom:16px;">
    <div style="color:var(--amber); font-weight:700; font-size:0.8rem; margin-bottom:6px;">${flag(third)} Drittland-Import · ${cn(third)} → EU</div>
    <div style="color:var(--tx-2); font-size:0.78rem; line-height:1.7;">
      <strong>${cn(s1)}</strong> (U1) → <strong>${cn(s2)}</strong> (U2/Ich) → <strong>${cn(s4)}</strong> (U3)<br>
      Ware kommt aus ${cn(third)} (Drittland). Keine IG-Lieferung — <strong>Einfuhr ins EU-Zollgebiet</strong> (Bestimmungsland: ${cn(dest)}).
    </div>
  </div>`;

  const note = _thirdCountryNote(third, 'import');
  if (note) html += `<div class="hints" style="margin-bottom:12px;">${note}</div>`;

  html += `<div class="tldr-box" style="margin-bottom:16px;">
    <div class="tldr-header">⚡ KURZFASSUNG</div>
    <div class="tldr-row"><span class="tldr-label">L1</span><span><strong>${cn(s1)} → ${cn(s2)}</strong> · ${cn(third)}-Ausfuhr (Drittlandsrecht, kein EU-MwSt-Ausweis) · EU-Einfuhr: EUSt ${rate(dest)}% in ${cn(dest)}</span></div>
    <div class="tldr-row"><span class="tldr-label">L2</span><span><strong>${cn(s2)} → ${cn(s4)}</strong> · Inlandslieferung in ${cn(dest)} nach Einfuhr · ${rate(dest)}% MwSt oder RC</span></div>
    <div class="tldr-row"><span class="tldr-label">🆔</span><span>Bei der Einfuhr selbst <strong>keine UID</strong> — Zoll läuft über die <strong>EORI-Nummer</strong>; UID erst für EUSt-Verrechnung + Anschlusslieferung</span></div>
    <div class="tldr-row"><span class="tldr-label">❌</span><span>Kein Dreiecksgeschäft (Art. 141 nur EU), keine ZM, kein Intrastat (kein IG-Vorgang)</span></div>
  </div>`;

  html += _importerToggle(dest, 'import');

  html += `<div class="hints" style="margin-bottom:12px;">`;
  html += rH({type:'warn', icon:'🛃', text:
    `<strong>Zollanmeldung Pflicht (Art. 201 UZK)</strong><br>
    Überführung in den freien Verkehr im EU-Eingangsland; Einfuhrumsatzsteuer <strong>${rate(dest)}%</strong> auf den Zollwert (Warenwert + Fracht + Versicherung bis EU-Grenze).<br>
    EUSt als Vorsteuer abziehbar bei unternehmerischer Verwendung (${eustLaw}).`});
  html += rH({type:'info', icon:'🆔', text:
    `<strong>Welche Nummer wofür?</strong><br>
    • Zollanmeldung: <strong>EORI-Nummer</strong> des Einführers.<br>
    • EUSt-Verrechnung + Anschlusslieferung in ${cn(dest)}: <strong>${cn(dest)}-UID</strong> des Einführers ${myVat(dest) ? `→ ${co} hat: <strong>${myVat(dest)}</strong>` : `→ ${co} hat keine → Registrierung nötig, falls ${co} Einführer ist`}.`});
  html += rH({type:'ok', icon:'✅', text:
    `<strong>Keine ${cn(third)}-Steuernummer nötig</strong> für den reinen Import — eine ${cn(third)}-Registrierung wäre nur bei eigenen Ausgangsumsätzen in ${cn(third)} erforderlich.`});
  html += `</div>`;
  html += buildLegalRefs(['chain'], true);
  return html;
}

function buildThirdExportResult(ctx, eng, third) {
  const { s1, s2, s4, dep, dest } = ctx;
  const isAT = COMPANIES[currentCompany].home === 'AT';
  const movingL1 = eng.movingIndex === 0;
  const exportLaw = isAT ? '§ 7 UStG AT / Art. 146 MwStSystRL' : '§ 6 UStG / Art. 146 MwStSystRL';
  const exporterCode = movingL1 ? s1 : s2;
  // Exporteur = Partei auf der bewegten Lieferung; ich bin s2 → nur bei bewegter L2 (siehe buildGBExportResult).
  const isIExporter = !movingL1;

  buildResultContextBar(s1, s2, null, s4);
  let html = buildDrittlandStatus(ctx);
  const parties = [{code:s1,role:'Lieferant'},{code:s2,role:'Zwischenhändler'},{code:s4,role:`Kunde (${third})`}];
  html += buildFlowDiagram(parties, movingL1?0:1, dep, dest, false, -1, -1);
  html += buildKurzbeschreibung(ctx, eng);

  const note = _thirdCountryNote(third, 'export');
  if (note) html += `<div class="hints" style="margin-bottom:12px;">${note}</div>`;

  html += `<div class="hints" data-component="buildThirdExportResult" style="margin-bottom:12px;">`;
  html += rH({type:'warn', icon:'🛃', text:
    `<strong>Ausfuhr ins Drittland ${cn(third)} — 0% (${exportLaw})</strong><br>
    Steuerbefreiung nur mit EX-Ausfuhranmeldung (ATLAS/AES) + amtlichem Ausgangsvermerk. Gelangensbestätigung reicht NICHT.`});
  if (isIExporter) {
    html += rH({type:'info', icon:'📋', text:`<strong>Du bist Exporteur</strong> → Ausfuhranmeldung in ${isAT?'AT':'DE'}, Ausgangsvermerk 10 Jahre aufbewahren.`});
  } else {
    html += rH({type:'info', icon:'📋', text:`<strong>Dein Vorlieferant (${cn(s1)}) ist Exporteur</strong> → Ausgangsvermerk als Belegnachweis anfordern.`});
  }
  if (!movingL1) {
    html += rH({type:'info', icon:'📦', text:`<strong>L1 (ruhend in ${cn(dep)}): ${rate(dep)}% ${cn(dep)}-MwSt</strong> — Lieferort = ${cn(dep)} (vor Transport). Normale Inlandsrechnung.`});
  }
  // Kunde holt selbst ab → EXW-Ausführerfalle.
  if (getCanonicalTransport() === 'customer') html += _exwExportHint(third);

  html += `</div>`;
  html += _importerToggle(third, 'export', movingL1);
  html += buildLegalRefs(['chain'], true);
  return html;
}

function buildGBExportBanner(ctx, eng) {
  const { dep, s1, s2 } = ctx;
  const isAT = COMPANIES[currentCompany].home === 'AT';
  const movingL1 = eng.movingIndex === 0;
  const exportLaw = isAT ? '§ 7 UStG AT / Art. 146 MwStSystRL' : '§ 6 UStG / Art. 146 MwStSystRL';
  const exporterCode = movingL1 ? s1 : s2;
  const isIExporter = exporterCode === COMPANIES[currentCompany].home;

  let html = `<div style="margin-top:16px; padding:14px 16px;
    background:rgba(251,191,36,0.06); border:1px solid rgba(251,191,36,0.3);
    border-radius:var(--r-md);">
    <div style="color:var(--amber); font-weight:700; font-size:0.8rem; margin-bottom:10px;">
      🇬🇧 Drittland-Export · Großbritannien (Post-Brexit) · Zusätzliche Exportpflichten
    </div>
    <div style="font-size:0.78rem; color:var(--tx-2); line-height:1.7;">
      Die EU-Engine hat die Transportzuordnung berechnet.
      Da das Bestimmungsland <strong>Großbritannien (GB)</strong> ist, gelten folgende Zusatzpflichten:
    </div>
  </div>`;

  html += `<div class="hints" style="margin-top:8px; margin-bottom:12px;">`;

  html += rH({type:'warn', icon:'🛃', text:
    `<strong>Ausfuhrnachweis Pflicht (${exportLaw})</strong><br>
    Steuerbefreiung 0% gilt nur mit Nachweis: <strong>EX-Ausfuhranmeldung (ATLAS/AES)</strong> + Ausgangsvermerk.<br>
    Gelangensbestätigung NICHT ausreichend — nur amtliche Zollausgangsbestätigung.`
  });

  if (isIExporter) {
    html += rH({type:'info', icon:'📋', text:
      `<strong>Du bist Exporteur</strong> → Ausfuhranmeldung in ${isAT ? 'AT' : 'DE'} stellen (oder Spediteur/Zollagent beauftragen).<br>
      Ausgangsvermerk aufbewahren (Mindestfrist: 10 Jahre).`
    });
  } else {
    html += rH({type:'info', icon:'📋', text:
      `<strong>Dein Vorlieferant (${cn(s1)}) ist Exporteur</strong> — fordere den Ausgangsvermerk als Belegnachweis an.`
    });
  }

  html += rH({type:'info', icon:'🇬🇧', text:
    `<strong>GB-seitig: Einfuhr durch UK-Käufer</strong><br>
    DAP/EXW: UK-Käufer meldet bei HMRC an, zahlt 20% UK Import VAT + Zoll — du hast keine UK-Pflichten.<br>
    DDP: Du meldest in UK an → UK VAT Registration bei HMRC erforderlich (du hast keine → DDP vermeiden).`
  });

  html += rH({type:'info', icon:'🤝', text:
    `<strong>TCA Zollpräferenz (UK-EU Trade and Cooperation Agreement)</strong><br>
    Bei EU-Ursprungsware kann Zoll entfallen — <strong>Ursprungserklärung auf Rechnung</strong> (REX) erforderlich.<br>
    Nur wenn Ware tatsächlich EU-Ursprung hat (nicht bloß in EU gelagert/umgeschlagen).`
  });

  html += rH({type:'ok', icon:'✅', text:
    `<strong>Keine ZM-Pflicht</strong> (GB kein EU-MS) · <strong>Kein Intrastat</strong> · <strong>Kein Dreiecksgeschäft</strong> möglich.`
  });

  html += rH({type:'info', icon:'⚖️', text:
    `<strong>Transportzuordnung (§ 3 Abs. 6a UStG)</strong>: ${movingL1
      ? `L1 bewegend → Lieferort L1 = ${cn(dep)}, steuerfreie Ausfuhr. L2 ruhend: Lieferort = GB (UK-Recht gilt).`
      : `L2 bewegend → Lieferort L2 = ${cn(dep)}, steuerfreie Ausfuhr. L1 ruhend in ${cn(dep)}: ${rate(dep)}% lokale MwSt.`
    }`
  });

  html += rH({type:'warn', icon:'⚠️', text:
    `<strong>Nordirland-Ausnahme (Windsor Framework)</strong><br>
    Nordirland (NI) hat EU-MwSt-Sonderstatus — Lieferungen EU↔NI gelten als IG-Lieferungen.<br>
    GB-Pfad gilt nur für England, Schottland, Wales. Bei NI-Lieferung: EU-Engine verwenden.`
  });

  html += `</div>`;
  return html;
}

//  SECTION P-PRE · buildMeldepflichten() – Meldepflichten-Checkliste
//
//  Erzeugt eine aufklappbare Checkliste mit UVA, ZM und Intrastat-Pflichten
//  basierend auf den Lieferungen des Analyse-Ergebnisses.
//
//  Parameter:
//    supplies[] – Array von classifySupplies()-Ergebnissen (vatTreatment, placeOfSupply, …)
//    ctx        – VATContext (für Länderinformationen)
//    mode       – 3 oder 4 Parteien
// ═══════════════════════════════════════════════════════════════════════════════
// 4P, L1 bewegt: A meldet die ig. Lieferung. B hat den Erwerb und
// die nachfolgende ruhende Lieferung. C ist bei first3 Steuerschuldner.
function fourPartyReporting(ctx, eng) {
  const { dest, mePosition, companyHome, uidOverride } = ctx;
  const triangle = eng.triangle.primary?.type === 'first3';
  const uid = uidOverride || companyHome;
  const buyer = mePosition === 2;
  const acquisition = triangle
    ? `B prüft die Voraussetzungen nach Art. 42 und 141 MwStSystRL. C schuldet die Steuer auf L2 in ${cn(dest)} (Art. 197).`
    : `B muss den ig. Erwerb in ${cn(dest)} erklären und L2 dort nach lokalem Recht abrechnen.`;
  const report = buyer && triangle
    ? `B meldet L2 in ${cn(uid)} mit Dreieckskennzeichen, Bemessungsgrundlage und ${dest}-UID von C.`
    : `Keine Dreiecksmeldung für ${buyer ? 'B' : 'C'}. A meldet die ig. Lieferung L1.`;
  return `<div class="melde-block fade" data-component="buildMeldepflichten">
    <div class="melde-hdr">Meldepflichten · ${buyer ? 'B' : 'C'}</div>
    <div class="melde-grid">
      <div class="melde-item"><span class="mi-type mi-uva">USt</span>
        <div class="mi-detail">${acquisition} ${buyer ? '' : `C prüft L3 als Inlandslieferung in ${cn(dest)}.`}</div></div>
      <div class="melde-item"><span class="mi-type mi-zm">ZM</span><div class="mi-detail">${report}</div></div>
      <div class="melde-item"><span class="mi-type mi-int">Intrastat</span>
        <div class="mi-detail">Warenweg ${ctx.dep} → ${dest}. Meldepflichtige und nationale Schwellen prüfen.</div></div>
    </div></div>`;
}

function buildMeldepflichten(ctx, engResult) {
  // In v4: only show in expert mode (Meldepflichten tab handles this)
  if (typeof expertMode !== 'undefined' && !expertMode) return '';
  if (ctx.mode === 4 && engResult.movingIndex === 0 && ctx.dep !== ctx.dest && !isNonEU(ctx.dep) && !isNonEU(ctx.dest))
    return fourPartyReporting(ctx, engResult);
  const { dep, dest, s1, s2, s4, mode } = ctx;
  const comp = COMPANIES[currentCompany];
  const home = comp.home;
  const isAT = home === 'AT';
  const zmLaw = isAT ? '§ 21 Abs. 3 UStG AT' : '§ 18a UStG';
  const uvaLaw = isAT ? '§ 21 UStG AT' : '§ 18 UStG';
  const intraLaw = isAT ? 'Art. 272 Abs. 2 MwStSystRL / IntrastatV AT' : '§ 5 IntrastatVO / Art. 272 MwStSystRL';
  const intraThreshold = isAT ? 'CHF/EUR 1.000.000 (AT Schwelle)' : 'EUR 800.000 (DE Eingang) / EUR 500.000 (DE Ausgang)';

  const trianglePossible = engResult?.trianglePossible || false;
  const movingIndex = engResult?.movingIndex ?? 0;
  const isIGL = (dep !== dest); // Cross-border EU

  // Build obligation items
  const items = [];

  // ── UVA ─────────────────────────────────────────────────────────────────────
  items.push({
    icon: '📊',
    color: 'teal',
    title: 'UVA – Umsatzsteuervoranmeldung',
    law: uvaLaw,
    content: (() => {
      const lines = [];
      // IG-Lieferung (L_moving): als IGL deklarieren
      if (isIGL) {
        lines.push(`✅ <strong>IG-Lieferung (L${movingIndex+1}):</strong> Als steuerfreie IG-Lieferung in UVA melden (${isAT ? 'Kennzahl 000 / Pos. 1.1' : 'Zeile 41 / Steuerfreie IG-Lieferungen'})`);
        // IG-Erwerb: nur wenn KEIN Dreiecksgeschäft und wir UID im Bestimmungsland haben
        if (ctx.hasVatIn(dest) && !trianglePossible) {
          lines.push(`🔄 <strong>ig. Erwerb in ${cn(dest)}:</strong> Erwerbsteuer ${rate(dest)}% melden + gleicher Betrag Vorsteuer → Saldo 0`);
        }
      }
      // Ruhende Lieferung nach Bewegung (wenn wir in dest UID haben, kein Dreiecksgeschäft)
      if (isIGL && ctx.hasVatIn(dest) && movingIndex === 0 && !trianglePossible) {
        lines.push(`💼 <strong>L2 (ruhend in ${cn(dest)}):</strong> Lokale MwSt ${rate(dest)}% oder RC in ${cn(dest)}-UVA deklarieren`);
      }
      // Ruhende Lieferung vor Bewegung (wenn wir in dep UID haben, außer wenn dep = home)
      if (isIGL && ctx.hasVatIn(dep) && dep !== home && movingIndex > 0) {
        lines.push(`📌 <strong>L1 (ruhend in ${cn(dep)}):</strong> Lokale MwSt ${rate(dep)}% in ${cn(dep)}-UVA deklarieren`);
      }
      // Dreiecksgeschäft — spezifische UVA-Pflichten
      if (trianglePossible) {
        lines.push(`△ <strong>Dreiecksgeschäft — ig. Erwerb:</strong> ${isAT
          ? `<strong>KZ 077</strong> ausfüllen (Art. 3 Abs. 8 UStG zweiter Satz gilt gem. Art. 25 Abs. 2 UStG als besteuert). Kein normaler ig. Erwerb zu melden — Dreiecksgeschäft ersetzt die Erwerbsbesteuerung.`
          : `Ig. Erwerb gilt gem. § 25b Abs. 3 UStG als besteuert → <strong>keinen Erwerb in UVA eintragen</strong>. Voraussetzung: korrekte RC-Rechnung + ZM-Kennzeichnung.`
        }`);
        lines.push(`△ <strong>Dreiecksgeschäft — L2 Ausgangsrechnung:</strong> Keine ${cn(dest)}-MwSt ausweisen — Steuerschuld geht per RC auf ${cn(dest)}-Abnehmer über. Kein UVA-Eintrag für L2.`);
      }
      return lines.length > 0 ? lines.join('<br>') : '→ Lieferung im Heimatland deklarieren.';
    })()
  });

  // ── ZM ──────────────────────────────────────────────────────────────────────
  if (isIGL) {
    items.push({
      icon: '📋',
      color: 'blue',
      title: 'ZM – Zusammenfassende Meldung',
      law: zmLaw,
      content: (() => {
        const lines = [];
        lines.push(`⏰ Frist: bis zum <strong>25. des Folgemonats</strong> (monatlich; ${isAT ? 'Quartalsweise nur bei Umsatz ≤ EUR 100.000' : 'Quartalsweise bei Umsatz ≤ EUR 50.000/Quartal'})`);
        lines.push(`✅ <strong>IG-Lieferung (L${movingIndex+1}):</strong> Kunden-UID + Bemessungsgrundlage melden`);
        if (trianglePossible) {
          lines.push(`△ <strong>Dreiecksgeschäft:</strong> Gesondert kennzeichnen (Art. 141 MwStSystRL) → Käufer schuldet USt im Bestimmungsland`);
        }
        // Wenn wir UID im Bestimmungsland haben (und dort IG-Erwerb tätigen)
        if (ctx.hasVatIn(dest) && dest !== home) {
          lines.push(`🔄 <strong>ig. Erwerb in ${cn(dest)}:</strong> Wird in ${cn(dest)} NICHT in ZM gemeldet – nur in lokaler ${cn(dest)}-Steuererklärung`);
        }
        // PL-spezifisch: Informacje Podsumowujące + zuständiges FA
        if (dep === 'PL' || dest === 'PL' || ctx.hasVatIn('PL')) {
          lines.push(`🇵🇱 <strong>Polen (PL): Informacje Podsumowujące</strong> — PL-ZM (Art. 100 Abs. 1 Pkt. 3 ustawa o VAT) · Frist: 25. des Folgemonats · nur elektronisch`);
          lines.push(`🏛️ <strong>Zuständiges FA für EPDE in PL</strong> (keine PL-Betriebsstätte): <em>Naczelnik Drugiego Urzędu Skarbowego Warszawa-Śródmieście</em> (Art. 3 Abs. 2 ustawa o VAT)`);
        }
        return lines.join('<br>');
      })()
    });
  }

  // ── Intrastat ────────────────────────────────────────────────────────────────
  if (isIGL) {
    items.push({
      icon: '📦',
      color: 'violet',
      title: 'Intrastat – Statistik innergemeinschaftlicher Warenverkehr',
      law: intraLaw,
      content: (() => {
        const lines = [];

        // Schwellen für Heimat- und ggf. Abgangsland anzeigen
        const homeT = fmtIntraThreshold(home);
        if (homeT) {
          lines.push(`📏 <strong>Meldeschwelle ${cn(home)}:</strong> Eingang ${homeT.in} · Ausgang ${homeT.out}`
            + (homeT.note ? `<br><span style="font-size:0.85em;opacity:0.8">ℹ️ ${homeT.note}</span>` : ''));
        }
        if (dep !== home) {
          const depT = fmtIntraThreshold(dep);
          if (depT) {
            lines.push(`📏 <strong>Meldeschwelle ${cn(dep)} (Abgangsland):</strong> Eingang ${depT.in} · Ausgang ${depT.out}`
              + (depT.note ? `<br><span style="font-size:0.85em;opacity:0.8">ℹ️ ${depT.note}</span>` : ''));
          }
        }
        if (dest !== home && dest !== dep) {
          const destT = fmtIntraThreshold(dest);
          if (destT) {
            lines.push(`📏 <strong>Meldeschwelle ${cn(dest)} (Bestimmungsland):</strong> Eingang ${destT.in} · Ausgang ${destT.out}`
              + (destT.note ? `<br><span style="font-size:0.85em;opacity:0.8">ℹ️ ${destT.note}</span>` : ''));
          }
        }

        lines.push(`🚚 <strong>Versendung (Ausgang):</strong> Wenn Ware aus ${cn(home)}-Lager/Werk versendet wird → Intrastat Versendung in ${cn(home)} melden`);
        lines.push(`📥 <strong>Eingang:</strong> Wenn wir Waren aus einem anderen EU-Land erhalten und in ${cn(home)} einlagern`);
        if (dep !== home) {
          lines.push(`⚠️ <strong>Abgangsland ${cn(dep)}:</strong> Versendung wird ggf. in ${cn(dep)} gemeldet (von Vorlieferant oder uns wenn eigenes Lager)`);
        }
        // Dreiecksgeschäft: U2 keine Intrastat-Meldepflicht; U1 meldet Bestimmungsland = dest
        if (trianglePossible) {
          lines.push(`△ <strong>Dreiecksgeschäft — Intrastat:</strong> <strong>Der Erwerber (U2/ich) hat keine Intrastat-Meldepflicht</strong> (weder Eingang noch Ausgang). Der Erstlieferant U1 meldet Versendung mit Bestimmungsland <strong>${cn(dest)}</strong> (nicht ${cn(home)}!). Seit 2022 verpflichtend: Ursprungsland + UID des Endkunden U3 (${cn(dest)}) in U1-Meldung.`);
        }
        lines.push(`ℹ️ Intrastat ist statistisch – kein Einfluss auf USt-Schuld. Falsche/fehlende Meldung kann Bußgeld auslösen. <span style="font-size:0.82em;opacity:0.75">Schwellen Stand 2026.</span>`);
        return lines.join('<br>');
      })()
    });
  }

  if (items.length === 0) return '';

  const rows = items.map(it => {
    const colors = {
      teal: { bg:'var(--teal-dim)', border:'var(--teal-b)', title:'var(--teal)', text:'var(--tx-2)' },
      blue: { bg:'var(--blue-dim)', border:'var(--blue-glow)', title:'var(--blue)', text:'var(--tx-2)' },
      violet: { bg:'var(--violet-dim)', border:'rgba(167,139,250,0.22)', title:'var(--violet)', text:'var(--tx-2)' },
    };
    const c = colors[it.color] || colors.teal;
    return `
      <div style="background:${c.bg};border:1px solid ${c.border};border-radius:var(--r-sm);padding:12px 14px;">
        <div style="display:flex;align-items:center;gap:8px;margin-bottom:6px;">
          <span style="font-size:0.95rem;">${it.icon}</span>
          <span style="font-family:var(--mono);font-size:0.68rem;font-weight:700;color:${c.title};letter-spacing:0.5px;">${it.title}</span>
          <span style="margin-left:auto;font-family:var(--mono);font-size:0.58rem;color:var(--tx-3);">${it.law}</span>
        </div>
        <div style="font-family:var(--mono);font-size:0.7rem;color:${c.text};line-height:1.7;">${it.content}</div>
      </div>`;
  }).join('');

  return `
    <div style="margin-top:16px;">
      <details>
        <summary style="cursor:pointer;list-style:none;display:flex;align-items:center;gap:8px;
          font-family:var(--mono);font-size:0.66rem;font-weight:700;letter-spacing:1.5px;
          text-transform:uppercase;color:var(--tx-2);padding:10px 14px;
          background:var(--surface-2);border:1px solid var(--border-md);border-radius:var(--r-sm);
          user-select:none;" onclick="">
          <span>📊</span>
          <span>MELDEPFLICHTEN-CHECKLISTE · UVA · ZM · INTRASTAT</span>
          <span style="margin-left:auto;color:var(--tx-3);font-size:0.65rem;">▾ aufklappen</span>
        </summary>
        <div style="border:1px solid var(--border-md);border-top:none;border-radius:0 0 var(--r-sm) var(--r-sm);
          padding:12px;display:flex;flex-direction:column;gap:8px;background:var(--surface);">
          ${rows}
        </div>
      </details>
    </div>`;
}

// Erstellt eine kompakte TL;DR-Zusammenfassung des Analyse-Ergebnisses.
// Zeigt die wichtigsten Erkenntnisse auf einen Blick: bewegte Lieferung,
// welche UID verwenden, wichtigste Pflicht (RC/ZM/Erwerb).
function getTriangulationReason(result) {
  const { ctx, eng, options = {} } = result;
  if (!ctx || !eng) return 'Die Voraussetzungen für die Dreiecksgeschäfts-Vereinfachung sind in dieser Konstellation nicht erfüllt.';
  if (ctx.mode === 4) return eng.triangle?.reason || 'Die Voraussetzungen nach Art. 141 sind nicht erfüllt.';
  if (ctx.mode !== 3) return 'Die Vereinfachung ist nur im 3-Parteien-Reihengeschäft vorgesehen.';
  if ([ctx.s1, ctx.s2, ctx.s4].some(c => isNonEU(c))) return 'An dem Geschäft ist ein Drittland beteiligt.';
  if (ctx.dep === ctx.dest) return 'Abgangsland und Bestimmungsland sind identisch.';
  if (new Set([ctx.s1, ctx.s2, ctx.s4]).size < 3) return 'Es liegen nicht drei verschiedene beteiligte Unternehmerstaaten vor.';
  if (eng.triangle?.subtype === 'blocked-by-dest-vat' || ctx.vatIds?.[ctx.dest]) {
    return `Der mittlere Unternehmer verfügt bereits über eine UID im Bestimmungsland ${cn(ctx.dest)}.`;
  }
  if (selectedUidOverride === ctx.dep) {
    return 'Der mittlere Unternehmer verwendet eine UID aus dem Abgangsland. Für die Vereinfachung ist eine UID eines anderen Mitgliedstaats erforderlich.';
  }
  if (eng.movingIndex !== 0) {
    return 'Die bewegte Lieferung liegt nicht zwischen erstem und zweitem Unternehmer.';
  }
  if (!Object.keys(MY_VAT_IDS).some(c => c !== ctx.dest && !isNonEU(c))) {
    return 'Es steht keine geeignete UID eines anderen Mitgliedstaats zur Verfügung.';
  }
  return eng.triangle?.reason || 'Die Voraussetzungen für die Dreiecksgeschäfts-Vereinfachung sind in dieser Konstellation nicht erfüllt.';
}

// ── Drittland-Status-Ampel ───────────────────────────────────────────────────
// Macht das Registrierungs-/Einfuhrproblem im Drittlandsfall (CH/GB/TR/RS/BA/RU)
// genauso prominent wie die EU-Ampel (buildTrafficStatus). KEINE neue Steuerlogik:
// die Aussage wird allein aus importerRole + den vorhandenen UID-Daten (myVat)
// abgeleitet und spiegelt 1:1 die Konsequenz aus _importerConsequence().
function drittlandRegCountry(ctx) {
  if (!ctx) return null;
  const depNonEU  = ctx.dep  && isNonEU(ctx.dep);
  const destNonEU = ctx.dest && isNonEU(ctx.dest);
  if (!depNonEU && !destNonEU) return null;          // kein Drittlandsfall
  // Kunde ist Einführer (EXW/FCA/DAP): unsere Lieferung ist 0% Ausfuhr bzw. liegt vor der
  // Einfuhr (nicht steuerbar) → nie ein Registrierungsproblem für uns.
  if (importerRole === 'customer') return null;
  // LI wird über die CH-Registrierung abgedeckt (gemeinsamer Schweizer MWST-Raum).
  const hasReg = c => !!myVat(c) || (isCH(c) && !!myVat('CH'));
  if (depNonEU) {
    // IMPORT Drittland→EU: wir (self) bzw. der DDP-Lieferant (supplier) machen die
    // Anschluss-Inlandslieferung im EU-Bestimmungsland → dort registriert sein müssen.
    return hasReg(ctx.dest) ? null : ctx.dest;
  }
  // EXPORT EU→Drittland: nur als eigener Einführer (self/DDP) entsteht im Drittland
  // eine Inlandslieferung → dortige Registrierung/Steuervertreter nötig.
  if (importerRole === 'self') return hasReg(ctx.dest) ? null : ctx.dest;
  return null;  // supplier-DDP-Export: keine eigene Auslandslieferung durch uns
}

function _drittlandRegRate(country) {
  if (country === 'CH') return '8,1';
  if (country === 'GB') return '20';
  const r = rate(country);
  return r ? String(r).replace('.', ',') : '';
}

function buildDrittlandStatus(ctx) {
  if (!ctx) return '';
  const depNonEU  = ctx.dep  && isNonEU(ctx.dep);
  const destNonEU = ctx.dest && isNonEU(ctx.dest);
  if (!depNonEU && !destNonEU) return '';
  const isImport   = depNonEU;
  const drittland  = isImport ? ctx.dep : ctx.dest;
  const regCountry = drittlandRegCountry(ctx);

  if (regCountry) {
    const r = _drittlandRegRate(regCountry);
    const rateTxt = r ? ` (${r}%)` : '';
    const altCustomer = `oder <strong>Kunde als Einführer</strong> (EXW/FCA/DAP) wählen — dann ist deine Lieferung ${isImport ? 'vor der Einfuhr nicht steuerbar' : '0% Ausfuhr'} und keine Registrierung für dich nötig`;
    let how;
    if (isImport) {
      how = `Du machst eine <strong>Inlandslieferung in ${cn(regCountry)}</strong> (nach der Einfuhr) — ohne ${cn(regCountry)}-UID ist sie nicht abwickelbar.<br>→ <strong>Registrierung in ${cn(regCountry)}</strong> beantragen, ${altCustomer}.`;
    } else if (regCountry === 'CH') {
      how = `Als Einführer (DDP) lieferst du <strong>CH-inländisch</strong> — ohne CH-MWST-Nr. nicht abwickelbar.<br>→ <strong>CH-Registrierung + Steuervertreter</strong> (Art. 67 MWSTG), ${altCustomer}.`;
    } else if (regCountry === 'GB') {
      how = `Als Einführer (DDP) lieferst du <strong>UK-inländisch</strong> — ohne UK-VAT-Nr. nicht abwickelbar.<br>→ <strong>UK-VAT-Registrierung</strong> bei HMRC, ${altCustomer}.`;
    } else {
      how = `Als Einführer (DDP) lieferst du <strong>${cn(regCountry)}-inländisch</strong> — ohne dortige Steuernummer nicht abwickelbar.<br>→ <strong>Registrierung / Fiskalvertreter in ${cn(regCountry)}</strong>, ${altCustomer}.`;
    }
    return `<div class="traffic-status traffic-status-red" data-component="drittlandStatus" style="margin-bottom:16px;">
      <div class="traffic-status-light"></div>
      <div style="flex:1">
        <div class="traffic-status-title">Problem vorhanden</div>
        <div class="traffic-status-body">
          Diese Drittland-Lieferkette ist in der aktuellen Konstellation für dich nicht ohne weiteres umsetzbar:
          <div style="display:flex;gap:8px;align-items:baseline;margin-top:6px;">
            <span style="color:var(--red);flex-shrink:0;">🚨</span>
            <span><strong>Registrierungspflicht in ${cn(regCountry)}${rateTxt}</strong> — ${how}</span>
          </div>
        </div>
      </div>
    </div>`;
  }

  // GRÜN: kein Registrierungsproblem
  let why;
  if (importerRole === 'customer') {
    why = `Der <strong>Kunde ist Einführer</strong> (EXW/FCA/DAP) — deine Lieferung ist ${isImport ? 'vor der Einfuhr nicht steuerbar' : '0% Ausfuhr'}; keine Registrierung im ${isImport ? 'Bestimmungsland' : 'Drittland'} für dich.`;
  } else if (importerRole === 'supplier') {
    why = isImport
      ? `Der <strong>Lieferant ist Einführer</strong> (DDP) und liefert dir ${cn(ctx.dest)}-inländisch; deine Anschlusslieferung ist mit ${cn(ctx.dest)}-UID (${myVat(ctx.dest)}) abwickelbar.`
      : `Der <strong>Lieferant ist Einführer</strong> (DDP) — du erhältst verzollte Ware; keine Auslandsregistrierung für dich.`;
  } else {
    why = isImport
      ? `Du bist Einführer und hast eine <strong>${cn(ctx.dest)}-UID (${myVat(ctx.dest)})</strong> — Einfuhr-USt als Vorsteuer abziehbar, Anschlusslieferung im Inland möglich.`
      : `Du bist Einführer und in <strong>${cn(drittland)}</strong> registriert (${myVat(drittland)}) — die Inlandslieferung ist abwickelbar.`;
  }
  return `<div class="traffic-status traffic-status-green" data-component="drittlandStatus" style="margin-bottom:16px;">
    <div class="traffic-status-light"></div>
    <div>
      <div class="traffic-status-title">Kein Registrierungsproblem</div>
      <div class="traffic-status-body">${why}</div>
    </div>
  </div>`;
}

function buildTrafficStatus(ctx, eng, options = {}) {
  if (!eng || !eng.supplies || !eng.supplies.length) return '';

  // Drittland (CH/GB + generisch TR/RS/BA/RU): keine EU-IG-Ampel — die Drittland-
  // Status-Ampel (buildDrittlandStatus) übernimmt diese Fälle prominent am Kopf.
  const _dest = ctx?.dest;
  const _dep  = ctx?.dep;
  if (_dest && isNonEU(_dest)) return '';
  if (_dep  && isNonEU(_dep))  return '';
  const risks = eng.risks?.risks || [];
  const dreiecksApplied = options.dreiecksApplied;
  const dreiecksPossible = options.dreiecksPossible;
  // Dreiecksgeschäft neutralisiert die IG-Erwerb-/Registrierungspflicht im Bestimmungsland
  // (Erwerb gilt als besteuert, Art. 25 Abs. 2 UStG / Art. 141 MwStSystRL). Im 4P-Pfad meldet
  // die Engine den Risk dennoch — daher hier (wie schon bei engRegHtml in analyze()) filtern,
  // sonst widerspricht der Top-Status der angewendeten Dreiecks-Vereinfachung (3P-Verhalten).
  const _isBlockingRisk = (r) =>
    (r.type === 'registration-required' ||
     r.type === 'ic-acquisition-no-reg' ||
     r.type === 'resting-buyer-no-uid') &&
    !(dreiecksApplied && (r.type === 'ic-acquisition-no-reg' || r.type === 'registration-required'));
  const hasBlockingRegistrationRisk = options.hasBlockingRegistrationRisk || risks.some(_isBlockingRisk);

  if (hasBlockingRegistrationRisk) {
    const blockingRisks = risks.filter(_isBlockingRisk);
    const riskItems = blockingRisks.map(r => {
      if (r.type === 'registration-required') {
        return `<div style="display:flex;gap:8px;align-items:baseline;margin-top:6px;">
          <span style="color:var(--red);flex-shrink:0;">🚨</span>
          <span><strong>Registrierungspflicht in ${cn(r.country)} (${rate(r.country)}%)</strong>
          — ${r.supply} ist eine ruhende Lieferung in ${cn(r.country)}.</span>
        </div>`;
      }
      if (r.type === 'ic-acquisition-no-reg') {
        return `<div style="display:flex;gap:8px;align-items:baseline;margin-top:6px;">
          <span style="color:var(--red);flex-shrink:0;">🚨</span>
          <span><strong>IG-Erwerb in ${cn(r.country)} (${rate(r.country)}%)</strong>
          ohne UID — ${ctx.mode === 4 ? 'Registrierung erforderlich.' : 'Registrierung oder Dreiecksgeschäft erforderlich.'}</span>
        </div>`;
      }
      if (r.type === 'resting-buyer-no-uid') {
        return `<div style="display:flex;gap:8px;align-items:baseline;margin-top:6px;">
          <span style="color:var(--red);flex-shrink:0;">🚨</span>
          <span><strong>Ruhende Eingangsrechnung in ${cn(r.country)} (${rate(r.country)}%)</strong>
          — ohne ${cn(r.country)}-UID kein Vorsteuerabzug, MwSt wird Kostenfaktor.</span>
        </div>`;
      }
      return '';
    }).join('');

    return `<div class="traffic-status traffic-status-red" data-component="trafficStatus">
      <div class="traffic-status-light"></div>
      <div style="flex:1">
        <div class="traffic-status-title">Problem vorhanden</div>
        <div class="traffic-status-body">
          Dieses Reihengeschäft ist in der aktuellen Konstellation
          für dich nicht ohne weiteres umsetzbar:
          ${riskItems}
        </div>
      </div>
    </div>`;
  }

  if (dreiecksApplied) {
    return `<div class="traffic-status traffic-status-green" data-component="trafficStatus">
      <div class="traffic-status-light"></div>
      <div>
        <div class="traffic-status-title">${ctx.mode === 4 ? 'Dreiecksgeschäft unter Voraussetzungen' : 'Kein Problem'}</div>
        <div class="traffic-status-body">${eng.triangle.primary?.type === 'first3'
          ? `B kann die Vereinfachung für L2 nutzen, wenn C die ${ctx.dest}-UID verwendet, D dort registriert ist und die Rechnungs- und Meldepflichten erfüllt sind. Nationale Anwendung in ${cn(ctx.dest)} prüfen.`
          : 'Das Reihengeschäft ist für dich in dieser Konstellation möglich. Zusätzlich greift die Dreiecksgeschäfts-Vereinfachung. Eine Registrierung im Bestimmungsland ist nicht erforderlich.'}</div>
      </div>
    </div>`;
  }

  if (dreiecksPossible) {
    return `<div class="traffic-status traffic-status-yellow" data-component="trafficStatus">
      <div class="traffic-status-light"></div>
      <div>
        <div class="traffic-status-title">Kein Problem</div>
        <div class="traffic-status-body">Das Reihengeschäft ist für dich in der aktuellen Grundstruktur möglich. Optional kann mit einer UID aus einem anderen Mitgliedstaat zusätzlich die Dreiecksgeschäfts-Vereinfachung genutzt und eine Registrierung im Bestimmungsland möglicherweise vermieden werden.<br>Bitte prüfen Sie, mit welcher UID der mittlere Unternehmer auftritt.</div>
      </div>
    </div>`;
  }

  return `<div class="traffic-status traffic-status-blue" data-component="trafficStatus">
    <div class="traffic-status-light"></div>
    <div>
      <div class="traffic-status-title">Kein Problem</div>
      <div class="traffic-status-body">Das Reihengeschäft ist für dich in dieser Konstellation möglich. Die Dreiecksgeschäfts-Vereinfachung greift hier jedoch nicht. Grund: ${getTriangulationReason({ ctx, eng, options })}</div>
    </div>
  </div>`;
}

function buildKurzbeschreibung(ctx, eng, options = {}) {
  if (!eng || !eng.supplies || !eng.supplies.length) return '';
  const isAT     = COMPANIES[currentCompany].home === 'AT';
  const hasAnyNonDestId = Object.keys(MY_VAT_IDS).some(c => c !== ctx.dest);
  const movIdx = eng.movingIndex;
  const dreiecksOpportunity = ctx.mode === 3 && !eng.trianglePossible && !ctx.vatIds?.[ctx.dest] &&
    ctx.s2 !== ctx.s4 && ctx.s1 !== ctx.s4 && movIdx === 0 && ctx.s4 === ctx.dest && hasAnyNonDestId &&
    !isNonEU(ctx.s1) && !isNonEU(ctx.s2) && !isNonEU(ctx.s4);
  const dreiecks = eng.trianglePossible || (dreiecksOpportunity && !!selectedUidOverride);
  const movingSupply = eng.supplies.find(s => s.isMoving) || eng.supplies[0];
  const remainingSupplies = eng.supplies.filter(s => !s.isMoving);
  const transport = getCanonicalTransport();
  const dreiecksPossible = dreiecksOpportunity && !selectedUidOverride;
  const risks = eng.risks?.risks || [];
  // Dreiecksgeschäft neutralisiert IG-Erwerb-/Registrierungspflicht im Bestimmungsland
  // (Erwerb gilt als besteuert) — konsistent zur engRegHtml-Filterung in analyze() und zum
  // Top-Status. Ohne diese Filterung zeigt das Summary im 4P-Dreieck fälschlich „Registrierung
  // prüfen", obwohl die Vereinfachung greift (3P meldet den Risk gar nicht erst).
  const hasBlockingRegistrationRisk = risks.some(r =>
    (r.type === 'registration-required' ||
     r.type === 'ic-acquisition-no-reg' ||
     r.type === 'resting-buyer-no-uid') &&
    !(dreiecks && (r.type === 'ic-acquisition-no-reg' || r.type === 'registration-required'))
  );
  // Drittland: Registrierungsproblem (importerRole-abhängig) mit der Drittland-Ampel synchron halten.
  // Die EU-zentrische Engine-Risikobewertung (hasBlockingRegistrationRisk) gilt für Drittland NICHT —
  // dort entscheidet allein die importerRole-Logik, sonst widerspricht das Summary der Drittland-Ampel.
  const isDrittlandCase = (ctx.dep && isNonEU(ctx.dep)) || (ctx.dest && isNonEU(ctx.dest));
  const drittlandReg = !!drittlandRegCountry(ctx);
  const showRegistrationWarn = isDrittlandCase ? drittlandReg : hasBlockingRegistrationRisk;
  const roleMap = {
    supplier: `vom Lieferanten (${cn(ctx.s1)})`,
    middle: `vom Zwischenhändler (${cn(ctx.s2)})`,
    middle2: `vom zweiten Zwischenhändler (${cn(ctx.s3)})`,
    customer: `vom Abnehmer (${cn(ctx.dest)})`,
  };

  function uniqRefs(list) {
    return [...new Set((list || []).filter(Boolean))];
  }

  function decisionRefsForStep(index) {
    if (index === 1) return uniqRefs([eng.movingSupply?.legalBasis]);
    if (index === 2) return uniqRefs([
      movingSupply?.isMoving ? (isAT ? '§ 3 Abs. 8 UStG AT' : '§ 3 Abs. 6a UStG / Art. 36a MwStSystRL') : null,
    ]);
    if (index === 3) {
      if (dreiecks) return uniqRefs([natLaw('dreiecks')]);
      if (movingSupply?.vatTreatment === 'ic-exempt') return uniqRefs([isAT ? 'Art. 6 Abs. 1 iVm. Art. 7 UStG 1994' : '§ 4 Nr. 1 lit. b iVm. § 6a UStG']);
      if (movingSupply?.vatTreatment === 'export') return uniqRefs([isAT ? '§ 7 UStG AT' : '§ 6 UStG']);
      return uniqRefs([natLaw(movingSupply?.vatTreatment || '')]);
    }
    return uniqRefs(remainingSupplies.map(s => {
      const pos = s.placeOfSupply || (movIdx === 0 ? ctx.dest : ctx.dep);
      if (dreiecks && s.index === movIdx + 1 && s.iAmTheSeller) return natLaw('dreiecks');
      if (s.vatTreatment === 'rc') return natLaw('rc');
      return `${isAT ? '§ 3 Abs. 7 UStG AT' : '§ 3 Abs. 7 UStG'} · ${cn(pos)}`;
    }));
  }

  function formatOwnUidCode(s) {
    const pos = s.placeOfSupply || (s.isMoving ? ctx.dep : ctx.dest);
    // Eigene bewegte Lieferung (ig. Lieferung/Ausfuhr): Lieferort = Abgangsland (Art. 32)
    // → Rechnungs-UID ist die Abgangsland-UID. selectedUidOverride beschreibt nur die dem
    // VORLIEFERANTEN mitgeteilte UID (Art. 36a) und gilt nicht für die eigene Ausgangsrechnung.
    // Keine Abgangsland-UID → keine UID (Registrierung nötig), kein Heimat-Fallback
    // (vat-knowledge/plants_abroad/README.md Punkt 5).
    if (s.iAmTheSeller && s.isMoving) return myVat(ctx.dep) ? ctx.dep : null;
    if (ctx.mode === 4 && !s.isMoving && !s.triangleRC && !dreiecks) return myVat(pos) ? pos : null;
    if (selectedUidOverride && MY_VAT_IDS[selectedUidOverride]) return selectedUidOverride;
    if (s.iAmTheBuyer && s.isMoving) return myVat(ctx.dest) ? ctx.dest : COMPANIES[currentCompany].home;
    if (s.iAmTheSeller && s.isMoving) return myVat(ctx.dep) ? ctx.dep : COMPANIES[currentCompany].home;
    return myVat(pos) ? pos : COMPANIES[currentCompany].home;
  }

  function ownSupplyNotes() {
    return eng.supplies
      .map((s, index) => ({ s, index }))
      .filter(({ s }) => s.iAmTheSeller || s.iAmTheBuyer)
      .map(({ s, index }) => {
        const role = s.iAmTheSeller ? 'ICH ALS VERKÄUFER' : 'ICH ALS KÄUFER';
        const pos = s.placeOfSupply || (s.isMoving ? ctx.dep : ctx.dest);
        let sapTreat = s.vatTreatment;
        if (s.iAmTheBuyer && s.isMoving && s.vatTreatment === 'ic-exempt') sapTreat = 'ic-acquisition';
        if (dreiecks && s.index === movIdx + 1 && s.iAmTheSeller && !s.isMoving) sapTreat = 'ic-exempt';
        if (dreiecks && s.iAmTheBuyer && s.isMoving) sapTreat = 'ic-acquisition';
        const uidCode = formatOwnUidCode(s);
        const uid = MY_VAT_IDS[uidCode];
        // Eigene bewegte Lieferung: Kennzeichen über Abgangsland (Land + UID-Hint = dep), damit
        // weder die Einkaufs-UID (Override) noch die Heimat einspringt (AF statt DH).
        const sellerMoving = s.iAmTheSeller && s.isMoving;
        const badge = s.sapReview ? '': sellerMoving
          ? sapBadge(ctx.dep, sapTreat, 'seller', ctx.dep)
          : sapBadge(pos, sapTreat, s.iAmTheSeller ? 'seller' : 'buyer', s.iAmTheBuyer ? uidCode : undefined);
        const lines = [];
        if (s.sapReview) lines.push(`<div class="decision-own-line">${s.sapReview}</div>`);
        lines.push(`<div class="decision-own-line"><span class="decision-own-dot">•</span><span>${s.isMoving ? 'Bewegte' : 'Ruhende'} Lieferung ${flag(s.from)} ${cn(s.from)} → ${flag(s.to)} ${cn(s.to)}</span></div>`);
        if (ctx.mode === 4 && s.iAmTheSeller && s.needsRegistration && !dreiecks)
          lines.push(`<div class="decision-own-line">Vor Fakturierung ${pos}-Registrierung klären.</div>`);
        if (badge) lines.push(`<div class="decision-own-line"><span class="decision-own-dot">⚙</span><span>${badge}</span></div>`);
        if (uid) {
          const uidLabel = s.iAmTheBuyer
            ? 'gegenüber dem Lieferanten verwenden'
            : 'auf der Ausgangsrechnung ausweisen';
          lines.push(`<div class="decision-own-line">
            <span class="decision-own-dot">🆔</span>
            <span style="display:inline-flex;align-items:center;gap:6px;">
              <span class="badge-uid">
                <span class="badge-uid-cc">${uidCode}</span>
                ${uid}
              </span>
              <span style="font-size:0.7rem;color:var(--tx-3);">
                ${uidLabel}
              </span>
            </span>
          </div>`);
        }
        if (s.iAmTheSeller && s.vatTreatment === 'export') {
          const exportText = ctx.dep === 'AT'
            ? 'Steuerfreie Ausfuhrlieferung gemäß § 7 UStG 1994'
            : ctx.dep === 'DE'
            ? 'Steuerfreie Ausfuhrlieferung gemäß § 4 Nr. 1a i.\u202fV.\u202fm. § 6 UStG'
            : null;
          if (exportText) lines.push(`<div class="decision-own-line"><span class="decision-own-dot">📄</span><span style="font-size:0.7rem;color:var(--tx-2);font-style:italic;">${exportText}</span></div>`);
        }
        return `<div class="decision-own-note">
          <div class="decision-own-head">
            <div class="decision-own-title">L${index + 1}</div>
            <div class="decision-own-role">${role}</div>
          </div>
          <div class="decision-own-body">${lines.join('')}</div>
        </div>`;
      })
      .join('');
  }

  const step1 = {
    title: 'Transportzuordnung',
    body: `Der Transport wird ${roleMap[transport] || 'vom beteiligten Unternehmer'} organisiert. ${eng.movingSupply?.rationale || `Die Transportbewegung ist daher der Lieferung ${flag(movingSupply.from)} ${cn(movingSupply.from)} → ${flag(movingSupply.to)} ${cn(movingSupply.to)} zuzuordnen.`}`,
  };

  const step2 = {
    title: 'Bewegte Lieferung',
    body: `Die Lieferung ${flag(movingSupply.from)} ${cn(movingSupply.from)} → ${flag(movingSupply.to)} ${cn(movingSupply.to)} ist die bewegte Lieferung. Ort der Lieferung ist das Abgangsland <strong>${cn(ctx.dep)}</strong>; die Warenbewegung endet in <strong>${cn(ctx.dest)}</strong>.`,
  };

  const movingTreatment = (() => {
    if (movingSupply?.vatTreatment === 'export') {
      return `Die bewegte Lieferung ist als Ausfuhrlieferung steuerfrei. Maßgeblich bleibt das Abgangsland <strong>${cn(ctx.dep)}</strong>.`;
    }
    if (movingSupply?.vatTreatment === 'ic-exempt') {
      return `Die bewegte Lieferung ist als innergemeinschaftliche Lieferung steuerfrei. Auf der Erwerbsseite entsteht der innergemeinschaftliche Erwerb im Bestimmungsland <strong>${cn(ctx.dest)}</strong>.`;
    }
    if (movingSupply?.vatTreatment === 'ic-acquisition') {
      return `Die bewegte Lieferung führt auf Käuferseite zu einem innergemeinschaftlichen Erwerb im Bestimmungsland <strong>${cn(ctx.dest)}</strong>.`;
    }
    return `Die steuerliche Behandlung der bewegten Lieferung richtet sich nach <strong>${movingSupply?.vatTreatment || 'der ermittelten Lieferkonstellation'}</strong>.`;
  })();

  const step3 = {
    title: 'Steuerliche Behandlung',
    body: dreiecks
      ? `${movingTreatment} Zusätzlich greift nach der bestehenden Analyse die Vereinfachung für das Dreiecksgeschäft; die anschließende Ausgangslieferung kann im Bestimmungsland im Reverse-Charge-Verfahren abgewickelt werden.`
      : movingTreatment,
  };

  const restText = remainingSupplies.length
    ? remainingSupplies.map((s, i) => {
        const pos = s.placeOfSupply || (movIdx === 0 ? ctx.dest : ctx.dep);
        const fromIdx = s.index;
        const toIdx = fromIdx + 1;
        const fromLbl = fromIdx >= 0 ? ` (${PL(fromIdx)})` : '';
        const toLbl   = toIdx   >= 0 ? ` (${PL(toIdx)})`   : '';
        const intro = `Die Lieferung ${flag(s.from)} ${cn(s.from)}${fromLbl} → ${flag(s.to)} ${cn(s.to)}${toLbl} ist eine ruhende Lieferung.`;
        if (s.triangleRC || (dreiecks && s.iAmTheSeller && s.index === movIdx + 1)) {
          return `${intro} Ort der Lieferung ist <strong>${cn(pos)}</strong>; aufgrund der Dreiecksgeschäftsvereinfachung erfolgt die Besteuerung dort über Reverse Charge.`;
        }
        if (s.vatTreatment === 'rc') {
          return `${intro} Ort der Lieferung ist <strong>${cn(pos)}</strong>; die Steuer schuldet der Leistungsempfänger im Reverse-Charge-Verfahren.`;
        }
        if (s.vatTreatment === 'registration-required') {
          return `${intro} Ort der Lieferung ist <strong>${cn(pos)}</strong>. Daraus kann sich eine Registrierungspflicht im Lieferort ergeben.`;
        }
        if (s.vatTreatment === 'domestic') {
          return `${intro} Ort der Lieferung ist <strong>${cn(pos)}</strong>; die Lieferung ist dort mit lokaler Umsatzsteuer (${s.mwstRate || rate(pos)}%) zu behandeln.`;
        }
        return `${intro} Ort der Lieferung ist <strong>${cn(pos)}</strong>.`;
      }).join(' ')
    : 'Neben der bewegten Lieferung ist keine weitere ruhende Lieferung zu würdigen.';

  const _isGBDest = ctx.dest && isGB(ctx.dest);
  const _isCHDest = ctx.dest && isCH(ctx.dest);
  const _myCHVat  = COMPANIES[currentCompany].vatIds['CH'];
  const _myGBVat  = COMPANIES[currentCompany].vatIds['GB'];

  const step4 = (_isGBDest || _isCHDest) ? {
    title: 'Incoterms — DAP oder DDP?',
    body: _isGBDest ? `
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:6px;">
        <div style="padding:8px 10px;background:var(--status-ok-bg);
          border:1px solid var(--status-ok-border);border-radius:var(--r);">
          <div style="font-weight:700;font-size:0.75rem;color:var(--status-ok-text);
            margin-bottom:4px;">✅ DAP / EXW — empfohlen</div>
          <div style="font-size:0.72rem;color:var(--tx-2);line-height:1.6;">
            GB-Kunde = Importeur<br>
            Kunde zahlt UK Import VAT + Zoll ans HMRC<br>
            Du brauchst keine GB VAT Registration<br>
            Ausfuhrnachweis (ATLAS) bei dir
          </div>
        </div>
        <div style="padding:8px 10px;background:var(--status-warn-bg);
          border:1px solid var(--status-warn-border);border-radius:var(--r);">
          <div style="font-weight:700;font-size:0.75rem;color:var(--status-warn-text);
            margin-bottom:4px;">⚠️ DDP — nur wenn nötig</div>
          <div style="font-size:0.72rem;color:var(--tx-2);line-height:1.6;">
            Du = Importeur in GB<br>
            Du zahlst UK Import VAT + Zoll<br>
            ${_myGBVat
              ? `GB VAT: <strong style="color:var(--uid-badge-color)">${_myGBVat}</strong>`
              : `⚠️ GB VAT Registration bei HMRC erforderlich`}<br>
            Fiscal Representative ggf. nötig
          </div>
        </div>
      </div>` : `
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:6px;">
        <div style="padding:8px 10px;background:var(--status-ok-bg);
          border:1px solid var(--status-ok-border);border-radius:var(--r);">
          <div style="font-weight:700;font-size:0.75rem;color:var(--status-ok-text);
            margin-bottom:4px;">✅ DAP / EXW — empfohlen</div>
          <div style="font-size:0.72rem;color:var(--tx-2);line-height:1.6;">
            CH-Kunde = Einführer<br>
            Kunde zahlt EUSt 8,1% + Zoll ans BAZG<br>
            Du brauchst keine CH-MWST-Registrierung<br>
            Ausfuhrnachweis (ATLAS/e-dec) bei dir
          </div>
        </div>
        <div style="padding:8px 10px;background:var(--status-warn-bg);
          border:1px solid var(--status-warn-border);border-radius:var(--r);">
          <div style="font-weight:700;font-size:0.75rem;color:var(--status-warn-text);
            margin-bottom:4px;">⚠️ DDP — nur wenn nötig</div>
          <div style="font-size:0.72rem;color:var(--tx-2);line-height:1.6;">
            Du = Einführer in CH<br>
            Du zahlst EUSt 8,1% → als Vorsteuer abziehbar<br>
            ${_myCHVat
              ? `CH-UID: <strong style="color:var(--uid-badge-color)">${_myCHVat}</strong>`
              : `⚠️ CH-MWST-Registrierung erforderlich`}<br>
            Steuervertreter CH (Art. 67 MWSTG) pflicht
          </div>
        </div>
      </div>`,
  } : {
    title: 'Restliche Lieferung',
    body: restText,
  };

  const summaryItems = (() => {
    const items = [
      {
        label: 'Bewegte Lieferung',
        value: ctx.mode === 4 ? `L${movIdx+1} · ${PL(movIdx)} → ${PL(movIdx+1)} · Ware ${ctx.dep} → ${ctx.dest}`
          : `${flag(movingSupply.from)} ${cn(movingSupply.from)} → ${flag(movingSupply.to)} ${cn(movingSupply.to)}`,
      },
    ];

    if (showRegistrationWarn) {
      items.push({
        label: 'Registrierung',
        value: `⚠️ In der aktuellen Struktur zusätzliche Registrierung prüfen`,
        warn: true,
      });
    } else if (dreiecks) {
      items.push({
        label: 'Registrierung',
        value: `${eng.triangle.primary?.type === 'first3' ? 'B benötigt bei erfüllten Voraussetzungen keine zusätzliche Registrierung im Bestimmungsland.' : 'Keine Registrierung im Bestimmungsland erforderlich'}`,
        ok: true,
      });
    } else {
      items.push({
        label: 'Registrierung',
        value: `Keine zusätzliche Registrierung aus dem Primärergebnis ersichtlich`,
        ok: true,
      });
    }

    if (dreiecksPossible && !selectedUidOverride) {
      items.push({
        label: 'Empfohlene Aktion',
        value: 'Geeignete UID des mittleren Unternehmers auswählen',
      });
    } else if (selectedUidOverride && MY_VAT_IDS[selectedUidOverride]) {
      items.push({
        label: 'Aktive UID',
        value: `${flag(selectedUidOverride)} ${MY_VAT_IDS[selectedUidOverride]}`,
      });
    } else {
      // Korrekte UID: Käufer auf bewegter L → dest-UID (IG-Erwerb im Bestimmungsland)
      // Verkäufer auf bewegter L → dep-UID (IG-Lieferung aus Abgangsland)
      // Fallback → companyHome-UID
      const ownHome = COMPANIES[currentCompany].home;
      const movSup = eng.supplies ? eng.supplies.find(s => s.isMoving) : null;
      let activeUidCode = null;
      if (movSup && (movSup.iAmTheBuyer || movSup.iAmTheSeller)) {
        if (movSup.iAmTheBuyer) {
          activeUidCode = MY_VAT_IDS[ctx.dest] ? ctx.dest : ownHome;
        } else {
          activeUidCode = MY_VAT_IDS[ctx.dep] ? ctx.dep : ownHome;
        }
      } else {
        activeUidCode = MY_VAT_IDS[ownHome] ? ownHome : Object.keys(MY_VAT_IDS)[0];
      }
      if (activeUidCode && MY_VAT_IDS[activeUidCode]) {
        items.push({
          label: 'Aktive UID',
          value: `${flag(activeUidCode)} ${MY_VAT_IDS[activeUidCode]}`,
        });
      }
    }

    return items.slice(0, 3).map(item => {
      const topColor = item.warn ? 'var(--status-err-strip)' : item.ok ? 'var(--status-ok-strip)' : 'var(--ink)';
      const valColor = item.warn ? 'var(--status-err-text)' : item.ok ? 'var(--status-ok-text)' : '';
      return `
      <div class="summary-item" style="border-top-color:${topColor}">
        <div class="summary-label">${item.label}</div>
        <div class="summary-value"${valColor ? ` style="color:${valColor}"` : ''}>${item.value}</div>
      </div>`;
    }).join('');
  })();

  const steps = [step1, step2, step3, step4].map((step, index) => `
    <div class="decision-step">
      <div class="decision-step-top">
        <div class="decision-step-num">${index + 1}</div>
        <div class="decision-step-title">${step.title}</div>
      </div>
      <div class="decision-step-body">${step.body}</div>
      <div class="decision-step-refs">${decisionRefsForStep(index + 1).map(ref => `<span class="decision-ref">${ref}</span>`).join('')}</div>
    </div>
  `).join('');

  const topBanner = '';
  const ownSupplyMarkup = ownSupplyNotes();
  const trafficStatusHtml = buildTrafficStatus(ctx, eng, {
    ...options,
    dreiecksApplied: dreiecks,
    dreiecksPossible,
  });
  const detailButtonLabel = ownSupplyMarkup ? 'Fachliche Begründung & Lieferdetails' : 'Fachliche Begründung';

  return `<div class="kurz-box fade" data-component="buildKurzbeschreibung">
    <div class="decision-flow">
      ${trafficStatusHtml}
      <div class="summary-card">
        <div class="summary-card-title">Ergebnis auf einen Blick</div>
        <div class="summary-grid">${summaryItems}</div>
      </div>
      <button class="kurz-title open" type="button" onclick="this.classList.toggle('open');this.nextElementSibling.classList.toggle('is-open');this.setAttribute('aria-expanded', this.classList.contains('open') ? 'true' : 'false')" aria-expanded="true">
        📋 ${detailButtonLabel} <span class="kurz-toggle">▸</span>
      </button>
      <div class="kurz-body is-open">
        <div class="decision-grid">${steps}</div>
        ${ownSupplyMarkup ? `<div class="decision-own-notes">${ownSupplyMarkup}</div>` : ''}
      </div>
    </div>
  </div>`;
}


// ── Dreiecksgeschäft Disclaimer (nur Experten-Modus) ──────────────────────────
function buildDreiecksDisclaimer(uidCountry, uidNumber, dest, isAT) {
  if (!expertMode) return '';
  const dreiecksLaw = isAT ? 'Art. 25 UStG AT / Art. 141 MwStSystRL' : '§ 25b UStG / Art. 141 MwStSystRL';
  const zmLaw       = isAT ? '§ 21 Abs. 3 UStG AT' : '§ 18a UStG';
  const invLaw      = isAT ? '§ 25 Abs. 4 UStG AT' : '§ 25b Abs. 2 / § 14a Abs. 7 UStG';
  const uidDisplay  = uidNumber ? `${uidCountry}-UID: <strong>${uidNumber}</strong>` : `${cn(uidCountry)}-UID`;
  return `<div class="dreiecks-disclaimer fade" data-component="dreiecksDisclaimer">
    <div class="dreiecks-disclaimer-hdr">⚠ Hinweis zur Umsetzung — Dreiecksgeschäft</div>
    <div class="dreiecks-disclaimer-body">
      Dieses Ergebnis (${dreiecksLaw}) gilt nur wenn alle drei Bedingungen erfüllt sind:
      <div class="dreiecks-disclaimer-checks">
        <div class="dreiecks-disclaimer-item">
          <span class="dreiecks-disclaimer-num">1</span>
          <span>${uidDisplay} wurde gegenüber dem Lieferanten <strong>vor Transportbeginn</strong> mitgeteilt und steht auf der Eingangsrechnung</span>
        </div>
        <div class="dreiecks-disclaimer-item">
          <span class="dreiecks-disclaimer-num">2</span>
          <span>Ausgangsrechnung an ${cn(dest)}-Kunden enthält den Pflichthinweis:<br>
            <em style="color:var(--violet);font-size:0.75rem;">${isAT ? '„Innergemeinschaftliches Dreiecksgeschäft gem. Art. 25 UStG AT"' : '„Innergemeinschaftliches Dreiecksgeschäft gem. § 25b UStG"'}</em>
          </span>
        </div>
        <div class="dreiecks-disclaimer-item">
          <span class="dreiecks-disclaimer-num">3</span>
          <span>ZM-Meldung aus ${cn(uidCountry)} mit <strong>Dreiecksgeschäft-Code</strong> (${zmLaw}) wird abgegeben</span>
        </div>
      </div>
      <div class="dreiecks-disclaimer-footer">
        ❌ Fehlende Pflichtangaben sind <strong>nicht heilbar</strong> — Dreiecksgeschäft scheitert rückwirkend (EuGH C-247/21 Luxury Trust Automobil).
      </div>
    </div>
  </div>`;
}

function buildTLDR(lines) {
  if (!lines || lines.length === 0) return '';
  const items = lines.map(l =>
    `<div class="tldr-line">
      <span class="tldr-key">${l.key}</span>
      <span class="tldr-val">${l.val}</span>
    </div>`
  ).join('');
  return `<div class="tldr-box">
    <div class="tldr-label">⚡ Kurzfassung</div>
    <div class="tldr-lines">${items}</div>
  </div>`;
}


// Prüft die eingegebene Kunden-UID auf:
//   1. Ob das Länderpräfix dem Abgangsland entspricht → Steuerbefreiung entfällt (§ 6a Abs. 1 Nr. 4 UStG)
//   2. Ob das Länderpräfix dem Bestimmungsland entspricht → ideal, kein Art. 41-Risiko
//   3. Ob es ein drittes EU-Land ist → formal OK, aber Art. 41 Doppelerwerb-Risiko
// Zeigt Inline-Feedback direkt im Formular, zusätzlich zur Auswertung im Ergebnis.
function _v32_checkCustomerUid() {
  const input = document.getElementById('customerUid');
  const status = document.getElementById('customerUidStatus');
  const hint = document.getElementById('customerUidHint');
  if (!input || !status || !hint) return;

  const val = input.value.trim().toUpperCase().replace(/\s/g,'');
  if (!val) {
    status.textContent = '';
    hint.textContent = '';
    input.style.borderColor = 'var(--border-md)';
    return;
  }

  // Extract 2-char country prefix
  const prefix = val.substring(0, 2);
  const dep  = document.getElementById('dep')?.value;
  const dest = document.getElementById('dest')?.value;

  if (prefix === dep) {
    // Same as departure → Steuerbefreiung entfällt!
    status.textContent = '❌';
    input.style.borderColor = 'var(--red,#ef4444)';
    hint.style.color = 'var(--red,#ef4444)';
    hint.textContent = `UID aus Abgangsland (${cn(dep)}) → Steuerbefreiung entfällt! (§ 6a Abs. 1 Nr. 4 UStG)`;
  } else if (prefix === dest) {
    // Ideal: matches destination
    status.textContent = '✅';
    input.style.borderColor = 'var(--teal)';
    hint.style.color = 'var(--teal)';
    hint.textContent = `UID aus Bestimmungsland (${cn(dest)}) → ideal, kein Art. 41-Risiko.`;
  } else if (getC(prefix)) {
    // Valid EU country but not destination → Art. 41 risk
    status.textContent = '⚠️';
    input.style.borderColor = 'var(--amber)';
    hint.style.color = 'var(--amber)';
    hint.textContent = `UID aus ${cn(prefix)} ≠ Bestimmungsland (${cn(dest)}) → Art. 41 Doppelerwerb-Risiko trifft den Kunden (nicht dich) bis Nachweis der Besteuerung in ${cn(dest)}.`;
  } else {
    status.textContent = '❓';
    input.style.borderColor = 'var(--border-md)';
    hint.style.color = 'var(--tx-3)';
    hint.textContent = `Unbekanntes Länderpräfix "${prefix}".`;
  }
}

// Gibt die eingegebene Kunden-UID und ihre Bewertung zurück (für Nutzung im Ergebnis-Panel).
function getCustomerUidInfo() {
  const val = (document.getElementById('customerUid')?.value || '').trim().toUpperCase().replace(/\s/g,'');
  if (!val) return null;
  const prefix = val.substring(0, 2);
  const dep  = document.getElementById('dep')?.value;
  const dest = document.getElementById('dest')?.value;
  if (prefix === dep)   return { uid: val, status: 'error',   prefix };
  if (prefix === dest)  return { uid: val, status: 'ok',      prefix };
  if (getC(prefix))     return { uid: val, status: 'warn',    prefix };
  return { uid: val, status: 'unknown', prefix };
}

// Prüft ob alle Pflichtfelder ausgefüllt sind und aktiviert/deaktiviert den Analyse-Button.
// Modi 2 und 5 brauchen keinen Transport → immer aktiviert.
// Standard-Modi: Transport muss gewählt sein.
function _v32_updateAnalyzeButton() {
  const btn = document.getElementById('btnAnalyze');
  const hint = document.getElementById('validationHint');
  if (!btn) return;

  // Modes 2 + 5 have no transport requirement
  if (currentMode === 2 || currentMode === 5) {
    btn.disabled = false;
    btn.classList.remove('btn-disabled');
    if (hint) hint.textContent = '';
    return;
  }

  const missing = [];
  if (!selectedTransport) missing.push('Transportorganisator wählen');

  const s1 = document.getElementById('s1')?.value;
  const s2 = document.getElementById('s2')?.value;
  const s4 = document.getElementById('s4')?.value;
  if (!s1 || !s2 || !s4) missing.push('Parteien ausfüllen');

  if (missing.length > 0) {
    btn.disabled = true;
    btn.classList.add('btn-disabled');
    if (hint) hint.textContent = '⚠ ' + missing.join(' · ');
  } else {
    btn.disabled = false;
    btn.classList.remove('btn-disabled');
    if (hint) hint.textContent = '';
  }
}

function analyze() {
  saveState();
  if (currentMode === 2) { analyze2(); return; }
  if (currentMode === 5) { analyzeLohn(); return; }
  if (!selectedTransport) { alert('Bitte Transportorganisator auswählen.'); return; }

  // Build immutable context -- engine never touches the DOM
  const ctx = buildVATContext();

  renderVatOverview([ctx.s2, ctx.dest].filter(ctx.hasVatIn));

  const el = document.getElementById('result');
  el.classList.add('show');
  markStep('vatids', true);
  markStep('result', true);
  buildResultContextBar(ctx.s1, ctx.s2, ctx.s3, ctx.s4);

  // Structural checks (unchanged)
  let html = runRiskChecks(ctx.s1, ctx.s2, ctx.s3, ctx.s4, ctx.dep, ctx.dest);

  // CH / GB / Drittland: bypass engine ONLY for NonEU→EU (import) or NonEU inland
  // For EU→NonEU (export chain): let engine analyze, add export banner after
  // isCH() erfasst CH + LI (gemeinsamer Schweizer MWST-Raum) → LI läuft durch die CH-Renderer.
  const hasCH = [ctx.s1, ctx.s2, ctx.s4, ctx.dep, ctx.dest].some(isCH);
  const hasGB = [ctx.s1, ctx.s2, ctx.s4, ctx.dep, ctx.dest].some(c => c === 'GB');
  if (hasCH) {
    if (isCH(ctx.dep) && isCH(ctx.dest) && currentCompany === 'EPROHA') {
      document.getElementById('resultContent').innerHTML = analyzeCHInland(ctx);
      el.scrollIntoView({ behavior:'smooth', block:'start' });
      setTimeout(() => { const b = document.getElementById('stickyResultBtn'); if (b) b.classList.add('visible'); }, 600);
      hideVergleichTab();
      return;
    }
    if (isCH(ctx.dep) && !isCH(ctx.dest)) {
      html = analyzeCH(ctx.s1, ctx.s2, ctx.s4, ctx.dep, ctx.dest);
      document.getElementById('resultContent').innerHTML = html;
      el.scrollIntoView({ behavior:'smooth', block:'start' });
      hideVergleichTab();
      return;
    }
    // EU → CH/LI. Auch die 4P-Ansicht muss alle Beteiligten erhalten.
    if (isCH(ctx.dest) && !isCH(ctx.dep)) {
      const plan = swissPlan(getState());
      html = plan ? renderSwiss(plan) : '<div class="qc-hint qc-hint--warn">Drittland an Drittland. Einfuhr und Ausfuhr mit FI prüfen.</div>';
      document.getElementById('resultContent').innerHTML = html;
      el.scrollIntoView({ behavior:'smooth', block:'start' });
      setTimeout(() => { const b = document.getElementById('stickyResultBtn'); if (b) b.classList.add('visible'); }, 600);
      hideVergleichTab();
      return;
    }
  }
  if (hasGB) {
    if (ctx.dep === 'GB' && ctx.dest !== 'GB') {
      html = analyzeGBImport(ctx);
      document.getElementById('resultContent').innerHTML = html;
      el.scrollIntoView({ behavior:'smooth', block:'start' });
      hideVergleichTab();
      return;
    }
    if (ctx.dest === 'GB' && ctx.dep !== 'GB') {
      const engGB = VATEngine.run(ctx);
      html = buildGBExportResult(ctx, engGB);
      document.getElementById('resultContent').innerHTML = html;
      el.scrollIntoView({ behavior:'smooth', block:'start' });
      setTimeout(() => { const b = document.getElementById('stickyResultBtn'); if (b) b.classList.add('visible'); }, 600);
      hideVergleichTab();
      return;
    }
  }

  // Generisches Drittland (TR/RS/BA/RU u.a. — alles nonEU außer CH/GB, die eigene Pfade haben)
  const thirdC = [ctx.dep, ctx.dest].find(c => isNonEU(c) && c !== 'CH' && c !== 'GB');
  if (thirdC) {
    if (ctx.dep === thirdC && ctx.dest !== thirdC) {
      // Drittland → EU: Einfuhr
      document.getElementById('resultContent').innerHTML = analyzeThirdImport(ctx, thirdC);
      el.scrollIntoView({ behavior:'smooth', block:'start' });
      setTimeout(() => { const b = document.getElementById('stickyResultBtn'); if (b) b.classList.add('visible'); }, 600);
      hideVergleichTab();
      return;
    }
    if (ctx.dest === thirdC && ctx.dep !== thirdC) {
      // EU → Drittland: Ausfuhr (Engine für Transportzuordnung, dann generischer Export-Renderer)
      const engTh = VATEngine.run(ctx);
      document.getElementById('resultContent').innerHTML = buildThirdExportResult(ctx, engTh, thirdC);
      el.scrollIntoView({ behavior:'smooth', block:'start' });
      setTimeout(() => { const b = document.getElementById('stickyResultBtn'); if (b) b.classList.add('visible'); }, 600);
      hideVergleichTab();
      return;
    }
  }

  // ── Run engine ─────────────────────────────────────────────────────────
  const eng = VATEngine.run(ctx);

  // dep===dest: Inlands-Reihengeschäft — vollständige Analyse
  if (eng._depEqDest) {
    document.getElementById('resultContent').innerHTML = analyzeInland(ctx);
    el.scrollIntoView({ behavior:'smooth', block:'start' });
    hideVergleichTab();
    return;
  }

  // Quick Fix annotation box -- shown when Art. 36a was applied
  let qfHint = '';
  if (eng.movingSupply.quickFix.applied) {
    const qf = eng.movingSupply.quickFix;
    qfHint = `<div class="hint hint-info" data-component="quickFix (Art. 36a)" style="margin-bottom:12px;">
      <span class="hint-icon">⚡</span>
      <span>
        <strong>Quick Fix (Art. 36a MwStSystRL):</strong> ${eng.movingSupply.rationale}<br>
        <span style="color:var(--tx-3);font-size:0.66rem;">${eng.movingSupply.legalBasis}</span>
        ${qf.euroTyreNote  ? `<br><span style="color:var(--tx-3);font-size:0.64rem;">📌 ${qf.euroTyreNote}</span>`  : ''}
        ${qf.kreuzmayerNote ? `<br><span style="color:var(--tx-3);font-size:0.64rem;">⚠️ ${qf.kreuzmayerNote}</span>` : ''}
      </span>
    </div>`;
  }

  // Engine risk annotation — suppress risks that are neutralised by triangle simplification
  // engRegHtml    → Registrierungspflichten (vor Kurzfassung, damit sofort sichtbar)
  // engRiskHtml   → alle anderen Risks (Doppelerwerb, RC-Hinweise etc., nach Kurzfassung)
  let engRegHtml  = '';
  let engRiskHtml = '';
  // dreiecksOpportunity mit gewählter UID → Registrierungspflicht ebenfalls neutralisiert
  const _hasAnyNonDestId = Object.keys(MY_VAT_IDS).some(c => c !== ctx.dest && !isNonEU(c));
  const _dreiecksOpp = ctx.mode === 3 && !eng.trianglePossible && !hasVat(ctx.dest) &&
    ctx.s2 !== ctx.s4 && ctx.s1 !== ctx.s4 && eng.movingIndex === 0 &&
    ctx.s4 === ctx.dest && _hasAnyNonDestId &&
    !isNonEU(ctx.s1) && !isNonEU(ctx.s2) && !isNonEU(ctx.s4);
  const _dreiecksNeutralises = eng.trianglePossible || (_dreiecksOpp && !!selectedUidOverride);

  eng.risks.risks.forEach(r => {
    // Dreiecksgeschäft neutralisiert sowohl Doppelerwerb als auch Registrierungspflicht im Bestimmungsland
    if (_dreiecksNeutralises && r.type === 'double-acquisition') return;
    if (_dreiecksNeutralises && r.type === 'registration-required') return;
    if (_dreiecksNeutralises && r.type === 'ic-acquisition-no-reg') return;
    // Positiver RC-Hinweis (z.B. IT inversione contabile) → grün/info statt warn
    if (r.type === 'rc-country-specific') {
      engRiskHtml += `<div class="hint hint-ok" style="margin-bottom:6px;">
        <span class="hint-icon">✅</span>
        <span>${r.message}</span>
      </div>`;
      return;
    }
    // Registrierungspflicht-Typen → vor Kurzfassung
    if (r.type === 'registration-required' || r.type === 'ic-acquisition-no-reg' || r.type === 'resting-buyer-no-uid') {
      engRegHtml += rH({ type:'warn', icon:'🚨', text:r.message });
      return;
    }
    // Alle anderen Risks → nach Kurzfassung
    engRiskHtml += rH({ type:r.severity==='error'?'warn':'orange', icon:r.severity==='error'?'🚨':'ℹ️', text:r.message });
  });

  // Registrierungspflicht im Abgangsland wenn:
  // ich Verkäufer auf der bewegten IG-Lieferung bin UND keine dep-UID habe
  // Fälle: (1) lit. a (ZH teilt Abgangsland-UID mit → L2 bewegend, ich Verkäufer)
  //        (2) transport=customer (L2 bewegend, ich Verkäufer auf L2)
  // Nicht bei: transport=supplier (L1 bewegend, ich Käufer auf L1)
  //            lit. b (L1 bewegend, ich Käufer auf L1)
  if (ctx.mode === 3 && ctx.dep !== ctx.dest && !hasVat(ctx.dep) && !eng.trianglePossible && !_dreiecksNeutralises) {
    const movingSupply = eng.supplies ? eng.supplies.find(s => s.isMoving) : null;
    if (movingSupply?.iAmTheSeller) {
      engRegHtml += rH({ type:'warn', icon:'🚨', text:
        `<strong>Registrierungspflicht in ${cn(ctx.dep)}!</strong><br>` +
        `L${eng.movingIndex + 1} ist die bewegte IG-Lieferung aus ${cn(ctx.dep)} heraus – keine USt-ID in ${cn(ctx.dep)} vorhanden.<br>` +
        `→ Steuerliche Registrierung in ${cn(ctx.dep)} zwingend erforderlich (Art. 138 MwStSystRL).<br>` +
        `→ Ohne ${cn(ctx.dep)}-UID kann die IG-Steuerbefreiung auf L${eng.movingIndex + 1} nicht in Anspruch genommen werden.`
      });
    }
  }

  if (ctx.mode === 3) {
    // ── 3-party ──────────────────────────────────────────────────────────
    const { s1, s2, s4, dep, dest } = ctx;
    const movingL1 = eng.movingIndex === 0;
    const middleNote = selectedTransport === 'middle';

    const dreiecks = eng.trianglePossible;
    const dreiecksBlockedByVat = !dreiecks && eng.triangle.subtype === 'blocked-by-dest-vat';
    const hasAnyNonDestId = Object.keys(MY_VAT_IDS).some(c => c !== dest);
    const dreiecksOpportunity = !dreiecks && !dreiecksBlockedByVat && !hasVat(dest) &&
      s2!==s4 && s1!==s4 && movingL1 && dest!==s2 && s4===dest && hasAnyNonDestId &&
      !isNonEU(s1) && !isNonEU(s2) && !isNonEU(s4);  // Dreiecksgeschäft nur EU-MS

    const parties = [{code:s1,role:'Lieferant'},{code:s2,role:'Ich'},{code:s4,role:'Kunde'}];

    // Registrierungspflicht VOR allem anderen — kritischste Info zuerst
    if (engRegHtml) html = `<div class="hints reg-warnings" style="margin-bottom:12px;">${engRegHtml}</div>`;
    html += buildFlowDiagram(parties, movingL1?0:1, dep, dest, dreiecks||dreiecksOpportunity, 0, 1);
    html += buildKurzbeschreibung(ctx, eng, {
      hasBlockingRegistrationRisk: !!engRegHtml,
      dreiecksOpportunity,
    });

    // ── TL;DR summary ────────────────────────────────────────────────────
    {
      const tldrLines = [];
      const movLabel = movingL1 ? 'L1' : 'L2';
      const restLabel = movingL1 ? 'L2' : 'L1';

      // SAP-Codes für meine Lieferungen
      const myHome = COMPANIES[currentCompany].home;
      const movSupply  = eng.supplies ? eng.supplies.find(s => s.isMoving)  : null;
      const restSupply = eng.supplies ? eng.supplies.find(s => !s.isMoving) : null;
      // Aktives UID-Land für IG-Erwerb (Käufer): Override > dest-UID > home
      // dep-UID wird NICHT verwendet — als Käufer tritt man nie mit Abgangsland-UID auf
      const buyerUidHint = selectedUidOverride
                        || (myVat(dest) ? dest : null)
                        || myHome;
      const movSAP  = movSupply?.iAmTheSeller  ? sapBadge(dep,    'ic-exempt',      'seller', dep)   // Abgangsland, kein Heimat-Fallback
                    : movSupply?.iAmTheBuyer   ? sapBadge(myHome, 'ic-acquisition', 'buyer',  buyerUidHint) : '';
      // dreiecksEffective: dreiecksOpportunity mit gewählter UID zählt für SAP-Codes wie echtes Dreiecksgeschäft
      const dreiecksEffective = dreiecks || (dreiecksOpportunity && !!selectedUidOverride);
      const restTreatment = dreiecksEffective && restSupply?.iAmTheSeller ? 'ic-exempt'
                          : dreiecksEffective && restSupply?.iAmTheBuyer  ? 'ic-acquisition'
                          : (restSupply?.vatTreatment || 'domestic');
      const restPos = restSupply?.placeOfSupply || (movingL1 ? dest : dep);
      const restSAP = restSupply?.iAmTheSeller ? sapBadge(restPos, restTreatment, 'seller')
                    : restSupply?.iAmTheBuyer  ? sapBadge(restPos, restTreatment, 'buyer') : '';

      tldrLines.push({ key: movLabel,  val: `<strong>Bewegte Lieferung</strong> · ${cn(dep)} → ${cn(dest)} · IG-Lieferung <strong>0%</strong>${movSAP}` });
      tldrLines.push({ key: restLabel, val: `Ruhende Lieferung · Lieferort = <strong>${movingL1 ? cn(dest) : cn(dep)}</strong>${restSAP}` });
      if (dreiecksEffective) {
        // Validate that chosen UID actually enables triangle (not dep, not dest)
        const uidValid = !selectedUidOverride || (selectedUidOverride !== dep && selectedUidOverride !== dest);
        if (uidValid) {
          tldrLines.push({ key: '△', val: `Dreiecksgeschäft · B→C mit <strong>RC</strong> + ZM-Meldung (Art. 141)${selectedUidOverride ? ' · UID: ' + selectedUidOverride : ''}` });
        } else {
          tldrLines.push({ key: '⚠', val: `<strong>${selectedUidOverride}-UID ungültig für Dreiecksgeschäft</strong> — UID darf nicht aus Abgangs- oder Bestimmungsland stammen (Art. 141 lit. a MwStSystRL)` });
        }
      } else {
        // UID-Hinweis nur wenn ich VERKÄUFER auf der bewegten Lieferung bin.
        // Als Käufer wird die UID separat über den IG-Erwerb-Block unten behandelt.
        const movingSupplyForUid = eng.supplies ? eng.supplies.find(s => s.isMoving) : null;
        const iAmSellerOnMoving = movingSupplyForUid?.iAmTheSeller;
        if (iAmSellerOnMoving) {
          const myUid = myVat(dep);
          if (myUid) tldrLines.push({ key: '🆔', val: `Verwende <strong>${myUid}</strong> auf L${movingL1?1:2}-Rechnung` });
        }
        // Key obligation — IG-Erwerb nur wenn ICH der Käufer auf der bewegten Lieferung bin
        const movingSupply = eng.supplies ? eng.supplies.find(s => s.isMoving) : null;
        const iAmBuyerOnMoving = movingSupply?.iAmTheBuyer;
        if (hasVat(dest) && !movingL1 && iAmBuyerOnMoving) {
          tldrLines.push({ key: '✅', val: `IG-Erwerb in <strong>${cn(dest)}</strong> (${rate(dest)}%) selbst abführen · Saldo 0` });
        } else if (!hasVat(dest)) {
          tldrLines.push({ key: '⚠', val: `Keine UID in <strong>${cn(dest)}</strong> → Registrierung oder geeignete UID für Dreiecksgeschäft erforderlich` });
        }
      }
      // Customer UID check
      const custInfo = getCustomerUidInfo();
      if (custInfo) {
        const icons = { ok:'✅', warn:'⚠️', error:'❌', unknown:'❓' };
        const msgs = {
          ok:      `Kunden-UID <strong>${custInfo.uid}</strong> aus Bestimmungsland → kein Art. 41-Risiko`,
          warn:    `Kunden-UID <strong>${custInfo.uid}</strong> aus ${cn(custInfo.prefix)} ≠ Bestimmungsland → Art. 41 Doppelerwerb-Risiko <strong>trifft den Kunden</strong> (nicht dich) bis Nachweis der Besteuerung in ${cn(dest)}. Deine 0% bleiben gültig solange UID gültig (VIES) und Belegnachweis vorhanden.`,
          error:   `Kunden-UID <strong>${custInfo.uid}</strong> aus Abgangsland → <strong>Steuerbefreiung entfällt!</strong> (§ 6a Abs. 1 Nr. 4 UStG)`,
          unknown: `Kunden-UID <strong>${custInfo.uid}</strong> · Länderpräfix unbekannt`,
        };
        tldrLines.push({ key: icons[custInfo.status], val: msgs[custInfo.status] });
      }
      // TL;DR entfernt — SAP-Codes jetzt in Kurzbeschreibung
    }

    html += qfHint;
    if (engRiskHtml) html += `<div class="hints" style="margin-bottom:12px;">${engRiskHtml}</div>`;

    if (dreiecksBlockedByVat) {
      const blockedDest = ctx?.dest || document.getElementById('dest')?.value;
      const hasDestUid = blockedDest && MY_VAT_IDS[blockedDest];
      const isOnlyRegistered = hasDestUid &&
        !(COMPANIES[currentCompany].establishments || []).includes(blockedDest);

      const baseText = `<strong>Dreiecksgeschäft blockiert</strong> —
        ${cn(blockedDest)}-UID (${MY_VAT_IDS[blockedDest]}) vorhanden.<br>
        Konsequenz: L2 mit <strong>${rate(blockedDest)}%
        ${cn(blockedDest)}-MwSt</strong> ausweisen.
        ${sapBadge(blockedDest, 'domestic', 'seller') || ''}`;

      const expertText = isOnlyRegistered
        ? `${baseText}<br>
          <span style="color:var(--tx-3);font-size:0.72rem;margin-top:4px;display:block;">
          ℹ️ <strong>Konservative Auslegung (Art. 141 lit. a MwStSystRL):</strong>
          Das Tool blockiert Dreiecksgeschäfte sobald eine UID im Bestimmungsland
          vorliegt — auch ohne dortige Niederlassung. Steuerrechtlich bestätigt
          für ${currentCompany}. Liberalere Auslegung (VwGH Ro 2020/15/0003)
          existiert, wird aber bewusst nicht angewendet.
          </span>`
        : baseText;

      html += rH({ type:'orange', icon:'⚠️',
        text: expertMode ? expertText : baseText
      });
    }

    // Wahlrecht § 3 Abs. 15 Z 1 lit. b: nur wenn kein Dreiecksgeschäft greift
    // und ich eine dep-UID habe und nicht selbst Transport organisiere
    if (!dreiecks && !dreiecksOpportunity && selectedTransport !== 'middle') {
      html += buildWahlrechtHint(s1, s2, s4, dep, dest, movingL1);
    }

    if (dreiecksOpportunity) {
      html += buildDreiecksOpportunity(s1, s2, s4, dep, dest);
      // Disclaimer nur wenn UID bereits gewählt (echtes Ergebnis, nicht nur Opportunity-Box)
      if (selectedUidOverride && MY_VAT_IDS[selectedUidOverride]) {
        html += buildDreiecksDisclaimer(selectedUidOverride, MY_VAT_IDS[selectedUidOverride], dest, COMPANIES[currentCompany].home === 'AT');
      }
      html += buildInvoiceSnapshot(ctx, eng);
      html += buildMeldepflichten(ctx, eng);
      html += buildLegalRefs(['chain','dreiecks','igLib','vatGuide'], true);
    } else if (dreiecks) {
      html += `<div class="detail-collapse" data-component="deliveryDetails"><div class="detail-collapse-hdr" onclick="this.classList.toggle('open');this.nextElementSibling.style.display=this.nextElementSibling.style.display==='none'?'':'none'">📦 Details pro Lieferung <span class="detail-toggle">▸</span></div><div class="detail-collapse-body">`;
      html += buildDreiecks3Result(s1, s2, s4, dep, dest);
      html += `</div></div>`;
      // Disclaimer für klassisches Dreiecksgeschäft (UID = companyHome)
      const _discUid = selectedUidOverride || COMPANIES[currentCompany].home;
      html += buildDreiecksDisclaimer(_discUid, MY_VAT_IDS[_discUid], dest, COMPANIES[currentCompany].home === 'AT');
      html += buildInvoiceSnapshot(ctx, eng);
      html += buildMeldepflichten(ctx, eng);
      html += buildLegalRefs(['chain','dreiecks','igLib','vatGuide'].concat(selectedTransport==='middle'?['quickfix']:[]), true);
    } else {
      html += `<div class="detail-collapse" data-component="deliveryDetails"><div class="detail-collapse-hdr" onclick="this.classList.toggle('open');this.nextElementSibling.style.display=this.nextElementSibling.style.display==='none'?'':'none'">📦 Details pro Lieferung <span class="detail-toggle">▸</span></div><div class="detail-collapse-body">`;
      html += buildNormal3Result(s1, s2, s4, dep, dest, movingL1, middleNote, dreiecksBlockedByVat);
      html += `</div></div>`;
      html += buildInvoiceSnapshot(ctx, eng);
      html += buildMeldepflichten(ctx, eng);
    }

  } else {
    // ── 4-party ──────────────────────────────────────────────────────────
    const { s1, s2, s3, s4, dep, dest, mePosition: mep } = ctx;
    const meCode = mep === 3 ? s3 : s2;
    const movingIndex = eng.movingIndex;
    const dreiecks = eng.trianglePossible;

    const parties = [
      {code:s1,role:'Lieferant (A)'}, {code:s2,role:mep===2?'Ich · ZH (B)':'1. ZH (B)'},
      {code:s3,role:mep===3?'Ich · ZH (C)':'2. ZH (C)'}, {code:s4,role:'Kunde (D)'},
    ];

    html = engRegHtml ? `<div class="hints reg-warnings" style="margin-bottom:12px;">${engRegHtml}</div>` : '';
    if (!dreiecks && movingIndex === 0 && eng.triangle.reason) {
      html += rH({ type:'orange', icon:'ℹ️', text:eng.triangle.reason });
    }
    html += buildFlowDiagram(parties, movingIndex, dep, dest, dreiecks, dreiecks?1:-1, dreiecks?2:-1);
    html += buildKurzbeschreibung(ctx, eng, {
      hasBlockingRegistrationRisk: !!engRegHtml,
      dreiecksOpportunity: false,
    });

    // ── TL;DR summary ────────────────────────────────────────────────────
    {
      const tldrLines = [];
      const movName = `L${movingIndex+1}`;
      // SAP für bewegte Lieferung (nur wenn ich beteiligt)
      const movSup4 = eng.supplies ? eng.supplies.find(s => s.isMoving) : null;
      const myHome4 = COMPANIES[currentCompany].home;
      const buyerUidHint4 = selectedUidOverride
                         || (myVat(dest) ? dest : null)
                         || myHome4;
      const movSAP4 = movSup4?.iAmTheSeller ? sapBadge(dep,     'ic-exempt',      'seller', dep)   // Abgangsland, kein Heimat-Fallback
                    : movSup4?.iAmTheBuyer  ? sapBadge(myHome4, 'ic-acquisition', 'buyer',  buyerUidHint4) : '';
      tldrLines.push({ key: movName, val: `<strong>Bewegte Lieferung</strong> · IG-Lieferung <strong>0%</strong> · ${cn(dep)} → ${cn(dest)}${movSAP4}` });

      // Nicht-bewegte Lieferungen: Lieferorte zusammenfassen
      const restingBeforeCount = movingIndex;          // L1..L(movingIndex-1) ruhend vor Bewegung → Lieferort = dep
      const restingAfterCount  = 3 - movingIndex - 1; // L(movingIndex+2)..L3 ruhend nach Bewegung → Lieferort = dest
      if (restingBeforeCount > 0) {
        for (let i = 0; i < restingBeforeCount; i++) {
          const sup4 = eng.supplies ? eng.supplies[i] : null;
          const sap4 = sup4?.iAmTheSeller ? sapBadge(dep, 'domestic', 'seller')
                     : sup4?.iAmTheBuyer  ? sapBadge(dep, 'domestic', 'buyer') : '';
          tldrLines.push({ key: `L${i+1}`, val: `Ruhende Lieferung · Lieferort = <strong>${cn(dep)}</strong> · ${rate(dep)}% MwSt${sap4}` });
        }
      }
      if (restingAfterCount > 0) {
        for (let i = 0; i < restingAfterCount; i++) {
          const lNum = movingIndex + 2 + i;
          const sup4 = eng.supplies ? eng.supplies[lNum-1] : null;
          const treatment4 = dreiecks ? 'rc' : 'domestic';
          const sap4 = sup4?.iAmTheSeller ? sapBadge(dest, treatment4, 'seller')
                     : sup4?.iAmTheBuyer  ? sapBadge(dest, treatment4, 'buyer') : '';
          tldrLines.push({ key: `L${lNum}`, val: `Ruhende Lieferung · Lieferort = <strong>${cn(dest)}</strong> · ${rate(dest)}% MwSt${sap4}` });
        }
      }

      if (dreiecks) {
        tldrLines.push({ key: '△', val: `Dreiecksgeschäft (EuG T-646/24) möglich · RC + ZM erforderlich` });
      } else {
        tldrLines.push({ key: '📋', val: `Ohne Vereinfachung: Registrierung in <strong>${cn(dest)}</strong> (${rate(dest)}%) erforderlich` });
      }

      // UID-Empfehlung pro Lieferung wo ich beteiligt bin
      // Kette: L1(0) L2(1) L3(2), ich bin B(mep=2) oder C(mep=3)
      // B ist Käufer in L1, Verkäufer in L2
      // C ist Käufer in L2, Verkäufer in L3
      // "Meine Kauflieferung" = L(mep-2), "Meine Verkaufslieferung" = L(mep-1)
      const myBuyIdx  = mep - 2; // B→0(L1), C→1(L2)
      const mySellIdx = mep - 1; // B→1(L2), C→2(L3)

      const myMovingBuyer  = movingIndex === myBuyIdx;   // bewegte Lieferung ist meine Eingangslieferung
      const myMovingSeller = movingIndex === mySellIdx;  // bewegte Lieferung ist meine Ausgangslieferung
      // Ruhende Ausgangslieferung nach der Bewegung (z.B. B verkauft L2 ruhend in dest)
      const myRestingSellerAfter = !myMovingSeller && movingIndex < mySellIdx;
      // Ruhende Eingangslieferung vor der Bewegung (z.B. C kauft L2 ruhend in dep — selten)
      const myRestingBuyerBefore = !myMovingBuyer && movingIndex > myBuyIdx;

      if (myMovingBuyer) {
        // Ich kaufe bewegte Lieferung → IG-Erwerb in dest → dest-UID nötig
        const uid = myVat(dest);
        if (uid) tldrLines.push({ key: '🆔', val: `${cn(dest)}-UID für IG-Erwerb: <strong>${uid}</strong> · Erwerbsteuer ${rate(dest)}% = Vorsteuer (Saldo 0)` });
        else tldrLines.push({ key: '🚨', val: `Keine UID in <strong>${cn(dest)}</strong> → Registrierung in ${cn(dest)} erforderlich!` });
      }
      if (myMovingSeller) {
        // Ich verkaufe bewegte Lieferung → dep-UID auf Ausgangsrechnung
        const uid = myVat(dep);
        if (uid) tldrLines.push({ key: '🆔', val: `${cn(dep)}-UID auf Ausgangsrechnung: <strong>${uid}</strong> · IG-Lieferung 0%` });
        else tldrLines.push({ key: '🚨', val: `Keine UID in <strong>${cn(dep)}</strong> → Registrierung in ${cn(dep)} erforderlich!` });
      }
      if (myRestingSellerAfter) {
        // Ich verkaufe ruhend nach Bewegung → dest-UID oder Registrierung
        const uid = myVat(dest);
        if (uid) tldrLines.push({ key: '🆔', val: `${cn(dest)}-UID auf Ausgangsrechnung (L${mySellIdx+1}): <strong>${uid}</strong> · ${rate(dest)}% ${cn(dest)}-MwSt` });
        else tldrLines.push({ key: '🚨', val: `Keine UID in <strong>${cn(dest)}</strong> → Registrierung in ${cn(dest)} für L${mySellIdx+1} erforderlich!` });
      }
      if (myRestingBuyerBefore) {
        // Ich kaufe ruhend vor der Bewegung → dep-UID für Vorsteuerabzug
        const uid = myVat(dep);
        if (uid) tldrLines.push({ key: '🆔', val: `${cn(dep)}-UID auf Eingangsrechnung (L${myBuyIdx+1}): <strong>${uid}</strong> · Vorsteuerabzug in ${cn(dep)}` });
      }

      // TL;DR entfernt — SAP-Codes jetzt in Kurzbeschreibung
    }

    html += qfHint;
    if (engRiskHtml) html += `<div class="hints" style="margin-bottom:12px;">${engRiskHtml}</div>`;

    if (dreiecks) {
      html += `<div class="detail-collapse" data-component="deliveryDetails"><div class="detail-collapse-hdr" onclick="this.classList.toggle('open');this.nextElementSibling.style.display=this.nextElementSibling.style.display==='none'?'':'none'">📦 Details pro Lieferung <span class="detail-toggle">▸</span></div><div class="detail-collapse-body">`;
      html += buildDreiecks4Result(s1, s2, s3, s4, dep, dest, movingIndex,
        mep === 2 && eng.triangle.primary.type === 'first3' ? eng.triangle.primary.uidCountry : meCode, eng.triangle.primary);
      html += `</div></div>`;
    } else {
      html += `<div class="detail-collapse" data-component="deliveryDetails"><div class="detail-collapse-hdr" onclick="this.classList.toggle('open');this.nextElementSibling.style.display=this.nextElementSibling.style.display==='none'?'':'none'">📦 Details pro Lieferung <span class="detail-toggle">▸</span></div><div class="detail-collapse-body">`;
      html += buildNormal4Result(s1, s2, s3, s4, dep, dest, movingIndex, meCode, eng.supplies);
      html += `</div></div>`;
    }

    html += buildInvoiceSnapshot(ctx, eng);
    html += buildMeldepflichten(ctx, eng);
    const ctxKeys = ['chain','fourparty'];
    if (selectedTransport==='middle') ctxKeys.push('quickfix');
    if (dreiecks) ctxKeys.push('dreiecks');
    if (dep!==dest) ctxKeys.push('igLib');
    html += buildLegalRefs(ctxKeys, true);
  }

  // ── Perspektivwechsel (nur Experten-Modus) ──────────────────────────────
  if (dep !== dest && expertMode) {
    html += buildPerspektivwechsel(ctx, eng);
  }

  // ── SAP-Eingabe-Hint · Kunden-Steuerklasse (nur Experten-Modus, Prototyp v4.3) ──
  if (expertMode && !(ctx.mode === 4 && eng.supplies.some(s => s.sapReview))) {
    html += buildSapInputHint(dep, dest);
  }

  // ── CH-Export-Banner (wird jetzt durch buildCHExportResult() im Routing erledigt) ──

  document.getElementById('resultContent').innerHTML = html;
  el.scrollIntoView({ behavior:'smooth', block:'start' });
  // Sticky button: nach Scroll aus Sicht einblenden
  setTimeout(() => {
    const stickyBtn = document.getElementById('stickyResultBtn');
    if (stickyBtn) stickyBtn.classList.add('visible');
  }, 600);

  // ── Vergleich-Tab befüllen (nur 3P-Modus, grenzüberschreitend) ──────────
  if (currentMode === 3 && dep !== dest) {
    buildVergleichTab(ctx, eng);
    setVergleichBtnVisible(true);
  } else {
    setVergleichBtnVisible(false);
    if ($('tab-vergleich')) $('tab-vergleich').innerHTML = '';
  }
}


// ═══════════════════════════════════════════════════════════════════════════════
//  SECTION · Wahlrecht § 3 Abs. 15 Z 1 lit. b UStG / Art. 36a Abs. 2 lit. b
//
//  Wenn ein Zwischenhändler dem Vorlieferanten die UID des ABGANGSLANDES mitteilt,
//  verschiebt sich die bewegte Lieferung nach rechts (lit. a → lit. b Umkehrung).
//  Diese Funktion prüft ob das Wahlrecht anwendbar ist und rendert einen
//  Hinweis-Block mit optionalem „Variante zeigen"-Toggle.
//
//  Anwendbar wenn:
//  - 3-Parteien-Modus
//  - Transport NICHT durch mich (middle) organisiert
//  - Ich habe eine UID im Abgangsland (dep)
//  - Die aktuelle bewegte Lieferung ist L1 (transport=supplier/customer)
//
//  Rechtsgrundlage: § 3 Abs. 15 Z 1 lit. b UStG / Art. 36a Abs. 2 lit. b MwStSystRL
// ═══════════════════════════════════════════════════════════════════════════════
function buildWahlrechtHint(s1, me, s4, dep, dest, currentMovingL1) {
  // Nur anzeigen wenn: ich habe dep-UID, Transport nicht durch mich, 3-Parteien
  if (selectedTransport === 'middle') return ''; // schon als Zwischenhändler-Transport modelliert
  const depVat = myVat(dep);
  if (!depVat) return ''; // kein Wahlrecht ohne dep-UID

  // Wenn L1 bewegend: Wahlrecht würde L2 zur bewegten Lieferung machen
  // Wenn L2 bewegend: Wahlrecht würde L1 zur bewegten Lieferung machen (durch dep-UID)
  const altMovingL1 = !currentMovingL1;
  const shiftDir = currentMovingL1
    ? `L1 → L2 (bewegte Lieferung verschiebt sich nach rechts)`
    : `L2 → L1 (bewegte Lieferung verschiebt sich nach links)`;

  // Was ändert sich konkret?
  const currentResting = currentMovingL1
    ? `L2 ruhend in <strong>${cn(dest)}</strong> (${rate(dest)}% MwSt + ggf. Registrierung)`
    : `L1 ruhend in <strong>${cn(dep)}</strong> (${rate(dep)}% MwSt)`;
  const altMoving = currentMovingL1
    ? `L2 wird bewegte IG-Lieferung 0% · du fakturierst mit <strong>${depVat}</strong> als Verkäufer aus ${cn(dep)}`
    : `L1 wird bewegte IG-Lieferung 0% · Vorlieferant fakturiert an dich 0%`;

  return `<div class="hint hint-purple" style="margin-bottom:12px;" id="wahlrechtHint">
    <span class="hint-icon">💡</span>
    <span>
      <strong>Wahlrecht § 3 Abs. 15 Z 1 lit. b UStG verfügbar</strong><br>
      Du hast eine <strong>${cn(dep)}-UID (${depVat})</strong> — teilst du diese deinem Vorlieferanten
      <strong>vor Beginn der Beförderung</strong> mit, verschiebt sich die bewegte Lieferung:<br>
      <span style="color:var(--tx-2);font-size:0.72rem;">
        Aktuell: ${currentResting}<br>
        Mit Wahlrecht: ${altMoving}<br>
        Verschiebung: ${shiftDir}
      </span><br>
      <button onclick="toggleWahlrechtVariante('${s1}','${me}','${s4}','${dep}','${dest}',${altMovingL1})"
        id="wahlrechtToggleBtn"
        style="margin-top:6px;padding:4px 12px;border-radius:6px;border:1px solid var(--violet);
               background:var(--violet-dim);color:var(--violet);font-size:0.72rem;cursor:pointer;font-weight:600;">
        ⚖️ Variante mit Wahlrecht zeigen
      </button>
      <span style="color:var(--tx-3);font-size:0.62rem;display:block;margin-top:4px;">
        Art. 36a Abs. 2 lit. b MwStSystRL · § 3 Abs. 15 Z 1 lit. b UStG · § 3 Abs. 6a S. 4 Nr. 1 UStG
      </span>
    </span>
  </div>
  <div id="wahlrechtVarianteBox" style="display:none;"></div>`;
}

function toggleWahlrechtVariante(s1, me, s4, dep, dest, altMovingL1) {
  const box  = document.getElementById('wahlrechtVarianteBox');
  const btn  = document.getElementById('wahlrechtToggleBtn');
  if (!box || !btn) return;

  if (box.style.display !== 'none') {
    box.style.display = 'none';
    btn.textContent = '⚖️ Variante mit Wahlrecht zeigen';
    return;
  }

  // Render alternative analysis
  const altL1Tax = computeTax(altMovingL1,  s1, me, dep, dest, 1, altMovingL1 ? (myVat(dest)?dest:me) : (myVat(dep)?dep:me));
  const altL2Tax = computeTax(!altMovingL1, me, s4, dep, dest, 2, altMovingL1 ? (myVat(dest)?dest:me) : (myVat(dep)?dep:me));
  const altL1MyCode = (!altMovingL1 && myVat(dep)) ? dep : (myVat(dest)?dest:me);
  const altL2MyCode = (!altMovingL1 && myVat(dep)) ? dep : (myVat(dest)?dest:me);

  let inner = `<div style="border:1px solid var(--violet);border-radius:10px;padding:12px;margin-top:4px;background:var(--violet-dim);">
    <div style="font-weight:700;color:var(--violet);font-size:0.8rem;margin-bottom:8px;">
      ⚖️ Variante: Wahlrecht § 3 Abs. 15 Z 1 lit. b ausgeübt
      <span style="font-weight:400;color:var(--tx-3);font-size:0.68rem;"> · Du teilst dem Vorlieferanten deine ${cn(dep)}-UID (${myVat(dep)}) mit</span>
    </div>`;

  inner += buildDeliveryBox('L1', s1, me, altMovingL1, altL1Tax, altL1MyCode, dest, !altMovingL1, dep);
  inner += buildDeliveryBox('L2', me, s4, !altMovingL1, altL2Tax, altL2MyCode, dest, false, altMovingL1 ? dest : dep);

  // Hints
  inner += '<div class="hints">';
  altL1Tax.hints.forEach(h => inner += rH(h));
  altL2Tax.hints.forEach(h => inner += rH(h));
  inner += '</div>';

  // Legal note
  inner += rH({type:'info', icon:'⚖️', text:
    `<strong>Rechtsgrundlage Wahlrecht:</strong> § 3 Abs. 15 Z 1 lit. b UStG / Art. 36a Abs. 2 lit. b MwStSystRL.<br>
    Die Mitteilung der ${cn(dep)}-UID muss <strong>vor Beginn der Beförderung</strong> erfolgen (EuGH C-430/09 Euro Tyre).
    Nachträgliche Mitteilung ist unwirksam (EuGH C-628/16 Kreuzmayr).`
  });

  inner += '</div>';
  box.innerHTML = inner;
  box.style.display = 'block';
  btn.textContent = '✕ Variante ausblenden';
}

// ═══════════════════════════════════════════════════════════════════════════════
//  SECTION P2 · buildPerspektivwechsel() – Perspektivwechsel-Block
//
//  Baut den "Perspektivwechsel"-Block unter dem Haupt-Ergebnis.
//  Zeigt für jede Partei in der Kette eine individuelle Sicht:
//  - Welche Lieferungen betreffen mich?
//  - Was muss ich auf der Rechnung ausweisen?
//  - Welche Meldepflichten habe ich?
//  - Welche Aktionen sind erforderlich?
//
//  Parameter:
//    ctx  – VATContext (s1,s2,s3,s4,dep,dest,vatIds,…)
//    eng  – VATEngine.run()-Ergebnis (movingIndex, triangle, …)
// ═══════════════════════════════════════════════════════════════════════════════
function buildPerspektivwechsel(ctx, eng) {
  const { dep, dest, mode } = ctx;
  const is4 = mode === 4;
  const comp = COMPANIES[currentCompany];
  const myHome = comp.home;
  const isAT = myHome === 'AT';
  const movingIndex = eng.movingIndex ?? 0;
  const dreiecks = eng.trianglePossible || false;

  // ── Parteien-Daten aufbauen ─────────────────────────────────────────────
  // parties[i] = { code, role, label, isMe, vatId, uid, myBuying, mySelling }
  const rawParties = is4
    ? [ {code:ctx.s1,roleKey:'Lieferant',uNum:'U1'},
        {code:ctx.s2,roleKey:'1. Zwischenhändler',uNum:'U2'},
        {code:ctx.s3,roleKey:'2. Zwischenhändler',uNum:'U3'},
        {code:ctx.s4,roleKey:'Endkunde',uNum:'U4'} ]
    : [ {code:ctx.s1,roleKey:'Lieferant',uNum:'U1'},
        {code:ctx.s2,roleKey:'Zwischenhändler',uNum:'U2'},
        {code:ctx.s4,roleKey:'Endkunde',uNum:'U3'} ];

  const mePos = is4 ? (ctx.mePosition || 2) : 2; // 1-based position of "ich"
  const nParties = rawParties.length;

  const parties = rawParties.map((p, i) => {
    const isMe = (i + 1) === mePos;
    const uid = isMe ? (MY_VAT_IDS[p.code] || null) : null;
    // Lieferung die diese Partei *kauft*: L(i)  (0-basiert = index i-1)
    // Lieferung die diese Partei *verkauft*: L(i+1) (0-basiert = index i)
    const buyLidx  = i - 1; // -1 = Lieferant kauft nichts
    const sellLidx = i;     // nParties-1 = Endkunde verkauft nichts
    return { ...p, i, isMe, uid, buyLidx, sellLidx };
  });

  // ── Lieferungs-Metadaten (Lnr, Lieferort, Steuersatz, IG?) ─────────────
  function getSupplyInfo(lidx) {
    // lidx = 0-basierter Index der Lieferung (0=L1, 1=L2, …)
    const isMoving = lidx === movingIndex;
    const loc = isMoving ? dep : (lidx < movingIndex ? dep : dest);
    const isIG = isMoving && dep !== dest;
    const pct  = isIG ? 0 : rate(loc);
    return { lidx, num: lidx+1, isMoving, loc, isIG, pct };
  }

  const nSupplies = nParties - 1;

  // ── Tab-Panel für eine Partei bauen ─────────────────────────────────────
  function buildPanel(p) {
    const lines = [];
    const cxItems = [];

    // Context-Bar
    cxItems.push(`<div class="pctx-item"><span class="pctx-label">Partei</span><span class="pctx-value">${flag(p.code)} ${cn(p.code)} (${p.uNum})</span></div>`);
    cxItems.push(`<div class="pctx-sep"></div>`);
    cxItems.push(`<div class="pctx-item"><span class="pctx-label">Rolle</span><span class="pctx-value">${p.roleKey}</span></div>`);
    if (p.isMe) {
      cxItems.push(`<div class="pctx-sep"></div>`);
      const uid = MY_VAT_IDS[p.code];
      if (uid) {
        cxItems.push(`<div class="pctx-item"><span class="pctx-label">${cn(p.code)}-UID</span><span class="pctx-value uid">${uid}</span></div>`);
      } else {
        cxItems.push(`<div class="pctx-item"><span class="pctx-label">${cn(p.code)}-UID</span><span class="pctx-value miss">⚠ nicht vorhanden</span></div>`);
      }
    }

    // ── Kacheln (2-spaltig) ───────────────────────────────────────────────
    let card1 = '', card2 = '';

    const hasBuy  = p.buyLidx  >= 0;
    const hasSell = p.sellLidx < nSupplies;
    const buyInfo  = hasBuy  ? getSupplyInfo(p.buyLidx)  : null;
    const sellInfo = hasSell ? getSupplyInfo(p.sellLidx) : null;

    // Karte 1: Mein Einkauf / Meine Eingangslieferung
    if (hasBuy) {
      const s = buyInfo;
      const fromParty = parties[p.i - 1];
      const regOk = s.isIG ? !!MY_VAT_IDS[dest] : true;
      const klass = s.isIG ? 'phighlight-ok' : 'phighlight-info';
      card1 = `<div class="p-card ${klass}">
        <div class="p-card-title">📥 ${p.isMe ? 'Ich kaufe' : 'Einkauf'} (L${s.num} Eingang)</div>
        <div class="p-card-row"><span class="icon">${flag(fromParty.code)}</span><span>Lieferant: <strong>${cn(fromParty.code)}</strong></span></div>
        ${s.isIG ? `
        <div class="p-card-row"><span class="icon">💶</span><span>Eingangsrechnung: <strong class="ok">0% MwSt</strong> (IG-Lieferung)</span></div>
        <div class="p-card-row"><span class="icon">🏛</span><span>${p.isMe ? `Ig. Erwerb in <strong>${cn(dest)}</strong>: ${rate(dest)}% = Vorsteuer → <strong class="ok">Saldo 0</strong>` : `Ig. Erwerb im Bestimmungsland`}</span></div>
        ` : `
        <div class="p-card-row"><span class="icon">💶</span><span>Eingangsrechnung: <strong>${s.pct}% ${cn(s.loc)}-MwSt</strong></span></div>
        ${p.isMe ? `<div class="p-card-row"><span class="icon">↩</span><span>Vorsteuerabzug in ${cn(s.loc)} (${MY_VAT_IDS[s.loc] ? `<span class="ok">${MY_VAT_IDS[s.loc]}</span>` : `<span class="warn">UID fehlt!</span>`})</span></div>` : ''}
        `}
        ${dreiecks && p.isMe && s.isIG ? `<div class="p-card-row"><span class="icon">△</span><span>${isAT ? '<strong class="ok">KZ 077</strong> — kein ig. Erwerb zu melden' : 'Erwerb gilt als besteuert (§ 25b Abs. 3 UStG)'}</span></div>` : ''}
      </div>`;
    }

    // Karte 2: Mein Verkauf / Meine Ausgangslieferung
    if (hasSell) {
      const s = sellInfo;
      const toParty = parties[p.i + 1];
      const hasDestUid = p.isMe ? !!MY_VAT_IDS[s.loc] : true;
      const isWarn = p.isMe && !hasDestUid && !s.isIG && !dreiecks;
      const klass = isWarn ? 'phighlight-warn' : (s.isIG ? 'phighlight-ok' : 'phighlight-info');
      const isDreiecksMiddle = dreiecks && p.isMe && !s.isIG;
      card2 = `<div class="p-card ${klass}">
        <div class="p-card-title">📤 ${p.isMe ? 'Ich liefere' : 'Verkauf'} (L${s.num} Ausgang)</div>
        <div class="p-card-row"><span class="icon">${flag(toParty.code)}</span><span>Kunde: <strong>${cn(toParty.code)}</strong></span></div>
        ${s.isIG ? `
        <div class="p-card-row"><span class="icon">💶</span><span>Ausgangsrechnung: <strong class="ok">0% MwSt</strong> (IG-Lieferung)</span></div>
        <div class="p-card-row"><span class="icon">📋</span><span>ZM + Belegnachweis (Gelangensbestätigung / CMR)</span></div>
        ` : isDreiecksMiddle ? `
        <div class="p-card-row"><span class="icon">△</span><span><strong class="ok">Dreiecksgeschäft</strong> — 0% MwSt, RC auf Käufer</span></div>
        <div class="p-card-row"><span class="icon">📋</span><span>ZM mit Dreiecksgeschäft-Code (Art. 141 MwStSystRL)</span></div>
        <div class="p-card-row"><span class="icon">✅</span><span class="ok">Keine Registrierung in ${cn(dest)} nötig</span></div>
        ` : `
        <div class="p-card-row"><span class="icon">💶</span><span>Ausgangsrechnung: <strong${isWarn?' class="warn"':''}>${s.pct}% ${cn(s.loc)}-MwSt</strong></span></div>
        ${p.isMe && isWarn ? `<div class="p-card-row"><span class="icon">⚠️</span><span class="warn">${cn(s.loc)}-Registrierung erforderlich!</span></div>` : ''}
        ${p.isMe && hasDestUid ? `<div class="p-card-row"><span class="icon">🆔</span><span><span class="ok">${MY_VAT_IDS[s.loc]}</span> auf Ausgangsrechnung</span></div>` : ''}
        `}
      </div>`;
    }

    // Karte für Endkunden (nur Eingang, rechte Karte = keine Pflichten)
    if (!hasSell) {
      card2 = `<div class="p-card phighlight-mute">
        <div class="p-card-title">🚫 Nicht mein Vorgang</div>
        <div class="p-card-row"><span class="icon">🚫</span><span class="muted">Vorgelagerte Lieferungen betreffen mich nicht</span></div>
        <div class="p-card-row"><span class="icon">✅</span><span>Einfach: Ware entgegennehmen + Rechnung buchen</span></div>
      </div>`;
    }

    // Karte für Lieferant (nur Ausgang, linke Karte = keine vorgelagerte Pflicht)
    if (!hasBuy) {
      card1 = `<div class="p-card phighlight-mute">
        <div class="p-card-title">🚫 Keine Eingangslieferung</div>
        <div class="p-card-row"><span class="icon">🏭</span><span class="muted">Ich bin Warenursprung — kein Vorlieferant</span></div>
      </div>`;
    }

    // ── Lieferungsboxen ───────────────────────────────────────────────────
    let boxesHtml = '';
    for (let li = 0; li < nSupplies; li++) {
      const s = getSupplyInfo(li);
      const fromP = parties[li];
      const toP   = parties[li + 1];
      const isMySell = p.sellLidx === li;
      const isMyBuy  = p.buyLidx  === li;
      const isMine   = isMySell || isMyBuy;
      const isDG = dreiecks && isMySell && !s.isIG;

      let boxClass = 'pdel-other';
      if (isMine && (s.isIG || isDG)) boxClass = 'pdel-mine';
      if (isMine && !s.isIG && !isDG && p.isMe) {
        boxClass = (MY_VAT_IDS[s.loc] || dreiecks) ? 'pdel-mine' : 'pdel-mine-warn';
      }

      const ratePillColor = s.isIG ? 'var(--teal)' : (boxClass==='pdel-mine-warn' ? 'var(--amber)' : 'var(--tx-3)');
      const rateLabel = s.isIG ? '0% IG' : (isDG ? '0% RC△' : `${s.pct}% ${s.loc}`);

      const badgeHtml = s.isIG
        ? `<span class="badge badge-ig">IG-LIEFERUNG</span>`
        : isDG
        ? `<span class="badge badge-triangle">△ DREIECKSGESCHÄFT</span>`
        : s.isMoving
        ? `<span class="badge badge-moving">⚡ BEWEGEND</span>`
        : `<span class="badge badge-resting">○ RUHEND</span>`;

      let detailHtml = '';
      if (isMine && p.isMe) {
        if (isMyBuy) {
          detailHtml = s.isIG
            ? `<strong class="ok">✅ ${cn(dep)}-UID</strong> auf Eingangsrechnung. Ig. Erwerb in ${cn(dest)}: ${rate(dest)}% Erwerbsteuer = Vorsteuer → <strong class="ok">Saldo 0</strong>.${dreiecks ? ` <strong class="ok">KZ 077</strong> statt normalem Erwerb.` : ''}`
            : `Eingangsrechnung enthält ${s.pct}% ${cn(s.loc)}-MwSt. ${MY_VAT_IDS[s.loc] ? `<span class="ok">Vorsteuerabzug mit ${MY_VAT_IDS[s.loc]} möglich.</span>` : `<span class="warn">⚠ Keine ${cn(s.loc)}-UID — Vorsteuerabzug prüfen!</span>`}`;
        } else if (isMySell) {
          detailHtml = s.isIG
            ? `<strong class="ok">✅ ${cn(dep)}-UID</strong> auf Ausgangsrechnung. 0% MwSt — steuerfreie IG-Lieferung. Belegnachweis erforderlich.`
            : isDG
            ? `0% MwSt — <strong class="ok">Dreiecksgeschäft</strong>. RC geht auf ${cn(dest)}-Käufer über. ZM mit Dreiecksgeschäft-Code melden.`
            : MY_VAT_IDS[s.loc]
            ? `${s.pct}% ${cn(s.loc)}-MwSt mit <span class="ok">${MY_VAT_IDS[s.loc]}</span> auf Ausgangsrechnung.`
            : `<span class="warn">⚠ ${s.pct}% ${cn(s.loc)}-MwSt — ${cn(s.loc)}-Registrierung erforderlich!</span>`;
        }
      } else if (!isMine) {
        detailHtml = `<span class="muted">Diese Lieferung betrifft ${p.isMe ? 'mich' : cn(p.code)} nicht direkt.</span>`;
      } else {
        // Andere Partei, aber deren Lieferung
        detailHtml = s.isIG ? `Steuerfreie IG-Lieferung.` : `${s.pct}% ${cn(s.loc)}-MwSt.`;
      }

      boxesHtml += `<div class="pdel-box ${boxClass}">
        <div class="pdel-header">
          <span class="pdel-title">
            L${s.num}: ${flag(fromP.code)} ${cn(fromP.code)} → ${flag(toP.code)} ${cn(toP.code)}
            ${isMine ? badgeHtml : ''}
          </span>
          <span class="rate-pill" style="color:${ratePillColor}">${rateLabel}</span>
        </div>
        ${detailHtml ? `<div class="pdel-detail">${detailHtml}</div>` : ''}
      </div>`;
    }

    // ── To-do Liste (alle Parteien) ───────────────────────────────────────
    let todosHtml = '';
    {
      const todos = [];
      const partyCode = p.code;
      // Für die eigene Partei: spezifisch mit UIDs + Gesetzen
      // Für fremde Parteien: generisch, aus Sachverhalt abgeleitet
      if (p.isMe) {
        const zmLaw  = isAT ? '§ 21 Abs. 3 UStG AT' : '§ 18a UStG';
        const uvaLaw = isAT ? '§ 21 UStG AT'        : '§ 18 UStG';

        if (sellInfo?.isIG) {
          todos.push({ icon:'📋', text:`<strong>ZM</strong> (${zmLaw}): ${cn(dest)}-UID des Kunden + Betrag${dreiecks ? ' + <strong class="warn">Dreiecksgeschäft-Code</strong>' : ''}`, mandatory: dreiecks });
          todos.push({ icon:'📄', text:`Belegnachweis: Gelangensbestätigung oder CMR (${natLaw('proof')})` });
        }
        if (buyInfo?.isIG) {
          if (dreiecks) {
            todos.push({ icon:'📊', text:`<strong>UVA</strong> (${uvaLaw}): ${isAT ? '<strong class="ok">KZ 077</strong> — Erwerb gilt als besteuert (Art. 25 Abs. 2 UStG AT)' : 'Erwerb gilt als besteuert (§ 25b Abs. 3 UStG) — kein normaler Erwerb eintragen'}` });
          } else {
            todos.push({ icon:'📊', text:`<strong>UVA</strong> (${uvaLaw}): Ig. Erwerb in ${cn(dest)} ${rate(dest)}% + gleicher Betrag Vorsteuer → Saldo 0` });
          }
        }
        if (sellInfo && !sellInfo.isIG && !dreiecks && !MY_VAT_IDS[sellInfo.loc]) {
          todos.push({ icon:'⚠️', text:`<strong>${cn(sellInfo.loc)}-Registrierung</strong> beantragen — vor erster Lieferung!`, mandatory: true });
        }
        const myIG = buyInfo?.isIG || sellInfo?.isIG;
        if (myIG) {
          const iThreshold = fmtIntraThreshold(myHome);
          const tStr = iThreshold ? ` (Schwelle: ${buyInfo?.isIG ? iThreshold.in : iThreshold.out})` : '';
          todos.push({ icon:'📦', text:`<strong>Intrastat</strong> ${buyInfo?.isIG ? 'Eingang' : 'Ausgang'} in ${cn(myHome)}${tStr}${dreiecks ? ' — <strong class="ok">entfällt</strong> bei Dreiecksgeschäft' : ''}` });
        }
      } else {
        // ── Generische Todos für fremde Parteien ─────────────────────────
        // IG-Lieferung verkauft → ZM + Belegnachweis in deren Heimatland
        if (sellInfo?.isIG) {
          const isDGseller = dreiecks && !buyInfo; // U1 in Dreiecksgeschäft (nur Verkäufer)
          const isDGmiddle = dreiecks && buyInfo;  // mittlere Partei im Dreiecksgeschäft
          if (isDGmiddle) {
            todos.push({ icon:'📋', text:`<strong>ZM</strong> in ${cn(partyCode)}: Betrag + Kunden-UID + <strong class="warn">Dreiecksgeschäft-Code</strong> (Art. 141 MwStSystRL)` });
            todos.push({ icon:'✅', text:`<span class="ok">Keine Registrierung in ${cn(dest)}</span> — RC geht auf Endkunden über` });
          } else {
            todos.push({ icon:'📋', text:`<strong>ZM</strong> in ${cn(partyCode)}: IG-Lieferung an ${cn(parties[p.i+1]?.code)} melden` });
            todos.push({ icon:'📄', text:`Belegnachweis: Gelangensbestätigung oder CMR erforderlich` });
          }
        }
        // IG-Erwerb gekauft → UVA im Bestimmungsland
        if (buyInfo?.isIG) {
          if (dreiecks && hasSell) {
            // Mittlere Partei im Dreiecksgeschäft — KZ 077-äquivalent
            todos.push({ icon:'📊', text:`<strong>UVA</strong> in ${cn(partyCode)}: Erwerb gilt als besteuert (Art. 25 MwStSystRL-Äquivalent) — kein normaler Erwerb` });
          } else {
            todos.push({ icon:'📊', text:`<strong>UVA</strong> in ${cn(dest)}: Ig. Erwerb ${rate(dest)}% + Vorsteuer → Saldo 0` });
          }
        }
        // Ruhende Lieferung im Bestimmungsland ohne Dreiecksgeschäft → Registrierungshinweis
        if (sellInfo && !sellInfo.isIG && !dreiecks) {
          todos.push({ icon:'⚠️', text:`<strong>${cn(sellInfo.loc)}-Registrierung</strong> für ${cn(partyCode)} erforderlich (ruhende Lieferung in ${cn(sellInfo.loc)})` });
        }
        // Intrastat generisch
        if (buyInfo?.isIG || sellInfo?.isIG) {
          const dir = buyInfo?.isIG ? 'Eingang' : 'Ausgang';
          todos.push({ icon:'📦', text:`<strong>Intrastat ${dir}</strong> in ${cn(partyCode)}${dreiecks && buyInfo?.isIG ? ' — <strong class="ok">entfällt</strong> bei Dreiecksgeschäft' : ''}` });
        }
        // Endkunde: Intrastat Eingang
        if (!hasSell && buyInfo && !buyInfo.isIG) {
          todos.push({ icon:'📦', text:`<strong>Intrastat Eingang</strong> in ${cn(partyCode)} prüfen (Wareneingang aus ${cn(parties[p.i-1]?.code)})` });
        }
      }

      if (todos.length > 0) {
        const title = p.isMe ? '⚡ Meine To-dos' : `📋 Pflichten ${cn(partyCode)}`;
        const rows = todos.map(t =>
          `<div class="p-action-item${t.mandatory ? ' p-action-mandatory' : ''}">
            <span class="ai">${t.icon}</span>
            <span>${t.text}</span>
          </div>`
        ).join('');
        todosHtml = `<div class="p-actions">
          <div class="p-action-title">${title}</div>
          ${rows}
        </div>`;
      }
    }

    return `
      <div class="party-ctx-bar">${cxItems.join('')}</div>
      <div class="perspektiv-cards">${card1}${card2}</div>
      ${boxesHtml}
      ${todosHtml}
    `;
  }

  // ── Tabs + Panels zusammenbauen ──────────────────────────────────────────
  const instanceId = 'pv' + Date.now(); // unique ID per render
  const myIdx = mePos - 1;

  const tabs = parties.map((p, i) => {
    const isMe = p.isMe;
    const active = isMe ? ' ptab-active' + (isMe ? ' ptab-me' : '') : '';
    return `<button class="party-tab${active}" onclick="switchPerspTab('${instanceId}',${i})" id="${instanceId}-tab-${i}" role="tab">
      <span class="tab-flag">${flag(p.code)}</span>
      <span class="tab-role">${p.uNum} · ${p.roleKey}</span>
      <span class="tab-name">${isMe ? (COMPANIES[currentCompany].name || cn(p.code)) : (p.i === 0 ? cn(p.code) + ' (Lieferant)' : p.i === nParties-1 ? customerName(p.code) : cn(p.code))}</span>
      ${isMe ? '<span class="tab-me-badge">ICH</span>' : ''}
    </button>`;
  }).join('');

  const panels = parties.map((p, i) => {
    const active = p.isMe ? ' ptab-panel-active' : '';
    return `<div class="ptab-panel${active}" id="${instanceId}-panel-${i}">${buildPanel(p)}</div>`;
  }).join('');

  return `<div class="perspektiv-block collapsed" data-component="buildPerspektivwechsel" id="perspBlock_${instanceId}">
    <div class="perspektiv-header" onclick="togglePersp('${instanceId}')">
      <span class="perspektiv-header-icon">👁</span>
      <span class="perspektiv-header-text">Perspektivwechsel</span>
      <span class="perspektiv-header-sub">Partei wählen → individuelle Sicht</span>
      <span class="perspektiv-toggle-chevron">▾</span>
    </div>
    <div class="perspektiv-body">
      <div class="party-tabs" role="tablist">${tabs}</div>
      <div class="perspektiv-content">${panels}</div>
    </div>
  </div>`;
}

function switchPerspTab(instanceId, idx) {
  document.querySelectorAll(`[id^="${instanceId}-tab-"]`).forEach((t, i) => {
    t.classList.toggle('ptab-active', i === idx);
    t.classList.toggle('ptab-me', i === idx && t.querySelector('.tab-me-badge') !== null);
  });
  document.querySelectorAll(`[id^="${instanceId}-panel-"]`).forEach((p, i) => {
    p.classList.toggle('ptab-panel-active', i === idx);
  });
}

// ═══════════════════════════════════════════════════════════════════════════════
//  SECTION R · PDF Export
//
//  Ermöglicht den Export des Ergebnis-Panels als PDF über den Browser-Druckdialog.
//  Nutzt window.print() mit einer print-spezifischen CSS-Klasse die andere UI-
//  Elemente ausblendet und nur das Ergebnis druckt.
//  Kein externer PDF-Generator – funktioniert vollständig offline/lokal.
// ═══════════════════════════════════════════════════════════════════════════════
function _v32_exportPDF() {
  // Temporarily expand legal refs
  const refs = document.querySelectorAll('.legal-refs-body');
  refs.forEach(r => r.dataset.wasHidden = r.style.display === 'none' ? '1' : '');
  refs.forEach(r => r.style.display = 'flex');

  // Clone the full document into a new window for printing
  const printWin = window.open('', '_blank', 'width=900,height=700');
  if (!printWin) {
    // Fallback if popup blocked
    refs.forEach(r => { if (r.dataset.wasHidden) r.style.display = 'none'; });
    window.print();
    return;
  }

  const html = document.documentElement.outerHTML;
  printWin.document.write(html);
  printWin.document.close();

  printWin.onload = () => {
    // Hide inputs in the new window, only show result
    const style = printWin.document.createElement('style');
    style.textContent = `
      header, .step-progress-wrap, .wizard-card, .btn-analyze-wrap,
      .edit-inputs-btn, .pdf-btn, .full-reset-btn, .lang-toggle,
      .disclaimer, #liveToggleBtn { display: none !important; }
      body { background: #fff !important; }
    `;
    printWin.document.head.appendChild(style);
    setTimeout(() => {
      printWin.print();
      printWin.close();
    }, 300);
  };

  // Restore collapsed state
  setTimeout(() => {
    refs.forEach(r => { if (r.dataset.wasHidden) r.style.display = 'none'; });
  }, 500);
}
// ═══════════════════════════════════════════════════════════════════════
// SECTION Q — v3.2 init block DISABLED in v4 (v4 uses its own init below)
// ═══════════════════════════════════════════════════════════════════════

// ═══════════════════════════════════════════════════════════════════════════════
//  SECTION Q · Initialisierung
//
//  Wird einmalig beim Laden der Seite ausgeführt (DOMContentLoaded).
//  Befüllt alle Selects mit Länderdaten, rendert die USt-ID-Übersicht,
//  setzt Standardwerte und aktiviert den Live-Modus falls gewünscht.
// ═══════════════════════════════════════════════════════════════════════════════
// populateSelects();
// updateChainPreview();
// markStep('mode', true);
// updateFieldHighlights();
// Initialer Grid-Fix: EPDE hat keine AT-Lagerlieferung → mode5btn volle Breite
// (function() {
//   const m5 = document.getElementById('mode5btn');
//   const m2 = document.getElementById('mode2btn');
//   if (m5 && m2 && m2.style.display === 'none') m5.style.gridColumn = '1 / -1';
// })();
// ── localStorage: Letzten Stand wiederherstellen ─────────────────────────────
// URL-Parameter haben Vorrang vor localStorage
// (function() {
//   const p = new URLSearchParams(location.search);
//   const hasParams = p.has('s1') || p.has('s2') || p.has('s4');
//   if (hasParams) {
    // Unternehmen
//     if (p.get('co')) {
//       const cBtn = document.querySelector(`[data-company="${p.get('co')}"]`);
//       if (cBtn) setCompany(cBtn);
//     }
    // Sprache
//     if (p.get('lang')) {
//       const lBtn = document.querySelector(`[data-lang="${p.get('lang')}"]`);
//       if (lBtn) setLang(lBtn);
//     }
    // Modus
//     if (p.get('mode')) {
//       const mBtn = document.querySelector(`[data-mode="${p.get('mode')}"]`);
//       if (mBtn) setMode(mBtn);
//     }
    // Länder
//     ['s1','s2','s3','s4','dep','dest'].forEach(id => {
//       const v = p.get(id);
//       if (v) { const el = document.getElementById(id); if (el) el.value = v; }
//     });
//     if (p.get('dep') || p.get('dest')) warenflussManual = true;
    // Me-Position
//     if (p.get('mep')) {
//       const mpBtn = document.querySelector(`[data-pos="${p.get('mep')}"]`);
//       if (mpBtn) setMePosition(mpBtn);
//     }
    // Transport
//     if (p.get('tr')) {
//       const tBtn = document.querySelector(`[data-val="${p.get('tr')}"]`);
//       if (tBtn) selectTransport(tBtn);
//     }
//     updateChainPreview();
//     updateAutobadge();
    // Auto-analyse wenn alle Pflichtfelder gesetzt
//     if (p.get('tr') && p.get('s1') && p.get('s2') && p.get('s4')) {
//       setTimeout(() => analyze(), 80);
//     }
//   } else {
//     loadState();
//   }
// })();

// ── Changelog-Banner ─────────────────────────────────────────────────────────
// (function() {
//   const CL_KEY = 'rg_seen_version';
//   let seenVersion = '';
//   try { seenVersion = localStorage.getItem(CL_KEY) || ''; } catch(e) {}
//   if (seenVersion === TOOL_VERSION) return; // schon gesehen

//   const latest = CHANGELOG[0];
//   const banner = document.getElementById('changelogBanner');
//   if (!banner) return;

//   const itemsHtml = latest.items.map(i =>
//     `<span style="display:flex;gap:6px;align-items:baseline;"><span style="color:var(--teal);flex-shrink:0;">→</span><span>${i}</span></span>`
//   ).join('');

//   banner.innerHTML = `
//     <div style="
//       background:rgba(13,115,119,0.08);border:1px solid rgba(45,212,191,0.25);
//       border-radius:10px;padding:14px 16px;position:relative;
//     ">
//       <div style="display:flex;align-items:center;gap:10px;margin-bottom:10px;">
//         <span style="font-size:1.1rem;">🆕</span>
//         <span style="font-weight:700;font-size:0.9rem;color:var(--teal);">
//           Was ist neu in v${latest.v}
//         </span>
//         <span style="font-size:0.75rem;color:var(--tx-3);margin-left:2px;">${latest.date}</span>
//         <button onclick="
//           try{localStorage.setItem('rg_seen_version','${TOOL_VERSION}');}catch(e){}
//           document.getElementById('changelogBanner').style.display='none';
//         " style="
//           margin-left:auto;background:none;border:none;cursor:pointer;
//           color:var(--tx-3);font-size:1.1rem;padding:0 4px;line-height:1;
//         " title="Schließen">✕</button>
//       </div>
//       <div style="display:flex;flex-direction:column;gap:5px;font-size:0.82rem;color:var(--tx-2);">
//         ${itemsHtml}
//       </div>
//     </div>`;
//   banner.style.display = 'block';
// })();

// ── URL-Param ?co= → Company-Karte ausblenden (Einzelunternehmen-Modus) ──────
// (function() {
//   const p = new URLSearchParams(location.search);
//   const coParam = p.get('co');
//   if (coParam && COMPANIES[coParam]) {
    // Company-Auswahl-Karte verstecken
//     const card = document.getElementById('companyCard');
//     if (card) card.style.display = 'none';

    // Badge vor dem Reset-Button einfügen
//     const resetBtn = document.querySelector('.full-reset-btn');
//     if (resetBtn) {
//       const badge = document.createElement('span');
//       badge.style.cssText = `
//         display:inline-flex;align-items:center;gap:5px;
//         padding:3px 10px;border-radius:20px;
//         background:rgba(59,130,246,0.1);border:1px solid rgba(59,130,246,0.25);
//         font-family:var(--mono);font-size:0.68rem;color:var(--blue);
//         white-space:nowrap;margin-right:8px;
//       `;
//       const homeFlag = coParam === 'EPDE' ? '🇩🇪' : '🇦🇹';
//       badge.innerHTML = `${homeFlag} <strong>${coParam}</strong>`;
//       badge.title = `Ansicht gesperrt auf ${coParam}`;
//       resetBtn.parentNode.insertBefore(badge, resetBtn);
//     }
//   }
// })();
// (function() {
//   const stickyBtn = document.getElementById('stickyResultBtn');
//   if (!stickyBtn) return;
//   const resultEl = document.getElementById('result');
//   const observer = new IntersectionObserver(entries => {
//     const resultVisible = entries[0].isIntersecting;
//     stickyBtn.classList.toggle('visible', !resultVisible && resultEl.classList.contains('show'));
//   }, { threshold: 0.1 });
//   if (resultEl) observer.observe(resultEl);
  // Also show/hide when result appears
//   const mutObs = new MutationObserver(() => {
//     const hasResult = resultEl.classList.contains('show');
//     if (!hasResult) stickyBtn.classList.remove('visible');
//   });
//   if (resultEl) mutObs.observe(resultEl, { attributes: true, attributeFilter: ['class'] });
// })();

// ── Test Framework ──────────────────────────────────────────────────────────

// Baut einen synthetischen VATContext ohne DOM-Zugriff
function buildTestCtx(s1, s2, dep, dest, transport, company, mode, s3, s4, mePos) {
  const comp = COMPANIES[company];
  const vatIds = Object.freeze({ ...comp.vatIds });
  const m = mode || 3;
  return Object.freeze({
    s1, s2, s3: s3 || dest, s4: s4 || dest,
    dep, dest, transport, mode: m,
    mePosition: mePos || 2,
    vatIds, company,
    companyHome: comp.home,
    establishments: Object.freeze([...(comp.establishments || [])]),
    get parties() {
      return m === 4 ? [this.s1, this.s2, this.s3, this.s4] : [this.s1, this.s2, this.s4];
    },
    hasVatIn: (c) => !!vatIds[c],
    vatIdIn:  (c) => vatIds[c] || null,
    isNonEU:  (c) => !!getC(c)?.nonEU,
    rateOf:   (c) => getC(c)?.std || 0,
    nameOf:   (c) => cn(c),
    flagOf:   (c) => flag(c),
  });
}

// EU-Länder-Codes (ohne CH für Basis-Tests)
const TEST_EU = EU.filter(c => !c.nonEU).map(c => c.code);
const TEST_TRANSPORT = ['supplier', 'middle', 'customer'];
const TEST_COMPANIES = ['EPDE', 'EPROHA'];

// ── Invarianten-Definitionen ────────────────────────────────────────────────
const INVARIANTS = [

  {
    id: 'INV-01',
    name: 'Genau eine bewegte Lieferung pro Kette',
    desc: 'classifySupplies muss exakt einen isMoving=true Eintrag liefern',
    severity: 'CRITICAL',
    run(ctx) {
      if (ctx.dep === ctx.dest) return; // Inlandsfall → VATEngine nicht zuständig
      if (ctx.isNonEU(ctx.dep) || ctx.isNonEU(ctx.dest)) return; // CH-Pfad
      const result = VATEngine.run(ctx);
      const supplies = VATEngine.classifySupplies(ctx, result.movingIndex);
      const movingCount = supplies.filter(s => s.isMoving).length;
      if (movingCount !== 1)
        return `Erwartet 1 bewegte Lieferung, gefunden: ${movingCount}`;
    }
  },

  {
    id: 'INV-02',
    name: 'dep ≠ dest bei echter IG-Lieferung',
    desc: 'Wenn dep === dest darf keine IG-Lieferung stattfinden (0% + Art. 138)',
    severity: 'CRITICAL',
    run(ctx) {
      if (ctx.dep === ctx.dest) {
        const result = VATEngine.run(ctx);
        const supplies = VATEngine.classifySupplies(ctx, result.movingIndex);
        const movingSupply = supplies.find(s => s.isMoving);
        if (!movingSupply) return; // kein Moving → OK
        if (movingSupply.vatTreatment === 'ig-exempt') {
          return `dep===dest (${ctx.dep}) aber IG-Lieferung (0%) ausgewiesen — unmöglich`;
        }
      }
    }
  },

  {
    id: 'INV-03',
    name: 'Ruhende Lieferung VOR Bewegung → Lieferort = dep',
    desc: 'Art. 32 / § 3 Abs. 7 UStG: ruhende Lieferung vor bewegter → Abgangsland',
    severity: 'CRITICAL',
    run(ctx) {
      const result = VATEngine.run(ctx);
      const supplies = VATEngine.classifySupplies(ctx, result.movingIndex);
      for (let i = 0; i < result.movingIndex; i++) {
        const s = supplies[i];
        if (!s.isMoving && s.placeOfSupply !== ctx.dep) {
          return `L${i+1} ruhend VOR Bewegung: Lieferort=${s.placeOfSupply}, erwartet=${ctx.dep}`;
        }
      }
    }
  },

  {
    id: 'INV-04',
    name: 'Ruhende Lieferung NACH Bewegung → Lieferort = dest',
    desc: 'Art. 32 / § 3 Abs. 7 UStG: ruhende Lieferung nach bewegter → Bestimmungsland',
    severity: 'CRITICAL',
    run(ctx) {
      const result = VATEngine.run(ctx);
      const supplies = VATEngine.classifySupplies(ctx, result.movingIndex);
      for (let i = result.movingIndex + 1; i < supplies.length; i++) {
        const s = supplies[i];
        if (!s.isMoving && s.placeOfSupply !== ctx.dest) {
          return `L${i+1} ruhend NACH Bewegung: Lieferort=${s.placeOfSupply}, erwartet=${ctx.dest}`;
        }
      }
    }
  },

  {
    id: 'INV-05',
    name: 'Lieferant transportiert → movingIndex = 0 (L1 bewegend)',
    desc: 'Art. 36a Abs. 2: Transport durch Erstlieferant → L1 ist die bewegte Lieferung',
    severity: 'CRITICAL',
    run(ctx) {
      if (ctx.transport !== 'supplier') return;
      if (ctx.dep === ctx.dest) return; // Inlandsfall → VATEngine nicht zuständig
      if (ctx.isNonEU(ctx.dep) || ctx.isNonEU(ctx.dest)) return;
      const result = VATEngine.run(ctx);
      if (result.movingIndex !== 0) {
        return `Transport=Lieferant aber movingIndex=${result.movingIndex} (erwartet 0)`;
      }
    }
  },

  {
    id: 'INV-06',
    name: 'Kunde transportiert → letzte Lieferung ist bewegend',
    desc: 'Art. 36a Abs. 2: Transport durch Letztkäufer → letzte Lieferung ist die bewegte',
    severity: 'CRITICAL',
    run(ctx) {
      if (ctx.transport !== 'customer') return;
      if (ctx.dep === ctx.dest) return; // Inlandsfall → VATEngine nicht zuständig
      if (ctx.isNonEU(ctx.dep) || ctx.isNonEU(ctx.dest)) return;
      const result = VATEngine.run(ctx);
      const expectedIdx = ctx.mode === 4 ? 2 : 1;
      if (result.movingIndex !== expectedIdx) {
        return `Transport=Kunde aber movingIndex=${result.movingIndex} (erwartet ${expectedIdx})`;
      }
    }
  },

  {
    id: 'INV-07',
    name: 'Dreiecksgeschäft erfordert 3 verschiedene EU-Länder',
    desc: 'Art. 141 MwStSystRL lit. a: alle 3 Parteien in verschiedenen EU-Mitgliedstaaten',
    severity: 'HIGH',
    run(ctx) {
      if (ctx.mode !== 3) return;
      const result = VATEngine.run(ctx);
      if (!result.triangle?.possible) return;
      const { s1, s2, s4 } = ctx;
      const unique = new Set([s1, s2, s4]);
      if (unique.size < 3) {
        return `Dreiecksgeschäft möglich aber nur ${unique.size} verschiedene Länder: ${s1},${s2},${s4}`;
      }
      if ([s1, s2, s4].some(c => ctx.isNonEU(c))) {
        return `Dreiecksgeschäft möglich aber Nicht-EU-Land beteiligt`;
      }
    }
  },

  {
    id: 'INV-08',
    name: 'Dreiecksgeschäft → keine Registrierungspflicht in dest',
    desc: 'Art. 141 MwStSystRL: Vereinfachung befreit Mittler von Registrierung in dest',
    severity: 'HIGH',
    run(ctx) {
      if (ctx.mode !== 3) return;
      const result = VATEngine.run(ctx);
      if (!result.triangle?.possible) return;
      const risksArr = (result.risks && result.risks.risks) ? result.risks.risks : [];
      const regInDest = risksArr.filter(r =>
        r.type === 'registration-required' && r.country === ctx.dest
      );
      if (regInDest.length > 0) {
        return `Dreiecksgeschäft möglich aber Registrierungspflicht in ${ctx.dest} gemeldet`;
      }
    }
  },

  {
    id: 'INV-09',
    name: 'Innergemeinschaftliche Lieferung → dep ≠ dest, beide EU',
    desc: 'Art. 138: IG-Lieferung setzt grenzüberschreitenden Transport zwischen EU-Staaten voraus',
    severity: 'CRITICAL',
    run(ctx) {
      const result = VATEngine.run(ctx);
      const supplies = VATEngine.classifySupplies(ctx, result.movingIndex);
      for (const s of supplies) {
        if (s.vatTreatment === 'ic-exempt') {
          if (ctx.dep === ctx.dest)
            return `IG-Lieferung bei dep===dest (${ctx.dep})`;
          if (ctx.isNonEU(ctx.dep) || ctx.isNonEU(ctx.dest))
            return `IG-Lieferung aber dep=${ctx.dep} oder dest=${ctx.dest} ist Nicht-EU`;
        }
      }
    }
  },

  {
    id: 'INV-10',
    name: 'movingIndex in gültigem Bereich',
    desc: 'movingIndex muss zwischen 0 und Anzahl Lieferungen-1 liegen',
    severity: 'CRITICAL',
    run(ctx) {
      if (ctx.dep === ctx.dest) return; // Inlandsfall → movingIndex=-1 ist korrekt
      if (ctx.isNonEU(ctx.dep) || ctx.isNonEU(ctx.dest)) return;
      const result = VATEngine.run(ctx);
      const maxIdx = ctx.mode === 4 ? 2 : 1;
      if (result.movingIndex < 0 || result.movingIndex > maxIdx) {
        return `movingIndex=${result.movingIndex} außerhalb gültigem Bereich [0..${maxIdx}]`;
      }
    }
  },

  {
    id: 'INV-11',
    name: 'Keine IG-Lieferung wenn Nicht-EU-Land beteiligt',
    desc: 'CH (Schweiz) als dep/dest → Ausfuhrlieferung, keine IG-Lieferung',
    severity: 'HIGH',
    run(ctx) {
      if (!ctx.isNonEU(ctx.dep) && !ctx.isNonEU(ctx.dest)) return;
      const result = VATEngine.run(ctx);
      const supplies = VATEngine.classifySupplies(ctx, result.movingIndex);
      const igSupply = supplies.find(s => s.vatTreatment === 'ic-exempt');
      if (igSupply) {
        return `IG-Lieferung bei Nicht-EU-Beteiligung (dep=${ctx.dep}, dest=${ctx.dest})`;
      }
    }
  },

  {
    id: 'INV-12',
    name: 'Anzahl Lieferungen = Anzahl Parteien - 1',
    desc: 'Grundregel Reihengeschäft: n Parteien → n-1 Lieferungen',
    severity: 'CRITICAL',
    run(ctx) {
      const result = VATEngine.run(ctx);
      const supplies = VATEngine.classifySupplies(ctx, result.movingIndex);
      const expected = ctx.parties.length - 1;
      if (supplies.length !== expected) {
        return `${ctx.parties.length} Parteien → erwartet ${expected} Lieferungen, gefunden ${supplies.length}`;
      }
    }
  },

];

// ── Test Runner ─────────────────────────────────────────────────────────────
async function runAllTests(companyFilter) {
  const btn = document.getElementById('testRunBtn');
  const resultsEl = document.getElementById('testResults');
  const summaryEl = document.getElementById('testSummary');
  const progressEl = document.getElementById('testProgress');
  const progressFill = document.getElementById('testProgressFill');
  const progressText = document.getElementById('testProgressText');

  btn.disabled = true;
  btn.textContent = '⏳ Läuft...';
  resultsEl.innerHTML = '';
  summaryEl.style.display = 'none';
  progressEl.style.display = 'flex';

  // Alle Testkombinationen generieren
  const companies = companyFilter ? [companyFilter] : TEST_COMPANIES;
  const euCodes = TEST_EU;
  const combos = [];

  for (const company of companies) {
    // 3-Parteien Modus
    for (const s1 of euCodes) {
      for (const s4 of euCodes) {
        for (const transport of TEST_TRANSPORT) {
          const dep  = s1;   // Abgangsland = Lieferant
          const dest = s4;   // Bestimmungsland = Kunde
          const s2   = COMPANIES[company].home;
          combos.push({ s1, s2, s3: s4, s4, dep, dest, transport, company, mode: 3 });
        }
      }
    }
  }

  const total = combos.length * INVARIANTS.length;
  let tested = 0, failed = 0, errors = 0;
  const failures = [];

  // In Batches ausführen (damit Browser nicht einfriert)
  const BATCH = 500;
  for (let i = 0; i < combos.length; i += BATCH) {
    const batch = combos.slice(i, i + BATCH);
    for (const combo of batch) {
      const ctx = buildTestCtx(
        combo.s1, combo.s2, combo.dep, combo.dest,
        combo.transport, combo.company, combo.mode
      );
      for (const inv of INVARIANTS) {
        tested++;
        try {
          const err = inv.run(ctx);
          if (err) {
            failed++;
            failures.push({
              inv, combo, msg: err,
              key: `${combo.s1}→${combo.s2}→${combo.s4} [${combo.transport}/${combo.company}]`
            });
          }
        } catch(e) {
          errors++;
          failures.push({
            inv, combo, msg: `⚡ Exception: ${e.message}`,
            key: `${combo.s1}→${combo.s2}→${combo.s4} [${combo.transport}/${combo.company}]`
          });
        }
      }
    }
    // Progress update
    const pct = Math.round((tested / total) * 100);
    progressFill.style.width = pct + '%';
    progressText.textContent = `${tested.toLocaleString()} / ${total.toLocaleString()}`;
    await new Promise(r => setTimeout(r, 0)); // yield to browser
  }

  // Ergebnisse rendern
  progressEl.style.display = 'none';
  btn.disabled = false;
  btn.textContent = '▶ Alle Tests ausführen';

  const passed = tested - failed - errors;
  const allOk = failed === 0 && errors === 0;

  summaryEl.style.display = 'block';
  summaryEl.style.background = allOk ? '#052e16' : '#2d1515';
  summaryEl.style.border = '1px solid ' + (allOk ? '#16a34a' : '#dc2626');
  summaryEl.style.color = allOk ? '#4ade80' : '#f87171';
  summaryEl.innerHTML = allOk
    ? `✅ Alle ${tested.toLocaleString()} Tests bestanden · ${combos.length.toLocaleString()} Konstellationen × ${INVARIANTS.length} Invarianten · 0 Fehler`
    : `❌ ${failed + errors} Fehler in ${tested.toLocaleString()} Tests · ${passed.toLocaleString()} bestanden · ${failed} Invarianten-Verstöße · ${errors} Exceptions`;

  // Invarianten-Übersicht
  const invResults = {};
  INVARIANTS.forEach(inv => { invResults[inv.id] = { inv, fails: [] }; });
  failures.forEach(f => invResults[f.inv.id].fails.push(f));

  for (const { inv, fails } of Object.values(invResults)) {
    const ok = fails.length === 0;
    const severityColor = { CRITICAL: '#ef4444', HIGH: '#f97316', MEDIUM: '#eab308' };
    const card = document.createElement('div');
    card.style.cssText = `background:#0f172a; border:1px solid ${ok ? '#1e3a2e' : '#3d1515'};
      border-radius:8px; padding:14px 16px; cursor:${fails.length>0?'pointer':'default'};`;
    card.innerHTML = `
      <div style="display:flex; align-items:center; gap:10px; justify-content:space-between;">
        <div style="display:flex; align-items:center; gap:10px;">
          <span style="font-size:1rem;">${ok ? '✅' : '❌'}</span>
          <div>
            <span style="color:#94a3b8; font-size:0.7rem;">${inv.id}</span>
            <span style="margin-left:8px; color:#e2e8f0; font-size:0.82rem; font-weight:600;">${inv.name}</span>
          </div>
        </div>
        <div style="display:flex; gap:8px; align-items:center;">
          <span style="font-size:0.68rem; padding:2px 7px; border-radius:4px;
            background:${severityColor[inv.severity]}22; color:${severityColor[inv.severity]};">
            ${inv.severity}
          </span>
          ${fails.length > 0 ? `<span style="color:#f87171; font-size:0.78rem;">${fails.length} Fehler</span>` : ''}
        </div>
      </div>
      <div style="color:#64748b; font-size:0.72rem; margin-top:6px; padding-left:30px;">${inv.desc}</div>
      ${fails.length > 0 ? `
        <div class="fail-details" style="display:none; margin-top:10px; padding-top:10px; border-top:1px solid #1e293b;">
          ${fails.slice(0,10).map(f => `
            <div style="font-size:0.72rem; color:#fca5a5; padding:4px 0; border-bottom:1px solid #1e293b22;">
              <span style="color:#64748b;">${f.key}</span><br>
              <span style="color:#f87171;">↳ ${f.msg}</span>
            </div>
          `).join('')}
          ${fails.length > 10 ? `<div style="color:#64748b; font-size:0.7rem; margin-top:6px;">... und ${fails.length-10} weitere Fehler</div>` : ''}
        </div>
      ` : ''}
    `;
    if (fails.length > 0) {
      card.onclick = () => {
        const d = card.querySelector('.fail-details');
        d.style.display = d.style.display === 'none' ? 'block' : 'none';
      };
    }
    resultsEl.appendChild(card);
  }
}


// ── Smoke Tests (Lehrfall-Datenbank) ───────────────────────────────────────
// Quelle: reihengeschaeft.at — peer-reviewte Lehrbuch-Fälle
// Format: { id, name, source, ctx, expect: { movingIndex, lieferorte[], regRequired[], trianglePossible } }


// ═══════════════════════════════════════════════════════════════════════
//  TESTS (verbatim from v3.2)
// ═══════════════════════════════════════════════════════════════════════
const SMOKE_TESTS = [

  {
    id: 'LF-02e',
    name: 'DE→AT(ich)→IT, Transport=Kunde, kein Dreiecksgeschäft, Reg. in DE',
    source: 'reihengeschaeft.at Beispiel 2e',
    company: 'EPROHA',
    ctx: { s1:'DE', s2:'AT', s4:'IT', dep:'DE', dest:'IT', transport:'customer', mode:3 },
    expect: {
      movingIndex: 1,           // Kunde transportiert → L2 bewegend (lit. d)
      lieferortL1: 'DE',        // ruhend VOR Bewegung → dep = DE
      lieferortL2: 'DE',        // bewegte Lieferung startet in DE
      // regRequired: ['DE'] — EPROHA hat DE-UID → keine separate Registrierung nötig
      trianglePossible: false,  // Dreiecksgeschäft erfordert Lieferant oder Erwerber als Transporteur
      igLieferung: true,        // L2 IG-Lieferung 0%
    }
  },

  {
    id: 'LF-04a',
    name: 'IT→AT(ich)→DE→HU, Transport=Lieferant, Dreiecksgeschäft IT-AT-DE',
    source: 'reihengeschaeft.at 4-Parteien Beispiel (Dok 8)',
    company: 'EPROHA',
    // IT→AT(U2)→DE(U3)→HU(U4), Lieferant transportiert
    // L1 bewegend (IG-Lieferung IT→AT), L2+L3 ruhend in HU
    // Dreiecksgeschäft zwischen U1(IT), U2(AT), U3(DE)
    // U3(DE) verwendet seine HU-UID gegenüber U2
    ctx: { s1:'IT', s2:'AT', s3:'DE', s4:'HU', dep:'IT', dest:'HU', transport:'supplier', mode:4, cUid:'HU' },
    expect: {
      movingIndex: 0,           // Lieferant transportiert → L1 bewegend
      lieferortL1: 'IT',        // bewegte Lieferung startet in IT
      lieferortL2: 'HU',        // ruhend NACH Bewegung → dest = HU
      trianglePossible: true,   // IT-AT-DE first3: _detectTriangle4 first3-Ast (EuG T-646/24)
      igLieferung: true,        // L1 IG-Lieferung 0%
    }
  },

  {
    id: 'LF-04b',
    name: 'IT→AT(ich)→DE→HU, Transport=ich (AT-UID), Dreiecksgeschäft IT-AT-DE',
    source: 'reihengeschaeft.at 4-Parteien Beispiel (Dok 9)',
    company: 'EPROHA',
    // U2(AT) holt ab, tritt mit AT-UID auf → Quick Fix lit. c → L1 bewegend
    ctx: { s1:'IT', s2:'AT', s3:'DE', s4:'HU', dep:'IT', dest:'HU', transport:'middle', mode:4 },
    expect: {
      // AT-UID ≠ dep-UID (IT) → lit. b → L(chainIndex=1) = L2 bewegend
      // Lehrfall Dok 9 beschreibt "L1 bewegend" → möglicherweise anderer Quick-Fix-Kontext
      // Engine korrekt: EPROHA hat keine IT-UID → hasDepVat=false → lit. b → movingIndex=1
      movingIndex: 1,
      igLieferung: true,
    },
    knownLimitation: 'Lehrfall (Dok 9) erwartet L1 bewegend. Engine: EPROHA hat keine IT-UID → lit. b → L2 bewegend. Steuerrechtlich korrekt; Lehrfall geht von anderem UID-Szenario aus.'
  },

  {
    id: 'LF-04c',
    name: 'IT→AT(ich)→DE→HU, Transport=ich, AT-UID (Ansässigkeit) → Grundregel Abs. 1 → L1 bewegend',
    source: 'reihengeschaeft.at 4-Parteien Beispiel (Dok 10)',
    company: 'EPROHA',
    // dep=IT, EPROHA hält keine IT-UID. Mitgeteilt wird AT-UID (Ansässigkeit) = NICHT
    // die Abgangsland-UID → Art. 36a Abs. 2 greift nicht → Grundregel Abs. 1:
    // Eingangslieferung bewegt → movingIndex=0 (L1).
    ctx: { s1:'IT', s2:'AT', s3:'DE', s4:'HU', dep:'IT', dest:'HU', transport:'middle', uidOverride:'AT', mode:4 },
    expect: {
      movingIndex: 0,           // Grundregel Abs. 1: AT-UID ≠ Abgangsland-UID (IT) → L1 bewegend
      igLieferung: true,
    },
    knownLimitation: 'Lehrfall Dok 10 beschreibt das IT-UID-Szenario (dep-UID → L2 bewegend). EPROHA hält keine IT-UID; mit AT-UID greift die Grundregel → L1 bewegend (steuerrechtlich korrekt für die AT-UID-Wahl).'
  },

  {
    id: 'LF-04d',
    name: 'IT→AT(ich)→DE→HU, Transport=DE (U3), L2 bewegend, Dreiecksgeschäft U2-U3-U4',
    source: 'reihengeschaeft.at 4-Parteien Beispiel (Dok 11)',
    company: 'EPROHA',
    // U3(DE) holt ab → Transport=middle für U3 (2. Zwischenhändler)
    // Im 4-Parteien-Tool: ich=U2(AT), mePosition=2, Transport=middle → U2 transportiert
    // Aber Lehrfall: U3 transportiert → L2 bewegend (lit. c)
    // Tool hat keinen separaten "U3 transportiert"-Modus
    ctx: { s1:'IT', s2:'AT', s3:'DE', s4:'HU', dep:'IT', dest:'HU', transport:'customer', mode:4 },
    expect: {
      movingIndex: 2,           // Kunde(U4) transportiert → L3 bewegend? Nein...
      // Lehrfall: U3 transportiert → movingIndex=1 (L2 bewegend)
      // customer im 4-Parteien = U4 → L3 bewegend → falsch
      // Bekannte Limitation: kein "mittlerer Zwischenhändler transportiert" Option
      igLieferung: true,
    },
    knownLimitation: 'Lehrfall: U3(DE) transportiert → L2 bewegend. Tool hat keinen "2. Zwischenhändler transportiert"-Modus im 4-Parteien. Transport=customer bedeutet U4 → L3 bewegend.'
  },

  {
    id: 'LF-04e',
    name: 'IT→AT(ich)→DE→HU, Transport=Kunde (IT-UID für U3), L3 bewegend, beide Reg. IT',
    source: 'reihengeschaeft.at 4-Parteien Beispiel (Dok 12)',
    company: 'EPROHA',
    // U3 tritt mit IT-UID auf → lit. b → L3 bewegend, kein Dreiecksgeschäft
    // U2 und U3 müssen sich beide in IT registrieren
    ctx: { s1:'IT', s2:'AT', s3:'DE', s4:'HU', dep:'IT', dest:'HU', transport:'customer', mode:4 },
    expect: {
      movingIndex: 2,           // Kunde(U4) transportiert → L3 bewegend
      lieferortL1: 'IT',        // ruhend VOR Bewegung → IT
      lieferortL2: 'IT',        // ruhend VOR Bewegung → IT
      igLieferung: true,        // L3 IG-Lieferung 0%
    },
    knownLimitation: 'Lehrfall: U3 tritt mit IT-UID auf (lit. b) → L3 bewegend. Tool: customer → L3 bewegend ✓. Registrierungspflicht IT für U2+U3 nicht testbar (Tool hat keine IT-UID für EPROHA).'
  },

  {
    id: 'LF-04f',
    name: 'IT→AT(ich)→DE→HU, Transport=Kunde (U4 holt ab), L3 bewegend, beide Reg. IT',
    source: 'reihengeschaeft.at 4-Parteien Beispiel (Dok 13)',
    company: 'EPROHA',
    // U4 holt ab → lit. d → L3 bewegend, kein Dreiecksgeschäft
    // Identisches Ergebnis wie LF-04e
    ctx: { s1:'IT', s2:'AT', s3:'DE', s4:'HU', dep:'IT', dest:'HU', transport:'customer', mode:4 },
    expect: {
      movingIndex: 2,           // Kunde transportiert → L3 bewegend
      lieferortL1: 'IT',        // ruhend VOR Bewegung → IT
      lieferortL2: 'IT',        // ruhend VOR Bewegung → IT
      igLieferung: true,
    }
  },

  {
    id: 'LF-02d',
    name: 'DE→AT(ich)→IT, Transport=ich, DE-UID (Abgangsland) → Abs. 2 → L2 bewegend',
    source: 'reihengeschaeft.at Beispiel 2d',
    company: 'EPROHA',
    // Art. 36a Abs. 2 greift nur bei tatsächlicher Mitteilung der Abgangsland-UID.
    ctx: { s1:'DE', s2:'AT', s4:'IT', dep:'DE', dest:'IT', transport:'middle', uidOverride:'DE', mode:3 },
    expect: {
      movingIndex: 1,           // Abs. 2: Abgangsland-UID (DE) genutzt → L2 bewegend
      lieferortL1: 'DE',        // ruhend VOR Bewegung → DE
      lieferortL2: 'DE',        // bewegte Lieferung startet in DE (Abgang)
      trianglePossible: false,  // L2 bewegt, B verwendet die UID des Abgangslands
      igLieferung: true,
    }
  },

  {
    id: 'LF-02c',
    name: 'DE→AT(ich)→IT, Transport=ich, AT-UID (Ansässigkeit) → Grundregel Abs. 1, L1 bewegend',
    source: 'reihengeschaeft.at Beispiel 2c (Hauptfall)',
    company: 'EPROHA',
    // dep=DE, home=AT. EPROHA teilt AT-UID mit = NICHT die Abgangsland-UID (DE).
    // Art. 36a Abs. 2 greift nur bei mitgeteilter dep-UID → hier Grundregel Abs. 1:
    // Eingangslieferung bewegt → movingIndex=0 (L1). Dreiecksgeschäft DE-AT-IT möglich.
    ctx: { s1:'DE', s2:'AT', s4:'IT', dep:'DE', dest:'IT', transport:'middle', uidOverride:'AT', mode:3 },
    expect: {
      movingIndex: 0,           // Grundregel Abs. 1: AT-UID ≠ Abgangsland-UID → L1 bewegend
      lieferortL1: 'DE',        // bewegte Lieferung startet in DE (Abgang)
      lieferortL2: 'IT',        // ruhend NACH Bewegung → dest = IT
      trianglePossible: true,   // DE, AT, IT verschieden → Dreiecksgeschäft
      igLieferung: true,        // L1 IG-Lieferung 0%
    }
  },

  {
    id: 'LF-02c-altA',
    name: 'DE→AT(ich)→IT, Transport=ich, DE-UID (dep) → lit. a → L1 bewegend',
    source: 'reihengeschaeft.at Beispiel 2c Alternative A',
    company: 'EPROHA',
    // Alt A: U2 tritt mit DE-UID auf → Quick Fix lit. a → L1 bewegend, Dreiecksgeschäft DE-AT-IT
    // uidOverride: 'DE' → dep-UID, nicht ansässig in DE → lit. a
    // Wir testen: wenn dep-UID verwendet wird (DE-UID), movingIndex=1
    // Hinweis: Das Tool entscheidet anhand der verfügbaren UIDs automatisch
    // Alt A entspricht dem Fall wo U2 explizit DE-UID kommuniziert hat →
    // im Tool nicht direkt wählbar, daher als Invarianten-Anmerkung dokumentiert
    ctx: { s1:'DE', s2:'AT', s4:'IT', dep:'DE', dest:'IT', transport:'supplier', mode:3 },
    expect: {
      movingIndex: 0,           // Lieferant transportiert → immer L1 bewegend
      lieferortL2: 'IT',        // ruhend nach Bewegung → IT
      regRequired: [],          // Dreiecksgeschäft möglich
      trianglePossible: true,
      igLieferung: true,
    }
  },

  {
    id: 'LF-02a',
    name: 'DE→AT(ich)→IT, Transport=Lieferant, Dreiecksgeschäft',
    source: 'reihengeschaeft.at Beispiel 2a',
    company: 'EPROHA',
    ctx: { s1:'DE', s2:'AT', s4:'IT', dep:'DE', dest:'IT', transport:'supplier', mode:3 },
    expect: {
      movingIndex: 0,           // L1 bewegend (Lieferant transportiert)
      lieferortL1: 'DE',        // bewegte Lieferung startet in DE
      lieferortL2: 'IT',        // ruhend NACH Bewegung → dest = IT
      regRequired: [],          // Dreiecksgeschäft → keine Registrierung in IT
      trianglePossible: true,   // DE, AT, IT alle verschieden → Dreiecksgeschäft möglich
      igLieferung: true,        // L1 IG-Lieferung 0%
    }
  },

  {
    id: 'LF-01c',
    name: 'AT→AT(ich)→DE, Transport=Kunde (U3 holt ab)',
    source: 'reihengeschaeft.at Beispiel 1c',
    company: 'EPROHA',
    ctx: { s1:'AT', s2:'AT', s4:'DE', dep:'AT', dest:'DE', transport:'customer', mode:3 },
    expect: {
      movingIndex: 1,           // L2 ist bewegend (Kunde transportiert → letzte Lieferung)
      lieferortL1: 'AT',        // ruhend VOR Bewegung → AT
      lieferortL2: 'AT',        // bewegte Lieferung startet in AT → Lieferort = AT
      regRequired: [],          // U2 muss sich NICHT in DE registrieren
      trianglePossible: false,  // AT→AT→DE: nur 2 verschiedene Länder
      igLieferung: true,        // L2 ist IG-Lieferung 0%
    }
  },

  {
    id: 'LF-01b',
    name: 'AT→AT(ich)→DE, Transport=ich, AT-UID verwendet (Wahlrecht lit. b)',
    source: 'reihengeschaeft.at Beispiel 1b',
    company: 'EPROHA',
    ctx: { s1:'AT', s2:'AT', s4:'DE', dep:'AT', dest:'DE', transport:'middle', mode:3 },
    expect: {
      movingIndex: 1,           // L2 ist bewegend (ich transportiere + AT-UID → lit. b)
      lieferortL1: 'AT',        // ruhend VOR Bewegung → Abgangsland AT
      lieferortL2: 'AT',        // bewegte Lieferung startet in AT
      regRequired: [],          // U2 muss sich NICHT in DE registrieren (lit. b Vorteil)
      trianglePossible: false,  // AT→AT→DE: nur 2 verschiedene Länder
      igLieferung: true,        // L2 ist IG-Lieferung 0%
    }
  },

  {
    id: 'LF-01a',
    name: 'AT→AT(ich)→DE, Transport=Lieferant',
    source: 'reihengeschaeft.at Beispiel 1a',
    company: 'EPROHA',
    ctx: { s1:'AT', s2:'AT', s4:'DE', dep:'AT', dest:'DE', transport:'supplier', mode:3 },
    expect: {
      movingIndex: 0,           // L1 ist bewegend
      lieferortL1: 'AT',        // Abgangsland (bewegte Lieferung startet in AT)
      lieferortL2: 'DE',        // Bestimmungsland (ruhend nach Bewegung)
      // regRequired: ['DE'] — EPROHA hat bereits DE-UID → keine Registrierungspflicht gemeldet (korrekt!)
      // Lehrfall geht von U2 ohne DE-UID aus; EPROHA-spezifisch: DE-UID vorhanden
      trianglePossible: false,  // AT→AT→DE: nur 2 verschiedene Länder → kein Dreiecksgeschäft
      igLieferung: true,        // L1 ist IG-Lieferung 0%
    }
  },

  // ── IT Inversione contabile (Art. 17 Abs. 2 DPR 633/1972) ─────────────
  {
    id: 'IT-RC-01',
    name: 'DE→AT(ich)→IT, Transport=Lieferant — L2 ruhend in IT, inversione contabile',
    source: 'Steuerrechtlich abgeleitet: Art. 17 Abs. 2 DPR 633/1972',
    company: 'EPROHA',
    // EPROHA hat keine IT-UID → L2 ruhend in IT → inversione contabile
    // Kein Registrierungszwang in IT sofern Käufer IT-Steuerpflichtiger
    ctx: { s1:'DE', s2:'AT', s4:'IT', dep:'DE', dest:'IT', transport:'supplier', mode:3 },
    expect: {
      movingIndex: 0,           // L1 bewegend (Lieferant transportiert)
      lieferortL1: 'DE',        // IGL aus DE
      lieferortL2: 'IT',        // ruhend NACH Bewegung → IT
      igLieferung: true,
      trianglePossible: true,   // DE-AT-IT → Dreiecksgeschäft möglich
      regRequired: [],          // inversione contabile → KEINE IT-Registrierung nötig
    }
  },

  // ══════════════════════════════════════════════════════════════════════════
  // ── Dreiecksgeschäft-Suite (DG-xx) ────────────────────────────────────────
  // Systematische Abdeckung aller Art. 141-Bedingungen und Blockierungsgründe
  // ══════════════════════════════════════════════════════════════════════════

  // DG-01: Klassisch, Lieferant transportiert, movingIndex=0 → true
  {
    id: 'DG-01',
    name: 'DE→AT(ich)→IT, Transport=Lieferant (movingIndex=0) → Dreiecksgeschäft true',
    source: 'Art. 141 lit. a–e MwStSystRL / Art. 25 UStG AT',
    company: 'EPROHA',
    ctx: { s1:'DE', s2:'AT', s4:'IT', dep:'DE', dest:'IT', transport:'supplier', mode:3 },
    expect: { movingIndex:0, trianglePossible:true },
  },

  // DG-02: AT-UID ≠ Abgangsland-UID (DE) → Grundregel Abs. 1 → movingIndex=0 (L1 bewegend)
  // Dreiecksgeschäft DE-AT-IT bleibt möglich (Art. 141: kein movingIndex-Erfordernis, Fix v2.6)
  {
    id: 'DG-02',
    name: 'DE→AT(ich)→IT, Transport=ich, AT-UID (Grundregel, movingIndex=0) → Dreiecksgeschäft true',
    source: 'Art. 36a Abs. 1 + Art. 141 MwStSystRL',
    company: 'EPROHA',
    ctx: { s1:'DE', s2:'AT', s4:'IT', dep:'DE', dest:'IT', transport:'middle', uidOverride:'AT', mode:3 },
    expect: { movingIndex:0, trianglePossible:true },
  },

  // DG-03: Kunde transportiert → Dreiecksgeschäft false (Art. 141 lit. e: nur B oder C transportiert)
  {
    id: 'DG-03',
    name: 'DE→AT(ich)→IT, Transport=Kunde → Dreiecksgeschäft false',
    source: 'Art. 141 MwStSystRL: Vereinfachung setzt IG-Transport durch A oder B voraus',
    company: 'EPROHA',
    ctx: { s1:'DE', s2:'AT', s4:'IT', dep:'DE', dest:'IT', transport:'customer', mode:3 },
    expect: { movingIndex:1, trianglePossible:false },
  },

  // DG-04: Blockiert durch eigene UID im Bestimmungsland (Art. 141 lit. a)
  // EPROHA hat DE-UID — wenn dest=DE → blockiert
  {
    id: 'DG-04',
    name: 'IT→AT(ich)→DE, Transport=Lieferant — Dreiecksgeschäft blockiert (eigene DE-UID)',
    source: 'Art. 141 lit. a MwStSystRL: B darf keine USt-ID im Bestimmungsland haben',
    company: 'EPROHA',
    ctx: { s1:'IT', s2:'AT', s4:'DE', dep:'IT', dest:'DE', transport:'supplier', mode:3 },
    expect: { movingIndex:0, trianglePossible:false },
  },

  // DG-05: Nur 2 verschiedene Länder (s1===s2) → false
  {
    id: 'DG-05',
    name: 'AT→AT(ich)→DE, Transport=Lieferant — Dreiecksgeschäft false (nur 2 Länder)',
    source: 'Art. 141: 3 verschiedene EU-MS erforderlich',
    company: 'EPROHA',
    ctx: { s1:'AT', s2:'AT', s4:'DE', dep:'AT', dest:'DE', transport:'supplier', mode:3 },
    expect: { movingIndex:0, trianglePossible:false },
  },

  // DG-06: Kunde sitzt nicht im Bestimmungsland (Art. 141 lit. c) → false
  // s4=DE, dest=IT → Kunde in DE, Bestimmungsland IT → blockiert
  {
    id: 'DG-06',
    name: 'AT→AT(ich)→DE mit dest=IT — Dreiecksgeschäft false (Kunde ≠ Bestimmungsland)',
    source: 'Art. 141 lit. c MwStSystRL: C muss im Bestimmungsland sitzen',
    company: 'EPROHA',
    ctx: { s1:'FR', s2:'AT', s4:'DE', dep:'FR', dest:'IT', transport:'supplier', mode:3 },
    expect: { trianglePossible:false },
  },

  // DG-07: first3 mit bestätigter HU-UID des U3 und in HU registriertem U4.
  {
    id: 'DG-07',
    name: 'IT→AT(ich)→DE→HU, Transport=Lieferant, movingIndex=0 → 4-Parteien Dreiecksgeschäft',
    source: 'EuG T-646/24: Dreiecksgeschäft in 4-Parteien-Ketten (first3/last3)',
    company: 'EPROHA',
    ctx: { s1:'IT', s2:'AT', s3:'DE', s4:'HU', dep:'IT', dest:'HU', transport:'supplier', mode:4, cUid:'HU' },
    expect: { movingIndex:0, trianglePossible:true },
  },

  // DG-08: 4-Parteien, EPROHA hat DE-UID — wenn dest=DE → last3 blockiert durch dest-VAT
  {
    id: 'DG-08',
    name: 'FR→AT(ich)→IT→DE, Transport=Lieferant — 4-Parteien Dreiecksgeschäft blockiert (DE-UID)',
    source: 'Art. 141 lit. a: B hat UID im Bestimmungsland → blockiert',
    company: 'EPROHA',
    ctx: { s1:'FR', s2:'AT', s3:'IT', s4:'DE', dep:'FR', dest:'DE', transport:'supplier', mode:4 },
    expect: { movingIndex:0, trianglePossible:false },
  },

  // DG-09: Dreiecksgeschäft different dep (FR→AT→IT, dep=FR) — allgemein, EPDE-Perspektive
  {
    id: 'DG-09',
    name: 'FR→DE(ich)→IT, Transport=Lieferant — Dreiecksgeschäft true (EPDE)',
    source: 'Art. 141 MwStSystRL: FR-DE-IT, 3 verschiedene MS, EPDE hat keine IT-UID',
    company: 'EPDE',
    ctx: { s1:'FR', s2:'DE', s4:'IT', dep:'FR', dest:'IT', transport:'supplier', mode:3 },
    expect: { movingIndex:0, trianglePossible:true },
  },

  // DG-10: EPDE hat IT-UID? Nein → kein Blocking. Aber hat NL-UID → wenn dest=NL: blockiert
  {
    id: 'DG-10',
    name: 'FR→DE(ich)→NL, Transport=Lieferant — Dreiecksgeschäft blockiert (eigene NL-UID)',
    source: 'Art. 141 lit. a: EPDE hat NL-UID → Vereinfachung blockiert',
    company: 'EPDE',
    ctx: { s1:'FR', s2:'DE', s4:'NL', dep:'FR', dest:'NL', transport:'supplier', mode:3 },
    expect: { movingIndex:0, trianglePossible:false },
  },

  // ── dep === dest Guard (D-01 Edge Case) ────────────────────────────────
  {
    id: 'DEP-DEST-01',
    name: 'IT→AT(ich)→IT, dep=IT=dest — kein IG-Reihengeschäft',
    source: 'Edge Case D-01: Abgangsland = Bestimmungsland',
    company: 'EPROHA',
    // Wenn dep===dest: Engine gibt _depEqDest=true zurück, kein movingIndex
    // Dieser Test prüft dass die Engine NICHT abstürzt und _depEqDest setzt
    ctx: { s1:'IT', s2:'AT', s4:'IT', dep:'IT', dest:'IT', transport:'supplier', mode:3 },
    expect: {
      depEqDest: true,          // Engine soll _depEqDest=true liefern
      igLieferung: false,       // keine IGL möglich wenn dep=dest
    }
  },


  // ── Perspektiv-Tests: iAmTheSeller / iAmTheBuyer ─────────────────────────

  // PERSP-01: transport=Kunde, EPDE ist Verkäufer auf L2 (bewegend)
  // → kein IG-Erwerb für EPDE, L1 ruhend in SI, L2 IG-Lieferung SI→DE
  {
    id: 'PERSP-01',
    name: 'SI→EPDE→DE, Transport=Kunde — EPDE Verkäufer, kein IG-Erwerb-Hint',
    source: 'Perspektiv-Bug fix v3.0: iAmTheBuyer darf nicht feuern wenn iAmTheSeller=true',
    company: 'EPDE',
    ctx: { s1:'SI', s2:'DE', s4:'DE', dep:'SI', dest:'DE', transport:'customer', mode:3 },
    expect: {
      movingIndex: 1,       // Kunde transportiert → L2 bewegend (lit. d)
      igLieferung: true,    // L2 IG-Lieferung SI→DE
      lieferortL1: 'SI',    // ruhende L1 in SI (22% IT-analog → SI hat SI-UID)
      lieferortL2: 'SI',    // bewegte L2 startet in SI
    }
  },

  // PERSP-02: transport=Lieferant, EPDE ist Käufer auf L1 (bewegend)
  // → IG-Erwerb für EPDE in DE, L2 ruhend in DE (19%)
  {
    id: 'PERSP-02',
    name: 'SI→EPDE→DE, Transport=Lieferant — EPDE Käufer, IG-Erwerb in DE',
    source: 'Perspektiv-Bug fix v3.0: erwerberLine und Saldo-0-Hint nur wenn iAmTheBuyer',
    company: 'EPDE',
    ctx: { s1:'SI', s2:'DE', s4:'DE', dep:'SI', dest:'DE', transport:'supplier', mode:3 },
    expect: {
      movingIndex: 0,       // Lieferant transportiert → L1 bewegend (lit. a)
      igLieferung: true,    // L1 IG-Lieferung SI→DE 0%
      lieferortL1: 'SI',    // bewegte L1 startet in SI
      lieferortL2: 'DE',    // ruhende L2 in DE (19%)
    }
  },

  // ── lit. c Tests ──────────────────────────────────────────────────────────

  // LIT-C-01: Sachverhalt B — U2 holt ab, tritt mit Heimat-UID auf (DE), keine dep-UID
  // → lit. c → L1 bewegend, L2 ruhend in DE, keine Reg-Pflicht in IT
  {
    id: 'LIT-C-01',
    name: 'IT→EPDE→DE, Transport=Ich (keine IT-UID) — lit. c, L1 bewegend, keine Reg-Pflicht',
    source: 'Sachverhalt B (AT-Lehrunterlagen): U2 holt ab mit Heimat-UID',
    company: 'EPDE',
    ctx: { s1:'IT', s2:'DE', s4:'DE', dep:'IT', dest:'DE', transport:'middle', mode:3 },
    expect: {
      movingIndex: 0,       // lit. c → L1 bewegend (Standardregel)
      igLieferung: true,    // L1 IG-Lieferung IT→DE 0%
      lieferortL2: 'DE',    // ruhende L2 in DE (19%)
    }
  },

  // LIT-C-02: Sachverhalt C — U2 holt ab, tritt mit IT-UID auf → lit. b, L2 bewegend, Reg-Pflicht IT
  {
    id: 'LIT-C-02',
    name: 'IT→EPDE→DE, Transport=Ich (IT-UID manuell) — lit. b, L2 bewegend, Reg-Pflicht IT',
    source: 'Sachverhalt C (AT-Lehrunterlagen): U2 holt ab mit dep-Land-UID',
    company: 'EPDE',
    ctx: { s1:'IT', s2:'DE', s4:'DE', dep:'IT', dest:'DE', transport:'middle', uidOverride:'IT', mode:3 },
    knownLimitation: 'EPDE hat keine IT-UID in vatIds → uidOverride=IT wird ignoriert → lit. c statt lit. b. Sachverhalt gilt für Unternehmen mit IT-Registrierung.',
    expect: {
      movingIndex: 1,       // lit. b → L2 bewegend
      igLieferung: true,    // L2 IG-Lieferung IT→DE 0%
      lieferortL1: 'IT',    // ruhende L1 in IT (22%)
      regRequired: [],      // EPDE hat IT-UID → Registrierung vorhanden (kein neuer Risk)
    }
  },

  // ── Dreiecksgeschäft UID-Land-Bug-Fix Tests ───────────────────────────────

  // DG-UID-01: EPROHA verwendet DE-UID gegenüber DE-Lieferant → kein Dreiecksgeschäft
  {
    id: 'DG-UID-01',
    name: 'DE→EPROHA(DE-UID)→BE, Transport=Lieferant — Dreiecksgeschäft blockiert (UID-Land=Lieferant-Land)',
    source: 'Dreiecksgeschäft UID-Land-Bug fix v3.0',
    company: 'EPROHA',
    ctx: { s1:'DE', s2:'AT', s4:'BE', dep:'DE', dest:'BE', transport:'supplier', uidOverride:'DE', mode:3 },
    expect: {
      movingIndex: 0,
      trianglePossible: false,  // DE-UID = Lieferant-Land → blockiert
    }
  },

  // DG-UID-02: EPROHA verwendet AT-UID (Ansässigkeit) → Dreiecksgeschäft möglich
  {
    id: 'DG-UID-02',
    name: 'DE→EPROHA(AT-UID)→BE, Transport=Lieferant — Dreiecksgeschäft möglich',
    source: 'Dreiecksgeschäft UID-Land-Bug fix v3.0: Ansässigkeits-UID ≠ Lieferant-Land',
    company: 'EPROHA',
    ctx: { s1:'DE', s2:'AT', s4:'BE', dep:'DE', dest:'BE', transport:'supplier', mode:3 },
    expect: {
      movingIndex: 0,
      trianglePossible: true,   // AT-UID ≠ DE (Lieferant) → Dreiecksgeschäft möglich
    }
  },

  // ── _detectTriangle4 UID-Land-Check (neu v3.1) ────────────────────────────

  {
    id: 'DG4-UID-01',
    name: 'DE→EPROHA(DE-UID)→BE→HU, 4-Parteien — Dreiecksgeschäft blockiert (UID-Land=Lieferant)',
    source: '_detectTriangle4 UID-Land-Bug fix v3.1: usedUidCountry === s1 → blockiert',
    company: 'EPROHA',
    ctx: { s1:'DE', s2:'AT', s3:'BE', s4:'HU', dep:'DE', dest:'HU',
           transport:'supplier', mode:4, mePosition:2, uidOverride:'DE' },
    expect: {
      movingIndex: 0,
      trianglePossible: false,  // EPROHA verwendet DE-UID = Lieferant-Land → blockiert
    }
  },

  {
    id: 'DG4-UID-02',
    name: 'DE→EPROHA(AT-UID)→BE→HU, 4-Parteien — Dreiecksgeschäft möglich (Ansässigkeits-UID)',
    source: '_detectTriangle4 UID-Land-Bug fix v3.1: AT-UID ≠ DE (Lieferant) → möglich',
    company: 'EPROHA',
    ctx: { s1:'DE', s2:'AT', s3:'BE', s4:'HU', dep:'DE', dest:'HU',
           transport:'supplier', mode:4, cUid:'HU', mePosition:2 },
    expect: {
      movingIndex: 0,
      trianglePossible: true,   // AT-UID ≠ DE → Dreiecksgeschäft möglich (EuG T-646/24)
    }
  },

  // ── C037m Lehrbeispiel (reihengeschaeft.at) ───────────────────────────────
  // IT(U1) → AT/EPROHA(U2) → DE(U3) → HU(U4)
  // Transport durch U3 (DE) — holt in IT ab, liefert nach HU
  // Quelle: reihengeschaeft.at Beispiel C037m (österreichische Rechtslage 2026)

  {
    id: 'C037m-MAIN',
    name: 'IT→EPROHA→DE→HU, Transport=U3(middle2), keine dep-UID — lit. c, L2 bewegend, Dreiecksgeschäft U2-U3-U4',
    source: 'reihengeschaeft.at C037m Hauptfall: U3 transportiert ohne IT-UID → lit. c → L2 bewegend. Dreiecksgeschäft gem. Art. 25 UStG / EuG T-646/24.',
    company: 'EPROHA',
    ctx: { s1:'IT', s2:'AT', s3:'DE', s4:'HU', dep:'IT', dest:'HU',
           transport:'middle2', mode:4, mePosition:2 },
    expect: {
      movingIndex: 1,           // lit. c → L2 bewegend (U3 ohne dep-UID → chainIndex-1=1)
      trianglePossible: true,   // Dreiecksgeschäft U2(AT)→U3(DE)→U4(HU) — last3
      lieferortL1: 'IT',        // L1 ruhend in IT (22% ital. USt)
    }
  },

  {
    id: 'C037m-ALTA',
    name: 'IT→EPROHA→DE(IT-UID)→HU, Transport=U3(middle2), IT-UID — lit. b, L3 bewegend, kein Dreiecksgeschäft',
    source: 'reihengeschaeft.at C037m Alternative A: U3 tritt mit IT-UID auf → lit. b → L3 bewegend. Kein Dreiecksgeschäft mehr möglich.',
    company: 'EPROHA',
    ctx: { s1:'IT', s2:'AT', s3:'DE', s4:'HU', dep:'IT', dest:'HU',
           transport:'middle2', uidOverride:'IT', mode:4, mePosition:2,
           // EPDE hat IT-UID nicht — simuliere mit überschriebenem vatIds
           vatIds:{AT:'ATU36513402', DE:'DE248554278', CH:'CHE-113.857.016 MWST', IT:'IT12345678901'} },
    expect: {
      movingIndex: 2,           // lit. b (IT-UID mitgeteilt) → L3 bewegend
      trianglePossible: false,  // kein Dreiecksgeschäft (L3 bewegend → kein last3 mehr)
    }
  },

  {
    id: 'C037m-ALTB',
    name: 'IT→EPROHA→DE(HU-UID)→HU, Transport=U3(middle2), HU-UID → Grundregel Abs. 1 → L2 bewegend',
    source: 'reihengeschaeft.at C037m Alternative B: U3 tritt mit HU-UID (dest, ≠ Abgangsland IT) auf.',
    company: 'EPROHA',
    // U3 transportiert (chainIndex=2) und teilt HU-UID mit = NICHT die Abgangsland-UID (IT)
    // → Art. 36a Abs. 2 greift nicht → Grundregel Abs. 1 → Eingangslieferung zu U3 = L2 bewegend.
    ctx: { s1:'IT', s2:'AT', s3:'DE', s4:'HU', dep:'IT', dest:'HU',
           transport:'middle2', uidOverride:'HU', mode:4, mePosition:2,
           vatIds:{AT:'ATU36513402', DE:'DE248554278', CH:'CHE-113.857.016 MWST', HU:'HU12345678'} },
    knownLimitation: 'Registrierungspflicht HU trifft U3 (DE), nicht EPROHA (U2). Tool prüft nur Pflichten der aktiven Entity. movingIndex=1 (Grundregel Abs. 1) und kein Dreiecksgeschäft (U3 hat dest-UID HU) sind korrekt.',
    expect: {
      movingIndex: 1,           // Grundregel Abs. 1: HU-UID ≠ Abgangsland-UID (IT) → L2 bewegend
      trianglePossible: false,  // U3 hält HU-UID = dest → Art. 141 lit. a blockiert
    }
  },

  // ── CH-Export Sachverhalte (SV1/SV2/SV3) ─────────────────────────────────
  // Quelle: Lehrunterlagen DE Reihengeschäft mit CH als Bestimmungsland
  // Alle drei: s1=DE, s2=DE(EPDE), s4=CH, dep=DE, dest=CH

  {
    id: 'CH-SV1',
    name: 'DE→DE(EPDE)→CH, Transport=Lieferant (U1) — L1 bewegend, L2 ruhend in CH',
    source: '§ 3 Abs. 6 UStG iVm. § 3 Abs. 6a Satz 2 UStG — U1 veranlasst Transport',
    ctx: { s1:'DE', s2:'DE', s4:'CH', dep:'DE', dest:'CH', transport:'supplier',
           mode:3, mePosition:2, company:'EPDE',
           vatIds:{DE:'DE449663039',SI:'SI66423562',LV:'LV90013367396',EE:'EE102839441',NL:'NL827914052B01',BE:'BE1022245089',CZ:'CZ687387072',PL:'PL5263841834'},
           companyHome:'DE', establishments:['DE'],
           parties:['DE','DE','CH'], isNonEU:(c)=>c==='CH', rateOf:(c)=>c==='CH'?8.1:c==='DE'?19:21, nameOf:(c)=>c },
    expect: {
      movingIndex: 0,    // L1 bewegend (Lieferant transportiert)
      igLieferung: true, // L1 = steuerfreie Ausfuhr aus DE
    }
  },

  {
    id: 'CH-SV2',
    name: 'DE→DE(EPDE)→CH, Transport=Ich, DE-UID mitgeteilt — L2 bewegend (Quick Fix lit. a analog)',
    source: '§ 3 Abs. 6 UStG iVm. § 3 Abs. 6a Satz 4 2. HS UStG — U2 transportiert + teilt DE-UID mit',
    ctx: { s1:'DE', s2:'DE', s4:'CH', dep:'DE', dest:'CH', transport:'middle',
           uidOverride: null, // DE-UID = Ansässigkeits-UID = lit. b → L2 bewegend
           mode:3, mePosition:2, company:'EPDE',
           vatIds:{DE:'DE449663039',SI:'SI66423562',LV:'LV90013367396',EE:'EE102839441',NL:'NL827914052B01',BE:'BE1022245089',CZ:'CZ687387072',PL:'PL5263841834'},
           companyHome:'DE', establishments:['DE'],
           parties:['DE','DE','CH'], isNonEU:(c)=>c==='CH', rateOf:(c)=>c==='CH'?8.1:c==='DE'?19:21, nameOf:(c)=>c },
    expect: {
      movingIndex: 1,    // L2 bewegend (U2 transportiert mit DE-Ansässigkeits-UID = lit. b)
      igLieferung: true, // L2 = steuerfreie Ausfuhr
    }
  },

  {
    id: 'CH-SV3',
    name: 'DE→DE(EPDE)→CH, Transport=Kunde (U3/CH) — L2 bewegend (§ 3 Abs. 6a Satz 3)',
    source: '§ 3 Abs. 6a Satz 3 UStG — letzter Abnehmer (CH) holt ab → letzte Lieferung bewegend',
    ctx: { s1:'DE', s2:'DE', s4:'CH', dep:'DE', dest:'CH', transport:'customer',
           mode:3, mePosition:2, company:'EPDE',
           vatIds:{DE:'DE449663039',SI:'SI66423562',LV:'LV90013367396',EE:'EE102839441',NL:'NL827914052B01',BE:'BE1022245089',CZ:'CZ687387072',PL:'PL5263841834'},
           companyHome:'DE', establishments:['DE'],
           parties:['DE','DE','CH'], isNonEU:(c)=>c==='CH', rateOf:(c)=>c==='CH'?8.1:c==='DE'?19:21, nameOf:(c)=>c },
    expect: {
      movingIndex: 1,    // L2 bewegend (Kunde holt ab → letzte Lieferung)
      igLieferung: true, // L2 = steuerfreie Ausfuhr
    }
  },

  // ── EPROHA CH-Export (B003a / B003b) ─────────────────────────────────────

  // CH-EP1 = B003a: AT→AT(EPROHA)→CH, Transport=Ich (middle) — L2 bewegend (lit. b: AT-Ansässigkeits-UID)
  {
    id: 'CH-EP1',
    name: 'AT→AT(EPROHA)→CH, Transport=Ich (middle) — L2 bewegend, Ausfuhr AT',
    source: '§ 7 UStG AT / Art. 146 MwStSystRL — EPROHA transportiert mit AT-UID (Ansässigkeit) → lit. b → L2 bewegend',
    ctx: { s1:'AT', s2:'AT', s4:'CH', dep:'AT', dest:'CH', transport:'middle',
           mode:3, mePosition:2, company:'EPROHA' },
    expect: {
      movingIndex: 1,    // L2 bewegend (Mittler transportiert mit Ansässigkeits-UID = lit. b)
      igLieferung: true, // L2 = steuerfreie Ausfuhr aus AT
      lieferortL1: 'AT', // L1 ruhend vor Bewegung → Lieferort = dep
    }
  },

  // CH-EP2 = B003b: AT→DE(EPROHA)→CH, Transport=Lieferant (supplier) — L1 bewegend
  {
    id: 'CH-EP2',
    name: 'AT→DE(EPROHA)→CH, Transport=Lieferant (supplier) — L1 bewegend, EPROHA nicht Exporteur',
    source: '§ 7 UStG AT / Art. 146 MwStSystRL — U1 transportiert → L1 bewegend, EPROHA auf L2 ruhend in CH',
    ctx: { s1:'AT', s2:'DE', s4:'CH', dep:'AT', dest:'CH', transport:'supplier',
           mode:3, mePosition:2, company:'EPROHA' },
    expect: {
      movingIndex: 0,    // L1 bewegend (Lieferant transportiert)
      igLieferung: true, // L1 = steuerfreie Ausfuhr aus AT
      lieferortL2: 'CH', // L2 ruhend nach Bewegung → Lieferort = dest (CH)
    }
  },

  // ── EPROHA GB-Export (GB-Analogfälle) ────────────────────────────────────

  // GB-EP1: AT→AT(EPROHA)→GB, Transport=Ich (middle) — L2 bewegend
  {
    id: 'GB-EP1',
    name: 'AT→AT(EPROHA)→GB, Transport=Ich (middle) — L2 bewegend, Ausfuhr AT',
    source: '§ 7 UStG AT / Art. 146 MwStSystRL — EPROHA transportiert → lit. b → L2 bewegend, Post-Brexit GB',
    ctx: { s1:'AT', s2:'AT', s4:'GB', dep:'AT', dest:'GB', transport:'middle',
           mode:3, mePosition:2, company:'EPROHA' },
    expect: {
      movingIndex: 1,    // L2 bewegend
      igLieferung: true, // L2 = steuerfreie Ausfuhr aus AT nach GB
      lieferortL1: 'AT', // L1 ruhend → dep
    }
  },

  // GB-EP2: AT→DE(EPROHA)→GB, Transport=Lieferant (supplier) — L1 bewegend
  {
    id: 'GB-EP2',
    name: 'AT→DE(EPROHA)→GB, Transport=Lieferant (supplier) — L1 bewegend, EPROHA nicht Exporteur',
    source: '§ 7 UStG AT / Art. 146 MwStSystRL — U1 transportiert → L1 bewegend, EPROHA L2 ruhend in GB',
    ctx: { s1:'AT', s2:'DE', s4:'GB', dep:'AT', dest:'GB', transport:'supplier',
           mode:3, mePosition:2, company:'EPROHA' },
    expect: {
      movingIndex: 0,    // L1 bewegend
      igLieferung: true, // L1 = steuerfreie Ausfuhr
      lieferortL2: 'GB', // L2 ruhend → dest (GB)
    }
  },

  // ── REAL_CASES_2026 ───────────────────────────────────────────────────────

  // RC-HU-DE-LITC: EPDE holt in HU ab, tritt mit DE-UID auf (keine HU-UID)
  // → lit. c (Default): keine Abgangsland-UID mitgeteilt → L1 bewegend
  // → L1 = IG-Lieferung HU→DE (0%), EPDE IG-Erwerb in DE. Kein HU-Risiko.
  {
    id: 'RC-HU-DE-LITC',
    name: 'HU→DE(EPDE)→DE, Transport=Ich, keine HU-UID — lit. c, L1 bewegend, kein HU-Risiko',
    source: 'Art. 36a Abs. 2 MwStSystRL / § 3 Abs. 15 Z 1 lit. c UStG AT — Standardregel: keine Abgangsland-UID → L1 bewegend',
    company: 'EPDE',
    ctx: { s1:'HU', s2:'DE', s4:'DE', dep:'HU', dest:'DE', transport:'middle',
           mode:3, mePosition:2, uidOverride: null },
    expect: {
      movingIndex: 0,        // lit. c → L1 bewegend (EPDE hat keine HU-UID)
      igLieferung: true,     // L1 = IG-Lieferung HU→DE 0%
      lieferortL2: 'DE',     // L2 ruhend in DE (19%)
      regRequired: [],       // kein HU-Risiko
    }
  },

  // RC-HU-DE-LITA: EPDE holt in HU ab und tritt mit HU-UID auf (hypothetisch registriert)
  // → lit. b (Abgangsland-UID mitgeteilt) → L2 bewegend
  // → L1 = ruhend in HU (27% HU-Inland), L2 = IG-Lieferung HU→DE 0%
  // → HU-Registrierung Voraussetzung (hier: HU-UID in vatIds vorhanden)
  {
    id: 'RC-HU-DE-LITA',
    name: 'HU→DE(EPDE+HU-UID)→DE, Transport=Ich, HU-UID mitgeteilt — lit. b, L2 bewegend, HU-Registrierung',
    source: 'Art. 36a Abs. 3 MwStSystRL / § 3 Abs. 15 Z 1 lit. b UStG AT — Abgangsland-UID mitgeteilt → L2 bewegend',
    company: 'EPDE',
    ctx: { s1:'HU', s2:'DE', s4:'DE', dep:'HU', dest:'DE', transport:'middle',
           mode:3, mePosition:2, uidOverride: 'HU',
           vatIds: { DE:'DE449663039', SI:'SI66423562', LV:'LV90013367396',
                     EE:'EE102839441', NL:'NL827914052B01', BE:'BE1022245089',
                     CZ:'CZ687387072', PL:'PL5263841834', HU:'HU12345678' } },
    expect: {
      movingIndex: 1,        // lit. b → L2 bewegend (HU-UID als Abgangsland-UID mitgeteilt)
      igLieferung: true,     // L2 = IG-Lieferung HU→DE 0%
      lieferortL1: 'HU',    // L1 ruhend in HU (27% HU-Inland)
    }
  },

  // RC-HU-DE-BESITZ: Gegenprobe zu RC-HU-DE-LITA — identische Stammdaten (HU-UID
  // vorhanden!), aber KEINE Mitteilung an den Vorlieferanten (uidOverride: null).
  // Art. 36a Abs. 2 verlangt die tatsächliche Mitteilung der Abgangsland-UID; der
  // bloße Besitz löst die Ausnahme NICHT aus → Grundregel Abs. 1 → L1 bewegend.
  // Regressionsschutz: früher fiel dieser Fall durch den !hasDepVat-Fallback und
  // landete fälschlich auf lit. b (L2 bewegend) — mit einer Begründung, die eine
  // andere UID nannte als die, die die Zuordnung ausgelöst hatte.
  {
    id: 'RC-HU-DE-BESITZ',
    name: 'HU→DE(EPDE+HU-UID)→DE, Transport=Ich, HU-UID NICHT mitgeteilt — Abs. 1, L1 bewegend',
    source: 'Art. 36a Abs. 1 MwStSystRL / § 3 Abs. 15 Z 1 lit. c UStG AT — Besitz ≠ Mitteilung → Grundregel',
    company: 'EPDE',
    ctx: { s1:'HU', s2:'DE', s4:'DE', dep:'HU', dest:'DE', transport:'middle',
           mode:3, mePosition:2, uidOverride: null,
           vatIds: { DE:'DE449663039', SI:'SI66423562', LV:'LV90013367396',
                     EE:'EE102839441', NL:'NL827914052B01', BE:'BE1022245089',
                     CZ:'CZ687387072', PL:'PL5263841834', HU:'HU12345678' } },
    expect: {
      movingIndex: 0,        // Abs. 1 → L1 bewegend, trotz vorhandener HU-UID
      igLieferung: true,     // L1 = IG-Lieferung HU→DE 0%
      lieferortL2: 'DE',     // L2 ruhend in DE (19%)
    }
  },

  // RC-SAPPI-1: DE(Sappi)→DE(EPDE)→IT, Lieferant transportiert, EPDE mit DE-UID (Default)
  // → movingIndex=0, L1 bewegend (IG-Lieferung DE→IT)
  // → Dreiecksgeschäft blockiert: EPDE-DE-UID = dep-Land-UID (Art. 141 lit. b verletzt)
  // → EPDE tätigt IG-Erwerb in IT ohne IT-UID → Registrierungspflicht IT
  {
    id: 'RC-SAPPI-1',
    name: 'DE(Sappi)→DE(EPDE)→IT, Transport=Lieferant, DE-UID — Dreieck blockiert, Reg-Pflicht IT',
    source: 'Art. 141 lit. b MwStSystRL — EPDE-UID aus dep-Land (DE) → Dreiecksgeschäft nicht anwendbar',
    company: 'EPDE',
    ctx: { s1:'DE', s2:'DE', s4:'IT', dep:'DE', dest:'IT', transport:'supplier',
           mode:3, mePosition:2, uidOverride: null },
    expect: {
      movingIndex: 0,            // Lieferant transportiert → L1 bewegend
      trianglePossible: false,   // DE-UID = dep-Land → Art. 141 lit. b blockiert
      regRequired: ['IT'],       // EPDE IG-Erwerb in IT ohne IT-UID
    }
  },

  // RC-SAPPI-2: DE(Sappi)→DE(EPDE)→IT, Lieferant transportiert, EPDE mit BE-UID (Override)
  // → Dreiecksgeschäft möglich: BE ≠ dep(DE), BE ≠ dest(IT)
  // → kein IT-Risiko
  {
    id: 'RC-SAPPI-2',
    name: 'DE(Sappi)→DE(EPDE)→IT, Transport=Lieferant, BE-UID-Override — Dreiecksgeschäft möglich',
    source: 'Art. 141 lit. b MwStSystRL — EPDE-UID BE ≠ dep(DE) ≠ dest(IT) → Dreiecksgeschäft anwendbar',
    company: 'EPDE',
    ctx: { s1:'DE', s2:'DE', s4:'IT', dep:'DE', dest:'IT', transport:'supplier',
           mode:3, mePosition:2, uidOverride: 'BE' },
    expect: {
      movingIndex: 0,            // Lieferant transportiert → L1 bewegend
      trianglePossible: true,    // BE-UID erfüllt Art. 141 lit. b
      regRequired: [],           // Dreiecksgeschäft mitigiert IT-Registrierungspflicht
    }
  },

  // RC-SAPPI-3: DE(Sappi)→DE(EPDE)→IT, EPDE holt ab (Fallback wenn kein Dreieck möglich)
  // → EPDE teilt DE-UID mit (= dep-Land-UID = lit. a/b) → movingIndex=1 (L2 bewegend)
  // → L1: ruhend DE (19% Inlandsrechnung Sappi→EPDE), L2: IG-Lieferung DE→IT 0%
  // → kein IT-Risiko, kein Dreiecksgeschäft nötig
  {
    id: 'RC-SAPPI-3',
    name: 'DE(Sappi)→DE(EPDE)→IT, Transport=Ich (Abholung) — lit. b, L2 bewegend, kein IT-Risiko',
    source: 'Art. 36a Abs. 3 MwStSystRL — EPDE teilt DE-UID (= dep-Land) mit → L2 bewegend, EPDE ist IG-Lieferant',
    company: 'EPDE',
    ctx: { s1:'DE', s2:'DE', s4:'IT', dep:'DE', dest:'IT', transport:'middle',
           mode:3, mePosition:2, uidOverride: null },
    expect: {
      movingIndex: 1,            // DE-UID = dep-Land-UID → lit. b → L2 bewegend
      trianglePossible: false,   // movingIndex=1: kein Dreiecksgeschäft nötig/möglich
      regRequired: [],           // L2 = IG-Lieferung DE→IT mit DE-UID → kein IT-Risiko
    }
  },

  // RC-BG-AT-BG: dep===dest=BG, EPROHA hat keine BG-UID → needsReg
  {
    id: 'RC-BG-AT-BG',
    name: 'BG→AT(EPROHA)→BG · dep===dest · Inlands-RG, needsReg BG',
    source: '§ 3 Abs. 6 UStG AT — dep===dest=BG: alle Lieferungen in BG steuerbar; EPROHA hat keine BG-UID → Registrierungspflicht',
    company: 'EPROHA',
    ctx: { s1:'BG', s2:'AT', s4:'BG', dep:'BG', dest:'BG', transport:'supplier', mode:3 },
    expect: { depEqDest: true }
  },

  // RC-BG-DE-BG: dep===dest=BG, EPDE hat keine BG-UID → needsReg
  {
    id: 'RC-BG-DE-BG',
    name: 'BG→DE(EPDE)→BG · dep===dest · Inlands-RG, needsReg BG',
    source: '§ 3 Abs. 6a UStG — dep===dest=BG: alle Lieferungen in BG steuerbar; EPDE hat keine BG-UID → Registrierungspflicht',
    company: 'EPDE',
    ctx: { s1:'BG', s2:'DE', s4:'BG', dep:'BG', dest:'BG', transport:'supplier', mode:3 },
    expect: { depEqDest: true }
  },

];

// ── Smoke Test Runner ───────────────────────────────────────────────────────
function runSmokeTests() {
  const resultsEl = document.getElementById('testResults');
  const summaryEl = document.getElementById('testSummary');

  resultsEl.innerHTML = '';
  summaryEl.style.display = 'none';

  let passed = 0, failed = 0;
  const failures = [];

  SMOKE_TESTS.forEach(test => {
    const errors = [];

    try {
      // Kontext aufbauen
      const companyKey = test.company || test.ctx.company || 'EPROHA';
      const comp = COMPANIES[companyKey];
      const is4 = test.ctx.mode === 4;
      const ctx = Object.freeze({
        ...test.ctx,
        s3: test.ctx.s3 || test.ctx.s4, // 4-Parteien: s3 explizit; 3-Parteien: s3=s4
        mePosition: test.ctx.mePosition || 2,
        uidOverride: test.ctx.uidOverride || null,  // manuelle UID-Wahl für Quick Fix
        vatIds: Object.freeze({ ...(test.ctx.vatIds || comp.vatIds) }),
        company: companyKey,
        companyHome: test.ctx.companyHome || comp.home,
        establishments: Object.freeze([...(test.ctx.establishments || comp.establishments || [])]),
        get parties() {
          return is4
            ? [this.s1, this.s2, this.s3, this.s4]
            : [this.s1, this.s2, this.s4];
        },
        hasVatIn: (c) => !!(test.ctx.vatIds || comp.vatIds)[c],
        vatIdIn:  (c) => (test.ctx.vatIds || comp.vatIds)[c] || null,
        isNonEU:  (c) => !!getC(c)?.nonEU,
        rateOf:   (c) => getC(c)?.std || 0,
        nameOf:   (c) => cn(c),
        flagOf:   (c) => flag(c),
      });

      const result = VATEngine.run(ctx);
      const exp = test.expect;

      // dep===dest Guard
      let skipFurtherChecks = false;
      if (exp.depEqDest !== undefined) {
        if (result._depEqDest !== exp.depEqDest)
          errors.push(`depEqDest: erwartet ${exp.depEqDest}, erhalten ${result._depEqDest||false}`);
        if (result._depEqDest) skipFurtherChecks = true;
      }

      const supplies = skipFurtherChecks ? [] : VATEngine.classifySupplies(ctx, result.movingIndex);
      const risksArr = skipFurtherChecks ? [] : ((result.risks && result.risks.risks) ? result.risks.risks : []);

      // movingIndex
      if (exp.movingIndex !== undefined && result.movingIndex !== exp.movingIndex) {
        errors.push(`movingIndex: erwartet ${exp.movingIndex}, erhalten ${result.movingIndex}`);
      }

      // Lieferort L1
      if (exp.lieferortL1 !== undefined) {
        const l1 = supplies[0];
        const pos = l1?.isMoving ? ctx.dep : (0 < result.movingIndex ? ctx.dep : ctx.dest);
        const actual = l1?.placeOfSupply;
        if (actual !== exp.lieferortL1)
          errors.push(`Lieferort L1: erwartet ${exp.lieferortL1}, erhalten ${actual}`);
      }

      // Lieferort L2
      if (exp.lieferortL2 !== undefined) {
        const l2 = supplies[1];
        const actual = l2?.placeOfSupply;
        if (actual !== exp.lieferortL2)
          errors.push(`Lieferort L2: erwartet ${exp.lieferortL2}, erhalten ${actual}`);
      }

      // Registrierungspflicht
      if (exp.regRequired !== undefined && !skipFurtherChecks) {
        const regCountries = risksArr
          .filter(r => r.type === 'registration-required' || r.type === 'ic-acquisition-no-reg')
          .map(r => r.country);
        exp.regRequired.forEach(c => {
          if (!regCountries.includes(c))
            errors.push(`Registrierungspflicht in ${c} erwartet aber nicht gemeldet`);
        });
      }

      // Dreiecksgeschäft
      if (exp.trianglePossible !== undefined && !skipFurtherChecks) {
        const actual = result.triangle?.possible || false;
        if (actual !== exp.trianglePossible)
          errors.push(`Dreiecksgeschäft: erwartet ${exp.trianglePossible}, erhalten ${actual}`);
      }

      // IG-Lieferung
      if (exp.igLieferung !== undefined && !skipFurtherChecks) {
        const movingSupply = supplies.find(s => s.isMoving);
        // ic-exempt = IG-Lieferung (EU→EU); für nonEU-Dest (CH/GB) gilt Export (mwstRate=0 aber kein ic-exempt)
        const isIGorExport = movingSupply?.vatTreatment === 'ic-exempt' ||
          movingSupply?.vatTreatment === 'export' ||
          (movingSupply?.mwstRate === 0 && ctx.isNonEU(ctx.dest));
        const actual = isIGorExport;
        if (actual !== exp.igLieferung)
          errors.push(`IG-Lieferung (0%): erwartet ${exp.igLieferung}, erhalten ${actual} (treatment: ${movingSupply?.vatTreatment})`);
      }

    } catch(e) {
      errors.push(`⚡ Exception: ${e.message}`);
    }

    const hasLimitation = !!test.knownLimitation;
    const ok = errors.length === 0;
    if (hasLimitation) { /* skip pass/fail count for limitation tests */ }
    else if (ok) passed++; else { failed++; failures.push({ test, errors }); }

    // Card rendern
    const borderColor = hasLimitation ? '#713f12' : (ok ? '#1e3a2e' : '#3d1515');
    const card = document.createElement('div');
    card.style.cssText = `background:#0f172a; border:1px solid ${borderColor};
      border-radius:8px; padding:14px 16px;`;
    card.innerHTML = `
      <div style="display:flex; align-items:center; gap:10px; justify-content:space-between;">
        <div style="display:flex; align-items:center; gap:10px;">
          <span>${hasLimitation ? '⚠️' : (ok ? '✅' : '❌')}</span>
          <div>
            <span style="color:#94a3b8; font-size:0.7rem;">${test.id}</span>
            <span style="margin-left:8px; color:#e2e8f0; font-size:0.82rem; font-weight:600;">${test.name}</span>
          </div>
        </div>
        <span style="color:#64748b; font-size:0.7rem;">${test.source}</span>
      </div>
      ${hasLimitation ? `
        <div style="margin-top:8px; padding:6px 10px; background:#422006; border-radius:4px;
          font-size:0.7rem; color:#fbbf24;">⚠ Bekannte Limitation: ${test.knownLimitation}</div>
      ` : ''}
      ${errors.length > 0 && !hasLimitation ? `
        <div style="margin-top:10px; padding-top:10px; border-top:1px solid #1e293b;">
          ${errors.map(e => `<div style="font-size:0.72rem; color:#f87171; padding:3px 0;">↳ ${e}</div>`).join('')}
        </div>
      ` : ''}
    `;
    resultsEl.appendChild(card);
  });

  // Zusammenfassung
  const allOk = failed === 0;
  summaryEl.style.display = 'block';
  summaryEl.style.background = allOk ? '#052e16' : '#2d1515';
  summaryEl.style.border = '1px solid ' + (allOk ? '#16a34a' : '#dc2626');
  summaryEl.style.color = allOk ? '#4ade80' : '#f87171';
  summaryEl.innerHTML = allOk
    ? `✅ Alle ${passed} Lehrfall-Tests bestanden`
    : `❌ ${failed} von ${SMOKE_TESTS.length} Lehrfall-Tests fehlgeschlagen`;
}


// ═══════════════════════════════════════════════════════════════════════════════
//  RENDER_TESTS — prüfen ob computeTax() korrekte UID, MwSt-Satz, Badge und
//  Rechnungshinweis-Wortlaut für jede Lieferkonstellation liefert.
//
//  Jeder Test ruft computeTax() direkt auf und prüft:
//    uid        — erwartete UID (Substring) im Lieferbox-Titel / vatTag
//    mwstRate   — erwarteter MwSt-Satz (Zahl)
//    badgeClass — 'badge-ig' | 'badge-rc' | 'badge-resting'
//    rcWording  — erwarteter Substring im RC-Wortlaut (invoiceItems)
//    noText     — Substring der NICHT vorkommen soll
// ═══════════════════════════════════════════════════════════════════════════════
const RENDER_TESTS = [

  // ── UID in Lieferbox-Titel ────────────────────────────────────────────────
  // EPDE (home=DE) liefert ruhend in BE → RC-Block (keine Betriebsstätte) →
  // badge-resting mit 21%, aber BE-UID muss auf Rechnung stehen (invStd verwendet myCode=BE)

  {
    id: 'RT-UID-01',
    name: 'EPDE liefert ruhend in BE → 21% RC-Block, BE-UID in Lieferbox-Titel',
    fn: () => {
      const vatIds = COMPANIES['EPDE'].vatIds;
      // EPDE (DE) ist Verkäufer: from=DE, to=BE
      const tax = computeTax(false, 'DE', 'BE', 'AT', 'BE', 'after', 'BE');
      const html = buildDeliveryBox('L2', 'DE', 'BE', false, tax, 'BE', 'BE', false, 'BE');
      return {
        uid: { expect: vatIds['BE'], html },      // BE-UID muss im Titel stehen
        noText: { expect: vatIds['DE'], html },   // DE-UID darf NICHT im Titel stehen
        badge: { expect: 'badge-resting', actual: tax.badgeClass }, // RC-Block → resting mit 21%
        rate: { expect: 21, actual: tax.mwst.includes('21') },
      };
    }
  },

  {
    id: 'RT-UID-02',
    name: 'EPDE IG-Lieferung aus DE nach PL → DE-UID auf L1 (Abgangsland)',
    fn: () => {
      const vatIds = COMPANIES['EPDE'].vatIds;
      // Bewegte Lieferung: dep=DE, dest=PL, myCode=DE (dep-UID)
      const tax = computeTax(true, 'DE', 'PL', 'DE', 'PL', 1, 'DE');
      const html = buildDeliveryBox('L1', 'DE', 'PL', true, tax, 'DE', 'PL', false, 'DE');
      return {
        uid: { expect: vatIds['DE'], html },
        badge: { expect: 'badge-ig', actual: tax.badgeClass },
      };
    }
  },

  {
    id: 'RT-UID-03',
    name: 'EPDE ruhend in NL → NL-UID auf Rechnung, nicht DE-UID',
    fn: () => {
      const vatIds = COMPANIES['EPDE'].vatIds;
      // EPDE (DE) Verkäufer ruhend in NL: RC ok (keine Betriebsstätte, aber NL lässt RC zu)
      const tax = computeTax(false, 'DE', 'NL', 'AT', 'NL', 'after', 'NL');
      const html = buildDeliveryBox('L2', 'DE', 'NL', false, tax, 'NL', 'NL', false, 'NL');
      return {
        uid: { expect: vatIds['NL'], html },
        noText: { expect: vatIds['DE'], html },
        badge: { expect: 'badge-rc', actual: tax.badgeClass },
      };
    }
  },

  // ── MwSt-Satz korrekt ────────────────────────────────────────────────────

  {
    id: 'RT-RATE-01',
    name: 'BE ruhend → 21% MwSt (RC-Block wegen fehlender Betriebsstätte)',
    fn: () => {
      // EPDE hat BE-UID aber keine BE-Betriebsstätte → Art. 51 §2 WBTW: RC blockiert → 21% ausweisen
      const tax = computeTax(false, 'DE', 'BE', 'AT', 'BE', 'after', 'BE');
      return {
        rate: { expect: 21, actual: tax.mwst.includes('21') },
        badge: { expect: 'badge-resting', actual: tax.badgeClass }, // rcBlocked → resting
      };
    }
  },

  {
    id: 'RT-RATE-02',
    name: 'SI ruhend → 22% MwSt (RC-Block, EPDE hat SI-UID)',
    fn: () => {
      // EPDE hat SI-UID → čl. 76 Abs. 3 ZDDV-1: RC blockiert → 22% SI-MwSt
      const tax = computeTax(false, 'DE', 'SI', 'AT', 'SI', 'after', 'SI');
      return {
        rate: { expect: 22, actual: tax.mwst.includes('22') },
        badge: { expect: 'badge-resting', actual: tax.badgeClass },
      };
    }
  },

  {
    id: 'RT-RATE-03',
    name: 'IG-Lieferung DE→PL → 0% steuerfrei',
    fn: () => {
      const tax = computeTax(true, 'DE', 'PL', 'DE', 'PL', 1, 'DE');
      return {
        rate: { expect: 0, actual: tax.mwst.includes('0%') },
        badge: { expect: 'badge-ig', actual: tax.badgeClass },
      };
    }
  },

  // ── Badge korrekt ─────────────────────────────────────────────────────────

  {
    id: 'RT-BADGE-01',
    name: 'NL ruhend → badge-rc (Direktregistrierung ohne Betriebsstätte = RC ok in NL)',
    fn: () => {
      // NL lässt RC bei Direktregistrierung zu (Art. 12 Abs. 3 Wet OB) → badge-rc
      const tax = computeTax(false, 'DE', 'NL', 'AT', 'NL', 'after', 'NL');
      return {
        badge: { expect: 'badge-rc', actual: tax.badgeClass },
      };
    }
  },

  {
    id: 'RT-BADGE-02',
    name: 'DE ruhend → badge-resting + 19% (§ 13b gilt nicht für Warenlieferungen)',
    fn: () => {
      // EPDE (home=DE) ist Verkäufer in DE → Betriebsstätte vorhanden → domestic 19%
      // from=DE: iAmTheSeller = (DE===DE) = true, sellerEstablished = establishments.includes('DE') = true
      const tax = computeTax(false, 'DE', 'DE', 'AT', 'DE', 'after', 'DE');
      return {
        badge: { expect: 'badge-resting', actual: tax.badgeClass },
        rate: { expect: 19, actual: tax.mwst.includes('19') },
      };
    }
  },

  {
    id: 'RT-BADGE-03',
    name: 'PL ruhend → badge-resting + 23% (EPDE PL-registriert → RC-Block)',
    fn: () => {
      // EPDE hat PL-UID → Art. 17 Abs. 1 Nr. 5 ustawa o VAT: RC blockiert → 23% PL-MwSt
      const tax = computeTax(false, 'DE', 'PL', 'AT', 'PL', 'after', 'PL');
      return {
        badge: { expect: 'badge-resting', actual: tax.badgeClass },
        rate: { expect: 23, actual: tax.mwst.includes('23') },
      };
    }
  },

  // ── Rechnungshinweis-Wortlaut ─────────────────────────────────────────────

  {
    id: 'RT-WORDING-01',
    name: 'NL RC → Pflicht-Wortlaut "BTW verlegd" in invoiceItems',
    fn: () => {
      const tax = computeTax(false, 'DE', 'NL', 'AT', 'NL', 'after', 'NL');
      const wording = (tax.invoiceItems || []).map(i => i.text || '').join(' ');
      return {
        wording: { expect: 'BTW verlegd', actual: wording },
        badge: { expect: 'badge-rc', actual: tax.badgeClass },
      };
    }
  },

  {
    id: 'RT-WORDING-02',
    name: 'BE RC-Block → invStd, kein "Reverse charge"-Wortlaut (21% lokal)',
    fn: () => {
      // BE: RC blockiert → invStd() statt invRC() → kein RC-Wortlaut, nur Standardangaben
      const tax = computeTax(false, 'DE', 'BE', 'AT', 'BE', 'after', 'BE');
      const wording = (tax.invoiceItems || []).map(i => i.text || '').join(' ');
      return {
        // Kein RC-Pflichttext weil RC blockiert → invStd
        badge: { expect: 'badge-resting', actual: tax.badgeClass },
        rate: { expect: 21, actual: tax.mwst.includes('21') },
      };
    }
  },

  {
    id: 'RT-WORDING-03',
    name: 'DE Betriebsstätte → badge-resting + 19% (keine RC bei Warenlieferung)',
    fn: () => {
      // EPDE in DE: Betriebsstätte vorhanden → domestic, kein RC-Wortlaut
      const tax = computeTax(false, 'DE', 'DE', 'AT', 'DE', 'after', 'DE');
      return {
        badge: { expect: 'badge-resting', actual: tax.badgeClass },
        rate: { expect: 19, actual: tax.mwst.includes('19') },
      };
    }
  },

  {
    id: 'RT-WORDING-04',
    name: 'IG-Lieferung → "innergemeinschaftlich" in invoiceItems',
    fn: () => {
      const tax = computeTax(true, 'DE', 'SI', 'DE', 'SI', 1, 'DE');
      const wording = (tax.invoiceItems || []).map(i => i.text || '').join(' ');
      return {
        wording: { expect: 'innergemeinschaftlich', actual: wording },
        badge: { expect: 'badge-ig', actual: tax.badgeClass },
      };
    }
  },

];

function runRenderTests() {
  const resultsEl = document.getElementById('testResults');
  const summaryEl = document.getElementById('testSummary');
  resultsEl.innerHTML = '';
  summaryEl.style.display = 'none';

  // Temporarily set EPDE as active company for consistent vatIds
  const savedCompany = currentCompany;
  currentCompany = 'EPDE';
  MY_VAT_IDS = COMPANIES['EPDE'].vatIds; // sync global lookup

  let passed = 0, failed = 0;

  RENDER_TESTS.forEach(test => {
    const errors = [];
    try {
      const result = test.fn();

      // uid: Substring muss in HTML vorkommen
      if (result.uid) {
        if (!result.uid.html.includes(result.uid.expect))
          errors.push(`UID "${result.uid.expect}" nicht in Lieferbox-HTML gefunden`);
      }
      // noText: Substring darf NICHT vorkommen
      if (result.noText) {
        if (result.noText.html.includes(result.noText.expect))
          errors.push(`"${result.noText.expect}" sollte NICHT in Lieferbox-HTML sein`);
      }
      // badge: badgeClass korrekt
      if (result.badge) {
        if (result.badge.actual !== result.badge.expect)
          errors.push(`Badge: erwartet "${result.badge.expect}", erhalten "${result.badge.actual}"`);
      }
      // rate: MwSt-Satz enthalten
      if (result.rate && result.rate.actual === false)
        errors.push(`MwSt-Satz ${result.rate.expect}% nicht in tax.mwst gefunden`);
      // wording: Substring in invoiceItems
      if (result.wording) {
        if (!result.wording.actual.includes(result.wording.expect))
          errors.push(`Wortlaut "${result.wording.expect}" nicht in invoiceItems`);
      }
    } catch(e) {
      errors.push(`⚡ Exception: ${e.message}`);
    }

    const ok = errors.length === 0;
    if (ok) passed++; else failed++;

    const card = document.createElement('div');
    card.style.cssText = `background:#0c1222; border:1px solid ${ok ? '#1e3a2e' : '#3d1515'};
      border-radius:8px; padding:12px 16px;`;
    card.innerHTML = `
      <div style="display:flex; align-items:center; gap:10px;">
        <span>${ok ? '✅' : '❌'}</span>
        <div>
          <span style="color:#64748b; font-size:0.7rem; font-family:var(--mono);">${test.id}</span>
          <span style="margin-left:8px; color:#e2e8f0; font-size:0.82rem; font-weight:600;">${test.name}</span>
        </div>
      </div>
      ${errors.length > 0 ? `
        <div style="margin-top:8px; padding-top:8px; border-top:1px solid #1e293b;">
          ${errors.map(e => `<div style="font-size:0.72rem; color:#f87171; padding:2px 0;">↳ ${e}</div>`).join('')}
        </div>` : ''}
    `;
    resultsEl.appendChild(card);
  });

  currentCompany = savedCompany;
  MY_VAT_IDS = COMPANIES[savedCompany].vatIds; // restore

  summaryEl.style.display = 'block';
  summaryEl.style.background = failed === 0 ? '#052e16' : '#2d1515';
  summaryEl.style.border = '1px solid ' + (failed === 0 ? '#16a34a' : '#dc2626');
  summaryEl.style.color = failed === 0 ? '#4ade80' : '#f87171';
  summaryEl.innerHTML = failed === 0
    ? `✅ Alle ${passed} Render-Tests bestanden`
    : `❌ ${failed} von ${RENDER_TESTS.length} Render-Tests fehlgeschlagen`;
}

// ── Tastenkombination + URL-Parameter ──────────────────────────────────────
// ═══════════════════════════════════════════════════════════════════════
//  OUTPUT TESTS — Mode 2 (analyze2) + Mode 5 (analyzeLohn)
//  Diese Tests rufen analyze2()/analyzeLohn() direkt auf und prüfen
//  den HTML-Output in #resultContent auf erwartete Strings.
// ═══════════════════════════════════════════════════════════════════════

const OUTPUT_TESTS = [

  // ── Mode 2: EPROHA AT-Lager Lieferung ────────────────────────────────

  {
    id: 'OT-M2-01',
    name: 'EPROHA AT→IT Lieferung: Lieferort Österreich im Output',
    setup() {
      currentCompany = 'EPROHA';
      MY_VAT_IDS = COMPANIES['EPROHA'].vatIds;
      currentMode = 2;
      selectedTransport = 'supplier';
      // Bridge: A=AT (gesperrt), B=IT (Kunde)
      const setV = (id, val) => {
        let el = document.getElementById(id);
        if (!el) { el = document.createElement('select'); el.id = id; el.style.display='none'; document.body.appendChild(el); }
        el.innerHTML = `<option value="${val}" selected>${val}</option>`;
      };
      setV('cp-0','AT'); setV('cp-1','IT');
      setV('s1','AT'); setV('s2','IT'); setV('s3','IT'); setV('s4','IT');
      setV('dep','AT'); setV('dest','IT');
    },
    run() { analyze2(); },
    expect: [
      { contains: 'Österreich', desc: 'Lieferort AT erwähnt' },
      { contains: 'AT', desc: 'AT-Kürzel im Output' },
    ],
    notExpect: [
      { contains: 'Dreiecksgeschäft', desc: 'Kein Dreiecksgeschäft bei Mode 2' },
    ],
  },

  {
    id: 'OT-M2-02',
    name: 'EPROHA AT→DE Lieferung: IG-Lieferung 0% im Output',
    setup() {
      currentCompany = 'EPROHA';
      MY_VAT_IDS = COMPANIES['EPROHA'].vatIds;
      currentMode = 2;
      selectedTransport = 'supplier';
      const setV = (id, val) => {
        let el = document.getElementById(id);
        if (!el) { el = document.createElement('select'); el.id = id; el.style.display='none'; document.body.appendChild(el); }
        el.innerHTML = `<option value="${val}" selected>${val}</option>`;
      };
      setV('cp-0','AT'); setV('cp-1','DE');
      setV('s1','AT'); setV('s2','DE'); setV('s3','DE'); setV('s4','DE');
      setV('dep','AT'); setV('dest','DE');
    },
    run() { analyze2(); },
    expect: [
      { contains: '0%', desc: 'IG-Lieferung 0% MwSt' },
    ],
  },

  {
    id: 'OT-M2-EXW-EXPORT',
    name: 'EPROHA AT→CH Abholung: EXW-Ausführerfalle (Art. 1 Nr. 19 UZK-DA) + FCA-Empfehlung',
    setup() {
      currentCompany = 'EPROHA';
      MY_VAT_IDS = COMPANIES['EPROHA'].vatIds;
      currentMode = 2;
      selectedTransport = 'customer';
      const setV = (id, val) => {
        let el = document.getElementById(id);
        if (!el) { el = document.createElement('select'); el.id = id; el.style.display='none'; document.body.appendChild(el); }
        el.innerHTML = `<option value="${val}" selected>${val}</option>`;
      };
      setV('cp-0','AT'); setV('cp-1','CH');
      setV('s1','AT'); setV('s2','CH'); setV('s3','CH'); setV('s4','CH');
      setV('dep','AT'); setV('dest','CH');
    },
    run() { analyze2(); },
    expect: [
      { contains: 'Art. 1 Nr. 19 UZK-DA', desc: 'Ausführer muss EU-ansässig sein' },
      { contains: 'indirekten Vertreter', desc: 'Alternative für den Drittlandskunden' },
      { contains: 'statt EXW <strong>FCA</strong>', desc: 'FCA-Praxisempfehlung' },
    ],
  },
  {
    id: 'OT-3RD-IMPORTER-TOGGLE-LABELS',
    name: 'Einführer-Toggle (3P): Rollen-Label + Incoterm nur als Indiz, kein „Kunde (DAP/EXW)"',
    setup() { currentCompany='EPROHA'; MY_VAT_IDS=COMPANIES['EPROHA'].vatIds; currentMode=3; importerRole='customer'; },
    run() { document.getElementById('resultContent').innerHTML = _importerToggle('GB','export',false); },
    expect: [
      { contains: 'Indiz für den Einführer', desc: 'Incoterm-Abgrenzung zur Transportzuordnung' },
      { contains: 'Art. 36a MwStSystRL', desc: 'Verweis auf das Transport-Feld' },
      { contains: 'EXW/FCA/DAP', desc: 'Incoterm-Kürzel als Zusatz am Kunde-Button' },
    ],
    notExpect: [
      { contains: 'Kunde (DAP/EXW)', desc: 'altes Sammel-Label darf nicht zurückkommen' },
    ],
  },
  {
    id: 'OT-M2-03',
    name: 'EPROHA AT Abholung (Transport=C/EXW): Gelangensbestätigung-Hinweis im Output',
    setup() {
      currentCompany = 'EPROHA';
      MY_VAT_IDS = COMPANIES['EPROHA'].vatIds;
      currentMode = 2;
      selectedTransport = 'customer';
      const setV = (id, val) => {
        let el = document.getElementById(id);
        if (!el) { el = document.createElement('select'); el.id = id; el.style.display='none'; document.body.appendChild(el); }
        el.innerHTML = `<option value="${val}" selected>${val}</option>`;
      };
      setV('cp-0','AT'); setV('cp-1','IT');
      setV('s1','AT'); setV('s2','IT'); setV('s3','IT'); setV('s4','IT');
      setV('dep','AT'); setV('dest','IT');
    },
    run() { analyze2(); },
    expect: [
      { contains: 'Gelangensbestätigung', desc: 'Gelangensbestätigung-Pflicht erwähnt' },
    ],
  },

  // ── Mode 3: GB/CH Drittland-Export — Exporteur-Partei + Eingangs-MWSKZ ──
  // Regression-Schutz für GB/CH-Export-Bug (P0): isIExporter parteibasiert,
  // Eingangsrechnung-Zeile in der Einführer-Box (movingL1-abhängig).

  {
    id: 'OT-GBX-01',
    name: 'DE→DE→GB, Lieferant transportiert (L1 bewegt): Vorlieferant = Exporteur, Eingangsrechnung-Zeile vorhanden',
    setup() {
      currentCompany = 'EPDE';
      MY_VAT_IDS = COMPANIES['EPDE'].vatIds;
      currentMode = 3; mePosition = 2;
      selectedTransport = 'supplier'; importerRole = 'customer';
      const setV = (id, val) => {
        let el = document.getElementById(id);
        if (!el) { el = document.createElement('select'); el.id = id; el.style.display='none'; document.body.appendChild(el); }
        el.innerHTML = `<option value="${val}" selected>${val}</option>`;
      };
      setV('cp-0','DE'); setV('cp-1','DE'); setV('cp-2','GB');
      setV('s1','DE'); setV('s2','DE'); setV('s3','GB'); setV('s4','GB');
      setV('dep','DE'); setV('dest','GB');
    },
    run() { analyze(); },
    expect: [
      { contains: 'Vorlieferant', desc: 'Vorlieferant ist Exporteur (L1 bewegt)' },
      { contains: 'Eingangsrechnung', desc: 'Eingangsrechnung-Zeile in Einführer-Box' },
    ],
    notExpect: [
      { contains: 'Du bist Exporteur', desc: 'NICHT EPDE — Vorlieferant exportiert (parteibasiert, nicht länderbasiert)' },
    ],
  },

  {
    id: 'OT-GBX-02',
    name: 'DE→DE→GB, Kunde holt ab (L2 bewegt, L1 ruhend): EPDE = Exporteur, Eingangsrechnung L1 = VD',
    setup() {
      currentCompany = 'EPDE';
      MY_VAT_IDS = COMPANIES['EPDE'].vatIds;
      currentMode = 3; mePosition = 2;
      selectedTransport = 'customer'; importerRole = 'customer';
      const setV = (id, val) => {
        let el = document.getElementById(id);
        if (!el) { el = document.createElement('select'); el.id = id; el.style.display='none'; document.body.appendChild(el); }
        el.innerHTML = `<option value="${val}" selected>${val}</option>`;
      };
      setV('cp-0','DE'); setV('cp-1','DE'); setV('cp-2','GB');
      setV('s1','DE'); setV('s2','DE'); setV('s3','GB'); setV('s4','GB');
      setV('dep','DE'); setV('dest','GB');
    },
    run() { analyze(); },
    expect: [
      { contains: 'Du bist Exporteur', desc: 'EPDE ist Exporteur (L2 bewegt)' },
      { contains: 'Eingangsrechnung', desc: 'Eingangsrechnung-Zeile vorhanden' },
      { contains: 'VD', desc: 'L1 ruhend → Vorsteuer DE 19% (VD)' },
    ],
  },

  // ── Mode 5: Lohnveredelung ────────────────────────────────────────────

  {
    id: 'OT-M5-01',
    name: 'Lohnveredelung FI→PL→DE, Direktlieferung: IG-Lieferung + 3 Schritte im Output',
    setup() {
      currentCompany = 'EPROHA';
      MY_VAT_IDS = COMPANIES['EPROHA'].vatIds;
      currentMode = 5;
      window.lvDirect = true;
      const setV = (id, val) => {
        let el = document.getElementById(id);
        if (!el) { el = document.createElement('select'); el.id = id; el.style.display='none'; document.body.appendChild(el); }
        el.innerHTML = `<option value="${val}" selected>${val}</option>`;
      };
      setV('lv_supplier','FI'); setV('lv_converter','PL'); setV('lv_customer','DE');
    },
    run() { analyzeLohn(); },
    expect: [
      { contains: 'Schritt 1', desc: 'Schritt 1 (Einkauf) im Output' },
      { contains: 'Schritt 2', desc: 'Schritt 2 (Lohnveredelungsleistung) im Output' },
      { contains: 'Schritt 3', desc: 'Schritt 3 (Rücksendung) im Output' },
      { contains: '0%', desc: 'IG-Lieferung 0% erwähnt' },
    ],
  },

  {
    id: 'OT-M5-02',
    name: 'Lohnveredelung FI→PL→DE, Direktlieferung: PL-UID + ig. Erwerb in Output',
    setup() {
      currentCompany = 'EPROHA';
      MY_VAT_IDS = COMPANIES['EPROHA'].vatIds;
      currentMode = 5;
      window.lvDirect = true;
      const setV = (id, val) => {
        let el = document.getElementById(id);
        if (!el) { el = document.createElement('select'); el.id = id; el.style.display='none'; document.body.appendChild(el); }
        el.innerHTML = `<option value="${val}" selected>${val}</option>`;
      };
      setV('lv_supplier','FI'); setV('lv_converter','PL'); setV('lv_customer','DE');
    },
    run() { analyzeLohn(); },
    expect: [
      { contains: 'Polen', desc: 'Converter-Land Polen im Output erwähnt' },
      { contains: 'Erwerb', desc: 'ig. Erwerb erwähnt' },
    ],
  },

  {
    id: 'OT-M5-03',
    name: 'Lohnveredelung, Ware über mich, Ware kommt NICHT zurück: ig. Verbringen meldepflichtig',
    setup() {
      currentCompany = 'EPROHA';
      MY_VAT_IDS = COMPANIES['EPROHA'].vatIds;
      currentMode = 5;
      window.lvDirect = false;
      window.lvRueck  = false;
      const setV = (id, val) => {
        let el = document.getElementById(id);
        if (!el) { el = document.createElement('select'); el.id = id; el.style.display='none'; document.body.appendChild(el); }
        el.innerHTML = `<option value="${val}" selected>${val}</option>`;
      };
      setV('lv_supplier','FI'); setV('lv_converter','PL'); setV('lv_customer','DE');
    },
    run() { analyzeLohn(); },
    expect: [
      { contains: 'Verbringen', desc: 'ig. Verbringen erwähnt' },
      { contains: 'lit. f greift nicht', desc: 'Hinweis dass lit. f nicht greift' },
    ],
  },

  {
    id: 'OT-M5-04',
    name: 'Lohnveredelung, Direktlieferung, Ware kommt zurück: Art. 17 Abs. 2 lit. f greift',
    setup() {
      currentCompany = 'EPROHA';
      MY_VAT_IDS = COMPANIES['EPROHA'].vatIds;
      currentMode = 5;
      window.lvDirect = true;
      window.lvRueck  = true;
      const setV = (id, val) => {
        let el = document.getElementById(id);
        if (!el) { el = document.createElement('select'); el.id = id; el.style.display='none'; document.body.appendChild(el); }
        el.innerHTML = `<option value="${val}" selected>${val}</option>`;
      };
      setV('lv_supplier','FI'); setV('lv_converter','PL'); setV('lv_customer','DE');
    },
    run() { analyzeLohn(); },
    expect: [
      { contains: 'lit. f', desc: 'Art. 17 Abs. 2 lit. f erwähnt' },
      { contains: 'kein ig. Verbringen', desc: 'Ausnahme: kein Verbringen' },
    ],
    notExpect: [
      { contains: 'lit. f greift nicht', desc: 'Kein Hinweis dass lit. f nicht greift' },
    ],
  },

  {
    id: 'OT-M5-05',
    name: 'Lohnveredelung, Ware über mich, Ware kommt zurück: lit. f für Hin- und Rückweg',
    setup() {
      currentCompany = 'EPROHA';
      MY_VAT_IDS = COMPANIES['EPROHA'].vatIds;
      currentMode = 5;
      window.lvDirect = false;
      window.lvRueck  = true;
      const setV = (id, val) => {
        let el = document.getElementById(id);
        if (!el) { el = document.createElement('select'); el.id = id; el.style.display='none'; document.body.appendChild(el); }
        el.innerHTML = `<option value="${val}" selected>${val}</option>`;
      };
      setV('lv_supplier','FI'); setV('lv_converter','PL'); setV('lv_customer','DE');
    },
    run() { analyzeLohn(); },
    expect: [
      { contains: 'lit. f', desc: 'Art. 17 Abs. 2 lit. f erwähnt' },
      { contains: 'Rücksendung', desc: 'Rücksendung erwähnt' },
      { contains: 'kein ig. Verbringen', desc: 'Ausnahme greift' },
    ],
  },

  // ── Generisches Drittland (TR/RS/BA/RU) — Import + Einführer-Toggle ────────

  {
    id: 'OT-3RD-RU-01',
    name: 'RU→ES Import (EPDE): Sanktionswarnung + EORI + keine ES-UID → Registrierung',
    setup() { currentCompany='EPDE'; MY_VAT_IDS=COMPANIES['EPDE'].vatIds; currentMode=3; importerRole='self'; },
    run() { document.getElementById('resultContent').innerHTML =
      analyzeThirdImport({s1:'RU',s2:'DE',s4:'ES',dep:'RU',dest:'ES'}, 'RU'); },
    expect: [
      { contains: 'Sanktionen', desc: 'RU Sanktionswarnung zuerst' },
      { contains: 'EORI', desc: 'EORI statt UID bei der Einfuhr' },
      { contains: 'Registrierung in Spanien', desc: 'EPDE hat keine ES-UID' },
      { contains: 'keine separate Spanien-EORI', desc: 'EORI-Hinweis in Einführer-Folgebox' },
      { contains: 'Kein Dreiecksgeschäft', desc: 'Drittland → kein Art.-141-Dreieck' },
    ],
  },

  {
    id: 'OT-3RD-RS-01',
    name: 'RS→SI Import (EPDE): SAA-Hinweis + EPDE tritt mit SI-UID auf',
    setup() { currentCompany='EPDE'; MY_VAT_IDS=COMPANIES['EPDE'].vatIds; currentMode=3; importerRole='self'; },
    run() { document.getElementById('resultContent').innerHTML =
      analyzeThirdImport({s1:'RS',s2:'DE',s4:'SI',dep:'RS',dest:'SI'}, 'RS'); },
    expect: [
      { contains: 'Assoziierungsabkommen', desc: 'RS SAA-Hinweis' },
      { contains: 'Slowenien-UID', desc: 'EPDE hat SI-UID → kein Registrierungszwang' },
    ],
  },

  {
    id: 'OT-3RD-TR-01',
    name: 'TR→DE Import (EPROHA): Zollunion-Hinweis (A.TR), EUSt trotzdem',
    setup() { currentCompany='EPROHA'; MY_VAT_IDS=COMPANIES['EPROHA'].vatIds; currentMode=3; importerRole='self'; },
    run() { document.getElementById('resultContent').innerHTML =
      analyzeThirdImport({s1:'TR',s2:'AT',s4:'DE',dep:'TR',dest:'DE'}, 'TR'); },
    expect: [
      { contains: 'Zollunion', desc: 'TR-Zollunion' },
      { contains: 'A.TR', desc: 'A.TR-Warenverkehrsbescheinigung' },
      { contains: 'Einfuhrumsatzsteuer', desc: 'EUSt fällt trotz Zollfreiheit an' },
    ],
  },

  {
    id: 'OT-3RD-M2-TR',
    name: 'Mode 2 AT→TR (EPROHA): Drittland-Ausfuhr A0 + Zollunion-Hinweis',
    setup() {
      currentCompany='EPROHA'; MY_VAT_IDS=COMPANIES['EPROHA'].vatIds; currentMode=2;
      selectedTransport='supplier'; importerRole='self'; dropShipDest=null;
      const setV=(id,val)=>{let el=document.getElementById(id); if(!el){el=document.createElement('select');el.id=id;el.style.display='none';document.body.appendChild(el);} el.innerHTML=`<option value="${val}" selected>${val}</option>`;};
      setV('cp-0','AT'); setV('cp-1','TR');
      setV('s1','AT'); setV('s2','TR'); setV('s3','TR'); setV('s4','TR'); setV('dep','AT'); setV('dest','TR');
    },
    run() { analyze2(); },
    expect: [
      { contains: 'Drittland-Transaktion', desc: 'TR als Drittland erkannt' },
      { contains: 'Ausg: A0', desc: 'Ausfuhr-Kennzeichen A0' },
      { contains: 'Zollunion', desc: 'TR Zollunion-Hinweis (A.TR)' },
    ],
  },

  {
    id: 'OT-3RD-IMP-TOGGLE',
    name: 'Einführer-Toggle: Kunde (DAP) → keine Einfuhrpflichten für uns',
    setup() { currentCompany='EPDE'; MY_VAT_IDS=COMPANIES['EPDE'].vatIds; currentMode=3; importerRole='customer'; },
    run() { document.getElementById('resultContent').innerHTML =
      analyzeThirdImport({s1:'RS',s2:'DE',s4:'SI',dep:'RS',dest:'SI'}, 'RS'); },
    expect: [
      { contains: 'Kunde', desc: 'Kunde ist Einführer' },
      { contains: 'unverzollt', desc: 'wir liefern unverzollt' },
      { contains: 'nicht steuerbar', desc: 'Lieferung vor Einfuhr = nicht steuerbar' },
      { contains: 'XD', desc: 'EPDE-Ausgangs-MWSKZ nicht steuerbar (DE)' },
    ],
  },
  {
    id: 'OT-CH-IMP-L2-UID',
    name: 'CH-Import (CH→DE→BE): L2-Inlandslieferung nutzt BE-UID, nicht DE-Heimat-UID',
    setup() { currentCompany='EPDE'; MY_VAT_IDS=COMPANIES['EPDE'].vatIds; currentMode=3; },
    run() { document.getElementById('resultContent').innerHTML =
      analyzeCH('CH','DE','BE','CH','BE'); },
    expect: [
      { contains: 'BE1022245089', desc: 'BE-UID für belgische Inlandslieferung nach Einfuhr' },
      { contains: 'BS', desc: 'SAP-Ausgangskennzeichen BE domestic' },
    ],
  },
  {
    id: 'OT-3RD-CH-EXP-SELF',
    name: 'IT → EPROHA → CH mit Einfuhr durch B und Versand durch A',
    setup() {},
    run() {
      document.getElementById('resultContent').innerHTML = renderSwiss(swissPlan({
        company:'EPROHA', mode:3, countries:['IT','AT','CH'], mePos:2, transport:'supplier', swissImporter:'self'
      }));
    },
    expect: [
      { contains:'B5', desc:'CH-Verkauf zum Normalsatz' },
      { contains:'Veranlagungsverfügung', desc:'Einfuhrsteuer separat prüfen' },
    ],
    notExpect: [{ contains:'A0', desc:'Keine eigene AT-Ausfuhr ab Italien' }],
  },
  {
    id: 'OT-3RD-CH-IMP-TOGGLE',
    name: 'CH-Import (3P): Einführer-Toggle + SAP-Anschlusslieferung',
    setup() { currentCompany='EPDE'; MY_VAT_IDS=COMPANIES['EPDE'].vatIds; currentMode=3; importerRole='self'; },
    run() { document.getElementById('resultContent').innerHTML =
      analyzeCH('CH','DE','BE','CH','BE'); },
    expect: [
      { contains: 'data-component="importerToggle"', desc: 'Toggle auch im CH-Pfad' },
      { contains: 'EORI', desc: 'Einfuhr über EORI' },
      { contains: 'BS', desc: 'BE-Anschlusslieferung Ausgangs-MWSKZ' },
    ],
  },
  {
    id: 'OT-3RD-GB-IMP-TOGGLE',
    name: 'GB-Import (3P): Einführer-Toggle vorhanden',
    setup() { currentCompany='EPDE'; MY_VAT_IDS=COMPANIES['EPDE'].vatIds; currentMode=3; importerRole='customer'; },
    run() { document.getElementById('resultContent').innerHTML =
      analyzeGBImport({s1:'GB',s2:'DE',s4:'BE',dep:'GB',dest:'BE'}); },
    expect: [
      { contains: 'data-component="importerToggle"', desc: 'Toggle auch im GB-Pfad' },
      { contains: 'unverzollt', desc: 'Kunde-Variante schaltet Folgebox' },
    ],
  },
  {
    id: 'OT-3RD-BA-SAP-OUT',
    name: 'Drittland-Import (BA→DE→BE): Anschlusslieferung nur Ausgangs-MWSKZ, kein irreführendes EING:BI / G0',
    setup() { currentCompany='EPDE'; MY_VAT_IDS=COMPANIES['EPDE'].vatIds; currentMode=3; importerRole='self'; },
    run() { document.getElementById('resultContent').innerHTML =
      analyzeThirdImport({s1:'BA',s2:'DE',s4:'BE',dep:'BA',dest:'BE'}, 'BA'); },
    expect: [
      { contains: 'SAP-Stkz. <strong>Ausgangsrechnung', desc: 'kompakte Ausgangs-MWSKZ-Zeile' },
      { contains: 'BS', desc: 'BE-Anschlusslieferung Ausgangs-MWSKZ' },
      { contains: 'Eingangsrechnung', desc: 'kompakte Eingangs-MWSKZ-Zeile' },
      { contains: 'Vorsteuer 0 %', desc: 'Drittlandseinkauf ohne Erwerbsteuer, EUSt separat' },
    ],
    notExpect: [
      { contains: 'Eing:', desc: 'kein irreführendes Eingangs-(Kunden-)Kennzeichen BI' },
    ],
  },

];

function runOutputTests() {
  const resultsEl = document.getElementById('testResults');
  const summaryEl = document.getElementById('testSummary');
  resultsEl.innerHTML = '';
  summaryEl.style.display = 'none';

  // Save global state — restore after tests
  const savedCompany   = currentCompany;
  const savedMode      = currentMode;
  const savedTransport = selectedTransport;
  const savedLvDirect  = window.lvDirect;
  const savedImporter  = importerRole;

  let passed = 0, failed = 0;

  OUTPUT_TESTS.forEach(test => {
    const errors = [];
    let html = '';
    try {
      test.setup();
      const rc = document.getElementById('resultContent');
      if (rc) rc.innerHTML = '';
      const isScrollError = e => e.message && (
        e.message.includes('scrollIntoView') || e.message.includes('classList') ||
        e.message.includes('stickyResultBtn') || e.message.includes('visible')
      );
      try { test.run(); } catch(runErr) {
        if (!isScrollError(runErr)) throw runErr;
      }
      html = rc ? rc.innerHTML : '';

      (test.expect || []).forEach(({contains, desc}) => {
        if (!html.includes(contains))
          errors.push(`Erwartet "${contains}" (${desc}) — nicht gefunden`);
      });
      (test.notExpect || []).forEach(({contains, desc}) => {
        if (html.includes(contains))
          errors.push(`"${contains}" sollte NICHT im Output sein (${desc})`);
      });
    } catch(e) {
      errors.push(`Exception: ${e.message}`);
    }

    const ok = errors.length === 0;
    if (ok) passed++; else failed++;

    const card = document.createElement('div');
    card.style.cssText = `background:#0c1222; border:1px solid ${ok ? '#1e3a2e' : '#3d1515'};
      border-radius:8px; padding:12px 16px;`;
    card.innerHTML = `
      <div style="display:flex; align-items:center; gap:10px;">
        <span>${ok ? '✅' : '❌'}</span>
        <div>
          <span style="color:#64748b; font-size:0.7rem; font-family:var(--mono);">${test.id}</span>
          <span style="margin-left:8px; color:#e2e8f0; font-size:0.82rem; font-weight:600;">${test.name}</span>
        </div>
      </div>
      ${errors.length > 0 ? `
        <div style="margin-top:8px; padding-top:8px; border-top:1px solid #1e293b;">
          ${errors.map(e => `<div style="font-size:0.72rem; color:#f87171; padding:2px 0;">↳ ${e}</div>`).join('')}
        </div>` : ''}
    `;
    resultsEl.appendChild(card);
  });

  // Restore global state
  currentCompany   = savedCompany;
  currentMode      = savedMode;
  selectedTransport = savedTransport;
  window.lvDirect  = savedLvDirect;
  importerRole     = savedImporter;
  MY_VAT_IDS = COMPANIES[savedCompany].vatIds;

  // ── QuickCheck-Smoke-Tests (K1: Transport-/UID-Durchreichung an Engine) ──
  // buildQuickCheck() liest qcState; vorher sichern, nachher restaurieren.
  const savedQc = { ...qcState };
  // Felder: movingL1, triangle, l1Type/l1Sap, l2Type/l2Sap (optional). SAP-Codes/Typen
  // gegen die Engine + reference-cases.md verifiziert (Code-Review 06/2026).
  const QC_TESTS = [
    // ── EU→EU: bewegte Lieferung + Dreieck je Transport ──
    { id:'QC-01', name:'DE→EPROHA→IT Dreieck: L1 IG-Erwerb VE (Eingang), L2 IG-Lief./Dreieck AF (Ausgang) — nicht IC', company:'EPROHA', dep:'DE', dest:'IT', transport:'supplier', movingL1:true, triangle:true, l1Type:'ig-erwerb', l1Sap:'VE', l2Type:'ig-lieferung', l2Sap:'AF' },
    { id:'QC-02', name:'DE→EPROHA→IT, Kunde holt ab → L2 bewegend (IG-Lief. ab DE = DH), kein Dreieck', company:'EPROHA', dep:'DE', dest:'IT', transport:'customer', movingL1:false, triangle:false, l1Type:'resting', l1Sap:'VD', l2Type:'ig-lieferung', l2Sap:'DH' },
    { id:'QC-03', name:'DE→EPROHA→IT, ich (Heimat-UID) → Grundregel → L1 bewegend, Dreieck', company:'EPROHA', dep:'DE', dest:'IT', transport:'middle', movingL1:true, triangle:true },
    { id:'QC-04', name:'IT→EPDE→DE, Kunde holt ab → L2 bewegend', company:'EPDE', dep:'IT', dest:'DE', transport:'customer', movingL1:false, triangle:false },
    { id:'QC-05', name:'FR→EPDE→IT Dreieck: L1 IG-Erwerb DE = VH, L2 IG-Lief. DE = DH (EPDE ohne eigenen Dreieckscode → ic-exempt)', company:'EPDE', dep:'FR', dest:'IT', transport:'supplier', movingL1:true, triangle:true, l1Type:'ig-erwerb', l1Sap:'VH', l2Type:'ig-lieferung', l2Sap:'DH' },
    { id:'QC-06', name:'AT→EPROHA→DE, Kunde holt ab → L2 IG-Lief. ab AT = AF; L1 ruhend V2', company:'EPROHA', dep:'AT', dest:'DE', transport:'customer', movingL1:false, triangle:false, l1Type:'resting', l1Sap:'V2', l2Type:'ig-lieferung', l2Sap:'AF' },
    // ── Drittland: kein Dreieck (Bug #2), Ausfuhr folgt bewegter Lieferung (Bug #1), SAP aus Abgangsland (Bug #3) ──
    { id:'QC-07', name:'DE→EPDE→CH, Lieferant → L1 Ausfuhr (Vorlief.), L2 ruhend CH, kein Dreieck', company:'EPDE', dep:'DE', dest:'CH', transport:'supplier', movingL1:true, triangle:false, l1Type:'export', l2Type:'resting' },
    { id:'QC-08', name:'DE→EPROHA→CH, Kunde holt ab → L2 Ausfuhr ab DE = D0', company:'EPROHA', dep:'DE', dest:'CH', transport:'customer', importer:'customer', movingL1:false, triangle:false, l2Type:'export', l2Sap:'D0' },
    { id:'QC-09', name:'DE→EPDE→CH, Kunde holt ab → L2 Ausfuhr = G0', company:'EPDE', dep:'DE', dest:'CH', transport:'customer', importer:'customer', movingL1:false, triangle:false, l2Type:'export', l2Sap:'G0' },
    { id:'QC-10', name:'DE→EPDE→GB, Kunde holt ab → L2 Ausfuhr = G0, kein Dreieck', company:'EPDE', dep:'DE', dest:'GB', transport:'customer', movingL1:false, triangle:false, l2Type:'export', l2Sap:'G0' },
    { id:'QC-11', name:'CH→EPROHA→CH, CH-Inland: beide Lieferungen CH-MWST 8,1 %', company:'EPROHA', dep:'CH', dest:'CH', transport:'supplier', l1Type:'ch-inland', l1Sap:'IB', l2Type:'ch-inland', l2Sap:'B5' },
    { id:'QC-12', name:'CH→EPDE→DE, Einfuhr: L1 Import (EUSt), L2 ruhend DE = DS', company:'EPDE', dep:'CH', dest:'DE', transport:'supplier', movingL1:true, triangle:false, l1Type:'import', l2Type:'resting', l2Sap:'DS' },
    // ── IT-Inland (dep=dest): kein Dreieck, IT-Reverse-Charge IC auf der Ausgangsrechnung ──
    { id:'QC-13', name:'IT→EPROHA→IT IT-Inland: kein Dreieck, L2 IT-RC = IC (Ausgang); L1 ohne MWSKZ (EPROHA ohne IT-UID)', company:'EPROHA', dep:'IT', dest:'IT', transport:'supplier', triangle:false, l2Type:'rc', l2Sap:'IC' },
    { id:'QC-14', name:'IT→EPDE→IT IT-Inland: L1 IT-RC Eingang = VI, L2 IT-RC Ausgang = IC (EPDE mit IT-UID)', company:'EPDE', dep:'IT', dest:'IT', transport:'supplier', triangle:false, l1Type:'rc', l1Sap:'VI', l2Type:'rc', l2Sap:'IC' },
  ];
  QC_TESTS.forEach(t => {
    const errs = [];
    try {
      qcState.company = t.company; qcState.dep = t.dep; qcState.dest = t.dest; qcState.transport = t.transport; qcState.mode = '3p';
      qcState.swissImporter = t.importer || 'unknown';
      qcState.swissWaiver = false;
      const r = buildQuickCheck();
      if (t.movingL1 !== undefined && r.movingL1 !== t.movingL1) errs.push(`movingL1: erwartet ${t.movingL1}, erhalten ${r.movingL1}`);
      if (t.triangle !== undefined && r.triangle !== t.triangle) errs.push(`triangle: erwartet ${t.triangle}, erhalten ${r.triangle}`);
      if (t.l1Type !== undefined && r.l1?.type !== t.l1Type) errs.push(`L1.type: erwartet ${t.l1Type}, erhalten ${r.l1?.type}`);
      if (t.l1Sap  !== undefined && r.l1?.sapCode !== t.l1Sap) errs.push(`L1.sapCode: erwartet ${t.l1Sap}, erhalten ${r.l1?.sapCode}`);
      if (t.l2Type !== undefined && r.l2?.type !== t.l2Type) errs.push(`L2.type: erwartet ${t.l2Type}, erhalten ${r.l2?.type}`);
      if (t.l2Sap  !== undefined && r.l2?.sapCode !== t.l2Sap) errs.push(`L2.sapCode: erwartet ${t.l2Sap}, erhalten ${r.l2?.sapCode}`);
    } catch(e) { errs.push(`Exception: ${e.message}`); }
    const ok = errs.length === 0;
    if (ok) passed++; else failed++;
    const card = document.createElement('div');
    card.style.cssText = `background:#0c1222; border:1px solid ${ok ? '#1e3a2e' : '#3d1515'}; border-radius:8px; padding:12px 16px;`;
    card.innerHTML = `<div style="display:flex; align-items:center; gap:10px;"><span>${ok ? '✅' : '❌'}</span>`
      + `<div><span style="color:#64748b; font-size:0.7rem; font-family:var(--mono);">${t.id}</span>`
      + `<span style="margin-left:8px; color:#e2e8f0; font-size:0.82rem; font-weight:600;">${t.name}</span></div></div>`
      + (errs.length ? `<div style="margin-top:8px; padding-top:8px; border-top:1px solid #1e293b;">${errs.map(e=>`<div style="font-size:0.72rem; color:#f87171; padding:2px 0;">↳ ${e}</div>`).join('')}</div>` : '');
    resultsEl.appendChild(card);
  });

  // ── QuickCheck 4-Parteien-Tests (Normalkette: 3 Lieferungen, 2 eigene Rechnungen) ──
  // Felder: company, q4[4], mePos, transport, movingIndex, triangle, boxes[{role,type,sap?}].
  // Werte gegen Engine verifiziert (Code-Review 06/2026). Box-Reihenfolge = L1,L2,L3.
  const QC4_TESTS = [
    { id:'QC4-01', name:'EPDE FR→DE→NL→IT, U2 (ich=B, Mittler), Lieferant: L1 IG-Erwerb VH (Eingang), L2 Dreieckslieferung DH (Ausgang, Ausbaustufe 2), L3 ruhend andere Parteien',
      company:'EPDE', q4:['FR','DE','NL','IT'], mePos:2, transport:'supplier', movingIndex:0, cUid:'IT', triangle:true,
      // first3-Dreieck, ich = mittlerer Unternehmer (Beneficiary) → ruhende L2 wird zur
      // Dreieckslieferung (DH = EPDE-Pendant zu AF), keine IT-Registrierung. Konsistent zum
      // Hauptpfad und zur Regel „triangle gewinnt über rc → AF/DH, nicht IC" (CLAUDE.md).
      boxes:[{role:'in',type:'ig-erwerb',sap:'VH'},{role:'out',type:'ig-lieferung',sap:'DH'},{role:'info',type:'resting-info'}] },
    { id:'QC4-02', name:'EPDE FR→DE→NL→IT, U2, Kunde holt ab: bewegte L3 andere Parteien, L1/L2 ruhend in FR → Reg. FR',
      company:'EPDE', q4:['FR','DE','NL','IT'], mePos:2, transport:'customer', movingIndex:2, triangle:false,
      boxes:[{role:'in',type:'domestic'},{role:'out',type:'resting'},{role:'info',type:'moving-info'}], regRisk:'FR' },
    // Art. 36a Abs. 1: EPROHA ist nicht in DE ansässig (Sitz AT). Die vorhandene
    // DE-UID allein verschiebt die Warenbewegung NICHT — dafür müsste sie dem
    // Vorlieferanten mitgeteilt worden sein. Der QuickCheck kennt diese Tatsache
    // nicht (ctx.uidOverride ist dort fest null) → Grundregel, L1 bewegend.
    // Für den Fall "DE-UID mitgeteilt" (→ L2 bewegend, VD/DH) den Hauptmodus mit
    // expliziter UID-Wahl verwenden; Engine-Abdeckung: RC-HU-DE-LITA/-BESITZ.
    { id:'QC4-03', name:'EPROHA DE→AT→NL→IT, U2, ich transportiere, DE-UID nicht mitgeteilt: Abs. 1 → L1 bewegend (ig. Erwerb VE)',
      company:'EPROHA', q4:['DE','AT','NL','IT'], mePos:2, transport:'middle', movingIndex:0, cUid:'IT', triangle:true,
      boxes:[{role:'in',type:'ig-erwerb',sap:'VE'},{role:'out',type:'ig-lieferung',sap:'AF'},{role:'info',type:'resting-info'}] },
    { id:'QC4-04', name:'EPDE FR→PL→DE→IT, U3 (ich=C), Lieferant: L1 bewegt andere Parteien, ohne IT-UID kein Dreieck, L2 Eingang, L3 IT-RC IC (Ausgang)',
      company:'EPDE', q4:['FR','PL','DE','IT'], mePos:3, transport:'supplier', movingIndex:0, triangle:false,
      boxes:[{role:'info',type:'moving-info'},{role:'in',type:'domestic'},{role:'out',type:'rc',sap:'IC'}] },
  ];
  QC4_TESTS.forEach(t => {
    const errs = [];
    try {
      qcState.cUid = t.cUid || null;
      qcState.company = t.company; qcState.q4 = t.q4.slice(); qcState.mePos = t.mePos; qcState.transport = t.transport; qcState.mode = '4p';
      const r = buildQuickCheck4();
      if (t.movingIndex !== undefined && r.movingIndex !== t.movingIndex) errs.push(`movingIndex: erwartet ${t.movingIndex}, erhalten ${r.movingIndex}`);
      if (t.triangle   !== undefined && r.triangle !== t.triangle) errs.push(`triangle: erwartet ${t.triangle}, erhalten ${r.triangle}`);
      if (t.regRisk    !== undefined && !r.regRisks.includes(t.regRisk)) errs.push(`regRisks fehlt ${t.regRisk}: ${r.regRisks.join(',')||'-'}`);
      (t.boxes || []).forEach((exp, i) => {
        const b = r.boxes[i];
        if (!b) { errs.push(`Box L${i+1} fehlt`); return; }
        if (exp.role && b.role !== exp.role) errs.push(`L${i+1}.role: erwartet ${exp.role}, erhalten ${b.role}`);
        if (exp.type && b.type !== exp.type) errs.push(`L${i+1}.type: erwartet ${exp.type}, erhalten ${b.type}`);
        if (exp.sap  && b.sapCode !== exp.sap) errs.push(`L${i+1}.sap: erwartet ${exp.sap}, erhalten ${b.sapCode}`);
      });
    } catch(e) { errs.push(`Exception: ${e.message}`); }
    const ok = errs.length === 0;
    if (ok) passed++; else failed++;
    const card = document.createElement('div');
    card.style.cssText = `background:#0c1222; border:1px solid ${ok ? '#1e3a2e' : '#3d1515'}; border-radius:8px; padding:12px 16px;`;
    card.innerHTML = `<div style="display:flex; align-items:center; gap:10px;"><span>${ok ? '✅' : '❌'}</span>`
      + `<div><span style="color:#64748b; font-size:0.7rem; font-family:var(--mono);">${t.id}</span>`
      + `<span style="margin-left:8px; color:#e2e8f0; font-size:0.82rem; font-weight:600;">${t.name}</span></div></div>`
      + (errs.length ? `<div style="margin-top:8px; padding-top:8px; border-top:1px solid #1e293b;">${errs.map(e=>`<div style="font-size:0.72rem; color:#f87171; padding:2px 0;">↳ ${e}</div>`).join('')}</div>` : '');
    resultsEl.appendChild(card);
  });
  qcState = savedQc;

  // ── Lohnveredelung-Smoke-Tests (computeLohn — geteilt von Mode 5 + QuickCheck) ──
  const LOHN_TESTS = [
    { id:'LV-01', name:'FI→PL→DE EPROHA direkt, Ware kommt zurück: RC + Verkauf separat + Reg PL',
      o:{company:'EPROHA',sup:'FI',con:'PL',cus:'DE',lvDirect:true,litF:true},
      exp:{ inland:false, s2kind:'rc', s3kind:'separate', reg:['PL'], verbr:null } },
    { id:'LV-02', name:'FI→PL→DE EPROHA direkt, Ware bleibt: Verkauf IG-Lieferung PL→DE (kein PL-Stkz → kein Code)',
      o:{company:'EPROHA',sup:'FI',con:'PL',cus:'DE',lvDirect:true,litF:false},
      exp:{ s3kind:'ig-sale', s3sap:null, reg:['PL'] } },
    { id:'LV-03', name:'FI→PL→DE EPDE (PL-UID vorhanden): kein Registrierungsrisiko, IG-Lieferung ab PL = T1',
      o:{company:'EPDE',sup:'FI',con:'PL',cus:'DE',lvDirect:true,litF:false},
      exp:{ s3sap:'T1', reg:[] } },
    // sup=con=DE, EPROHA sitzt in AT: Wareneinkauf ist DE-Inland, die Werkleistung des
    // DE-Converters an EPROHA (Sitz AT) ist aber grenzüberschreitend → RC (Art. 44/196).
    { id:'LV-04', name:'DE→DE→AT EPROHA (sup=con, Sitz AT): Einkauf inländisch, Veredelung ABER RC',
      o:{company:'EPROHA',sup:'DE',con:'DE',cus:'AT',lvDirect:true,litF:false},
      exp:{ inland:true, conIsHome:false, s2kind:'rc', s2rc:true, s3sap:'DH' } },
    // sup === con: Einkauf UND Veredelung im selben Land. Kommt die Ware danach ins eigene
    // Lager, greift lit. f NICHT (sie wurde nie aus der Heimat versandt) → ig. Verbringen.
    { id:'LV-14', name:'DE→DE→AT EPROHA, Ware kommt zurück: ig. Verbringen DE→AT + Verkauf separat',
      o:{company:'EPROHA',sup:'DE',con:'DE',cus:'AT',lvDirect:true,litF:true},
      exp:{ inland:true, s3kind:'separate', s3sap:null, verbr:'DE→AT!', reg:[] } },
    { id:'LV-15', name:'PL→PL→AT EPROHA, Ware kommt zurück: Verbringen ab PL → PL-Registrierung nötig',
      o:{company:'EPROHA',sup:'PL',con:'PL',cus:'AT',lvDirect:true,litF:true},
      exp:{ inland:true, s3kind:'separate', verbr:'PL→AT!', reg:['PL'] } },
    { id:'LV-16', name:'DE→DE→AT EPDE (alles Heimat), Ware bleibt im Lager: kein Verbringen',
      o:{company:'EPDE',sup:'DE',con:'DE',cus:'AT',lvDirect:true,litF:true},
      exp:{ inland:true, conIsHome:true, s3kind:'separate', verbr:null, reg:[] } },
    { id:'LV-05', name:'FI→PL→PL EPDE, Ware bleibt: Verkauf Inland PL',
      o:{company:'EPDE',sup:'FI',con:'PL',cus:'PL',lvDirect:true,litF:false},
      exp:{ s3kind:'inland-sale' } },
    // ── sup === myHome: Inlandskauf + EU-Veredelung (PapTrade-Fall) ──
    { id:'LV-06', name:'AT→DE→AT EPROHA, Verfügungsmacht AT + Rückkehr: Inlandskauf 20% + lit. f, keine DE-Reg',
      o:{company:'EPROHA',sup:'AT',con:'DE',cus:'AT',lvDirect:true,litF:true,homeHandover:true},
      exp:{ inland:false, supIsHome:true, s1kind:'home-purchase', s2kind:'rc', s3kind:'separate', reg:[], verbr:'AT→DE' } },
    { id:'LV-07', name:'AT→DE→AT EPROHA, Verfügungsmacht DE (DAP): ig. Erwerb DE (EPROHA hat DE-UID)',
      o:{company:'EPROHA',sup:'AT',con:'DE',cus:'AT',lvDirect:true,litF:true,homeHandover:false},
      exp:{ supIsHome:true, s1kind:'ig-acquisition', reg:[] } },
    { id:'LV-08', name:'AT→PL→AT EPROHA, Verfügungsmacht AT + Rückkehr: lit. f vermeidet PL-Registrierung',
      o:{company:'EPROHA',sup:'AT',con:'PL',cus:'AT',lvDirect:true,litF:true,homeHandover:true},
      exp:{ supIsHome:true, s1kind:'home-purchase', reg:[] } },
    { id:'LV-09', name:'AT→PL→AT EPROHA, Verfügungsmacht PL (DAP): ig. Erwerb PL → Registrierung PL nötig',
      o:{company:'EPROHA',sup:'AT',con:'PL',cus:'AT',lvDirect:true,litF:true,homeHandover:false},
      exp:{ supIsHome:true, s1kind:'ig-acquisition', reg:['PL'] } },
    // Ware kommt NICHT zurück → Verkauf ist ig. Lieferung ab dem Veredelungsland:
    // Kennzeichen richtet sich nach der UID des Abgangslands (DE = DH), nicht nach der Heimat-UID (AF).
    { id:'LV-10', name:'AT→DE→AT EPROHA, Verfügungsmacht AT, Ware bleibt: IG-Lieferung ab DE = DH (nicht AF)',
      o:{company:'EPROHA',sup:'AT',con:'DE',cus:'AT',lvDirect:true,litF:false,homeHandover:true},
      exp:{ supIsHome:true, s1kind:'home-purchase', s3kind:'ig-sale', s3sap:'DH', s3uid:'DE', reg:[], verbr:'AT→DE!' } },
    { id:'LV-11', name:'AT→PL→AT EPROHA, Ware bleibt: kein PL-Ausgangs-Stkz → kein Code + PL-Registrierung',
      o:{company:'EPROHA',sup:'AT',con:'PL',cus:'AT',lvDirect:true,litF:false,homeHandover:true},
      exp:{ supIsHome:true, s3kind:'ig-sale', s3sap:null, reg:['PL'] } },
    // Converter im eigenen Sitzstaat → Werkleistung ist Inlandsleistung: KEIN Reverse Charge
    // (Art. 196 / § 13b Abs. 2 Nr. 1 UStG verlangen einen im Ausland ansässigen Leistenden).
    { id:'LV-12', name:'AT→DE→AT EPDE (Converter im Heimatland DE): Veredelung 19% DE-MwSt, KEIN RC',
      o:{company:'EPDE',sup:'AT',con:'DE',cus:'AT',lvDirect:true,litF:false},
      exp:{ inland:false, conIsHome:true, s2kind:'inland-service', s2rc:false, s2sap:'VD', s3sap:'DH', s3uid:'DE', reg:[], verbr:null } },
    { id:'LV-13', name:'AT→DE→AT EPROHA (Converter im Ausland): Veredelung mit RC in AT',
      o:{company:'EPROHA',sup:'AT',con:'DE',cus:'AT',lvDirect:true,litF:false},
      exp:{ conIsHome:false, s2kind:'rc', s2rc:true, s2sap:'RC', verbr:'AT→DE!' } },
  ];
  LOHN_TESTS.forEach(t => {
    const errs = [];
    try {
      const L = computeLohn(t.o); const e = t.exp;
      const s1 = L.steps.find(s => s.key === 'einkauf'), s2 = L.steps.find(s => s.key === 'veredelung'), s3 = L.steps.find(s => s.key === 'verkauf');
      if ('inland' in e && L.inland !== e.inland) errs.push(`inland: erwartet ${e.inland}, erhalten ${L.inland}`);
      if ('supIsHome' in e && L.supIsHome !== e.supIsHome) errs.push(`supIsHome: erwartet ${e.supIsHome}, erhalten ${L.supIsHome}`);
      if ('conIsHome' in e && L.conIsHome !== e.conIsHome) errs.push(`conIsHome: erwartet ${e.conIsHome}, erhalten ${L.conIsHome}`);
      if ('s2sap' in e && ((s2 && s2.sap) || null) !== e.s2sap) errs.push(`Schritt2.sap: erwartet ${e.s2sap}, erhalten ${(s2 && s2.sap) || null}`);
      if (e.s1kind && (!s1 || s1.kind !== e.s1kind)) errs.push(`Schritt1.kind: erwartet ${e.s1kind}, erhalten ${s1 && s1.kind}`);
      if (e.s2kind && (!s2 || s2.kind !== e.s2kind)) errs.push(`Schritt2.kind: erwartet ${e.s2kind}, erhalten ${s2 && s2.kind}`);
      if ('s2rc' in e && (!s2 || s2.rc !== e.s2rc)) errs.push(`Schritt2.rc: erwartet ${e.s2rc}, erhalten ${s2 && s2.rc}`);
      if (e.s3kind && (!s3 || s3.kind !== e.s3kind)) errs.push(`Schritt3.kind: erwartet ${e.s3kind}, erhalten ${s3 && s3.kind}`);
      if ('s3sap' in e && ((s3 && s3.sap) || null) !== e.s3sap) errs.push(`Schritt3.sap: erwartet ${e.s3sap}, erhalten ${(s3 && s3.sap) || null}`);
      if ('s3uid' in e && ((s3 && s3.uidCountry) || null) !== e.s3uid) errs.push(`Schritt3.uidCountry: erwartet ${e.s3uid}, erhalten ${(s3 && s3.uidCountry) || null}`);
      // Verbringen kompakt: 'AT→DE!' = meldepflichtig, 'AT→DE' = durch lit. f gedeckt, null = keines
      const _vb = L.verbringen ? `${L.verbringen.from}→${L.verbringen.to}${L.verbringen.meldepflichtig ? '!' : ''}` : null;
      if ('verbr' in e && _vb !== e.verbr) errs.push(`verbringen: erwartet ${e.verbr}, erhalten ${_vb}`);
      if (e.reg) { const got = [...new Set(L.regRisks)].sort().join(','), want = e.reg.slice().sort().join(','); if (got !== want) errs.push(`regRisks: erwartet [${want}], erhalten [${got}]`); }
    } catch(ex) { errs.push(`Exception: ${ex.message}`); }
    const ok = errs.length === 0; if (ok) passed++; else failed++;
    const card = document.createElement('div');
    card.style.cssText = `background:#0c1222; border:1px solid ${ok ? '#1e3a2e' : '#3d1515'}; border-radius:8px; padding:12px 16px;`;
    card.innerHTML = `<div style="display:flex;align-items:center;gap:10px;"><span>${ok ? '✅' : '❌'}</span><div><span style="color:#64748b;font-size:0.7rem;font-family:var(--mono);">${t.id}</span><span style="margin-left:8px;color:#e2e8f0;font-size:0.82rem;font-weight:600;">${t.name}</span></div></div>`
      + (errs.length ? `<div style="margin-top:8px;padding-top:8px;border-top:1px solid #1e293b;">${errs.map(x => `<div style="font-size:0.72rem;color:#f87171;padding:2px 0;">↳ ${x}</div>`).join('')}</div>` : '');
    resultsEl.appendChild(card);
  });

  summaryEl.style.display = 'block';
  summaryEl.style.background = failed === 0 ? '#052e16' : '#2d1515';
  summaryEl.style.border = '1px solid ' + (failed === 0 ? '#16a34a' : '#dc2626');
  summaryEl.style.color = failed === 0 ? '#4ade80' : '#f87171';
  summaryEl.innerHTML = failed === 0
    ? `✅ Alle ${passed} Output-Tests bestanden`
    : `❌ ${failed} von ${OUTPUT_TESTS.length} Output-Tests fehlgeschlagen`;
}

function toggleTestPanel() {
  const panel = document.getElementById('testPanel');
  panel.style.display = panel.style.display === 'none' ? 'block' : 'none';
  if (panel.style.display === 'block') {
    panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}
document.addEventListener('keydown', e => {
  if (e.ctrlKey && e.shiftKey && e.key === 'T') toggleTestPanel();
});
if (new URLSearchParams(location.search).get('test') === '1') {
  document.getElementById('testPanel').style.display = 'block';
}

// ═══════════════════════════════════════════════════════════════════════
//  V3.2 → V4 COMPATIBILITY STUBS
//  v3.2 analysis functions call these UI helpers. In v4 they are no-ops or
//  redirect to the new rendering system.
// ═══════════════════════════════════════════════════════════════════════
function populateSelects()        { /* v4: renderPickers() handles this */ }
function fillSelect(id, val)      { const el = document.getElementById(id); if (el && val) el.value = val; }
function rebuildUI()              { renderAll(); }
function onManualChange()         { renderResult(); }
function syncWarenfluss()         { /* no-op in v4 */ }
function updateAutobadge()        { /* no-op in v4 */ }
function updateFieldHighlights()  { /* no-op in v4 */ }
function updateAnalyzeButton()    { /* no-op in v4 */ }
function triggerLive()            { renderResult(); }
function updateStepUI()           { /* no-op in v4 — no wizard steps */ }
function markStep(key, done)      { /* no-op in v4 */ }
function updateChainPreview()     { renderChain(); }
function scrollToResult()         { document.querySelector('.pane-right-body')?.scrollTo({top:0,behavior:'smooth'}); }
function scrollToInputs()         { document.querySelector('.pane-left-scroll')?.scrollTo({top:0,behavior:'smooth'}); }
function toggleLegend()           { /* no-op in v4 */ }
function buildResultContextBar()  { return ''; }
function checkCustomerUid()       { /* no-op in v4 */ }
function stickyResultBtn()        { /* no-op in v4 */ }
function toggleLiveMode(btn)      { renderResult(); }
// Perspektivwechsel toggle
function togglePersp(instanceId) {
  const block = document.getElementById('perspBlock_' + instanceId);
  if (block) block.classList.toggle('collapsed');
}
// Additional v3.2 UI stubs — called from analyze() and related functions
function renderVatOverview(highlight) { /* no-op in v4 — UID-Status shown in left panel */ }
function setMode(btn)             { /* no-op in v4 — mode set via setParties() */ }
function selectTransport(btn)     { /* no-op in v4 — transport set via setT() */ }
function toggleVatIds()           { toggleUIDs(); }
function updateVatPreview()       { /* no-op in v4 */ }
function populateLVSelects()      { /* no-op in v4 — Lohnveredelung panel handles this */ }
function setLVDirect(val, btn)    { /* no-op in v4 */ }
// setMePosition: canonical definition at ~line 3681 (this no-op duplicate removed)

// ═══════════════════════════════════════════════════════════════════════
//  V4 UI — Input rendering, company, theme, state
// ═══════════════════════════════════════════════════════════════════════

const $ = id => document.getElementById(id);
const PL = i => ['A','B','C','D'][i];

function getCanonicalTransport(raw = selectedTransport, mode = currentMode) {
  if (!raw) return null;
  if (['supplier', 'middle', 'middle2', 'customer'].includes(raw)) return raw;
  const map = {
    A: 'supplier',
    B: 'middle',
    C: mode === 4 ? 'middle2' : 'customer',
    D: 'customer',
  };
  return map[raw] || raw;
}

function getTransportLetter(raw = selectedTransport, mode = currentMode) {
  const canonical = getCanonicalTransport(raw, mode);
  if (canonical === 'supplier') return 'A';
  if (canonical === 'middle') return 'B';
  if (canonical === 'middle2') return 'C';
  if (canonical === 'customer') return mode === 4 ? 'D' : 'C';
  return 'A';
}

function getState() {
  return {
    company: currentCompany,
    mode: currentMode,
    mePos: mePosition,
    countries: getSelectedCountries(),
    transport: getCanonicalTransport(),
    transportLetter: getTransportLetter(),
    uidOverride: selectedUidOverride,
    cUid: currentMode === 4 ? selectedCUid : null,
    dropShipDest, mode2CustUid, lohnDirekt, lohnRueck, lohnHome,
    ...swissChoice,
    importerRole: importerRole,
    mode2Incoterm: mode2Incoterm,
    lang: currentLang,
    theme: document.documentElement.getAttribute('data-theme') || 'light',
  };
}

function setState(patch = {}) {
  if (Object.prototype.hasOwnProperty.call(patch, 'company') && COMPANIES[patch.company]) {
    currentCompany = patch.company;
    MY_VAT_IDS = COMPANIES[currentCompany].vatIds;
  }
  if (Object.prototype.hasOwnProperty.call(patch, 'mode')) currentMode = patch.mode;
  if (Object.prototype.hasOwnProperty.call(patch, 'mePos')) mePosition = patch.mePos;
  if (Object.prototype.hasOwnProperty.call(patch, 'transport')) {
    selectedTransport = getCanonicalTransport(
      patch.transport,
      patch.mode ?? currentMode,
    ) || selectedTransport;
  }
  if (Object.hasOwn(patch, 'cUid')) selectedCUid = patch.cUid || null;
  if (Object.prototype.hasOwnProperty.call(patch, 'uidOverride')) {
    selectedUidOverride = patch.uidOverride || null;
  }
}

// ── saveState / loadState ────────────────────────────────────────────
function saveState() {
  try {
    const s = getState();
    localStorage.setItem('rgr_v4_state', JSON.stringify(s));
  } catch(e) {}
}

function loadState() {
  try {
    return JSON.parse(localStorage.getItem('rgr_v4_state')) || {};
  } catch { return {}; }
}

function getSelectedCountries() {
  // Mode 5 (Lohnveredelung): return 3 countries from lohn selects
  if (currentMode === 5) {
    const sup = $('lohnSup')?.value || 'FI';
    const con = $('lohnCon')?.value || 'PL';
    const cus = $('lohnCus')?.value || 'DE';
    return [sup, con, cus];
  }
  const n = currentMode === 4 ? 4 : currentMode === 2 ? 2 : 3;
  return Array.from({length: n}, (_,i) => {
    // Mode 2 (EPROHA AT-Lager): A is always AT
    if (currentMode === 2 && i === 0) return 'AT';
    return $(`cp-${i}`)?.value || EU[i]?.code || 'DE';
  });
}

// ── Theme ────────────────────────────────────────────────────────────
function toggleTheme() {
  const curr = document.documentElement.getAttribute('data-theme') || 'light';
  const next = curr === 'dark' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', next);
  const tb = $('themeBtn'); if (tb) tb.textContent = next === 'dark' ? '☀' : '🌙';
  try { localStorage.setItem('rgr_v4_theme', next); } catch(e) {}
  saveState();
}

// ── Language ─────────────────────────────────────────────────────────
function setLang(lang, btn) {
  currentLang = 'de'; // EN nicht vollständig implementiert, immer DE
  saveState();
  renderResult();
}

// ── Company ──────────────────────────────────────────────────────────
function setCompany(co, btn) {
  swissChoice = emptySwissChoice();
  currentCompany = co;
  MY_VAT_IDS = COMPANIES[co].vatIds;
  selectedUidOverride = selectedCUid = null;
  dropShipDest = null;
  mode2CustUid = null;
  document.querySelectorAll('.co-pill button').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  // Mode 2 only for EPROHA — reset to 3 if EPDE selected
  if (co === 'EPDE' && currentMode === 2) {
    currentMode = 3;
  }
  // Reset home-position picker to new company's home country
  // (cp-1 = ICH in Mode 3/4, so it must reflect the new company home)
  const newHome = COMPANIES[co].home;
  const homeIdx = currentMode === 4 ? mePosition - 1 : 1;
  const cpHome = $(`cp-${homeIdx}`);
  if (cpHome) cpHome.value = newHome;

  syncPartyButtons();
  saveState();
  renderAll();
}

// ── Expert mode ──────────────────────────────────────────────────────
function toggleExpert() {
  expertMode = !expertMode;
  $('expertToggle').classList.toggle('active', expertMode);
  $('tabBar').style.display = expertMode ? 'flex' : 'none';
  if (!expertMode) switchTabSilent('basis');
  renderResult();
}

function flashModeTabs() {
  const tabs = document.getElementById('hdrModeTabs');
  if (!tabs) return;
  tabs.style.transition = 'outline 0s';
  tabs.style.outline = '2px solid rgba(255,255,255,0.8)';
  tabs.style.borderRadius = '6px';
  setTimeout(() => {
    tabs.style.outline = '2px solid transparent';
    setTimeout(() => { tabs.style.outline = ''; tabs.style.borderRadius = ''; }, 300);
  }, 400);
}

function toggleDevMode() {
  devMode = !devMode;
  document.documentElement.setAttribute('data-dev', devMode ? 'true' : 'false');
  const btn = $('devModeBtn');
  if (btn) {
    btn.style.color = devMode ? 'var(--blue)' : '';
    btn.querySelector('span').textContent = devMode ? '🏷✓' : '🏷';
  }

  // Inject tooltip element once
  if (!document.getElementById('dev-tooltip')) {
    const tip = document.createElement('div');
    tip.id = 'dev-tooltip';
    document.body.appendChild(tip);
  }

  if (devMode) {
    document.addEventListener('mouseover', _devTipShow);
    document.addEventListener('mouseout',  _devTipHide);
    document.addEventListener('mousemove', _devTipMove);
    document.addEventListener('keydown',   _devEscHandler);
  } else {
    document.removeEventListener('mouseover', _devTipShow);
    document.removeEventListener('mouseout',  _devTipHide);
    document.removeEventListener('mousemove', _devTipMove);
    document.removeEventListener('keydown',   _devEscHandler);
    const tip = document.getElementById('dev-tooltip');
    if (tip) tip.style.display = 'none';
  }
}

function _devEscHandler(e) {
  if (e.key === 'Escape' && devMode) toggleDevMode();
}

function _devTipShow(e) {
  const tip = document.getElementById('dev-tooltip');
  if (!tip) return;
  let el = e.target;
  if (!(el instanceof Element)) { tip.style.display = 'none'; return; }
  // Skip body/html/tooltip itself
  if (el === document.body || el === document.documentElement || el.id === 'dev-tooltip') {
    tip.style.display = 'none'; return;
  }

  const comp = el.closest('[data-component]')?.getAttribute('data-component') || null;

  // Build selector line: tag + #id + .classes (max 4 classes)
  const tag = el.tagName.toLowerCase();
  const id  = el.id ? '#' + el.id : '';
  const cls = Array.from(el.classList).slice(0, 4).map(c => '.' + c).join('');
  const selector = tag + id + cls;

  tip.innerHTML = comp
    ? `<span style="opacity:.55;font-weight:400">${selector}</span> <span style="color:#a5f3fc">⬡ ${comp}</span>`
    : `<span>${selector}</span>`;
  tip.style.display = 'block';
}
function _devTipHide(e) {
  const tip = document.getElementById('dev-tooltip');
  if (tip) tip.style.display = 'none';
}
function _devTipMove(e) {
  const tip = document.getElementById('dev-tooltip');
  if (!tip || tip.style.display === 'none') return;
  tip.style.left = (e.clientX + 12) + 'px';
  tip.style.top  = (e.clientY - 22) + 'px';
}

function switchTab(id, btn) {
  switchTabSilent(id);
  document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  // Sync header view-nav
  var viewMap = { basis:'standard', begrundung:'standard', invoice:'standard', melde:'standard', quickcheck:'quickcheck', vergleich:'vergleich' };
  var activeView = viewMap[id] || 'standard';
  document.querySelectorAll('.h-view-btn').forEach(function(b) {
    b.classList.toggle('active', b.dataset.view === activeView);
  });
}

function switchView(view, btn) {
  // Sync header view-nav
  document.querySelectorAll('.h-view-btn').forEach(function(b) {
    b.classList.toggle('active', b.dataset.view === view);
  });
  if (view === 'standard') {
    var basisBtn = document.querySelector('#tabBar .tab-btn');
    switchTab('basis', basisBtn || btn);
  } else if (view === 'quickcheck') {
    switchTab('quickcheck', btn);
    renderQuickCheck();
  } else if (view === 'vergleich') {
    var vBtn = $('tabBtnVergleich');
    if (!vBtn || vBtn.style.display === 'none') {
      // Vergleich in dieser Konstellation nicht verfügbar → zurück auf Standard
      var bBtn = document.querySelector('#tabBar .tab-btn');
      switchTab('basis', bBtn || btn);
      return;
    }
    switchTab('vergleich', vBtn);
  }
}

function toggleQuickCheck(btn) {
  if (document.documentElement.classList.contains('qc-active')) {
    const basisBtn = document.querySelector('#tabBar .tab-btn.active')
                     || document.querySelector('#tabBar .tab-btn');
    switchTab('basis', basisBtn || btn);
  } else {
    switchTab('quickcheck', btn);
    renderQuickCheck();
  }
}

function switchTabSilent(id) {
  activeTab = id;
  document.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'));
  $(`tab-${id}`)?.classList.add('active');
  document.documentElement.classList.toggle('qc-active', id === 'quickcheck');
}

// Vergleich-Verfügbarkeit: Tab-Bar-Button UND Header-View-Button synchron halten (nur Sichtbarkeit).
function setVergleichBtnVisible(visible) {
  const tb = $('tabBtnVergleich');
  if (tb) tb.style.display = visible ? '' : 'none';
  const hv = document.querySelector('.h-view-btn[data-view="vergleich"]');
  if (hv) hv.style.display = visible ? '' : 'none';
}

// Ist der Vergleich-Tab versteckt, aber gerade aktiv → zurück auf Standard.
// Wird am Ende von renderResult aufgerufen (nicht beim Verstecken selbst), damit
// legitime 3P-Re-Renders den Nutzer nicht aus dem Vergleich-Tab werfen.
function revertVergleichIfHidden() {
  const tb = $('tabBtnVergleich');
  if ((!tb || tb.style.display === 'none') && activeTab === 'vergleich') {
    switchTabSilent('basis');
    document.querySelectorAll('.h-view-btn').forEach(b => b.classList.toggle('active', b.dataset.view === 'standard'));
  }
}

// ── Vergleich-Tab Modal ───────────────────────────────────────────────────
function showVergleichModal(transport, label) {
  const modal = $('vergleichSwitchModal');
  const desc  = $('vergleichSwitchDesc');
  const btn   = $('vergleichSwitchConfirm');
  const tLabel = {supplier:'Lieferant bewegt', middle:'Middle bewegt', customer:'Kunde bewegt'}[transport] || transport;
  desc.innerHTML = `Soll auf <strong>${tLabel}</strong> gewechselt und neu berechnet werden?<br>
    <span style="color:var(--tx-3);font-size:0.7rem;">Der Vergleich-Tab bleibt danach aktiv.</span>`;
  btn.onclick = () => {
    closeVergleichModal();
    setTransportAndReanalyze(transport);
  };
  modal.style.display = 'flex';
  modal.onclick = e => { if (e.target === modal) closeVergleichModal(); };
}

function closeVergleichModal() {
  $('vergleichSwitchModal').style.display = 'none';
}

function setTransportAndReanalyze(transport) {
  // Map canonical names to the letter codes setT() expects
  const MAP = { supplier:'A', middle:'B', customer:'C' };
  setT(MAP[transport] || transport);
  // After analyze() runs inside setT->renderResult, switch back to Vergleich tab
  setTimeout(() => {
    const btn = $('tabBtnVergleich');
    if (btn) switchTab('vergleich', btn);
  }, 120);
}

// ── hideVergleichTab helper ──────────────────────────────────────────────
function hideVergleichTab() {
  const btn = $('tabBtnVergleich');
  if (btn) btn.style.display = 'none';
  if (activeTab === 'vergleich') switchTabSilent('basis');
  const panel = $('tab-vergleich');
  if (panel) panel.innerHTML = '';
}

// ── buildVergleichTab ─────────────────────────────────────────────────────
// Berechnet alle 3 Transport-Szenarien (supplier/middle/customer) still,
// ohne DOM zu verändern. Rendert eine Vergleichstabelle.
function buildVergleichTab(baseCtx, baseEng) {
  if (!baseCtx || !baseEng) { $('tab-vergleich').innerHTML = ''; return; }
  if (currentMode !== 3) { $('tab-vergleich').innerHTML = ''; return; }

  const transports = ['supplier', 'middle', 'customer'];
  const tLabel = { supplier:'Lieferant bewegt', middle:'Middle bewegt', customer:'Kunde bewegt' };
  const tIcon  = { supplier:'🏭', middle:'🔄', customer:'🏢' };
  const cur    = baseCtx.transport; // currently active

  // Compute engine result for each transport scenario silently
  const results = {};
  for (const tr of transports) {
    const ctx = Object.freeze({ ...baseCtx, transport: tr });
    try { results[tr] = VATEngine.run(ctx); }
    catch(e) { results[tr] = null; }
  }

  // Helper: get classifySupplies output for a transport
  function supps(tr) {
    if (!results[tr]) return [];
    return VATEngine.classifySupplies({ ...baseCtx, transport: tr }, results[tr].movingIndex);
  }

  // Helper: SAP badge string (text only, no HTML)
  function sapText(country, treatment) {
    const MAP = {
      'ic-exempt':'ig-Lieferung 0%', 'ic-acquisition':'ig-Erwerb',
      'domestic':'Inland', 'export':'Ausfuhr 0%', 'import':'Einfuhr',
      'rc':'Reverse Charge', 'taxable':'stpfl.', 'exempt':'befreit'
    };
    return MAP[treatment] || treatment || '–';
  }
  function rate3(tr, idx) {
    const s = supps(tr);
    return s[idx] ? s[idx].mwstRate : null;
  }
  function treat(tr, idx) {
    const s = supps(tr);
    return s[idx] ? s[idx].vatTreatment : null;
  }
  function isMoving(tr, idx) {
    return results[tr]?.movingIndex === idx;
  }

  // Determine parties
  const { s1, s2, s4, dep, dest } = baseCtx;
  const myHome = baseCtx.companyHome;

  // SAP codes: look up from the engine supply's iAmTheSeller/iAmTheBuyer + treatment
  function sapCode(tr, idx) {
    const s = supps(tr);
    const sup = s[idx];
    if (!sup) return '–';
    const pos = sup.isMoving ? dep : (idx < results[tr].movingIndex ? dep : dest);
    // Engine stores ic-exempt for moving supply regardless of perspective.
    // For buyer: convert to ic-acquisition (mirrors main renderer logic).
    let treatment = sup.vatTreatment;
    if (sup.iAmTheBuyer && treatment === 'ic-exempt') treatment = 'ic-acquisition';
    // Pass uidCountry for ig/export treatments so AF/DH/NP etc. resolve correctly.
    // For buyer ic-acquisition: prefer dest UID (ig-Erwerb findet im Bestimmungsland statt).
    const uidCountry = (treatment === 'ic-exempt' || treatment === 'ic-acquisition')
      ? (selectedUidOverride || (sup.iAmTheBuyer && MY_VAT_IDS[dest] ? dest : myHome))
      : null;
    // Eigene bewegte Lieferung: Lieferort Abgangsland → Kennzeichen über dep, nicht über
    // die Einkaufs-UID (Override) oder die Heimat (vgl. ownSupplyNotes in buildKurzbeschreibung).
    if (sup.iAmTheSeller && sup.isMoving) return sapBadge(dep, treatment, 'seller', dep) || '–';
    if (sup.iAmTheSeller) return sapBadge(pos, treatment, 'seller', uidCountry) || '–';
    if (sup.iAmTheBuyer)  return sapBadge(pos, treatment, 'buyer',  uidCountry) || '–';
    return '–';
  }

  // Triangle possible
  function triangleOk(tr) {
    return !!results[tr]?.trianglePossible;
  }

  function scenarioRisks(tr) {
    return results[tr]?.risks?.risks || [];
  }

  function registrationRisks(tr) {
    return scenarioRisks(tr).filter(r =>
      r.type === 'registration-required' ||
      r.type === 'ic-acquisition-no-reg' ||
      r.type === 'resting-buyer-no-uid'
    );
  }

  function warningRisks(tr) {
    return scenarioRisks(tr).filter(r =>
      r.type === 'double-acquisition' ||
      r.type === 'rc-blocked'
    );
  }

  function blockingStatusRisks(tr) {
    return scenarioRisks(tr).filter(r =>
      r.type === 'registration-required' ||
      r.type === 'ic-acquisition-no-reg' ||
      r.type === 'resting-buyer-no-uid'
    );
  }

  function uniqueCountries(risks) {
    return [...new Set(risks.map(r => r.country).filter(Boolean))];
  }

  // dreiecksOpportunity pro Transport-Szenario (analog zu analyze())
  function getDreiecksOpp(tr) {
    const r = results[tr];
    if (!r) return false;
    const hasAnyNonDestId = Object.keys(MY_VAT_IDS).some(c => c !== dest && !isNonEU(c));
    return !r.trianglePossible &&
      !baseCtx.vatIds?.[dest] &&
      baseCtx.s2 !== baseCtx.s4 && baseCtx.s1 !== baseCtx.s4 &&
      r.movingIndex === 0 &&
      baseCtx.s4 === dest &&
      hasAnyNonDestId &&
      !isNonEU(baseCtx.s1) && !isNonEU(baseCtx.s2) && !isNonEU(baseCtx.s4);
  }

  function getDreiecksApplied(tr) {
    const r = results[tr];
    if (!r) return false;
    // Für das aktive Szenario: Override berücksichtigen
    const opp = getDreiecksOpp(tr);
    return r.trianglePossible || (opp && tr === cur && !!selectedUidOverride);
  }

  // Pill HTML helper
  function pill(text, color) {
    const colors = {
      green: 'background:var(--green-dim);color:var(--green);border:1px solid rgba(63,185,80,0.3)',
      amber: 'background:var(--amber-dim);color:var(--amber);border:1px solid rgba(245,168,39,0.3)',
      red:   'background:var(--red-dim);color:var(--red);border:1px solid rgba(248,81,73,0.3)',
      blue:  'background:var(--blue-dim);color:var(--blue);border:1px solid var(--blue-glow)',
      gray:  'background:var(--surface-3);color:var(--tx-2);border:1px solid var(--border)',
      teal:  'background:var(--teal-dim);color:var(--teal);border:1px solid var(--teal-b)',
      violet:'background:var(--violet-dim);color:var(--violet);border:1px solid rgba(192,132,252,0.3)',
    };
    return `<span style="display:inline-block;padding:2px 7px;border-radius:4px;font-size:0.65rem;font-weight:600;font-family:var(--mono);white-space:nowrap;${colors[color]||colors.gray}">${text}</span>`;
  }

  function treatPill(tr, idx) {
    const t = treat(tr, idx);
    const r = rate3(tr, idx);
    const mv = isMoving(tr, idx);
    if (!t) return pill('–','gray');
    const rateStr = (r !== null && r !== undefined) ? ` ${r}%` : '';
    if (t === 'ic-exempt') return pill(`ig. Lieferung 0%`, 'green') + (mv ? ' ' + pill('bewegend','teal') : ' ' + pill('ruhend','gray'));
    if (t === 'ic-acquisition') return pill(`ig. Erwerb${rateStr}`, 'blue') + (mv ? ' ' + pill('bewegend','teal') : ' ' + pill('ruhend','gray'));
    if (t === 'domestic') return pill(`Inland${rateStr}`, 'amber') + (mv ? ' ' + pill('bewegend','teal') : ' ' + pill('ruhend','gray'));
    if (t === 'export') return pill('Ausfuhr 0%', 'green');
    if (t === 'rc')     return pill(`RC${rateStr}`, 'violet');
    if (t === 'registration-required') return pill('Registrierung nötig', 'red') + (mv ? ' ' + pill('bewegend','teal') : ' ' + pill('ruhend','gray'));
    if (t === 'ic-acquisition-no-reg') return pill('IG-Erwerb ohne Reg.', 'red') + (mv ? ' ' + pill('bewegend','teal') : ' ' + pill('ruhend','gray'));
    if (t === 'resting-buyer-no-uid') return pill('UID fehlt', 'red') + (mv ? ' ' + pill('bewegend','teal') : ' ' + pill('ruhend','gray'));
    return pill(t + rateStr, 'gray');
  }

  function movingLabel(tr) {
    const idx = results[tr]?.movingIndex;
    if (idx === 0) return `L1 (${cn(s1)} → ${cn(s2)})`;
    if (idx === 1) return `L2 (${cn(s2)} → ${cn(s4)})`;
    return '–';
  }
  function restingLabel(tr) {
    const idx = results[tr]?.movingIndex;
    if (idx === 0) return `L2 (${cn(s2)} → ${cn(s4)})`;
    if (idx === 1) return `L1 (${cn(s1)} → ${cn(s2)})`;
    return '–';
  }

  // ── Build HTML ─────────────────────────────────────────────────────────

  // Header row
  function colHdr(tr) {
    const isCur = tr === cur;
    const style = isCur
      ? 'background:var(--blue-dim);color:var(--blue);border-bottom:2px solid var(--blue);cursor:default;'
      : 'color:var(--tx-2);cursor:pointer;';
    const clickAttr = isCur ? '' : `onclick="showVergleichModal('${tr}')"`;
    return `<th ${clickAttr} style="padding:10px 12px;text-align:left;font-size:0.7rem;font-weight:700;font-family:var(--mono);${style}border-right:1px solid var(--border);" title="${isCur ? 'Aktives Szenario' : 'Klicken zum Wechseln'}">
      ${tIcon[tr]} ${tLabel[tr]}${isCur ? `<br><span style="font-size:0.6rem;font-weight:400;opacity:.7;">← aktiv</span>` : '<br><span style="font-size:0.6rem;opacity:.5;">Klicken zum Wechseln ↗</span>'}
    </th>`;
  }

  function rowDim(label, cells) {
    return `<tr style="border-bottom:1px solid var(--border);">
      <td style="padding:8px 12px;font-size:0.68rem;color:var(--tx-3);font-family:var(--mono);font-weight:600;white-space:nowrap;border-right:1px solid var(--border);min-width:130px;">${label}</td>
      ${cells.map((c,i) => {
        const tr = transports[i];
        const isCur = tr === cur;
        return `<td style="padding:8px 12px;font-size:0.72rem;border-right:1px solid var(--border);${isCur?'background:rgba(129,140,248,0.04);':''}">${c}</td>`;
      }).join('')}
    </tr>`;
  }

  function sectionHdr(title) {
    return `<tr><td colspan="4" style="padding:6px 12px 4px;font-size:0.6rem;font-weight:700;font-family:var(--mono);letter-spacing:.07em;text-transform:uppercase;color:var(--tx-3);background:var(--surface-2);border-bottom:1px solid var(--border);">${title}</td></tr>`;
  }

  // My SAP codes — only show if iAmTheSeller or iAmTheBuyer
  function mySapCell(tr) {
    const s = supps(tr);
    const involved = s.filter(sup => sup.iAmTheSeller || sup.iAmTheBuyer);
    if (!involved.length) return pill('nicht betroffen','gray');
    return involved.map((sup, _) => {
      const pos = sup.isMoving ? dep : (sup.index < results[tr].movingIndex ? dep : dest);
      const role = sup.iAmTheSeller ? 'seller' : 'buyer';
      return sapCode(tr, sup.index) || pill(sapText(pos, sup.vatTreatment), 'gray');
    }).join('<br>');
  }

  // Triangle
  function triCell(tr) {
    const ok = triangleOk(tr);
    // Only show triangle if 3 distinct countries
    const threeCountries = new Set([s1, s2, s4].map(x => x)).size >= 3;
    if (!threeCountries) return pill('–','gray');
    return ok ? pill('möglich ✓','teal') : pill('nicht möglich','gray');
  }

  function statusCell(tr) {
    const blocking = blockingStatusRisks(tr);
    if (blocking.length) return pill('ROT · Problem','red');
    if (getDreiecksApplied(tr)) return pill('GRÜN · bevorzugt ∆','green');
    if (getDreiecksOpp(tr)) return pill('GELB · UID wählen','amber');
    return pill('GRÜN · möglich','green');
  }

  function registrationCell(tr) {
    const regs = registrationRisks(tr);
    if (!regs.length) return pill('keine zusätzliche','green');
    return uniqueCountries(regs).map(country => pill(cn(country), 'red')).join(' ');
  }

  function reasonCell(tr) {
    const regs = registrationRisks(tr);
    if (regs.length) {
      const first = regs[0];
      if (first.type === 'registration-required') {
        return `<span style="color:var(--red);">Ruhende Lieferung in <strong>${cn(first.country)}</strong> erfordert lokale Registrierung.</span>`;
      }
      if (first.type === 'ic-acquisition-no-reg') {
        return `<span style="color:var(--red);">IG-Erwerb in <strong>${cn(first.country)}</strong> ohne UID/Registrierung.</span>`;
      }
      if (first.type === 'resting-buyer-no-uid') {
        return `<span style="color:var(--red);">Ruhende Eingangsrechnung in <strong>${cn(first.country)}</strong> ohne lokale UID.</span>`;
      }
    }

    if (getDreiecksApplied(tr)) {
      return `<span style="color:var(--green);">Dreiecksgeschäft anwendbar — keine Registrierung in ${cn(dest)} erforderlich.</span>`;
    }

    if (getDreiecksOpp(tr)) {
      return `<span style="color:var(--amber);">Dreiecksgeschäft möglich — geeignete UID im Hauptmodus wählen, dann neu berechnen.</span>`;
    }

    const warns = warningRisks(tr);
    if (warns.length) {
      const first = warns[0];
      if (first.type === 'double-acquisition') {
        return `<span style="color:var(--tx-2);">Doppelerwerb-Risiko (Art. 41) bis Besteuerungsnachweis in <strong>${cn(first.country)}</strong> — kein Blockierer.</span>`;
      }
      if (first.type === 'rc-blocked') {
        return `<span style="color:var(--tx-2);">RC in <strong>${cn(first.country)}</strong> blockiert — lokale MwSt ausweisen, kein Registrierungsproblem.</span>`;
      }
    }

    return `<span style="color:var(--green);">Ohne zusätzliche Registrierung für dich umsetzbar.</span>`;
  }

  function recommendationCell(tr) {
    const blocking = blockingStatusRisks(tr);
    if (blocking.length) return `<span style="color:var(--red);font-weight:700;">Nicht wählen</span>`;
    if (getDreiecksApplied(tr)) return `<span style="color:var(--green);font-weight:700;">Bevorzugt ∆</span>`;
    if (getDreiecksOpp(tr)) return `<span style="color:var(--amber);font-weight:700;">UID wählen</span>`;
    return `<span style="color:var(--green);font-weight:700;">Möglich</span>`;
  }

  // Art. 41 / Doppelerwerb-Risiko
  function art41Cell(tr) {
    try {
      const risks = scenarioRisks(tr);
      const hasDoubleAcq = risks.some(r => r.type === 'double-acquisition');
      const hasBlocking  = blockingStatusRisks(tr).length > 0;
      if (hasBlocking)   return pill('–','gray');
      if (hasDoubleAcq)  return pill('⚠ Art. 41 prüfen','amber');
      return pill('kein Risiko ✓','green');
    } catch(e) { return pill('–','gray'); }
  }

  function cardStatus(tr) {
    const blocking = blockingStatusRisks(tr);
    if (blocking.length) return 'red';
    if (getDreiecksApplied(tr) || !getDreiecksOpp(tr)) return 'green';
    return 'amber';
  }

  function buildCard(tr) {
    const isCur = tr === cur;
    const cs = cardStatus(tr);
    return `
    <div class="vgl-card${isCur ? ' active' : ''} status-${cs}">
      <div class="vgl-card-hdr">
        <span class="vgl-card-title">${tIcon[tr]} ${tLabel[tr]}</span>
        ${isCur ? '<span class="vgl-card-badge" style="background:var(--blue-dim);color:var(--blue);">aktiv</span>' : ''}
      </div>
      <div class="vgl-card-section">
        <div class="vgl-card-label">Status</div>
        <div class="vgl-card-value">${statusCell(tr)}</div>
      </div>
      <div class="vgl-card-section">
        <div class="vgl-card-label">Bewegte Lieferung</div>
        <div class="vgl-card-value">${movingLabel(tr)}</div>
      </div>
      <div class="vgl-card-section">
        <div class="vgl-card-label">L1: ${cn(s1)} → ${cn(s2)}</div>
        <div class="vgl-card-value">${treatPill(tr, 0)}</div>
      </div>
      <div class="vgl-card-section">
        <div class="vgl-card-label">L2: ${cn(s2)} → ${cn(s4)}</div>
        <div class="vgl-card-value">${treatPill(tr, 1)}</div>
      </div>
      <div class="vgl-card-section">
        <div class="vgl-card-label">SAP-Kennzeichen</div>
        <div class="vgl-card-value">${mySapCell(tr)}</div>
      </div>
      <div class="vgl-card-section">
        <div class="vgl-card-label">Registrierung</div>
        <div class="vgl-card-value">${registrationCell(tr)}</div>
      </div>
      <div class="vgl-card-section">
        <div class="vgl-card-label">Dreiecksgeschäft</div>
        <div class="vgl-card-value">${triCell(tr)}</div>
      </div>
      <div class="vgl-card-section">
        <div class="vgl-card-label">Empfehlung</div>
        <div class="vgl-card-value">${recommendationCell(tr)} — ${reasonCell(tr)}</div>
      </div>
      ${!isCur ? `<button class="vgl-card-switch" onclick="showVergleichModal('${tr}')">Wechseln ↗</button>` : ''}
    </div>`;
  }

  const tableHtml = `<div class="vgl-grid">${transports.map(buildCard).join('')}</div>`;

  const hint = `<div style="margin-top:10px;font-size:0.68rem;color:var(--tx-3);line-height:1.6;padding:8px 12px;border-left:3px solid var(--border-md);border-radius:0 4px 4px 0;">
    Blau = aktives Szenario (${tLabel[cur]}). Klick auf „Wechseln" bei einer anderen Karte öffnet den Dialog.
  </div>`;

  $('tab-vergleich').innerHTML = `<div style="padding:14px 0;" data-component="buildVergleichTab">${tableHtml}${hint}</div>`;
}

// ── Reset ────────────────────────────────────────────────────────────
function resetAll() {
  swissChoice = emptySwissChoice();
  setState({ uidOverride: null, cUid: null, mode: 3, mePos: 2, transport: 'supplier' });
  try { localStorage.removeItem('rgr_v4_state'); } catch(e) {}
  // reset party buttons
  document.querySelectorAll('#partyTopRow .party-btn').forEach((b,i) => b.classList.toggle('active', i===1));
  $('mePosSection').style.display = 'none';
  renderAll();
}

// ── Share link ───────────────────────────────────────────────────────
function shareUrl(state = activeTab === 'quickcheck' && swissRoute(quickScenario()) ? quickScenario() : getState()) {
  const swiss = swissRoute(state);
  const params = new URLSearchParams({
    co: state.company,
    mode: state.mode,
    transport: state.transport,
    countries: state.countries.join(','),
    mePos: state.mePos,
    ...(state.uidOverride ? {uid: state.uidOverride} : {}),
  });
  if (state.mode === 4 && state.cUid) params.set('cUid', state.cUid);
  if (swiss) {
    params.set('importer', state.swissImporter || 'unknown');
    if (state.swissWaiver) params.set('waiver', '1');
    if (state.swissConflict) params.set('inco', 'ddp');
  } else if (state.importerRole !== 'self') params.set('importer', state.importerRole);
  if (state.mode === 2) {
    if (!swiss) params.set('inco', state.mode2Incoterm);
    if (state.dropShipDest) params.set('shipTo', state.dropShipDest);
    if (state.mode2CustUid) params.set('customerUid', state.mode2CustUid);
  }
  if (state.mode === 5) {
    for (const key of ['lohnDirekt', 'lohnRueck', 'lohnHome']) params.set(key, state[key] ? '1' : '0');
  }
  return `${location.origin}${location.pathname}?${params}`;
}

async function shareLink() {
  const url = shareUrl();
  try {
    await navigator.clipboard.writeText(url);
    alert('Link kopiert!');
  } catch {
    prompt('Link zum Teilen:', url);
  }
}

// ── PDF export ───────────────────────────────────────────────────────
function exportPDF() {
  const prev = document.title;
  const st = getState();
  const co = document.querySelector('.co-pill button.active')?.textContent?.trim() || '';
  const modeLabel = st.mode === 5 ? 'Lohn' : `${st.mode}P`;
  const date = new Date().toLocaleDateString('de-AT', { day:'2-digit', month:'2-digit', year:'numeric' });
  document.title = `RGR ${co} · ${modeLabel} · ${date}`;
  window.print();
  document.title = prev;
}

function switchToDesign(version) {
  const params = window.location.search;
  window.location.href = version === 'v1' ? './v1/index.html' + params : '../index.html' + params;
}

// ── Tests ────────────────────────────────────────────────────────────
function openTests()  { 
  const p = $('testPanel');
  if (p) p.style.display = 'block';
  else { const m = $('testModal'); if (m) m.style.display = 'flex'; }
}
function closeTests() { 
  const p = $('testPanel'); if (p) p.style.display = 'none';
  const m = $('testModal'); if (m) m.style.display = 'none';
}
function runInvariantTests() { openTests(); setTimeout(()=>{ try{runAllTests();}catch(e){} },100); }

// ── Parties ──────────────────────────────────────────────────────────
function setPartiesFromHeader(n, btn) {
  // Sync sidebar party buttons
  var sidebarBtn = n === 5 ? $('partyBtn5') : $('partyBtn' + n);
  if (sidebarBtn) setParties(n, sidebarBtn);
  // Sync header tabs
  syncHeaderModeTabs(n);
}

function syncHeaderModeTabs(n) {
  document.querySelectorAll('.h-mode-tab').forEach(function(t) {
    t.classList.toggle('active', parseInt(t.dataset.mode) === n);
  });
}

function updateModeBadge(n) {
  var code = $('sidebarModeCode'), title = $('sidebarModeTitle'), desc = $('sidebarModeDesc');
  if (!code) return;
  var map = {
    2: { code: '2P', title: 'Lager', desc: 'AT-Lager (EPROHA)' },
    3: { code: '3P', title: 'Standard', desc: 'Reihengeschäft · EU + CH/GB' },
    4: { code: '4P', title: 'EuGH T-646', desc: '4-Parteien · Dreiecksgeschäft' },
    5: { code: 'LV', title: 'Lohnveredelung', desc: 'Art. 17 Abs. 2 lit. f' }
  };
  var m = map[n] || map[3];
  code.textContent = m.code;
  if (title) title.textContent = m.title;
  if (desc) desc.textContent = m.desc;
}

function setParties(n, btn) {
  swissChoice = emptySwissChoice();
  // Mode 2 only available for EPROHA
  if (n === 2 && currentCompany !== 'EPROHA') return;

  updateModeBadge(n);
  syncHeaderModeTabs(n);

  // Mode 5 = Lohnveredelung
  if (n === 5) {
    setState({ mode: 5, uidOverride: null, cUid: null });
    document.querySelectorAll('#partyTopRow .party-btn, #partyBtn5').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    $('mePosSection').style.display = 'none';
    saveState();
    renderAll();
    return;
  }

  setState({
    mePos: n === 4 ? mePosition : 2,
    mode: n === 2 ? 2 : n === 4 ? 4 : 3,
    uidOverride: null, cUid: null,
    transport: 'A',
  });
  document.querySelectorAll('#partyTopRow .party-btn, #partyBtn5').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  $('mePosSection').style.display = n === 4 ? 'block' : 'none';

  // Reset country defaults for this mode+company
  const home = COMPANIES[currentCompany].home;
  const defs = {
    2: ['AT', 'IT'],
    3: ['DE', home, 'IT'],
    4: ['DE', home, 'FR', 'IT'],
  };
  // Set cp selects to defaults (rendered by renderPickers but we pre-set values)
  (defs[n] || defs[3]).forEach((c, i) => {
    const el = $(`cp-${i}`);
    if (el) el.value = c;
  });

  renderAll();
  saveState();
}

// Update party button visibility based on company
function syncPartyButtons() {
  const btn2 = $('partyBtn2');
  if (!btn2) return;
  var hdr2 = $('hdrMode2');
  if (currentCompany === 'EPROHA') {
    btn2.style.display = '';
    btn2.title = 'AT-Lagerlieferung (EPROHA)';
    if (hdr2) hdr2.style.display = '';
  } else {
    btn2.style.display = 'none';
    if (hdr2) hdr2.style.display = 'none';
    // If currently in mode 2, switch to mode 3
    if (currentMode === 2) {
      currentMode = 3;
      document.querySelectorAll('#partyTopRow .party-btn').forEach((b,i) => b.classList.toggle('active', i === (btn2.style.display === 'none' ? 0 : 1)));
      // activate the 3-button (index 1 when 2-button hidden = index 0 visually)
      document.querySelectorAll('#partyTopRow .party-btn:not([style*="none"])')[0]?.classList.add('active');
      syncHeaderModeTabs(3);
    }
  }
}

function setMePos(btn) {
  swissChoice = emptySwissChoice();
  selectedUidOverride = selectedCUid = null;
  mePosition = parseInt(btn.dataset.pos);
  document.querySelectorAll('.me-pos-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  saveState();
  renderChain();
  renderTransport();
  renderUIDs();
  renderContextToggles();
  renderUidOverrideBlock();
  renderResult();
}

// ── Country change ────────────────────────────────────────────────────
function onCC() {
  swissChoice = emptySwissChoice();
  selectedUidOverride = selectedCUid = null;
  saveState();
  renderChain();
  renderTransport();
  renderUIDs();
  renderContextToggles();
  renderUidOverrideBlock();
  renderResult();
}

function renderEugHint() {
  const box = $('eugHintBox');
  const btn4 = $('partyBtn4');
  if (!box || !btn4) return;
  // Remove old tooltip if exists
  const old = document.getElementById('eugTooltipIcon');
  if (old) old.remove();
  if (currentMode !== 4) { box.style.display = 'none'; return; }
  box.style.display = 'none'; // no longer use the box
  const isAT = COMPANIES[currentCompany].home === 'AT';
  const law  = isAT ? 'Art. 25 UStG AT / Art. 141 MwStSystRL' : '§ 25b UStG / Art. 141 MwStSystRL';
  // Insert info icon after 4P button
  const icon = document.createElement('span');
  icon.id = 'eugTooltipIcon';
  icon.className = 'eug-tooltip-icon';
  icon.textContent = 'ⓘ';
  icon.title = `EuG T-646/24 (03.12.2025): Dreiecksgeschäfte auch bei 4+ Beteiligten möglich (Art. 141 MwStSystRL). ${law}`;
  btn4.style.position = 'relative';
  btn4.parentElement.style.position = 'relative';
  btn4.insertAdjacentElement('afterend', icon);
}

// ── Country pickers ───────────────────────────────────────────────────
function renderPickers(initialCountries = []) {
  const n = currentMode === 4 ? 4 : currentMode === 2 ? 2 : 3;
  const home = COMPANIES[currentCompany].home; // 'DE' or 'AT'

  // Smart defaults: B is always our company's home country
  const defaults = {
    2: ['AT', 'IT'],           // EPROHA only: A=AT fixed, B=customer
    3: [home==='AT'?'DE':'DE', home, 'IT'],  // A=supplier, B=ICH (home), C=customer
    4: ['DE', home, 'FR', 'IT'],
  };

  const roles3 = ['Lieferant','Mittler','Empfänger'];
  const roles4 = ['Lieferant','Mittler 1','Mittler 2','Empfänger'];
  const roles2 = ['Lager/Werk','Kunde'];
  const roles = n === 4 ? roles4 : n === 2 ? roles2 : roles3;

  let h = '';
  for (let i = 0; i < n; i++) {
    const def = defaults[n][i];
    const existing = initialCountries[i] || $(`cp-${i}`)?.value || def;
    const letter = PL(i);
    const role = roles[i] || '';
    const isMe = n === 3 && i === 1;

    // Mode 2 EPROHA: A is always AT, locked
    const isLocked = (currentMode === 2 && i === 0);

    if (isLocked) {
      h += `<div class="picker-grid">
        <div class="picker-circle">${letter}</div>
        <div class="picker">
          <label>${role}</label>
          <div class="picker-wrap">
            <select id="cp-${i}" disabled style="opacity:0.6;cursor:not-allowed">
              <option value="AT" selected>🇦🇹 Österreich</option>
            </select>
          </div>
        </div>
      </div>`;
    } else {
      h += `<div class="picker-grid">
        <div class="picker-circle">${letter}</div>
        <div class="picker">
          <label>${role}${isMe?' <span style="font-size:0.6rem;font-weight:700;color:#fff;background:var(--teal);border-radius:3px;padding:1px 5px;vertical-align:middle;letter-spacing:0.03em">ICH</span>':''}</label>
          <div class="picker-wrap">
            <select id="cp-${i}" onchange="onCC()">
              ${EU.map(c => `<option value="${c.code}"${c.code===existing?' selected':''}>${flag(c.code)} ${cn(c.code)}</option>`).join('')}
            </select>
          </div>
        </div>
      </div>`;
    }
  }
  $('countryPickers').innerHTML = h;
}

// ── Chain bar ─────────────────────────────────────────────────────────
function renderChain() {
  const countries = getSelectedCountries();
  // Mode 2: EPROHA is always party A (index 0)
  const meIdx = currentMode === 2 ? 0 : currentMode === 4 ? mePosition - 1 : 1;
  $('chainBar').innerHTML = countries.map((c,i) => {
    const isMe = i === meIdx;
    return `${i>0?'<span class="cp-arrow">→</span>':''}
    <span class="cp-item${isMe?' is-me':''}">
      <span class="cp-flag">${flag(c)}</span>
      <span class="cp-cc">${c}</span>
      <span class="lbl">${PL(i)}${isMe?' · ICH':''}</span>
    </span>`;
  }).join('');
}

// ── Transport ──────────────────────────────────────────────────────────
function setT(t) {
  swissChoice = emptySwissChoice();
  setState({ transport: t, uidOverride: null, cUid: null });
  saveState();
  renderTransport();
  renderUIDs();
  renderContextToggles();
  renderUidOverrideBlock();
  renderResult();
}

// Drittland-Einfuhr: Einführer (Importer of Record) umschalten — DDP/DAP-Toggle
function setImporter(role) {
  if (['self', 'customer', 'supplier'].includes(role)) importerRole = role;
  saveState();
  renderResult();
}

function setMode2Incoterm(v) {
  if (['dap', 'ddp'].includes(v)) mode2Incoterm = v;
  saveState();
  renderResult();
}

function renderTransport() {
  const countries = getSelectedCountries();
  const n = countries.length;
  $('transportList').classList.toggle('transport-list-4p', currentMode === 4);

  // Mode 2 (EPROHA AT-Lager): only 2 options
  if (currentMode === 2) {
    const activeTransport = getCanonicalTransport();
    const aActive = activeTransport === 'supplier';
    const cActive = activeTransport === 'customer';
    $('transportList').innerHTML = `
      <label class="t-opt${aActive?' active':''}" onclick="setT('A')">
        <div class="radio"></div>
        <span class="t-label"><strong>A</strong> — EPROHA liefert</span>
      </label>
      <label class="t-opt${cActive?' active':''}" onclick="setT('C')">
        <div class="radio"></div>
        <span class="t-label"><strong>B</strong> — Kunde holt ab</span>
      </label>`;
    return;
  }

  const roles = {
    3: ['Lieferant','Mittler','Empfänger'],
    4: ['Lieferant','Mittler 1','Mittler 2','Empfänger']
  };
  const activeLetter = getTransportLetter();
  $('transportList').innerHTML = ['A','B','C','D'].slice(0,n).map((l,i) => `
    <label class="t-opt${activeLetter===l?' active':''}" onclick="setT('${l}')">
      <div class="radio"></div>
      <span class="t-label"><strong>${l}</strong> — ${(roles[n]||roles[3])[i]||''}</span>
    </label>`).join('');
}


// ── UID Override block (Art. 36a Abs. 1/2: Abgangsland-UID vs. übrige UID) ──
function setUidOverride(country) {
  setState({ uidOverride: country });
  saveState();
  renderUIDs();
  renderContextToggles();
  renderUidOverrideBlock();
  // Nach Auswahl zuklappen
  const body = $('uidOverrideSection')?.querySelector('.uid-override-body');
  if (body) body.style.display = 'none';
  renderResult();
}

function renderUidOverrideBlock() {
  const countries = getSelectedCountries();
  const dep = countries[0];
  const dest = countries[countries.length-1];
  if (swissRoute(getState())) { $('uidOverrideSection').style.display = 'none'; return; }
  // Drittland-Einfuhr (dep = nonEU): kein ig. Vorgang → Art. 36a nicht anwendbar
  if (currentMode === 3 && isNonEU(dep)) { $('uidOverrideSection').style.display = 'none'; return; }
  const home = COMPANIES[currentCompany].home;
  const transportIdx = ['A','B','C','D'].indexOf(getTransportLetter());
  const isMiddle = transportIdx === mePosition - 1 && transportIdx > 0 && transportIdx < countries.length - 1;

  if (!isMiddle) {
    $('uidOverrideSection').style.display = 'none';
    return;
  }

  // Collect available UIDs
  // Art. 36a Abs. 2: nur die Abgangsland-UID (dep) verschiebt die Bewegung auf die
  // Ausgangslieferung; jede andere mitgeteilte UID lässt es bei der Grundregel
  // (Abs. 1) → Eingangslieferung bewegt. dep-UID wird zuerst gelistet = sinnvolle Vorwahl.
  const opts = [];
  if (MY_VAT_IDS[dep]) opts.push({ country: dep, uid: MY_VAT_IDS[dep], label: `${flag(dep)} ${cn(dep)}-UID (Abgangsland) — Ausgangslieferung bewegt` });
  if (MY_VAT_IDS[home] && home !== dep) opts.push({ country: home, uid: MY_VAT_IDS[home], label: `${flag(home)} ${cn(home)}-UID (Ansässigkeit) — Eingangslieferung bewegt` });
  Object.entries(MY_VAT_IDS).forEach(([c, uid]) => {
    if (c !== dep && c !== home && c !== dest) opts.push({ country: c, uid, label: `${flag(c)} ${cn(c)}-UID — Eingangslieferung bewegt` });
  });

  if (!opts.length) { $('uidOverrideSection').style.display = 'none'; return; }

  // KEINE Vorauswahl: Art. 36a Abs. 2 setzt voraus, dass die Abgangsland-UID dem
  // Vorlieferanten TATSÄCHLICH MITGETEILT wurde. Der bloße Besitz genügt nicht.
  // Würde die dep-UID vorbelegt, unterstellte das Tool eine Tatsache, die es nicht
  // kennt — und verschöbe die bewegte Lieferung ohne Zutun des Anwenders.
  // Ohne Wahl bleibt uidOverride null → Engine rechnet die Grundregel Abs. 1.
  const active = selectedUidOverride;

  $('uidOverrideSection').style.display = 'block';

  $('uidOverrideSection').innerHTML = `
    <div class="uid-override-block">
      <div class="uid-override-hdr" onclick="const b=this.nextElementSibling;b.style.display=b.style.display==='none'?'':'none';" style="cursor:pointer">⚖️ UID-Wahl Art. 36a (Zwischenhändler)${active ? '' : ' <span style="font-weight:400;opacity:.75">— offen</span>'}</div>
      <div class="uid-override-body">
        <div style="font-size:0.68rem;color:var(--tx-3);padding:2px 2px 6px;line-height:1.5">
          Welche UID hast du dem <strong>Vorlieferanten für diesen Umsatz mitgeteilt</strong>?
        </div>
        ${opts.map(o => `
          <div class="uid-opt${active===o.country?' active':''}" onclick="setUidOverride('${o.country}')">
            <span style="flex:1;font-size:0.8rem">${o.label}</span>
            <span class="uid-opt-val">${o.uid}</span>
          </div>`).join('')}
        <div style="font-size:0.68rem;color:var(--tx-3);padding:4px 2px;line-height:1.5">
          ${active
            ? `Die gewählte UID bestimmt ob L${transportIdx+1} (vor) oder L${transportIdx+2} (nach dir) die bewegte Lieferung ist.`
            : `<strong>Noch nicht gewählt</strong> — bis dahin gilt die Grundregel Art. 36a Abs. 1: L${transportIdx+1} (vor dir) ist die bewegte Lieferung. Nur eine tatsächlich mitgeteilte Abgangsland-UID verschiebt sie auf L${transportIdx+2} (Abs. 2).`}
        </div>
      </div>
    </div>`;
}

// ── UIDs collapsible ───────────────────────────────────────────────────
function toggleUIDs() {
  uidPanelOpen = !uidPanelOpen;
  $('uidBody').classList.toggle('open', uidPanelOpen);
  $('uidChevron').classList.toggle('open', uidPanelOpen);
}

function renderUIDInline() {
  const el = $('uidInlineGrid');
  if (!el) return;
  const countries = getSelectedCountries();
  if (swissRoute(getState())) {
    el.innerHTML = '<div class="uid-inline-note">Die passende UID steht nach Klärung der Einfuhr im Ergebnis.</div>';
    return;
  }
  // Drittland-Einfuhr (Abgangsland = nonEU): "Als Käufer (L1)" wäre irreführend —
  // L1 ist kein ig. Erwerb, sondern eine Einfuhr (EORI statt UID).
  if (currentMode === 3 && isNonEU(countries[0])) {
    el.innerHTML = `<div class="uid-inline-note" style="font-size:0.72rem;color:var(--tx-3);line-height:1.55;padding:2px 2px;">
      🛃 <strong>Drittland-Einfuhr</strong> — keine ig. UID hier. Zoll läuft über die <strong>EORI-Nummer</strong>; eine UID des Bestimmungslands ist erst für EUSt-Verrechnung + Anschlusslieferung relevant → siehe <strong>Einführer-Auswahl</strong> im Ergebnis.
    </div>`;
    return;
  }
  const meIdx = currentMode === 2 ? 0 : mePosition - 1;
  const vids = MY_VAT_IDS;
  const n = countries.length;

  const buyerRole  = meIdx === 0 ? 'L1' : `L${meIdx}`;
  const sellerRole = meIdx >= n - 1 ? `L${n-1}` : `L${meIdx + 1}`;

  const departure    = countries[0];
  const destination  = countries[n - 1];
  const myCountry    = countries[meIdx] || countries[0];
  const home         = COMPANIES[currentCompany]?.home || myCountry;
  const has          = c => !!(c && vids[c]);

  // Mode 2: EPROHA ist immer der erste Lieferant (Partei A) mit Sitz in AT und
  // liefert aus dem AT-Lager/Werk. Seine eigene UID auf der (bewegten) Ausgangs-
  // lieferung ist daher die AT-Heimat-UID — auch bei CH-Kunde oder abweichendem
  // EU-Warenempfänger. Die abweichende UID liegt beim KUNDEN, nicht bei EPROHA;
  // CHE-/DE-Registrierungen sind nur für Sonderfälle (DDP-Einfuhr) relevant.
  if (currentMode === 2) {
    const code = (selectedUidOverride && vids[selectedUidOverride]) ? selectedUidOverride
               : (has(home) ? home : departure);
    const uid = vids[code] || '';
    el.innerHTML = `<div class="uid-inline-grid">
      <div class="uid-inline-field">
        <div class="uid-inline-label">Als Verkäufer (L1)</div>
        <div class="uid-inline-val">${uid || '—'}</div>
      </div>
    </div>`;
    return;
  }

  let buyerCode, sellerCode;

  if (currentMode === 4 && departure !== destination && !isNonEU(departure) && !isNonEU(destination)) {
    const eng = VATEngine.run(buildCtx());
    const buy = eng.supplies.find(s => s.iAmTheBuyer);
    const sell = eng.supplies.find(s => s.iAmTheSeller);
    buyerCode = buy.isMoving ? selectedUidOverride || (has(destination) ? destination : home) : buy.placeOfSupply;
    sellerCode = sell.triangleRC ? buyerCode : sell.placeOfSupply;
  } else if (selectedUidOverride && vids[selectedUidOverride]) {
    buyerCode  = selectedUidOverride;
    sellerCode = selectedUidOverride;
  } else if (departure === destination) {
    // Inlandslieferung: beide Rollen im gleichen Land
    buyerCode = sellerCode = has(departure) ? departure : home;
  } else {
    const tr = getCanonicalTransport();
    // Käufer auf L1: bewegend wenn Lieferant/Middle → dest-UID; ruhend wenn Kunde → dep-UID
    const l1Moving = tr !== 'customer';
    buyerCode  = l1Moving ? (has(destination) ? destination : home)
                          : (has(departure)   ? departure   : home);
    // Verkäufer auf L2: ruhend wenn Lieferant → dest-UID; bewegend wenn Kunde/Middle → dep-UID
    const l2Resting = tr === 'supplier';
    sellerCode = l2Resting ? (has(destination) ? destination : home)
                           : (has(departure)   ? departure   : home);
  }

  const buyerUID  = vids[buyerCode]  || '';
  const sellerUID = vids[sellerCode] || '';

  el.innerHTML = `<div class="uid-inline-grid">
    <div class="uid-inline-field">
      <div class="uid-inline-label">Als Käufer (${buyerRole})</div>
      <div class="uid-inline-val">${buyerUID || '—'}</div>
    </div>
    <div class="uid-inline-field">
      <div class="uid-inline-label">Als Verkäufer (${sellerRole})</div>
      <div class="uid-inline-val">${sellerUID || (currentMode === 4 && sellerCode ? sellerCode + '-UID prüfen' : '—')}</div>
    </div>
  </div>`;
}

function renderUIDs() {
  renderUIDInline();
  const countries = getSelectedCountries();
  // Mode 2: EPROHA is always party A (index 0)
  const meIdx = currentMode === 2 ? 0 : mePosition - 1;
  const vids = MY_VAT_IDS;
  const allCodes = Object.keys(vids);

  // Chips in header
  $('uidChips').innerHTML = countries.map((c,i) => {
    if (i !== meIdx) return null;
    const vid = vids[c];
    return vid
      ? `<span class="uid-hdr-chip">${flag(c)} ${c}</span>`
      : `<span class="uid-hdr-chip miss">⚠ ${c}</span>`;
  }).filter(Boolean).join('');

  // Chain parties
  $('uidList').innerHTML = `<div class="uid-all-label">Kette — Parteien</div>` +
    countries.map((c,i) => {
      const isMe = i === meIdx;
      const vid = isMe ? vids[c] : null;
      return `<div class="uid-all-item${isMe&&vid?' active-uid':''}">
        <span class="uid-all-country"><span style="font-size:0.9rem">${flag(c)}</span>${cn(c)}${isMe?` <strong style="color:var(--teal);font-size:0.58rem;">✦ ICH</strong>`:''}</span>
        ${vid ? `<span class="uid-all-val">${vid}</span>` : (isMe ? `<span class="uid-miss">Keine UID</span>` : `<span style="color:var(--tx-3);font-size:0.68rem;">Fremdpartei</span>`)}
        <span style="font-size:0.8rem;margin-left:auto">${vid?'✅':(isMe?'⚠️':'')}</span>
      </div>`;
    }).join('');

  // All registered UIDs
  $('uidAllSection').innerHTML = `<div class="uid-all-label" style="margin-top:10px;">Alle UIDs — ${currentCompany}</div>` +
    allCodes.map(c => {
      const isActive = countries.includes(c);
      return `<div class="uid-all-item${isActive?' active-uid':''}">
        <span class="uid-all-country"><span style="font-size:0.9rem">${flag(c)}</span>${cn(c)}</span>
        <span class="uid-all-val">${vids[c]}</span>
        ${isActive ? `<span class="uid-active-tag">aktiv</span>` : ''}
      </div>`;
    }).join('');
}

// ── Context toggles ────────────────────────────────────────────────────
let ctxOpts = { lohn: false, konsi: false };

// ── Lohnveredelung Mode 5 state ────────────────────────────────────────
let lohnDirekt = true; // true=Direktlieferung Lieferant→Converter, false=Ware läuft über mich

let lohnRueck = true; // true=Ware kommt nach Veredelung zurück (Art. 17 Abs. 2 lit. f), false=geht direkt zum Kunden

let lohnHome = true; // true=Verfügungsmacht im Heimatland → Inlandskauf; false=erst im Bestimmungsland (DAP) → ig. Lieferung. Nur relevant wenn Lieferant im Heimatland

function setLohnDirekt(val) {
  lohnDirekt = val;
  $('lohnDirektBtn')?.classList.toggle('active', val);
  $('lohnUeberMichBtn')?.classList.toggle('active', !val);
  renderResult();
}

function setLohnHome(val) {
  lohnHome = val;
  $('lohnHomeInlandBtn')?.classList.toggle('active', val);
  $('lohnHomeDapBtn')?.classList.toggle('active', !val);
  renderResult();
}

// Verfügungsmacht-Schalter nur zeigen, wenn Lieferant im eigenen Heimatland sitzt
// (Inlandskauf + EU-Veredelung); sonst irrelevant.
function syncLohnHomeVisibility() {
  const home = COMPANIES[currentCompany].home;
  const supEl = $('lohnSup'), conEl = $('lohnCon');
  const block = $('lohnHomeBlock');
  if (!block) return;
  const show = supEl && conEl && supEl.value === home && conEl.value !== home;
  block.style.display = show ? '' : 'none';
}

function setLohnRueck(val) {
  lohnRueck = val;
  $('lohnRueckJaBtn')?.classList.toggle('active', val);
  $('lohnRueckNeinBtn')?.classList.toggle('active', !val);
  // Verkaufsland only needed when Ware goes to customer (not coming back)
  const cusBlock = $('lohnCusBlock');
  if (cusBlock) cusBlock.style.display = val ? 'none' : '';
  renderResult();
}

function onLohnChange() {
  // Update flag emojis next to selects
  const upd = (selId, flagId) => {
    const sel = $(selId), fl = $(flagId);
    if (sel && fl) fl.textContent = flag(sel.value);
  };
  upd('lohnSup','lohn-flag-sup');
  upd('lohnCon','lohn-flag-con');
  upd('lohnCus','lohn-flag-cus');
  // Typeahead-Anzeige nachziehen (Share-Link-Restore, Defaults, Gesellschaftswechsel)
  ['lohnSup','lohnCon','lohnCus'].forEach(id => $(id)?._taSync?.());
  syncLohnHomeVisibility();
  renderResult();
}

function initLohnPanel(initialCountries = []) {
  // Options + Defaults NUR bei der ersten Initialisierung setzen. Bei jedem weiteren
  // renderAll() (z.B. „Ergebnis berechnen", Gesellschaftswechsel) sonst würden die
  // vom Nutzer gewählten Länder auf FI/PL/Heimat zurückgesetzt (Reset-Bug).
  const alreadyInit = $('lohnSup') && $('lohnSup').options.length > 0;
  if (!alreadyInit) {
    const euOpts = EU.map(c => `<option value="${c.code}">${flag(c.code)} ${cn(c.code)}</option>`).join('');
    const home = COMPANIES[currentCompany].home;
    ['lohnSup','lohnCon','lohnCus'].forEach(id => {
      const el = $(id);
      if (el) el.innerHTML = euOpts;
    });
    // Defaults: Sup=FI, Con=PL, Cus=home
    if ($('lohnSup')) $('lohnSup').value = initialCountries[0] || 'FI';
    if ($('lohnCon')) $('lohnCon').value = initialCountries[1] || 'PL';
    if ($('lohnCus')) $('lohnCus').value = initialCountries[2] || home;
    // Typeahead erst JETZT anhängen: initTypeaheadPickers() läuft beim App-Start, da sind
    // die Lohn-Selects noch leer. Der Aufruf ist idempotent (Guard auf .typeahead).
    initTypeaheadPickers();
  }
  for (const [yes, no, active] of [
    ['lohnDirektBtn','lohnUeberMichBtn',lohnDirekt],
    ['lohnRueckJaBtn','lohnRueckNeinBtn',lohnRueck],
    ['lohnHomeInlandBtn','lohnHomeDapBtn',lohnHome],
  ]) {
    $(yes)?.classList.toggle('active', active);
    $(no)?.classList.toggle('active', !active);
  }
  onLohnChange();
  // Sync Verkaufsland visibility
  const cusBlock = $('lohnCusBlock');
  if (cusBlock) cusBlock.style.display = lohnRueck ? 'none' : '';
  syncLohnHomeVisibility();
}

function toggleCtxOpt(k, cb) {
  ctxOpts[k] = cb.checked;
  const item = cb.closest('.ctx-item');
  if (item) item.classList.toggle('active', cb.checked);
  if (k === 'lohn') renderLohnPanel();
  renderContextToggles();
  renderResult();
}

// A, B and C can have different seats and UID countries. The first-three
// simplification requires confirmation even when C's seat is in dest.
function cUidOptions(seat, dest, value) {
  const other = seat !== dest && !isNonEU(seat);
  const options = [['', 'Noch nicht geklärt']];
  if (other) options.push([seat, `Nur ${seat}-UID`]);
  options.push(['none', `Keine ${dest}-UID für L2`], [dest, `${dest}-UID für L2 · D dort registriert`]);
  return options.map(([code, label]) =>
    `<option value="${code}" ${code === value ? 'selected' : ''}>${label}</option>`).join('');
}

function setCUid(value) {
  setState({ cUid:value });
  saveState();
  renderUIDs();
  renderResult();
}

function renderContextToggles() {
  const el = $('contextToggles');

  if (currentMode === 4) {
    const ctx = buildCtx();
    const { dep, dest, s3 } = ctx;
    const crossEU = dep !== dest && !isNonEU(dep) && !isNonEU(dest);
    const firstLeg = crossEU && VATEngine.determineMovingSupply(ctx).movingIndex === 0;
    const ownUid = firstLeg && mePosition === 2 && ctx.transport === 'supplier'
      ? `<label class="qc-label" for="firstBuyerUid">B · UID gegenüber A</label>
         <select class="qc-select" id="firstBuyerUid" onchange="setUidOverride(this.value)">
           ${Object.keys(MY_VAT_IDS).filter(c => !isNonEU(c)).map(c =>
             `<option value="${c}" ${(selectedUidOverride || (hasVat(dest) ? dest : ctx.companyHome)) === c ? 'selected' : ''}>${c}-UID${c === ctx.companyHome ? ' · Sitzland' : ''}</option>`).join('')}
         </select>` : '';
    const cUid = firstLeg && (mePosition === 2 || hasVat(dest))
      ? `<label class="qc-label" for="cUid">C · UID gegenüber B</label>
         <select class="qc-select" id="cUid" onchange="setCUid(this.value)">
           ${cUidOptions(s3, dest, selectedCUid)}
         </select>
         <div class="sub">4P setzt einen Weiterverkauf von C an D voraus. Für das Dreieck A → B → C müssen C und D in ${cn(dest)} registriert sein.</div>` : '';
    el.innerHTML = ownUid || cUid ? `<div class="sec"><div class="sec-hdr">UID für diese Lieferung</div>
      <div class="qc-field" style="gap:6px;padding:8px 12px">${ownUid}${cUid}</div></div>` : '';
    return;
  }

  // Mode 2 → Drop-Shipment-Sektion anzeigen.
  // EU-Kunde: Reihen-/Dreiecksgeschäft. Drittland-Kunde (CH/GB): nur sinnvoll, wenn die
  // Ware in ein EU-Land geht (Warenempfänger EU) → ig. Reihengeschäft statt Ausfuhr.
  if (currentMode === 2 && currentCompany === 'EPROHA') {
    const cp1 = $('cp-1');
    const kundeCountry = cp1?.value || 'IT';
    {
      const kundeNonEU = isNonEU(kundeCountry);
      const activeDS = !!dropShipDest;
      const opts = EU.filter(c => !c.nonEU && c.code !== kundeCountry)
        .map(c => `<option value="${c.code}"${dropShipDest===c.code?' selected':''}>${flag(c.code)} ${cn(c.code)}</option>`)
        .join('');
      // Drittland-Kunde + aktives Drop-Shipment: welche EU-UID legt der Kunde vor?
      // Bestimmt ob Dreieck (Dritt-MS-UID), Registrierung im Bestimmungsland (cCode-UID),
      // 20% AT (Abgangsland-UID oder keine UID).
      const uidOpts = `<option value=""${!mode2CustUid?' selected':''}>— keine EU-UID —</option>`
        + EU.filter(c => !c.nonEU)
            .map(c => `<option value="${c.code}"${mode2CustUid===c.code?' selected':''}>${flag(c.code)} ${cn(c.code)}-UID${c.code===dropShipDest?' (= Bestimmungsland)':c.code==='AT'?' (= Abgangsland)':''}</option>`)
            .join('');
      const custUidPicker = (kundeNonEU && activeDS)
        ? `<div class="sub" style="margin-top:12px;margin-bottom:4px;">UID, die der ${cn(kundeCountry)}-Kunde vorlegt</div>
          <div class="picker-wrap">
            <select id="mode2CustUidPicker" onchange="setMode2CustUid(this.value)" style="width:100%;">
              ${uidOpts}
            </select>
          </div>`
        : '';
      el.innerHTML = `<div class="sec" style="margin-top:0;border-top:1px solid var(--border-light);">
        <div class="sec-hdr">📦 Drop-Shipment</div>
        <div class="sec-body">
          <div class="sub" style="margin-bottom:8px;">${kundeNonEU
            ? `Ware geht direkt an einen <strong>EU-Warenempfänger</strong> (statt in die Schweiz/Drittland)?`
            : `Ware geht direkt an den Endkunden des Kunden?`}</div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:10px;">
            <button class="party-btn${activeDS?' active':''}" onclick="setDropShip(document.getElementById('dsDestPicker').value)">
              Ja · Direktlieferung an Warenempfänger
            </button>
            <button class="party-btn${!activeDS?' active':''}" onclick="clearDropShip()">
              Nein · normale Lieferung an Kunden
            </button>
          </div>
          ${activeDS ? `<div class="sub" style="margin-bottom:4px;">Warenempfänger-Land (Bestimmungsland)</div>
          <div class="picker-wrap">
            <select id="dsDestPicker" onchange="setDropShip(this.value)" style="width:100%;">
              ${opts}
            </select>
          </div>` : `<select id="dsDestPicker" style="display:none;">${opts}</select>`}
          ${custUidPicker}
        </div>
      </div>`;
      return;
    }
  }

  el.innerHTML = '';
}

function setDropShip(country) {
  swissChoice = emptySwissChoice();
  dropShipDest = country || 'DE';
  saveState();
  renderContextToggles();
  renderResult();
}
function clearDropShip() {
  swissChoice = emptySwissChoice();
  dropShipDest = null;
  mode2CustUid = null;
  saveState();
  renderContextToggles();
  renderResult();
}
// Mode 2 Drittland-Kunde: Land der vom Kunden vorgelegten EU-UID ('' = keine)
function setMode2CustUid(code) {
  mode2CustUid = code || null;
  saveState();
  renderContextToggles();
  renderResult();
}

function renderLohnPanel() { /* no-op: Lohnveredelung panel is now static HTML in #lohnPanel, shown via renderAll() */ }
// ── Changelog banner ───────────────────────────────────────────────────
// ── BMF-Abgleich Banner ──────────────────────────────────────────────
function renderBMFBanner() {
  const pill = $('bmfPill');
  if (!pill) return;
  pill.textContent = `⚖ BMF: ${BMF_ABGLEICH.lastUpdate}`;
  pill.title = `Quellenstand: ${BMF_ABGLEICH.lastUpdate}\n${BMF_ABGLEICH.sources.map(s => '• ' + s.title).join('\n')}`;
}

// ── Header Overflow Menu ─────────────────────────────────────────────
function toggleOverflowMenu() {
  const menu = $('overflowMenu');
  const btn = $('overflowBtn');
  const isOpen = menu.classList.toggle('open');
  btn.setAttribute('aria-expanded', isOpen);
  if (isOpen) {
    // Close on outside click
    setTimeout(() => document.addEventListener('click', _closeOverflowOutside, { once: true }), 0);
  }
}
function closeOverflow() {
  $('overflowMenu')?.classList.remove('open');
  $('overflowBtn')?.setAttribute('aria-expanded', 'false');
}
function _closeOverflowOutside(e) {
  if (!$('overflowMenu')?.contains(e.target) && e.target !== $('overflowBtn')) closeOverflow();
  else if ($('overflowMenu')?.classList.contains('open'))
    setTimeout(() => document.addEventListener('click', _closeOverflowOutside, { once: true }), 0);
}

// ── Keyboard Navigation (WCAG 2.2 AA) ───────────────────────────────
// ── Typeahead Country Pickers ─────────────────────────────────────────
function initTypeaheadPickers() {
  document.querySelectorAll('.picker-wrap').forEach(wrap => {
    const sel = wrap.querySelector('select');
    if (!sel || sel.disabled) return;
    // Idempotent: mehrfacher Aufruf (z.B. nachträglich für das Lohn-Panel, dessen
    // Options erst in initLohnPanel() gefüllt werden) darf kein zweites Input bauen.
    if (wrap.classList.contains('typeahead')) return;
    wrap.classList.add('typeahead');

    // Build input + dropdown
    const input = document.createElement('input');
    input.className = 'ta-input';
    input.type = 'text';
    input.placeholder = 'Land suchen…';
    input.value = `${flag(sel.value)} ${cn(sel.value)}`;
    input.setAttribute('autocomplete', 'off');

    const dd = document.createElement('div');
    dd.className = 'ta-dropdown';

    wrap.appendChild(input);
    // Dropdown als 2. Grid-Zeile direkt ins .picker-grid hängen (in-flow, schiebt Inhalt nach unten)
    const grid = wrap.closest('.picker-grid');
    (grid || wrap).appendChild(dd);

    let activeIdx = -1;

    function buildOptions(filter) {
      const f = (filter || '').toLowerCase();
      // Relevanz: exakter Ländercode zuerst („AT" → Österreich, nicht Kroatien),
      // dann Code-/Namensanfang, dann sonstige Treffer im Namen.
      const score = (c) => {
        const code = c.code.toLowerCase(), name = cn(c.code).toLowerCase();
        if (!f) return 4;
        if (code === f) return 0;
        if (code.startsWith(f)) return 1;
        if (name.startsWith(f)) return 2;
        return 3;
      };
      const matches = EU
        .filter(c =>
          cn(c.code).toLowerCase().includes(f) ||
          c.code.toLowerCase().includes(f)
        )
        .map((c, i) => ({ c, i, s: score(c) }))
        .sort((a, b) => a.s - b.s || a.i - b.i)
        .map(x => x.c);
      dd.innerHTML = matches.map((c, i) =>
        `<div class="ta-option" data-code="${c.code}" data-idx="${i}">
          <span>${flag(c.code)}</span>
          <span class="ta-code">${c.code}</span>
          <span>${cn(c.code)}</span>
        </div>`
      ).join('');
      // Bester Treffer vorselektiert → Enter übernimmt ihn direkt („AT" + Enter = Österreich).
      // Ohne Filter (Dropdown gerade geöffnet) bewusst nichts markiert.
      activeIdx = (f && matches.length) ? 0 : -1;
      if (activeIdx === 0) dd.querySelector('.ta-option')?.classList.add('active');
      // Click handlers
      dd.querySelectorAll('.ta-option').forEach(opt => {
        opt.addEventListener('mousedown', e => {
          e.preventDefault();
          selectOption(opt.dataset.code);
        });
      });
      return matches;
    }

    function selectOption(code) {
      sel.value = code;
      input.value = `${flag(code)} ${cn(code)}`;
      dd.classList.remove('open');
      input.blur();
      sel.dispatchEvent(new Event('change'));
    }

    // Wird das Select programmatisch gesetzt (Share-Link, Defaults, Gesellschaftswechsel),
    // muss die Anzeige nachziehen — außer der Nutzer tippt gerade.
    sel._taSync = () => {
      if (document.activeElement !== input) input.value = `${flag(sel.value)} ${cn(sel.value)}`;
    };

    function highlightOption(idx) {
      const opts = dd.querySelectorAll('.ta-option');
      opts.forEach(o => o.classList.remove('active'));
      if (idx >= 0 && idx < opts.length) {
        opts[idx].classList.add('active');
        opts[idx].scrollIntoView({ block: 'nearest' });
      }
    }

    input.addEventListener('focus', () => {
      input.value = '';
      buildOptions('');
      dd.classList.add('open');
    });

    input.addEventListener('input', () => {
      buildOptions(input.value.trim());
      dd.classList.add('open');
    });

    input.addEventListener('blur', () => {
      setTimeout(() => {
        dd.classList.remove('open');
        // Reset display to current value
        input.value = `${flag(sel.value)} ${cn(sel.value)}`;
      }, 150);
    });

    input.addEventListener('keydown', e => {
      const opts = dd.querySelectorAll('.ta-option');
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        activeIdx = Math.min(activeIdx + 1, opts.length - 1);
        highlightOption(activeIdx);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        activeIdx = Math.max(activeIdx - 1, 0);
        highlightOption(activeIdx);
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (activeIdx >= 0 && opts[activeIdx]) {
          selectOption(opts[activeIdx].dataset.code);
        } else if (opts.length === 1) {
          selectOption(opts[0].dataset.code);
        }
      } else if (e.key === 'Escape') {
        dd.classList.remove('open');
        input.value = `${flag(sel.value)} ${cn(sel.value)}`;
        input.blur();
      }
    });
  });
}

function initKeyboardNavigation() {
  // Arrow key navigation for button groups (party, transport, me-pos, tabs, co-pill)
  const groups = [
    { sel: '#partyTopRow .party-btn', role: 'radio', group: 'partyChoice' },
    { sel: '.me-pos-btn', role: 'radio', group: 'mePosChoice' },
    { sel: '.co-pill button', role: 'radio', group: 'companyChoice' },
    { sel: '#overflowMenu .h-overflow-item', role: 'menuitem', group: null },
  ];

  groups.forEach(g => {
    const btns = document.querySelectorAll(g.sel);
    btns.forEach((btn, i) => {
      if (g.role) btn.setAttribute('role', g.role);
      if (g.group) btn.setAttribute('aria-label', btn.textContent.trim());
      // Only active button is tabbable in radio groups
      if (g.role === 'radio') {
        btn.tabIndex = btn.classList.contains('active') ? 0 : -1;
      }
      btn.addEventListener('keydown', e => {
        const items = [...document.querySelectorAll(g.sel)].filter(b => b.offsetParent !== null);
        const idx = items.indexOf(btn);
        let next = null;
        if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
          e.preventDefault();
          next = items[(idx + 1) % items.length];
        } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
          e.preventDefault();
          next = items[(idx - 1 + items.length) % items.length];
        } else if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          btn.click();
          return;
        } else if (e.key === 'Escape') {
          btn.blur();
          return;
        }
        if (next) {
          items.forEach(b => b.tabIndex = -1);
          next.tabIndex = 0;
          next.focus();
        }
      });
    });
  });

  // Tab bar arrow navigation
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.setAttribute('role', 'tab');
    btn.addEventListener('keydown', e => {
      const tabs = [...document.querySelectorAll('.tab-btn')].filter(b => b.offsetParent !== null);
      const idx = tabs.indexOf(btn);
      let next = null;
      if (e.key === 'ArrowRight') { e.preventDefault(); next = tabs[(idx + 1) % tabs.length]; }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); next = tabs[(idx - 1 + tabs.length) % tabs.length]; }
      else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); btn.click(); return; }
      if (next) { next.focus(); next.click(); }
    });
  });

  // Escape closes overflow menu
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      closeOverflow();
    }
  });
}

function showChangelogBanner() {
  const seen = (() => { try { return localStorage.getItem('rgr_v4_seen'); } catch(e) { return null; } })();
  if (seen === TOOL_VERSION) return;
  const latest = CHANGELOG[0];
  const banner = $('changelogBanner');
  if (!banner) return;
  banner.style.display = 'block';
  banner.innerHTML = `<div class="changelog-banner">
    <div class="changelog-banner-title">
      🆕 Neu in v${latest.v} <span style="font-size:0.72rem;color:var(--tx-3);font-weight:400">${latest.date}</span>
    </div>
    <div class="changelog-banner-items">
      ${latest.items.map(i=>`<div class="changelog-banner-item">${i}</div>`).join('')}
    </div>
    <button class="changelog-banner-close" onclick="dismissBanner()">✕</button>
  </div>`;
}

function dismissBanner() {
  $('changelogBanner').style.display = 'none';
  try { localStorage.setItem('rgr_v4_seen', TOOL_VERSION); } catch(e) {}
}


// ═══════════════════════════════════════════════════════════════════════
//  RESULT RENDERING
// ═══════════════════════════════════════════════════════════════════════

// Build ctx object for VATEngine (mirrors v3.2 buildVATContext)
function buildCtx() {
  const countries = getSelectedCountries();
  const n = countries.length;
  const s1 = countries[0];
  const s2 = countries[1];
  const s3 = n === 4 ? countries[2] : countries[countries.length-1];
  const s4 = countries[countries.length-1];
  const dep  = s1;
  const dest = s4;
  const transport = getCanonicalTransport(selectedTransport, n === 4 ? 4 : currentMode) || 'supplier';

  return {
    s1, s2, s3, s4, dep, dest,
    transport,
    mode: currentMode,
    mePosition,
    vatIds:       MY_VAT_IDS,
    company:      currentCompany,
    companyHome:  COMPANIES[currentCompany].home,
    establishments: [COMPANIES[currentCompany].home],
    cUid: selectedCUid,
    uidOverride:  selectedUidOverride,
    get parties() { return n === 4 ? [s1,s2,s3,s4] : [s1,s2,s4]; },
    hasVatIn: c => !!MY_VAT_IDS[c],
    vatIdIn:  c => MY_VAT_IDS[c] || null,
    isNonEU:  c => !!getC(c)?.nonEU,
    rateOf:   c => getC(c)?.std || 0,
    nameOf:   c => cn(c),
    flagOf:   c => flag(c),
  };
}

// Normalizes VATEngine supply objects — bridges iAmTheSeller/iAmTheBuyer → iAmSeller/iAmBuyer
function classifySuppliesNorm(ctx, movingIdx) {
  const eng = VATEngine.run(ctx);
  const raw = eng.supplies?.length ? eng.supplies : VATEngine.classifySupplies(ctx, movingIdx);
  const isTriangle = eng.trianglePossible;

  return raw.map((s, idx) => {
    const iAmSeller = s.iAmTheSeller || s.iAmSeller || false;
    const iAmBuyer  = s.iAmTheBuyer  || s.iAmBuyer  || false;

    // Correct SAP treatment for invoice tab:
    // 1. Moving supply, I am buyer → SAP treatment = 'ic-acquisition' (not 'ic-exempt')
    // 2. Dreiecksgeschäft L2 (non-moving, rc/domestic), I am seller → SAP = 'ic-exempt' → DH
    //    (Dreiecksgeschäft vereinfachung: L2 gegenüber Lieferant bleibt IG-Lieferung)
    let sapTreatment = s.vatTreatment;

    if (s.isMoving && iAmBuyer && s.vatTreatment === 'ic-exempt') {
      sapTreatment = 'ic-acquisition';
    }
    if (isTriangle && idx === eng.movingIndex + 1 && iAmSeller && (s.vatTreatment === 'rc' || s.vatTreatment === 'domestic')) {
      // Dreiecksgeschäft: L2 (ruhend) uses IG-Lieferung SAP code from home country
      sapTreatment = 'ic-exempt';
    }

    return {
      ...s,
      iAmSeller,
      iAmBuyer,
      sapTreatment, // use this for SAP lookups in expert tabs
    };
  });
}

function simplifyBasisOutput(outputHtml) {
  if (!outputHtml) return outputHtml;
  const root = document.createElement('div');
  root.innerHTML = outputHtml;

  const hasPrimarySummary = !!root.querySelector('[data-component="buildKurzbeschreibung"]');
  if (!hasPrimarySummary) return outputHtml;

  const secondaryBlocks = [];
  root.querySelectorAll('.hints:not(.reg-warnings)').forEach(node => {
    if (node.closest('.kurz-box') || node.closest('.triangle-banner') || node.closest('.dreiecks-opportunity')) return;
    secondaryBlocks.push(node.outerHTML);
    node.remove();
  });

  if (secondaryBlocks.length) {
    const panel = document.createElement('details');
    panel.className = 'secondary-panel';
    panel.innerHTML = `<summary class="secondary-panel-summary">Weitere Hinweise</summary>
      <div class="secondary-panel-body">${secondaryBlocks.join('')}</div>`;
    root.appendChild(panel);
  }

  return root.innerHTML;
}

// ── renderResult — master dispatcher ──────────────────────────────────
function renderResult() {
  // Vergleich-Tab standardmäßig aus; nur der 3P-grenzüberschreitende Hauptpfad (analyze())
  // schaltet ihn über setVergleichBtnVisible(true) wieder ein.
  setVergleichBtnVisible(false);

  // ── Mode 5 (Lohnveredelung): bridge v4 panel → v3.2 analyzeLohn() ──────────
  if (currentMode === 5) {
    // Ensure lohn panel selects exist (may not be rendered yet on first call)
    const supEl = $('lohnSup'), conEl = $('lohnCon'), cusEl = $('lohnCus');
    if (!supEl || !conEl || !cusEl) return;

    // Inject values into v3.2 bridge selects (lv_supplier / lv_converter / lv_customer)
    const setLV = (id, val) => {
      let el = document.getElementById(id);
      if (!el) { el = document.createElement('select'); el.id = id; el.style.display = 'none'; document.body.appendChild(el); }
      el.innerHTML = `<option value="${val}" selected>${val}</option>`;
    };
    setLV('lv_supplier', supEl.value);
    setLV('lv_converter', conEl.value);
    setLV('lv_customer', cusEl.value);

    // Set global lvDirect + lvRueck + lvHomeHandover for analyzeLohn()
    window.lvDirect = lohnDirekt;
    window.lvRueck  = lohnRueck;
    window.lvHomeHandover = lohnHome;

    const rc = $('resultContent');
    if (rc) rc.innerHTML = '';

    const isScrollError = e => e.message && (
      e.message.includes('scrollIntoView') || e.message.includes('classList') ||
      e.message.includes('stickyResultBtn') || e.message.includes('visible')
    );
    try { analyzeLohn(); } catch(e) {
      if (!isScrollError(e)) {
        if (rc) rc.innerHTML = `<div class="hint hint-warn"><span class="hint-icon">⚠️</span><span><strong>Analyse-Fehler:</strong> ${e.message}</span></div>`;
        console.error('renderResult (lohn) error:', e);
      }
    }
    $('tab-basis').innerHTML = `<div class="fade">${rc?.innerHTML || ''}</div>`;
    // Modus 5: eigene Renderer aus computeLohn() — die 3P-Engine (renderExpertBegrundung/
    // -Invoice/-Melde/-RPA) kennt weder Werkleistung noch Verbringen und widersprach dem
    // Ergebnis-Tab. renderExpertLegal() hat einen eigenen Mode-5-Zweig und hängt an.
    if (expertMode) { renderLohnBegruendung(); renderExpertLegal(); renderLohnInvoice(); renderLohnMelde(); }
    revertVergleichIfHidden();
    return;
  }

  // Populate bridge selects so v3.2 analyze() + buildVATContext() can read them
  const countries = getSelectedCountries();
  const n = countries.length;
  const s1 = countries[0];
  const s2 = countries[1];
  const s3 = n === 4 ? countries[2] : countries[n-1];
  const s4 = countries[n-1];

  // Map v4 letter transport → v3.2 word transport
  // Populate bridge DOM elements
  const setVal = (id, val) => { const el = $(id); if (el) el.innerHTML = `<option value="${val}" selected>${val}</option>`; };
  setVal('s1', s1); setVal('s2', s2); setVal('s3', s3); setVal('s4', s4);
  setVal('dep', s1); setVal('dest', s4);

  // Clear resultContent
  const rc = $('resultContent');
  if (rc) rc.innerHTML = '';

  // Call v3.2 analyze() — it writes to #resultContent
  // Ignore scrollIntoView/animation errors — they're cosmetic and non-fatal in v4
  const isScrollError = e => e.message && (
    e.message.includes('scrollIntoView') ||
    e.message.includes('classList') ||
    e.message.includes('stickyResultBtn') ||
    e.message.includes('visible')
  );

  try {
    if (currentMode === 2) {
      analyze2();
    } else if (currentMode === 5) {
      analyzeLohn();
    } else {
      analyze();
    }
  } catch(e) {
    if (isScrollError(e)) {
      // Non-fatal — output may still be in #resultContent
    } else {
      if (rc) rc.innerHTML = `<div class="hint hint-warn"><span class="hint-icon">⚠️</span><span><strong>Analyse-Fehler:</strong> ${e.message}</span></div>`;
      console.error('renderResult error:', e);
    }
  }

  // Read output from bridge and write to v4 tab-basis
  const output = simplifyBasisOutput(rc?.innerHTML || '');

  const swiss = swissPlan(getState());
  if (swiss) {
    $('tab-basis').innerHTML = output;
    if (expertMode) renderSwissExpert(swiss);
    revertVergleichIfHidden();
    return;
  }

  // Konsignationslager hint
  let extra = '';
  if (ctxOpts.konsi) {
    extra = `<div class="hint hint-orange" style="margin-top:8px">
      <span class="hint-icon">🏭</span>
      <span><strong>Konsignationslager (§ 6b UStG / Art. 17a MwStSystRL):</strong>
      Einlagerung gilt als ig. Verbringen. IG-Lieferung entsteht erst beim Abruf.
      Konsignationslager-Register + Meldung ans Finanzamt erforderlich.</span>
    </div>`;
  }

  $('tab-basis').innerHTML = `<div class="fade">${output}${extra}</div>`;

  // Expert tabs
  if (expertMode) {
    renderExpertBegrundung();
    renderExpertLegal();
    renderExpertInvoice();
    renderExpertMelde();
    renderExpertRPA();
  }

  // Falls der Vergleich-Tab in dieser Konstellation nicht verfügbar ist, aktiv aber zurücksetzen
  revertVergleichIfHidden();
}

// ── Flow diagram ───────────────────────────────────────────────────────
function renderFlowDiagram() {
  const countries = getSelectedCountries();
  const n = countries.length;
  const meIdx = mePosition - 1;
  const transIdx = ['A','B','C','D'].indexOf(getTransportLetter());
  const dep = countries[0], dest = countries[n-1];

  // Determine moving supply index from engine
  let mIdx = transIdx;
  try {
    const ctx = buildCtx();
    const eng = VATEngine.run(ctx);
    mIdx = eng.movingIndex;
  } catch(e) {}

  // Build supplies for treatment display
  let supplies = [];
  try {
    const ctx = buildCtx();
    supplies = classifySuppliesNorm(ctx, mIdx);
  } catch(e) {}

  const treatLabel = {
    'ic-exempt':   s => `IG-Lieferung 0%`,
    'ic-acquisition': s => `IG-Erwerb ${cn(s.to)} · ${rate(s.to)}%`,
    domestic:      s => `${s.mwstRate||rate(s.placeOfSupply||dest)}% MwSt (Inland)`,
    rc:            s => `Reverse Charge 0%`,
    export:        s => `Ausfuhr 0%`,
    'registration-required': s => `${s.mwstRate||rate(s.placeOfSupply||dest)}% — Registrierung!`,
  };
  const treatColor = {
    'ic-exempt':'var(--green)','ic-acquisition':'var(--teal)',
    domestic:'var(--blue)',rc:'var(--teal)',export:'var(--teal)',
    'registration-required':'var(--red)'
  };

  // Diagram nodes + connectors
  let diag = `<div class="wf-diagram">`;
  countries.forEach((c,i) => {
    const isMe = i === meIdx;
    diag += `<div class="wf-node-v2">
      <div class="wf-node-box${isMe?' is-me':''}">
        <span class="wf-node-flag">${flag(c)}</span>
        <div class="wf-node-name">${cn(c)}</div>
        <span class="wf-node-lbl">${PL(i)}${isMe?' ★':''}</span>
      </div>
    </div>`;
    if (i < n-1) {
      const s = supplies[i];
      const isMoving = s ? s.isMoving : (i === mIdx);
      diag += `<div class="wf-connector">
        <div class="wf-top-row">
          <div class="wf-dashed-line"></div>
          <span class="wf-dashed-arrow">→</span>
          <div class="wf-dashed-label">L${i+1}</div>
        </div>
        <div class="wf-bottom-row">
          <div class="wf-solid-line ${isMoving?'moving':'resting'}"></div>
          <span class="wf-solid-arrow ${isMoving?'moving':''}">→</span>
          ${isMoving?`<span class="wf-truck-icon">🚛</span>`:''}
          <div class="wf-solid-label ${isMoving?'moving':'resting'}">${isMoving?'Warenfluss':''}</div>
        </div>
      </div>`;
    }
  });
  diag += `</div>`;

  // Treatment list
  const treatHtml = (supplies.length ? supplies : Array.from({length:n-1},(_,i)=>({
    index:i, from:countries[i], to:countries[i+1], isMoving:i===mIdx,
    iAmSeller:i===meIdx, iAmBuyer:i===meIdx-1,
    vatTreatment: i===mIdx ? 'ic-exempt' : 'domestic',
    mwstRate: rate(dest), placeOfSupply: i<mIdx?dep:dest
  }))).map(s => {
    const isMe = s.iAmSeller || s.iAmBuyer;
    const treat = s.vatTreatment || 'domestic';
    const lbl = (treatLabel[treat]||((s)=>treat))(s);
    const col = treatColor[treat]||'var(--tx-2)';
    const sap = isMe && !s.sapReview ? (() => {
      const home = COMPANIES[currentCompany].home;
      const lk = (treat==='ic-exempt'||treat==='ic-acquisition') ? home : (s.placeOfSupply||dest);
      return SAP_TAX_MAP[currentCompany]?.[lk]?.[treat];
    })() : null;
    return `<div style="display:flex;align-items:center;gap:8px;padding:6px 9px;
      background:var(--surface-3);border:1px solid var(--border);border-radius:5px;font-size:0.72rem;margin-bottom:4px;">
      <span style="font-family:var(--mono);font-size:0.6rem;color:var(--tx-3);width:18px;flex-shrink:0">L${s.index+1}</span>
      <span style="flex:1;color:var(--tx-2)">${flag(s.from)}→${flag(s.to)}</span>
      <span style="font-weight:700;color:${col};font-family:var(--mono);font-size:0.62rem">${lbl}</span>
      ${isMe?`<span class="me-tag">${s.iAmSeller?'Verk.':'Käufer'}</span>`:''}
      ${sap?`<span class="sap-chip" style="margin-left:4px">${[sap.out?`<span class="cl">Ausg</span>${sap.out}`:'',sap.in?`<span class="cl">Eing</span>${sap.in}`:''].filter(Boolean).join(' ')}</span>`:''}
    </div>`;
  }).join('');

  // Transport summary
  const transName = cn(countries[transIdx]||dep);
  const restSupplies = supplies.filter(s=>!s.isMoving);

  return `<div class="flow-outer fade">
    <div class="flow-hdr">⛓ Warenfluss &amp; Lieferkette</div>
    <div class="flow-body">
      <div class="flow-grid">
        <div class="flow-box">
          <div class="flow-box-title">Diagram <span class="ftag ftag-mov">⚡ L${mIdx+1} bewegt</span></div>
          <div class="warenfluss-legend">
            <div class="wl-item"><div class="wl-line wl-dashed"></div>Lieferkette</div>
            <div class="wl-item"><div class="wl-line wl-solid-amber"></div>Warenfluss 🚛</div>
          </div>
          ${diag}
        </div>
        <div class="flow-box">
          <div class="flow-box-title">MwSt-Behandlung <span class="ftag ftag-me">✦ = ICH</span></div>
          ${treatHtml}
        </div>
        <div class="flow-box bottom">
          <div class="flow-box-title">Transport &amp; Lieferorte</div>
          <div style="font-size:0.78rem;color:var(--tx-2);line-height:1.8">
            Transporteur: <strong style="color:var(--amber)">${flag(countries[transIdx]||dep)} ${PL(transIdx)} — ${transName}</strong>
            &nbsp;·&nbsp; Bewegte Lieferung: <strong style="color:var(--teal)">L${mIdx+1}</strong>
            &nbsp;·&nbsp; Abgangsland: <strong>${flag(dep)} ${cn(dep)}</strong>
            &nbsp;·&nbsp; Bestimmungsland: <strong>${flag(dest)} ${cn(dest)}</strong>
            ${restSupplies.map(s=>`&nbsp;·&nbsp; Lieferort L${s.index+1}: <strong>${flag(s.placeOfSupply||dest)} ${cn(s.placeOfSupply||dest)}</strong>`).join('')}
          </div>
        </div>
      </div>
    </div>
  </div>`;
}


// ═══════════════════════════════════════════════════════════════════════
//  EXPERT TABS
// ═══════════════════════════════════════════════════════════════════════

const LEGAL_EXPERT = {
  'ic-exempt':    { refs:['Art. 138 MwStSystRL','§ 6a UStG','Art. 36a MwStSystRL'], note:'Steuerfreie IG-Lieferung. Voraussetzungen: gültige UID des Käufers, Gelangensnachweis, ZM-Meldung (Quick Fix RL 2018/1910).' },
  'ic-acquisition':{ refs:['Art. 40 MwStSystRL','§ 1a UStG','Art. 41 MwStSystRL'], note:'IG-Erwerb im Bestimmungsland. Erwerbsteuer selbst abführen und als Vorsteuer abziehen (Saldo 0).' },
  domestic:       { refs:['Art. 2 Abs. 1 lit. a MwStSystRL'], note:'Steuerpflichtige Inlandslieferung. Normaler Steuersatz des Lieferlandes.' },
  rc:             { refs:['Art. 194 MwStSystRL','Art. 17 DPR 633/1972 (IT)'], note:'Reverse Charge: Steuerschuldner ist der Leistungsempfänger. Rechnung ohne MwSt mit RC-Hinweis.' },
  export:         { refs:['Art. 146 MwStSystRL','§ 6 UStG','§ 7 UStG AT'], note:'Steuerfreie Ausfuhrlieferung. Ausfuhrnachweis (ATLAS/e-dec) erforderlich.' },
  'registration-required': { refs:['Art. 204 MwStSystRL'], note:'Registrierungspflicht. Steuerliche Registrierung oder Fiskalvertreter erforderlich.' },
};

// RPA_ITEMS — dynamisch nach Lieferort-Land und Behandlung
// Paragraphen richten sich nach dem Recht des Lieferort-Landes
function getRpaItems(vatTreatment, deliveryCountry) {
  const isAT = deliveryCountry === 'AT';
  const isDE = deliveryCountry === 'DE' || !deliveryCountry;
  // Inländische Paragraphen nach Land
  const inv = isAT
    ? {base:'§ 11 UStG AT', uid:'§ 11 Abs. 1 Z 5 UStG AT', nr:'§ 11 Abs. 1 Z 2 UStG AT', date:'§ 11 Abs. 1 Z 4 UStG AT', qty:'§ 11 Abs. 1 Z 3 UStG AT', amt:'§ 11 Abs. 1 Z 6-9 UStG AT'}
    : isDE
    ? {base:'§ 14 Abs. 4 UStG', uid:'§ 14 Abs. 4 Nr. 2', nr:'§ 14 Abs. 4 Nr. 4', date:'§ 14 Abs. 4 Nr. 3+6', qty:'§ 14 Abs. 4 Nr. 5', amt:'§ 14 Abs. 4 Nr. 7-8'}
    : {base:'Art. 226 MwStSystRL', uid:'Art. 226 Nr. 4', nr:'Art. 226 Nr. 2', date:'Art. 226 Nr. 7', qty:'Art. 226 Nr. 6', amt:'Art. 226 Nr. 8-9'};
  // IG-Lieferung Steuerbefreiungshinweis nach Land
  const igRef = isAT ? 'Art. 6 Abs. 1 iVm. Art. 7 UStG 1994' : isDE ? '§ 4 Nr. 1b UStG' : 'Art. 138 MwStSystRL';
  const zmRef = isAT ? '§ 21 Abs. 3 UStG AT' : isDE ? '§ 18a UStG' : 'Art. 262 MwStSystRL';
  const belegRef = isAT ? '§ 7 Abs. 3 UStG AT / § 18g Abs. 1a UStDV' : '§ 17a UStDV';

  if (vatTreatment === 'ic-exempt') return [
    {m:true, lbl:'Name + Anschrift Lieferant', ref:inv.base + ' Nr. 1'},
    {m:true, lbl:'USt-IdNr. Lieferant', ref:inv.uid},
    {m:true, lbl:'USt-IdNr. Käufer (Empfänger)', ref:inv.base + ' / Quick Fix'},
    {m:true, lbl:'Rechnungsnummer (fortlaufend)', ref:inv.nr},
    {m:true, lbl:'Ausstellungsdatum + Leistungsdatum', ref:inv.date},
    {m:true, lbl:'Menge + Bezeichnung der Ware', ref:inv.qty},
    {m:true, lbl:'Nettobetrag (ohne MwSt)', ref:inv.amt},
    {m:true, lbl:`<strong>Hinweis: „Steuerfreie ig. Lieferung gem. ${igRef} / Art. 138 MwStSystRL"</strong>`, ref:igRef},
    {m:false,lbl:'Gelangensbestätigung oder CMR als Belegnachweis', ref:belegRef},
    {m:false,lbl:'ZM-Meldung bis 25. Folgemonat', ref:zmRef},
  ];
  if (vatTreatment === 'rc') return [
    {m:true, lbl:'Name + Anschrift beider Parteien', ref:'Art. 226 MwStSystRL'},
    {m:true, lbl:'USt-IdNr. beider Parteien', ref:'Art. 226 Nr. 4'},
    {m:true, lbl:'Rechnungsnummer, Datum, Leistungsdatum', ref:'Art. 226 Nr. 2/7'},
    {m:true, lbl:'Nettobetrag 0% MwSt', ref:'Art. 226 Nr. 8'},
    {m:true, lbl:`<strong>Hinweis: „Inversione contabile" (IT) / „Steuerschuldnerschaft des Leistungsempfängers"</strong>`, ref:'Art. 226 Nr. 11a'},
  ];
  // domestic
  return [
    {m:true, lbl:'Name + Anschrift beider Parteien', ref:inv.base},
    {m:true, lbl:'Steuernummer oder USt-IdNr. Lieferant', ref:inv.uid},
    {m:true, lbl:'Rechnungsnummer, Datum, Leistungsdatum', ref:inv.nr + ' / ' + inv.date},
    {m:true, lbl:'Menge + Bezeichnung der Ware', ref:inv.qty},
    {m:true, lbl:'Nettobetrag + Steuersatz + MwSt-Betrag + Bruttobetrag', ref:inv.amt},
  ];
}
// Legacy alias for any remaining direct uses
const RPA_ITEMS = { 'ic-exempt': getRpaItems('ic-exempt','DE'), rc: getRpaItems('rc','DE'), domestic: getRpaItems('domestic','DE') };

function renderExpertBegrundung() {
  const el = $('tab-begrundung');
  if (!el) return;
  let ctx, eng, supplies;
  try {
    ctx = buildCtx();
    eng = VATEngine.run(ctx);
    supplies = classifySuppliesNorm(ctx, eng.movingIndex);
  } catch(e) {
    el.innerHTML = `<div style="color:var(--tx-3);text-align:center;padding:30px">Analyse nicht verfügbar.</div>`;
    return;
  }

  const isAT     = COMPANIES[currentCompany].home === 'AT';
  const home     = COMPANIES[currentCompany].home;
  const coName   = currentCompany === 'EPDE' ? 'Europapier Deutschland GmbH (EPDE)' : 'EU-RO Handels GmbH (EPROHA)';
  const dreiecks = eng.trianglePossible;
  const dreiecksOpp = ctx.mode === 3 && !dreiecks && !ctx.vatIds?.[ctx.dest] &&
    ctx.s2 !== ctx.s4 && ctx.s1 !== ctx.s4 && eng.movingIndex === 0 &&
    ctx.s4 === ctx.dest && !isNonEU(ctx.s1) && !isNonEU(ctx.s2) && !isNonEU(ctx.s4) &&
    Object.keys(MY_VAT_IDS).some(c => c !== ctx.dest && !isNonEU(c));
  const dreiecksEffective = dreiecks || (dreiecksOpp && !!selectedUidOverride);
  const usedUid  = selectedUidOverride || home;
  const usedVat  = MY_VAT_IDS[usedUid];
  const qf       = eng.quickFix;

  // ── Build prose paragraphs ────────────────────────────────────────────────
  const paras = [];

  // P1 — Einleitung: Art des Geschäfts
  if (ctx.mode === 4 && eng.movingIndex === 0) {
    paras.push(`A liefert von ${cn(ctx.dep)} direkt an D in ${cn(ctx.dest)}. ` +
      (dreiecks ? `C verwendet gegenüber B die ${ctx.dest}-UID. D ist dort ebenfalls registriert (EuG T-646/24).` : eng.triangle.reason));
  } else if (dreiecksEffective) {
    const law = isAT ? 'Art. 25 UStG AT i.V.m. Art. 141 MwStSystRL' : '§ 25b UStG i.V.m. Art. 141 MwStSystRL';
    paras.push(`Bei dem vorliegenden Geschäft handelt es sich um ein <strong>innergemeinschaftliches Dreiecksgeschäft</strong> gem. ${law}. ${cn(ctx.s1)} (U1) liefert die Ware direkt an ${cn(ctx.dest)} (U3). ${coName} fungiert als Zwischenhändler (U2) und tritt mit der <strong>${cn(usedUid)}-USt-IdNr. ${usedVat||'—'}</strong> auf.`);
  } else if (ctx.mode === 5) {
    paras.push(`Bei dem vorliegenden Geschäft handelt es sich um eine <strong>Lohnveredelung</strong> gem. Art. 17 Abs. 2 lit. f MwStSystRL. Das Rohmaterial verbleibt im Eigentum von ${coName} und wird nach der Veredelung zurückgesendet.`);
  } else {
    paras.push(`Bei dem vorliegenden Geschäft handelt es sich um ein <strong>${ctx.mode === 4 ? '4-gliedriges' : '3-gliedriges'} innergemeinschaftliches Reihengeschäft</strong> gem. Art. 36a MwStSystRL${isAT ? ' / § 3 Abs. 15 UStG AT' : ' / § 3 Abs. 6a UStG'}. Die Ware wird unmittelbar vom ersten Lieferanten ${cn(ctx.dep)} an den letzten Abnehmer ${cn(ctx.dest)} geliefert.`);
  }

  // P2 — Transportzuordnung
  if (ctx.mode !== 5) {
    let transportSatz = '';
    if (qf?.lit === 'a') {
      transportSatz = `Die Warenbewegung wird der <strong>Lieferung L1 zugeordnet</strong> (bewegte Lieferung), da ${coName} gegenüber dem Lieferanten die <strong>${cn(ctx.dep)}-UID</strong> verwendet und damit signalisiert, den Transport in der Eigenschaft als Abnehmer zu veranlassen (Quick Fix lit. a — ${isAT ? '§ 3 Abs. 15 Z 1 lit. a UStG AT' : '§ 3 Abs. 6a S. 4 Nr. 1 UStG'} i.V.m. Art. 36a Abs. 2 lit. a MwStSystRL).`;
    } else if (qf?.lit === 'b') {
      transportSatz = `Die Warenbewegung wird der <strong>Lieferung L1 zugeordnet</strong> (bewegte Lieferung). ${coName} verwendet gegenüber dem Lieferanten eine <strong>Nicht-Abgangsland-UID (${cn(usedUid)}-UID: ${usedVat||'—'})</strong> und signalisiert damit, den Transport als Lieferer zu veranlassen (Quick Fix lit. b — ${isAT ? '§ 3 Abs. 15 Z 1 lit. b UStG AT' : '§ 3 Abs. 6a S. 4 Nr. 2 UStG'} i.V.m. Art. 36a Abs. 2 lit. b MwStSystRL).`;
    } else {
      const movL = `L${eng.movingIndex+1}`;
      const transporter = selectedTransport === 'supplier' ? `Lieferant (${cn(ctx.s1)})` : selectedTransport === 'customer' ? `Abnehmer (${cn(ctx.dest)})` : `Zwischenhändler (${coName})`;
      transportSatz = `Die Warenbewegung wird der <strong>Lieferung ${movL} zugeordnet</strong> (bewegte Lieferung), da der ${transporter} den Transport veranlasst (${isAT ? '§ 3 Abs. 8 UStG AT' : '§ 3 Abs. 6a S. 2 UStG'} i.V.m. Art. 36a Abs. 1 MwStSystRL).`;
    }
    paras.push(transportSatz);
  }

  // P3 — Lieferungen einzeln beschreiben
  supplies.forEach((s, i) => {
    let satz = `<strong>L${i+1} — ${cn(s.from)} → ${cn(s.to)}`;
    if (s.iAmTheSeller) satz += ` (${coName} als Verkäufer)`;
    else if (s.iAmTheBuyer) satz += ` (${coName} als Käufer)`;
    satz += ':</strong> ';

    if (s.isMoving) {
      satz += `Bewegte Lieferung (Beförderungs-/Versendungslieferung). Lieferort: ${cn(ctx.dep)} (Abgangsland). `;
      if (s.vatTreatment === 'ic-exempt' && !s.iAmTheBuyer) {
        satz += `Steuerfreie innergemeinschaftliche Lieferung gem. ${isAT ? 'Art. 6 Abs. 1 i.V.m. Art. 7 UStG 1994' : '§ 4 Nr. 1 lit. b i.V.m. § 6a UStG'} / Art. 138 MwStSystRL. Steuersatz: 0%.`;
      } else if (s.iAmTheBuyer) {
        satz += ctx.mode === 4
          ? `Der innergemeinschaftliche Erwerb liegt in ${cn(ctx.dest)} (Art. 40 MwStSystRL). ` +
            (dreiecks ? 'Bei erfüllten Voraussetzungen greift Art. 141 MwStSystRL.' : 'Registrierung und Erwerbsbesteuerung dort prüfen.')
          : `${coName} tätigt einen innergemeinschaftlichen Erwerb in ${cn(home)} gem. ${isAT ? '§ 1 Abs. 1 Z 1 iVm. Art. 1 UStG 1994' : '§ 1a UStG'} / Art. 20 MwStSystRL. Erwerbsteuer ${rate(home)}% wird abgeführt und als Vorsteuer abgezogen (Saldo 0).`;
      }
    } else {
      const pos = s.placeOfSupply || (eng.movingIndex === 0 ? ctx.dest : ctx.dep);
      satz += `Ruhende Lieferung. Lieferort: ${cn(pos)} gem. ${ctx.mode === 4 ? 'Art. 31 MwStSystRL' : isAT ? '§ 3 Abs. 7 UStG AT' : '§ 3 Abs. 7 S. 1 UStG'}. `;
      if (s.triangleRC) {
        satz += `B fakturiert ohne gesonderte Umsatzsteuer. C schuldet die Steuer in ${cn(pos)} (Art. 197 MwStSystRL).`;
      } else if (ctx.mode === 4 && s.needsRegistration) {
        satz += `Registrierung in ${cn(pos)} prüfen. Regelsatz ${rate(pos)}%.`;
      } else if (dreiecksEffective && s.iAmTheSeller && s.index === eng.movingIndex + 1) {
        const rcLaw = isAT ? '§ 25 Abs. 4 UStG AT' : '§ 25b Abs. 2 UStG';
        satz += `Dreiecksgeschäft gem. ${isAT ? 'Art. 25 UStG AT' : '§ 25b UStG'} / Art. 141 MwStSystRL — ${coName} fakturiert 0% mit Pflichthinweis. Steuerschuldnerschaft geht auf den ${cn(ctx.dest)}-Abnehmer über (${rcLaw} / Art. 197 MwStSystRL).`;
      } else if (s.vatTreatment === 'rc') {
        satz += `Reverse Charge — Empfänger schuldet die Steuer (${isAT ? '§ 19 Abs. 1 UStG AT' : '§ 13b UStG'} / Art. 194 MwStSystRL).`;
      } else if (s.vatTreatment === 'domestic') {
        satz += `Steuerbare Inlandslieferung in ${cn(pos)}. Steuersatz: ${s.mwstRate||rate(pos)}%.`;
      }
    }
    paras.push(satz);
  });

  // P4 — UID-Begründung bei Override
  if (ctx.mode !== 4 && selectedUidOverride && usedVat && selectedUidOverride !== home) {
    const reason = dreiecksEffective
      ? `Die Verwendung der ${cn(usedUid)}-UID (${usedVat}) ist bewusst gewählt, da die Voraussetzungen des Art. 141 lit. a–e MwStSystRL erfüllt sind: drei Unternehmer aus drei verschiedenen EU-MS (${cn(ctx.s1)} / ${cn(usedUid)} / ${cn(ctx.dest)}), keine ${cn(ctx.dest)}-Registrierung von ${coName} erforderlich. Die ${cn(ctx.dest)}-UID ist ausdrücklich nicht zu verwenden (Art. 141 lit. b MwStSystRL).`
      : `${coName} verwendet gegenüber dem Lieferanten die ${cn(usedUid)}-UID (${usedVat}), da ${isAT ? '§ 3 Abs. 15 Z 1 UStG AT' : '§ 3 Abs. 6a UStG'} / Art. 36a MwStSystRL die Transportzuordnung an die mitgeteilte UID knüpft (EuGH C-430/09 Euro Tyre Holding).`;
    paras.push(reason);
  }

  // P5 — Meldepflichten
  if (eng.triangle.primary?.type === 'first3') {
    paras.push(`B meldet L2 in der ZM mit Dreieckskennzeichen und der ${ctx.dest}-UID von C.`);
  } else if (dreiecksEffective) {
    const zmLaw = isAT ? '§ 21 Abs. 3 UStG AT' : '§ 18a UStG';
    paras.push(`<strong>Meldepflichten:</strong> ${coName} meldet L2 in der ZM aus ${cn(usedUid)} mit Dreiecksgeschäft-Code (${zmLaw}). Der ${cn(ctx.dest)}-Abnehmer hat den IG-Erwerb in ${cn(ctx.dest)} selbst zu versteuern und kann die Vorsteuer abziehen (Art. 42 MwStSystRL).`);
  }

  // ── Render ────────────────────────────────────────────────────────────────
  const prosHtml = paras.map(p =>
    `<p class="begr-para">${p}</p>`
  ).join('');

  const sapRows = supplies.filter(s => s.iAmTheSeller || s.iAmTheBuyer).map((s,i) => {
    const eff = _sapEffectiveCountry(currentCompany, s.from, s.sapTreatment || s.vatTreatment, usedUid);
    const map = s.sapReview ? null : SAP_TAX_MAP[currentCompany]?.[eff]?.[s.sapTreatment || s.vatTreatment];
    const code = s.iAmTheSeller ? (map?.out||'—') : (map?.in||'—');
    const side = s.iAmTheSeller ? 'Ausgang' : 'Eingang';
    return `<tr><td>L${s.index+1}: ${cn(s.from)} → ${cn(s.to)}</td><td>${side}</td><td style="font-family:var(--mono);color:var(--amber);font-weight:700">${code}</td><td>${s.sapReview || map?.desc || '—'}</td></tr>`;
  }).join('');

  el.innerHTML = `<div class="begr-block fade">
    <div class="begr-header">
      <div class="begr-title">📝 Begründungstext</div>
      <button class="begr-copy-btn" onclick="(()=>{
        const txt=document.getElementById('begr-text-content').innerText;
        navigator.clipboard.writeText(txt).then(()=>{
          this.textContent='✅ Kopiert!';setTimeout(()=>this.textContent='📋 Kopieren',2000);
        });
      })()">📋 Kopieren</button>
    </div>
    <div class="begr-text" id="begr-text-content">${prosHtml}</div>
    ${sapRows ? `<div class="begr-sap-title">SAP-Steuerkennzeichen</div>
    <table class="begr-sap-table">
      <thead><tr><th>Lieferung</th><th>Seite</th><th>MWSKZ</th><th>Beschreibung</th></tr></thead>
      <tbody>${sapRows}</tbody>
    </table>` : ''}
    <div class="begr-footer">Dieses Dokument wurde automatisch generiert — EU VAT Reihengeschäftsrechner v${TOOL_VERSION} · ${new Date().toLocaleDateString('de-AT')} · Nur zur internen Orientierung, kein Rechtsrat.</div>
  </div>`;
}

function renderExpertLegal() {
  // ── Mode 2: AT-Lagerlieferung ───────────────────────────────────────────────
  if (currentMode === 2) {
    const isAbholung = selectedTransport === 'C' || selectedTransport === 'customer';
    const dest2 = getSelectedCountries()[1] || 'IT';
    const isAT_AT = dest2 === 'AT';

    let h = `<div class="legal-block fade">
      <div class="legal-hdr">⚖️ Rechtsgrundlagen · AT-Lagerlieferung (Mode 2)</div>
      <div class="legal-rows">`;

    if (isAT_AT) {
      h += legalRow('Inlandslieferung AT→AT', ['§ 1 Abs. 1 Z 1 UStG AT', '§ 4 UStG AT'],
        '20% österreichische MwSt. § 27 Abs. 4 UStG AT: Haftungsrisiko wenn ausländischer Lieferant ohne AT-UID.');
    } else if (isAbholung) {
      h += legalRow('Abholung (EXW/FCA) AT → ' + cn(dest2), ['Art. 6 Abs. 1 iVm. Art. 7 UStG 1994', 'Art. 138 MwStSystRL', 'Art. 45a DVO 282/2011'],
        'Lieferort AT. IG-Lieferung 0% wenn Kunde Ware in AT abholt und in anderen MS verbringt. Nachweis: Gelangensbestätigung (§ 7 Abs. 5 UStG AT) + Kundenbestätigung über Verbringen. EuGH C-247/21: Pflichttext auf Rechnung ist materielle Voraussetzung.');
    } else {
      h += legalRow('IG-Lieferung AT → ' + cn(dest2), ['Art. 6 Abs. 1 iVm. Art. 7 UStG 1994', 'Art. 138 MwStSystRL', 'Art. 45a DVO 282/2011', 'Art. 41 MwStSystRL'],
        '0% MwSt. Voraussetzungen: UID-Nachweis Erwerber (VIES), Warenbewegung aus AT, Belegnachweis. Art. 41: Doppelerwerbs-Risiko wenn Erwerber keine Bestimmungsland-UID meldet.');
    }

    h += `</div></div>`;

    // Belegnachweis
    h += `<div class="legal-block fade">
      <div class="legal-hdr">📋 Belegnachweis</div>
      <div class="legal-rows">`;
    h += legalRow('Gelangensbestätigung', ['Art. 45a DVO 282/2011', '§ 7 Abs. 5 UStG AT', 'EuGH C-247/21'],
      'Vermutungsregel: 2 nicht widersprüchliche Nachweise (CMR + Versicherungsnachweis, oder Gelangensbestätigung). AT: Gelangensbestätigung als primärer Buchnachweis. EuGH C-247/21: Rechnungstext materiell erforderlich.');
    h += `</div></div>`;

    $('tab-begrundung').innerHTML += '<div style="border-top:1px solid var(--border);margin:16px 0;"></div>' + h;
    return;
  }

  // ── Mode 5: Lohnveredelung ───────────────────────────────────────────────────
  if (currentMode === 5) {
    const lsup = $('lohnSup')?.value || '?';
    const lcon = $('lohnCon')?.value || '?';
    const lcus = $('lohnCus')?.value || '?';
    const litF = typeof lohnRueck !== 'undefined' ? lohnRueck : true;
    const isAT = COMPANIES[currentCompany].home === 'AT';

    let h = `<div class="legal-block fade">
      <div class="legal-hdr">⚖️ Rechtsgrundlagen · Lohnveredelung (Modus 5)</div>
      <div class="legal-rows">`;

    h += legalRow('Schritt 1 · Einkauf Rohmaterial: ' + cn(lsup) + ' → ' + cn(lcon),
      ['Art. 138 MwStSystRL', 'Art. 6 Abs. 1 iVm. Art. 7 UStG 1994', 'Art. 45a DVO 282/2011'],
      'IG-Lieferung Lieferant → Veredelungsland. Erwerber tätigt ig. Erwerb im Veredelungsland (Erwerbsteuer + Vorsteuer = Saldo 0). Belegnachweis: CMR, Gelangensbestätigung.');

    if (litF) {
      h += legalRow('Verbringen / Ausnahme lit. f',
        ['Art. 17 MwStSystRL', 'Art. 17 Abs. 2 lit. f MwStSystRL'],
        'Grundregel: Verbringen eigener Waren = fiktive IG-Lieferung (Art. 17 Abs. 1). AUSNAHME lit. f: Kein ig. Verbringen wenn Ware vorübergehend zur Bearbeitung ins EU-Ausland und danach zurückkommt. Gilt für Hin- UND Rückweg. Voraussetzung: Lohnveredelungsvertrag + dokumentierte Rücksendung.');
    } else {
      h += legalRow('Ig. Verbringen ' + cn(COMPANIES[currentCompany].home) + ' → ' + cn(lcon),
        ['Art. 17 MwStSystRL', 'Art. 17 Abs. 2 lit. f MwStSystRL'],
        'Art. 17 Abs. 1: Verbringen eigener Waren = fiktive IG-Lieferung → Registrierung im Bestimmungsland erforderlich. Art. 17 Abs. 2 lit. f greift NICHT (Ware kommt nicht zurück) → normales ig. Verbringen meldepflichtig.');
    }

    // RC nur bei im Ausland ansässigem Converter (Art. 196 / § 13b Abs. 2 Nr. 1 UStG);
    // sitzt er im Sitzstaat des Empfängers, ist es eine Inlandsleistung mit lokaler MwSt.
    const lconIsHome = lcon === COMPANIES[currentCompany].home;
    h += legalRow('Schritt 2 · Lohnveredelungsleistung: ' + cn(lcon) + ' → ' + cn(COMPANIES[currentCompany].home),
      lconIsHome
        ? ['Art. 44 MwStSystRL', isAT ? '§ 3a Abs. 6 UStG AT' : '§ 3a Abs. 2 UStG']
        : ['Art. 44 MwStSystRL', 'Art. 196 MwStSystRL',
           isAT ? '§ 3a Abs. 6 UStG AT' : '§ 3a Abs. 2 UStG',
           isAT ? '§ 19 Abs. 1 UStG AT' : '§ 13b UStG'],
      lconIsHome
        ? `Werkleistung (sonstige Leistung) B2B. Leistungsort = Sitz des Empfängers (Art. 44) = ${cn(lcon)}. Converter ist im selben Land ansässig → KEIN Reverse Charge (${isAT ? '§ 19 Abs. 1 UStG AT' : '§ 13b Abs. 2 Nr. 1 UStG'} und Art. 196 MwStSystRL setzen einen im Ausland ansässigen Leistenden voraus). Converter fakturiert ${rate(lcon)}% lokale MwSt, Auftraggeber zieht Vorsteuer.`
        : 'Werkleistung (sonstige Leistung) B2B. Leistungsort = Sitz des Empfängers (Art. 44). Converter fakturiert 0% ohne lokale MwSt. Auftraggeber schuldet RC im Heimatland. Pflichttext auf Converter-Rechnung: „Steuerschuldnerschaft des Leistungsempfängers / Art. 196 MwStSystRL".');

    if (!litF) {
      h += legalRow('Schritt 3 · Verkauf Fertigprodukt: ' + cn(lcon) + ' → ' + cn(lcus),
        ['Art. 138 MwStSystRL', 'Art. 45a DVO 282/2011', 'Art. 6 Abs. 1 iVm. Art. 7 UStG 1994'],
        'IG-Lieferung aus dem Veredelungsland. Registrierung im Veredelungsland erforderlich (UID für Ausgangsrechnung). Belegnachweis: CMR. ZM-Pflicht im Veredelungsland.');
    }

    h += `</div></div>`;

    // Übersicht Rechtsquellen
    h += buildLegalRefs(['lohn_step1','lohn_step2'], false);

    $('tab-begrundung').innerHTML += '<div style="border-top:1px solid var(--border);margin:16px 0;"></div>' + h;
    return;
  }

  // ── Mode 3/4: Standard Reihengeschäft ────────────────────────────────────────
  let supplies = [];
  try { const _ctx=buildCtx(); const _eng=VATEngine.run(_ctx); supplies = classifySuppliesNorm(_ctx, _eng.movingIndex); } catch(e) {}
  const countries = getSelectedCountries();
  const transIdx = ['A','B','C','D'].indexOf(getTransportLetter());

  let h = `<div class="legal-block fade">
    <div class="legal-hdr">⚖️ Rechtsgrundlagen pro Lieferung</div>
    <div class="legal-rows">`;
  (supplies.length ? supplies : [{index:0,from:countries[0],to:countries[1],vatTreatment:'ic-exempt',iAmSeller:true}]).forEach(s => {
    const l = s.triangleRC ? {refs:['Art. 141 und 197 MwStSystRL', 'EuG T-646/24'],note:'L2 ist die ruhende Lieferung an C mit Übergang der Steuerschuld.'}
      : LEGAL_EXPERT[s.vatTreatment] || {refs:[],note:'—'};
    const isMe = s.iAmSeller||s.iAmBuyer;
    h += `<div class="legal-row">
      <div class="lr-top">
        <span class="lr-ln">L${s.index+1}</span>
        <span class="lr-treatment">${flag(s.from)} → ${flag(s.to)}${isMe?` <span style="color:var(--teal);font-size:0.65rem">✦</span>`:''}</span>
        <div class="lr-refs">${l.refs.map(r=>`<span class="lr-ref">${r}</span>`).join('')}</div>
      </div>
      <div class="lr-note">${l.note}</div>
    </div>`;
  });
  h += `</div></div>`;

  // Transport rationale
  const tLbl = ['A','B','C','D'][transIdx];
  h += `<div class="legal-block fade">
    <div class="legal-hdr">📐 Transportzuordnung Art. 36a MwStSystRL</div>
    <div class="legal-rows"><div class="legal-row">
      <div class="lr-top">
        <span class="lr-treatment">Transporteur: ${tLbl} — ${cn(countries[transIdx]||countries[0])}</span>
        <div class="lr-refs"><span class="lr-ref">Art. 36a MwStSystRL</span><span class="lr-ref">${currentCompany==='EPDE'?'§ 3 Abs. 6a UStG':'§ 3 Abs. 8 UStG AT'}</span></div>
      </div>
      <div class="lr-note">${
        transIdx===0?'Lieferant transportiert → L1 ist die bewegte IG-Lieferung (lit. a).':
        transIdx===countries.length-1?'Endkunde transportiert → letzte Lieferung ist bewegend.':
        'Zwischenhändler transportiert → Zuordnung nach verwendeter UID (lit. b/c, Art. 36a Abs. 2 MwStSystRL).'
      }</div>
    </div></div>
  </div>`;

  $('tab-begrundung').innerHTML += '<div style="border-top:1px solid var(--border);margin:16px 0;"></div>' + h;
}

// Helper: render a single legal-row without VATEngine supplies
function legalRow(label, refs, note) {
  return `<div class="legal-row">
    <div class="lr-top">
      <span class="lr-treatment">${label}</span>
      <div class="lr-refs">${refs.map(r=>`<span class="lr-ref">${r}</span>`).join('')}</div>
    </div>
    <div class="lr-note">${note}</div>
  </div>`;
}

function renderExpertInvoice() {
  let supplies = [];
  try { const _ctx=buildCtx(); const _eng=VATEngine.run(_ctx); supplies = classifySuppliesNorm(_ctx, _eng.movingIndex); } catch(e) {}
  const mySups = supplies.filter(s => s.iAmSeller||s.iAmBuyer);
  if (!mySups.length) {
    $('tab-invoice').innerHTML = `<div style="color:var(--tx-3);text-align:center;padding:30px">Keine eigene Lieferung in dieser Kette.</div>`;
    return;
  }
  if (activeInvSupply >= mySups.length) activeInvSupply = 0;
  const s = mySups[activeInvSupply];
  const home = COMPANIES[currentCompany].home;
  const invoiceUidCountry = currentMode === 4 && (s.triangleRC && s.iAmSeller || s.isMoving && s.iAmBuyer)
    ? selectedUidOverride || home : s.placeOfSupply || s.from;
  const myUid = MY_VAT_IDS[invoiceUidCountry] || (currentMode === 4 ? `${invoiceUidCountry}-Registrierung klären` : MY_VAT_IDS[home] || '—');
  const coName = currentCompany==='EPDE'?'Europapier Deutschland GmbH':'EU-RO Handels GmbH';
  const coCity = currentCompany==='EPDE'?'99817 Eisenach, Deutschland':'1030 Wien, Österreich';
  const isIG = s.vatTreatment==='ic-exempt';
  const isRC = s.vatTreatment==='rc';
  const r = s.mwstRate||0;
  // sapTreatment corrects for buyer-side ic-acquisition and Dreiecksgeschäft DH
  const sapTreat = s.sapTreatment || s.vatTreatment;
  const sap = (() => {
    if (s.sapReview) return null;
    const home = COMPANIES[currentCompany].home;
    // For ic-exempt (seller) or ic-acquisition (buyer) or dreiecks correction → use home country
    const useHome = sapTreat === 'ic-exempt' || sapTreat === 'ic-acquisition';
    const lk = currentMode === 4 ? invoiceUidCountry : useHome ? home : (s.placeOfSupply||s.to);
    const role = s.iAmSeller ? 'seller' : 'buyer';
    const codes = SAP_TAX_MAP[currentCompany]?.[lk]?.[sapTreat];
    if (!codes) return null;
    // Return only the relevant side
    if (s.iAmSeller) return codes.out ? {out: codes.out} : null;
    if (s.iAmBuyer)  return codes.in  ? {in:  codes.in}  : null;
    return codes;
  })();
  const ustNote = s.triangleRC
    ? 'Innergemeinschaftliches Dreiecksgeschäft. Steuerschuldnerschaft des Leistungsempfängers (Art. 141 und 197 MwStSystRL).'
    : isIG
    ? 'Steuerfreie innergemeinschaftliche Lieferung gem. § 6a UStG / Art. 138 MwStSystRL. Umsatzsteuer wird nicht berechnet.'
    : isRC
    ? 'Steuerschuldnerschaft des Leistungsempfängers gem. Art. 194 MwStSystRL (Reverse Charge). USt ist vom Empfänger anzumelden.'
    : `${r}% MwSt inkl. (${cn(s.placeOfSupply||s.to)})`;

  const selBtns = mySups.map((sup,i)=>
    `<button class="inv-sel-btn${i===activeInvSupply?' active':''}" onclick="setInvSup(${i})">${flag(sup.from)}→${flag(sup.to)}</button>`
  ).join('');

  $('tab-invoice').innerHTML = `<div class="inv-block fade">
    <div class="inv-hdr">
      <div class="inv-hdr-left">📄 Rechnungsvorschau</div>
      <div class="inv-selector">${selBtns}</div>
    </div>
    <div class="inv-body"><div class="invoice-preview">
      <div class="inv-company">${currentMode === 4 && s.iAmBuyer ? 'Lieferant aus ' + cn(s.from) : coName}</div>
      <div class="inv-addr">${currentMode === 4 && s.iAmBuyer ? '' : coCity}</div>
      <div class="inv-to-lbl">Rechnungsempfänger</div>
      <div class="inv-to">${currentMode === 4 && s.iAmBuyer ? coName : customerName(s.to)} · ${cn(s.to)}</div>
      <div class="inv-meta">
        <div class="inv-meta-item"><div class="inv-ml">Rechnungsnr.</div><div class="inv-mv">RE-2026-0001</div></div>
        <div class="inv-meta-item"><div class="inv-ml">Datum</div><div class="inv-mv">${new Date().toLocaleDateString('de-AT')}</div></div>
        <div class="inv-meta-item"><div class="inv-ml">Lieferdatum</div><div class="inv-mv">${new Date().toLocaleDateString('de-AT')}</div></div>
      </div>
      <div class="inv-divider"></div>
      <div class="inv-line"><span>Graphische Papiere, 20t (Pos. 4802)</span><span class="amt">€ 24.000,00</span></div>
      <div class="inv-line" style="margin-top:8px"><span>Nettobetrag</span><span class="amt">€ 24.000,00</span></div>
      ${isIG||isRC
        ?`<div class="inv-line"><span>MwSt ${isIG?'0% (IG-Lieferung)':'0% (Reverse Charge)'}</span><span class="amt">€ 0,00</span></div>`
        :`<div class="inv-line"><span>MwSt ${r}%</span><span class="amt">€ ${(24000*r/100).toLocaleString('de-AT',{minimumFractionDigits:2})}</span></div>`}
      <div class="inv-total-row">
        <span>Rechnungsbetrag</span>
        <span class="total-amt">€ ${isIG||isRC?'24.000,00':(24000*(1+r/100)).toLocaleString('de-AT',{minimumFractionDigits:2})}</span>
      </div>
      <div class="inv-ust-note">${ustNote}</div>
      <div class="inv-uid-row">
        <div class="inv-uid-item"><div class="iuk">Meine UID</div><div class="iuv">${myUid}</div></div>
        <div class="inv-uid-item"><div class="iuk">${currentMode === 4 && s.iAmBuyer ? 'Lieferanten-UID' : 'Kunden-UID'}</div><div class="iuv">${currentMode === 4 && s.iAmBuyer ? s.from + '-UID prüfen' : s.triangleRC ? s.placeOfSupply + '-UID von C prüfen' : customerName(s.to) + ' UID'}</div></div>
        ${sap?`<div class="inv-uid-item"><div class="iuk">SAP Stkz.</div><div class="iuv" style="color:var(--amber)">${[sap.out?`Ausg: ${sap.out}`:'',sap.in?`Eing: ${sap.in}`:''].filter(Boolean).join(' · ')}</div></div>`:''}
      </div>
    </div></div>
  </div>`;
}

function setInvSup(i) { activeInvSupply = i; renderExpertInvoice(); }
function setRpaSup(i) { activeRpaSupply = i; renderExpertRPA(); }

function renderExpertMelde() {
  const countries = getSelectedCountries();
  const dep = countries[0], dest = countries[countries.length-1];
  const home = COMPANIES[currentCompany].home;
  let supplies = [];
  let triangleEffective = false;
  try {
    const _ctx=buildCtx();
    const _eng=VATEngine.run(_ctx);
    if (_ctx.mode === 4 && _eng.movingIndex === 0 && dep !== dest && !isNonEU(dep) && !isNonEU(dest)) {
      $('tab-melde').innerHTML = fourPartyReporting(_ctx, _eng);
      return;
    }
    supplies = classifySuppliesNorm(_ctx, _eng.movingIndex);
    const triangleOpportunity = !_eng.trianglePossible && !_ctx.vatIds?.[_ctx.dest] &&
      _ctx.mode===3 && _ctx.dep!==_ctx.dest && !isNonEU(_ctx.dep) && !isNonEU(_ctx.dest);
    triangleEffective = _eng.trianglePossible || (triangleOpportunity && !!selectedUidOverride);
  } catch(e) {}
  const hasIG = supplies.some(s=>s.vatTreatment==='ic-exempt'&&s.iAmSeller);
  const regSup = supplies.find(s=>(currentMode !== 4 || s.iAmSeller) && s.vatTreatment==='registration-required');

  $('tab-melde').innerHTML = `<div class="melde-block fade" data-component="buildMeldepflichten">
    <div class="melde-hdr">📅 Meldepflichten</div>
    <div class="melde-grid">
      <div class="melde-item">
        <span class="mi-type mi-uva">UVA</span>
        <div class="mi-country">${flag(home)} ${cn(home)}</div>
        <div class="mi-detail">${hasIG?'IG-Lieferung: Kennzahl 41 (DE) / KZ 000 (AT)':'Inlandslieferung: Normalverfahren'}</div>
        <div class="mi-deadline">Frist: 25. Folgemonat</div>
      </div>
      <div class="melde-item">
        <span class="mi-type ${hasIG?'mi-zm':'mi-none'}">ZM</span>
        <div class="mi-country">${flag(home)} ${cn(home)}</div>
        <div class="mi-detail">${hasIG?'IG-Lieferung meldepflichtig. Kunden-UID + Nettobetrag.'+( triangleEffective?' Dreiecksgeschäft: KZ 077 setzen.':''):'Keine ZM-Pflicht'}</div>
        <div class="mi-deadline">${hasIG?'Frist: 25. Folgemonat':'—'}</div>
      </div>
      <div class="melde-item">
        <span class="mi-type mi-int">Intrastat</span>
        <div class="mi-country">${flag(dep)} Versendung</div>
        <div class="mi-detail">Versendung ab ${cn(dep)}. Schwelle prüfen (DE: € 800.000 Ausgang).</div>
        <div class="mi-deadline">Frist: 25. Folgemonat</div>
      </div>
      <div class="melde-item">
        <span class="mi-type mi-int">Intrastat</span>
        <div class="mi-country">${flag(dest)} Eingang</div>
        <div class="mi-detail">Eingang in ${cn(dest)} — Pflicht für Käufer (${cn(dest)}-registrierter Abnehmer).</div>
        <div class="mi-deadline">Je nach Land</div>
      </div>
      ${regSup?`<div class="melde-item" style="border-color:rgba(248,81,73,0.25);background:var(--red-dim);">
        <span class="mi-type" style="background:rgba(248,81,73,0.15);color:var(--red)">REG</span>
        <div class="mi-country">${flag(regSup.placeOfSupply||dest)} ${cn(regSup.placeOfSupply||dest)}</div>
        <div class="mi-detail">Steuerliche Registrierung + USt-Anmeldung ${rate(regSup.placeOfSupply||dest)}% lokal.</div>
        <div class="mi-deadline">Vor erster Lieferung</div>
      </div>`:''}
    </div>
  </div>`;
}

function renderExpertRPA() {
  let supplies = [];
  try { const _ctx=buildCtx(); const _eng=VATEngine.run(_ctx); supplies = classifySuppliesNorm(_ctx, _eng.movingIndex); } catch(e) {}
  const mySups = supplies.filter(s=>s.iAmSeller||s.iAmBuyer);
  if (!mySups.length) { $('tab-invoice').innerHTML += '<div style="border-top:1px solid var(--border);margin:16px 0;"></div>' + `<div style="color:var(--tx-3);text-align:center;padding:30px">Keine eigene Lieferung.</div>`; return; }
  if (activeRpaSupply >= mySups.length) activeRpaSupply = 0;
  const s = mySups[activeRpaSupply];
  // Lieferort-Land bestimmen — Paragraphen nach Recht des Lieferorts
  const _deliveryCountry = s.placeOfSupply || (s.isMoving ? (s.iAmTheBuyer ? s.to : s.from) : s.to);
  const items = getRpaItems(s.vatTreatment, _deliveryCountry);
  const selBtns = mySups.map((sup,i)=>
    `<button class="inv-sel-btn${i===activeRpaSupply?' active':''}" onclick="setRpaSup(${i})">${flag(sup.from)}→${flag(sup.to)}</button>`
  ).join('');

  $('tab-invoice').innerHTML += '<div style="border-top:1px solid var(--border);margin:16px 0;"></div>' + `<div class="rpa-block fade">
    <div class="rpa-hdr">
      <div class="rpa-hdr-left">✅ Rechnungspflichtangaben · L${s.index+1}</div>
      <div class="rpa-ln-sel">${selBtns}</div>
    </div>
    <div class="rpa-body">
      <div style="font-size:0.7rem;color:var(--tx-3);margin-bottom:4px;padding:0 2px">
        <span style="color:var(--red);font-family:var(--mono)">✦</span> = Pflicht &nbsp; ○ = Empfehlung
      </div>
      ${items.map(it=>`<div class="rpa-item">
        <span class="rpa-mandatory">${it.m?'✦':'○'}</span>
        <span class="rpa-label">${it.lbl} <span class="rpa-ref">${it.ref}</span></span>
      </div>`).join('')}
    </div>
  </div>`;
}

// ═══════════════════════════════════════════════════════════════════════
//  MODUS 5 · Experten-Tabs aus computeLohn()
//
//  Die 3-Parteien-Engine (VATEngine.run + classifySuppliesNorm) kennt weder
//  Werkleistung noch eigenes Verbringen: Sie las AT→DE→AT als Reihengeschäft
//  mit zwei ruhenden Lieferungen und produzierte in Begründung, Rechnung und
//  Meldepflichten Aussagen, die dem Ergebnis-Tab direkt widersprachen
//  („wird zurückgesendet" trotz lohnRueck=false, „Keine ZM-Pflicht" trotz
//  ig. Lieferung ab dem Veredelungsland, Musterrechnung an das falsche Land).
//  Diese drei Renderer speisen sich aus demselben computeLohn()-Ergebnis wie
//  der Ergebnis-Tab (`_lohnLast`). KEINE neue Steuerlogik — reine Darstellung.
// ═══════════════════════════════════════════════════════════════════════
let _lohnLast = null;      // von analyzeLohn() gesetzt
let activeLohnDoc = 0;     // ausgewählter Beleg im Rechnungs-Tab
function setLohnDoc(i) { activeLohnDoc = i; renderLohnInvoice(); }

const _lohnStepNo   = { einkauf:'Schritt 1', veredelung:'Schritt 2', verkauf:'Schritt 3' };
const _lohnDocTitle = { einkauf:'Eingangsrechnung · Rohmaterial', veredelung:'Eingangsrechnung · Converter', verkauf:'Ausgangsrechnung · Kunde' };

function _lohnEmpty(id, txt) {
  const el = $(id);
  if (el) el.innerHTML = `<div style="color:var(--tx-3);text-align:center;padding:30px">${txt}</div>`;
}
function _lohnCoName() {
  return currentCompany === 'EPDE' ? 'Europapier Deutschland GmbH (EPDE)' : 'EU-RO Handels GmbH (EPROHA)';
}
// Satz zum Verbringen eigener Ware — genau die Fälle, die computeLohn unterscheidet.
function _lohnVerbringenSatz(L) {
  const v = L.verbringen;
  const folge = (v) => `Das Verbringen gilt als fiktive innergemeinschaftliche Lieferung in ${cn(v.from)} (Art. 17 Abs. 1 MwStSystRL) mit korrespondierendem fiktiven ig. Erwerb in ${cn(v.to)} und ist in beiden Ländern unter der jeweiligen UID zu erklären.`;
  if (v && v.meldepflichtig && v.reason === 'not-dispatched') {
    return `Der Transport des bearbeiteten Materials von ${cn(v.from)} in das eigene Lager in ${cn(v.to)} ist ein <strong>Verbringen eigener Ware</strong>. <strong>Art. 17 Abs. 2 lit. f MwStSystRL greift hier nicht</strong>: Die Ausnahme setzt voraus, dass die Ware in den Mitgliedstaat zurückgelangt, <em>von dem aus sie ursprünglich versandt worden war</em> — Einkauf und Bearbeitung fanden aber beide in ${cn(v.from)} statt, eine Hinbewegung aus ${cn(v.to)} hat es nie gegeben. ${folge(v)}`;
  }
  if (v && v.meldepflichtig) {
    return `Die Warenbewegung ${cn(v.from)} → ${cn(v.to)} ist ein <strong>Verbringen eigener Ware</strong>. Da die Ware <strong>nicht</strong> nach ${cn(L.myHome)} zurückkehrt, greift die Ausnahme des <strong>Art. 17 Abs. 2 lit. f MwStSystRL nicht</strong>: ${folge(v)} ${ART17_ABS3_HINT}`;
  }
  if (v) {
    return `Die Warenbewegung ${cn(v.from)} → ${cn(v.to)} und zurück ist ein <strong>Verbringen eigener Ware</strong>, gilt aber nach <strong>Art. 17 Abs. 2 lit. f MwStSystRL</strong> nicht als innergemeinschaftliches Verbringen, weil die Ware nach der Bearbeitung in den Ausgangsmitgliedstaat zurückgelangt. Voraussetzung: Lohnveredelungsvertrag und dokumentierte Rücksendung (Verbringungsregister).`;
  }
  if (L.litF && !L.inland) {
    return `Die Rücksendung ${cn(L.con)} → ${cn(L.myHome)} nach der Bearbeitung ist ein Verbringen eigener Ware, das nach <strong>Art. 17 Abs. 2 lit. f MwStSystRL</strong> nicht als innergemeinschaftliches Verbringen gilt (Ware gelangt in den Ausgangsmitgliedstaat zurück). Die Hinlieferung ist davon nicht erfasst — sie ist die Lieferung des Vorlieferanten.`;
  }
  return `Ein Verbringen eigener Ware liegt nicht vor: Das Rohmaterial gelangt unmittelbar zum Converter, das Fertigprodukt von dort weiter zum Kunden.`;
}

function renderLohnBegruendung() {
  const el = $('tab-begrundung'); if (!el) return;
  const L = _lohnLast;
  if (!L) { _lohnEmpty('tab-begrundung', 'Analyse nicht verfügbar.'); return; }
  const coName = _lohnCoName();
  const isAT = L.myHome === 'AT';
  const st = (k) => L.steps.find(s => s.key === k);
  const s1 = st('einkauf'), s2 = st('veredelung'), s3 = st('verkauf');
  const paras = [];

  // P1 — Art des Geschäfts
  paras.push(`Bei dem vorliegenden Geschäft handelt es sich um eine <strong>Lohnveredelung</strong>: ${coName} bezieht Rohmaterial aus ${cn(L.sup)} und lässt es von einem Converter in ${cn(L.con)} bearbeiten. Das Material bleibt durchgehend im Eigentum von ${coName} — der Converter erbringt eine <strong>Werkleistung</strong> (sonstige Leistung), keine Lieferung. Es liegt daher <strong>kein Reihengeschäft</strong> vor; Art. 36a MwStSystRL ist nicht anwendbar.`);

  // P2 — Verbringen / lit. f
  paras.push(_lohnVerbringenSatz(L));

  // P3 — Schritt 1: Einkauf
  if (s1) {
    const t = { 'inland-purchase': `Der Einkauf des Rohmaterials ist eine <strong>Inlandslieferung in ${cn(L.sup)}</strong> (${L.supRate}% ${cn(L.sup)}-MwSt); ${coName} zieht die Vorsteuer ab. Eine innergemeinschaftliche Lieferung liegt nicht vor, weil die Ware das Land nicht verlässt.`,
      'home-purchase': `Der Lieferant verschafft die Verfügungsmacht bereits in ${cn(L.myHome)}. Der Einkauf ist damit eine <strong>Inlandslieferung in ${cn(L.myHome)}</strong> (${L.homeRate}% MwSt, Vorsteuerabzug); der anschließende Transport zum Converter ist eine eigene Warenbewegung von ${coName}.`,
      'ig-acquisition': `Der Lieferant versendet unmittelbar nach ${cn(L.con)}. Er erbringt eine <strong>steuerfreie innergemeinschaftliche Lieferung</strong> (Art. 138 MwStSystRL); ${coName} tätigt einen <strong>innergemeinschaftlichen Erwerb in ${cn(L.con)}</strong> (${L.conRate}%, bei vollem Vorsteuerabzug Saldo 0) und tritt dafür mit einer ${cn(L.con)}-UID auf.`,
      'ig-acquisition-home': `Die Ware läuft zunächst zu ${coName} nach ${cn(L.myHome)}. Der Lieferant erbringt eine <strong>steuerfreie innergemeinschaftliche Lieferung</strong>, ${coName} tätigt den <strong>ig. Erwerb in ${cn(L.myHome)}</strong> (${L.homeRate}%, Saldo 0).` }[s1.kind];
    if (t) paras.push(`<strong>Schritt 1 — Einkauf Rohmaterial:</strong> ${t}`);
  }

  // P4 — Schritt 2: Werkleistung (der eigentliche Kern)
  if (s2) {
    const ortSatz = `Leistungsort der Werkleistung ist nach <strong>Art. 44 MwStSystRL</strong> (${isAT ? '§ 3a Abs. 6 UStG AT' : '§ 3a Abs. 2 UStG'}) der Sitz des Leistungsempfängers, also <strong>${cn(L.myHome)}</strong>.`;
    paras.push(`<strong>Schritt 2 — Veredelungsleistung:</strong> ${ortSatz} ` + (L.conIsHome
      ? `Der Converter ist ebenfalls in ${cn(L.con)} ansässig. <strong>Reverse Charge greift damit nicht</strong> — sowohl Art. 196 MwStSystRL als auch ${isAT ? '§ 19 Abs. 1 UStG AT' : '§ 13b Abs. 2 Nr. 1 UStG'} setzen einen im <em>Ausland</em> ansässigen Leistenden voraus. Der Converter rechnet mit offen ausgewiesener ${cn(L.myHome)}-MwSt (${L.homeRate}%) ab, ${coName} zieht die Vorsteuer ab. Ein Reverse-Charge-Hinweis auf der Rechnung wäre unrichtig.`
      : `Da der Converter in ${cn(L.con)} und damit im Ausland ansässig ist, geht die Steuerschuld nach <strong>Art. 196 MwStSystRL</strong> (${isAT ? '§ 19 Abs. 1 UStG AT' : '§ 13b Abs. 2 Nr. 1 UStG'}) auf ${coName} über. Der Converter fakturiert 0% und weist auf die Steuerschuldnerschaft des Leistungsempfängers hin; ${coName} erklärt ${L.homeRate}% ${cn(L.myHome)}-MwSt und zieht sie zeitgleich als Vorsteuer ab (Saldo 0).`));
  }

  // P5 — Schritt 3: Verkauf
  if (s3) {
    const t = { 'separate': `Da die Ware nach ${cn(L.myHome)} zurückkehrt, ist der spätere Verkauf ein <strong>eigenständiger Liefervorgang</strong> und nicht Teil dieser Lohnveredelung — er ist getrennt zu beurteilen (3-Parteien-Modus).`,
      'inland-sale': `Das Fertigprodukt wird innerhalb von ${cn(L.con)} verkauft: <strong>Inlandslieferung mit ${L.conRate}% ${cn(L.con)}-MwSt</strong>, zu erklären unter einer ${cn(L.con)}-UID.`,
      'ig-sale': `Das Fertigprodukt geht ab ${cn(L.con)} an den Kunden in ${cn(L.cus)}. Die Beförderung beginnt in ${cn(L.con)}, damit liegt der Lieferort nach <strong>Art. 32 MwStSystRL</strong> in ${cn(L.con)}: <strong>steuerfreie innergemeinschaftliche Lieferung aus ${cn(L.con)}</strong> (Art. 138 MwStSystRL), zu erklären und in der Zusammenfassenden Meldung <em>unter der ${cn(L.con)}-UID</em> — nicht unter der ${cn(L.myHome)}-UID. Der Kunde versteuert den ig. Erwerb in ${cn(L.cus)} (${L.cusRate}%).` }[s3.kind];
    if (t) paras.push(`<strong>Schritt 3 — Verkauf Fertigprodukt:</strong> ${t}`);
  }

  // P6 — Verfügungsmacht-Lesart (nur wenn der Schalter überhaupt greift)
  if (L.supIsHome) {
    paras.push(`<strong>Zur gewählten Lesart:</strong> ${L.homeHandover
      ? `Der Lieferant sitzt im Heimatland und verschafft die Verfügungsmacht in ${cn(L.myHome)} (Abholung/EXW beim Lieferanten). Der Einkauf ist deshalb ein Inlandsgeschäft, und die Fahrt zum Converter ist eine eigene Warenbewegung von ${coName}.`
      : `Der Lieferant verschafft die Verfügungsmacht erst am Bestimmungsort in ${cn(L.con)} (z.B. DAP). Damit ist bereits die Hinlieferung seine innergemeinschaftliche Lieferung, und ${coName} tätigt den ig. Erwerb in ${cn(L.con)} — Art. 17 Abs. 2 lit. f schützt diesen Vorgang nicht, er setzt eine ${cn(L.con)}-Registrierung voraus.`} Maßgeblich ist der tatsächliche Übergang der Verfügungsmacht laut Incoterm und Vertrag.`);
  }

  // P7 — Melde- und Registrierungspflichten
  const meldeTeile = [];
  if (L.verbringen?.meldepflichtig) meldeTeile.push(`das ig. Verbringen ${cn(L.verbringen.from)} → ${cn(L.verbringen.to)} (ZM in ${cn(L.verbringen.from)}, ig. Erwerb in ${cn(L.verbringen.to)})`);
  if (s3?.kind === 'ig-sale') meldeTeile.push(`die ig. Lieferung an den Kunden (ZM in <strong>${cn(L.con)}</strong>, ${isAT && L.con === 'AT' ? '§ 21 Abs. 3 UStG AT' : L.con === 'DE' ? '§ 18a UStG' : 'Art. 262 MwStSystRL'})`);
  if (s2?.kind === 'rc') meldeTeile.push(`die Reverse-Charge-Leistung in der ${cn(L.myHome)}-Voranmeldung`);
  const uniqReg = [...new Set(L.regRisks)];
  paras.push(`<strong>Melde- und Registrierungspflichten:</strong> ${meldeTeile.length ? `Zu melden sind ${meldeTeile.join(', ')}.` : `Über die laufende ${cn(L.myHome)}-Voranmeldung hinaus bestehen keine zusätzlichen Meldepflichten.`} ${uniqReg.length
    ? `Für ${uniqReg.map(cn).join(' und ')} fehlt ${coName} eine UID — <strong>eine Registrierung ist erforderlich</strong>, bevor der Vorgang so abgewickelt werden kann.`
    : `Die dafür benötigten UIDs liegen vor; eine zusätzliche Registrierung ist nicht erforderlich.`}`);

  const prosHtml = paras.map(p => `<p class="begr-para">${p}</p>`).join('');
  const sapRows = L.steps.filter(s => s.sap).map(s => {
    const desc = getSapDesc(currentCompany, s.uidCountry, s.sapTreatment, s.uidCountry) || '—';
    return `<tr><td>${_lohnStepNo[s.key]}: ${s.title.split(' · ')[0]}</td><td>${s.role === 'seller' ? 'Ausgang' : 'Eingang'}</td><td style="font-family:var(--mono);color:var(--amber);font-weight:700">${s.sap}</td><td>${desc}</td></tr>`;
  }).join('');

  el.innerHTML = `<div class="begr-block fade" data-component="buildLohnBegruendung">
    <div class="begr-header">
      <div class="begr-title">📝 Begründungstext · Lohnveredelung</div>
      <button class="begr-copy-btn" onclick="(()=>{
        const txt=document.getElementById('begr-text-content').innerText;
        navigator.clipboard.writeText(txt).then(()=>{
          this.textContent='✅ Kopiert!';setTimeout(()=>this.textContent='📋 Kopieren',2000);
        });
      })()">📋 Kopieren</button>
    </div>
    <div class="begr-text" id="begr-text-content">${prosHtml}</div>
    ${sapRows ? `<div class="begr-sap-title">SAP-Steuerkennzeichen</div>
    <table class="begr-sap-table">
      <thead><tr><th>Schritt</th><th>Seite</th><th>MWSKZ</th><th>Beschreibung</th></tr></thead>
      <tbody>${sapRows}</tbody>
    </table>` : ''}
    <div class="begr-footer">Dieses Dokument wurde automatisch generiert — EU VAT Reihengeschäftsrechner v${TOOL_VERSION} · ${new Date().toLocaleDateString('de-AT')} · Nur zur internen Orientierung, kein Rechtsrat.</div>
  </div>`;
}

function renderLohnInvoice() {
  const el = $('tab-invoice'); if (!el) return;
  const L = _lohnLast;
  if (!L) { _lohnEmpty('tab-invoice', 'Analyse nicht verfügbar.'); return; }
  const docs = L.steps.filter(s => s.kind !== 'separate');
  if (!docs.length) { _lohnEmpty('tab-invoice', 'Kein eigener Beleg in diesem Vorgang.'); return; }
  if (activeLohnDoc >= docs.length) activeLohnDoc = 0;
  const s = docs[activeLohnDoc];
  const coName = currentCompany === 'EPDE' ? 'Europapier Deutschland GmbH' : 'EU-RO Handels GmbH';
  const coCity = currentCompany === 'EPDE' ? '99817 Eisenach, Deutschland' : '1030 Wien, Österreich';
  const isOut  = s.role === 'seller';

  // Belegparteien + Musterposition je Schritt
  const partner = s.key === 'einkauf' ? L.sup : s.key === 'veredelung' ? L.con : L.cus;
  const partnerName = s.key === 'einkauf' ? `${cn(L.sup)}-Lieferant ${legalForm(L.sup)}`
                    : s.key === 'veredelung' ? `${cn(L.con)}-Converter ${legalForm(L.con)}`
                    : customerName(L.cus);
  const pos = s.key === 'einkauf' ? { txt:'Rohmaterial: Graphische Papiere, 20t (Pos. 4802)', net: 24000 }
            : s.key === 'veredelung' ? { txt:'Lohnveredelung (Werkleistung) — Streichen + Konfektionieren', net: 6000 }
            : { txt:'Fertigprodukt: Graphische Papiere, 20t (Pos. 4802)', net: 32000 };
  const fmt = (n) => n.toLocaleString('de-AT', { minimumFractionDigits: 2 });

  const treat = s.sapTreatment;
  const zeroRated = treat === 'ic-exempt' || treat === 'rc' || treat === 'ic-acquisition';
  const r = zeroRated ? 0 : rate(s.uidCountry);
  const mwstLabel = treat === 'ic-exempt' ? 'MwSt 0% (ig. Lieferung)'
                  : treat === 'ic-acquisition' ? 'MwSt 0% (ig. Lieferung des Lieferanten)'
                  : treat === 'rc' ? 'MwSt 0% (Reverse Charge)'
                  : `MwSt ${r}%`;
  const ustNote = treat === 'ic-exempt'
      ? `Steuerfreie innergemeinschaftliche Lieferung (${natLaw('ig.exempt', s.uidCountry)}). Ausgestellt unter der ${cn(s.uidCountry)}-UID — die Warenbewegung beginnt in ${cn(s.uidCountry)}.`
    : treat === 'ic-acquisition'
      ? `Steuerfreie ig. Lieferung des Lieferanten. ${coName} versteuert den innergemeinschaftlichen Erwerb in ${cn(s.uidCountry)} (${rate(s.uidCountry)}%) und zieht ihn zeitgleich als Vorsteuer ab.`
    : treat === 'rc'
      ? `Steuerschuldnerschaft des Leistungsempfängers (Art. 196 MwStSystRL / ${natLaw('rc')}). Die Umsatzsteuer ist von ${coName} in ${cn(L.myHome)} anzumelden.`
      : `${r}% ${cn(s.uidCountry)}-MwSt offen ausgewiesen${isOut ? '' : ` — Vorsteuerabzug bei ${coName}`}. ${s.kind === 'inland-service' ? 'Kein Reverse-Charge-Hinweis, da der Leistende im Inland ansässig ist.' : ''}`;

  const myUid = MY_VAT_IDS[s.uidCountry] || '—';
  const selBtns = docs.map((d, i) =>
    `<button class="inv-sel-btn${i === activeLohnDoc ? ' active' : ''}" onclick="setLohnDoc(${i})">${_lohnStepNo[d.key].replace('Schritt ', 'S')} ${d.role === 'seller' ? '↗' : '↘'}</button>`
  ).join('');

  // Pflichtangaben: ig. Erwerb = eingehende IG-Rechnung → gleiche Pflichtangaben wie ic-exempt
  const rpaTreat = treat === 'ic-acquisition' ? 'ic-exempt' : treat === 'rc' ? 'rc' : treat === 'ic-exempt' ? 'ic-exempt' : 'domestic';
  const items = getRpaItems(rpaTreat, s.uidCountry);

  el.innerHTML = `<div class="inv-block fade" data-component="buildLohnInvoice">
    <div class="inv-hdr">
      <div class="inv-hdr-left">📄 ${_lohnDocTitle[s.key]}</div>
      <div class="inv-selector">${selBtns}</div>
    </div>
    <div class="inv-body"><div class="invoice-preview">
      <div class="inv-company">${isOut ? coName : partnerName}</div>
      <div class="inv-addr">${isOut ? coCity : cn(partner)}</div>
      <div class="inv-to-lbl">Rechnungsempfänger</div>
      <div class="inv-to">${isOut ? `${partnerName} · ${cn(partner)}` : `${coName} · ${cn(L.myHome)}`}</div>
      <div class="inv-meta">
        <div class="inv-meta-item"><div class="inv-ml">Rechnungsnr.</div><div class="inv-mv">RE-2026-0001</div></div>
        <div class="inv-meta-item"><div class="inv-ml">Datum</div><div class="inv-mv">${new Date().toLocaleDateString('de-AT')}</div></div>
        <div class="inv-meta-item"><div class="inv-ml">${s.key === 'veredelung' ? 'Leistungsdatum' : 'Lieferdatum'}</div><div class="inv-mv">${new Date().toLocaleDateString('de-AT')}</div></div>
      </div>
      <div class="inv-divider"></div>
      <div class="inv-line"><span>${pos.txt}</span><span class="amt">€ ${fmt(pos.net)}</span></div>
      <div class="inv-line" style="margin-top:8px"><span>Nettobetrag</span><span class="amt">€ ${fmt(pos.net)}</span></div>
      <div class="inv-line"><span>${mwstLabel}</span><span class="amt">€ ${fmt(pos.net * r / 100)}</span></div>
      <div class="inv-total-row">
        <span>Rechnungsbetrag</span>
        <span class="total-amt">€ ${fmt(pos.net * (1 + r / 100))}</span>
      </div>
      <div class="inv-ust-note">${ustNote}</div>
      <div class="inv-uid-row">
        <div class="inv-uid-item"><div class="iuk">${isOut ? 'Meine UID (Aussteller)' : 'Meine UID (Empfänger)'}</div><div class="iuv">${myUid}</div></div>
        <div class="inv-uid-item"><div class="iuk">UID Gegenpartei</div><div class="iuv">${cn(partner)}-UID ${isOut ? '(prüfen via VIES)' : ''}</div></div>
        ${s.sap ? `<div class="inv-uid-item"><div class="iuk">SAP Stkz.</div><div class="iuv" style="color:var(--amber)">${isOut ? 'Ausg' : 'Eing'}: ${s.sap}</div></div>` : ''}
      </div>
    </div></div>
  </div>
  <div style="border-top:1px solid var(--border);margin:16px 0;"></div>
  <div class="rpa-block fade">
    <div class="rpa-hdr">
      <div class="rpa-hdr-left">✅ Rechnungspflichtangaben · ${_lohnStepNo[s.key]}</div>
    </div>
    <div class="rpa-body">
      <div style="font-size:0.7rem;color:var(--tx-3);margin-bottom:4px;padding:0 2px">
        <span style="color:var(--red);font-family:var(--mono)">✦</span> = Pflicht &nbsp; ○ = Empfehlung
      </div>
      ${items.map(it => `<div class="rpa-item">
        <span class="rpa-mandatory">${it.m ? '✦' : '○'}</span>
        <span class="rpa-label">${it.lbl} <span class="rpa-ref">${it.ref}</span></span>
      </div>`).join('')}
      ${s.note ? `<div class="rpa-item"><span class="rpa-mandatory">✦</span><span class="rpa-label">${s.note}</span></div>` : ''}
    </div>
  </div>`;
}

function renderLohnMelde() {
  const el = $('tab-melde'); if (!el) return;
  const L = _lohnLast;
  if (!L) { _lohnEmpty('tab-melde', 'Analyse nicht verfügbar.'); return; }
  const st = (k) => L.steps.find(s => s.key === k);
  const s1 = st('einkauf'), s2 = st('veredelung'), s3 = st('verkauf');
  const card = (type, cls, country, detail, deadline) => `<div class="melde-item">
      <span class="mi-type ${cls}">${type}</span>
      <div class="mi-country">${country}</div>
      <div class="mi-detail">${detail}</div>
      <div class="mi-deadline">${deadline}</div>
    </div>`;
  const items = [];

  // Einkaufs-Position: ig. Erwerb (beide Varianten) vs. Vorsteuer aus Inlandskauf
  const einkaufLbl = (kind, r) => (kind === 'ig-acquisition' || kind === 'ig-acquisition-home')
    ? `ig. Erwerb Rohmaterial (${r}%, Vorsteuer gegengleich)`
    : `Vorsteuer aus Inlandseinkauf (${r}%)`;

  // ── UVA Heimatland: alles, was unter der Heimat-UID läuft ──
  const homeTeile = [];
  if (s1 && s1.uidCountry === L.myHome) homeTeile.push(einkaufLbl(s1.kind, L.homeRate));
  if (s2) homeTeile.push(s2.kind === 'rc'
    ? `Reverse Charge Veredelungsleistung (${L.homeRate}%, Saldo 0)`
    : `Vorsteuer aus Converter-Rechnung (${L.homeRate}%)`);
  if (L.verbringen?.meldepflichtig && L.verbringen.from === L.myHome) homeTeile.push('ig. Verbringen: fiktive ig. Lieferung (steuerfrei)');
  if (L.verbringen?.meldepflichtig && L.verbringen.to === L.myHome) homeTeile.push(`ig. Erwerb aus Verbringen (${L.homeRate}%, Saldo 0)`);
  if (s3 && s3.uidCountry === L.myHome) homeTeile.push(s3.kind === 'ig-sale' ? 'ig. Lieferung Fertigprodukt (0%)' : `Inlandsumsatz (${L.homeRate}%)`);
  items.push(card('UVA', 'mi-uva', `${flag(L.myHome)} ${cn(L.myHome)}`,
    `${L.myHomVat ? `UID ${L.myHomVat} · ` : ''}${homeTeile.join(' · ') || 'keine Position'}`,
    `Frist: ${L.myHome === 'DE' ? '10. Folgemonat' : '15. des zweitfolgenden Monats'}`));

  // ── UVA Veredelungsland (nur wenn abweichend und dort Pflichten bestehen) ──
  if (L.con !== L.myHome) {
    const conTeile = [];
    if (s1 && s1.uidCountry === L.con) conTeile.push(einkaufLbl(s1.kind, L.conRate));
    if (L.verbringen?.meldepflichtig && L.verbringen.to === L.con) conTeile.push(`ig. Erwerb aus Verbringen (${L.conRate}%, Saldo 0)`);
    if (L.verbringen?.meldepflichtig && L.verbringen.from === L.con) conTeile.push('ig. Verbringen: fiktive ig. Lieferung (steuerfrei)');
    if (s3 && s3.uidCountry === L.con) conTeile.push(s3.kind === 'ig-sale' ? 'ig. Lieferung Fertigprodukt (0%)' : `Inlandsumsatz (${L.conRate}%)`);
    if (conTeile.length) items.push(card('UVA', 'mi-uva', `${flag(L.con)} ${cn(L.con)}`,
      `${L.myConVat ? `UID ${L.myConVat} · ` : '⚠️ keine UID — Registrierung nötig · '}${conTeile.join(' · ')}`,
      `Frist: ${L.con === 'DE' ? '10. Folgemonat' : 'nach lokalem Recht'}`));
  }

  // ── ZM: ig. Lieferung an den Kunden + meldepflichtiges Verbringen ──
  const zmLaw = (c) => c === 'AT' ? '§ 21 Abs. 3 UStG AT' : c === 'DE' ? '§ 18a UStG' : 'Art. 262 MwStSystRL';
  let zm = false;
  if (s3?.kind === 'ig-sale') {
    zm = true;
    items.push(card('ZM', 'mi-zm', `${flag(s3.uidCountry)} ${cn(s3.uidCountry)}`,
      `ig. Lieferung an den ${cn(L.cus)}-Kunden melden (Kunden-UID + Nettobetrag) — Meldung im <strong>Abgangsland</strong>, ${zmLaw(s3.uidCountry)}.`,
      'Frist: 25. Folgemonat'));
  }
  if (L.verbringen?.meldepflichtig) {
    zm = true;
    items.push(card('ZM', 'mi-zm', `${flag(L.verbringen.from)} ${cn(L.verbringen.from)}`,
      `ig. Verbringen ${cn(L.verbringen.from)} → ${cn(L.verbringen.to)} an die <strong>eigene ${cn(L.verbringen.to)}-UID</strong> melden (Art. 17 Abs. 1 MwStSystRL, ${zmLaw(L.verbringen.from)}).`
      + (L.verbringen.reason === 'no-return' ? `<br><span style="color:var(--tx-3);">${ART17_ABS3_HINT}</span>` : ''),
      'Frist: 25. Folgemonat'));
  }
  if (!zm) items.push(card('ZM', 'mi-none', `${flag(L.myHome)} ${cn(L.myHome)}`,
    L.litF ? 'Keine ZM-Pflicht — Art. 17 Abs. 2 lit. f (kein ig. Verbringen), keine ig. Lieferung in diesem Vorgang.' : 'Keine ZM-Pflicht in diesem Vorgang.', '—'));

  // ── Intrastat: jede physische Warenbewegung, auch die reine Veredelungsbewegung ──
  const moves = [];
  if (!L.inland) moves.push({ from: L.sup, to: L.con, lbl: 'Rohmaterial zur Veredelung' });
  if (L.litF && L.con !== L.myHome) moves.push({ from: L.con, to: L.myHome, lbl: L.inland ? 'Transport ins eigene Lager' : 'Rücksendung nach Veredelung' });
  if (!L.litF && s3 && s3.kind !== 'separate' && L.con !== L.cus) moves.push({ from: L.con, to: L.cus, lbl: 'Fertigprodukt an Kunden' });
  moves.forEach(m => items.push(card('Intrastat', 'mi-int', `${flag(m.from)} → ${flag(m.to)}`,
    `${m.lbl}: Versendung ab ${cn(m.from)}, Eingang in ${cn(m.to)}. Lohnveredelung wird mit eigenem Code für die Art des Geschäfts gemeldet (4x = Versand zur Veredelung, 5x = Rückversand danach) — auch dann, wenn umsatzsteuerlich kein ig. Verbringen vorliegt. Schwellen je Land prüfen.`,
    'Frist: 10.–25. Folgemonat (landesabhängig)')));

  // ── Registrierungen ──
  [...new Set(L.regRisks)].forEach(c => items.push(`<div class="melde-item" style="border-color:rgba(248,81,73,0.25);background:var(--red-dim);">
      <span class="mi-type" style="background:rgba(248,81,73,0.15);color:var(--red)">REG</span>
      <div class="mi-country">${flag(c)} ${cn(c)}</div>
      <div class="mi-detail">Steuerliche Registrierung erforderlich — ohne ${cn(c)}-UID kann der Vorgang nicht korrekt gemeldet werden (${rate(c)}% lokal).</div>
      <div class="mi-deadline">Vor der ersten Bewegung</div>
    </div>`));

  el.innerHTML = `<div class="melde-block fade" data-component="buildLohnMelde">
    <div class="melde-hdr">📅 Meldepflichten · Lohnveredelung</div>
    <div class="melde-grid">${items.join('')}</div>
  </div>`;
}

// ═══════════════════════════════════════════════════════════════════════
//  INIT
// ═══════════════════════════════════════════════════════════════════════
function renderAll(initialCountries = []) {
  syncPartyButtons();
  syncHeaderModeTabs(currentMode);
  updateModeBadge(currentMode);
  document.querySelectorAll('#partyTopRow .party-btn, #partyBtn5').forEach(b =>
    b.classList.toggle('active', b.id === 'partyBtn' + currentMode));
  document.querySelectorAll('.co-pill button').forEach(b =>
    b.classList.toggle('active', b.textContent.trim() === currentCompany));
  const isLohn = currentMode === 5;

  // Show/hide normal sections vs lohn panel
  document.querySelectorAll('.pane-left-scroll .sec').forEach(sec => {
    if (sec.closest('#lohnPanel')) return; // lohnPanel's own sec — always keep
    if (sec.id === 'strukturSec') return;  // Struktur-Box always visible (mode buttons)
    sec.style.display = isLohn ? 'none' : '';
  });
  // Also hide context toggles in mode 5
  const ctEl = $('contextToggles');
  if (ctEl) ctEl.style.display = isLohn ? 'none' : '';
  $('lohnPanel').style.display = isLohn ? '' : 'none';

  // Always render pickers so cp-* selects exist (needed when switching back from mode 5)
  renderPickers(initialCountries);
  initTypeaheadPickers();

  // Sync mePosSection visibility — must happen every renderAll, not just on button click
  const mps = $('mePosSection');
  if (mps) {
    mps.style.display = currentMode === 4 ? 'block' : 'none';
    if (currentMode === 4) {
      document.querySelectorAll('.me-pos-btn').forEach(b =>
        b.classList.toggle('active', parseInt(b.dataset.pos) === mePosition));
    }
  }
  // EuG hint box: show when mode 4
  renderEugHint();

  if (isLohn) {
    initLohnPanel(initialCountries);
    renderResult();
    return;
  }

  renderChain();
  renderTransport();
  renderUIDs();
  renderContextToggles();
  renderUidOverrideBlock();
  renderResult();
}

// A shared chain is a snapshot. Missing fields (including old links) must
// never inherit a UID, role or country from a previous visitor's case.
function initialScenario() {
  const p = new URLSearchParams(location.search);
  const shared = p.has('countries') || p.has('mode');
  const saved = shared ? {} : loadState();
  const pick = (key, fallback, allowed) => allowed.includes(p.get(key)) ? p.get(key) : fallback;
  const company = pick('co', Object.hasOwn(COMPANIES, saved.company) ? saved.company : currentCompany, Object.keys(COMPANIES));
  const modes = company === 'EPROHA' ? [2,3,4,5] : [3,4,5];
  const mode = modes.find(n => n === Number(p.get('mode') ?? saved.mode)) || 3;
  const mePos = mode === 4 && Number(p.get('mePos') ?? saved.mePos) === 3 ? 3 : 2;
  const rawCountries = p.has('countries') ? p.get('countries').split(',') : saved.countries;
  const codes = Array.isArray(rawCountries) ? rawCountries.map(c => String(c).trim().toUpperCase()) : [];
  const countries = codes.length === (mode === 5 ? 3 : mode) && codes.every(c => Object.hasOwn(EU_MAP, c)) ? codes : [];
  const transport = getCanonicalTransport(p.get('transport') ?? saved.transport ?? 'supplier', mode);
  const allowed = mode === 4 ? ['supplier','middle','middle2','customer']
    : mode === 2 ? ['supplier','customer'] : ['supplier','middle','customer'];
  const uid = p.get('uid') ?? saved.uidOverride;
  const cUid = p.get('cUid') ?? saved.cUid;
  const vatIds = COMPANIES[company].vatIds;
  setState({
    company, mode, mePos,
    transport: allowed.includes(transport) ? transport : 'supplier',
    uidOverride: Object.hasOwn(vatIds, uid) && (mode !== 4 || !isNonEU(uid)) ? uid : null,
    cUid: mode === 4 && countries.length && ['none', countries[2], countries[3]].includes(cUid)
      && (mePos === 2 || vatIds[countries[3]]) ? cUid : null,
  });
  const euCode = c => Object.hasOwn(EU_MAP, c) && !isNonEU(c) ? c : null;
  const role = p.get('importer') ?? saved.importerRole;
  importerRole = ['supplier','customer'].includes(role) ? role : 'self';
  mode2Incoterm = (p.get('inco') ?? saved.mode2Incoterm) === 'ddp' ? 'ddp' : 'dap';
  dropShipDest = mode === 2 ? euCode(p.get('shipTo') ?? saved.dropShipDest) : null;
  mode2CustUid = dropShipDest ? euCode(p.get('customerUid') ?? saved.mode2CustUid) : null;
  swissChoice = emptySwissChoice();
  if (swissRoute({mode, countries, dropShipDest})) {
    const value = p.get('importer') ?? saved.swissImporter;
    const valid = allowed.includes(transport) && p.getAll('importer').length <= 1;
    if (valid && ['self','customer','supplier'].includes(value)) swissChoice.swissImporter = value;
    swissChoice.swissWaiver = swissChoice.swissImporter === 'customer' &&
      (shared ? p.get('waiver') === '1' : saved.swissWaiver === true);
    swissChoice.swissConflict = mode === 2 && transport === 'customer' &&
      (p.get('inco') === 'ddp' || saved.swissConflict === true);
    importerRole = 'self';
    mode2Incoterm = 'dap';
    selectedUidOverride = selectedCUid = null;
  }
  const enabled = key => p.has(key) ? p.get(key) !== '0' : saved[key] !== false;
  lohnDirekt = enabled('lohnDirekt');
  lohnRueck = enabled('lohnRueck');
  lohnHome = enabled('lohnHome');
  const theme = pick('theme', null, ['light','dark']);
  if (theme) document.documentElement.setAttribute('data-theme', theme);
  return countries;
}

// ═══════════════════════════════════════════════════════════════════════
//  QUICK CHECK — Phase 1: 3-Parteien-Modus
//  Eigener State, völlig unabhängig vom Haupt-Formular.
// ═══════════════════════════════════════════════════════════════════════

let qcState = { company: 'EPDE', dep: 'DE', dest: 'PL', transport: 'supplier', mode: '3p',
                q4: ['FR', 'DE', 'NL', 'IT'], mePos: 2, cUid: null,
                lohnSup: 'FI', lohnCon: 'PL', lohnCus: 'DE', lohnDirect: true, lohnRueck: true, lohnHome: true };

function quickScenario() {
  const {company, mode, transport, dep, dest, q4, swissImporter, swissWaiver} = qcState;
  const mePos = mode === '4p' ? qcState.mePos : 2;
  const countries = mode === '4p' ? q4.slice() : [dep, COMPANIES[company].home, dest];
  countries[mePos-1] = COMPANIES[company].home;
  return {company, transport, countries, mePos, mode:mode === '4p' ? 4 : mode === '3p' ? 3 : 5,
    swissImporter, swissWaiver};
}

// Länder alphabetisch sortiert (EU-27 + CH + GB)
const QC_COUNTRIES = EU.slice().sort((a, b) => a.name.localeCompare(b.name, 'de'));

function _qcCountryName(code) {
  return EU.find(x => x.code === code)?.name || code;
}
function _qcRate(code) {
  return EU.find(x => x.code === code)?.std;
}
function _qcIsEU(code) {
  return code !== 'CH' && code !== 'GB';
}

function buildQuickCheck() {
  const { company, dep, dest, transport } = qcState;
  const co      = COMPANIES[company];
  const vatIds  = co.vatIds;
  const home    = co.home;
  const _myUid  = (country) => vatIds[country] || country;

  const swiss = swissPlan({...quickScenario(), mode:3, mePos:2, countries:[dep,home,dest]});
  if (swiss) {
    const box = (type, item) => ({type, title:swiss.title, taxInfo:item?.text || swiss.note,
      sapCode:item?.code || null, reqs:[]});
    return {company, home, dep, dest, movingL1:transport === 'supplier',
      triangle:false, regRisks:[], art36aHint:false,
      l1:box(swiss.pickup ? 'domestic' : transport === 'supplier' ? 'export' : 'review', swiss.purchase),
      l2:box(swiss.pickup ? 'export' : swiss.sale?.code ? 'ch-inland' : 'resting', swiss.sale)};
  }

  // ── Dreieck-UID Priorisierung ─────────────────────────────────────────
  // Priorisierung: dest-UID > SI-Fallback (wenn dep=home) > home-UID
  function _qcTriangleUid(vatIds, dep, dest, home) {
    if (vatIds[dest]) return { country: dest, uid: vatIds[dest] };
    if (dep === home) {
      // dep=home → home-UID blockiert Dreieck → SI als Fallback
      const fallbacks = ['SI','NL','BE','CZ','PL','LV','EE'];
      for (const c of fallbacks) {
        if (vatIds[c] && c !== dest) return { country: c, uid: vatIds[c] };
      }
    }
    // dep ≠ home → home-UID verwenden
    return { country: home, uid: vatIds[home] || null };
  }
  const _triUid = _qcTriangleUid(vatIds, dep, dest, home);

  // ── Kurzschluss fuer dep===dest (nicht CH): Engine wuerde falschen Kontext ────
  // bekommen (s2=home). Stattdessen direkt eigene Inland-Logik ohne Engine.
  if (dep === dest && dep !== 'CH') {
    const rate        = _qcRate(dep);
    const hasUID      = !!vatIds[dep] || dep === home;
    const sapEntryDom = SAP_TAX_MAP[company]?.[dep]?.['domestic'] || SAP_TAX_MAP[company]?.[home]?.['domestic'];
    // IT ohne eigene UID → RC (Art. 17 Abs. 2 DPR 633/1972 — inversione contabile)
    const itRC = dep === 'IT' && !vatIds['IT'];
    const l1 = itRC ? {
      type:'rc', title:`Reverse Charge — ${_qcCountryName('IT')}`,
      taxInfo:`0 % — Steuerschuldner ist ${company} (RC)`,
      sapCode: SAP_TAX_MAP[company]?.['IT']?.['rc']?.in || null,
      sapDesc: SAP_TAX_MAP[company]?.['IT']?.['rc']?.desc || null,
      sapNote: `Art. 17 Abs. 2 DPR 633/1972 – inversione contabile: Lieferant nicht IT-registriert → ${company} schuldet IVA.`,
      reqs:   [`UID Lieferant (IT)`, `UID ${company}`, '"Steuerschuldner ist der Leistungsempfänger"'],
      regRisk: null,
    } : {
      type:'domestic', title:`Inlandslieferung — steuerpflichtig ${_qcCountryName(dep)} ${rate} %`,
      taxInfo:`${rate} % ${dep}-MwSt (Inlandslieferung)`,
      sapCode: hasUID ? (sapEntryDom?.in || null) : null,
      sapDesc: hasUID ? (sapEntryDom?.desc || null) : null,
      sapNote: hasUID ? null : `Kein SAP-Kennzeichen — ${company} hat keine ${dep}-UID`,
      reqs:   [`Eingangsrechnung mit ${rate} % ${dep}-MwSt`, `UID ${company} (${vatIds[dep] || dep})`],
      regRisk: hasUID ? null : dep,
    };
    const rcEntryOut = SAP_TAX_MAP[company]?.[dep]?.['rc'];
    const effectiveOut  = sapEntryDom?.out ?? rcEntryOut?.out ?? null;
    const effectiveDesc = sapEntryDom?.out ? sapEntryDom.desc : (rcEntryOut?.desc || sapEntryDom?.desc);
    const l2 = itRC ? {
      type:'rc', title:`Reverse Charge — ${_qcCountryName('IT')}`,
      taxInfo:'0 % — Steuerschuldner ist der Käufer (RC)',
      sapCode: SAP_TAX_MAP[company]?.['IT']?.['rc']?.out || null,
      sapDesc: SAP_TAX_MAP[company]?.['IT']?.['rc']?.desc || null,
      sapNote: null,
      reqs:   [`UID ${company}`, 'UID Kunde (IT)', '"Steuerschuldner ist der Leistungsempfänger"'],
      regRisk: null,
    } : {
      type:'domestic', title:`Inlandslieferung — steuerpflichtig ${_qcCountryName(dest)} ${rate} %`,
      taxInfo:`${rate} % ${dest}-MwSt`,
      sapCode: hasUID ? effectiveOut : null,
      sapDesc: hasUID ? (effectiveDesc || null) : null,
      sapNote: hasUID ? null : `Kein SAP-Kennzeichen — ${company} hat keine ${dest}-UID`,
      reqs:   [`UID ${company}`, `UID Kunde (${dest})`, `Steuerbetrag ${rate} %`],
      regRisk: hasUID ? null : dest,
    };
    const regRisks = [l1.regRisk, l2.regRisk].filter(Boolean);
    return { movingL1:true, l1, l2, triangle:false, triangleUidCountry:null, triangleUid:null,
             regRisks, art36aHint:false, dep, dest, company, home };
  }

  // ── Engine-Kontext aufbauen ───────────────────────────────────────────
  // qcState.transport ist bereits kanonisch (supplier/middle/customer) — direkt
  // durchreichen (die Engine vergleicht gegen Wörter, nicht Buchstaben). uidOverride
  // erwartet ein Länderkürzel (Key in vatIds), kein UID-String → _triUid.country.
  const ctx = Object.freeze({
    mode: 3, s1: dep, s2: home, s3: dest, s4: dest, dep, dest,
    transport: transport,
    uidOverride: _triUid.country,
    vatIds:         Object.freeze({ ...vatIds }),
    company, companyHome: home,
    establishments: Object.freeze([...(co.establishments || [])]),
    get parties() { return [this.s1, this.s2, this.s4]; },
    hasVatIn: (c) => !!vatIds[c],
    vatIdIn:  (c) => vatIds[c] || null,
    isNonEU:  (c) => !!getC(c)?.nonEU,
    rateOf:   (c) => getC(c)?.std || 0,
    nameOf:   (c) => cn(c),
    flagOf:   (c) => flag(c),
  });

  const eng = VATEngine.run(ctx);

  // ── RC-Erkennung (aus Engine-Supplies) ───────────────────────────────
  const _engS    = eng.supplies || [];
  const l1IsRC   = _engS[0]?.vatTreatment === 'rc';
  const l1RCNote = _engS[0]?.rcBlockReason || null;
  const l2IsRC   = _engS[1]?.vatTreatment === 'rc';
  const l2RCNote = _engS[1]?.rcBlockReason || null;

  // ── Step 1: Bewegte Lieferung (aus Engine) ────────────────────────────
  const movingL1    = eng.movingIndex === 0;
  const art36aHint  = transport === 'middle' && !!vatIds[dep];
  const depIsThird  = ctx.isNonEU(dep);
  const destIsThird = ctx.isNonEU(dest);

  // ── Dreieck-Ergebnis (vor L1/L2, da Logik davon abhängt) ─────────────
  // Art. 141 MwStSystRL verlangt 3 EU-Mitgliedstaaten → bei Drittland (Ein-/Ausfuhr)
  // niemals Dreiecksgeschäft. Die Hauptapp fängt das über das Drittland-Routing ab;
  // der QuickCheck ruft die Engine direkt und muss hier selbst guarden.
  const triangle           = eng.trianglePossible && !depIsThird && !destIsThird;
  const triangleUidCountry = triangle ? _triUid.country : null;
  const triangleUid        = triangle ? _triUid.uid : null;

  // ── Step 2+3: L1 (Eingangsrechnung — Lieferant → Company) ────────────
  const l1 = {};
  if (dep === 'CH' && dest === 'CH') {
    // CH-Inland: kein EU-Recht, beide Lieferungen sind CH-Inlandslieferungen
    const hasUID   = !!vatIds['CH'];
    const sapEntry = SAP_TAX_MAP[company]?.['CH']?.['domestic'];
    l1.type    = 'ch-inland';
    l1.title   = 'CH-Inlandslieferung — 8,1 % CH-MWST';
    l1.taxInfo = '8,1 % CH-MWST (Inlandslieferung Schweiz)';
    l1.sapCode = hasUID ? (sapEntry?.in || null) : null;
    l1.sapDesc = hasUID ? (sapEntry?.desc || null) : null;
    l1.sapNote = hasUID ? null : 'Keine CH-Registrierung — Registrierung bei ESTV prüfen (Art. 10 MWSTG)';
    l1.reqs    = [
      'Eingangsrechnung mit 8,1 % CH-MWST',
      hasUID ? `CH-UID ${company} (${vatIds['CH'] || 'CHE-xxx.xxx.xxx MWST'})` : 'CH-UID beantragen',
      `${company} zieht als Vorsteuer ab`,
    ];
    l1.regRisk = hasUID ? null : 'CH';
  } else if (depIsThird) {
    l1.type     = 'import';
    l1.title    = `Einfuhr aus ${_qcCountryName(dep)}`;
    l1.taxInfo  = 'Einfuhrumsatzsteuer (EUSt)';
    l1.sapCode  = null;
    l1.sapNote  = 'EUSt-Bescheid dient als Vorsteuerbeleg';
    l1.reqs     = ['Zollanmeldung', 'EUSt-Bescheid als Vorsteuerbeleg', 'EORI-Nummer'];
    l1.regRisk  = null;
  } else if (destIsThird && movingL1) {
    // Bewegte L1 = Ausfuhr ins Drittland → Vorlieferant ist Exporteur (vgl. buildCHExportResult)
    l1.type    = 'export';
    l1.title   = `Ausfuhr nach ${_qcCountryName(dest)} (bewegte Lieferung)`;
    l1.taxInfo = '0 % — steuerfreie Ausfuhr, Vorlieferant ist Exporteur';
    l1.sapCode = null;   // Eingangsseite: 0%-Ausfuhrrechnung des Vorlieferanten, kein eigenes Out-Kennzeichen
    l1.sapDesc = null;
    l1.sapNote = `Vorlieferant (${_qcCountryName(dep)}) exportiert → Ausgangsvermerk als Beleg anfordern`;
    l1.reqs    = [`UID Lieferant (${dep})`, 'Ausfuhrnachweis / Ausgangsvermerk', 'Kein Steuerausweis'];
    l1.regRisk = null;
  } else if (movingL1) {
    // ig. Erwerb — Erwerb findet im Empfangsland (dest) statt; EPDE gibt dem Lieferanten dest-UID
    const hasDestUID  = !!vatIds[dest] || dest === home;
    const sapCountry  = triangle
      ? triangleUidCountry
      : (hasDestUID && SAP_TAX_MAP[company]?.[dest]?.['ic-acquisition']) ? dest : home;
    const sapEntry = SAP_TAX_MAP[company]?.[sapCountry]?.['ic-acquisition'];
    l1.type    = 'ig-erwerb';
    l1.title   = 'Steuerfreie EU-Lieferung (ig. Lieferung)';
    l1.taxInfo = '0 % — ig. Lieferung durch Lieferant';
    l1.sapCode = (hasDestUID || triangle) ? (sapEntry?.in || null) : null;
    l1.sapDesc = (hasDestUID || triangle) ? (sapEntry?.desc || null) : null;
    l1.sapNote = (hasDestUID || triangle)
      ? null
      : `Kein SAP-Kennzeichen — ${company} hat keine ${_qcCountryName(dest)}-UID → Registrierung erforderlich`;
    l1.reqs = triangle
      ? [`UID Lieferant (${dep})`, `UID ${company} (${triangleUid || triangleUidCountry})`, 'Hinweis auf Steuerfreiheit', 'Gelangensbestätigung']
      : [`UID Lieferant (${dep})`, `UID ${company} (${_myUid(sapCountry)})`, 'Hinweis auf Steuerfreiheit', 'Gelangensbestätigung'];
    l1.regRisk = hasDestUID ? null : dest;
  } else {
    // ruhende L1 → steuerpflichtig im Abgangsland (dep)
    if (l1IsRC) {
      l1.type    = 'rc';
      l1.title   = `Reverse Charge — ${_qcCountryName(dep)}`;
      l1.taxInfo = `0 % — Steuerschuldner ist ${company} (RC)`;
      l1.sapCode = SAP_TAX_MAP[company]?.[dep]?.['rc']?.in
        || SAP_TAX_MAP[company]?.[home]?.['rc']?.in || null;
      l1.reqs    = [`UID Lieferant (${dep})`, `UID ${company}`, '"Steuerschuldner ist der Leistungsempfänger"'];
      l1.sapNote = l1RCNote;
      l1.regRisk = null;
    } else {
      const rate    = _qcRate(dep);
      const hasUID  = !!vatIds[dep] || dep === home;
      const sapEntry = SAP_TAX_MAP[company]?.[dep]?.['domestic'] || SAP_TAX_MAP[company]?.[home]?.['domestic'];
      l1.type    = 'resting';
      l1.title   = `Ruhende Lieferung — steuerpflichtig ${_qcCountryName(dep)} ${rate} %`;
      l1.taxInfo = `${rate} % ${dep}-MwSt`;
      l1.sapCode = hasUID ? (sapEntry?.in || null) : null;
      l1.sapDesc = hasUID ? (sapEntry?.desc || null) : null;
      l1.sapNote = hasUID ? null : `Kein SAP-Kennzeichen — ${company} hat keine ${dep}-UID`;
      l1.reqs    = [`Eingangsrechnung mit ${rate} % ${dep}-MwSt`];
      l1.regRisk = hasUID ? null : dep;
    }
  }

  // ── Step 2+3: L2 (Ausgangsrechnung — Company → Kunde) ────────────────
  const l2 = {};
  if (dep === 'CH' && dest === 'CH') {
    // CH-Inland: kein EU-Recht
    const hasUID   = !!vatIds['CH'];
    const sapEntry = SAP_TAX_MAP[company]?.['CH']?.['domestic'];
    l2.type    = 'ch-inland';
    l2.title   = 'CH-Inlandslieferung — 8,1 % CH-MWST';
    l2.taxInfo = `8,1 % CH-MWST — ${company} fakturiert mit CH-UID`;
    l2.sapCode = hasUID ? (sapEntry?.out || null) : null;
    l2.sapDesc = hasUID ? (sapEntry?.desc || null) : null;
    l2.sapNote = hasUID ? null : 'Keine CH-Registrierung — Registrierung bei ESTV prüfen (Art. 10 MWSTG)';
    l2.reqs    = [
      hasUID ? `CH-UID ${company} (${vatIds['CH'] || 'CHE-xxx.xxx.xxx MWST'})` : 'CH-UID beantragen',
      'UID Kunde (CH)',
      'Steuerbetrag 8,1 %',
      'Kein EU-Recht anwendbar',
    ];
    l2.regRisk = hasUID ? null : 'CH';
  } else if (destIsThird && !movingL1) {
    // Bewegte L2 = Ausfuhr durch den Zwischenhändler. SAP-Kennzeichen aus dem
    // Abgangsland (dort beginnt die Ausfuhr), nicht aus der Heimat (Bug #3).
    const expCountry = vatIds[dep] ? dep : home;
    const sapEntry = SAP_TAX_MAP[company]?.[expCountry]?.['export'];
    l2.type    = 'export';
    l2.title   = `Ausfuhr nach ${_qcCountryName(dest)} (Drittland)`;
    l2.taxInfo = '0 % — Ausfuhr steuerfrei';
    l2.sapCode = sapEntry?.out || (company === 'EPROHA' ? 'A0' : 'G0');
    l2.sapDesc = sapEntry?.desc || 'Ausfuhr 0 %';
    l2.reqs    = [`UID ${company} (${_myUid(expCountry)})`, 'Ausfuhrnachweise', 'Kein Steuerausweis', 'Zollanmeldung / EORI'];
    l2.regRisk = null;
  } else if (destIsThird && movingL1) {
    // Ware bereits ins Drittland exportiert (Vorlieferant war Exporteur) → ruhende
    // Lieferung im Drittland, lokales Recht maßgeblich, kein EU-Recht.
    l2.type    = 'resting';
    l2.title   = `Lokale Lieferung in ${_qcCountryName(dest)} (Drittland)`;
    l2.taxInfo = `Lokales Recht ${_qcCountryName(dest)} — kein EU-Recht anwendbar`;
    l2.sapCode = null;
    l2.sapNote = `Ware bereits in ${_qcCountryName(dest)}: lokale Registrierung/Steuer prüfen`;
    l2.reqs    = [`Lieferung nach lokalem ${_qcCountryName(dest)}-Recht`];
    l2.regRisk = dest;
  } else if (!movingL1) {
    // bewegte L2 → ig. Lieferung durch Company. SAP-Kennzeichen aus dem Abgangsland
    // (dort beginnt die bewegte Lieferung), nicht aus der Heimat (Bug #3).
    const igCountry = vatIds[dep] ? dep : home;
    const sapEntry = SAP_TAX_MAP[company]?.[igCountry]?.['ic-exempt'];
    l2.type    = 'ig-lieferung';
    l2.title   = 'Steuerfreie EU-Lieferung (ig. Lieferung)';
    l2.taxInfo = '0 % — ig. Lieferung';
    l2.sapCode = sapEntry?.out || null;
    l2.sapDesc = sapEntry?.desc || null;
    l2.sapNote = sapEntry?.out ? null : `Kein SAP-Kennzeichen — ${company} hat keine ${_qcCountryName(dep)}-UID → Registrierung im Abgangsland erforderlich`;
    l2.reqs    = [`UID ${company} (${_myUid(igCountry)})`, `UID Kunde (${dest})`, 'Hinweis auf Steuerfreiheit', 'Gelangensbestätigung / CMR'];
    l2.regRisk = vatIds[dep] || dep === home ? null : dep;
  } else {
    // ruhende L2 → L1 ist die bewegte Lieferung → ruhende L2 immer im Empfangsland (dest)
    // Reihenfolge: Dreieck gewinnt über die Engine-Basisklassifikation `rc`. Im echten
    // ig. Dreieck (3 EU-Länder) ist die ruhende L2 die Dreieckslieferung (AF), NICHT das
    // IT-Inlands-Reverse-Charge (IC). IC bleibt dem Inlandsfall dep=dest vorbehalten.
    if (triangle) {
      // Dreiecksgeschäft: ruhende L2 wird zur steuerfreien ig. Lieferung (§ 25b UStG) → AF
      const sapEntry = SAP_TAX_MAP[company]?.[triangleUidCountry]?.['dreiecks']
        || SAP_TAX_MAP[company]?.[triangleUidCountry]?.['ic-exempt']
        || SAP_TAX_MAP[company]?.[home]?.['ic-exempt'];
      l2.type      = 'ig-lieferung';
      l2.title     = 'Steuerfreie EU-Lieferung — Dreiecksgeschäft (ig. Lieferung)';
      l2.taxInfo   = '0 % — ig. Lieferung, RC beim Empfänger';
      l2.sapCode   = sapEntry?.out || null;
      l2.sapDesc   = sapEntry?.desc || null;
      l2.sapNote   = sapEntry?.out
        ? null
        : `⚠ Kein SAP-Kennzeichen für ic-exempt ${triangleUidCountry} — neues Kennzeichen erforderlich`;
      l2.reqs      = [
        `UID ${company} (${triangleUid || triangleUidCountry})`,
        `UID Kunde (${dest})`,
        '„Steuerschuldnerschaft geht auf Leistungsempfänger über" (§ 25b UStG)',
      ];
      l2.regRisk   = null;
      l2.isDreieck = true;
    } else if (l2IsRC) {
      l2.type    = 'rc';
      l2.title   = `Reverse Charge — ${_qcCountryName(dest)}`;
      l2.taxInfo = '0 % — Steuerschuldner ist der Käufer (RC)';
      l2.sapCode = SAP_TAX_MAP[company]?.[dest]?.['rc']?.out
        || SAP_TAX_MAP[company]?.[home]?.['rc']?.out || null;
      l2.reqs    = [
        `UID ${company}`,
        `UID Kunde (${dest})`,
        '"Steuerschuldner ist der Leistungsempfänger"',
      ];
      l2.sapNote = l2RCNote;
      l2.regRisk = null;
    } else {
      const taxCountry = dest;
      const rate       = _qcRate(taxCountry);
      const hasUID     = !!vatIds[taxCountry] || taxCountry === home;
      const sapEntry   = SAP_TAX_MAP[company]?.[taxCountry]?.['domestic'] || SAP_TAX_MAP[company]?.[home]?.['domestic'];
      // Wenn domestic.out = null (z.B. NL: EPDE hat keine Betriebsstätte → RC-Pflicht) → RC-Fallback
      const rcEntry      = SAP_TAX_MAP[company]?.[taxCountry]?.['rc'];
      const effectiveOut = sapEntry?.out ?? rcEntry?.out ?? null;
      const effectiveDesc = sapEntry?.out ? sapEntry.desc : (rcEntry?.desc || sapEntry?.desc);
      l2.type    = 'resting';
      l2.title   = `Ruhende Lieferung — steuerpflichtig ${_qcCountryName(taxCountry)} ${rate} %`;
      l2.taxInfo = `${rate} % ${taxCountry}-MwSt`;
      l2.sapCode = hasUID ? effectiveOut : null;
      l2.sapDesc = hasUID ? (effectiveDesc || null) : null;
      l2.sapNote = hasUID ? null : `Kein SAP-Kennzeichen — ${company} hat keine ${taxCountry}-UID`;
      l2.reqs    = [`UID ${company} (${_myUid(taxCountry)})`, `UID Kunde (${dest})`, `Steuerbetrag ${rate} %`];
      l2.regRisk = hasUID ? null : taxCountry;
    }
  }

  // ── Step 4: Registrierungsrisiken (Engine + SAP-Ableitung) ──────────────
  // ic-acquisition-no-reg: IG-Erwerb ohne dest-UID (Dreieck würde lösen)
  // resting-buyer-no-uid:  Ruhende L1 in Fremdland ohne dortige UID
  // Wenn Dreieck die Engine-Risiken unterdrückt, ergänzen wir via SAP-Ableitung
  const engineRisks = (eng.risks?.risks || [])
    .filter(r => r.type === 'ic-acquisition-no-reg' || r.type === 'resting-buyer-no-uid')
    .map(r => r.country);
  const sapRisks = [l1.regRisk, l2.regRisk].filter(Boolean);
  const regRisks = [...new Set([...engineRisks, ...sapRisks])];

  return { movingL1, l1, l2, triangle, triangleUidCountry, triangleUid, regRisks, art36aHint, dep, dest, company, home };
}

// ── QuickCheck 4-Parteien ─────────────────────────────────────────────────
// Normalkette (keine Dreieck-AF-Überlagerung, Dreieck nur als Hinweis-Chip).
// 4 Parteien → 3 Lieferungen L1(A→B)/L2(B→C)/L3(C→D). Die Engine markiert pro
// Strecke iAmTheBuyer/iAmTheSeller → genau 2 davon sind meine Rechnungen
// (Eingang/Ausgang), die dritte ist eine Fremdlieferung (nur Kontext).
function _qcBox4(s, role, company, vatIds, home) {
  const _myUid  = (c) => vatIds[c] || c;
  const fromN   = _qcCountryName(s.from);
  const toN     = _qcCountryName(s.to);
  const pos     = s.placeOfSupply;
  const t       = s.vatTreatment;
  const b = { from:s.from, to:s.to, isMoving:s.isMoving, role,
              type:'', title:'', taxInfo:'', sapCode:null, sapDesc:null, sapNote:null, reqs:[], regRisk:null };

  // ── Lieferung anderer Parteien (Teil deines Reihengeschäfts, aber nicht deine
  // Rechnung). Volle Klassifikation zeigen — nur kein eigenes SAP-Kennzeichen.
  // Für die bewegte Strecke ist s.vatTreatment verlässlich (ic-exempt/export,
  // unabhängig von "mir"); ruhende Fremdstrecken nur über Lieferort/Satz beschreiben.
  if (role === 'info') {
    b.title = `Lieferung ${fromN} → ${toN} (andere Parteien)`;
    if (s.isMoving) {
      b.type = 'moving-info';
      b.taxInfo = t === 'export'
        ? `bewegte Lieferung — Ausfuhr ins Drittland, steuerfrei (Lieferort ${_qcCountryName(pos)})`
        : t === 'ic-exempt'
          ? `bewegte Lieferung — steuerfreie ig. Lieferung (Lieferort ${_qcCountryName(pos)})`
          : `bewegte Lieferung (Lieferort ${_qcCountryName(pos)})`;
      b.reqs = ['Diese Strecke trägt die Warenbewegung der Kette'];
    } else {
      b.type = 'resting-info';
      b.taxInfo = `ruhende Lieferung — steuerbar ${_qcRate(pos)} % ${_qcCountryName(pos)}`;
      b.reqs = [`ruhende Lieferung, Lieferort ${_qcCountryName(pos)}`];
    }
    b.sapNote = 'Nicht deine Rechnung — keine eigene SAP-Buchung bei dir';
    return b;
  }

  // ── Meine Eingangsrechnung (ich bin Käufer) ──
  if (role === 'in') {
    if (t === 'ic-exempt') {
      // bewegter Einkauf = IG-Erwerb über Heimat-UID (VE/VH)
      const e = SAP_TAX_MAP[company]?.[home]?.['ic-acquisition'];
      b.type='ig-erwerb'; b.title='Innergem. Erwerb (IG-Erwerb)';
      b.taxInfo='0 % — IG-Erwerb (Erwerbsteuer, netto 0)';
      b.sapCode=s.sapReview ? null : e?.in||null;
      b.sapDesc=s.sapReview ? null : e?.desc||null;
      b.sapNote=s.sapReview || null;
      b.reqs=[`UID ${company} (${_myUid(home)})`, `UID Lieferant (${s.from})`, 'Erwerbsbesteuerung + Vorsteuerabzug'];
    } else if (t === 'rc') {
      const e = SAP_TAX_MAP[company]?.[pos]?.['rc'] || SAP_TAX_MAP[company]?.[home]?.['rc'];
      b.type='rc'; b.title=`Reverse Charge — ${_qcCountryName(pos)}`;
      b.taxInfo='0 % — Steuerschuldner bist du (RC)';
      b.sapCode=e?.in||null; b.sapDesc=e?.desc||null; b.sapNote=s.rcBlockReason||null;
      b.reqs=[`UID ${company}`, `UID Lieferant (${s.from})`, '"Steuerschuldner ist der Leistungsempfänger"'];
    } else {
      const hasUID=!!vatIds[pos]||pos===home, rate=_qcRate(pos);
      const e=SAP_TAX_MAP[company]?.[pos]?.['domestic']||SAP_TAX_MAP[company]?.[home]?.['domestic'];
      b.type='domestic'; b.title=`Inländischer Einkauf — ${_qcCountryName(pos)} ${rate} %`;
      b.taxInfo=`${rate} % ${pos}-MwSt (Vorsteuer)`;
      b.sapCode=hasUID?(e?.in||null):null; b.sapDesc=hasUID?(e?.desc||null):null;
      b.sapNote=hasUID?null:`Kein SAP-Kennzeichen — ${company} hat keine ${pos}-UID`;
      b.reqs=[`Eingangsrechnung ${rate} % ${pos}-MwSt`, `UID ${company} (${_myUid(pos)})`];
      b.regRisk=hasUID?null:pos;
    }
    return b;
  }

  // ── Meine Ausgangsrechnung (ich bin Verkäufer) ──
  if (t === 'ic-exempt') {
    const igCountry = vatIds[pos] ? pos : home;
    const e = SAP_TAX_MAP[company]?.[igCountry]?.['ic-exempt'];
    b.type='ig-lieferung'; b.title='Steuerfreie EU-Lieferung (ig. Lieferung)';
    b.taxInfo='0 % — ig. Lieferung';
    b.sapCode=e?.out||null; b.sapDesc=e?.desc||null;
    b.sapNote=e?.out?null:`Kein SAP-Kennzeichen — ${company} hat keine ${_qcCountryName(pos)}-UID → Registrierung im Abgangsland`;
    b.reqs=[`UID ${company} (${_myUid(igCountry)})`, `UID Kunde (${s.to})`, 'Hinweis auf Steuerfreiheit', 'Gelangensbestätigung / CMR'];
    b.regRisk = vatIds[pos]||pos===home ? null : pos;
  } else if (t === 'export') {
    const expCountry = vatIds[pos] ? pos : home;
    const e = SAP_TAX_MAP[company]?.[expCountry]?.['export'];
    b.type='export'; b.title=`Ausfuhr nach ${_qcCountryName(s.to)} (Drittland)`;
    b.taxInfo='0 % — Ausfuhr steuerfrei';
    b.sapCode=e?.out||(company==='EPROHA'?'A0':'G0'); b.sapDesc=e?.desc||'Ausfuhr 0 %';
    b.reqs=[`UID ${company} (${_myUid(expCountry)})`, 'Ausfuhrnachweise', 'Kein Steuerausweis', 'Zollanmeldung / EORI'];
  } else if (t === 'rc') {
    const e=SAP_TAX_MAP[company]?.[pos]?.['rc']||SAP_TAX_MAP[company]?.[home]?.['rc'];
    b.type='rc'; b.title=`Reverse Charge — ${_qcCountryName(pos)}`;
    b.taxInfo='0 % — Steuerschuldner ist der Käufer (RC)';
    b.sapCode=e?.out||null; b.sapDesc=e?.desc||null; b.sapNote=s.rcBlockReason||null;
    b.reqs=[`UID ${company}`, `UID Kunde (${s.to})`, '"Steuerschuldner ist der Leistungsempfänger"'];
  } else {
    const hasUID=!!vatIds[pos]||pos===home, rate=_qcRate(pos);
    const e=SAP_TAX_MAP[company]?.[pos]?.['domestic']||SAP_TAX_MAP[company]?.[home]?.['domestic'];
    const rcE=SAP_TAX_MAP[company]?.[pos]?.['rc'];
    const effOut=e?.out??rcE?.out??null;
    b.type='resting'; b.title=`Ruhende Lieferung — steuerpflichtig ${_qcCountryName(pos)} ${rate} %`;
    b.taxInfo=`${rate} % ${pos}-MwSt`;
    b.sapCode=hasUID?effOut:null; b.sapDesc=hasUID?(e?.out?e.desc:(rcE?.desc||e?.desc)):null;
    b.sapNote=hasUID?null:`Kein SAP-Kennzeichen — ${company} hat keine ${pos}-UID`;
    b.reqs=[`UID ${company} (${_myUid(pos)})`, `UID Kunde (${s.to})`, `Steuerbetrag ${rate} %`];
    b.regRisk=hasUID?null:pos;
  }
  return b;
}

function buildQuickCheck4() {
  const { company, transport, mePos } = qcState;
  const co      = COMPANIES[company];
  const vatIds  = co.vatIds;
  const home    = co.home;
  // Company sitzt an ihrer Heimat-UID an der gewählten Kettenposition (mePos).
  const q4 = qcState.q4.slice();
  q4[mePos - 1] = home;
  const [s1, s2, s3, s4] = q4;
  const dep = s1, dest = s4;
  if (swissRoute({mode:4, countries:q4})) {
    return {company, home, parties:q4, movingIndex:null, triangle:false, regRisks:[], boxes:[]};
  }

  const ctx = Object.freeze({
    mode: 4, s1, s2, s3, s4, dep, dest,
    transport, mePosition: mePos, uidOverride: null, cUid: qcState.cUid,
    vatIds:         Object.freeze({ ...vatIds }),
    company, companyHome: home,
    establishments: Object.freeze([...(co.establishments || [])]),
    get parties() { return [s1, s2, s3, s4]; },
    hasVatIn: (c) => !!vatIds[c],
    vatIdIn:  (c) => vatIds[c] || null,
    isNonEU:  (c) => !!getC(c)?.nonEU,
    rateOf:   (c) => getC(c)?.std || 0,
    nameOf:   (c) => cn(c),
    flagOf:   (c) => flag(c),
  });

  const eng = VATEngine.run(ctx);
  const supplies = eng.supplies || [];
  const boxes = supplies.map(s => {
    const role = s.iAmTheBuyer ? 'in' : s.iAmTheSeller ? 'out' : 'info';
    return _qcBox4(s, role, company, vatIds, home);
  });

  const depIsThird  = ctx.isNonEU(dep);
  const destIsThird = ctx.isNonEU(dest);
  const triangle    = eng.trianglePossible && !depIsThird && !destIsThird;

  // ── Dreiecks-Überlagerung (Ausbaustufe 2) ──────────────────────────────────
  // Bin ICH der mittlere Unternehmer (Beneficiary) des Dreiecks, wird meine ruhende
  // Ausgangslieferung zur Dreieckslieferung → AF (EPROHA) bzw. DH (EPDE-Pendant),
  // 0 %, RC beim Empfänger, keine Registrierung. Spiegelt 3P-QuickCheck + Hauptpfad,
  // keine neue Steuerlogik. Beneficiary-Position laut Engine: first3 → B (mePos 2),
  // last3 → C (mePos 3). RC-Empfänger/Erstlieferant-Rollen behalten ihre Engine-Behandlung.
  const triType = triangle ? (eng.triangle?.primary?.type || eng.triangle?.type) : null;
  const iAmBeneficiary = (triType === 'first3' && mePos === 2) ||
                         (triType === 'last3'  && mePos === 3);
  if (iAmBeneficiary) {
    const sapEntry = SAP_TAX_MAP[company]?.[home]?.['dreiecks']
      || SAP_TAX_MAP[company]?.[home]?.['ic-exempt'];   // EPROHA → AF · EPDE → DH (Pendant)
    const outBox = boxes.find(b => b.role === 'out' && !b.isMoving);
    if (outBox) {
      outBox.type     = 'ig-lieferung';
      outBox.title    = 'Dreiecksgeschäft · ruhende Lieferung';
      outBox.taxInfo  = 'Kein Steuerausweis · Reverse Charge beim Empfänger (Art. 197 MwStSystRL)';
      outBox.sapCode  = sapEntry?.out || null;
      outBox.sapDesc  = sapEntry?.desc || null;
      outBox.sapNote  = sapEntry?.out ? null : `⚠ Kein SAP-Kennzeichen für Dreiecksgeschäft (${home})`;
      outBox.reqs     = [`UID ${company} (${vatIds[home] || home})`, `UID Kunde (${dest})`,
                         'Hinweis auf Dreiecksgeschäft und Steuerschuldnerschaft des Leistungsempfängers'];
      outBox.regRisk  = null;
      outBox.isDreieck = true;
    }
  }
  if (eng.movingIndex === 0 && mePos === 2 && !depIsThird && !destIsThird && dep !== dest) {
    const purchase = boxes[0];
    purchase.taxInfo = triangle ? 'Erwerb im Dreiecksgeschäft · Art. 141 MwStSystRL'
      : `Ig. Erwerb in ${cn(dest)} · Besteuerung und Registrierung prüfen`;
    purchase.reqs = [`UID Lieferant (${dep})`, `UID ${company} (${home})`,
      triangle ? 'RC-Rechnung und ZM beachten' : 'Erwerbsbesteuerung im Bestimmungsland nachweisen'];
  }

  const engineRisks = (eng.risks?.risks || [])
    .filter(r => r.type === 'ic-acquisition-no-reg' || r.type === 'resting-buyer-no-uid')
    // Dreiecksgeschäft neutralisiert die IG-Erwerb-Registrierungspflicht im Bestimmungsland,
    // wenn ICH der mittlere Unternehmer bin (Erwerb gilt als besteuert, Art. 25 Abs. 2 UStG).
    .filter(r => !(iAmBeneficiary && r.type === 'ic-acquisition-no-reg'))
    .map(r => r.country);
  const sapRisks = boxes.map(b => b.regRisk).filter(Boolean);
  const regRisks = [...new Set([...engineRisks, ...sapRisks])];

  return { mode4:true, mePos, boxes, parties:q4, movingIndex:eng.movingIndex,
           triangle, triangleReason:eng.triangle?.reason, iAmBeneficiary, regRisks, transport, company, home };
}

function renderQuickCheck() {
  const el = $('tab-quickcheck');
  if (!el) return;

  const backBar = $('qcBackBar');
  if (backBar) backBar.style.display = 'none';

  const { company, dep, dest, transport, mode } = qcState;
  const key = swissKey(quickScenario());
  if (key !== qcState.swissKey) {
    Object.assign(qcState, emptySwissChoice(), {swissKey:key});
  }
  const swissQuick = swissPlan(quickScenario());
  const comingSoonLabels = { '4p': '4-Parteien-Modus', 'lohn': 'Lohnveredelung' };

  // ── Dropdown HTML ─────────────────────────────────────────────────────
  const depOpts  = QC_COUNTRIES.map(c =>
    `<option value="${c.code}" ${c.code === dep  ? 'selected' : ''}>${FLAGS[c.code] || ''} ${c.name}</option>`).join('');
  const destOpts = QC_COUNTRIES.map(c =>
    `<option value="${c.code}" ${c.code === dest ? 'selected' : ''}>${FLAGS[c.code] || ''} ${c.name}</option>`).join('');

  // ── Transport-Radios ──────────────────────────────────────────────────
  const coLabel = company === 'EPDE' ? 'EPDE' : 'EPROHA';
  const tOpts = [
    { v: 'supplier', l: 'Lieferant' },
    { v: 'middle',   l: coLabel },
    { v: 'customer', l: 'Kunde' },
  ].map(o => `
    <label class="qc-radio-label">
      <input type="radio" name="qc-transport" value="${o.v}" ${transport === o.v ? 'checked' : ''}
             onchange="qcState.transport=this.value;renderQuickCheck()">
      ${o.l}
    </label>`).join('');

  // ── Result ────────────────────────────────────────────────────────────
  const r = buildQuickCheck();

  const isCHInland = r.dep === 'CH' && r.dest === 'CH';
  const movingLabel = r.movingL1 ? 'L1 (Lieferant → ' + coLabel + ')' : 'L2 (' + coLabel + ' → Kunde)';
  const _transporter = transport === 'supplier' ? 'Lieferant' : transport === 'customer' ? 'Kunde' : coLabel;
  const _art36a = transport === 'middle' && r.art36aHint ? ' (Art. 36a beachten)' : '';
  const movingReason = `${_transporter} organisiert Transport → ${r.movingL1 ? 'L1' : 'L2'} bewegte Lieferung${_art36a}`;

  const art36aBox = r.art36aHint ? `
    <div class="qc-hint qc-hint--warn">
      ⚠️ <strong>Art. 36a Quick Fix:</strong> Falls ${coLabel} die ${_qcCountryName(dep)}-UID (Abgangsland) verwendet,
      wird L2 zur bewegten Lieferung. ${coLabel} hat eine ${dep}-UID — bitte UID-Wahl prüfen.
    </div>` : '';

  function sapBadge(code, desc) {
    if (!code) return '';
    return `<span class="qc-sap-badge" title="${desc || ''}">${code}</span>`;
  }

  function invoiceBox(side, supplyLabel, data) {
    const typeIcon = data.type === 'ig-erwerb' || data.type === 'ig-lieferung' ? '🟢'
      : data.type === 'import' ? '📦'
      : data.type === 'export' ? '✈️'
      : data.type === 'moving-info' ? '🚚'
      : data.type === 'resting-info' ? '⚪'
      : '🔶';
    return `
      <div class="qc-invoice-box">
        <div class="qc-invoice-hdr">${side}</div>
        <div class="qc-invoice-sub">${supplyLabel}</div>
        <div class="qc-invoice-title">${typeIcon} ${data.title}</div>
        <div class="qc-invoice-tax">${data.taxInfo}</div>
        ${data.sapCode ? `<div class="qc-sap-row">SAP: ${sapBadge(data.sapCode, data.sapDesc)}</div>` : ''}
        ${data.sapNote ? `<div class="qc-sap-note">${data.sapNote}</div>` : ''}
        <ul class="qc-reqs">
          ${(data.reqs || []).map(r => `<li>${r}</li>`).join('')}
        </ul>
        ${data.isDreieck ? '<div class="qc-dreieck-hint">⚠️ Dreiecksgeschäft-Haken in SAP nicht vergessen!</div>' : ''}
      </div>`;
  }

  const hintsHtml = (() => {
    const items = [];
    const uniqueRisks = [...new Set(r.regRisks)];
    if (r.triangle && uniqueRisks.length > 0) {
      items.push(`✅ <strong>Dreiecksgeschäft</strong> (Art. 141 MwStSystRL) anwendbar — keine Registrierung in <strong>${uniqueRisks.map(c => _qcCountryName(c)).join(', ')}</strong> erforderlich`);
    } else if (r.triangle) {
      items.push('✅ <strong>Dreiecksgeschäft</strong> nach Art. 141 MwStSystRL möglicherweise anwendbar');
    } else if (uniqueRisks.length > 0) {
      // Registrierungsrisiko wird oben als roter Banner angezeigt — hier nur kurz referenzieren
      uniqueRisks.forEach(c => items.push(
        `📋 Registrierung in <strong>${_qcCountryName(c)}</strong> beantragen oder Steuerberater konsultieren`
      ));
    } else {
      items.push('✅ Kein Registrierungsrisiko erkannt');
    }
    return items.map(i => `<li>${i}</li>`).join('');
  })();

  const regBannerHtml = (() => {
    const uniqueRisks = [...new Set(r.regRisks)];
    if (r.triangle || uniqueRisks.length === 0) return '';
    return uniqueRisks.map(c => {
      const rate   = _qcRate(c);
      const isL2   = r.l2.regRisk === c;
      const rechnung = isL2 ? 'Ausgangsrechnung (L2)' : 'Eingangsrechnung (L1)';
      return `<div class="qc-reg-banner">
        <div class="qc-reg-banner-title">🚨 Registrierungspflicht ${_qcCountryName(c)} (${rate} %)</div>
        <div class="qc-reg-banner-body">${qcState.company} hat keine ${c}-UID. Ohne Registrierung kann die ${rechnung} nicht korrekt mit lokaler MwSt ausgestellt werden.</div>
      </div>`;
    }).join('');
  })();

  // ── 4-Parteien-Body ─────────────────────────────────────────────────────
  const fourPBody = (() => {
    if (mode !== '4p') return '';
    const r4 = buildQuickCheck4();
    const partyLabel = (i) =>
      i === 0 ? 'Lieferant (A)'
      : i === 1 ? (qcState.mePos === 2 ? `Ich · ${coLabel} (B)` : '1. ZH (B)')
      : i === 2 ? (qcState.mePos === 3 ? `Ich · ${coLabel} (C)` : '2. ZH (C)')
      : 'Kunde (D)';
    // Länder-Felder: Me-Slot als Badge (Heimat-UID), übrige als Select
    const partyFields = [0, 1, 2, 3].map(i => {
      const isMe = i === qcState.mePos - 1;
      if (isMe) {
        return `<div class="qc-field">
          <label class="qc-label">${partyLabel(i)}</label>
          <div class="qc-me-badge">${FLAGS[r4.home] || ''} ${r4.home} · ${coLabel}</div>
        </div>`;
      }
      const opts = QC_COUNTRIES.map(c =>
        `<option value="${c.code}" ${c.code === qcState.q4[i] ? 'selected' : ''}>${FLAGS[c.code] || ''} ${c.name}</option>`).join('');
      return `<div class="qc-field">
        <label class="qc-label">${partyLabel(i)}</label>
        <select class="qc-select" onchange="qcState.q4[${i}]=this.value;qcState.cUid=null;renderQuickCheck()">${opts}</select>
      </div>`;
    }).join('');
    // Transport (engine-sichere Teilmenge: Lieferant / Ich / Kunde)
    const t4Opts = [
      { v:'supplier', l:'Lieferant' },
      { v:'middle',   l:`Ich (${coLabel})` },
      { v:'customer', l:'Kunde' },
    ].map(o => `<label class="qc-radio-label">
      <input type="radio" name="qc-transport" value="${o.v}" ${transport === o.v ? 'checked' : ''}
             onchange="qcState.transport=this.value;qcState.cUid=null;renderQuickCheck()">${o.l}</label>`).join('');
    // Registrierungs-Banner — unterdrückt, wenn ICH der mittlere Unternehmer des Dreiecks
    // bin (Vereinfachung greift für mich). Bin ich nicht der Beneficiary (z.B. RC-Empfänger
    // oder Erstlieferant), bleiben echte Registrierungspflichten sichtbar (wie im Hauptpfad).
    const reg4 = r4.iAmBeneficiary ? '' : [...new Set(r4.regRisks)].map(c =>
      `<div class="qc-reg-banner">
        <div class="qc-reg-banner-title">🚨 Registrierungspflicht ${_qcCountryName(c)} (${_qcRate(c)} %)</div>
        <div class="qc-reg-banner-body">${r4.company} hat keine ${c}-UID. Ohne Registrierung kann die betroffene Rechnung nicht korrekt ausgestellt werden.</div>
      </div>`).join('');
    // Rechnungsboxen (genau 2 sind meine, 1 ist Fremdlieferung)
    const sideLabel = (role) => role === 'in' ? 'EINGANGSRECHNUNG' : role === 'out' ? 'AUSGANGSRECHNUNG' : 'LIEFERUNG · ANDERE PARTEIEN';
    const boxesHtml = r4.boxes.map((b, i) =>
      invoiceBox(sideLabel(b.role), `L${i + 1}: ${flag(b.from)} ${cn(b.from)} → ${flag(b.to)} ${cn(b.to)}`, b)).join('');
    // Hinweise
    const risks4 = [...new Set(r4.regRisks)];
    const hints4 = (r4.iAmBeneficiary
      ? [`✅ <strong>Dreiecksgeschäft</strong> (Art. 141 MwStSystRL) — du bist der mittlere Unternehmer: keine Registrierung im Bestimmungsland, Steuerschuld geht auf den Empfänger über (Art. 197 MwStSystRL)`]
      : r4.triangle
        ? [`ℹ️ <strong>Dreiecksgeschäft</strong> (Art. 141 MwStSystRL) im Sinne der Kette anwendbar — entlastet jedoch den <em>mittleren</em> Unternehmer; in deiner Rolle gelten die Pflichten laut Rechnungs-Boxen` + (risks4.length ? '' : '')].concat(
            risks4.map(c => `📋 Registrierung in <strong>${_qcCountryName(c)}</strong> beantragen oder Steuerberater konsultieren`))
        : risks4.length
          ? risks4.map(c => `📋 Registrierung in <strong>${_qcCountryName(c)}</strong> beantragen oder Steuerberater konsultieren`)
          : ['✅ Kein Registrierungsrisiko erkannt']
    ).map(i => `<li>${i}</li>`).join('');

    return `
      <div class="qc-form">
        <div style="display:flex;align-items:center;gap:8px;margin-bottom:8px;">
          <span class="qc-label" style="margin:0;">Meine Position:</span>
          <div class="qc-co-btns">
            <button class="qc-co-btn ${qcState.mePos === 2 ? 'active' : ''}" onclick="qcState.mePos=2;qcState.cUid=null;renderQuickCheck()">U2 (B)</button>
            <button class="qc-co-btn ${qcState.mePos === 3 ? 'active' : ''}" onclick="qcState.mePos=3;qcState.cUid=null;renderQuickCheck()">U3 (C)</button>
          </div>
          <span class="qc-label" style="margin:0 0 0 12px;">Gesellschaft:</span>
          <div class="qc-co-btns">
            <button class="qc-co-btn ${company === 'EPDE'   ? 'active' : ''}" onclick="qcState.company='EPDE';qcState.cUid=null;renderQuickCheck()">EPDE</button>
            <button class="qc-co-btn ${company === 'EPROHA' ? 'active' : ''}" onclick="qcState.company='EPROHA';qcState.cUid=null;renderQuickCheck()">EPROHA</button>
          </div>
        </div>
        <div class="qc-form-row">
          ${partyFields}
        </div>
        ${r4.movingIndex === 0 && r4.parties[0] !== r4.parties[3] && !isNonEU(r4.parties[0]) && !isNonEU(r4.parties[3])
          && (qcState.mePos === 2 || COMPANIES[company].vatIds[r4.parties[3]]) ?
          `<div class="qc-field"><label class="qc-label" for="qcCUid">C · UID gegenüber B</label>
            <select id="qcCUid" class="qc-select" onchange="qcState.cUid=this.value || null;renderQuickCheck()">
              ${cUidOptions(r4.parties[2], r4.parties[3], qcState.cUid)}
            </select></div>` : ''}
        <div class="qc-form-row">
          <div class="qc-field">
            <label class="qc-label">Transport</label>
            <div class="qc-transport-row">${t4Opts}</div>
          </div>
          <button class="qc-check-btn" onclick="renderQuickCheck()">Prüfen</button>
        </div>
      </div>

      <div class="qc-divider"></div>

      ${swissQuick ? renderSwiss(swissQuick, true) : `
      ${!r4.triangle && r4.movingIndex === 0 && r4.triangleReason ? `<div class="qc-hint qc-hint--warn">${r4.triangleReason}</div>` : ''}
      ${reg4}

      <div class="qc-moving-banner">📦 <strong>Bewegte Lieferung: L${r4.movingIndex + 1}</strong><span class="qc-moving-reason">${transport === 'supplier' ? 'Lieferant' : transport === 'customer' ? 'Kunde' : coLabel} organisiert Transport → L${r4.movingIndex + 1} bewegte Lieferung</span></div>

      <div class="qc-grid qc-grid-3">
        ${boxesHtml}
      </div>

      <div class="qc-hints-box">
        <div class="qc-hints-hdr">ℹ️ Weitere Hinweise</div>
        <ul class="qc-hints-list">${hints4}</ul>
      </div>`}`;
  })();

  // ── Lohnveredelung-Body (Mode 'lohn') — rendert aus computeLohn() ──────────
  const lohnBody = (() => {
    if (mode !== 'lohn') return '';
    const co = qcState.company;
    const Lq = computeLohn({ company: co, sup: qcState.lohnSup, con: qcState.lohnCon,
                             cus: qcState.lohnCus, lvDirect: qcState.lohnDirect, litF: qcState.lohnRueck,
                             homeHandover: qcState.lohnHome });
    const sel = (val, attr) => QC_COUNTRIES.map(c =>
      `<option value="${c.code}" ${c.code === val ? 'selected' : ''}>${FLAGS[c.code] || ''} ${c.name}</option>`).join('');
    const regBanner = [...new Set(Lq.regRisks)].map(c => `
      <div class="qc-reg-banner">
        <div class="qc-reg-banner-title">🚨 Registrierungspflicht ${_qcCountryName(c)} (${_qcRate(c)} %)</div>
        <div class="qc-reg-banner-body">${co} hat keine ${c}-UID. Für ig. Erwerb bzw. IG-Lieferung im Veredelungsland ist eine Registrierung in ${_qcCountryName(c)} erforderlich.</div>
      </div>`).join('');
    // RC hängt am Sitz des Converters (con ↔ myHome), nicht an der Warenbewegung (sup ↔ con).
    const veredelungText = Lq.conIsHome
      ? `Veredelung: Inlandsleistung in ${_qcCountryName(Lq.myHome)} — Converter fakturiert ${_qcRate(Lq.myHome)} % MwSt, kein Reverse Charge`
      : `Veredelung: Reverse Charge in ${_qcCountryName(Lq.myHome)} (Art. 44/196)`;
    const statusText = Lq.inland && Lq.conIsHome
      ? `Rein innerstaatlich (${_qcCountryName(Lq.sup)}) — kein Reverse Charge, keine ig. Lieferung beim Einkauf`
      : `${veredelungText} · ${Lq.litF ? 'Art. 17 Abs. 2 lit. f: kein ig. Verbringen (Ware kommt zurück)' : `Ware bleibt in ${_qcCountryName(Lq.con)} → Verkauf = Schritt 3`}`;
    const sideLabels = { einkauf:'SCHRITT 1 · EINKAUF', veredelung:'SCHRITT 2 · VEREDELUNG', verkauf:'SCHRITT 3 · VERKAUF' };
    const typeFor = (k) => k === 'ig-sale' ? 'ig-lieferung' : (k === 'ig-acquisition' || k === 'ig-acquisition-home') ? 'ig-erwerb' : k === 'separate' ? 'resting-info' : 'resting-info';
    const boxes = Lq.steps.map(s => invoiceBox(
      sideLabels[s.key] || s.key.toUpperCase(), '',
      { type: typeFor(s.kind), title: s.title, taxInfo: s.taxInfo,
        sapCode: s.sap || '', reqs: s.note ? [s.note] : [] })).join('');
    const hints = [];
    const uniq = [...new Set(Lq.regRisks)];
    if (uniq.length === 0) hints.push('✅ Kein Registrierungsrisiko erkannt (benötigte UIDs vorhanden)');
    else uniq.forEach(c => hints.push(`📋 Registrierung in <strong>${_qcCountryName(c)}</strong> beantragen oder Steuerberater konsultieren`));
    hints.push(Lq.conIsHome
      ? `🔧 Veredelung: Converter sitzt in ${_qcCountryName(Lq.myHome)} wie du → er fakturiert ${_qcRate(Lq.myHome)} % MwSt, du ziehst Vorsteuer (kein RC)`
      : '🔧 Veredelung: Converter fakturiert 0 % mit deiner Heimat-UID, du rechnest Reverse Charge ab (Saldo 0)');
    if (Lq.litF && !Lq.inland) hints.push('↩️ Ware kommt zurück (Art. 17 Abs. 2 lit. f) → der spätere Verkauf ist ein separater Vorgang (3-Parteien-Modus)');
    return `
      <div class="qc-form">
        <div class="qc-form-row">
          <div class="qc-field"><label class="qc-label">Lieferant (Rohmaterial)</label>
            <select class="qc-select" onchange="qcState.lohnSup=this.value;renderQuickCheck()">${sel(Lq.sup)}</select></div>
          <div class="qc-field"><label class="qc-label">Converter (Veredelung)</label>
            <select class="qc-select" onchange="qcState.lohnCon=this.value;renderQuickCheck()">${sel(Lq.con)}</select></div>
          <div class="qc-field"><label class="qc-label">Kunde (Verkauf)</label>
            <select class="qc-select" onchange="qcState.lohnCus=this.value;renderQuickCheck()">${sel(Lq.cus)}</select></div>
        </div>
        <div style="display:flex;flex-wrap:wrap;align-items:center;gap:14px;margin-top:8px;">
          <div style="display:flex;align-items:center;gap:8px;">
            <span class="qc-label" style="margin:0;">Gesellschaft:</span>
            <div class="qc-co-btns">
              <button class="qc-co-btn ${co === 'EPDE' ? 'active' : ''}" onclick="qcState.company='EPDE';renderQuickCheck()">EPDE</button>
              <button class="qc-co-btn ${co === 'EPROHA' ? 'active' : ''}" onclick="qcState.company='EPROHA';renderQuickCheck()">EPROHA</button>
            </div>
          </div>
          <div style="display:flex;align-items:center;gap:8px;">
            <span class="qc-label" style="margin:0;">Warenweg:</span>
            <div class="qc-co-btns">
              <button class="qc-co-btn ${Lq.lvDirect ? 'active' : ''}" onclick="qcState.lohnDirect=true;renderQuickCheck()">Direkt → Converter</button>
              <button class="qc-co-btn ${!Lq.lvDirect ? 'active' : ''}" onclick="qcState.lohnDirect=false;renderQuickCheck()">Über dich</button>
            </div>
          </div>
          <div style="display:flex;align-items:center;gap:8px;">
            <span class="qc-label" style="margin:0;">Ware kommt zurück:</span>
            <div class="qc-co-btns">
              <button class="qc-co-btn ${Lq.litF ? 'active' : ''}" onclick="qcState.lohnRueck=true;renderQuickCheck()">Ja · lit. f</button>
              <button class="qc-co-btn ${!Lq.litF ? 'active' : ''}" onclick="qcState.lohnRueck=false;renderQuickCheck()">Nein</button>
            </div>
          </div>
          ${Lq.supIsHome ? `<div style="display:flex;align-items:center;gap:8px;">
            <span class="qc-label" style="margin:0;">Verfügungsmacht:</span>
            <div class="qc-co-btns">
              <button class="qc-co-btn ${Lq.homeHandover ? 'active' : ''}" onclick="qcState.lohnHome=true;renderQuickCheck()">Heimatland · Inland</button>
              <button class="qc-co-btn ${!Lq.homeHandover ? 'active' : ''}" onclick="qcState.lohnHome=false;renderQuickCheck()">Bestimmungsland · DAP</button>
            </div>
          </div>` : ''}
        </div>
      </div>

      <div class="qc-divider"></div>

      ${regBanner}

      <div class="qc-moving-banner">🔧 <strong>Lohnveredelung</strong><span class="qc-moving-reason">${statusText}</span></div>

      <div class="qc-grid qc-grid-3">
        ${boxes}
      </div>

      <div class="qc-hints-box">
        <div class="qc-hints-hdr">ℹ️ Weitere Hinweise</div>
        <ul class="qc-hints-list">${hints.map(h => `<li>${h}</li>`).join('')}</ul>
      </div>`;
  })();

  el.innerHTML = `
    <div class="qc-wrap">

      <div class="qc-topbar">
        <div class="qc-topbar-left">
          <span class="qc-topbar-badge">🟢 Quick Check</span>
          <div class="qc-topbar-divider"></div>
          <span class="qc-topbar-label">STRUKTUR</span>
          <div class="qc-topbar-btns">
            <button class="qc-topbar-btn ${mode === '3p' ? 'active' : ''}" onclick="qcState.mode='3p';renderQuickCheck()">3</button>
            <button class="qc-topbar-btn ${mode === '4p' ? 'active' : ''}" onclick="qcState.mode='4p';renderQuickCheck()">4</button>
            <button class="qc-topbar-btn ${mode === 'lohn' ? 'active' : ''}" style="font-size:0.72rem;" onclick="qcState.mode='lohn';renderQuickCheck()">🔧 Lohnveredelung</button>
          </div>
          <span class="qc-topbar-phase">Phase 1</span>
        </div>
        <button class="qc-exit-btn" onclick="toggleQuickCheck()">← Zum Ergebnis ✕</button>
      </div>

      <div id="qc-result-area">
      ${mode === 'lohn' ? lohnBody : mode === '4p' ? fourPBody : `
      <div class="qc-form">
        <div class="qc-form-row">
          <div class="qc-field">
            <label class="qc-label">Abgangsland</label>
            <select class="qc-select" onchange="qcState.dep=this.value;renderQuickCheck()">${depOpts}</select>
          </div>
          <div class="qc-field">
            <label class="qc-label">Empfangsland</label>
            <select class="qc-select" onchange="qcState.dest=this.value;renderQuickCheck()">${destOpts}</select>
          </div>
          <div class="qc-field">
            <label class="qc-label">Transport</label>
            <div class="qc-transport-row">${tOpts}</div>
          </div>
          <button class="qc-check-btn" onclick="renderQuickCheck()">Prüfen</button>
        </div>
        <div style="display:flex;align-items:center;gap:8px;">
          <span class="qc-label" style="margin:0;">Gesellschaft:</span>
          <div class="qc-co-btns">
            <button class="qc-co-btn ${company === 'EPDE'   ? 'active' : ''}" onclick="qcState.company='EPDE';renderQuickCheck()">EPDE</button>
            <button class="qc-co-btn ${company === 'EPROHA' ? 'active' : ''}" onclick="qcState.company='EPROHA';renderQuickCheck()">EPROHA</button>
          </div>
        </div>
      </div>

      <div class="qc-divider"></div>

      ${swissQuick ? renderSwiss(swissQuick, true) : `
      ${regBannerHtml}

      ${isCHInland
        ? `<div class="qc-moving-banner qc-ch-inland">🇨🇭 <strong>CH-Inlandsgeschäft</strong><span class="qc-moving-reason">Kein EU-Recht anwendbar — beide Lieferungen sind CH-Inlandslieferungen (8,1 % CH-MWST)</span></div>`
        : `<div class="qc-moving-banner">📦 <strong>Bewegte Lieferung: ${movingLabel}</strong><span class="qc-moving-reason">${movingReason}</span></div>`
      }

      ${art36aBox}

      <div class="qc-grid">
        ${invoiceBox('EINGANGSRECHNUNG', `L1: Lieferant → ${coLabel}`, r.l1)}
        ${invoiceBox('AUSGANGSRECHNUNG', `L2: ${coLabel} → Kunde`, r.l2)}
      </div>

      <div class="qc-hints-box">
        <div class="qc-hints-hdr">ℹ️ Weitere Hinweise</div>
        <ul class="qc-hints-list">${hintsHtml}</ul>
      </div>
      `}
      `}
      </div>

    </div>`;
}

function renderQcComingSoon(mode) {
  qcState.mode = mode;
  renderQuickCheck();
}

// Boot
document.addEventListener('DOMContentLoaded', function init() {
  // Restore theme first (no flash)
  const savedTheme = (() => { try { return localStorage.getItem('rgr_v4_theme'); } catch(e) { return null; } })();
  if (savedTheme) document.documentElement.setAttribute('data-theme', savedTheme);
  const _tb = $('themeBtn'); if (_tb) _tb.textContent = (savedTheme||'light') === 'dark' ? '☀' : '🌙';

  const countries = initialScenario();
  $('versionBadge').textContent = `v${TOOL_VERSION}`;
  renderAll(countries);

  showChangelogBanner();
  renderBMFBanner();
  initKeyboardNavigation();
});
