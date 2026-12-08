import { h } from './dom.js';

// Fotovak: image null => vlak in --surface-alt. ratio bv. '4/3'; ratio null => hele afbeelding, natuurlijke verhouding, tik opent groot. snede: schuine snede rechtsonder (uit bij scans).
export function photoSlot({ caption, image = null, ratio = '4 / 3', alt = '', snede = true }) {
  const fig = h('figure', 'photo-slot');
  const box = h('div', 'photo-slot__box');
  if (ratio) box.style.aspectRatio = ratio.replace('/', ' / ');
  if (image && !ratio) {
    box.classList.add('photo-slot__box--natural');
    const a = h('a', 'photo-slot__zoom');
    a.href = image; a.target = '_blank'; a.rel = 'noopener';
    const img = h('img', 'photo-slot__img');
    img.src = image; img.alt = alt; img.loading = 'lazy';
    a.append(img); box.append(a);
  } else if (image) {
    const img = h('img', 'photo-slot__img');
    img.src = image; img.alt = alt; img.loading = 'lazy';
    box.append(img);
  } else {
    box.classList.add('photo-slot__box--empty');
    box.setAttribute('role', 'img');
    box.setAttribute('aria-label', alt || caption || '');
  }
  if (snede) box.append(h('span', 'photo-slot__cut'));
  fig.append(box);
  if (caption) fig.append(h('figcaption', 'photo-slot__caption', caption));
  return fig;
}
