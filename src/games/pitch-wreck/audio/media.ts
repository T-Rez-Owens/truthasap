export function stopStream(stream: MediaStream): void { stream.getTracks().forEach(track=>track.stop()); }
export function acquireMicrophone(signal: AbortSignal, media: Pick<MediaDevices,'getUserMedia'> = navigator.mediaDevices): Promise<MediaStream> {
  return new Promise((resolve,reject)=> {
    let cancelled=signal.aborted;
    const abort=()=>{cancelled=true; signal.removeEventListener('abort',abort); reject(new DOMException('Capture cancelled.','AbortError'));};
    if(cancelled) {abort();return;}
    if(!media?.getUserMedia) {reject(new Error('Microphone capture requires localhost or HTTPS and a supported browser.'));return;}
    signal.addEventListener('abort',abort,{once:true});
    media.getUserMedia({audio:{channelCount:1,echoCancellation:false,noiseSuppression:false,autoGainControl:false}})
      .then(stream=> {signal.removeEventListener('abort',abort); if(cancelled||signal.aborted){stopStream(stream);return;} resolve(stream);},
        error=>{signal.removeEventListener('abort',abort);reject(error);});
  });
}
