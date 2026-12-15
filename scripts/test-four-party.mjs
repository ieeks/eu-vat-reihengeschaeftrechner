// Real form events, link restore and rendered output for A → B → C → D.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM, VirtualConsole } from 'jsdom';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const html = read('docs/index.html').replace(/<script\s+src="[^"]*app\.js[^"]*"><\/script>/,
  () => '<script>' + read('docs/assets/scripts/app.js') + '</script>');
const legacy = 'https://example.test/?co=EPROHA&mode=4&transport=supplier&countries=SE%2CAT%2CAT%2CHU&mePos=2';
const stale = { company:'EPDE', mode:3, transport:'customer', mePos:3,
  uidOverride:'DE', cUid:'HU', countries:['DE','DE','FR'], importerRole:'customer' };
const clean = node => node.textContent.replace(/\s+/g,' ').trim();

async function open(url, saved) {
  const vc = new VirtualConsole();
  const errors = [];
  vc.on('jsdomError', e => errors.push(e.message));
  vc.on('error', value => errors.push(String(value)));
  const { window: w } = new JSDOM(html, {
    url, runScripts:'dangerously', pretendToBeVisual:true, virtualConsole:vc,
    beforeParse(window) {
      window.HTMLElement.prototype.scrollIntoView = () => {};
      if (saved) window.localStorage.setItem('rgr_v4_state', JSON.stringify(saved));
    },
  });
  await new Promise(resolve => w.addEventListener('load', resolve, {once:true}));
  const q = sel => w.document.querySelector(sel);
  const output = () => clean(q('#tab-basis'));
  const check = () => {
    assert.deepEqual(errors, []);
    assert.doesNotMatch(output(), /Analyse-Fehler/);
  };
  check();
  return { w, q, output, engine:() => w.eval('VATEngine.run(buildCtx())'),
    change(id, value) {
      const field = q('#' + id);
      field.value = value;
      assert.equal(field.value, value);
      field.dispatchEvent(new w.Event('change', { bubbles:true }));
      check();
    },
    close() { try { check(); } finally { w.close(); } },
  };
}

function checkForm({w, q, engine}) {
  assert.equal(q('.co-pill .active').textContent, 'EPROHA');
  assert.equal(q('.h-mode-tab.active').dataset.mode, '4');
  assert.equal(q('#sidebarModeCode').textContent, '4P');
  assert.equal(q('#partyTopRow .active').id, 'partyBtn4');
  assert.equal(q('.me-pos-btn.active').dataset.pos, '2');
  assert.equal(q('#transportList .active strong').textContent, 'A');
  assert.deepEqual([...w.getState().countries], ['SE','AT','AT','HU']);
  const inputs = [...w.document.querySelectorAll('#countryPickers .ta-input')];
  assert.deepEqual(inputs.map(i => i.value.split(' ').pop()), ['Schweden','Österreich','Österreich','Ungarn']);
  assert.deepEqual([...engine().supplies].map(s => [s.label, s.isMoving, s.placeOfSupply]),
    [['L1',true,'SE'],['L2',false,'HU'],['L3',false,'HU']]);
}

function checkNormal(page) {
  const { engine, output, q } = page;
  assert.equal(engine().trianglePossible, false);
  assert.equal(engine().registrationRequired, true);
  assert.match(output(), /L2: Ruhende Lieferung in Ungarn/);
  assert.match(output(), /Österreich \(B\) → [^()]{1,28}Österreich \(C\)/);
  assert.match(output(), /Österreich \(C\) → [^()]{1,28}Ungarn \(D\)/);
  assert.doesNotMatch(output(), /L2 ist die bewegte|IG-Lieferung aus Ungarn|Österreich \(B\) → [^()]{1,28}Österreich \(B\)/);
  assert.doesNotMatch(clean(q('#tab-basis .decision-own-note + .decision-own-note')), /ATU\d|DE\d|Stkz\.\s*=\s*(AF|DH)/);
  assert.match(output(), /SAP-Kennzeichen für den Erwerb in Ungarn klären/);
  assert.doesNotMatch(output(), /Stkz\.[^a-z]{0,15}\b(?:VE|VH)\b/);
  assert.equal(q('#tab-basis .triangle-banner'), null);
  assert.match(clean(q('#uidInlineGrid .uid-inline-field:last-child')), /HU-UID prüfen/);
}

