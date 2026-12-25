/* ── ajustes para o Lucas ── */
const CONFIG = window.siteConfig || { data: '2027-04-10T14:30:00-03:00' };

(() => {
const $ = s => document.querySelector(s);
const root = document.documentElement;
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ═════════ ABERTURA ═════════ */
const ab = $('#abertura');
const env = $('#env'), flap = $('#flap'), letter = $('#letter');
const shadeOut = $('#shadeOut'), shadeIn = $('#shadeIn'), fshadow = $('#fshadow');
const intro = $('#intro'), hint = $('#hint'), final = $('#final'), card = $('#card'), actions = $('#actions'), skip = $('#skip');
const wait = ms => new Promise(r => setTimeout(r, ms));
const anim = (el, kf, o) => el.animate(kf, Object.assign({ fill: 'forwards' }, o));
let state = 'idle';

function size() {
  if (state !== 'idle') return;
  const vw = innerWidth, vh = innerHeight;
  const ew = Math.max(240, Math.min(vw * 0.86, 560, (vh - 270) * 22 / 16, (vh - 48) / 2 * 22 / 16));
  root.style.setProperty('--ew', ew + 'px');
  const u = (256 * 220 / ew).toFixed(2), pat = document.getElementById('paper');
  pat.setAttribute('width', u); pat.setAttribute('height', u);
  pat.firstElementChild.setAttribute('width', u); pat.firstElementChild.setAttribute('height', u);
}
addEventListener('resize', size);

function arrive() {
  if (reduce) return;
  anim(env, [{ opacity: 0, transform: 'translateY(18px)' }, { opacity: 1, transform: 'none' }], { duration: 1100, easing: 'cubic-bezier(.2,.7,.2,1)', fill: 'none' });
  [intro, hint].forEach((e, i) => anim(e, [{ opacity: 0 }, { opacity: getComputedStyle(e).opacity }], { duration: 1200, delay: 250 + i * 500, fill: 'backwards' }));
}

async function open() {
  if (state !== 'idle') return;
  if (reduce) return showFinal(false);
  state = 'opening';
  const r = env.getBoundingClientRect(), EH = r.height;
  const shift = (innerHeight - 1.97 * EH) / 2 + 0.97 * EH - r.top;
  [intro, hint, skip].forEach(e => anim(e, [{ opacity: getComputedStyle(e).opacity }, { opacity: 0 }], { duration: 500 }));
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
  const stage = $('#stage');
  if (fly) {
    const from = letter.getBoundingClientRect(), to = card.getBoundingClientRect();
    const c = document.createElement('img'); c.src = card.src; c.className = 'ab-fly'; c.alt = '';
    Object.assign(c.style, { left: from.left + 'px', top: from.top + 'px', width: from.width + 'px', height: from.height + 'px' });
    document.body.appendChild(c); letter.style.visibility = 'hidden';
    const cur = getComputedStyle(env).transform;
    anim(env, [{ transform: cur, opacity: 1 }, { transform: cur + ' translateY(60vh) rotate(-4deg)', opacity: 0 }], { duration: 1300, easing: 'cubic-bezier(.5,0,.75,.4)' });
    const s = to.width / from.width, dx = to.left - from.left, dy = to.top - from.top;
    await c.animate([
      { transform: 'none' },
      { transform: `translate(${dx * .55}px,${dy * .45 - 10}px) scale(${1 + (s - 1) * .55}) rotate(-.8deg)`, offset: .55 },
      { transform: `translate(${dx}px,${dy}px) scale(${s})` }
    ], { duration: 1400, easing: 'cubic-bezier(.35,0,.2,1)', fill: 'forwards' }).finished;
    card.style.visibility = ''; c.remove();
  } else {
    anim(stage, [{ opacity: 1 }, { opacity: 0 }], { duration: 450 });
    anim(skip, [{ opacity: .55 }, { opacity: 0 }], { duration: 300 });
    card.style.visibility = '';
    anim(card, [{ opacity: 0 }, { opacity: 1 }], { duration: 700, easing: 'ease-out' });
  }
  stage.style.visibility = 'hidden';
  skip.style.visibility = 'hidden';
  anim(actions, [{ opacity: 0 }, { opacity: 1 }], { duration: 800, delay: fly ? 150 : 450, easing: 'ease-out' });
  $('#entrar').focus({ preventScroll: true });
}

function reset() {
  ab.getAnimations({ subtree: true }).forEach(a => a.cancel());
  flap.style.zIndex = ''; letter.style.visibility = ''; card.style.visibility = '';
  final.hidden = true;
  $('#stage').style.visibility = ''; skip.style.visibility = '';
  document.querySelectorAll('.ab-fly').forEach(e => e.remove());
  state = 'idle'; size();
}

function showOpening(autoOpen) {
  ab.hidden = false; ab.style.opacity = 1;
  root.classList.add('locked');
  reset(); arrive();
  if (autoOpen) setTimeout(open, 1300);
}

/* sai do convite e entra no site, com o convite se apagando devagar */
async function enterSite(e) {
  if (e) e.preventDefault();
  scrollTo(0, 0);
  root.classList.remove('locked');
  if (!reduce) await ab.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 900, easing: 'cubic-bezier(.4,0,.2,1)' }).finished;
  ab.hidden = true;
  try { sessionStorage.setItem('convite-visto', '1'); } catch (_) {}
  heroIn();
}

