// 0.3 Zo werkt het. De tik op de actie start locatie + wake lock (iOS: alleen vanuit een tik).
import { t } from '../strings.js';
import { el, heading } from './dom.js';

export function render({ app, go }) {
  const root = el('div', 'screen-body');
  root.append(heading('', t('uitleg.titel')), el('p', 'intro', t('uitleg.sub')));

  const list = el('ol', 'steps');
  for (let n = 1; n <= 5; n++) {
    const li = el('li', 'steps__item');
    const num = el('span', 'steps__num', String(n));
    num.setAttribute('aria-hidden', 'true');
    const body = el('div', 'steps__body');
    body.append(el('p', 'emphasis', t(`uitleg.stap.${n}.titel`)), el('p', '', t(`uitleg.stap.${n}.tekst`)));
    li.append(num, body);
    list.append(li);
  }
  root.append(list);

  const punten = el('div', 'panel');
  punten.append(el('h2', 'subhead', t('uitleg.punten.titel')));
  const dl = el('dl', 'score-table');
  for (const k of ['goed', 'fout', 'hint']) {
    const row = el('div', 'score-table__row');
    row.append(el('dt', '', t(`uitleg.punten.${k}.label`)), el('dd', '', t(`uitleg.punten.${k}.waarde`)));
    dl.append(row);
  }
  punten.append(dl, el('p', 'small', t('uitleg.punten.noot')));
  root.append(punten);

  app.setAction(t('knop.beginPunt1'), () => { app.startWalking(); go('walk'); });
  return root;
}