const page = await open(legacy, stale);
checkForm(page);
checkNormal(page);
assert.equal(page.w.getState().uidOverride, null);
assert.equal(page.q('#cUid').value, '');
assert.equal(page.engine().triangle.subtype, 'c-uid-unknown');
page.change('cUid','AT');
checkNormal(page);
assert.match(page.output(), /keine HU-UID/);
page.change('firstBuyerUid','DE');
checkNormal(page);
assert.match(page.output(), /Andere UID \(DE\)/);
let shared;
page.w.prompt = (_, url) => { shared = url; };
await page.w.shareLink(); // clipboard fallback in JSDOM
assert.equal(new URL(shared).searchParams.get('uid'), 'DE');
assert.equal(new URL(shared).searchParams.get('cUid'), 'AT');
assert.doesNotMatch(shared, /ATU\d|DE\d/);
page.w.eval("Object.assign(qcState, {company:'EPROHA', mode:'4p', mePos:2, q4:['SE','AT','AT','HU'], transport:'supplier', cUid:null}); renderQuickCheck()");
assert.equal(page.w.buildQuickCheck4().triangle, false);
assert.equal(page.w.buildQuickCheck4().boxes[0].sapCode, null);
page.change('qcCUid', 'HU');
assert.equal(page.w.buildQuickCheck4().boxes[1].sapCode, 'AF');
assert.equal(page.engine().trianglePossible, false); // Quick Check has separate inputs
page.close();

for (const saved of [undefined, stale]) {
  const restored = await open(shared, saved);
  checkForm(restored);
  checkNormal(restored);
  assert.equal(restored.q('#cUid').value, 'AT');
  assert.equal(restored.q('#firstBuyerUid').value, 'DE');
  assert.equal(restored.w.shareUrl(), shared);
  restored.w.toggleExpert();
  restored.w.setInvSup(1);
  assert.match(clean(restored.q('#tab-invoice')), /HU-Registrierung/);
  assert.doesNotMatch(clean(restored.q('#tab-invoice')), /ATU\d|DE\d|Dreiecksgeschäft/);
  restored.close();
}

const yes = await open(legacy);
yes.change('cUid','HU');
const positiveLink = yes.w.shareUrl();
yes.close();
const tri = await open(positiveLink, stale);
checkForm(tri);
assert.equal(tri.q('#cUid').value, 'HU');
assert.equal(tri.engine().triangle.primary.type, 'first3');
assert.equal(tri.engine().registrationRequired, false);
assert.deepEqual([...tri.engine().supplies].map(s => s.vatTreatment), ['ic-exempt','rc','domestic']);
assert.match(tri.output(), /A → B → C · erste drei Beteiligte/);
assert.match(tri.output(), /Stkz\.\s*=\s*AF/);
assert.doesNotMatch(tri.output(), /Registrierungspflicht in Ungarn|Doppelerwerb-Risiko/);
tri.w.toggleExpert();
tri.w.setInvSup(1);
assert.match(clean(tri.q('#tab-invoice')), /Art\. 141 und 197/);
assert.match(clean(tri.q('#tab-melde')), /HU-UID von C/);
tri.change('cp-3', 'FR');
assert.equal(tri.q('#cUid').value, '');
assert.equal(tri.engine().trianglePossible, false);
tri.close();

const otherSeat = await open(legacy.replace('AT%2CAT','AT%2CFR'));
assert.equal(otherSeat.engine().trianglePossible, false);
otherSeat.change('cUid', 'HU');
assert.equal(otherSeat.engine().trianglePossible, true);
otherSeat.close();
const asC = await open(positiveLink.replace('mePos=2','mePos=3'));
assert.equal(asC.engine().trianglePossible, false); // EPROHA as C has no HU registration
asC.close();

for (const query of [
  'mode=2&co=EPROHA&countries=AT,CH&inco=ddp&shipTo=HU&customerUid=DE',
  'mode=3&co=EPROHA&countries=DE,AT,IT&transport=middle&uid=DE',
  'mode=4&co=EPDE&countries=IT,AT,DE,HU&mePos=3&transport=middle2',
  'mode=5&co=EPROHA&countries=AT,HU,DE&lohnDirekt=0&lohnRueck=0&lohnHome=0',
]) {
  const original = await open('https://example.test/?' + query);
  const copy = await open(original.w.shareUrl(), stale);
  assert.equal(copy.w.shareUrl(), original.w.shareUrl());
  for (const [k,v] of new URLSearchParams(query)) {
    assert.equal(new URL(copy.w.shareUrl()).searchParams.get(k), v);
  }
  original.close();
  copy.close();
}

const smoke = await open(legacy + '&cUid=AT');
smoke.w.runSmokeTests();
assert.match(clean(smoke.q('#testSummary')), /Alle \d+ Lehrfall-Tests bestanden/);
console.log(clean(smoke.q('#testSummary')));
smoke.close();
console.log('4P, UID, Rechnung und Link-Roundtrips OK');
