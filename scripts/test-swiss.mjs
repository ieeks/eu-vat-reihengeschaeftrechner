// Schweizer Einfuhr in Standardansicht, Expertenansicht und Kurzcheck.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM, VirtualConsole } from 'jsdom';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const html = read('docs/index.html').replace(/<script\s+src="[^"]*app\.js[^"]*"><\/script>/,
  () => '<script>' + read('docs/assets/scripts/app.js') + '</script>');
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

const root = 'https://example.test/?co=EPROHA&';
const italy = root + 'mode=3&transport=supplier&countries=IT,AT,CH&mePos=2';
const stale = {swissImporter:'self', swissWaiver:true, importerRole:'self', mode2Incoterm:'ddp'};
const result = t => clean(t.q('#tab-basis .swiss-result'));
const forbidden = /\b(A0|V0|X0|B5|D0|G0)\b|Art\. 194|Reverse Charge/;
const views = t => ['basis','begrundung','invoice','melde'].map(k => clean(t.q('#tab-' + k))).join(' ');

const t = await open(italy, stale);
assert.equal(t.q('#swissImporter').value, 'unknown');
assert.match(result(t), /Spedition/);
assert.doesNotMatch(t.output(), /Unterstellungserklärung/);
t.w.toggleExpert();
assert.doesNotMatch(views(t), forbidden);
t.change('swissImporter', 'self');
assert.match(result(t), /B5.*8,1 %.*CHE-/);
assert.match(result(t), /Eingangsrechnung.*mit FI klären/);
assert.match(clean(t.q('#tab-invoice')), /B5.*Veranlagungsverfügung/);
assert.match(clean(t.q('#tab-begrundung')), /Unterstellungserklärung.*A → B/);
assert.match(clean(t.q('#tab-melde')), /Inlandumsatz/);
assert.doesNotMatch(views(t), /\b(A0|V0|X0)\b|Art\. 194|Reverse Charge/);
const copy = await open(t.w.shareUrl());
assert.equal(result(copy), result(t));
copy.close();
t.change('swissImporter','customer');
assert.match(result(t), /Verzicht/);
assert.doesNotMatch(views(t), forbidden);
t.q('#swissImporterWaiver').click();
assert.match(result(t), /Keine Schweizer Inlandsteuer/);
assert.doesNotMatch(views(t), forbidden);
const waiver = await open(t.w.shareUrl(), stale);
assert.equal(waiver.q('#swissImporterWaiver').checked, true);
assert.equal(result(waiver), result(t));
waiver.close();
t.change('swissImporter','supplier');
assert.doesNotMatch(views(t), forbidden);
t.change('swissImporter','customer');
assert.equal(t.q('#swissImporterWaiver').checked, false);
t.change('cp-0','DE');
assert.equal(t.q('#swissImporter').value,'unknown');
t.w.setT('customer');
assert.equal(t.q('#swissImporter option[value="self"]'), null);
t.change('swissImporter','customer');
assert.match(result(t), /VD.*19 %.*D0.*DE-UID/);
assert.doesNotMatch(views(t), /\b(A0|B5)\b|Art\. 194|Reverse Charge/);
assert.equal(t.q('#swissImporterWaiver'), null);
t.w.eval("Object.assign(qcState, {company:'EPROHA', mode:'3p', dep:'IT', dest:'CH', transport:'supplier'}); switchTabSilent('quickcheck'); renderQuickCheck()");
t.change('qcSwissImporter','self');
assert.match(clean(t.q('#tab-quickcheck')), /B5/);
assert.equal(t.w.eval('buildQuickCheck().l2.sapCode'),'B5');
const quick = await open(t.w.shareUrl());
assert.equal(result(quick), clean(t.q('#tab-quickcheck .swiss-result')));
quick.close();
t.w.eval("qcState.transport='customer'; renderQuickCheck()");
assert.equal(t.q('#qcSwissImporter').value,'unknown');
assert.doesNotMatch(clean(t.q('#tab-quickcheck')), forbidden);
t.close();

const li = await open(root + 'mode=2&transport=customer&countries=AT,LI&inco=ddp');
assert.match(result(li), /Widerspruch/);
assert.doesNotMatch(li.output(), /B5/);
li.change('swissImporter','customer');
assert.match(result(li), /A0.*Ausfuhrnachweis/);
assert.doesNotMatch(li.w.shareUrl(), /ddp/);
li.close();

for (const url of [
  italy + '&importer=garbage',
  italy.replace('supplier','customer') + '&importer=self',
  italy.replace('EPROHA','EPDE').replace(',AT,',',DE,') + '&importer=self',
  root + 'mode=4&transport=supplier&countries=IT,DE,AT,CH&mePos=3&importer=self',
  root + 'mode=2&transport=supplier&countries=AT,CH&inco=ddp'
]) {
  const x = await open(url, stale);
  x.w.toggleExpert();
  assert.match(result(x), /Einfuhr klären/);
  assert.doesNotMatch(views(x), forbidden);
  if (url.includes('mode=4')) assert.match(result(x), /IT → DE → AT → CH.*ist C/);
  x.close();
}
const eu = await open(root + 'mode=2&countries=AT,CH&shipTo=HU&customerUid=DE');
assert.equal(eu.q('#swissImporter'), null);
eu.close();
console.log('CH/LI · Importeur, Verzicht, Abholung, SAP, Expertenansicht, Kurzcheck und Links OK');
