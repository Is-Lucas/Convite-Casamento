const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
async function request(path,body){const r=await fetch('/api/'+path,body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{});const d=await r.json();if(!r.ok)throw Error(d.error||'Tente novamente.');return d}
export async function findGuest(){let slug='';try{slug=location.pathname.startsWith('/convite/')?decodeURIComponent(location.pathname.slice(9)):decodeURIComponent(location.hash.slice(1));}catch{}if(!slug||['local','historia','traje','presentes','presenca'].includes(slug))return null;try{return await request('guest/'+encodeURIComponent(slug))}catch{return null}}
const accompanistsLabel = 'Acompanhantes incluídos no convite: ';
export function mountRsvp(guest) {
 const status = $('#rsvpStatus');
 const actions = $('[data-rsvp="yes"]')?.closest('.actions');
 if (!status || !actions) return;
 if (!guest) {
  status.textContent = 'Use o link personalizado enviado pelos noivos para confirmar presença.';
  document.querySelectorAll('[data-rsvp]').forEach(button => button.disabled = true);
  return;
 }
 const fields = document.createElement('div');
 fields.className = 'rsvp-fields';
 fields.innerHTML = '<label>Nome completo<input id="rsvpName" readonly></label>' +
  (guest.seats > 1 ? '<label>Quantas pessoas irão? (até ' + guest.seats + ')<select id="rsvpPeople">' +
   Array.from({ length: guest.seats }, (_, i) => '<option value="' + (i + 1) + '">' + (i + 1) + (i ? ' pessoas' : ' pessoa') + '</option>').join('') +
   '</select></label><label>Nomes dos acompanhantes incluídos no convite<input id="rsvpCompanions" maxlength="450"></label>' : '') +
  '<label>Um recadinho para os noivos (opcional)<textarea id="rsvpNote" maxlength="1000" rows="3" placeholder="Escreva sua mensagem"></textarea></label>';
 actions.before(fields);
 $('#rsvpName').value = guest.name;
 const people = $('#rsvpPeople');
 const companions = $('#rsvpCompanions');
 if (people) {
  const updateCompanions = () => { companions.closest('label').hidden = Number(people.value) === 1; };
  people.value = String(guest.response?.people || 1);
  people.addEventListener('change', updateCompanions);
  updateCompanions();
 }
 if (guest.response) {
  const saved = guest.response.note || '';
  const [first, ...rest] = saved.split('\n');
  const hasCompanions = companions && first.startsWith(accompanistsLabel);
  if (hasCompanions) companions.value = first.slice(accompanistsLabel.length);
  $('#rsvpNote').value = hasCompanions ? rest.join('\n') : saved;
  showResponse(guest.response);
 }
}
function showResponse(response) {
 $('#rsvpStatus').textContent = response.answer === 'yes'
  ? 'Você confirmou presença para ' + response.people + (response.people === 1 ? ' pessoa.' : ' pessoas.') + ' Você pode alterar sua resposta.'
  : 'Você informou que não poderá ir. Você pode alterar sua resposta.';
}
export async function rsvp(answer, button, guest, modal) {
 if (!guest) return;
 button.disabled = true;
 try {
  const people = Number($('#rsvpPeople')?.value || 1);
  const companions = answer === 'yes' && people > 1 ? $('#rsvpCompanions')?.value.trim() : '';
  const message = $('#rsvpNote').value.trim();
  const note = companions ? accompanistsLabel + companions + (message ? '\n' + message : '') : message;
  const result = await request('rsvp', { slug: guest.slug, answer, people, note });
  guest.response = result;
  showResponse(result);
  modal('<h2>' + esc(guest.name) + '</h2><p>' + (answer === 'yes'
   ? 'Oba! Mal podemos esperar para celebrar com você.'
   : 'Que pena! Vamos sentir sua falta, mas obrigado pelo carinho de avisar.') + '</p>');
 } catch (error) {
  $('#rsvpStatus').textContent = error.message;
 } finally {
  button.disabled = false;
 }
}
async function openFixedGift(gift,guest,button,modal){
 const label=button.textContent;
 button.textContent='Abrindo Mercado Pago…';
 button.disabled=true;
 try{
  const result=await request('contributions',{giftId:gift.id,slug:guest?.slug,direct:true});
  const link=document.createElement('a');
  link.href=result.paymentUrl;
  link.click();
 }catch(error){
  modal('<h2>'+esc(gift.name)+'</h2><p role="alert">'+esc(error.message)+'</p>');
 }finally{
  button.textContent=label;
  button.disabled=false;
 }
}
export function gift(index,config,guest,modal){
 const gift=config.gifts[index];if(!gift)return;
 if(!gift.free&&gift.status==='received'){modal('<h2>Já ganhamos este presente, obrigado!</h2>');return}
 if(!gift.free)return openFixedGift(gift,guest,$('[data-gift="'+index+'"]'),modal);
 modal('<h2>'+esc(gift.name)+'</h2><p>'+esc(gift.description||'')+'</p><form id="contributeForm">'+(!guest?'<label>Seu nome<input id="giverName" required maxlength="120" autocomplete="name"></label>':'<p>Com carinho, '+esc(guest.name)+'.</p>')+'<label>Quanto deseja contribuir? (R$)<input id="giftAmount" type="number" min="1" max="1000000" step="0.01" required inputmode="decimal"></label><button type="submit">Ir para o Mercado Pago ↗</button><p id="giftStatus" role="status"></p></form><p class="note">Pix e cartão são escolhidos no Mercado Pago. O recebimento será conferido pelos noivos.</p>');
 $('#contributeForm').onsubmit=async e=>{e.preventDefault();const button=e.target.querySelector('button');button.disabled=true;try{const result=await request('contributions',{giftId:gift.id,slug:guest?.slug,name:$('#giverName')?.value,amount:Number($('#giftAmount').value)});
 const link=document.createElement('a');link.href=result.paymentUrl;link.target='_blank';link.rel='noopener';link.className='button';link.textContent='Abrir pagamento no Mercado Pago ↗';
 const container=document.createElement('div');
 container.innerHTML=result.test?'<p>Checkout de teste. Use uma conta compradora de teste do Mercado Pago.</p>':'<p>'+esc(guest?.name||$('#giverName')?.value)+', obrigado pelo carinho!</p><p>Após pagar, volte a esta aba para ver a mensagem dos noivos.</p>';
 if(!result.fixedAmount){const note=document.createElement('p');note.textContent='No Mercado Pago, informe o mesmo valor escolhido aqui.';container.append(note)}
 container.append(link);
 if(!result.test){const back=document.createElement('a');back.href=result.returnUrl;back.className='button outline';back.textContent='Voltei do pagamento';back.style.marginTop='14px';container.append(back)}
 e.target.replaceWith(container);link.click();
 }catch(error){$('#giftStatus').textContent=error.message;button.disabled=false}};
}
export async function showThanks(modal){if(!location.pathname.startsWith('/obrigado/'))return;const token=location.pathname.slice(10);try{const row=await request('thanks/'+encodeURIComponent(token));if(!row)return;modal('<h2>'+esc(row.guest_name)+',<br><em>obrigado por tanto carinho!</em></h2><p>Muito obrigado! Cada presente vai fazer parte da nossa história, e você também.</p><p>'+(row.status==='approved'?'Os noivos confirmaram o recebimento do seu presente.':row.status==='cancelled'?'Este registro foi cancelado pelos noivos.':'Seu registro está aguardando conferência dos noivos. Voltar a esta página não confirma o pagamento.')+'</p>');}catch{}}

export async function applyLogoVariants(){
 const images=[...document.querySelectorAll('.brand-crest,.seal-crest')];images.forEach(img=>{img.onerror=()=>{img.style.visibility='hidden'}});
 try{const identity=await request('identity');const logo=identity.black||identity.green;if(logo)images.forEach(img=>{img.onload=()=>{img.style.visibility='visible'};img.src=logo});else images.forEach(img=>img.style.visibility='hidden')}catch{}
}
