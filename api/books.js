export default async function handler(req,res){
  res.setHeader('Cache-Control','private, no-store');
  if(req.method!=='GET'){res.setHeader('Allow','GET');return res.status(405).json({error:'Method not allowed'});}
  // Reject cross-site browser requests and require a JWT accepted by the owner-scoped Data API.
  if(req.headers['sec-fetch-site']==='cross-site')return res.status(403).json({error:'Cross-site request rejected'});
  const q=typeof req.query.q==='string'?req.query.q.trim():'';
  if(!q||q.length>200)return res.status(400).json({error:'Enter a search query (1–200 characters)'});
  const bearer=req.headers.authorization;
  const dataUrl=process.env.VITE_NEON_DATA_API_URL;
  if(!dataUrl)return res.status(503).json({error:'Neon Data API is not configured'});
  if(typeof bearer!=='string'||!/^Bearer [A-Za-z0-9_.-]+$/.test(bearer)||bearer.length>8192)return res.status(401).json({error:'Sign in to search books'});
  try{
    const checkUrl=new URL(dataUrl.replace(/\/$/,'')+'/books');
    checkUrl.searchParams.set('select','id');checkUrl.searchParams.set('limit','1');
    const auth=await fetch(checkUrl,{headers:{Authorization:bearer},signal:AbortSignal.timeout(8000)});
    if(!auth.ok)return res.status(auth.status>=500?503:401).json({error:'Unable to verify your session'});
  }catch{return res.status(503).json({error:'Unable to verify your session'});}
  const key=process.env.GOOGLE_BOOKS_API_KEY;
  if(!key)return res.status(503).json({error:'Google Books API key is not configured'});
  const url=new URL('https://www.googleapis.com/books/v1/volumes');
  url.searchParams.set('q',q);url.searchParams.set('maxResults','12');url.searchParams.set('key',key);
  try{
    const response=await fetch(url,{signal:AbortSignal.timeout(10000)});
    if(!response.ok)return res.status(response.status===429?429:502).json({error:'Google Books search unavailable'});
    return res.status(200).json(await response.json());
  }catch{return res.status(502).json({error:'Google Books search unavailable'});}
}
