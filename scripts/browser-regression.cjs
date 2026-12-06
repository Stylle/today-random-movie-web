// Isolated browser regression. No deployment accounts, databases or external services.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),crypto=require('node:crypto'),net=require('node:net'),{spawn}=require('node:child_process');
const {chromium}=require(process.env.QA_PLAYWRIGHT_MODULE || '../.browser-qa/node_modules/playwright');
const root=path.resolve(__dirname,'..'),config=JSON.parse(fs.readFileSync(path.join(__dirname,'browser-config.json'),'utf8'));
const pause=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{let browser,child;const data=fs.mkdtempSync(path.join(os.tmpdir(),'app-browser-qa-'));try{
 const port=await new Promise(resolve=>{const server=net.createServer();server.listen(0,'127.0.0.1',()=>{const p=server.address().port;server.close(()=>resolve(p))})});
 const password=crypto.randomBytes(24).toString('hex'),base='http://127.0.0.1:'+port;
 child=spawn(path.resolve(root,process.env.QA_BINARY || config.binary),[],{cwd:root,stdio:'ignore',env:{...process.env,DATA_DIR:data,WEB_DIR:path.join(root,'frontend/dist'),USER:'fixtureadmin',PASSWORD:password,ADMIN_USERNAME:'fixtureadmin',ADMIN_PASSWORD:password,LISTEN_ADDR:'127.0.0.1:'+port,PORT:String(port)}});
 let ready=false;for(let i=0;i<150;i++){try{if((await fetch(base+config.health)).ok){ready=true;break}}catch{}await pause(100)}if(!ready)throw Error('Isolated service did not start');
 browser=await chromium.launch({headless:true,channel:process.env.QA_BROWSER_CHANNEL || undefined});
 const context=await browser.newContext(),page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.name));
 await page.goto(base+config.route,{waitUntil:'networkidle'});
 for(const width of [375,834,1440]){await page.setViewportSize({width,height:1000});if(!await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))throw Error('Horizontal overflow '+width)}
 if(config.kind!=='relay'){
  let picks=0;
  if(config.kind==='movie'){
   const fixtureFilters={libraries:[],genre:'',country:'',yearFrom:'',yearTo:'',excludeWatched:true};
   await page.route('**/api/movies/options',r=>r.fulfill({json:{libraries:[{id:'fixture',name:'Fixture',count:2}],genres:[],years:[],countries:[]}}));
   await page.route('**/api/random/defaults',r=>r.fulfill({json:{filters:fixtureFilters}}));
   await page.route('**/api/random',r=>{const n=++picks;return r.fulfill({json:{movie:{id:String(n),title:'Fixture Film '+n,year:2026,library:'Fixture',genres:['Drama'],overview:'Fixture synopsis'}}})});
   await page.route('**/api/movie-posters?*',r=>r.fulfill({json:{fallbackOrder:['cache','placeholder']}}));
   await page.route('**/api/posters/**',r=>r.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 300"><rect width="200" height="300" fill="teal"/></svg>'}));
  }
  const form=page.locator(config.form);
  await form.locator('input').nth(0).fill('fixtureadmin');await form.locator('input[type=password]').fill(password);
  await form.getByRole('button').last().click();
  await page.waitForFunction(()=>!document.querySelector('input[type=password]')?.getClientRects().length);
  if(config.kind==='movie'){
   await page.route('**/api/auth/logout',route=>route.fulfill({status:503,contentType:'application/json',body:'{"detail":"fixture outage"}'}));
   await page.locator('.cinema-stage').waitFor();
   if(!await page.locator('.movie-sidebar').isVisible())throw Error('Shared sidebar missing on cinema route');
   if(!await page.locator('.movie-workspace-header').isVisible())throw Error('Shared topbar missing on cinema route');
   for(const [width,height] of [[320,740],[390,844],[834,900],[1600,1000]]){
    await page.setViewportSize({width,height});
    if(!await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))throw Error('Cinema horizontal overflow '+width);
   }
   await page.setViewportSize({width:1600,height:1000});
   const heading=page.locator('.stage-copy h1');
   await heading.waitFor();
   await page.waitForFunction(()=>!document.querySelector('.stage-secondary')?.disabled);
   const firstTitle=(await heading.innerText()).trim();
   if(await page.locator('.stage-poster').evaluate(el=>el.getBoundingClientRect().height<innerHeight*.70))throw Error('Desktop poster below 70vh');
   await page.evaluate(()=>document.activeElement?.blur());
   await page.keyboard.press('Space');
   await page.waitForFunction(t=>document.querySelector('.stage-copy h1')?.textContent.trim()!==t,firstTitle);
   await page.keyboard.press('ArrowLeft');
   await page.waitForFunction(t=>document.querySelector('.stage-copy h1')?.textContent.trim()===t,firstTitle);
   const beforeDrawer=picks;
   await page.locator('.dock-condition').first().click();
   await page.locator('dialog[open]').waitFor();
   await page.keyboard.press('ArrowRight');
   await pause(300);
   if(picks!==beforeDrawer)throw Error('Keyboard changed film while drawer was open');
   await page.keyboard.press('Escape');
   await page.locator('dialog[open]').waitFor({state:'hidden'});
   await page.setViewportSize({width:1440,height:900});
   // 只比较不受滚动条影响的量：侧栏完整框 + 顶栏的左/上/高度
   const frame = async (sel, keys) => { const b = await page.locator(sel).boundingBox(); return JSON.stringify(keys.map(k => Math.round(b[k]))); };
   const sidebar = () => frame('.movie-sidebar', ['x', 'y', 'width', 'height']);
   const topbar = () => frame('.movie-workspace-header', ['x', 'y', 'height']);
   const sidebarBefore = await sidebar(), topbarBefore = await topbar();
   await page.locator('.movie-sidebar nav a[href="#/library"]').click();
   await page.locator('.library-view').waitFor();
   if(await sidebar() !== sidebarBefore) throw Error('Sidebar jumped between cinema and library routes');
   if(await topbar() !== topbarBefore) throw Error('Topbar jumped between cinema and library routes');
   if(!await page.locator('.movie-sidebar nav a[href="#/library"][aria-current="page"]').count())throw Error('Library route not reflected in shared sidebar');
   const filterTrigger=page.locator('.library-toolbar button[aria-haspopup="dialog"]').first();
   await filterTrigger.click();
   await page.locator('dialog[open]').waitFor();
   await page.keyboard.press('Escape');
   await page.locator('dialog[open]').waitFor({state:'hidden'});
   if(!await filterTrigger.evaluate(el=>el===document.activeElement))throw Error('Drawer did not restore trigger focus');
   await page.locator('.movie-sidebar nav a[href="#/admin/connection"]').click();
   await page.locator('.management-main').waitFor();
   if(await sidebar() !== sidebarBefore) throw Error('Sidebar jumped between cinema and admin routes');
   if(await topbar() !== topbarBefore) throw Error('Topbar jumped between cinema and admin routes');
   if(!await page.locator('.movie-sidebar nav a[href="#/admin/connection"][aria-current="page"]').count())throw Error('Admin route not reflected in shared sidebar');
   await page.locator('.movie-sidebar nav a[href="#/today"]').click();
   await page.locator('.cinema-stage').waitFor();
   await page.locator('.cinema-stage .stage-bg img').waitFor();
   await page.locator('.top-actions [data-theme-choice="light"]').click();
   await pause(200);
   const light = await page.evaluate(()=>{
     const img=getComputedStyle(document.querySelector('.cinema-stage .stage-bg img'));
     const scrim=getComputedStyle(document.querySelector('.cinema-stage .stage-scrim'));
     const theme=document.documentElement.getAttribute('data-theme');
     return {theme,filter:img.filter,opacity:Number(img.opacity),scrim:scrim.backgroundImage};
   });
   if(light.theme!=='light')throw Error('Light theme not applied');
   const brightness=Number((light.filter.match(/brightness\(([\d.]+)\)/)||[])[1]||0);
   if(!(brightness>=1.1))throw Error('Light theme still dims the backdrop: '+light.filter);
   if(!(light.opacity>=.85))throw Error('Light theme backdrop too transparent: '+light.opacity);
   const alphas=[...light.scrim.matchAll(/243, 240, 231[,/ ]+([\d.]+)\)/g)].map(m=>Number(m[1]));
   if(!alphas.length||Math.min(...alphas)>.2)throw Error('Light theme scrim still covers the artwork: '+light.scrim);
   await page.locator('.account-signout').click();
   await page.getByRole('alert').first().waitFor();
   if(await page.getByRole('heading',{name:'管理员登录',exact:true}).isVisible())throw Error('Failed logout reported success');
  }
 }
 if(errors.length)throw Error('Page runtime errors');
 const denied=await browser.newContext();await denied.addInitScript(()=>{for(const name of ['localStorage','sessionStorage'])Object.defineProperty(window,name,{get(){throw new DOMException('denied','SecurityError')}})});
 const restricted=await denied.newPage();const deniedErrors=[];restricted.on('pageerror',e=>deniedErrors.push(e.name));await restricted.goto(base+config.route,{waitUntil:'networkidle'});
 if(deniedErrors.length||!(await restricted.locator('body').innerText()).trim())throw Error('Blocked storage broke startup');
 console.log(JSON.stringify({project:config.kind,responsiveWidths:[375,834,1440],blockedStorage:true,login:config.kind!=='relay',logoutFailure:config.kind==='movie'}));
}finally{if(browser)await browser.close();if(child){child.kill();await Promise.race([new Promise(r=>child.once('exit',r)),pause(2000)])}
 if(path.dirname(fs.realpathSync(data))!==fs.realpathSync(os.tmpdir()))throw Error('Unexpected temporary fixture path');fs.rmSync(data,{recursive:true,force:true});
}})().catch(e=>{console.error(e.message);process.exitCode=1});
