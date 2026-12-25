const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = n => Number(n).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
async function request(path, body) { const r = await fetch('/api/' + path, body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {}); const d = await r.json(); if (!r.ok) throw Error(d.error || 'Tente novamente.'); return d }
export async function findGuest() { let slug = ''; try { slug = location.pathname.startsWith('/convite/') ? decodeURIComponent(location.pathname.slice(9)) : decodeURIComponent(location.hash.slice(1)); } catch { } if (!slug || ['local', 'historia', 'traje', 'presentes', 'presenca'].includes(slug)) return null; try { return await request('guest/' + encodeURIComponent(slug)) } catch { return null } }
export function mountRsvp(guest) {
    const status = $('#rsvpStatus'), actions = $('[data-rsvp="yes"]')?.closest('.actions'); if (!status || !actions) return;
    if (!guest) { status.textContent = 'Use o link personalizado enviado pelos noivos para confirmar presença.'; document.querySelectorAll('[data-rsvp]').forEach(b => b.disabled = true); return; }
    const input = document.createElement('div'); input.className = 'rsvp-fields'; input.innerHTML = '<label>Quantas pessoas irão? (até ' + guest.seats + ')<select id="rsvpPeople">' + Array.from({ length: guest.seats }, (_, i) => '<option value="' + (i + 1) + '">' + (i + 1) + (i === 0 ? ' pessoa' : ' pessoas') + '</option>').join('') + '</select></label><label>Observação (opcional)<textarea id="rsvpNote" maxlength="1500" rows="3" placeholder="Restrições alimentares ou uma mensagem para os noivos"></textarea></label>'; actions.before(input);
    if (guest.response) { $('#rsvpPeople').value = String(guest.response.people || 1); $('#rsvpNote').value = guest.response.note || ''; showResponse(guest.response); }
}
function showResponse(response) { $('#rsvpStatus').textContent = response.answer === 'yes' ? 'Você confirmou presença para ' + response.people + (response.people === 1 ? ' pessoa.' : ' pessoas.') + ' Você pode alterar sua resposta.' : 'Você informou que não poderá ir. Você pode alterar sua resposta.'; }
export async function rsvp(answer, button, guest, modal) { if (!guest) return; button.disabled = true; try { const result = await request('rsvp', { slug: guest.slug, answer, people: Number($('#rsvpPeople').value), note: $('#rsvpNote').value }); guest.response = result; showResponse(result); modal('<h2>' + esc(guest.name) + ',<br><em>' + (answer === 'yes' ? 'seu lugar está confirmado!' : 'obrigado por avisar.') + '</em></h2><p>' + (answer === 'yes' ? 'Esperamos você' + (result.people > 1 ? ' e sua companhia' : '') + '! Presença registrada para ' + result.people + (result.people === 1 ? ' pessoa.' : ' pessoas.') : 'Recebemos sua resposta com carinho.') + '</p>'); } catch (e) { $('#rsvpStatus').textContent = e.message; } finally { button.disabled = false } }
export function gift(index, config, guest, modal) {
    const gift = config.gifts[index]; if (!gift) return;
    if (!gift.free && gift.status === 'received') { modal('<h2>Já ganhamos este presente, obrigado!</h2>'); return }
    modal('<h2>' + esc(gift.name) + '</h2><p>' + esc(gift.description || '') + '</p><form id="contributeForm">' + (!guest ? '<label>Seu nome<input id="giverName" required maxlength="120" autocomplete="name"></label>' : '<p>Com carinho, ' + esc(guest.name) + '.</p>') + (gift.free ? '<label>Quanto deseja contribuir? (R$)<input id="giftAmount" type="number" min="1" max="1000000" step="0.01" required inputmode="decimal"></label>' : '<p>' + money(gift.value) + '</p>') + '<button type="submit">Ir para o Mercado Pago ↗</button><p id="giftStatus" role="status"></p></form><p class="note">Pix e cartão são escolhidos no Mercado Pago. O recebimento será conferido pelos noivos.</p>');
    $('#contributeForm').onsubmit = async e => {
        e.preventDefault(); const button = e.target.querySelector('button'); button.disabled = true; try {
            const result = await request('contributions', { giftId: gift.id, slug: guest?.slug, name: $('#giverName')?.value, amount: gift.free ? Number($('#giftAmount').value) : gift.value });
            const link = document.createElement('a'); link.href = result.paymentUrl; link.target = '_blank'; link.rel = 'noopener'; link.className = 'button'; link.textContent = 'Abrir pagamento no Mercado Pago ↗';
            const container = document.createElement('div'); container.innerHTML = '<p>' + esc(guest?.name || $('#giverName')?.value) + ', obrigado pelo carinho!</p><p>Após pagar, volte a esta aba para ver a mensagem dos noivos.</p>'; if (gift.free) { const note = document.createElement('p'); note.textContent = 'No Mercado Pago, informe o mesmo valor escolhido aqui.'; container.append(note) } container.append(link); const back = document.createElement('a'); back.href = result.returnUrl; back.className = 'button outline'; back.textContent = 'Voltei do pagamento'; back.style.marginTop = '14px'; container.append(back); e.target.replaceWith(container); link.click();
        } catch (error) { $('#giftStatus').textContent = error.message; button.disabled = false }
    };
}
export async function showThanks(modal) { if (!location.pathname.startsWith('/obrigado/')) return; const token = location.pathname.slice(10); try { const row = await request('thanks/' + encodeURIComponent(token)); if (!row) return; modal('<h2>' + esc(row.guest_name) + ',<br><em>obrigado por tanto carinho!</em></h2><p>Seu gesto faz parte da nossa história.</p><p>' + (row.status === 'approved' ? 'Os noivos confirmaram o recebimento do seu presente.' : row.status === 'cancelled' ? 'Este registro foi cancelado pelos noivos.' : 'Seu registro está aguardando conferência dos noivos. Voltar a esta página não confirma o pagamento.') + '</p>'); } catch { } }

export function fitGuestName() {
    const letter = document.querySelector('#intro .letter'), name = letter?.querySelector('.guest'); if (!name) return;
    const fit = () => { name.style.fontSize = ''; letter.style.gap = ''; let size = parseFloat(getComputedStyle(name).fontSize); const fits = () => { const bounds = letter.getBoundingClientRect(); return [...letter.children].every(child => { const r = child.getBoundingClientRect(); return r.top >= bounds.top + 2 && r.bottom <= bounds.bottom - 2 && r.width <= bounds.width }) }; if (!fits()) letter.style.gap = '8px'; while (size > 16 && !fits()) { size -= 1; name.style.fontSize = size + 'px' } };
    const observer = new ResizeObserver(fit); observer.observe(letter); document.fonts.ready.then(fit); fit();
}

export async function applyLogoVariants() {
    const images = [...document.querySelectorAll('.brand-crest,.seal-crest')]; images.forEach(img => { img.onerror = () => { img.style.visibility = 'hidden' } });
    try { const identity = await request('identity'); const logo = identity.black || identity.green; if (logo) images.forEach(img => { img.onload = () => { img.style.visibility = 'visible' }; img.src = logo }); else images.forEach(img => img.style.visibility = 'hidden') } catch { }
}
