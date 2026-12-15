import type { Song } from './types';
export function toAbc(song: Song): string {
  const notes = song.events.map(e => {
    let note: string;
    if (e.midi === null) note = 'z';
    else {
      const octave = Number(e.spelling.at(-1)), letter = e.spelling[0]!;
      const accidental = e.spelling.includes('#') ? '^' : e.spelling.includes('b') ? '_' : '=';
      note = accidental + (octave >= 5 ? letter.toLowerCase() : letter) +
        (octave < 4 ? ','.repeat(4-octave) : octave > 5 ? "'".repeat(octave-5) : '');
    }
    return `${note}${e.durationTicks}${(e.startTick+e.durationTicks)%(song.meter*4)===0 ? ' |' : ''}`;
  });
  return `X:1\nT:Pitch Wreck\nM:${song.meter}/4\nL:1/16\nQ:1/4=${song.tempo}\nK:C\n${notes.join(' ')}`;
}
