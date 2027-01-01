// Resolve a dictionary recording without making the browser wait to start playback.
// No API keys, credentials or user data are used by this endpoint.
export default async function handler(req,res){
  if(req.method!=='GET'){res.setHeader('Allow','GET');return res.status(405).end()}
  if(req.headers['sec-fetch-site']==='cross-site')return res.status(403).end();
  const word=typeof req.query.word==='string'?req.query.word.trim().toLowerCase():'';
  if(!word||word.length>100||!/[\p{L}]/u.test(word)||/[\x00-\x1f]/.test(word))return res.status(400).end();
  try{
    const response=await fetch('https://api.dictionaryapi.dev/api/v2/entries/en/'+encodeURIComponent(word),{signal:AbortSignal.timeout(8000)});
    if(!response.ok){res.setHeader('Cache-Control','no-store');return res.status(response.status===404?404:502).end()}
    const entries=await response.json();
    const recordings=(Array.isArray(entries)?entries:[]).flatMap(e=>e.phonetics||[]).flatMap(p=>{
      try{const url=new URL(p.audio?.startsWith('//')?'https:'+p.audio:p.audio);return url.protocol==='https:'&&['api.dictionaryapi.dev','upload.wikimedia.org','commons.wikimedia.org','ssl.gstatic.com'].includes(url.hostname)&&!url.username&&!url.password?[url.href]:[]}catch{return []}
    });
    const recording=recordings.find(x=>/[-_]us[-_.]/i.test(x))||recordings[0];
    if(!recording){res.setHeader('Cache-Control','public, max-age=300');return res.status(404).end()}
    res.setHeader('Cache-Control','public, max-age=3600, s-maxage=86400');
    res.setHeader('Location',recording);return res.status(302).end();
  }catch{res.setHeader('Cache-Control','no-store');return res.status(502).end()}
}
