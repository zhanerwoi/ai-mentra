import { chromium } from 'playwright';
const B='http://localhost:8787'; const b=await chromium.launch({executablePath:process.env.CHROME||undefined}); const errs=[];
async function L(email,pw){const ctx=await b.newContext({viewport:{width:1280,height:900}});await ctx.addInitScript(()=>{try{localStorage.setItem('aimantra.lang','kk')}catch{}});const p=await ctx.newPage();p.on('pageerror',e=>errs.push(String(e).slice(0,200)));p.on('console',m=>{if(/CSPV|Content Security/.test(m.text()))errs.push('CSP '+m.text().slice(0,150))});await p.goto(B+'/login');await p.waitForTimeout(2500);await p.fill('input[type=email]',email);await p.fill('input[type=password]',pw);await p.getByRole('button',{name:/^(Кіру|Войти)$/}).last().click();await p.waitForTimeout(2500);return p}
const A=await L('admin@jenpu.kz','AdminPass123!');
await A.evaluate(async()=>{const s=(c,u)=>window.__re.api('/api/sync',{method:'POST',body:{collection:c,upserts:u}});await s('teachers',[{id:'t_a',email:'ta@jenpu.kz',fullName:'Teacher A',status:'active',disciplineIds:['ma1'],_password:'Password123!'}]);await s('groups',[{id:'g_a',name:'MT-21',teacherId:'t_a',disciplineIds:['ma1']}]);await s('students',[{id:'s_1',email:'s1@jenpu.kz',fullName:'Айгерім',status:'active',teacherId:'t_a',groupId:'g_a',disciplineIds:['ma1'],_password:'Password123!'}]);});
const T=await L('ta@jenpu.kz','Password123!');
const tid=await T.evaluate(async()=>{const r=await window.__re.api('/api/sigma/tests/save',{method:'POST',body:{test:{title:'Өрнектер',durationMin:10,disciplineId:'ma1'},questions:[{type:'expression',prompt:'Ықшамдаңыз: \\(\\frac{x^2-1}{x-1}\\)',key:{expr:'x+1'},points:2},{type:'expression',prompt:'Логарифм',key:{expr:'\\ln(2x-100)'},points:3}]}});await window.__re.api('/api/sigma/tests/status',{method:'POST',body:{id:r.id,status:'active',targets:{groups:['g_a'],students:[]}}});return r.id});
const S=await L('s1@jenpu.kz','Password123!');
await S.evaluate(async(tid)=>{const st=await window.__re.api('/api/sigma/attempts/start',{method:'POST',body:{testId:tid,fullscreen:true}});const a={};st.questions.forEach(q=>{a[q.id]=/Логарифм/.test(q.prompt)?'\\ln(x-50)+\\ln 2':'\\frac{x^2-1}{x-1}'});await window.__re.api('/api/sigma/attempts/submit',{method:'POST',body:{attemptId:st.attempt.id,answers:a}});},tid);
await T.evaluate(async()=>{try{await window.__re.changePassword('Password123!','Password456!')}catch{}}); await T.goto(B+'/teacher/sigma'); await T.waitForTimeout(2500);
const jb=T.getByRole('button',{name:/Журнал/}).first(); if(await jb.count()) {await jb.click(); await T.waitForTimeout(2000);}
const row=T.getByText('Айгерім').first(); if(await row.count()){await row.click(); await T.waitForTimeout(1200);}
const flag=await T.getByText(/Жүйе сенімді тексере алмады/).count();
await T.screenshot({path:'/tmp/ui_sigma_journal.png',fullPage:true});
if(flag){await T.locator('input[type=number][id^="slg-"]').first().fill('3'); await T.getByRole('button',{name:'Сақтау'}).first().click(); await T.waitForTimeout(2500);}
const after=await T.evaluate(()=>document.body.innerText.includes('оқытушы бағалады'));
await T.screenshot({path:'/tmp/ui_sigma_journal2.png',fullPage:true});
console.log(JSON.stringify({flag:flag>0, gradedShown:after, errs}));
await b.close();
