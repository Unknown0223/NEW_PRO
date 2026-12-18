/**
 * Mikrofon: 16 kHz ga resample (AudioWorklet), 40 ms bo'laklar.
 * Demo: tinyasr web/index.html openMic() — aynan shu worklet.
 */

export type MicHandle = {
  stream: MediaStream;
  ctx: AudioContext;
  close: () => void;
};

const WORKLET_SRC = `class P extends AudioWorkletProcessor{constructor(){super();this.r=sampleRate/16000;this.t=0;this.p=0;this.q=0;this.o=[]}
process(i){const c=i[0][0];if(!c)return true;const r=this.r,n=c.length,x=new Float32Array(n);
for(let j=0;j<n;j++){const a=j>0?c[j-1]:this.p,b=c[j],d=j+1<n?c[j+1]:c[j];x[j]=r>=2?(a+b+d)/3:b}
let t=this.t;while(t<n-1){const k=Math.floor(t),f=t-k,a=k<0?this.q:x[k];this.o.push(a+(x[k+1]-a)*f);t+=r}
this.t=t-n;this.p=c[n-1];this.q=x[n-1];
if(this.o.length>=640){const o=Float32Array.from(this.o);this.o=[];this.port.postMessage(o,[o.buffer])}return true}}
registerProcessor("p",P)`;

/**
 * Mikrofonni ochish.
 * @param raw true → brauzerning echo/noise/gain'siz (model shu bilan o'qitilgan)
 * @param onChunk 16 kHz Float32 bo'laklar
 */
export async function openMic(
  raw: boolean,
  onChunk: (chunk: Float32Array) => void
): Promise<MicHandle> {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: raw
      ? { echoCancellation: false, noiseSuppression: false, autoGainControl: false }
      : true
  });
  const ctx = new AudioContext();
  const url = URL.createObjectURL(new Blob([WORKLET_SRC], { type: "text/javascript" }));
  try {
    await ctx.audioWorklet.addModule(url);
  } finally {
    URL.revokeObjectURL(url);
  }
  const src = ctx.createMediaStreamSource(stream);
  const node = new AudioWorkletNode(ctx, "p");
  node.port.onmessage = (ev: MessageEvent<Float32Array>) => onChunk(ev.data);
  src.connect(node);
  if (ctx.state === "suspended") await ctx.resume();
  return {
    stream,
    ctx,
    close: () => {
      try {
        node.disconnect();
        src.disconnect();
        stream.getTracks().forEach((t) => t.stop());
        void ctx.close();
      } catch {
        /* allaqachon yopilgan */
      }
    }
  };
}
