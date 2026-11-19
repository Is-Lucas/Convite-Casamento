import assert from 'node:assert/strict';import{mkdtemp,rm,writeFile}from'node:fs/promises';import{tmpdir}from'node:os';import{join}from'node:path';import{createApp}from'../../server/index.js';import{call,evaluate,pause,ws}from'./cdp.mjs';
const directory=await mkdtemp(join(tmpdir(),'wedding-panel-browser-'));const app=await createApp({directory,env:{SETUP_KEY:'browser-test-key'}});await new Promise(r=>app.server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+app.server.address().port;
try{await call('Emulation.setDeviceMetricsOverride',{width:320,height:568,deviceScaleFactor:1,mobile:true});await call('Page.navigate',{url:base+'/admin'});await pause(500);assert.ok(await evaluate("!!document.querySelector('#loginForm')"));await evaluate("document.querySelector('[name=setupKey]').value='browser-test-key';document.querySelector('[name=username]').value='noivos';document.querySelector('[name=password]').value='browser-test-password';document.querySelector('#loginForm').requestSubmit()");await pause(600);
for(const [width,height] of [[320,568],[390,844],[844,390]]){await call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:true});for(const tab of ['summary','guests','attendance','gifts']){await evaluate(`document.querySelector('[data-tab="${tab}"]').click()`);const bounds=await evaluate('({scroll:document.documentElement.scrollWidth,width:document.documentElement.clientWidth})');assert.ok(bounds.scroll<=bounds.width+1,tab+' overflows '+width)}await evaluate("document.querySelector('#newGift').click()");const dialog=await evaluate("(()=>{const r=document.querySelector('dialog').getBoundingClientRect();return {top:r.top,bottom:r.bottom,left:r.left,right:r.right,scroll:document.querySelector('dialog').scrollHeight,height:document.querySelector('dialog').clientHeight}})()");assert.ok(dialog.top>=0&&dialog.bottom<=height&&dialog.left>=0&&dialog.right<=width);assert.ok(dialog.scroll>dialog.height,'Long form should scroll inside dialog');await evaluate("document.querySelector('.close').click()");console.log('Panel and scrollable editor OK: '+width+'x'+height)}
async function waitFor(expression){
 for(let attempt=0;attempt<25;attempt++){
  if(await evaluate(expression))return;
  await pause(100);
 }
 assert.fail('Timed out waiting for '+expression);
}
await evaluate(`document.querySelector('#createAnother').click();
 const account=document.querySelector('#accountForm');
 account.elements.username.value='segunda-conta';
 account.elements.password.value='outra-senha-temporaria';
 account.requestSubmit()`);
