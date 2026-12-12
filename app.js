'use strict';

const wishlistSize = 3;
const demoPeople = [
  { name: 'An', wishes: ['Nến thơm mùi gỗ thông', 'Ly sứ uống cacao', 'Sổ tay bìa cứng'] },
  { name: 'Bình', wishes: ['Cà phê rang xay', 'Bình giữ nhiệt', 'Vớ len'] },
  { name: 'Chi', wishes: ['Sách truyện ngắn', 'Khăn choàng', 'Mứt dâu'] },
  { name: 'Duy', wishes: ['Bộ bài chơi cùng gia đình', 'Sô-cô-la đen', 'Mô hình lắp ráp mini'] },
  { name: 'Linh', wishes: ['Bộ trà thảo mộc', 'Đèn ngủ', 'Túi tote vải'] },
  { name: 'Minh', wishes: ['Bộ bút màu', 'Bánh quy bơ', 'Gối tựa mềm'] },
].map(({ name, wishes }) => ({
  name,
  wishes: wishes.map(title => ({
    title,
    url: 'https://www.google.com/search?q=' + encodeURIComponent('mua ' + title),
    linkLabel: 'Tìm mua ' + title,
  })),
}));
const storageKey = 'secret-santa.participants.v1';
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

const scene = document.querySelector('#scene');
const snow = document.querySelector('#snow');
const globeEffects = document.querySelector('#globe-effects');
const drawForm = document.querySelector('#draw-form');
const select = document.querySelector('#participant');
const selectError = document.querySelector('#participant-error');
const drawButton = document.querySelector('#draw-button');
const drawStatus = document.querySelector('#draw-status');
const result = document.querySelector('#result');
const resultTitle = document.querySelector('#result-title');
const giftCard = document.querySelector('#gift-card');
const giftPackage = document.querySelector('#gift-package');
const closedGift = giftPackage.querySelector('.gift-closed');
const giftSparkles = document.querySelector('#gift-sparkles');
const recipient = document.querySelector('#recipient');
const resetDraw = document.querySelector('#reset-draw');
const wishlistRows = document.querySelector('#wishlist-rows');
const wishlistStatus = document.querySelector('#wishlist-status');
const wishlistLights = document.querySelector('#wishlist-lights');
const wishlistHangingLights = document.querySelector('#wishlist-hanging-lights');

function readNames() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (Array.isArray(saved) && saved.length >= 2 && saved.every(name => typeof name === 'string' && name.trim())) {
      return saved;
    }
  } catch {
    // The demo also works when browser storage is unavailable.
  }
  return null;
}

function listParticipants() {
  const savedNames = readNames();
  const people = savedNames ? savedNames.map(name => ({ name })) : demoPeople;
  const counts = new Map();
  const positions = new Map();
  for (const { name } of people) counts.set(name, (counts.get(name) ?? 0) + 1);

  return people.map(({ name, wishes = [] }, id) => {
    const position = (positions.get(name) ?? 0) + 1;
    positions.set(name, position);
    return { id, label: counts.get(name) > 1 ? name + ' (' + position + ')' : name, wishes };
  });
}

