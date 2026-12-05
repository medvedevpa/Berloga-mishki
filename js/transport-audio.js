// Original short Web Audio Foley. No recordings or remote assets.
export class TransportAudio {
  constructor(allowed) { this.allowed=allowed; this.sources=new Set(); this.ticket=0; }

  stop() {
    this.ticket++;
    if (this.bus && this.context) {
      const now=this.context.currentTime;
      this.bus.gain.cancelScheduledValues(now);
      this.bus.gain.setTargetAtTime(0,now,.012);
    }
    for (const source of this.sources) {
      try {source.stop(this.context.currentTime+.04);} catch {}
    }
    this.sources.clear();
  }

  async play(kind) {
    this.stop();
    if (!kind || !this.allowed()) return;
    const ticket=this.ticket;
    try {
      this.context ||= new (window.AudioContext || window.webkitAudioContext)();
      if(this.context.state==='suspended')await this.context.resume();
      if(ticket!==this.ticket||!this.allowed()||this.context.state!=='running')return;
      const ac=this.context, at=ac.currentTime+.018;
      this.bus ||= ac.createGain();
      this.bus.disconnect();
      this.bus.connect(ac.destination);
      this.bus.gain.cancelScheduledValues(at);
      this.bus.gain.setValueAtTime(.40,at);
      const emit=(src,offset,duration,volume,filter)=>{
        const envelope=ac.createGain(), t=at+offset;
        envelope.gain.setValueAtTime(.0001,t);
        envelope.gain.exponentialRampToValueAtTime(volume,t+Math.min(.08,duration*.25));
        envelope.gain.exponentialRampToValueAtTime(.0001,t+duration);
        if(filter){src.connect(filter);filter.connect(envelope);}else src.connect(envelope);
        envelope.connect(this.bus); this.sources.add(src);
        src.onended=()=>{this.sources.delete(src);src.disconnect();filter?.disconnect();envelope.disconnect();};
        src.start(t);src.stop(t+duration+.01);
      };
      const tone=(wave,hz,end,offset,duration,volume)=>{
        const o=ac.createOscillator();o.type=wave;
        o.frequency.setValueAtTime(hz,at+offset);o.frequency.exponentialRampToValueAtTime(end,at+offset+duration);
        emit(o,offset,duration,volume);
      };
      const air=(offset,duration,frequency,volume)=>{
        if(!this.noise){
          this.noise=ac.createBuffer(1,Math.ceil(ac.sampleRate*.45),ac.sampleRate);
          let seed=1837;const channel=this.noise.getChannelData(0);
          for(let i=0;i<channel.length;i++){seed=(1664525*seed+1013904223)>>>0;channel[i]=seed/2147483648-1;}
        }
        const s=ac.createBufferSource(), f=ac.createBiquadFilter();s.buffer=this.noise;s.loop=true;
        f.type='bandpass';f.frequency.value=frequency;f.Q.value=.70;
        emit(s,offset,duration,volume,f);
      };
      if(kind==='motor'){
        tone('triangle',54,108,0,1.65,.12);tone('sine',110,214,.09,1.4,.048);air(.18,1.28,680,.16);
      }else if(kind==='door'){
        tone('sine',360,155,0,.32,.08);air(.03,.38,920,.11);tone('triangle',230,120,.38,.09,.12);
      }else if(kind==='couple'||kind==='bag'){
        tone('triangle',kind==='bag'?152:432,118,.01,.11,.15);air(0,.09,950,.11);
        if(kind==='couple')tone('sine',780,690,.05,.19,.055);
      }else if(kind==='rail'){
        for(const hz of [466,583,699])tone('sine',hz*.97,hz,0,.65,.055);
        for(let i=0;i<6;i++){const t=.55+i*.22;air(t,.11,780,.16);tone('triangle',100,72,t+.06,.075,.07);}
      }else if(kind==='sky'){
        air(0,1.55,470,.19);tone('sine',67,91,.04,1.5,.075);
      }else if(kind==='birds'){
        for(const [t,hz]of [[0,1280],[.24,1530],[.74,1110]])tone('sine',hz,hz*1.31,t,.14,.045);
      }
    }catch{/* Silent play remains available when device audio is suspended. */}
  }

  dispose() {
    this.stop();
    const ac=this.context; this.bus?.disconnect(); this.bus=null; this.noise=null; this.context=null;
    ac?.close().catch(()=>{});
  }
}
