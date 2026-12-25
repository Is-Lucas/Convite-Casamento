let guestFeatures;
let config, guest = null, adminState; const $ = s => document.querySelector(s), esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); const money = n => Number(n).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }); async function api(path, options = {}) { const r = await fetch('/api/' + path, { ...options, headers: { 'Content-Type': 'application/json', ...options.headers } }); const data = await r.json(); if (!r.ok) throw Error(data.error || 'Não foi possível concluir. Tente novamente.'); return data } function modal(html) { $('#modalBody').innerHTML = html; $('#modal').showModal() } $('.close').onclick = () => $('#modal').close(); $('#modal').onclick = e => { if (e.target === $('#modal')) $('#modal').close() }; const send = (path, data) => api(path, { method: 'POST', body: JSON.stringify(data) }); const safeUrl = u => { try { const x = new URL(u); return x.protocol === 'https:' ? x.href : '' } catch { return '' } };
async function boot() { try { guestFeatures = await import('/guest-features.js'); config = await api('config'); if (/^\/admin\/?$/.test(location.pathname)) { await admin(); return } await findGuest(); render(); guestFeatures.applyLogoVariants(); if(location.pathname.startsWith('/obrigado/')) { closeOpening(); await guestFeatures.showThanks(modal); return; } return true; } catch (e) { const hint = $('#hint'); if(hint) hint.textContent = e.message; else $('#app').innerHTML = '<main class="admin"><h1>O nosso cantinho</h1><p role="alert">'+esc(e.message)+'</p><a class="button" href="/admin">Tentar novamente</a></main>'; } } async function findGuest() { guest = await guestFeatures.findGuest(); document.querySelectorAll('[data-guest]').forEach(e => e.textContent = guest?.name || 'Querido convidado'); }
function closeOpening() {
 $('#invitation-opening')?.remove();
 $('#app').inert = false;
 $('#music').inert = false;
 document.body.classList.remove('locked');
}
function mountOpening(siteReady) {
 const root = $('#invitation-opening');
 const find = selector => root.querySelector(selector);
 const enter = find('#entrar');
 const env = find('#env'), flap = find('#flap'), letter = find('#letter'), fshadow = find('#fshadow');
 const shadeOut = find('#shadeOut'), shadeIn = find('#shadeIn');
 const intro = find('.opening-heading'), hint = find('#hint'), final = find('#final'), card = find('#card'), actions = find('#actions'), skip = find('#skip');
 const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
 const wait = ms => new Promise(r => setTimeout(r, ms));
 const anim = (el, kf, o) => el.animate(kf, Object.assign({ fill: 'forwards' }, o));
 let state = 'idle';
 const resize = new AbortController();

 function size() {
   if (state !== 'idle') return;
   const vw = innerWidth, vh = innerHeight;
   const ew = Math.min(vw * 0.86, 560, Math.max(200, (vh - 270) * 22 / 16), (vh - 48) / 2 * 22 / 16);
   root.style.setProperty('--ew', ew + 'px');
   const u = (256 * 220 / ew).toFixed(2), pat = document.getElementById('paper');
   pat.setAttribute('width', u); pat.setAttribute('height', u);
   pat.firstElementChild.setAttribute('width', u); pat.firstElementChild.setAttribute('height', u);
 }
 size();
 addEventListener('resize', size, { signal: resize.signal });

 /* o envelope chega na mesa */
 function arrive() {
   if (reduce) return;
   anim(env, [{ opacity: 0, transform: 'translateY(18px)' }, { opacity: 1, transform: 'none' }], { duration: 1100, easing: 'cubic-bezier(.2,.7,.2,1)', fill: 'none' });
   [intro, hint].forEach((e, i) => anim(e, [{ opacity: 0 }, { opacity: getComputedStyle(e).opacity }], { duration: 1200, delay: 250 + i * 500, fill: 'backwards' }));
 }
 arrive();

 async function open() {
   if (state !== 'idle') return;
   if (reduce) return showFinal(false);
   state = 'opening';
   const r = env.getBoundingClientRect(), EH = r.height;
   const shift = (innerHeight - 1.97 * EH) / 2 + 0.97 * EH - r.top;
   [intro, hint, skip].forEach(e => anim(e, [{ opacity: getComputedStyle(e).opacity }, { opacity: 0 }], { duration: 500 }));

   /* a aba descola do corpo: um pequeno levantar antes de abrir */
   const T = 1500;
   anim(flap, [
     { transform: 'rotateX(0deg)' },
     { transform: 'rotateX(9deg)', offset: .14, easing: 'cubic-bezier(.4,0,.6,1)' },
     { transform: 'rotateX(6deg)', offset: .22, easing: 'cubic-bezier(.45,0,.25,1)' },
     { transform: 'rotateX(180deg)' }
   ], { duration: T, easing: 'linear' });
   anim(fshadow, [{ opacity: 1 }, { opacity: .5, offset: .2 }, { opacity: 0, offset: .45 }, { opacity: 0 }], { duration: T });
   anim(shadeOut, [{ opacity: 0 }, { opacity: .04, offset: .22 }, { opacity: .22, offset: .58 }, { opacity: .22 }], { duration: T });
   anim(shadeIn, [{ opacity: .22 }, { opacity: .22, offset: .58 }, { opacity: 0 }], { duration: T });
   setTimeout(() => { flap.style.zIndex = 2; }, T * 0.58);
   anim(env, [{ transform: 'translateY(0)' }, { transform: `translateY(${shift}px)` }], { duration: 1300, delay: 250, easing: 'cubic-bezier(.45,0,.25,1)' });
   await wait(T + 150);

   /* o convite é puxado para fora, com o atrito do papel */
   await anim(letter, [
     { transform: 'translateY(0)' },
     { transform: `translateY(${-0.12 * EH}px)`, offset: .16, easing: 'cubic-bezier(.3,0,.4,1)' },
     { transform: `translateY(${-0.15 * EH}px)`, offset: .26, easing: 'cubic-bezier(.45,0,.2,1)' },
     { transform: `translateY(${-0.99 * EH}px)` }
   ], { duration: 1900, easing: 'linear' }).finished;
   await wait(120);
   await showFinal(true);
 }

 async function showFinal(fly) {
   state = 'open';
   final.hidden = false; card.style.visibility = 'hidden'; actions.style.opacity = 0;
   const stage = env.parentNode;
   if (fly) {
     const from = letter.getBoundingClientRect(), to = card.getBoundingClientRect();
     const c = document.createElement('img'); c.src = card.src; c.className = 'fly'; c.alt = '';
     Object.assign(c.style, { left: from.left + 'px', top: from.top + 'px', width: from.width + 'px', height: from.height + 'px' });
     root.appendChild(c); letter.style.visibility = 'hidden';
     const cur = getComputedStyle(env).transform;
     anim(env, [{ transform: cur, opacity: 1 }, { transform: cur + ' translateY(60vh) rotate(-4deg)', opacity: 0 }], { duration: 1300, easing: 'cubic-bezier(.5,0,.75,.4)' });
     const s = to.width / from.width, dx = to.left - from.left, dy = to.top - from.top;
     await c.animate([
       { transform: 'none' },
       { transform: `translate(${dx * .55}px,${dy * .45 - 10}px) scale(${1 + (s - 1) * .55}) rotate(-.8deg)`, offset: .55 },
       { transform: `translate(${dx}px,${dy}px) scale(${s})` }
     ], { duration: 1400, easing: 'cubic-bezier(.35,0,.2,1)', fill: 'forwards' }).finished;
     card.style.visibility = ''; c.remove();
   } else if (!reduce) {
     anim(stage, [{ opacity: 1 }, { opacity: 0 }], { duration: 450 });
     anim(skip, [{ opacity: .55 }, { opacity: 0 }], { duration: 300 });
     card.style.visibility = '';
     anim(card, [{ opacity: 0 }, { opacity: 1 }], { duration: 700, easing: 'ease-out' });
   }
   card.style.visibility = '';
   stage.style.visibility = 'hidden';
   skip.style.visibility = 'hidden';
   if (reduce) actions.style.opacity = '1';
   else anim(actions, [{ opacity: 0 }, { opacity: 1 }], { duration: 800, delay: fly ? 150 : 450, easing: 'ease-out' });
   enter.focus({ preventScroll: true });
 }

 function reset() {
   root.getAnimations({ subtree: true }).forEach(a => a.cancel());
   flap.style.zIndex = ''; letter.style.visibility = ''; card.style.visibility = '';
   final.hidden = true;
   env.parentNode.style.visibility = ''; skip.style.visibility = '';
   state = 'idle'; size();
 }

 env.addEventListener('click', open);
 env.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } });
 skip.addEventListener('click', () => { if (state === 'idle') showFinal(false); });
 find('#again').addEventListener('click', () => {
   reset();
   arrive();
   env.focus({ preventScroll: true });
   setTimeout(open, reduce ? 0 : 1300);
 });
 enter.addEventListener('click', async () => {
   enter.disabled = true;
   if (!await siteReady) {
     find('#openingStatus').textContent = 'O site não conseguiu carregar. Tente recarregar.';
     enter.textContent = 'Recarregar o site';
     enter.onclick = () => location.reload();
     enter.disabled = false;
     return;
   }
   resize.abort();
   closeOpening();
   window.scrollTo(0, 0);
   const heading = $('.hero h1');
   heading.tabIndex = -1;
   heading.focus({ preventScroll: true });
 });
}
function giftCategory(id, title, description, label) {
 const index = config.gifts.findIndex(gift => gift.free && (id ? gift.id === id : gift.id !== 'lua-de-mel'));
 if (index < 0) return '';
 return '<article class="gift"><h3>' + esc(title) + '</h3><p>' + esc(description) +
  '</p><button data-gift="' + index + '">' + esc(label) + '</button></article>';
}
function photoTimeline() {
 const milestones = [
  ['2024-07-06', '06.07.2024', 'Começamos a namorar'],
  ['2026-11-10', '10.11.2026', 'O pedido'],
  ['2027-04-10', '10.04.2027', 'O grande dia'],
 ];
 return '<ol class="photo-timeline">' + milestones.map(([date, label, title]) =>
  '<li><time datetime="' + date + '">' + label + '</time><strong>' + title + '</strong></li>'
 ).join('') + '</ol>';
}
const storyPhotos = [1, 2].map(number => ({ url: `/imagens/ensaio/historia-${number}.jpg` }));
const galleryPhotos = [2, 3, 4, 5].map(number => ({ url: `/imagens/ensaio/topo-${number}.jpg` }));
const defaultHeroPhoto = '/imagens/ensaio/topo-1.jpg';
const defaultVenuePhoto = {
 url: '/imagens/rancho/espaco.jpg',
 alt: 'Espaço Rancho Sempre Viva'
};
const previousVenuePhoto = 'https://cdn0.casamentos.com.br/vendor/5565/3_2/1280/jpg/cerimonial08_13_255565-164762550198530.jpeg';
const previousHeroPhotos = [
 '/imagens/casal/1e0b6c27-d18f-4551-ac5f-25119d8e8bbc.jpg',
 '/imagens/casal/d87ea839-c15a-45c6-9740-6b661157b9ab.jpg'
];