env.addEventListener('click', open);
env.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } });
skip.addEventListener('click', () => { if (state === 'idle') showFinal(false); });
$('#again').addEventListener('click', () => { reset(); arrive(); setTimeout(open, 1300); });
$('#entrar').addEventListener('click', enterSite);
$('#rever').addEventListener('click', () => showOpening(true));

/* quem chega por um link direto (#presentes, por exemplo) ou já viu o convite nesta visita entra direto */
let visto = false; try { visto = sessionStorage.getItem('convite-visto') === '1'; } catch (_) {}
if (location.hash && location.hash.length > 1 || visto) { ab.hidden = true; }
else { root.classList.add('locked'); size(); arrive(); }

/* ═════════ SITE ═════════ */
function heroIn() {
  if (reduce) return;
  document.querySelectorAll('.hero .flor').forEach((f, i) => f.animate([{ opacity: 0, transform: (getComputedStyle(f).transform === 'none' ? '' : getComputedStyle(f).transform) + ' translateY(30px)' }, { opacity: 1 }], { duration: 1600, delay: 100 + i * 90, easing: 'cubic-bezier(.2,.7,.2,1)', fill: 'backwards' }));
  document.querySelectorAll('.hero-txt > *').forEach((el, i) => el.animate([{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }], { duration: 1200, delay: 300 + i * 110, easing: 'cubic-bezier(.2,.7,.2,1)', fill: 'backwards' }));
}

/* barra do topo aparece depois do início */
const topo = $('#topo');
const onScroll = () => topo.classList.toggle('on', scrollY > innerHeight * 0.6 || topo.classList.contains('aberto'));
addEventListener('scroll', onScroll, { passive: true }); onScroll();
const menuBtn = $('#menuBtn');
function setMenuOpen(open, returnFocus = false) {
  topo.classList.toggle('aberto', open);
  menuBtn.setAttribute('aria-expanded', String(open));
  menuBtn.setAttribute('aria-label', open ? 'Fechar menu' : 'Abrir menu');
  menuBtn.textContent = open ? 'Fechar' : 'Menu';
  root.classList.toggle('locked', open);
  onScroll();
  if (open) requestAnimationFrame(() => document.querySelector('.menu a')?.focus({ preventScroll: true }));
  else if (returnFocus) menuBtn.focus({ preventScroll: true });
}
menuBtn.setAttribute('aria-label', 'Abrir menu');
menuBtn.addEventListener('click', () => setMenuOpen(!topo.classList.contains('aberto')));
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && topo.classList.contains('aberto')) setMenuOpen(false, true);
});
document.querySelectorAll('.menu a').forEach(a => a.addEventListener('click', () => {
  if (!topo.classList.contains('aberto')) return;
  setMenuOpen(false);
}));

/* contagem regressiva */
const alvo = new Date(CONFIG.data).getTime();
const pad = (n, l = 2) => String(n).padStart(l, '0');
function tick() {
  let s = Math.max(0, Math.floor((alvo - Date.now()) / 1000));
  const d = Math.floor(s / 86400); s -= d * 86400;
  const h = Math.floor(s / 3600); s -= h * 3600;
  $('#cd-d').textContent = d; $('#cd-h').textContent = pad(h); $('#cd-m').textContent = pad(Math.floor(s / 60));
}
tick(); setInterval(tick, 15000);