function createParticipantPicker(button, people, onChoose) {
  const list = document.getElementById(button.getAttribute('aria-controls'));
  const value = button.querySelector('span');
  let selectedId = -1;
  let activeId = -1;

  list.replaceChildren(...people.map(({ id, label }) => {
    const option = document.createElement('li');
    const optionLabel = document.createElement('span');
    option.id = button.id + '-option-' + id;
    option.dataset.id = String(id);
    option.setAttribute('role', 'option');
    option.setAttribute('aria-selected', 'false');
    optionLabel.textContent = label;
    optionLabel.title = label;
    option.append(optionLabel);
    return option;
  }));

  function setActive(id) {
    list.children[activeId]?.removeAttribute('data-active');
    const option = list.children[id];
    activeId = id;
    option.setAttribute('data-active', '');
    button.setAttribute('aria-activedescendant', option.id);
    option.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }

  function open(id = Math.max(selectedId, 0)) {
    list.hidden = false;
    button.setAttribute('aria-expanded', 'true');
    setActive(id);
  }

  function close() {
    list.hidden = true;
    button.setAttribute('aria-expanded', 'false');
    button.removeAttribute('aria-activedescendant');
    list.children[activeId]?.removeAttribute('data-active');
    activeId = -1;
  }

  function choose(id) {
    list.children[selectedId]?.setAttribute('aria-selected', 'false');
    selectedId = id;
    list.children[id]?.setAttribute('aria-selected', 'true');
    value.textContent = people[id]?.label ?? 'Chọn tên';
    onChoose(people[id]);
  }

  button.addEventListener('click', () => {
    if (list.hidden) open();
    else close();
  });

  button.addEventListener('keydown', event => {
    if (event.key === 'Escape' || event.key === 'Tab') {
      if (!list.hidden && event.key === 'Escape') event.preventDefault();
      close();
      return;
    }

    if (event.key === 'Enter' || event.key === ' ') {
      if (list.hidden) return;
      event.preventDefault();
      choose(activeId);
      close();
      return;
    }

    const last = people.length - 1;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const down = event.key === 'ArrowDown';
      if (list.hidden) open(selectedId >= 0 ? selectedId : down ? 0 : last);
      else setActive(Math.max(0, Math.min(last, activeId + (down ? 1 : -1))));
    } else if (!list.hidden && (event.key === 'Home' || event.key === 'End')) {
      event.preventDefault();
      setActive(event.key === 'Home' ? 0 : last);
    }
  });

  list.addEventListener('click', event => {
    const option = event.target.closest('[role="option"]');
    if (!option) return;
    choose(Number(option.dataset.id));
    close();
    button.focus({ preventScroll: true });
  });

  function dismissOutside(event) {
    if (!list.hidden && !button.parentElement.contains(event.target)) close();
  }

  document.addEventListener('pointerdown', dismissOutside);
  document.addEventListener('focusin', dismissOutside);
  return { get selectedId() { return selectedId; }, choose, close };
}

function renderWishlist(person) {
  const slots = Array.from({ length: wishlistSize }, (_, index) => person.wishes[index] ?? {});
  wishlistRows.replaceChildren(...slots.map(({ title, url, linkLabel }, index) => {
    const row = document.createElement('tr');
    const numberCell = document.createElement('td');
    const nameCell = document.createElement('th');
    const linkCell = document.createElement('td');
    numberCell.textContent = String(index + 1);
    nameCell.scope = 'row';
    nameCell.textContent = title ?? 'Chưa có sản phẩm';
    row.classList.toggle('wishlist-empty-slot', !title);

    if (title && /^https?:\/\//i.test(url ?? '')) {
      const link = document.createElement('a');
      const icon = document.createElement('span');
      link.className = 'wishlist-product-link';
      link.href = url;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.title = linkLabel ?? 'Mở sản phẩm ' + title;
      link.setAttribute('aria-label', link.title);
      icon.className = 'wishlist-candy-cane';
      icon.setAttribute('aria-hidden', 'true');
      link.append(icon);
      linkCell.append(link);
    } else {
      linkCell.textContent = '—';
    }

    row.append(numberCell, nameCell, linkCell);
    return row;
  }));
  const filled = slots.filter(({ title }) => title).length;
  wishlistStatus.textContent = 'Wishlist của ' + person.label + ' có ' + filled + ' trên ' + wishlistSize + ' món quà.';
}

function roundedRim(width, height, radius) {
  const quarterArc = Math.PI * radius / 2;
  const horizontal = width - 2 * radius;
  const vertical = height - 2 * radius;
  const straight = (length, x, y, dx, dy) => ({
    length,
    point: distance => ({ x: x + dx * distance, y: y + dy * distance, nx: dy, ny: -dx }),
  });
  const corner = (x, y, angle) => ({
    length: quarterArc,
    point: distance => {
      const turn = angle + distance / radius;
      const nx = Math.cos(turn);
      const ny = Math.sin(turn);
      return { x: x + nx * radius, y: y + ny * radius, nx, ny };
    },
  });

  const segments = [
    straight(horizontal, radius, 0, 1, 0),
    corner(width - radius, radius, -Math.PI / 2),
    straight(vertical, width, radius, 0, 1),
    corner(width - radius, height - radius, 0),
    straight(horizontal, width - radius, height, -1, 0),
    corner(radius, height - radius, Math.PI / 2),
    straight(vertical, 0, height - radius, 0, -1),
    corner(radius, radius, Math.PI),
  ];

  const perimeter = 2 * horizontal + 2 * vertical + 4 * quarterArc;
  return {
    perimeter,
    right: { start: horizontal + quarterArc, length: vertical },
    bottom: { start: horizontal + vertical + 2 * quarterArc, length: horizontal },
    left: { start: 2 * horizontal + vertical + 3 * quarterArc, length: vertical },
    point(distance) {
      let offset = distance % perimeter;
      for (const segment of segments) {
        if (offset <= segment.length) return segment.point(offset);
        offset -= segment.length;
      }
      return segments[0].point(0);
    },
  };
}