function coupleGallery(photos, startIndex = 0) {
 if (!photos.length) return '';
 return `<div class="reference-photos">${photos.map((photo, index) => `
  <button type="button" data-couple="${startIndex + index}" aria-label="Ampliar foto ${index + 1} do casal">
   <img src="${esc(photo.url)}" alt="${esc(photo.alt || 'Luisa e Gabriel juntos')}" loading="lazy">
  </button>`).join('')}</div>`;
}
function render() {
 const c = config;
 const date = new Date(c.date);
 const timezone = { timeZone: 'America/Sao_Paulo' };
 const dateLabel = date.toLocaleDateString('pt-BR', { ...timezone, dateStyle: 'full' });
 const timeLabel = date.toLocaleTimeString('pt-BR', { ...timezone, hour: '2-digit', minute: '2-digit' }).replace(':', 'h');
 const dateParts = new Intl.DateTimeFormat('pt-BR', { ...timezone, day: 'numeric', month: 'long', year: 'numeric' }).formatToParts(date);
 const openingDate = dateParts.filter(part => part.type !== 'literal').map(part => part.value).join(' · ');
 const address = 'Estr. Miná de Ouro, 3217 – Sapateiro, Embu-Guaçu – SP';
 const context = [
  ['Onde nos conhecemos', 'Na igreja'],
  ['Primeiro encontro', 'Um gelato e 4 horas de conversa'],
  ['Nosso número', '7'],
  ['Ele', 'Gentil e cuidadoso'],
  ['Ela', 'Atenciosa e engraçadinha'],
  ['A gente se chama de', 'Bem'],
 ];
 const facts = [
  'O avô da Luisa é 7 anos mais velho que a avó.',
  'A mãe da Luisa é 7 anos mais velha que o pai.',
  'O Gabriel é 7 anos mais velho que a Luisa.',
  'No pedido de namoro, Gabriel escreveu 7 cartas para Luisa, uma para cada mês que passaram juntos antes de namorar.',
  'Cada carta remetia a um dos 7 dias da criação do mundo, como em Gênesis.',
  'Nossas mães se formaram na mesma faculdade e trabalharam na mesma área.',
  'Nossas avós por parte de mãe fazem aniversário no mesmo dia e têm a mesma idade.',
 ];
 const customPhotos = (c.couplePhotos || []).filter(photo => !photo.url.startsWith('/imagens/casal/'));
 const momentPhotos = [...customPhotos, ...galleryPhotos].slice(0, galleryPhotos.length);
 const couplePhotos = [...storyPhotos, ...momentPhotos];
 const heroPhoto = c.heroPhoto && !previousHeroPhotos.includes(c.heroPhoto) ? c.heroPhoto : defaultHeroPhoto;
 const configuredVenuePhoto = c.photos[0];
 const venuePhoto = configuredVenuePhoto && configuredVenuePhoto.url !== previousVenuePhoto
  ? configuredVenuePhoto : defaultVenuePhoto;
 const customGift = c.gifts.findIndex(gift => gift.free && gift.id !== 'lua-de-mel');
 const otherGifts = c.gifts.map((gift, index) => ({ gift, index }))
  .filter(({ gift, index }) => index !== customGift && gift.id !== 'lua-de-mel');
 document.title = c.names + ' · ' + date.toLocaleDateString('pt-BR', timezone).replaceAll('/', '.');

 $('#app').innerHTML = `<div class="wedding-reference">
  <main>
   <header class="hero">
    <img class="reference-hero-photo" src="${esc(heroPhoto)}" alt="Luisa e Gabriel juntos" fetchpriority="high">
    <div class="hero-content">
     <p class="reference-kicker">Vamos nos casar</p>
     <h1><img src="/imagens/decoracao/referencia-assinatura.png" alt="${esc(c.names)}"></h1>
     <p class="reference-date">${esc(openingDate)}</p>
     <div class="countdown" id="countdown" aria-label="Contagem regressiva"></div>
     <p>para o nosso sim</p>
     ${guest ? `<p class="welcome">${esc(guest.name)}, esperamos você!</p>` : ''}
     <a class="button" href="#presenca">Confirmar presença</a>
    </div>
   </header>
   <section class="reference-story" id="historia">
    <div class="reference-wrap reference-reading">
     <div class="section-head"><p class="reference-kicker">Nossa história</p><h2>Nós em poucas palavras</h2></div>
     <dl class="reference-facts">${context.map(([label, value]) => `<div><dt>${label}</dt><dd>${value}</dd></div>`).join('')}</dl>
     <p class="story-body">${esc(c.story)}</p>
     ${coupleGallery(storyPhotos)}
    </div>
   </section>
   <section id="momentos">
    <div class="reference-wrap">
     <div class="section-head"><p class="reference-kicker">Momentos</p><h2>Do primeiro gelato ao altar</h2></div>
     ${photoTimeline()}
     ${coupleGallery(momentPhotos, storyPhotos.length)}
    </div>
   </section>
   <section class="reference-coincidences">
    <div class="reference-wrap">
     <div class="section-head"><p class="reference-kicker">Coincidência? A gente acha que não</p><h2>O nosso número 7</h2></div>
     <div class="reference-seven">${facts.map((fact, index) => `<details><summary>Coincidência ${index + 1}<span aria-hidden="true"></span></summary><p>${fact}</p></details>`).join('')}</div>
    </div>
   </section>
   <section class="venue" id="local">
    <div class="reference-wrap">
     <div class="split">
      <article class="reference-event">
       <p class="reference-kicker">O grande dia</p>
       <h2>${esc(dateLabel)} · ${esc(timeLabel)}</h2>
       <h3>${esc(c.venue)}</h3>
       <p>${address}</p>
       <div class="reference-photos"><button type="button" data-photo aria-label="Ampliar foto do local"><img src="${esc(venuePhoto.url)}" alt="${esc(venuePhoto.alt || 'Ambiente do Rancho Sempre Viva')}" loading="lazy"></button></div>
       <p>Pedimos, com carinho, que você chegue às 14h para se acomodar sem correria e não perder a entrada da noiva. A celebração vai até as 20h30.</p>
       <div class="actions">
        <a class="button" href="${esc(c.map)}" target="_blank" rel="noopener">Abrir no Google Maps</a>
        <a class="button outline" href="https://waze.com/ul?q=${encodeURIComponent('Rancho Sempre Viva, ' + address)}&amp;navigate=yes" target="_blank" rel="noopener">Abrir no Waze</a>
        <button type="button" class="outline" id="calendar">Adicionar ao calendário</button>
       </div>
       <p class="note">Vale sair com folga e conferir o trajeto antes.</p>
      </article>
      <article class="reference-attire" id="traje">
       <p class="reference-kicker">Traje</p>
       <h2>${esc(c.dressTitle)}</h2>
       <p>${esc(c.dress)}</p>
       <p>A cerimônia será ao ar livre, em gramado. Recomendamos salto quadrado ou sapatos de salto baixo.</p>
       <p>Pedimos que o branco fique reservado à noiva.</p>
       <div class="palette">${c.colors.map(color => `<span class="swatch" style="background:${esc(color)}" title="${esc(color)}"></span>`).join('')}</div>
      </article>
     </div>
    </div>
   </section>
   <section class="rsvp" id="presenca">
    <div class="section-head"><p class="reference-kicker">Confirmação de presença</p><h2>Você vem?</h2><p>Sua presença é o presente mais importante para nós. Confirme até <time datetime="2027-03-10">10 de março de 2027</time>.</p></div>
    <div class="reference-rsvp">
     <p>O convite é individual.</p>
     <div class="actions"><button data-rsvp="yes">Sim, vou comparecer</button><button class="outline" data-rsvp="no">Infelizmente não</button></div>
     <p id="rsvpStatus" class="status" role="status"></p>
    </div>
   </section>
   <section class="gifts" id="presentes">
    <div class="reference-wrap">
     <div class="section-head"><p class="reference-kicker">Lista de presentes</p><h2>Com carinho</h2><p>Ter você com a gente nesse dia já é o nosso maior presente. Se quiser nos presentear, separamos algumas opções com muito carinho.</p></div>
     <div class="gift-grid reference-gift-categories">
      ${giftCategory('lua-de-mel', 'Nossa lua de mel', 'Ajude a gente a viver os primeiros dias de casados do jeito que sonhamos: um passeio, um jantar especial, um café com vista. Escolha o valor que quiser.', 'Contribuir com a lua de mel')}
      ${giftCategory(null, 'Um presente com a sua cara', 'Quer nos dar algo do seu jeito? Escolha o valor que fizer sentido para você.', 'Escolher valor')}
      ${otherGifts.length ? '<article class="gift"><h3>Para o nosso lar</h3><p>Alguns itens para começarmos a nossa casa. Qualquer gesto de carinho é muito bem-vindo.</p><a class="button" href="#presentes-do-lar">Ver presentes</a></article>' : ''}
     </div>
     ${otherGifts.length ? `<div class="gift-grid" id="presentes-do-lar">${otherGifts.map(({ gift, index }) => `
      <article class="gift">
       <div class="emoji">${gift.photo ? `<img src="${esc(gift.photo)}" alt="" loading="lazy">` : esc(gift.emoji)}</div>
       <h3>${esc(gift.name)}</h3>
       ${gift.description ? `<p class="gift-description">${esc(gift.description)}</p>` : ''}
       <div class="price">${gift.free ? 'Contribuir com o valor que quiser' : money(gift.value)}</div>
       ${gift.status === 'received' && !gift.free ? '<p class="gift-received">Já ganhamos este presente, obrigado!</p>' : `<button data-gift="${index}">Presentear</button>`}
      </article>`).join('')}</div>` : ''}
    </div>
   </section>
  </main>
  <footer>
   <img class="reference-flowers reference-flowers-left" src="/imagens/decoracao/referencia-flores.png" alt="">
   <img class="reference-flowers reference-flowers-right" src="/imagens/decoracao/referencia-flores.png" alt="">
   <div class="reference-footer-content">
    <img src="/imagens/decoracao/referencia-assinatura.png" alt="${esc(c.names)}">
    <p>Obrigado por fazer parte da nossa história!</p>
    <a href="/admin">Acesso dos noivos</a>
    <a class="note" href="https://www.casamentos.com.br/sitio-casamento/rancho-sempre-viva--e255565" target="_blank" rel="noopener">Fotografias do Rancho Sempre Viva</a>
   </div>
  </footer>
 </div>`;

 guestFeatures.mountRsvp(guest);
 document.querySelectorAll('[data-couple]').forEach(button => button.onclick = () => {
  const photo = couplePhotos[Number(button.dataset.couple)];
  modal(`<img src="${esc(photo.url)}" alt="${esc(photo.alt || 'Luisa e Gabriel juntos')}">`);
 });
 $('[data-photo]').onclick = () => {
  modal(`<img src="${esc(venuePhoto.url)}" alt="${esc(venuePhoto.alt || 'Ambiente do Rancho Sempre Viva')}">`);
 };
 document.querySelectorAll('[data-gift]').forEach(button => button.onclick = () => gift(Number(button.dataset.gift)));
 document.querySelectorAll('[data-rsvp]').forEach(button => button.onclick = () => rsvp(button.dataset.rsvp, button));
 $('#calendar').onclick = calendar;
 updateCountdown();
 setInterval(updateCountdown, 1000);
}
function updateCountdown() {
 const seconds = Math.max(0, Math.floor((new Date(config.date) - Date.now()) / 1000));
 const units = [['dias', Math.floor(seconds / 86400)], ['horas', Math.floor(seconds / 3600) % 24], ['minutos', Math.floor(seconds / 60) % 60]];
 const cells = values => values.map(([label, value]) => '<div><b>' + String(value).padStart(2, '0') + '</b><span>' + label + '</span></div>').join('');
 $('#countdown').innerHTML = cells(units);
}
function calendar() { const escapeIcs = s => s.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;'); const stamp = d => new Date(d).toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z'; const text = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Luisa Gabriel//Convite//PT-BR', 'BEGIN:VEVENT', 'UID:luisa-gabriel-20270410@convite', 'DTSTAMP:' + stamp(Date.now()), 'DTSTART:' + stamp(config.date), 'DTEND:' + stamp(new Date(config.date).getTime() + 6 * 3600000), 'SUMMARY:' + escapeIcs('Casamento ' + config.names), 'LOCATION:' + escapeIcs(config.venue), 'DESCRIPTION:' + escapeIcs(config.map), 'END:VEVENT', 'END:VCALENDAR'].join('\r\n'); const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'text/calendar;charset=utf-8' })); a.download = 'luisa-e-gabriel.ics'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000) }
function gift(i) { return guestFeatures.gift(i,config,guest,modal); }
async function rsvp(answer,button) { return guestFeatures.rsvp(answer,button,guest,modal); }

const musicButton = $('#music');
let musicPanel;

musicButton.onclick = () => {
 if (musicPanel) {
  musicPanel.remove();
  musicPanel = null;
  musicButton.setAttribute('aria-expanded', 'false');
  musicButton.setAttribute('aria-pressed', 'false');
  musicButton.setAttribute('aria-label', 'Ligar música ambiente');
  return;
 }

 const videoId = 'IQavyVVJmvo';
 musicPanel = document.createElement('section');
 musicPanel.id = 'music-player';
 musicPanel.setAttribute('aria-label', 'Música do convite');
 Object.assign(musicPanel.style, {
  position: 'fixed', right: '1rem', bottom: '5rem', zIndex: '1000',
  width: 'min(22rem, calc(100vw - 2rem))', padding: '0.5rem',
  boxSizing: 'border-box', background: '#fffaf2', color: '#393428',
  borderRadius: '0.75rem', boxShadow: '0 0.5rem 2rem #0003'
 });

 const player = document.createElement('iframe');
 player.title = 'Bondade de Deus — violino por Kalvert Richard';
 player.src = 'https://www.youtube-nocookie.com/embed/' + videoId + '?autoplay=1&playsinline=1';
 player.referrerPolicy = 'strict-origin-when-cross-origin';
 player.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
 player.allowFullscreen = true;
 Object.assign(player.style, {display: 'block', width: '100%', height: '200px', border: '0'});

 const fallback = document.createElement('a');
 fallback.href = 'https://www.youtube.com/watch?v=' + videoId;
 fallback.target = '_blank';
 fallback.rel = 'noopener noreferrer';
 fallback.textContent = 'Ouvir no YouTube';
 Object.assign(fallback.style, {display: 'block', padding: '0.35rem 0.25rem 0', fontSize: '0.85rem'});

 musicPanel.append(player, fallback);
 musicButton.before(musicPanel);
 musicButton.setAttribute('aria-expanded', 'true');
 musicButton.setAttribute('aria-pressed', 'true');
 musicButton.setAttribute('aria-label', 'Fechar player e parar a música');
};
musicButton.setAttribute('aria-controls', 'music-player');
musicButton.setAttribute('aria-expanded', 'false');
async function admin() { closeOpening(); $('#music').remove(); const panel = await import('/admin.js'); await panel.start(); }
const siteReady = boot();
if (!/^\/admin\/?$/.test(location.pathname) && !location.pathname.startsWith('/obrigado/')) {
 mountOpening(siteReady);
}