await waitFor("document.querySelector('#panelStatus').textContent==='Acesso criado.' && !document.querySelector('dialog').open");
await evaluate(`document.querySelector('[data-tab="guests"]').click();document.querySelector('#newGuest').click();document.querySelector('[name="name"]').value='Convidado de QA';document.querySelector('[name="phone"]').focus()`);
await call('Input.insertText',{text:'telefone'});
assert.equal(await evaluate('document.querySelector(\'[name="phone"]\').value'),'');
assert.match(await evaluate("document.querySelector('#guestError').textContent"),/letras/);
await call('Input.insertText',{text:'+55 (11) 99999-9999'});
assert.equal(await evaluate('document.querySelector(\'[name="phone"]\').value'),'5511999999999');
await evaluate("document.querySelector('#guestForm').requestSubmit()");
await waitFor("!!document.querySelector('[data-edit]')");
await evaluate(`document.querySelector('[data-edit]').click();document.querySelector('[name="phone"]').select()`);
await call('Input.insertText',{text:'abc5511988888888'});
assert.equal(await evaluate('document.querySelector(\'[name="phone"]\').value'),'5511999999999');
await evaluate(`document.querySelector('[name="phone"]').select()`);
await call('Input.insertText',{text:'+55 (11) 98888-8888'});
await evaluate("document.querySelector('#guestForm').requestSubmit()");
await waitFor("document.querySelector('#panelBody').textContent.includes('5511988888888') && !document.querySelector('dialog').open");
const importCsv=csv=>evaluate(`(()=>{
 const file=new File([${JSON.stringify(csv)}], 'convidados.csv');
 const transfer=new DataTransfer();transfer.items.add(file);
 document.querySelector('#csvFile').files=transfer.files;
 document.querySelector('#importCsv').click();
})()`);
await importCsv('nome;lugares;telefone\nLinha válida;1;+55 (11) 97777-7777\nLinha inválida;1;abc');
await waitFor("document.querySelector('#panelStatus').textContent.includes('Linha 3')");
assert.equal(await evaluate("document.querySelectorAll('[data-edit]').length"),1);
await importCsv('nome;lugares;telefone\nImportado de QA;2;');
await waitFor("document.querySelectorAll('[data-edit]').length===2");
await evaluate("window.confirm=()=>true;[...document.querySelectorAll('tr')].find(row=>row.textContent.includes('Importado de QA')).querySelector('[data-delete]').click()");
await waitFor("document.querySelectorAll('[data-edit]').length===1");
await evaluate("document.querySelector('[data-sent]').click()");
await waitFor("document.querySelector('#panelBody').textContent.includes('Marcado como enviado')");
await evaluate(`document.querySelector('[data-tab="content"]').click();document.querySelector('[data-config="whatsapp"]').select()`);
const original=await evaluate(`document.querySelector('[data-config="whatsapp"]').value`);
await call('Input.insertText',{text:'qualquer texto'});
assert.equal(await evaluate(`document.querySelector('[data-config="whatsapp"]').value`),original);
await evaluate(`document.querySelector('[data-tab="attendance"]').click();window.open=url=>{window.testReminder=url};document.querySelector('[data-remind]').click()`);
const reminder=new URL(await evaluate('window.testReminder'));
assert.equal(reminder.origin,'https://wa.me');
assert.equal(reminder.pathname,'/5511988888888');
assert.match(reminder.searchParams.get('text'),/\/convite\//);
console.log('Phone input, edit, CSV validation, wedding WhatsApp and reminder OK');
const normalFetch=globalThis.fetch;
globalThis.fetch=async(url,options)=>{
 if(String(url)==='https://api.mercadopago.com/v1/payment_methods'){
  assert.equal(options.headers.Authorization,'Bearer APP_USR-browser-test');
  return Response.json([]);
 }
 if(String(url)==='https://api.mercadopago.com/checkout/preferences'){
  const {items}=JSON.parse(options.body);
  assert.equal(items[0].title,'Presente de QA');
  assert.equal(items[0].unit_price,75.50);
  return Response.json({init_point:'https://www.mercadopago.com.br/checkout/v1/redirect'});
 }
 return normalFetch(url,options);
};
try{
 await evaluate(`document.querySelector('[data-tab="content"]').click();
  const date=document.querySelector('[data-config="date"]');
  date.value='2027-05-15T16:45:00-03:00';
  date.dispatchEvent(new Event('input'));
  document.querySelector('#saveConfig').click()`);
 await waitFor("document.querySelector('#panelStatus').textContent.includes('publicadas')");
 await evaluate(`document.querySelector('[data-tab="gifts"]').click();document.querySelector('#newGift').click();
  const form=document.querySelector('#giftForm');
  form.elements.name.value='Presente de QA';
  form.elements.value.value='75.50';
  form.requestSubmit();
  document.querySelector('#saveConfig').click()`);
 await waitFor("document.querySelector('#panelStatus').textContent.includes('publicadas')");
 await evaluate(`document.querySelector('#checkoutSettings').click();document.querySelector('#checkoutForm [name="token"]').value='APP_USR-browser-test';document.querySelector('#checkoutForm').requestSubmit()`);
 await waitFor("!!document.querySelector('.checkout-status[data-mode=test]') && !document.querySelector('dialog').open");
 await evaluate("document.querySelector('#checkoutSettings').click()");
 assert.equal(await evaluate(`document.querySelector('#checkoutForm [name="token"]').value`),'');
 await evaluate("document.querySelector('.close').click()");
 const inviteLink=reminder.searchParams.get('text').split(' ').at(-1);
 await call('Page.navigate',{url:inviteLink});
 await waitFor("!!document.querySelector('#rsvpPeople')");
 assert.match(await evaluate("document.querySelector('#local').textContent"),/15 de maio de 2027, às 16h45/);
 assert.match(await evaluate("document.querySelector('main + footer').textContent"),/15 · 05 · 2027/);
 assert.match(await evaluate('document.title'),/15\.05\.2027/);
 await evaluate(`document.querySelector('#rsvpNote').value='Nota do teste';document.querySelector('[data-rsvp=yes]').click()`);
 await waitFor("document.querySelector('#rsvpStatus').textContent.includes('confirmou presença')");
 await evaluate("document.querySelector('.close').click();document.querySelector('[data-rsvp=no]').click()");
 await waitFor("document.querySelector('#rsvpStatus').textContent.includes('não poderá ir')");
 await evaluate(`(()=>{
  document.querySelector('.close').click();
  HTMLAnchorElement.prototype.click=function(){window.testCheckout=this.href};
  const giftCard=[...document.querySelectorAll('article.gift')].find(item=>item.textContent.includes('Presente de QA'));
  giftCard.querySelector('button').click();
 })()`);
 await waitFor("!!window.testCheckout");
 assert.equal(await evaluate('window.testCheckout'),'https://www.mercadopago.com.br/checkout/v1/redirect');
 assert.equal(await evaluate("!!document.querySelector('#contributeForm')"),false);
 await call('Page.navigate',{url:base+'/admin'});
 await waitFor("!!document.querySelector('[data-tab=attendance]')");
 await evaluate("document.querySelector('[data-tab=attendance]').click()");
 assert.match(await evaluate("document.querySelector('#panelBody').textContent"),/Recusou/);
 assert.equal(await evaluate("!!document.querySelector('[data-remind]')"),false);
 await evaluate(`(()=>{
  const createObjectURL=URL.createObjectURL.bind(URL);
  URL.createObjectURL=blob=>{window.exportedCsv=blob.text();return createObjectURL(blob)};
  HTMLAnchorElement.prototype.click=function(){};
  document.querySelector('#exportCsv').click();
 })()`);
 assert.match(await evaluate('window.exportedCsv'),/"Convidado de QA";"5511988888888";"Recusou"/);
 await evaluate("document.querySelector('#logout').click()");
 await waitFor("!!document.querySelector('#loginForm')");
 console.log('Publishing, date, RSVP, checkout preferences, hidden token and logout OK');
}finally{globalThis.fetch=normalFetch}
}finally{ws.close();await new Promise(r=>app.server.close(r));app.db.close();await rm(directory,{recursive:true,force:true})}