function makeWishlistLights() {
  const frame = wishlistLights.parentElement.querySelector('.wishlist-table-frame');
  const canvas = wishlistLights.querySelector('.wishlist-wire');
  const bulbs = wishlistLights.querySelector('.wishlist-bulbs');
  const context = canvas.getContext('2d');
  if (!context) return;
  const colors = ['#ffc566', '#fff0bb', '#ee6557', '#ffaa69'];
  const bulbSpacing = [1, 1, 2, 1, 1, 1, 2];

  function drawWire() {
    const layer = wishlistLights.getBoundingClientRect();
    const bounds = frame.getBoundingClientRect();
    if (bounds.width < 40 || bounds.height < 40) return;
    const pixelRatio = Math.min(window.devicePixelRatio, 2);
    canvas.width = Math.ceil(layer.width * pixelRatio);
    canvas.height = Math.ceil(layer.height * pixelRatio);
    context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    context.lineCap = 'round';
    context.lineJoin = 'round';

    const xOffset = bounds.left - layer.left + 1;
    const yOffset = bounds.top - layer.top + 1;
    const radius = parseFloat(getComputedStyle(frame).borderTopLeftRadius);
    const rim = roundedRim(bounds.width - 2, bounds.height - 2, radius);
    const wrapRadius = Math.min(12, Math.max(8, bounds.width / 92));
    const targetPitch = Math.min(66, Math.max(34, bounds.width / 18));
    const turns = Math.round(rim.perimeter / targetPitch);
    const pitch = rim.perimeter / turns;

    function wrappedPoint(distance) {
      const point = rim.point(distance);
      const progress = distance / rim.perimeter * 2 * Math.PI;
      const angle = distance / pitch * 2 * Math.PI + .66 * Math.sin(5 * progress) + .25 * Math.sin(11 * progress);
      const slack = (1 + Math.sin(4 * progress + .65)) / 2;
      const swing = Math.sin(angle);
      const offset = swing * wrapRadius * (.76 + .12 * Math.sin(9 * progress + 1.4) + .53 * slack);
      const droop = wrapRadius * (.15 + .43 * slack) * Math.max(0, swing) ** 2;
      return {
        ...point,
        x: xOffset + point.x + point.nx * offset,
        y: yOffset + point.y + point.ny * offset + droop,
        front: Math.cos(angle) >= 0,
        outside: offset + point.ny * droop > 1,
      };
    }

    const drop = Math.min(43, Math.max(26, bounds.width * .042));
    const sideReach = Math.min(29, Math.max(4, xOffset - wrapRadius - 12));
    const drapes = [
      { edge: rim.bottom, position: .27, coils: 2, drop: drop * .83 },
      { edge: rim.bottom, position: .72, coils: bounds.width >= 650 ? 3 : 2, drop },
      { edge: rim.right, position: .54, coils: 2, reach: sideReach, drop: drop * .42, direction: 1 },
      { edge: rim.left, position: .43, coils: 2, reach: sideReach * .83, drop: drop * .37, direction: -1 },
    ].map(({ edge, position, coils, reach = 0, drop, direction = 0 }) => {
      const center = edge.start + edge.length * position;
      const start = (Math.round(center / pitch - coils / 2 - .21) + .21) * pitch;
      const end = start + coils * pitch;
      return { start, end, reach, drop, direction, from: wrappedPoint(start), to: wrappedPoint(end) };
    });

    function wirePoint(distance) {
      const drape = drapes.find(({ start, end }) => distance > start && distance < end);
      if (!drape) return wrappedPoint(distance);

      const { start, end, reach, drop, direction, from, to } = drape;
      const fraction = (distance - start) / (end - start);
      const sag = 4 * fraction * (1 - fraction);
      return {
        x: from.x + (to.x - from.x) * fraction + direction * reach * sag,
        y: from.y + (to.y - from.y) * fraction + drop * sag,
        nx: direction * .65,
        ny: 1,
        front: true,
        outside: true,
      };
    }

    const frontWire = new Path2D();
    const rearWire = new Path2D();
    const steps = Math.ceil(rim.perimeter / 1.2);
    let lastPath;
    for (let step = 0; step <= steps; step++) {
      const point = wirePoint(rim.perimeter * step / steps);
      const path = point.front ? frontWire : point.outside ? rearWire : null;
      if (path) {
        if (lastPath === path) path.lineTo(point.x, point.y);
        else path.moveTo(point.x, point.y);
      }
      lastPath = path;
    }

    for (const [path, color, width] of [
      [rearWire, '#20150f', 3.4],
      [rearWire, '#746444', 1.6],
      [frontWire, '#24150f', 4.3],
      [frontWire, '#a89563', 2.5],
      [frontWire, '#d7b978', .8],
    ]) {
      context.strokeStyle = color;
      context.lineWidth = width;
      context.stroke(path);
    }

    const lights = document.createDocumentFragment();
    let turn = 0;
    for (let index = 0; turn < turns; index++) {
      const point = wirePoint((turn + .21 + .045 * Math.sin(index * 2.2)) * pitch);
      const angle = Math.atan2(-point.nx, point.ny) * 180 / Math.PI;
      const bulb = document.createElement('i');
      bulb.className = 'wishlist-bulb';
      bulb.style.setProperty('--x', point.x + 'px');
      bulb.style.setProperty('--y', point.y + 'px');
      bulb.style.setProperty('--angle', angle + 22 * Math.sin(index * 2.1) + 'deg');
      bulb.style.setProperty('--color', colors[index % colors.length]);
      bulb.style.setProperty('--bulb-size', .85 + (index % 7) * .05);
      bulb.style.setProperty('--period', 2.35 + (index % 8) * .16 + 's');
      bulb.style.setProperty('--delay', -(index % 11) * 170 + 'ms');
      lights.append(bulb);
      turn += bulbSpacing[index % bulbSpacing.length];
    }
    bulbs.replaceChildren(lights);
  }

  new ResizeObserver(drawWire).observe(frame);
}

