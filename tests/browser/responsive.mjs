import assert from 'node:assert/strict';
import {writeFile,mkdtemp,rm,mkdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';import {join} from 'node:path';
import {createApp} from '../../server/index.js';
import {getConfig,setConfig} from '../../server/db.js';
import {call,evaluate,pause,ws} from './cdp.mjs';
await mkdir('qa',{recursive:true});
const directory=await mkdtemp(join(tmpdir(),'wedding-responsive-'));const app=await createApp({directory,env:{SETUP_KEY:'isolated-browser-test'}});await new Promise(r=>app.server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+app.server.address().port;
const name='Maria Aparecida e familiares com muito carinho de toda a nossa familia Silva e Oliveira';
app.db.prepare('INSERT INTO guests VALUES(?,?,?,?,NULL,?)').run('teste-responsivo-1234567890',name,4,'',new Date().toISOString());const c=await getConfig(app.db);c.gifts[0].description='Um presente especial para celebrar todos os momentos da nossa nova vida juntos.';c.gifts.forEach(g=>g.link='https://mpago.la/teste');await setConfig(app.db,c);
const reports=[];
async function clickOpeningButton(selector) {
 const point = await evaluate(`(() => { const button = document.querySelector(${JSON.stringify(selector)}); const { x, y, width, height } = button.getBoundingClientRect(); return {x: x + width / 2, y: y + height / 2}; })()`);
 await call('Input.dispatchMouseEvent', {type:'mousePressed',button:'left',clickCount:1,...point});
 await call('Input.dispatchMouseEvent', {type:'mouseReleased',button:'left',clickCount:1,...point});
}
try{await call('Page.enable');for(const [width,height] of [[694,695],[671,877],[320,568],[360,640],[390,844],[430,932],[768,1024],[1024,768],[1440,900],[844,390]]){
 const reduced = width !== 694;
 await call('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:reduced?'reduce':'no-preference'}]});
 await call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<900});await call('Page.navigate',{url:base+'/convite/teste-responsivo-1234567890'});await pause(600);await evaluate('Promise.race([document.fonts.ready,new Promise(resolve=>setTimeout(resolve,1500))]).then(()=>true)');
 const opening=await evaluate(`(()=>{const image=document.querySelector('.sealwrap img');const bounds=document.querySelector('#env').getBoundingClientRect();return {loaded:image.complete&&image.naturalWidth>0,width:bounds.width,height:bounds.height,scroll:document.documentElement.scrollWidth,top:bounds.top,bottom:bounds.bottom}})()`);
 assert.ok(opening.width > 100 && opening.height > 100, 'Envelope collapsed at '+width);
 assert.ok(opening.loaded,'Opening not ready at '+width);
 assert.ok(opening.scroll<=width+1 && opening.top>=0 && opening.bottom<=height,'Opening clipped at '+width);
 if (width === 694) await writeFile('qa/abertura-tema.png', Buffer.from((await call('Page.captureScreenshot',{format:'png'})).data,'base64'));
 await clickOpeningButton('#env');
 await pause(reduced ? 100 : 6200);
 assert.equal(await evaluate("document.querySelector('#final').hidden"),false);
 assert.equal(await evaluate("document.activeElement.id"),'entrar');
 await clickOpeningButton('#entrar');
 await pause(150);
 assert.equal(await evaluate("Boolean(document.querySelector('#invitation-opening'))"),false);
 const layout = await evaluate("(() => { const split = document.querySelector('.venue .split'); const countdown = [...document.querySelectorAll('.hero .countdown > div')]; return { columns: getComputedStyle(split).gridTemplateColumns.split(' ').length, width: split.getBoundingClientRect().width, countdown: countdown.map(cell => cell.getBoundingClientRect().width) }; })()");
 assert.equal(layout.columns, width > 700 ? 2 : 1);
 assert.equal(layout.countdown.length, 3);
 assert.equal(await evaluate("document.querySelector('.reference-hero-photo').getBoundingClientRect().width >= document.documentElement.clientWidth - 1"),true);

 assert.equal(await evaluate("document.querySelectorAll('.reference-seven details').length"),7);
 if (width === 694) {
  await evaluate("document.querySelector('.reference-seven summary').click()");
  assert.equal(await evaluate("document.querySelector('.reference-seven details').open"),true);
 }
 assert.ok(Math.max(...layout.countdown) - Math.min(...layout.countdown) < 1);
 if (width >= 1440) assert.ok(Math.abs(layout.width - 1080) < 1);
 const photoWithAddress = await evaluate("Boolean(document.querySelector('.reference-event h3 + p + .reference-photos [data-photo] img'))");
 assert.ok(photoWithAddress);
 if (width === 694) await writeFile('qa/site-tema.png', Buffer.from((await call('Page.captureScreenshot',{format:'png'})).data,'base64'));
 assert.equal(await evaluate("document.querySelector('.hero .welcome').textContent.includes("+JSON.stringify(name)+")"),true);await pause(1250);await evaluate("document.querySelectorAll('.reveal').forEach(e=>e.classList.add('visible'));document.querySelector('#presentes').scrollIntoView({behavior:'instant'})");await pause(1100);
 const overflow=await evaluate(`(()=>({scroll:document.documentElement.scrollWidth,width:document.documentElement.clientWidth,items:[...document.querySelectorAll('.gift h3,.gift .price,.gift-description,.gift button,.rsvp-fields,.rsvp-fields select,.rsvp-fields textarea,.hero h1,.hero .welcome')].filter(e=>e.scrollWidth>e.clientWidth+2).map(e=>({cls:e.className,sw:e.scrollWidth,cw:e.clientWidth}))}))()`);assert.ok(overflow.scroll<=overflow.width+1);assert.deepEqual(overflow.items,[],'Content overflow at '+width);
 if(width===360)await writeFile('qa/gifts-fixed.png',Buffer.from((await call('Page.captureScreenshot',{format:'png'})).data,'base64'));
 await evaluate("document.querySelector('[data-rsvp=\"yes\"]').click()");
 for (let attempt=0;attempt<30&&!await evaluate("document.querySelector('dialog').open");attempt++) await pause(100);
 const dialog=await evaluate("(()=>{const r=document.querySelector('dialog').getBoundingClientRect();return {open:document.querySelector('dialog').open,left:r.left,right:r.right,top:r.top,bottom:r.bottom}})()");
 assert.ok(dialog.open,await evaluate("document.querySelector('#rsvpStatus').textContent"));
 assert.ok(dialog.left>=0&&dialog.right<=width&&dialog.top>=0&&dialog.bottom<=height,'Dialog outside viewport '+width);await evaluate("document.querySelector('.close').click()");
 reports.push({width,height,portal:'OK',longName:'OK',horizontalOverflow:false,gifts:'OK',rsvpDialog:'OK'});console.log(JSON.stringify(reports.at(-1)));
 }
 await writeFile('qa/responsive-results.json',JSON.stringify(reports,null,2));
}finally{ws.close();await new Promise(r=>app.server.close(r));app.db.close();await rm(directory,{recursive:true,force:true})}
