import { h, icon } from './dom.js';
import { photoSlot } from './photo.js';

// Bewijsstuk-kaart: miniatuur 64x80, label (type), titel, bijschrift; vinkje als gelezen (el.setRead(true)).
export function evidenceCard({ letter, title, type, caption, source, image = null, onOpen, read = false, readText = 'Gelezen' }) {
  const el = h('button', 'evidence-card');
  el.type = 'button';
  const thumb = h('span', 'evidence-card__thumb');
  if (image) {
    const img = h('img'); img.src = image; img.alt = ''; thumb.append(img);
  } else {
    thumb.classList.add('evidence-card__thumb--empty');
  }
  const text = h('span', 'evidence-card__text');
  const head = h('span', 'evidence-card__tag', [letter, type].filter(Boolean).join(' · '));
  text.append(head, h('span', 'evidence-card__title', title));
  if (caption) text.append(h('span', 'evidence-card__caption', caption));
  if (source) text.append(h('span', 'evidence-card__caption', source));
  const end = h('span', 'evidence-card__end');
  el.append(thumb, text, end);
  el.setRead = v => {
    end.replaceChildren();
    if (v) {
      const c = icon('check');
      end.append(c);
      const t = h('span', 'visually-hidden', readText);
      end.append(t);
    } else end.append(icon('chevron-right'));
    el.dataset.read = v ? '1' : '';
  };
  el.setRead(read);
  if (onOpen) el.addEventListener('click', () => onOpen());
  return el;
}
export { photoSlot };