function makeWishlistHangingLights() {
  const outlines = {
    star: 'M48 11 L58 33 L82 36 L64 53 L69 77 L48 65 L27 77 L32 53 L14 36 L38 33 Z',
    tree: 'M48 10 L65 34 L58 34 L73 54 L65 54 L80 75 L55 75 L55 84 L41 84 L41 75 L16 75 L31 54 L23 54 L38 34 L31 34 Z M34 56 Q47 54 60 45 M41 68 Q53 65 65 58',
    bell: 'M48 22 C32 22 28 35 28 51 Q28 61 18 69 Q48 79 78 69 Q68 61 68 51 C68 35 64 22 48 22 Z M41 76 Q48 87 55 76 M48 22 Q32 24 33 14 Q36 7 48 18 Q59 7 63 14 Q65 24 48 22',
    deer: 'M32 41 L24 34 L14 33 Q9 32 11 28 L21 23 L29 24 L35 31 L42 42 Q55 39 67 46 Q76 40 82 43 Q84 48 77 52 Q76 59 70 64 L72 81 L65 81 L62 65 L56 65 L52 81 L45 81 L46 63 L38 58 L35 81 L28 81 L30 57 Q26 50 32 41 Z M24 23 Q25 15 18 11 M25 20 L31 12 M28 23 Q34 20 36 13 M32 34 Q40 28 40 35',
  };
  const shapes = Object.fromEntries(Object.entries(outlines).map(([shape, outline]) => [shape, new Path2D(outline)]));
  const hanging = [
    { shape: 'star', x: 5, mobile: 6, depth: .53, size: .65 },
    { shape: 'deer', x: 13.5, mobile: 18, depth: 1.12, size: 1.06 },
    { shape: 'star', x: 22, depth: .56, size: .68 },
    { shape: 'tree', x: 30, mobile: 31, depth: .89, size: .97 },
    { shape: 'star', x: 40, depth: .35, size: .62 },
    { shape: 'bell', x: 50, mobile: 50, depth: .57, size: .87 },
    { shape: 'star', x: 60, depth: .37, size: .58 },
    { shape: 'bell', x: 69.5, mobile: 69, depth: 1.05, size: .92 },
    { shape: 'star', x: 78, depth: .61, size: .67 },
    { shape: 'tree', x: 86, mobile: 83, depth: .91, size: 1 },
    { shape: 'star', x: 94.5, mobile: 95, depth: .39, size: .64 },
  ];

  const items = document.createDocumentFragment();
  hanging.forEach(({ shape, x, mobile, depth, size }, index) => {
    const hanger = document.createElement('div');
    const cord = document.createElement('span');
    const canvas = document.createElement('canvas');
    hanger.className = 'wishlist-hanger';
    cord.className = 'wishlist-hanger-cord';
    canvas.width = 192;
    canvas.height = 192;
    if (mobile !== undefined) {
      hanger.dataset.mobile = '';
      hanger.style.setProperty('--mobile-x', mobile + '%');
    }
    if (x >= 40 && x <= 60) hanger.dataset.center = '';
    hanger.style.setProperty('--x', x + '%');
    hanger.style.setProperty('--depth', depth);
    hanger.style.setProperty('--size', size);
    hanger.style.setProperty('--period', 5.6 + (index % 4) * .5 + 's');
    hanger.style.setProperty('--delay', -index * .62 + 's');
    hanger.append(cord, canvas);
    items.append(hanger);

    const light = canvas.getContext('2d');
    if (!light) return;
    light.scale(2, 2);
    light.lineCap = 'round';
    light.lineJoin = 'round';
    light.shadowColor = '#ffad38';
    light.shadowBlur = 17;
    light.strokeStyle = '#ffbd5d';
    light.lineWidth = 4;
    light.stroke(shapes[shape]);
    light.shadowBlur = 5;
    light.strokeStyle = '#fff2c3';
    light.lineWidth = 2.1;
    light.stroke(shapes[shape]);
  });
  wishlistHangingLights.append(items);
}

