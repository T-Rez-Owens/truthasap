import type { Pcm } from '../types';
export function encodeWav(pcm:Pcm):ArrayBuffer{
 if(!Number.isInteger(pcm.sampleRate)||pcm.sampleRate<8000||pcm.sampleRate>192000||!pcm.samples.length||pcm.samples.some(x=>!Number.isFinite(x)))throw new Error('Cannot export invalid PCM.');
 const buffer=new ArrayBuffer(44+pcm.samples.length*2),view=new DataView(buffer);
 const text=(at:number,value:string)=>{for(let i=0;i<value.length;i++)view.setUint8(at+i,value.charCodeAt(i));};
 text(0,'RIFF');view.setUint32(4,buffer.byteLength-8,true);text(8,'WAVE');text(12,'fmt ');view.setUint32(16,16,true);view.setUint16(20,1,true);view.setUint16(22,1,true);view.setUint32(24,pcm.sampleRate,true);view.setUint32(28,pcm.sampleRate*2,true);view.setUint16(32,2,true);view.setUint16(34,16,true);text(36,'data');view.setUint32(40,pcm.samples.length*2,true);
 pcm.samples.forEach((x,i)=>{const clamped=Math.max(-1,Math.min(1,x));view.setInt16(44+i*2,Math.round(clamped*(clamped<0?32768:32767)),true);});
 return buffer;
}
