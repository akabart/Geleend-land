import { h, icon, nextId } from './dom.js';
import { option, setState } from './option.js';

// Keuzeveld + onderblad. options: [{id,label}]. Geeft element met .setValue(id), .value.
export function selectField({ label, placeholder, options, value = null, onChange, sheetTitle }) {
  const root = h('div', 'select-field');
  const lab = h('p', 'select-field__label', label);
  const btn = h('button', 'select-field__btn');
  btn.type = 'button';
  btn.setAttribute('aria-haspopup', 'dialog');
  const txt = h('span', 'select-field__value');
  btn.append(txt, icon('chevron-down'));
  root.append(lab, btn);
  const labId = nextId('sf');
  lab.id = labId;
  btn.setAttribute('aria-labelledby', `${labId}`);

  const paint = () => {
    const o = options.find(x => x.id === value);
    txt.textContent = o ? o.label : placeholder;
    btn.dataset.filled = o ? '1' : '';
    btn.setAttribute('aria-label', `${label}: ${o ? o.label : placeholder}`);
    btn.removeAttribute('aria-labelledby');
  };

  let layer = null;
  const close = () => {
    if (!layer) return;
    layer.remove(); layer = null;
    document.removeEventListener('keydown', onKey, true);
    btn.focus();
  };
  const onKey = e => {
    if (e.key === 'Escape') { e.stopPropagation(); close(); return; }
    if (e.key === 'Tab' && layer) {
      const f = [...layer.querySelectorAll('button')];
      const i = f.indexOf(document.activeElement);
      if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); }
    }
  };
  const open = () => {
    layer = h('div', 'sheet-layer');
    const scrim = h('div', 'sheet-scrim');
    scrim.addEventListener('click', close);
    const sheet = h('div', 'sheet');
    sheet.setAttribute('role', 'dialog');
    sheet.setAttribute('aria-modal', 'true');
    const tid = nextId('sheet');
    const title = h('p', 'sheet__title', sheetTitle || label);
    title.id = tid;
    sheet.setAttribute('aria-labelledby', tid);
    sheet.append(title);
    options.forEach((o, i) => {
      const opt = option({ label: o.label, letter: String(i + 1), state: o.id === value ? 'selected' : 'default' });
      opt.addEventListener('click', () => {
        value = o.id; paint(); close();
        onChange && onChange(o.id);
      });
      sheet.append(opt);
    });
    layer.append(scrim, sheet);
    (root.closest('.app') || document.body).append(layer);
    document.addEventListener('keydown', onKey, true);
    (sheet.querySelector('[data-state="selected"]') || sheet.querySelector('.option')).focus();
  };
  btn.addEventListener('click', open);
  paint();

  Object.defineProperty(root, 'value', { get: () => value });
  root.setValue = v => { value = v; paint(); };
  root.setStatus = s => { btn.dataset.status = s || ''; }; // 'correct'|'wrong'|''
  return root;
}
