const assert = require('node:assert/strict');
const {launch} = require('./house-browser.cjs');

const origin = (process.env.MATVEY_TEST_URL || 'http://localhost:8780').replace(/\/$/, '');
const release = origin + '/release-v21.html';
async function pageFor(browser, game = '', options = {}) {
  const page = await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce',...options});
  page.setDefaultTimeout(30000);
  await page.goto(release + (game ? '#' + game : ''));
  await page.waitForFunction(() => window.__sp && window.__speechProfile && window.__bubbles?.session);
  return page;
}
function state(page) { return page.evaluate(() => window.__transport?.state()); }
async function stage(page, expected) {
  try {
    await page.waitForFunction(expected => window.__transport?.state().active && window.__transport.state().stage === expected, expected);
    if(process.env.MATVEY_TEST_TRACE)console.log('Stage',expected);
  } catch (error) {
    throw Error('Expected '+expected+'; actual '+JSON.stringify(await state(page)),{cause:error});
  }
}
function ready(page) {
  return page.waitForFunction(() => window.__transport?.state().loaded && window.__transport.state().webgl);
}
function button(page,id) { return page.locator('#transportActions [data-action="'+id+'"]'); }
async function click(page, id, after) {
  if (!after) {
    await button(page,id).click();
    return;
  }
  // Observe the first state in the same task as the actual button activation. A slow
  // software GPU can finish a short transition before a second browser round trip.
  const immediate=await button(page,id).evaluate(el=>{
    if(el.disabled)throw Error('Disabled action '+el.dataset.action);
    el.click();
    return window.__transport.state().stage;
  });
  assert.equal(immediate,after,'state after '+id);
  if(process.env.MATVEY_TEST_TRACE)console.log('Stage',after);
}
async function point(page,id) {
  const pt=await page.evaluate(id=>window.__transport.project(id),id);
  assert(pt && Number.isFinite(pt.x) && Number.isFinite(pt.y), 'projected target: '+id);
  const rect=await page.locator('#transportView').boundingBox();
  assert(pt.x>=rect.x && pt.x<=rect.x+rect.width && pt.y>=rect.y && pt.y<=rect.y+rect.height,
    id+' off screen: '+JSON.stringify({point:pt,rect}));
  return pt;
}
async function drag(page,id,destination) {
  const start=await point(page,id);
  await page.mouse.move(start.x,start.y); await page.mouse.down();
  await page.mouse.move(destination.x,destination.y,{steps:8}); await page.mouse.up();
}
module.exports={launch,release,pageFor,state,stage,ready,button,click,point,drag};
