// Bouwsteen "koppelen": items ↔ labels, één of meer kolommen (zie docs/contracten.md, fase 2).
// Puur: geen DOM in check(), geen score-logica.

// step = {
//   type: 'koppelen',
//   items:    [{ id: 'A', tekst: 'Kaart en brief, 1825', fout?: 'Lees … nog eens.' }],
//   kolommen: [{ id: 'reden', vraag?: 'Welke reden …?', labels: [{ id: 'r1', tekst: '…' }] }],
//   juist:    { A: ['r1'] }        // per item een array in kolomvolgorde; elk element id of [ids]
// }                                // bij één kolom mag 'r1' ook kaal (zonder array)
// answer = { A: ['r1'], B: ['r2'] } (bij één kolom mag { A: 'r1' })
const asCells = (v, n) => (Array.isArray(v) ? v : n === 1 && v != null ? [v] : []);

export function check(step, answer) {
  const items = step.items || [];
  const kolommen = step.kolommen || [];
  const n = kolommen.length;
  const perItem = {};
  let compleet = true, goed = 0, cellenGoed = 0;
  for (const item of items) {
    const given = asCells(answer?.[item.id], n);
    const want = asCells(step.juist?.[item.id], n);
    let ok = true;
    for (let i = 0; i < n; i++) {
      const g = given[i];
      if (g == null || g === '') { compleet = false; ok = false; continue; }
      if ([].concat(want[i] ?? []).includes(g)) cellenGoed++;
      else ok = false;
    }
    perItem[item.id] = ok;
    if (ok) goed++;
  }
  return {
    correct: compleet && goed === items.length,
    details: { compleet, goed, totaal: items.length, cellen: { goed: cellenGoed, totaal: items.length * n }, perItem },
  };
}

// render({ step, state, onChange }) → HTMLElement
//   state = engine.step() (antwoord, klaar, opgelost, onthuld, oplossing, details).
//   Per stuk een keuzeveld per kolom; na controleren (state.details.perItem) per stuk goed/fout
//   met icoon + tekst. onChange(answer) bij elke wijziging; answer = { A: ['r1'], … } (null = leeg).
//   Na `klaar` zijn de velden vast; bij onthuld staat de juiste oplossing erin.
import { t } from '../strings.js';
import { selectField } from '../components/select.js';
import { h, icon } from '../components/dom.js';

export function render({ step, state = {}, onChange }) {
  const root = h('div', 'koppelingen');
  const kolommen = step.kolommen || [];
  const n = kolommen.length;
  const klaar = !!state.klaar;
  const checked = state.details && state.details.perItem ? state.details.perItem : null;
  const answer = {};
  for (const item of step.items || []) {
    const src = klaar && state.onthuld ? step.juist?.[item.id] : state.antwoord?.[item.id];
    const cells = Array.isArray(src) ? src : (n === 1 && src ? [src] : []);
    answer[item.id] = kolommen.map((_, i) => {
      const c = cells[i];
      return Array.isArray(c) ? c[0] ?? null : c ?? null;
    });
  }
  for (const item of step.items || []) {
    const group = h('div', 'koppeling');
    const fields = [];
    const mark = (status) => {
      fields.forEach((f) => {
        f.setStatus(status);
        const btn = f.querySelector('.select-field__btn');
        btn.querySelector('.select-field__mark')?.remove();
        if (!status) return;
        const m = h('span', 'select-field__mark');
        m.append(icon(status === 'correct' ? 'check' : 'close'),
          h('span', 'select-field__mark-text', t(status === 'correct' ? 'task.markGoed' : 'task.markFout')));
        btn.append(m);
      });
    };
    kolommen.forEach((kol, i) => {
      const sheetTitle = (item.vraag && n === 1) ? item.vraag : (kol.vraag || '').replace('{item}', item.tekst) || item.tekst;
      const f = selectField({
        label: n === 1 ? item.tekst : `${item.tekst} · ${(kol.vraag || kol.id).replace('{item}', item.tekst)}`,
        placeholder: t('task.koppelen.kies'),
        options: (kol.labels || []).map((l) => ({ id: l.id, label: l.tekst })),
        value: answer[item.id][i],
        sheetTitle,
        onChange: (id) => {
          answer[item.id][i] = id;
          mark('');
          onChange?.(JSON.parse(JSON.stringify(answer)));
        },
      });
      if (klaar) f.querySelector('.select-field__btn').disabled = true;
      fields.push(f);
      group.append(f);
    });
    root.append(group);
    if (klaar && state.onthuld) mark('correct');
    else if (klaar) mark('correct');
    else if (checked && item.id in checked) mark(checked[item.id] ? 'correct' : 'wrong');
  }
  return root;
}