const participants = listParticipants();
const drawPicker = createParticipantPicker(select, participants, () => {
  select.removeAttribute('aria-invalid');
  select.removeAttribute('aria-describedby');
  selectError.hidden = true;
});
const wishlistPicker = createParticipantPicker(document.querySelector('#wishlist-person'), participants, renderWishlist);
let revealSequence = 0;

drawForm.addEventListener('submit', async event => {
  event.preventDefault();
  if (result.open) return;
  drawPicker.close();
  const giverId = drawPicker.selectedId;
  if (giverId === -1) {
    selectError.hidden = false;
    select.setAttribute('aria-invalid', 'true');
    select.setAttribute('aria-describedby', 'participant-error');
    select.focus();
    return;
  }

  const eligible = participants.filter(person => person.id !== giverId);
  const chosen = eligible[Math.floor(Math.random() * eligible.length)];
  const sequence = ++revealSequence;

  recipient.textContent = chosen.label;
  const buttonBounds = drawButton.getBoundingClientRect();
  result.showModal();
  resultTitle.focus({ preventScroll: true });

  if (!reducedMotion.matches) {
    const packageBounds = closedGift.getBoundingClientRect();
    const packageX = packageBounds.left + packageBounds.width / 2;
    const packageY = packageBounds.top + packageBounds.height / 2;
    giftPackage.style.setProperty('--start-x', buttonBounds.left + buttonBounds.width / 2 - packageX + 'px');
    giftPackage.style.setProperty('--start-y', buttonBounds.top + buttonBounds.height / 2 - packageY + 'px');
    giftPackage.style.setProperty('--center-x', window.innerWidth / 2 - packageX + 'px');
    giftPackage.style.setProperty('--center-y', window.innerHeight / 2 - packageY + 'px');
    drawStatus.textContent = 'Đang mở hộp quà…';
    result.classList.add('is-opening');
    scene.classList.add('is-drawing');
    const flight = giftCard.getAnimations().find(animation => animation.animationName === 'gift-card-rise');
    await flight?.finished.catch(() => {});
    if (sequence !== revealSequence || !result.open) return;
    result.classList.remove('is-opening');
    scene.classList.remove('is-drawing');
  }

  drawStatus.textContent = '';
  giftCard.removeAttribute('aria-hidden');
  resetDraw.hidden = false;
  recipient.focus({ preventScroll: true });
});

