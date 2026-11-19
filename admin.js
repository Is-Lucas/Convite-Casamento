const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=n=>Number(n).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
let state,tab='summary',dirty=false,filter='all',search='';
async function api(path,body,method){const r=await fetch('/api/'+path,{method:method||(body?'POST':'GET'),...(body?{headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})});const d=await r.json();if(!r.ok)throw Error(d.error||'Não foi possível concluir.');return d}
function modal(html){$('#modalBody').innerHTML=html;$('#modal').showModal()}
function message(text){$('#panelStatus').textContent=text}
const inviteUrl=g=>location.origin+'/convite/'+g.slug;
const responseFor=g=>state.responses.find(r=>r.slug===g.slug);
const statusFor=g=>responseFor(g)?.answer||'pending';
const statusText=status=>({yes:'Confirmou',no:'Recusou',pending:'Ainda não respondeu'})[status];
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
 const tabs=[['summary','Visão geral'],['guests','Convidados'],['attendance','Presença'],['gifts','Presentes'],['content','Convite']];
 const views={summary,guests,attendance,gifts,content};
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
    <div class="savebar" ${!dirty&&tab!=='gifts'&&tab!=='content'?'hidden':''}><button id="saveConfig">Publicar alterações</button></div>
   </div>
  </div>
 </main>`;
 document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{tab=b.dataset.tab;render();$(`[data-tab="${tab}"]`).focus()});$('#logout').onclick=()=>action(async()=>{if(dirty&&!confirm('Sair e descartar as alterações não salvas?'))return;await api('auth/logout',{});dirty=false;await start()});$('#saveConfig').onclick=()=>action(async()=>{await api('admin',{config:state.config});dirty=false;await refresh();message('Alterações publicadas no convite.')});
 if(tab==='guests')bindGuests();if(tab==='attendance')bindAttendance();if(tab==='gifts')bindGifts();if(tab==='content')bindContent();if(tab==='summary')$('#refreshPanel').onclick=()=>action(refresh);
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
function summary(){const s=state.summary;return '<h3>Resumo do casamento</h3><div class="admin-stats">'+[[s.invites,'Convites cadastrados'],[s.sent,'Marcados como enviados'],[s.yes,'Convites confirmados'],[s.people,'Pessoas confirmadas'],[s.no,'Convites recusados'],[s.pending,'Convites pendentes'],[money(s.received),'Recebido e conferido']].map(([n,l])=>'<div><strong>'+n+'</strong><span>'+l+'</span></div>').join('')+'</div><p>O valor recebido soma os registros aprovados manualmente após conferência no Mercado Pago. Convites enviados são marcados por vocês; abrir o WhatsApp não comprova o envio.</p><button id="refreshPanel">Atualizar resumo</button>'}
function guests(){return '<h3>Convidados</h3><button id="newGuest">Cadastrar convidado</button><details><summary>Importar CSV</summary><p>Colunas: nome;lugares;telefone. Telefone opcional, com 55 + DDD. Um convidado por linha. Salve como CSV UTF-8.</p><input id="csvFile" type="file" accept=".csv,text/csv"><button id="importCsv">Importar convidados</button></details><div class="admin-table-wrap"><table><thead><tr><th>Convidado</th><th>Lugares</th><th>Telefone</th><th>Envio</th><th>Ações</th></tr></thead><tbody>'+state.guests.map(g=>'<tr><td>'+esc(g.name)+'</td><td>'+g.seats+'</td><td>'+esc(g.phone)+'</td><td>'+(g.sent_at?'Marcado como enviado':'Não marcado')+'</td><td><div class="table-actions"><button data-copy="'+g.slug+'">Copiar link</button><button data-whatsapp="'+g.slug+'">Enviar pelo WhatsApp</button><button data-sent="'+g.slug+'">Marcar enviado</button><button data-edit="'+g.slug+'">Editar</button><button data-delete="'+g.slug+'" class="outline">Excluir</button></div></td></tr>').join('')+'</tbody></table></div>'+(state.guests.length?'':'<p>Nenhum convidado cadastrado.</p>')}
function guestEditor(g){
 modal('<h2>'+(g?'Editar convidado':'Novo convidado')+'</h2><form id="guestForm">'+field('name','Nome do convidado / casal / família',g?.name||'','text','required maxlength="120"')+field('seats','Quantidade de lugares',g?.seats||1,'number','required min="1" max="50"')+field('phone','Telefone opcional (55 + DDD + número)',g?.phone||'','tel','inputmode="numeric" aria-describedby="guestError"')+'<button>Salvar convidado</button><p id="guestError" role="status"></p></form>');
 const form=$('#guestForm');
 const showError=value=>{$('#guestError').textContent=value};
 bindPhone(form.elements.phone,()=>showError(''),showError);
 form.onsubmit=async e=>{
  e.preventDefault();
  const button=form.querySelector('button');
  button.disabled=true;
  try{
   const data=Object.fromEntries(new FormData(form));
   data.seats=Number(data.seats);
   data.phone=validPhone(data.phone);
   await api('admin/guests'+(g?'/'+g.slug:''),data,g?'PUT':'POST');
   $('#modal').close();
   await refresh();
   message('Convidado salvo. O link já pode ser compartilhado.');
  }catch(error){showError(error.message)}
  finally{button.disabled=false}
 };
}
function bindGuests(){
 $('#newGuest').onclick=()=>guestEditor();
 document.querySelectorAll('[data-edit]').forEach(b=>b.onclick=()=>guestEditor(state.guests.find(g=>g.slug===b.dataset.edit)));
 document.querySelectorAll('[data-delete]').forEach(b=>b.onclick=()=>action(async()=>{if(!confirm('Excluir este convite e sua confirmação? O link deixará de identificar o convidado.'))return;await api('admin/guests/'+b.dataset.delete,undefined,'DELETE');await refresh()}));
 document.querySelectorAll('[data-copy]').forEach(b=>b.onclick=async()=>{const g=state.guests.find(g=>g.slug===b.dataset.copy);try{await navigator.clipboard.writeText(inviteUrl(g));message('Link copiado para '+g.name+'.')}catch{modal('<h3>Copie o link</h3><input style="width:100%;padding:12px" readonly value="'+esc(inviteUrl(g))+'">')}});
 document.querySelectorAll('[data-whatsapp]').forEach(b=>b.onclick=()=>whatsapp(state.guests.find(g=>g.slug===b.dataset.whatsapp)));
 document.querySelectorAll('[data-sent]').forEach(b=>b.onclick=()=>action(async()=>{await api('admin/guests/'+b.dataset.sent+'/sent',{});await refresh();message('Convite marcado como enviado.')}));
 $('#importCsv').onclick=()=>action(async()=>{const file=$('#csvFile').files[0];if(!file)throw Error('Selecione um CSV.');if(file.size>1000000)throw Error('CSV muito grande.');const rows=parseCsv((await file.text()).replace(/^\uFEFF/,''));if(!rows.length)return;const headers=rows.shift().map(s=>s.trim().toLowerCase());const nameIndex=headers.indexOf('nome'),seatIndex=headers.indexOf('lugares'),phoneIndex=headers.indexOf('telefone');if(nameIndex<0||seatIndex<0)throw Error('Use as colunas nome;lugares;telefone.');if(rows.length>1000)throw Error('Importe até 1.000 linhas por vez.');const prepared=rows.filter(r=>r.some(Boolean)).map((r,i)=>{const name=(r[nameIndex]||'').trim(),seats=Number(r[seatIndex]);let phone;try{phone=validPhone(r[phoneIndex]||'')}catch(error){throw Error('Linha '+(i+2)+': '+error.message+' Nenhuma linha foi importada.')}if(!name||name.length>120||!Number.isInteger(seats)||seats<1||seats>50)throw Error('Confira a linha '+(i+2)+'. Nenhuma linha foi importada.');return {name,seats,phone}});const button=$('#importCsv');button.disabled=true;let count=0;try{for(const d of prepared){await api('admin/guests',d);count++}await refresh();message(count+' convites importados.')}catch(error){await refresh();message(count+' linhas importadas antes da falha. Não repita essas linhas. '+error.message)}});
}
export function parseCsv(text){const delimiter=text.split(/\r?\n/)[0].includes(';')?';':',';const rows=[];let row=[],cell='',quoted=false;for(let i=0;i<text.length;i++){const c=text[i];if(c==='"'){if(quoted&&text[i+1]==='"'){cell+='"';i++}else quoted=!quoted}else if(c===delimiter&&!quoted){row.push(cell);cell=''}else if((c==='\n'||c==='\r')&&!quoted){if(c==='\r'&&text[i+1]==='\n')i++;row.push(cell);rows.push(row);row=[];cell=''}else cell+=c}if(quoted)throw Error('CSV com aspas não fechadas.');if(cell||row.length){row.push(cell);rows.push(row)}return rows}
function whatsapp(g,reminder=false){const message=reminder?'Olá, '+g.name+'! Passando com carinho para lembrar da confirmação para o nosso casamento. Seu convite: '+inviteUrl(g):'Olá, '+g.name+'! Preparamos um convite especial para você. Com amor, '+state.config.names+' 💚\n'+inviteUrl(g);window.open('https://wa.me/'+(g.phone||'')+'?text='+encodeURIComponent(message),'_blank','noopener')}
function attendance(){const rows=state.guests.filter(g=>(filter==='all'||statusFor(g)===filter)&&g.name.toLocaleLowerCase('pt-BR').includes(search.toLocaleLowerCase('pt-BR')));return '<h3>Lista de presença</h3><p><strong>'+state.summary.people+' pessoas confirmadas</strong> em '+state.summary.yes+' convites.</p><div class="actions"><button id="refreshResponses">Atualizar respostas</button><button id="exportCsv">Exportar CSV / Excel</button></div><label>Filtrar por status<select id="statusFilter">'+[['all','Todos'],['yes','Confirmou'],['no','Recusou'],['pending','Ainda não respondeu']].map(([v,l])=>'<option value="'+v+'" '+(filter===v?'selected':'')+'>'+l+'</option>').join('')+'</select></label><label>Buscar por nome<input id="searchGuest" value="'+esc(search)+'"></label><div class="admin-table-wrap"><table><thead><tr><th>Convidado</th><th>Status</th><th>Pessoas / lugares</th><th>Observação</th><th>Respondido em</th><th>Lembrete</th></tr></thead><tbody>'+rows.map(g=>{const r=responseFor(g);return '<tr><td>'+esc(g.name)+'</td><td>'+statusText(statusFor(g))+'</td><td>'+(r?.people||0)+' / '+g.seats+'</td><td>'+esc(r?.note||'')+'</td><td>'+(r?new Date(r.updated_at).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'}):'—')+'</td><td>'+(!r?'<button data-remind="'+g.slug+'">Lembrar pelo WhatsApp</button>':'—')+'</td></tr>'}).join('')+'</tbody></table></div>'}
function bindAttendance(){$('#statusFilter').onchange=e=>{filter=e.target.value;render()};$('#searchGuest').oninput=e=>{search=e.target.value;const pos=e.target.selectionStart;render();$('#searchGuest').focus();$('#searchGuest').setSelectionRange(pos,pos)};$('#refreshResponses').onclick=()=>action(refresh);document.querySelectorAll('[data-remind]').forEach(b=>b.onclick=()=>whatsapp(state.guests.find(g=>g.slug===b.dataset.remind),true));$('#exportCsv').onclick=()=>{const rows=[['Nome','Telefone','Status','Lugares','Pessoas confirmadas','Observação','Data'],...state.guests.filter(g=>filter==='all'||statusFor(g)===filter).map(g=>{const r=responseFor(g);return [g.name,g.phone,statusText(statusFor(g)),g.seats,r?.people||0,r?.note||'',r?.updated_at||'']})];const cell=v=>'"'+String(v).replace(/^\s*[=+@-]/,m=>"'"+m).replace(/"/g,'""')+'"';const url=URL.createObjectURL(new Blob(['\ufeff'+rows.map(r=>r.map(cell).join(';')).join('\r\n')],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='presenca-luisa-gabriel.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}}
function gifts(){const c=state.config;return '<h3>Presentes e Mercado Pago</h3><div class="legacy-payment"><label>Link padrão do Mercado Pago<input id="defaultPayment" type="url" value="'+esc(c.payment||'')+'" placeholder="https://mpago.la/..."></label><p>O link específico de cada presente tem prioridade. Para valor livre, use o Seu Link do Mercado Pago, no qual a pessoa informa o valor.</p></div><button id="newGift">Adicionar presente</button><div class="admin-table-wrap"><table><thead><tr><th>Presente</th><th>Valor</th><th>Status</th><th>Ações</th></tr></thead><tbody>'+c.gifts.map((g,i)=>'<tr><td>'+esc(g.emoji)+' '+esc(g.name)+'</td><td>'+(g.free?'Valor livre':money(g.value))+'</td><td>'+(g.status==='received'?'Já ganhamos':'Disponível')+'</td><td><div class="table-actions"><button data-gift="'+i+'">Editar</button><button data-order="'+i+'" data-direction="-1" '+(i===0?'disabled':'')+'>↑</button><button data-order="'+i+'" data-direction="1" '+(i===c.gifts.length-1?'disabled':'')+'>↓</button><button data-remove-gift="'+i+'" class="outline">Remover</button></div></td></tr>').join('')+'</tbody></table></div><h3>Registros de quem presenteou</h3><p>Um registro pendente é uma intenção de presentear. Confira o valor e o pagador na conta Mercado Pago antes de aprovar. O total soma somente os registros aprovados.</p><div class="admin-table-wrap"><table><thead><tr><th>Convidado</th><th>Presente</th><th>Valor</th><th>Status</th><th>Conferência</th></tr></thead><tbody>'+state.contributions.map(r=>'<tr><td>'+esc(r.guest_name)+'</td><td>'+esc(r.gift_name)+'</td><td>'+money(r.amount/100)+'</td><td>'+({pending:'Pendente',approved:'Aprovado manualmente',cancelled:'Cancelado'})[r.status]+'</td><td><button data-contribution="'+r.id+'">Conferir / alterar</button></td></tr>').join('')+'</tbody></table></div>'}
function giftEditor(index){const g=index<0?{name:'',description:'',value:100,emoji:'🎁',photo:'',link:'',status:'available',free:false}:state.config.gifts[index];modal('<h2>'+(index<0?'Novo presente':'Editar presente')+'</h2><form id="giftForm">'+field('name','Nome',g.name,'text','required maxlength="120"')+'<label>Descrição curta<textarea name="description" maxlength="400">'+esc(g.description)+'</textarea></label>'+field('value','Valor (R$)',g.value,'number','required min="0" max="1000000" step="0.01"')+field('emoji','Emoji',g.emoji,'text','maxlength="30"')+field('photo','URL da foto (opcional)',g.photo,'text')+'<label>Ou enviar foto<input id="giftUpload" type="file" accept="image/jpeg,image/png,image/webp"></label>'+field('link','Link Mercado Pago específico (opcional)',g.link,'url')+'<label><input name="free" type="checkbox" '+(g.free?'checked':'')+'> Contribuição de valor livre</label><label>Status<select name="status"><option value="available">Disponível</option><option value="received" '+(g.status==='received'?'selected':'')+'>Já ganhamos</option></select></label><p>Marcar “Já ganhamos” oculta o botão do presente. Para contabilizar dinheiro recebido, aprove o registro correspondente após conferir na conta.</p><button>Salvar no rascunho</button><p id="giftError" role="status"></p></form>');$('#giftUpload').onchange=async e=>{try{const file=e.target.files[0];if(!file)return;if(file.size>4000000)throw Error('Use uma foto de até 4 MB.');const r=await fetch('/api/upload',{method:'POST',headers:{'Content-Type':file.type},body:file});const d=await r.json();if(!r.ok)throw Error(d.error);$('#giftForm [name="photo"]').value=d.url;}catch(error){$('#giftError').textContent=error.message}};$('#giftForm').onsubmit=e=>{e.preventDefault();const d=Object.fromEntries(new FormData(e.target));d.value=Number(d.value);d.free=d.free==='on';if(!d.free&&d.value<1){$('#giftError').textContent='Informe o valor do presente.';return}d.id=g.id||crypto.randomUUID();if(index<0)state.config.gifts.push(d);else state.config.gifts[index]=d;dirty=true;$('#modal').close();render()}}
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
