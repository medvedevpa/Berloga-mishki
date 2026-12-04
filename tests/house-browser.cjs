const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require('playwright');

const origin = (process.env.MATVEY_TEST_URL || 'http://localhost:8780').replace(/\/$/, '');
const release = origin + '/release-v20.html';
async function launch(fixture) {
  const args = ['--no-sandbox','--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required'];
  if (fixture) args.push('--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream',
    '--use-file-for-fake-audio-capture=' + path.join(__dirname,'fixtures',fixture));
  return chromium.launch({executablePath:process.env.CHROMIUM_PATH || '/usr/bin/chromium', args});
}
async function pageFor(browser, options = {}) {
  const page = await browser.newPage({viewport:{width:390,height:844}, reducedMotion:'reduce', ...options});
  page.setDefaultTimeout(45000);
  await page.goto(release);
  await page.waitForFunction(() => window.__sp && window.__speechProfile && window.__bubbles?.session);
  return page;
}
const state = page => page.evaluate(() => window.__house.state());
async function stage(page,name){try{await page.waitForFunction(name=>window.__house?.state().stage===name,name);}catch(error){console.log('STAGE FAILURE expected',name,await state(page));throw error;}}
async function action(page, id) {
  const button = page.locator('#houseActions button[data-action="'+id+'"]').first();
  await button.click();
  console.log('ACTION',id,await page.evaluate(()=>window.__house.state().stage));
}
const wait3D = page => page.waitForFunction(() => window.__house?.state().loaded && window.__house.state().webgl);
async function hit(page, id, hold = 0) {
  const pt = await page.evaluate(id => window.__house.project(id), id);
  assert(pt && Number.isFinite(pt.x) && Number.isFinite(pt.y), 'usable raycast target for '+id);
  await page.mouse.move(pt.x,pt.y);
  await page.mouse.down();
  if (hold) await page.waitForTimeout(hold);
  await page.mouse.up();
}
module.exports = {launch,pageFor,release,state,stage,action,hit,wait3D};
