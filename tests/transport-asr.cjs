const assert=require('node:assert/strict');
const {launch,pageFor,state,stage,click}=require('./transport-browser.cjs');

async function decoder() {
  const browser=await launch();
  try {
    const page=await pageFor(browser);
    const rows=await page.evaluate(async()=>{
      const {transportCommands,matchTransportResult}=await import('./js/transport-data.js');
      const {CommandMatcher}=await import('./js/speech-engine.js');
      const {installPack}=await import('./js/resources.js');
      await installPack('speech');
      const engine=window.__bubbles.session.engine;
      await engine.load();
      const original=engine.model,ctx=new AudioContext(),rows=[];
      // A permitted non-empty recognition for a positive is distinguishable from abstention.
      const trials=[
        ['airport','door','house-open','open'],
        ['airport','runway','transport-fly','fly'], ['airport','runway','transport-up','fly'],
        ['airport','sky','transport-down','land'],
        ['railway','platform','transport-go','go'], ['railway','platform','transport-tutu','go'],
        ['railway','travelling','transport-stop','stop'],
        ['railway','wagons','transport-coach','coach'], ['railway','wagons','transport-freight','freight'],
        ['railway','wagons','transport-couple',null], ['airport','done','more','again'],
        ['airport','runway','no','refuse'], ['airport','runway','transport-negate',null],
        ['airport','door','transport-fly',null], ['railway','wagons','transport-down',null],
        ['airport','runway',null,null]
      ];
      try {
        for(const [game,stage,fixture,expected] of trials) {
          const view={game,stage,wagons:[],paused:false},commands=transportCommands(view);
          const matcher=new CommandMatcher(commands);
          let input=new Float32Array(48000);
          if(fixture){
            const response=await fetch('./tests/fixtures/synthetic-'+fixture+'.wav');
            if(!response.ok)throw Error('Missing fixture '+fixture);
            const decoded=await ctx.decodeAudioData(await response.arrayBuffer());
            const off=new OfflineAudioContext(1,Math.ceil(decoded.duration*16000),16000);
            const source=off.createBufferSource();
            source.buffer=decoded;source.connect(off.destination);source.start();
            input=(await off.startRendering()).getChannelData(0);
          }
          engine.configure(commands,16000);
          const result=await new Promise((resolve,reject)=>{
            const timeout=setTimeout(()=>reject(Error('Vosk timeout: '+fixture)),20000);
            engine.onError=error=>{clearTimeout(timeout);reject(error);};
            // The input includes enough silence for the endpoint detector; ignore a first empty segment.
            engine.onResult=r=>{if(r.text||!fixture){clearTimeout(timeout);resolve(r);}};
            for(let i=0;i<input.length;i+=2048)engine.accept(input.slice(i,i+2048),16000);
            engine.finish();
          });
          const matched=matcher.match(result.text,result.result,{speechMs:fixture?500:0});
          rows.push({game,stage,fixture,expected,text:result.text,confidence:matched.confidence,actual:matchTransportResult(matched,view)||null});
        }
        if(engine.model!==original)throw Error('A turn replaced the Vosk model');
      }finally{engine.dispose();await ctx.close();}
      return rows;
    });
    console.log('Vosk transport decoder',JSON.stringify(rows));
    for (const row of rows) {
      if(row.expected===null) assert([null,'refuse'].includes(row.actual),'unexpected advance: '+JSON.stringify(row));
      else assert.equal(row.actual,row.expected,'expected fixture to drive its own action: '+JSON.stringify(row));
    }
    console.log('PASS real contextual Vosk; wrong-state and negative utterances; silence; model identity');
  }finally{await browser.close();}
}

async function microphone(){
  const browser=await launch('synthetic-transport-go.wav');
  try{
    const page=await pageFor(browser,'',{permissions:['microphone']});
    const uploads=[];
    page.on('request',r=>{if(r.method()==='POST')uploads.push(r.url());});
    await page.evaluate(async()=>{
      window.__sp.S().voiceOn=false;
      const {installPack}=await import('./js/resources.js');await installPack('speech');
      window.__speechProfile.write({transportMode:'command',transportQuality:'light'});
      window.__transportMicTracks=[];
      const original=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
      navigator.mediaDevices.getUserMedia=async c=>{
        const stream=await original(c);window.__transportMicTracks.push(...stream.getTracks());return stream;
      };
      window.__sessionForTransport=window.__bubbles.session;
    });
    await page.click('#railwayBtn');await stage(page,'wagons');
    await click(page,'coach','wagons');await click(page,'freight','passengers');
    await click(page,'board','platform');
    const before=await page.evaluate(()=>window.__bubbles.session.metrics.commands);
    for(let retry=0;retry<4;retry++){
      try{await page.waitForFunction(()=>['travelling','station'].includes(window.__transport.state().stage),null,{timeout:10000});break;}
      catch(error){if(retry===3)throw error;await page.click('#transportRetry');}
    }
    assert((await page.evaluate(()=>window.__bubbles.session.metrics.commands))>before,'microphone drove departure');
    await stage(page,'station');await page.waitForTimeout(2800);assert.equal((await state(page)).stage,'station');
    await page.click('#transportPause');
    assert(await page.evaluate(()=>window.__transportMicTracks.length>0&&window.__transportMicTracks.every(t=>t.readyState==='ended')&&window.__bubbles.session.capture.state==='off'));
    // Explicit microphone retry is possible on pause. Opening the parent panel must also
    // cancel a model still being prepared and keep this trip paused behind the panel.
    await page.evaluate(()=>{document.getElementById('transportRetry').click();});
    await page.waitForFunction(()=>window.__bubbles.session.engine.state==='loading'||window.__bubbles.session.state==='listening');
    await page.evaluate(()=>{document.getElementById('parent').hidden=false;});
    await page.waitForFunction(()=>window.__transport.state().paused && window.__bubbles.session.capture.state==='off' && window.__bubbles.session.engine.model===null);
    await page.evaluate(()=>{document.getElementById('parent').hidden=true;});
    await page.click('#transportHome');
    assert(await page.evaluate(()=>window.__bubbles.session===window.__sessionForTransport&&window.__bubbles.session.engine.model===null));
    await page.evaluate(()=>window.__speechProfile.write({transportMode:'attempt'}));
    await page.click('#airportBtn');await stage(page,'baggage');await click(page,'load');
    await stage(page,'door');
    assert(await page.evaluate(()=>window.__bubbles.session.metrics.attempts>=1&&window.__bubbles.session.engine.model===null));
    await page.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>true});document.dispatchEvent(new Event('visibilitychange'));});
    assert((await state(page)).paused);assert(await page.evaluate(()=>window.__bubbles.session.capture.state==='off'));
    await page.evaluate(()=>{delete document.hidden;document.dispatchEvent(new Event('visibilitychange'));});
    await page.click('#transportHome');assert.deepEqual(uploads,[]);
    console.log('PASS fake audio device → real capture, VAD, Vosk and train departure; wrong-state wait, attempt-only input, pause/visibility/exit track cleanup');
  }finally{await browser.close();}
}
(async()=>{await decoder();await microphone();})().catch(e=>{console.error(e);process.exitCode=1;});
