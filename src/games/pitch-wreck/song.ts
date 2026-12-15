import { failure, type Song, type SongEvent, type Result } from './types';
import { RULES, midiHz } from './rules';
const durations = new Set([0.25, 0.5, 0.75, 1, 1.5, 2, 3, 4]);
const pitches: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
export const beatSeconds = (song: Song): number => 60 / song.tempo;
export const tickSeconds = (song: Song, tick: number): number => tick / 4 * beatSeconds(song);
export const songSeconds = (song: Song): number => tickSeconds(song, song.totalTicks);
function makeSong(tempo: number, meter: 2|3|4, events: readonly SongEvent[]): Song {
  return Object.freeze({ schemaVersion: 1, tempo, meter, events: Object.freeze(events),
    id: JSON.stringify([1, tempo, meter, events.map(e => [e.midi, e.durationTicks])]),
    totalTicks: events.reduce((n,e) => n + e.durationTicks, 0),
    soundingTicks: events.reduce((n,e) => n + (e.midi === null ? 0 : e.durationTicks), 0) });
}
export function parseSong(text: string): Result<Song> {
  let tempo = 100, meter: 2|3|4 = 4, tick = 0, measure = 0, notes = 0, body = false, endedOnBar = false;
  const headers = new Set<string>(), events: SongEvent[] = [];
  const bad = (reason: string, line: number, column: number, token: string) =>
    failure('INVALID_SONG', 'song text', reason, 'Use C4:1 for one quarter-note beat; separate full measures with |.', { line, column, token });
  if (text.length > 10000) return bad('Song text is too long.', 1, 1, '');
  const lines = text.replace(/\r\n?/g, '\n').split('\n');
  for (let l = 0; l < lines.length; l++) {
    const line = lines[l]!;
    if (!line.trim()) continue;
    const header = /^\s*(tempo|meter|key)\s*:\s*(.*?)\s*$/.exec(line);
    if (header) {
      const key = header[1]!, value = header[2]!;
      if (body || headers.has(key)) return bad('Headers must appear once, before the notes.', l+1, 1, key);
      headers.add(key);
      if (key === 'tempo') {
        if (!/^\d+$/.test(value) || Number(value) < 40 || Number(value) > 200) return bad('Tempo must be an integer from 40 to 200.', l+1,1,value);
        tempo = Number(value);
      }
      if (key === 'meter') {
        if (!/^[234]\/4$/.test(value)) return bad('Use meter 2/4, 3/4 or 4/4.', l+1,1,value);
        meter = Number(value[0]) as 2|3|4;
      }
      if (key === 'key' && value !== 'C') return bad('Use key C and write accidentals explicitly, such as F#4 or Bb4.', l+1,1,value);
      continue;
    }
    body = true;
    for (const match of line.matchAll(/\||[^\s|]+/g)) {
      const token = match[0], column = match.index! + 1;
      if (token === '|') {
        if (measure !== meter * 4) return bad(`This measure contains ${measure/4} beats; it needs ${meter}.`,l+1,column,token);
        measure = 0; endedOnBar = true; continue;
      }
      endedOnBar = false;
      const note = /^(R|[A-G](?:#|b)?[2-7]):(\d+(?:\.\d+)?)$/.exec(token);
      if (!note || !durations.has(Number(note[2]))) return bad('Unknown note or unsupported duration.', l+1,column,token);
      const spelling = note[1]!, durationTicks = Number(note[2]) * 4;
      const midi = spelling === 'R' ? null : (Number(spelling.at(-1)) + 1) * 12 + pitches[spelling[0]!]! +
        (spelling.includes('#') ? 1 : spelling.includes('b') ? -1 : 0);
      if (midi !== null && (midi < RULES.minMidi || midi > RULES.maxMidi)) return bad('Notes must be between C2 and C7.',l+1,column,token);
      measure += durationTicks;
      if (measure > meter * 4) return bad('Too many beats in this measure. Add a barline or shorten a note.',l+1,column,token);
      if (midi !== null && ++notes > RULES.maxNotes) return bad('A song may contain at most 64 sounding notes.',l+1,column,token);
      events.push(Object.freeze({ id: `n${events.length}`, spelling, midi, startTick: tick, durationTicks,
        source: Object.freeze({ line:l+1,column,token }) }));
      tick += durationTicks;
      if (tick / 4 * 60 / tempo > RULES.maxSeconds + 1e-6) return bad('A song may last at most 60 seconds.',l+1,column,token);
    }
  }
  if (!notes) return bad('Add at least one sounding note.', 1,1,'');
  if (!endedOnBar && measure !== meter*4) return bad(`The last measure needs ${meter} beats.`,lines.length,1,'');
  return { ok:true, value:makeSong(tempo,meter,events) };
}
export function songWarnings(song: Song): readonly string[] {
  const warnings: string[] = [];
  if (song.events.some(e => e.midi !== null && midiHz(e.midi) > RULES.maxHz)) warnings.push('Some written notes exceed the pitch detector range; transpose lower for scored play.');
  if (song.events.some(e => e.midi !== null && tickSeconds(song,e.durationTicks) < 0.15)) warnings.push('Very short notes may not contain enough stable audio to verify.');
  return warnings;
}
export function transposeSong(song: Song, semitones: number): Result<Song> {
  if (!Number.isInteger(semitones)) return failure('INVALID_SONG','transpose','Choose a whole number of semitones.','Use the octave buttons.');
  const names = ['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'];
  const events = song.events.map(e => {
    const midi = e.midi === null ? null : e.midi + semitones;
    return Object.freeze({ ...e, midi, spelling: midi === null ? 'R' : `${names[((midi%12)+12)%12]}${Math.floor(midi/12)-1}` });
  });
  if (events.some(e => e.midi !== null && (e.midi < 36 || e.midi > 96))) return failure('INVALID_SONG','transpose','That octave would leave C2-C7.','Choose a smaller transposition.');
  return { ok:true, value:makeSong(song.tempo,song.meter,events) };
}
export function songText(song: Song): string {
  const tokens = song.events.map(e => `${e.spelling}:${e.durationTicks/4}${(e.startTick+e.durationTicks)%(song.meter*4)===0?' |':''}`);
  return `tempo: ${song.tempo}\nmeter: ${song.meter}/4\nkey: C\n\n${tokens.join(' ').replace(/ \|$/, '')}`;
}
