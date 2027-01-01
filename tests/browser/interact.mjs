import {origin,launch,server} from './start.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const b=await launch();
try{
const page=await b.newPage({viewport:{width:390,height:844},reducedMotion:'reduce',acceptDownloads:true});
const errors=[];page.on('pageerror',e=>errors.push(e.message));
page.setDefaultTimeout(7000);
const go=async path=>{const res=await page.goto(origin+path);assert.equal(res.status(),200)};
const click=sel=>page.click(sel),fill=(sel,v)=>page.fill(sel,v),select=(sel,v)=>page.selectOption(sel,v),txt=sel=>page.textContent(sel);
const wait=async (sel,s)=>page.waitForFunction(([sel,s])=>document.querySelector(sel)?.textContent.includes(s),[sel,s]);
for(const p of ['/robots.txt','/sitemap.xml','/rss.xml','/social.png','/site.webmanifest','/projects.json'])assert.equal((await page.request.get(origin+p)).status(),200);
const paths=[...fs.readFileSync('../../dist/sitemap.xml','utf8').matchAll(/<loc>(.*?)<\/loc>/g)].map(m=>new URL(m[1]).pathname);
const plain=await b.newPage({javaScriptEnabled:false,viewport:{width:360,height:760}});
for(const p of paths){
 assert.equal((await plain.goto(origin+p)).status(),200);
 assert(await plain.isVisible('h1'));if(!p.endsWith('/paperpilot/demo/'))assert(await plain.isVisible('#nav'));
 assert.equal(await plain.locator('h1').count(),1);
}
console.log('17 routes without JS and discovery resources passed');
await plain.close();
await go('/');await click('.toggle');assert(await page.isVisible('#nav'));await page.keyboard.press('Escape');assert(!await page.isVisible('#nav'));await click('.toggle');await click('nav a[href="/writing/"]');await page.waitForURL('**/writing/');
await click('[data-topic="Technology"]');await wait('#matches','1 essay');await fill('#filters input','Mumbai');await wait('#matches','No essays');await click('#reset');await wait('#matches','4 essays');
await click('.entries a');await page.waitForSelector('.prose');await page.evaluate(()=>scrollTo(0,document.body.scrollHeight));await page.waitForFunction(()=>document.querySelector('.progress').style.transform==='scaleX(1)');
await go('/contact/');await click('[data-copy]');await page.waitForFunction(()=>document.querySelector('[data-copy]').textContent.includes('Copied')||!document.querySelector('textarea').hidden);
console.log('Menu, archive, reading progress and contact copy passed');
await go('/engineering/api-studio/demo/');await click('#send');await wait('#status','200');await wait('#result','WorldScope');await click('[data-view=Headers]');await wait('#result','application/json');
await select('#method','POST');await fill('#endpoint','{base}/echo');await fill('#headers','X-Check: working');await fill('#body','{bad');await click('#send');await wait('#status','Not sent');
await fill('#body','{"x":2}');await click('#send');await wait('#result','working');await click('[data-view=Text]');assert.equal(JSON.parse(await txt('#result')).method,'POST');await fill('#title','Echo');await click('#save');await wait('#saved','Echo');
await click('#reset');await click('#recent .item button:first-child');assert.equal(await page.inputValue('#headers'),'X-Check: working');await click('#clear');await wait('#recent','No requests');
await page.reload();await click('#saved .item button:first-child');assert.equal(await page.inputValue('#headers'),'');assert.equal(await page.inputValue('#body'),'{"x":2}');await click('#saved .item button:last-child');
await click('#example');await fill('#endpoint','{base}/absent');await click('#send');await wait('#status','404');await wait('#result','DOCTYPE');
await fill('#endpoint','{base}/slow');await click('#send');await click('#cancel');await wait('#result','Cancelled');
await fill('#endpoint','http://127.0.0.1:8176/no-service');await click('#send');await wait('#result','CORS');
console.log('API Studio GET, POST, invalid JSON, headers, collections/reload, history, 404, abort and network error passed');
assert.deepEqual(errors,[]);
}finally{await b.close();server.close()}
