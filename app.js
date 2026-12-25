const $ = selector => document.querySelector(selector);
const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));

async function getConfig() {
    const response = await fetch('/api/config');
    const config = await response.json();
    if (!response.ok) throw new Error(config.error || 'Não foi possível carregar o convite.');
    return config;
}

function ensureModal() {
    if ($('#modal')) return;
    document.body.insertAdjacentHTML('beforeend', '<dialog id="modal"><button class="close" aria-label="Fechar">×</button><div id="modalBody"></div></dialog>');
}

function openModal(html) {
    ensureModal();
    $('#modalBody').innerHTML = html;
    $('#modal').showModal();
}

function setImage(selector, src, alt) {
    const image = $(selector);
    if (!image || !src) return;
    image.src = src;
    if (alt) image.alt = alt;
}

function formatDate(value) {
    const date = new Date(value);
    return {
        short: date.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'America/Sao_Paulo' }).replaceAll('/', ' . '),
        long: date.toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: 'numeric', timeZone: 'America/Sao_Paulo' }),
        day: date.toLocaleDateString('pt-BR', { weekday: 'long', timeZone: 'America/Sao_Paulo' }),
        time: date.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' })
    };
}

function applyConfig(config) {
    const date = formatDate(config.date);
    document.title = config.names + ' · ' + date.short.replaceAll(' . ', ' . ');
    document.querySelectorAll('.data').forEach(element => element.textContent = date.short);
    const introDate = $('#intro .date');
    if (introDate) introDate.textContent = date.short;
    const eventLabel = $('#dia .cab .caps');
    if (eventLabel) eventLabel.textContent = date.day + ', ' + date.long;
    const eventDetails = $('#dia .cab p');
    if (eventDetails) eventDetails.textContent = 'A cerimônia começa pontualmente às ' + date.time + '. Chegue com um pouco de antecedência para se acomodar e aproveitar cada momento.';
    document.querySelectorAll('.onde span').forEach((element, index) => {
        if (index === 0) element.textContent = date.day.charAt(0).toUpperCase() + date.day.slice(1) + ' · ' + date.time;
        if (index === 2) element.textContent = config.venue;
    });
    document.querySelectorAll('.marca span').forEach(element => element.textContent = date.short.replaceAll(' . 20', ' . '));
    document.querySelectorAll('.rodape .caps').forEach(element => { if (element.textContent.includes('Rancho Sempre Viva')) element.textContent = config.venue + ' · Embu-Guaçu'; });

    if (config.names) {
        document.querySelectorAll('.intro img, #inicio h1 img, .rodape .ass').forEach(image => image.alt = config.names);
    }
    if (config.story) {
        const story = $('#historia .intro');
        story.textContent = config.story;
        story.style.whiteSpace = 'pre-line';
    }
    if (config.dressTitle) $('#dia .traje h3').textContent = config.dressTitle;
    if (config.dress) {
        const paragraphs = $('#dia .traje').querySelectorAll('p');
        if (paragraphs.length) paragraphs[0].textContent = config.dress;
    }
    const venueHeading = $('#rancho .cab h2');
    if (venueHeading) venueHeading.textContent = config.venue;
    if (config.map) document.querySelectorAll('#rancho .botoes a').forEach(link => { if (link.textContent.includes('Google Maps')) link.href = config.map; });

    setImage('.marca img', config.brandLogo);
    setImage('#inicio .mono', config.brandLogo);
    setImage('.rodape .mono', config.brandLogo);
    setImage('#inicio h1 img', config.brandSignature);
    setImage('.rodape .ass', config.brandSignature);
    setImage('#intro img', config.brandSignature);
    setImage('#card', config.cardPhoto);
    setImage('#inicio .capa img', config.heroPhoto, 'Luisa e Gabriel juntos');

    (config.couplePhotos || []).forEach((photo, index) => setImage('.momento:nth-child(' + (index + 1) + ') .foto img', photo.url, photo.alt));
    const storyLine = $('#historia .linha');
    if (storyLine && (config.couplePhotos || []).length > 4) {
        let gallery = $('#historia .galeria');
        if (!gallery) { gallery = document.createElement('div'); gallery.className = 'galeria'; storyLine.after(gallery); }
        gallery.innerHTML = config.couplePhotos.slice(4).map(photo => '<button class="g" type="button"><img src="' + esc(photo.url) + '" alt="' + esc(photo.alt || 'Luisa e Gabriel juntos') + '"></button>').join('');
    }
    if (config.photos?.length) {
        setImage('#rancho .foto-local', config.photos[0].url, config.photos[0].alt);
        const figure = $('#rancho .local');
        let gallery = $('#rancho .galeria');
        if (!gallery) { gallery = document.createElement('div'); gallery.className = 'galeria'; figure.after(gallery); }
        gallery.innerHTML = config.photos.slice(1).map(photo => '<button class="g" type="button"><img src="' + esc(photo.url) + '" alt="' + esc(photo.alt || 'Rancho Sempre Viva') + '"></button>').join('');
        if (config.photos[2]) setImage('.versiculo img', config.photos[2].url, config.photos[2].alt);
    }

    const gifts = $('#presentes .presentes');
    if (gifts) gifts.innerHTML = config.gifts.map((gift, index) => '<div class="reveal"><span class="caps" style="color:var(--verde)">' + esc(gift.emoji || 'Com carinho') + '</span><h3>' + esc(gift.name) + '</h3><p>' + esc(gift.description || (gift.free ? 'Escolha o valor que quiser.' : 'Um presente para celebrar este novo capítulo.')) + '</p><a class="btn caps presente" href="#presentes" data-gift-index="' + index + '">' + (gift.status === 'received' && !gift.free ? 'Já ganhamos, obrigado!' : 'Presentear') + '</a></div>').join('');
    window.siteConfig = { data: config.date };
    window.siteGift = async index => {
        const features = await import('/guest-features.js');
        features.gift(index, config, null, openModal);
    };
}

async function adminPage() {
    document.head.querySelectorAll('link[rel="stylesheet"]').forEach(link => link.remove());
    const styles = document.createElement('link'); styles.rel = 'stylesheet'; styles.href = '/styles.css'; document.head.append(styles);
    document.body.className = '';
    document.body.innerHTML = '<div id="app"></div><dialog id="modal"><button class="close" aria-label="Fechar">×</button><div id="modalBody"></div></dialog>';
    $('#modal .close').onclick = () => $('#modal').close();
    const panel = await import('/admin.js');
    await panel.start();
}

async function boot() {
    try {
        if (/^\/admin\/?$/.test(location.pathname)) { await adminPage(); return; }
        const config = await getConfig();
        applyConfig(config);
        const modal = $('#modal');
        if (modal) $('.close').onclick = () => modal.close();
        if (location.pathname.startsWith('/obrigado/')) {
            document.querySelector('#abertura')?.remove();
            const features = await import('/guest-features.js');
            await features.showThanks(openModal);
            return;
        }
        const script = document.createElement('script');
        script.src = '/wedding.js';
        document.body.append(script);
    } catch (error) {
        document.body.innerHTML = '<main style="padding:40px;font:18px sans-serif"><h1>Não foi possível abrir o convite</h1><p>' + esc(error.message) + '</p><a href="/">Tentar novamente</a></main>';
    }
}

boot();
