import { useEffect,useRef,useState } from 'react';
import abcjs from 'abcjs';
import type { Song } from './types';
import { toAbc } from './notation';
export function ScoreView({song,onSelectEvent}:{song:Song;onSelectEvent?:(id:string)=>void}){
 const host=useRef<HTMLDivElement>(null),[error,setError]=useState('');
 useEffect(()=>{if(!host.current)return;host.current.replaceChildren();try{abcjs.renderAbc(host.current,toAbc(song),{responsive:'resize',add_classes:true});setError('');}catch(reason){setError(`Notation unavailable: ${String(reason)}`);}return()=>host.current?.replaceChildren();},[song]);
 return <div className="pw-score"><div ref={host} aria-label="Programmed melody as sheet music"/>{error&&<p role="alert">{error}</p>}
  <details><summary>Readable notes and phrase selection</summary><div className="pw-note-list">{song.events.map(e=><button type="button" key={e.id} onClick={()=>onSelectEvent?.(e.id)}>{e.spelling} · {e.durationTicks/4} beat{e.durationTicks===4?'':'s'}</button>)}</div></details></div>;
}
