import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm,readFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createApp} from '../server/index.js';
import {parseCsv} from '../admin.js';

test('CSV preserves quoted names, newlines and escaped quotes',()=>{assert.deepEqual(parseCsv('nome;lugares;telefone\r\n"Maria; Silva";4;5511999999999\r\n"Luisa ""Lulu""";2;'),[['nome','lugares','telefone'],['Maria; Silva','4','5511999999999'],['Luisa "Lulu"','2','']]);assert.throws(()=>parseCsv('nome;lugares\n"Maria;2'))});

test('SQLite, authentication, personalized RSVP, gifts and persistence',async t=>{
 const directory=await mkdtemp(join(tmpdir(),'wedding-test-'));
 const env={SETUP_KEY:'test-key-not-a-production-secret',RESEND_API_KEY:'test-key',NOTIFICATION_FROM_EMAIL:'convite@example.com'};
 const emails=[];
 const fetchWithoutResend=globalThis.fetch;
 t.mock.method(globalThis,'fetch',async (url,options)=>{
  if(url!=='https://api.resend.com/emails')return fetchWithoutResend(url,options);
  emails.push(JSON.parse(options.body));
  return new Response('{}',{status:200});
 });
 let app=await createApp({directory,root:directory,env});
 await new Promise(resolve=>app.server.listen(0,'127.0.0.1',resolve));let base='http://127.0.0.1:'+app.server.address().port;let cookie='';
 t.after(async()=>{await new Promise(r=>app.server.close(r));app.db.close();await rm(directory,{recursive:true,force:true})});
 async function call(path,body,method,auth=true,origin=base){const r=await fetch(base+'/api/'+path,{method:method||(body?'POST':'GET'),headers:{...(body?{'Content-Type':'application/json'}:{}),Origin:origin,...(auth&&cookie?{Cookie:cookie}:{})},...(body?{body:JSON.stringify(body)}:{})});const data=await r.json();if(r.headers.get('set-cookie'))cookie=r.headers.get('set-cookie').split(';')[0];return {status:r.status,data}}
 assert.equal((await call('admin')).status,401);assert.equal((await call('auth/status')).data.authenticated,false);
 assert.equal((await fetch(base+'/api/admin',{headers:{'oai-authenticated-user-email':'preview@localhost'}})).status,401);
 assert.equal((await call('auth/setup',{setupKey:'bad',username:'noivos',password:'senha-segura-teste'})).status,403);
 assert.equal((await call('auth/setup',{setupKey:env.SETUP_KEY,username:'noivos',password:'senha-segura-teste'},undefined,true,'https://evil.example')).status,403);
 assert.equal((await call('auth/setup',{setupKey:env.SETUP_KEY,username:'noivos',password:'senha-segura-teste'})).status,200);
 assert.ok(cookie.startsWith('wedding_session='));assert.equal((await call('auth/status')).data.authenticated,true);
 assert.equal((await call('auth/status',undefined,undefined,false)).data.canCreateAccount,false);
 assert.equal((await call('auth/setup',{setupKey:env.SETUP_KEY,username:'other',password:'senha-segura-teste'},undefined,false)).status,401);
 assert.equal((await call('auth/setup',{username:'other',password:'senha-segura-teste'})).status,200);
 assert.equal((await call('auth/setup',{username:'other',password:'senha-segura-teste'})).status,409);
 assert.equal((await call('auth/setup',{username:'terceiro',password:'senha-segura-teste'})).status,200);
 assert.equal((await call('auth/setup',{username:'quarto',password:'senha-segura-teste'})).status,409);
 assert.equal((await call('auth/status')).data.canCreateAccount,false);
 assert.equal((await call('admin',{config:{}},undefined,false)).status,401);
 assert.equal((await call('auth/login',{username:'x'.repeat(17000),password:'dummy'})).status,413);
 const headers=(await fetch(base+'/admin')).headers;
 assert.match(headers.get('content-security-policy'),/script-src 'self'/);
 assert.equal(headers.get('referrer-policy'),'no-referrer');
 assert.equal(headers.get('x-frame-options'),'DENY');
 const guest=(await call('admin/guests',{name:'Maria e família',seats:4,phone:'5511999999999'})).data;assert.ok(/^maria-e-familia-[a-f0-9]{20}$/.test(guest.slug));
 for(const phone of ['telefone','5511999999999abc','5511999','1234567890123456',false,5511999999999]){
  const invalid={name:'Maria e família',seats:4,phone};
  assert.equal((await call('admin/guests',invalid)).status,400);
  assert.equal((await call('admin/guests/'+guest.slug,invalid,'PUT')).status,400);
 }
 assert.equal((await call('admin')).data.guests[0].phone,'5511999999999');
 assert.equal((await call('guest/'+guest.slug,undefined,undefined,false)).data.name,'Maria e família');assert.equal((await call('guest/inexistente')).data,null);
 assert.equal((await call('rsvp',{slug:guest.slug,answer:'yes',people:5,note:''},undefined,false)).status,400);
 assert.equal((await call('rsvp',{slug:guest.slug,answer:'yes',people:2,note:'Sem glúten',name:'Outro nome'},undefined,false)).status,200);
 let received=(await call('guest/'+guest.slug,undefined,undefined,false)).data;assert.equal(received.response.people,2);assert.equal(received.response.note,'Sem glúten');
 assert.equal((await call('admin/guests/'+guest.slug,{name:'Maria e família',seats:1,phone:''},'PUT')).status,400);
 assert.equal((await call('rsvp',{slug:guest.slug,answer:'no',people:4,note:'Não poderemos ir'},undefined,false)).status,200);
 let state=(await call('admin')).data;assert.equal(state.responses.length,1);assert.equal(state.responses[0].people,0);assert.equal(state.responses[0].name,'Maria e família');assert.equal(state.summary.no,1);
 await call('rsvp',{slug:guest.slug,answer:'yes',people:3,note:'Obrigado'},undefined,false);
 await call('admin/guests/'+guest.slug+'/sent',{});state=(await call('admin')).data;assert.equal(state.summary.people,3);assert.equal(state.summary.sent,1);
 const config=state.config;config.gifts=[{id:'gift-1',name:'Lua de mel',description:'Uma viagem feliz',value:150,emoji:'🌙',photo:'',link:'https://mpago.la/teste',status:'available',free:false},{id:'free-1',name:'Contribuir com o valor que quiser',description:'',value:0,emoji:'💚',link:'https://link.mercadopago.com.br/casal',status:'available',free:true}];
 assert.equal((await call('admin',{config})).status,200);
 assert.equal((await call('admin',{config:{...config,whatsapp:'Telefone 5511999999999'}})).status,400);
 assert.equal((await call('admin',{config:{...config,payment:'https://evil.example/pagar'}})).status,400);
 assert.equal((await call('contributions',{giftId:'gift-1',slug:guest.slug,direct:true},undefined,false)).status,503);
 const intent=await call('contributions',{giftId:'gift-1',slug:guest.slug,amount:1},undefined,false);assert.equal(intent.status,200);assert.ok(intent.data.returnUrl.includes('/obrigado/'));assert.equal((await call('thanks/'+intent.data.token,undefined,undefined,false)).data.amount,15000);
 const other=await call('contributions',{giftId:'gift-1',slug:guest.slug},undefined,false);
 assert.deepEqual(emails.map(email=>email.subject),['Presença confirmada','Convidado informou ausência','Presença confirmada']);
 assert.deepEqual(emails[0].to,['marialuisaa0185@gmail.com']);
 assert.match(emails[0].text,/Pessoas confirmadas: 2/);
 assert.equal((await call('admin/contributions/'+intent.data.id,{status:'approved',amount:150},'PUT')).status,200);
 assert.equal((await call('admin/contributions/'+intent.data.id,{status:'approved',amount:150},'PUT')).status,200);
 assert.equal(emails.length,4);
 assert.equal(emails[3].subject,'Pagamento de presente aprovado');
 assert.match(emails[3].text,/150,00/);
 assert.equal((await call('admin/contributions/'+other.data.id,{status:'approved',amount:150},'PUT')).status,400);
 assert.equal((await call('contributions',{giftId:'gift-1',slug:guest.slug},undefined,false)).status,409);
 const publicConfig=(await call('config')).data;assert.equal(publicConfig.gifts[0].status,'received');assert.ok(!JSON.stringify(publicConfig).includes('password_hash'));
 for(const key of ['payment','pixKey','pixName','whatsapp'])assert.ok(!Object.hasOwn(publicConfig,key));
 assert.ok(!Object.hasOwn(publicConfig.gifts[0],'link'));
 const free=await call('contributions',{giftId:'free-1',slug:guest.slug,amount:87.5},undefined,false);assert.equal(free.status,200);await call('admin/contributions/'+free.data.id,{status:'approved',amount:87.5},'PUT');state=(await call('admin')).data;assert.equal(state.summary.received,237.5);
 const checkoutPath='admin/mercado-pago',providerToken='APP_USR-mock-token';
 const realFetch=globalThis.fetch;
 const provider=t.mock.method(globalThis,'fetch',(url,options)=>{
  if(!String(url).startsWith('https://api.mercadopago.com/'))return realFetch(url,options);
  assert.equal(options.headers.Authorization,'Bearer '+providerToken);
  if(String(url).endsWith('/v1/payment_methods'))return Promise.resolve(Response.json([]));
  assert.ok(String(url).endsWith('/checkout/preferences'));
  const preference=JSON.parse(options.body);
  assert.deepEqual(preference.items,[{id:'free-1',title:'Contribuir com o valor que quiser',quantity:1,currency_id:'BRL',unit_price:37.25}]);
  assert.ok(preference.external_reference);
  return Promise.resolve(Response.json({init_point:'https://www.mercadopago.com.br/checkout/v1/redirect'}));
 });
 try{
  const checkoutConfig={mode:'test',token:providerToken};
  assert.equal((await call(checkoutPath,checkoutConfig,'PUT',false)).status,401);
  assert.deepEqual((await call(checkoutPath,checkoutConfig,'PUT')).data,{mode:'test'});
  const stored=app.db.prepare('SELECT credential FROM mercado_pago').get();
  assert.ok(!stored.credential.includes(providerToken));
  for(const path of ['admin','config']){
   const configResponse=JSON.stringify((await call(path)).data);
   assert.ok(!configResponse.includes(providerToken)&&!configResponse.includes(stored.credential));
  }
  const preview=await call('contributions',{giftId:'free-1',amount:37.25,name:'Convidado de teste'},undefined,false);
  assert.equal(preview.status,200);
  assert.equal(preview.data.test,true);
  assert.equal(preview.data.fixedAmount,true);
  assert.equal((await call('thanks/'+preview.data.token)).data,null);
 }finally{provider.mock.restore()}
 const source=await readFile(new URL('../app.js',import.meta.url),'utf8');assert.ok(source.includes('guestFeatures.mountRsvp(guest)'));assert.ok(source.includes('Já ganhamos este presente, obrigado!'));
 for(const path of ['/','/convite/'+guest.slug,'/convite/invalido','/obrigado/'+intent.data.token,'/admin','/admin.js','/guest-features.js'])assert.equal((await fetch(base+path)).status,200);
 assert.equal((await fetch(base+'/data/wedding.sqlite')).status,404);
 const oldCookie=cookie;await call('auth/logout',{});cookie=oldCookie;assert.equal((await call('admin')).status,401);cookie='';assert.equal((await call('auth/login',{username:'noivos',password:'errada'})).status,401);assert.equal((await call('auth/login',{username:'noivos',password:'senha-segura-teste'})).status,200);
 await new Promise(r=>app.server.close(r));app.db.close();app=await createApp({directory,root:directory,env});await new Promise(r=>app.server.listen(0,'127.0.0.1',r));base='http://127.0.0.1:'+app.server.address().port;
 state=(await call('admin')).data;assert.equal(state.summary.people,3);assert.equal(state.summary.received,237.5);assert.equal(state.guests[0].slug,guest.slug);
 assert.deepEqual(state.checkout,{mode:'test'});
 assert.deepEqual((await call(checkoutPath,undefined,'DELETE')).data,{mode:null});
 assert.equal((await call('admin/guests/'+guest.slug,undefined,'DELETE')).status,200);assert.equal((await call('guest/'+guest.slug)).data,null);assert.equal((await call('admin')).data.responses.length,0);assert.equal((await call('admin')).data.summary.received,237.5);
 const failures=await Promise.all(Array.from({length:10},()=>call('auth/login',{username:'inexistente',password:'dummy'},undefined,false)));
 assert.equal(failures.filter(result=>result.status===401).length,8);
 assert.equal(failures.filter(result=>result.status===429).length,2);
});
