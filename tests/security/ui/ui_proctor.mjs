import { chromium } from 'playwright';
const B='http://localhost:8787'; const b=await chromium.launch({executablePath:process.env.CHROME||undefined}); const errs=[]; const out={};
async function ctxL(email,pw,lang='kk'){const ctx=await b.newContext({viewport:{width:1280,height:900}});await ctx.addInitScript(l=>{try{localStorage.setItem('aimantra.lang',l)}catch{}},lang);const p=await ctx.newPage();p.on('pageerror',e=>errs.push(String(e).slice(0,200)));p.on('dialog',d=>d.accept(d.type()==='prompt'?'Тест: экран сөнді':undefined));await p.goto(B+'/login');await p.waitForTimeout(2500);await p.fill('input[type=email]',email);await p.fill('input[type=password]',pw);await p.getByRole('button',{name:/^(Кіру|Войти)$/}).last().click();await p.waitForTimeout(2500);await p.evaluate(async pw=>{try{await window.__re.changePassword(pw,pw+'x')}catch{}},pw);return {ctx,p}}
const A=await ctxL('admin@jenpu.kz','AdminPass123!');
await A.p.evaluate(async()=>{const s=(c,u)=>window.__re.api('/api/sync',{method:'POST',body:{collection:c,upserts:u}});await s('teachers',[{id:'t_a',email:'ta@jenpu.kz',fullName:'Teacher A',status:'active',disciplineIds:['ma1'],_password:'Password123!'}]);await s('groups',[{id:'g_a',name:'MT-21',teacherId:'t_a',disciplineIds:['ma1']}]);await s('students',[{id:'s_1',email:'s1@jenpu.kz',fullName:'Айгерім',status:'active',teacherId:'t_a',groupId:'g_a',disciplineIds:['ma1'],_password:'Password123!'}]);});
const T=await ctxL('ta@jenpu.kz','Password123!');
await T.p.evaluate(async()=>{const r=await window.__re.api('/api/sigma/tests/save',{method:'POST',body:{test:{title:'Бақылау',durationMin:15,disciplineId:'ma1'},questions:[{type:'numeric',prompt:'2+2 = ?',key:{value:4},points:2},{type:'single',prompt:'1 > 0?',options:[{id:'a',text:'иә'},{id:'b',text:'жоқ'}],key:{correct:['a']},points:2}]}});await window.__re.api('/api/sigma/tests/status',{method:'POST',body:{id:r.id,status:'active',targets:{groups:['g_a'],students:[]}}});});
const S=await ctxL('s1@jenpu.kz','Password123!');
await S.p.goto(B+'/student/sigma'); await S.p.waitForTimeout(2500);
await S.p.getByRole('button',{name:/Бастау/}).first().click(); await S.p.waitForTimeout(800);
out.rulesText=(await S.p.evaluate(()=>document.body.innerText)).includes('автоматты түрде нөлденбейді');
await S.p.locator('.sl-agree input').check(); await S.p.waitForTimeout(400); await S.p.screenshot({path:'/tmp/ui_rules.png'}); console.log('BTNS', JSON.stringify(await S.p.evaluate(()=>[...document.querySelectorAll('button')].map(b=>b.innerText.trim()+(b.disabled?'(dis)':'')).filter(t=>/Бастау/.test(t))))); await S.p.getByRole('button',{name:'Толық экранда бастау'}).click(); await S.p.waitForTimeout(2500);
await S.p.locator('.sl-big-in').fill('4'); await S.p.waitForTimeout(1500);
// switch tab
await S.p.evaluate(()=>{Object.defineProperty(document,'visibilityState',{get:()=>'hidden',configurable:true});document.dispatchEvent(new Event('visibilitychange'));}); await S.p.waitForTimeout(2300); await S.p.evaluate(()=>{Object.defineProperty(document,'visibilityState',{get:()=>'visible',configurable:true});document.dispatchEvent(new Event('visibilitychange'));}); await S.p.waitForTimeout(800);
out.banner=await S.p.getByText(/Оқиға тіркелді/).count()>0; out.stillRunning=await S.p.locator('.sl-run-main').count()>0;
await S.p.screenshot({path:'/tmp/ui_proc_banner.png'});
// leave fullscreen
await S.p.evaluate(()=>document.exitFullscreen&&document.exitFullscreen()); await S.p.waitForTimeout(1200);
out.fsOverlay=await S.p.getByText('Толық экран режиміне оралыңыз').count()>0;
await S.p.screenshot({path:'/tmp/ui_proc_fs.png'});
await S.p.getByRole('button',{name:'Толық экранға оралу'}).click(); await S.p.waitForTimeout(800);
// reload → resume
await S.p.evaluate(()=>{window.onbeforeunload=null}); await S.p.reload(); await S.p.waitForTimeout(3000);
await S.p.goto(B+'/student/sigma'); await S.p.waitForTimeout(2500);
await S.p.screenshot({path:'/tmp/ui_after_reload.png'}); console.log('EVS', JSON.stringify(await (await fetch(B+'/__sql?q='+encodeURIComponent('SELECT type, detail FROM sl_attempt_events'))).json())); console.log('T', JSON.stringify(await (await fetch(B+'/__sql?q='+encodeURIComponent('SELECT grading FROM sl_tests'))).json())); console.log('AFTER', (await S.p.evaluate(()=>document.body.innerText)).slice(0,400).replace(/\n/g,' | ')); const cont=S.p.getByRole('button',{name:/Бастау|Жалғастыру/}).first(); await cont.click(); await S.p.waitForTimeout(800);
if(await S.p.locator('.sl-agree input').count()){await S.p.locator('.sl-agree input').check(); await S.p.getByRole('button',{name:'Толық экранда бастау'}).click();} await S.p.waitForTimeout(2500);
out.resumedAnswer=await S.p.locator('.sl-big-in').inputValue().catch(()=>null);
await S.p.getByRole('button',{name:'Аяқтау'}).first().click(); await S.p.waitForTimeout(500); await S.p.getByRole('button',{name:'Жіберу'}).click(); await S.p.waitForTimeout(2500);
out.finalText=(await S.p.evaluate(()=>document.body.innerText)).match(/Жұмысыңыз қабылданды|аннулировать/)?.[0];
// teacher journal
await T.p.goto(B+'/teacher/sigma'); await T.p.waitForTimeout(2500); await T.p.getByRole('button',{name:/Журнал/}).first().click(); await T.p.waitForTimeout(2000);
await T.p.getByText('Айгерім').first().click(); await T.p.waitForTimeout(1000);
const jt=await T.p.evaluate(()=>document.body.innerText);
out.journal={flag:jt.includes('тексеру керек'),susp:/Күдік деңгейі: \S+/.exec(jt)?.[0],incident:jt.includes('ОҚИҒА:'),ret:jt.includes('қайта оралды'),resume:jt.includes('бет қайта ашылды')};
await T.p.screenshot({path:'/tmp/ui_proc_journal.png',fullPage:true});
await T.p.getByRole('button',{name:/Күмән жоқ/}).click(); await T.p.waitForTimeout(2500);
out.afterClear=(await T.p.evaluate(()=>document.body.innerText)).includes('✓ тексерілді');
console.log(JSON.stringify({...out,errs},null,1)); await b.close();
