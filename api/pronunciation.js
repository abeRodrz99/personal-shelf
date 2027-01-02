// Generate a short, same-origin WAV without relying on the browser's speech voices,
// third-party audio redirects, or a paid speech API.
import meSpeak from 'mespeak';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const config = require('mespeak/src/mespeak_config.json');
const voice = require('mespeak/voices/en/en-us.json');
let initialized = false;
const cache = new Map();
function pronunciation(word) {
  if (cache.has(word)) return cache.get(word);
  if (!initialized) {
    meSpeak.loadConfig(config);
    meSpeak.loadVoice(voice);
    initialized = true;
  }
  const wav = meSpeak.speak(word, { rawdata: 'buffer', speed: 145 });
  if (!Buffer.isBuffer(wav) || wav.length < 44 || wav.toString('ascii',0,4) !== 'RIFF') throw new Error('No audio generated');
  if (cache.size >= 64) cache.delete(cache.keys().next().value);
  cache.set(word,wav);
  return wav;
}
export default function handler(req,res) {
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.setHeader('Allow','GET, HEAD'); return res.status(405).end(); }
  if (req.headers['sec-fetch-site'] === 'cross-site') return res.status(403).end();
  const word = typeof req.query.word === 'string' ? req.query.word.trim().toLowerCase() : '';
  // Only short words/phrases, not arbitrary text or eSpeak control syntax.
  if (!word || word.length > 80 || !/^[\p{L}\p{M}][\p{L}\p{M} ’'-]*$/u.test(word)) return res.status(400).end();
  try {
    const audio = pronunciation(word);
    res.setHeader('Content-Type','audio/wav');
    res.setHeader('Accept-Ranges','bytes');
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('Cache-Control','public, max-age=86400, s-maxage=604800');
    const range = req.headers.range;
    if (range) {
      const match = /^bytes=(\d*)-(\d*)$/.exec(range);
      let start, end;
      if (match && (match[1] || match[2])) {
        if (!match[1]) { start = Math.max(0,audio.length-Number(match[2])); end = audio.length-1; }
        else { start = Number(match[1]); end = match[2] === '' ? audio.length-1 : Math.min(Number(match[2]),audio.length-1); }
      }
      if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start < 0 || start > end || start >= audio.length) {
        res.setHeader('Content-Range','bytes */'+audio.length);
        res.setHeader('Cache-Control','no-store');
        return res.status(416).end();
      }
      res.setHeader('Content-Range',`bytes ${start}-${end}/${audio.length}`);
      res.setHeader('Content-Length',String(end-start+1));
      // Do not let a partial iOS probe poison the shared full-audio cache.
      res.setHeader('Cache-Control','private, max-age=86400');
      return res.status(206).end(req.method==='HEAD'?undefined:audio.subarray(start,end+1));
    }
    res.setHeader('Content-Length',String(audio.length));
    return res.status(200).end(req.method==='HEAD'?undefined:audio);
  } catch {
    res.setHeader('Cache-Control','no-store');
    return res.status(500).end();
  }
}