resetDraw.addEventListener('click', () => result.close());
result.addEventListener('keydown', event => {
  if (event.key !== 'Escape') return;
  event.preventDefault();
  result.close();
});
result.addEventListener('close', () => {
  if (result.open) return;
  revealSequence++;
  result.classList.remove('is-opening');
  scene.classList.remove('is-drawing');
  drawStatus.textContent = '';
  giftCard.setAttribute('aria-hidden', 'true');
  resetDraw.hidden = true;
  recipient.textContent = '';
  drawPicker.choose(-1);
  select.focus();
});

function makeSnow() {
  const flakes = document.createDocumentFragment();
  for (let i = 0; i < 192; i++) {
    const flake = document.createElement('i');
    const duration = 16 + Math.random() * 30;
    flake.className = 'flake';
    flake.style.setProperty('--left', Math.random() * 100 + '%');
    flake.style.setProperty('--size', 2 + Math.random() * 4.5 + 'px');
    flake.style.setProperty('--duration', duration + 's');
    flake.style.setProperty('--delay', -Math.random() * duration + 's');
    flake.style.setProperty('--drift', Math.random() * 88 - 44 + 'px');
    flake.style.setProperty('--opacity', .22 + Math.random() * .55);
    flakes.append(flake);
  }
  snow.append(flakes);
}

function makeGlobeEffects() {
  const particles = document.createDocumentFragment();
  const sparkPositions = [[-22,-22], [-17,8], [-14,-5], [-6,-27], [3,14], [10,-19], [16,-2], [21,12]];
  sparkPositions.forEach(([x, y], index) => {
    const spark = document.createElement('i');
    spark.className = 'globe-spark';
    spark.style.setProperty('--x', x + '%');
    spark.style.setProperty('--y', y + '%');
    spark.style.setProperty('--period', 4.4 + (index % 4) * .65 + 's');
    spark.style.setProperty('--delay', -index * .73 + 's');
    particles.append(spark);
  });

  for (let i = 0; i < 15; i++) {
    const particle = document.createElement('i');
    particle.className = 'globe-swish';
    particle.style.setProperty('--angle', i * 24 + 'deg');
    particle.style.setProperty('--radius', 0.6 + (i % 5) * .1);
    particle.style.setProperty('--delay', (i % 4) * 22 + 'ms');
    particles.append(particle);
  }
  globeEffects.append(particles);
}

function makeGiftSparkles() {
  const sparks = document.createDocumentFragment();
  for (let i = 0; i < 14; i++) {
    const angle = i / 14 * 2 * Math.PI;
    const spark = document.createElement('i');
    spark.className = 'gift-spark';
    spark.style.setProperty('--x', 50 + Math.cos(angle) * (54 + i % 3 * 7) + '%');
    spark.style.setProperty('--y', 46 + Math.sin(angle) * (46 + i % 4 * 5) + '%');
    spark.style.setProperty('--size', 7 + i % 5 * 3 + 'px');
    spark.style.setProperty('--delay', i % 7 * 78 + 'ms');
    sparks.append(spark);
  }
  giftSparkles.append(sparks);
}

function startBackgroundMusic() {
  const music = document.querySelector('#background-music');
  const firstInteraction = new AbortController();
  music.volume = .24;

  function play() {
    music.play().catch(error => {
      if (error.name !== 'NotAllowedError') firstInteraction.abort();
    });
  }

  music.addEventListener('playing', () => firstInteraction.abort(), { once: true });
  music.addEventListener('error', () => firstInteraction.abort(), { once: true });

  const options = { capture: true, signal: firstInteraction.signal };
  document.addEventListener('pointerup', play, options);
  document.addEventListener('keydown', play, options);
  play();
}

wishlistPicker.choose(0);
makeWishlistLights();
makeWishlistHangingLights();
makeSnow();
makeGlobeEffects();
makeGiftSparkles();
startBackgroundMusic();
