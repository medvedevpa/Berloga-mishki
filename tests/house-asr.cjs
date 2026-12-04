const assert = require('node:assert/strict');
const {launch,pageFor} = require('./house-browser.cjs');

async function main() {
  const browser = await launch();
  try {
    const page = await pageFor(browser);
    const decoded = await page.evaluate(async () => {
      const {houseCommands, matchHouseResult} = await import('./js/house-data.js');
      const {installPack} = await import('./js/resources.js');
      const {CommandMatcher} = await import('./js/speech-engine.js');
      await installPack('speech');
      const engine = window.__bubbles.session.engine;
      await engine.load();
      const model = engine.model;
      const audio = new AudioContext();
      const results = [];
      const trials = [
        ['visit','knock','house-open','open'], ['visit','greet','house-hello',null],
        ['visit','choose','shop-ball','ball'], ['visit','farewell','house-bye','bye'],
        ['phone','contacts','house-guest','fox'], ['phone','hello','house-allo','hello'],
        ['visit','knock','house-negation',null], ['visit','greet','no','refuse'],
        ['visit','knock','house-hello',null], ['visit','knock',null,null]
      ];
      try {
        for (const [game,stage,fixture,expected] of trials) {
          const state = {game,stage,guest:'bunny',guests:['bunny','fox','duck'],toy:null};
          const commands = houseCommands(state);
          const matcher = new CommandMatcher(commands);
          let samples = new Float32Array(40000);
          if (fixture) {
            const response = await fetch('./tests/fixtures/synthetic-'+fixture+'.wav');
            if (!response.ok) throw Error('missing fixture '+fixture);
            const wav = await audio.decodeAudioData(await response.arrayBuffer());
            const offline = new OfflineAudioContext(1, Math.ceil(wav.duration*16000), 16000);
            const source = offline.createBufferSource();
            source.buffer = wav;
            source.connect(offline.destination);
            source.start();
            samples = (await offline.startRendering()).getChannelData(0);
          }
          engine.configure(commands,16000);
          const result = await new Promise((resolve,reject) => {
            const timer = setTimeout(() => reject(Error('Vosk timeout: '+fixture)), 20000);
            engine.onResult = r => { if (!fixture || r.text) {clearTimeout(timer); resolve(r);} };
            engine.onError = e => {clearTimeout(timer); reject(e);};
            for (let i=0; i<samples.length; i+=2048) engine.accept(samples.slice(i,i+2048),16000);
            engine.finish();
          });
          const matched = matcher.match(result.text,result.result,{speechMs:fixture ? 500 : 0});
          const actual = matchHouseResult(matched,state) || null;
          results.push({stage,fixture,recognized:result.text,confidence:matched.confidence,expected,actual});
        }
        if (engine.model !== model) throw Error('Model changed between turns');
      } finally {
        engine.dispose();
        await audio.close();
      }
      return results;
    });
    console.log(JSON.stringify(decoded, null, 2));
    for (const row of decoded) assert.equal(row.actual,row.expected,row.stage+' / '+row.fixture);
    console.log('PASS production contextual grammar + real local Vosk, one model, negation, silence and wrong-state input');
  } finally { await browser.close(); }
}
main().catch(e => { console.error(e); process.exitCode = 1; });