/* entrada suave das seções */
if ('IntersectionObserver' in window && !reduce) {
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('vis'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' });
  document.querySelectorAll('.reveal').forEach(el => io.observe(el));
} else document.querySelectorAll('.reveal').forEach(el => el.classList.add('vis'));

/* galeria */
const G=[...document.querySelectorAll('.galeria .g img')];
const luz=$('#luz'),luzImg=$('#luzImg');let atual=0;
function abrirLuz(i){atual=(i+G.length)%G.length;luzImg.src=G[atual].src;luzImg.alt=G[atual].alt;if(!luz.open)luz.showModal();}
G.forEach((im,i)=>im.parentNode.addEventListener('click',()=>abrirLuz(i)));
$('#luzFechar').addEventListener('click',()=>luz.close());
$('#luzAnt').addEventListener('click',()=>abrirLuz(atual-1));
$('#luzProx').addEventListener('click',()=>abrirLuz(atual+1));
luz.addEventListener('click',e=>{if(e.target===luz)luz.close();});
luz.addEventListener('keydown',e=>{if(e.key==='ArrowLeft')abrirLuz(atual-1);if(e.key==='ArrowRight')abrirLuz(atual+1);});

/* o nosso número 7 */
const SETE = [
  ['Os avós', 'O avô da Luisa é 7 anos mais velho que a avó.'],
  ['Os pais', 'A mãe da Luisa é 7 anos mais velha que o pai.'],
  ['Nós dois', 'O Gabriel é 7 anos mais velho que a Luisa.'],
  ['As cartas', 'No pedido de namoro, Gabriel escreveu 7 cartas para Luisa, uma para cada mês que passaram juntos antes de namorar.'],
  ['A criação', 'Cada carta remetia a um dos 7 dias da criação do mundo, como em Gênesis.'],
  ['As mães', 'As nossas mães se formaram na mesma faculdade e trabalharam na mesma área.'],
  ['As avós', 'As nossas avós por parte de mãe fazem aniversário no mesmo dia e têm a mesma idade. Loucura, né?']
];
$('#cards7').innerHTML = SETE.map(([t, txt], i) => `<li><button type="button" aria-pressed="false" aria-label="Coincidência ${i + 1}: ${t}. Toque para ler">
  <span class="lado frente" aria-hidden="true"><b>${i + 1}</b><span>${t}</span></span>
  <span class="lado verso"><i>${i + 1} de 7</i><p>${txt}</p></span></button></li>`).join('');
document.querySelectorAll('#cards7 button').forEach(b => b.addEventListener('click', () => {
  const v = b.classList.toggle('virado'); b.setAttribute('aria-pressed', v);
}));

/* quiz dos noivos */
const QUIZ = [
  ['Onde foi o primeiro encontro?', ['Numa pizzaria', 'Numa sorveteria, tomando gelato', 'No cinema'], 1],
  ['Quanto tempo durou aquela primeira conversa?', ['Uma hora', 'Quatro horas', 'Vinte minutos'], 1],
  ['Quem é o engraçadinho do casal?', ['O Gabriel', 'A Luisa', 'Os dois, empatados'], 1],
  ['Como eles se chamam um ao outro?', ['Amor', 'Vida', 'Bem'], 2],
  ['Quantas cartas ele entregou no pedido de namoro?', ['3', '7', '12'], 1]
];
const qb = $('#quizBox'); let q = 0, pontos = 0;
function pergunta() {
  const [p, ops] = QUIZ[q];
  qb.innerHTML = `<p class="passo">Pergunta ${q + 1} de ${QUIZ.length}</p><h3>${p}</h3><div class="ops">${ops.map((o, i) => `<button type="button" data-i="${i}">${o}</button>`).join('')}</div><p class="nota"></p>`;
  qb.querySelectorAll('.ops button').forEach(b => b.addEventListener('click', () => responder(+b.dataset.i)));
}
function responder(i) {
  const certo = QUIZ[q][2], bs = qb.querySelectorAll('.ops button');
  bs.forEach((b, k) => { b.disabled = true; if (k === certo) b.classList.add('certo'); else if (k === i) b.classList.add('errado'); });
  if (i === certo) pontos++;
  qb.querySelector('.nota').textContent = i === certo ? 'Acertou!' : 'Quase!';
  setTimeout(() => { q++; q < QUIZ.length ? pergunta() : fim(); }, 1300);
}
function fim() {
  const t = pontos === 5 ? ['Gabaritou!', 'Você conhece a gente de verdade.'] : pontos >= 3 ? ['Quase lá!', 'Mais um gelato com a gente e você chega lá.'] : ['Precisamos conversar mais!', 'Até o dia 10 você aprende tudo.'];
  qb.innerHTML = `<div class="fim"><b>${pontos}/5</b><h3>${t[0]}</h3><p class="nota">${t[1]}</p><button class="btn claro caps" type="button" id="quizDe">Jogar de novo</button></div>`;
  $('#quizDe').addEventListener('click', () => { q = 0; pontos = 0; pergunta(); });
}
pergunta();

/* presentes conectados ao painel */
document.querySelectorAll('.presente').forEach((a, i) => a.addEventListener('click', e => { e.preventDefault(); window.siteGift?.(i); }));
})();
