const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=n=>Number(n).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
let state,tab='summary',dirty=false,filter='all',search='';
async function api(path,body,method){const r=await fetch('/api/'+path,{method:method||(body?'POST':'GET'),...(body?{headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})});const d=await r.json();if(!r.ok)throw Error(d.error||'Não foi possível concluir.');return d}
function modal(html){$('#modalBody').innerHTML=html;$('#modal').showModal()}
function message(text){$('#panelStatus').textContent=text}
const field=(name,label,value='',type='text',extra='')=>'<label>'+label+'<input name="'+name+'" type="'+type+'" value="'+esc(value)+'" '+extra+'></label>';
const phoneHint='Informe de 8 a 15 dígitos, incluindo o código do país e o DDD.';
function phoneDigits(value){
 if(!/^\+?[0-9 ()-]*$/.test(value.trim()))throw Error('O telefone não pode conter letras ou outros símbolos.');
 return value.replace(/\D/g,'');
}
function validPhone(value){
 const digits=phoneDigits(value);
 if(value.trim()&&!/^\d{8,15}$/.test(digits))throw Error(phoneHint);
 return digits;
}
function bindPhone(input,onChange,onError){
 let previous=input.value;
 input.oninput=()=>{
  const raw=input.value;
  try{
   const digits=phoneDigits(raw);
   if(digits.length>15)throw Error(phoneHint);
   if(raw!==digits){
    const cursor=raw.slice(0,input.selectionStart).replace(/\D/g,'').length;
    input.value=digits;
    input.setSelectionRange(cursor,cursor);
   }
   previous=digits;
   onChange(digits);
  }catch(error){
   input.value=previous;
   onError(error.message);
  }
 };
}
async function refresh(){const next=await api('admin');if(dirty)next.config=state.config;state=next;render()}
async function action(fn){try{await fn()}catch(e){message(e.message)}}
let canCreateAccount=false;
export async function start(){
 const auth=await api('auth/status');
 canCreateAccount=auth.canCreateAccount;
 if(!auth.authenticated){login(auth.setupRequired);return}
 state=await api('admin');
 render();
}
function login(setup){$('#app').innerHTML='<main class="admin"><a href="/">← Voltar ao convite</a><h1 style="font-size:52px">O nosso <em>cantinho.</em></h1><h3>'+(setup?'Primeiro acesso dos noivos':'Entrar no painel')+'</h3><form id="loginForm">'+(setup?field('setupKey','Código de configuração','','password','required autocomplete="off"'):'')+field('username','Usuário','','text','required autocomplete="username"')+field('password',setup?'Crie uma senha (mínimo 12 caracteres)':'Senha','','password','required minlength="12" maxlength="200" autocomplete="'+(setup?'new-password':'current-password')+'"')+'<button>'+(setup?'Criar acesso':'Entrar')+'</button><p id="panelStatus" role="status"></p></form>'+(setup?'<p>O código de configuração fica na variável SETUP_KEY da hospedagem. Na prévia local, consulte data/setup-key.txt.</p>':'')+'</main>';$('#loginForm').onsubmit=async e=>{e.preventDefault();const b=e.target.querySelector('button');b.disabled=true;await action(async()=>{await api('auth/'+(setup?'setup':'login'),Object.fromEntries(new FormData(e.target)));await start()});b.disabled=false}}
function render(){
 const tabs=[['summary','Visão geral'],['photos','Fotos do site'],['gifts','Presentes'],['content','Convite']];
 const views={summary,photos,gifts,content};
 $('#app').innerHTML=`<main class="admin wedding-panel">
  <header class="panel-header">
   <div class="panel-brand"><img src="/imagens/casal/logoBranca.png" alt=""><div><span>Painel do casamento</span><h1>${esc(state.config.names)}</h1></div></div>
   <div class="panel-header-actions"><a href="/">Ver convite ↗</a>${canCreateAccount?'<button id="createAnother" class="outline">Criar outro acesso</button>':''}<button id="logout" class="outline">Sair</button></div>
  </header>
  <div class="panel-layout">
   <div class="admin-tabs" role="navigation" aria-label="Menu do painel">${tabs.map(([key,label])=>`<button data-tab="${key}" type="button" ${tab===key?'aria-current="page"':''}>${label}</button>`).join('')}</div>
   <div class="panel-workspace">
    <p id="panelStatus" role="status">${dirty?'Há alterações aguardando publicação.':''}</p>
    <div id="panelBody">${tab==='gifts'?checkoutCard():''}${views[tab]()}</div>
    <div id="savebar" class="savebar" ${!dirty&&tab!=='gifts'&&tab!=='content'&&tab!=='photos'?'hidden':''}><button id="saveConfig">Publicar alterações</button></div>
   </div>
  </div>
 </main>`;
 document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{tab=b.dataset.tab;render();$(`[data-tab="${tab}"]`).focus()});$('#logout').onclick=()=>action(async()=>{if(dirty&&!confirm('Sair e descartar as alterações não salvas?'))return;await api('auth/logout',{});dirty=false;await start()});$('#saveConfig').onclick=()=>action(async()=>{await api('admin',{config:state.config});dirty=false;await refresh();message('Alterações publicadas no convite.')});
 if(tab==='photos')bindPhotos();if(tab==='gifts')bindGifts();if(tab==='content')bindContent();if(tab==='summary')$('#refreshPanel').onclick=()=>action(refresh);
 if(tab==='gifts')$('#checkoutSettings').onclick=checkoutEditor;
 if(canCreateAccount)$('#createAnother').onclick=accountEditor;
}
function accountEditor(){
 modal('<h2>Criar outro acesso</h2><p>A nova conta terá acesso administrativo ao painel.</p><form id="accountForm">'+field('username','Usuário','','text','required maxlength="100" autocomplete="off"')+field('password','Senha','','password','required minlength="12" maxlength="200" autocomplete="new-password"')+'<button>Criar acesso</button><p id="accountError" role="status"></p></form>');
 const form=$('#accountForm');
 form.onsubmit=async event=>{
  event.preventDefault();
  const button=form.querySelector('button');
  button.disabled=true;
  try{
   await api('auth/setup',Object.fromEntries(new FormData(form)));
   form.reset();
   $('#modal').close();
   await start();
   message('Acesso criado.');
  }catch(error){form.querySelector('#accountError').textContent=error.message}
  finally{button.disabled=false}
 };
}
function checkoutCard(){
 const mode=state.checkout.mode;
 return `<section class="checkout-card" aria-labelledby="checkoutTitle">
  <div><h2 id="checkoutTitle">Mercado Pago</h2><span class="checkout-status" data-mode="${mode||'none'}">${mode==='live'?'Ativo · produção':mode==='test'?'Ativo · teste':'API não configurada'}</span></div>
  <button id="checkoutSettings" class="outline">${mode?'Gerenciar conexão':'Configurar API'}</button>
 </section>`;
}
function checkoutEditor(){
 const mode=state.checkout.mode;
 modal(`<h2>Configurar Mercado Pago</h2>
  <p>Copie o Access Token do mesmo ambiente em sua aplicação Checkout Pro. Ao salvar, a API passa a gerar os pagamentos da lista de presentes.</p>
  <form id="checkoutForm" autocomplete="off">
   <label>Ambiente<select name="mode"><option value="test">Teste</option><option value="live" ${mode==='live'?'selected':''}>Produção · pagamentos reais</option></select></label>
   <label>Access Token<input name="token" type="password" placeholder="${mode?'Digite um novo token':''}" required maxlength="512" autocomplete="new-password" spellcheck="false"></label>
   <button type="submit">${mode?'Salvar novo token':'Validar e salvar'}</button>
   ${mode?'<button id="disconnectCheckout" type="button" class="outline">Desconectar</button>':''}
   <p id="checkoutError" role="status"></p>
  </form>`);
 const form=$('#checkoutForm');
 $('#modal').addEventListener('close',()=>form.reset(),{once:true});
 async function update(method,body){
  const buttons=[...form.querySelectorAll('button')];
  buttons.forEach(button=>button.disabled=true);
  try{
   state.checkout=await api('admin/mercado-pago',body,method);
   if(form.isConnected&&$('#modal').open)$('#modal').close();
   render();
   message(method==='DELETE'?'API desconectada. Os links manuais voltaram a ser usados.':'Mercado Pago configurado.');
  }catch(error){
   form.querySelector('#checkoutError').textContent=error.message;
  }finally{
   buttons.forEach(button=>button.disabled=false);
  }
 }
 form.onsubmit=e=>{e.preventDefault();update('PUT',Object.fromEntries(new FormData(form)))};
 if(mode)$('#disconnectCheckout').onclick=()=>{if(confirm('Desconectar a API do Mercado Pago?'))update('DELETE')};
}
function summary(){return '<h3>Painel do site</h3><p>Edite as fotos, os presentes e as informações do convite pelas abas ao lado.</p><div class="admin-stats"><div><strong>'+money(state.summary.received)+'</strong><span>Presentes conferidos</span></div></div><button id="refreshPanel">Atualizar dados</button>'}
function photos(){
 const c=state.config;
 const cards=(kind,list)=>'<div class="photo-admin-grid">'+list.map((p,i)=>'<article class="photo-admin-card"><img class="preview-img" src="'+esc(p.url)+'" alt="'+esc(p.alt||'')+'"><label>Descrição da foto<input data-photo-alt="'+kind+':'+i+'" value="'+esc(p.alt||'')+'"></label><label>Link público da foto<input type="url" data-photo-link="'+kind+':'+i+'" value="'+esc(p.url)+'" placeholder="https://drive.google.com/file/d/..."></label><div class="table-actions"><button type="button" data-photo-use-link="'+kind+':'+i+'">Usar link</button><button type="button" data-photo-move="'+kind+':'+i+':-1" '+(i===0?'disabled':'')+'>↑</button><button type="button" data-photo-move="'+kind+':'+i+':1" '+(i===list.length-1?'disabled':'')+'>↓</button><button type="button" class="outline" data-photo-remove="'+kind+':'+i+'">Remover</button></div></article>').join('')+'</div>';
 return '<h3>Fotos do site</h3><p>Envie uma foto ou cole um link público. No Google Drive, compartilhe como “Qualquer pessoa com o link — Leitor”. Depois clique em “Publicar alterações”.</p><section class="hero-photo-admin"><h4>Capa principal</h4><img class="preview-img" src="'+esc(c.heroPhoto||'')+'" alt="Foto atual da capa"><label>Link público da capa<input id="heroPhotoLink" type="url" placeholder="https://drive.google.com/file/d/..."></label><button id="useHeroPhotoLink" type="button">Usar link na capa</button><label>Enviar arquivo da capa<input id="heroUpload" type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif"></label></section><section><h4>Fotos do casal</h4>'+cards('couplePhotos',c.couplePhotos||[])+'<label>Adicionar foto por link público<input id="couplePhotoLink" type="url" placeholder="https://drive.google.com/file/d/..."></label><button id="addCouplePhotoLink" type="button">Adicionar link do casal</button><label>Adicionar foto por arquivo<input data-photo-upload="couplePhotos" type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif"></label></section><section><h4>Fotos do local</h4>'+cards('photos',c.photos||[])+'<label>Adicionar foto por link público<input id="venuePhotoLink" type="url" placeholder="https://drive.google.com/file/d/..."></label><button id="addVenuePhotoLink" type="button">Adicionar link do local</button><label>Adicionar foto por arquivo<input data-photo-upload="photos" type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif"></label></section>';
}
function publicPhotoUrl(value){
 let url;try{url=new URL(value.trim())}catch{throw Error('Cole um link válido da foto.')}
 if(url.protocol!=='https:')throw Error('Use um link público que comece com https://.');
 if(url.hostname==='drive.google.com'||url.hostname.endsWith('.drive.google.com')){
  const id=url.searchParams.get('id')||url.pathname.match(/\/(?:file\/d|d)\/([^/]+)/)?.[1];
  if(!id)throw Error('Use o link de um arquivo de imagem no Drive, não o link de uma pasta.');
  return 'https://drive.google.com/thumbnail?id='+encodeURIComponent(id)+'&sz=w2000';
 }
 return url.href;
}
async function checkPublicPhotoUrl(value){
 const url=publicPhotoUrl(value);
 await new Promise((resolve,reject)=>{const image=new Image();image.referrerPolicy='no-referrer';image.onload=resolve;image.onerror=()=>reject(Error('Não consegui abrir essa imagem. Confira se o link é público e aponta para uma foto.'));image.src=url});
 return url;
}
async function uploadPhoto(file){
 message('Preparando a foto…');
 const byExtension={jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',webp:'image/webp',heic:'image/heic',heif:'image/heif'};
 const extension=file.name.split('.').pop().toLowerCase();
 let fileType=(file.type||byExtension[extension]||'').toLowerCase();
 if(fileType.startsWith('image/heic'))fileType='image/heic';
 if(fileType.startsWith('image/heif'))fileType='image/heif';
 if(fileType==='image/jpg')fileType='image/jpeg';
 const allowed=['image/jpeg','image/png','image/webp','image/heic','image/heif'];
 if(!allowed.includes(fileType))throw Error('Escolha uma foto JPG, PNG, WebP ou HEIC.');
 let upload=file.type===fileType?file:new File([file],file.name,{type:fileType});
 if(file.size>3500000||['image/heic','image/heif'].includes(fileType)){
  let bitmap;
  try{bitmap=await createImageBitmap(file)}catch{throw Error('Não consegui abrir essa foto. No iPhone, escolha uma versão JPG/PNG ou exporte a foto como JPEG.')}
  const scale=Math.min(1,2000/Math.max(bitmap.width,bitmap.height));
  const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));
  const context=canvas.getContext('2d');if(!context){bitmap.close?.();throw Error('Não consegui preparar essa foto neste aparelho.')};context.drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close?.();
  const toWebp=quality=>new Promise(resolve=>canvas.toBlob(resolve,'image/webp',quality));
  let blob=await toWebp(.84);if(!blob)throw Error('Não consegui preparar essa foto. Tente salvar como JPG ou PNG.');
  if(blob.size>4000000)blob=await toWebp(.68);
  if(!blob)throw Error('Não consegui preparar essa foto. Tente salvar como JPG ou PNG.');
  if(blob.size>4000000)throw Error('Essa foto continua muito grande. Escolha uma imagem menor.');
  const outputType=blob.type||'image/webp',outputExtension=outputType==='image/png'?'png':outputType==='image/jpeg'?'jpg':'webp';
  upload=new File([blob],'foto.'+outputExtension,{type:outputType});
 }
 if(upload.size>4000000)throw Error('Use uma foto de até 4 MB ou uma imagem menor para o envio.');
 message('Enviando foto…');
 const r=await fetch('/api/upload',{method:'POST',headers:{'Content-Type':upload.type},body:upload});
 let d;try{d=await r.json()}catch{throw Error('O servidor não conseguiu receber a foto. Tente novamente.')}
 if(!r.ok)throw Error(d.error||'Não foi possível enviar a foto.');return d.url
}
function bindPhotos(){
 $('#heroUpload').onchange=e=>action(async()=>{const file=e.target.files[0];e.target.value='';if(!file)return;state.config.heroPhoto=await uploadPhoto(file);dirty=true;render();message('Foto enviada. Clique em “Publicar alterações” para salvar no site.')});
 document.querySelectorAll('[data-photo-upload]').forEach(input=>input.onchange=e=>action(async()=>{const file=e.target.files[0];e.target.value='';if(!file)return;const kind=input.dataset.photoUpload;state.config[kind]??=[];state.config[kind].push({url:await uploadPhoto(file),alt:''});dirty=true;render();message('Foto enviada. Clique em “Publicar alterações” para salvar no site.')}));
 $('#useHeroPhotoLink').onclick=()=>action(async()=>{state.config.heroPhoto=await checkPublicPhotoUrl($('#heroPhotoLink').value);dirty=true;render();message('Link aplicado à capa. Clique em “Publicar alterações” para salvar no site.')});
 const addLink=(inputId,kind)=>action(async()=>{const url=await checkPublicPhotoUrl($('#'+inputId).value);state.config[kind]??=[];state.config[kind].push({url,alt:''});dirty=true;render();message('Foto adicionada. Clique em “Publicar alterações” para salvar no site.')});
 $('#addCouplePhotoLink').onclick=()=>addLink('couplePhotoLink','couplePhotos');
 $('#addVenuePhotoLink').onclick=()=>addLink('venuePhotoLink','photos');
 document.querySelectorAll('[data-photo-use-link]').forEach(button=>button.onclick=()=>action(async()=>{const input=[...document.querySelectorAll('[data-photo-link]')].find(element=>element.dataset.photoLink===button.dataset.photoUseLink);const [kind,index]=button.dataset.photoUseLink.split(':');state.config[kind][Number(index)].url=await checkPublicPhotoUrl(input.value);dirty=true;render();message('Link da foto atualizado. Clique em “Publicar alterações” para salvar no site.')}));
 document.querySelectorAll('[data-photo-alt]').forEach(input=>input.oninput=()=>{const [kind,index]=input.dataset.photoAlt.split(':');state.config[kind][Number(index)].alt=input.value;dirty=true;$('#savebar').hidden=false;message('Há alterações aguardando publicação.')});
 document.querySelectorAll('[data-photo-remove]').forEach(button=>button.onclick=()=>{const [kind,index]=button.dataset.photoRemove.split(':');const list=state.config[kind];if(kind==='photos'&&list.length<2)return message('Mantenha pelo menos uma foto do local.');list.splice(Number(index),1);dirty=true;render()});
 document.querySelectorAll('[data-photo-move]').forEach(button=>button.onclick=()=>{const [kind,index,direction]=button.dataset.photoMove.split(':');const list=state.config[kind],i=Number(index),j=i+Number(direction);[list[i],list[j]]=[list[j],list[i]];dirty=true;render()});
}
function gifts(){const c=state.config;return '<h3>Presentes e Mercado Pago</h3><div class="legacy-payment"><label>Link padrão do Mercado Pago<input id="defaultPayment" type="url" value="'+esc(c.payment||'')+'" placeholder="https://mpago.la/..."></label><p>O link específico de cada presente tem prioridade. Para valor livre, use o Seu Link do Mercado Pago, no qual a pessoa informa o valor.</p></div><button id="newGift">Adicionar presente</button><div class="admin-table-wrap"><table><thead><tr><th>Presente</th><th>Valor</th><th>Status</th><th>Ações</th></tr></thead><tbody>'+c.gifts.map((g,i)=>'<tr><td>'+esc(g.emoji)+' '+esc(g.name)+'</td><td>'+(g.free?'Valor livre':money(g.value))+'</td><td>'+(g.status==='received'?'Já ganhamos':'Disponível')+'</td><td><div class="table-actions"><button data-gift="'+i+'">Editar</button><button data-order="'+i+'" data-direction="-1" '+(i===0?'disabled':'')+'>↑</button><button data-order="'+i+'" data-direction="1" '+(i===c.gifts.length-1?'disabled':'')+'>↓</button><button data-remove-gift="'+i+'" class="outline">Remover</button></div></td></tr>').join('')+'</tbody></table></div><h3>Registros de quem presenteou</h3><p>Um registro pendente é uma intenção de presentear. Confira o valor e o pagador na conta Mercado Pago antes de aprovar. O total soma somente os registros aprovados.</p><div class="admin-table-wrap"><table><thead><tr><th>Convidado</th><th>Presente</th><th>Valor</th><th>Status</th><th>Conferência</th></tr></thead><tbody>'+state.contributions.map(r=>'<tr><td>'+esc(r.guest_name)+'</td><td>'+esc(r.gift_name)+'</td><td>'+money(r.amount/100)+'</td><td>'+({pending:'Pendente',approved:'Aprovado manualmente',cancelled:'Cancelado'})[r.status]+'</td><td><button data-contribution="'+r.id+'">Conferir / alterar</button></td></tr>').join('')+'</tbody></table></div>'}
function giftEditor(index){const g=index<0?{name:'',description:'',value:100,emoji:'🎁',photo:'',link:'',status:'available',free:false}:state.config.gifts[index];modal('<h2>'+(index<0?'Novo presente':'Editar presente')+'</h2><form id="giftForm">'+field('name','Nome',g.name,'text','required maxlength="120"')+'<label>Descrição curta<textarea name="description" maxlength="400">'+esc(g.description)+'</textarea></label>'+field('value','Valor (R$)',g.value,'number','required min="0" max="1000000" step="0.01"')+field('emoji','Emoji',g.emoji,'text','maxlength="30"')+field('photo','URL da foto (opcional)',g.photo,'text')+'<label>Ou enviar foto<input id="giftUpload" type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif"></label>'+field('link','Link Mercado Pago específico (opcional)',g.link,'url')+'<label><input name="free" type="checkbox" '+(g.free?'checked':'')+'> Contribuição de valor livre</label><label>Status<select name="status"><option value="available">Disponível</option><option value="received" '+(g.status==='received'?'selected':'')+'>Já ganhamos</option></select></label><p>Marcar “Já ganhamos” oculta o botão do presente. Para contabilizar dinheiro recebido, aprove o registro correspondente após conferir na conta.</p><button>Salvar no rascunho</button><p id="giftError" role="status"></p></form>');$('#giftUpload').onchange=async e=>{try{const file=e.target.files[0];e.target.value='';if(!file)return;const url=await uploadPhoto(file);$('#giftForm [name="photo"]').value=url;}catch(error){$('#giftError').textContent=error.message}};$('#giftForm').onsubmit=e=>{e.preventDefault();const d=Object.fromEntries(new FormData(e.target));d.value=Number(d.value);d.free=d.free==='on';if(!d.free&&d.value<1){$('#giftError').textContent='Informe o valor do presente.';return}d.id=g.id||crypto.randomUUID();if(index<0)state.config.gifts.push(d);else state.config.gifts[index]=d;dirty=true;$('#modal').close();render()}}
function bindGifts(){$('#defaultPayment').oninput=e=>{state.config.payment=e.target.value;dirty=true};$('#newGift').onclick=()=>giftEditor(-1);document.querySelectorAll('[data-gift]').forEach(b=>b.onclick=()=>giftEditor(Number(b.dataset.gift)));document.querySelectorAll('[data-remove-gift]').forEach(b=>b.onclick=()=>{if(!confirm('Remover o presente? Os registros de recebimento serão preservados.'))return;state.config.gifts.splice(Number(b.dataset.removeGift),1);dirty=true;render()});document.querySelectorAll('[data-order]').forEach(b=>b.onclick=()=>{const i=Number(b.dataset.order),j=i+Number(b.dataset.direction);const g=state.config.gifts;[g[i],g[j]]=[g[j],g[i]];dirty=true;render()});document.querySelectorAll('[data-contribution]').forEach(b=>b.onclick=()=>{if(dirty){message('Salve conteúdo e presentes antes de conferir pagamentos.');return}const r=state.contributions.find(r=>r.id===b.dataset.contribution);modal('<h2>Conferir recebimento</h2><p>'+esc(r.guest_name)+' · '+esc(r.gift_name)+'</p><form id="paymentForm">'+field('amount','Valor efetivamente recebido (R$)',r.amount/100,'number','required min="1" step="0.01" max="1000000"')+'<label>Status<select name="status">'+[['pending','Pendente'],['approved','Recebido e conferido no Mercado Pago'],['cancelled','Cancelado']].map(([v,l])=>'<option value="'+v+'" '+(r.status===v?'selected':'')+'>'+l+'</option>').join('')+'</select></label><button>Salvar conferência</button><p id="paymentError" role="status"></p></form>');$('#paymentForm').onsubmit=async e=>{e.preventDefault();try{const d=Object.fromEntries(new FormData(e.target));d.amount=Number(d.amount);await api('admin/contributions/'+r.id,d,'PUT');$('#modal').close();await refresh()}catch(error){$('#paymentError').textContent=error.message}}})}
function content(){const c=state.config;return '<h3>Conteúdo do convite</h3><p>Editar estes campos é opcional. Salvar presentes ou convidados não modifica os textos, as cores ou as fotos.</p>'+[['names','Nomes'],['venue','Local'],['date','Data e horário com fuso'],['map','Link do mapa'],['whatsapp','WhatsApp dos noivos'],['dressTitle','Título do traje']].map(([k,l])=>'<label>'+l+'<input data-config="'+k+'" value="'+esc(c[k])+'"'+(k==='whatsapp'?' type="tel" inputmode="numeric" aria-describedby="panelStatus"':'')+'></label>').join('')+['story','dress'].map(k=>'<label>'+(k==='story'?'Nossa história':'Orientações do traje')+'<textarea data-config="'+k+'">'+esc(c[k])+'</textarea></label>').join('')}
function bindContent(){
 document.querySelectorAll('[data-config]').forEach(input=>{
  const key=input.dataset.config;
  const update=value=>{state.config[key]=value;dirty=true};
  if(key==='whatsapp')bindPhone(input,value=>{update(value);message('Há alterações aguardando publicação.')},message);
  else input.oninput=()=>update(input.value);
 });
}
