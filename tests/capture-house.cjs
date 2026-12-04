const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {launch,pageFor,stage,action,wait3D} = require('./house-browser.cjs');

async function main() {
  const browser = await launch();
  const out = process.env.MATVEY_CAPTURE_DIR || path.resolve(__dirname,'../docs/screenshots');
  fs.mkdirSync(out,{recursive:true});
  try {
    const page = await pageFor(browser,{viewport:{width:1280,height:900}});
    await page.evaluate(() => window.__speechProfile.write({houseGuests:['fox','bunny','duck']}));
    async function capture(label) {
      await wait3D(page);
      await page.waitForTimeout(650);
      assert.equal(await page.locator('#houseView canvas:visible').count(),1);
      await page.screenshot({path:path.join(out,'v20-'+label+'.png')});
    }
    await page.click('#visitBtn');
    await stage(page,'knock');
    await capture('door-1280');
    await action(page,'open');
    await stage(page,'greet');
    await page.waitForTimeout(350);
    await capture('guest-1280');
    await page.setViewportSize({width:390,height:844});
    await capture('guest-390');
    await action(page,'hello');
    await stage(page,'choose');
    await capture('play-390');
    await action(page,'ball');
    await stage(page,'playing');
    await capture('cooperate-390');
    await stage(page,'farewell');
    await page.click('#houseSwitch');
    await stage(page,'contacts');
    await capture('contacts-390');
    await action(page,'duck');
    await stage(page,'hello');
    await capture('call-390');
    await page.setViewportSize({width:1280,height:900});
    await capture('call-1280');
    await action(page,'hello');
    await stage(page,'showing');
    await capture('phone-toy-1280');
    console.log('PASS nine actual browser screenshots, 3D canvas verified in each frame:',out);
  } finally { await browser.close(); }
}
main().catch(e => { console.error(e); process.exitCode=1; });
