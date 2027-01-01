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
  if(req.query.source==='hardcover'){
    try{return res.status(200).json({items:await hardcoverSearch(q)});}
    catch(e){return res.status(e.status||502).json({error:e.status===503?'Hardcover API key is not configured':'Hardcover search unavailable'});}
  }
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

async function hardcoverGraphQL(query,variables){
  const key=process.env.HARDCOVER_API_KEY;
  if(!key)throw Object.assign(new Error('Missing key'),{status:503});
  const response=await fetch('https://api.hardcover.app/v1/graphql',{
    method:'POST',headers:{'Content-Type':'application/json','Authorization':key.startsWith('Bearer ')?key:'Bearer '+key},
    body:JSON.stringify({query,variables}),signal:AbortSignal.timeout(10000)
  });
  if(!response.ok)throw Object.assign(new Error('Hardcover request failed'),{status:response.status===429?429:502});
  const body=await response.json();if(body.errors?.length||!body.data)throw new Error('Hardcover request failed');
  return body.data;
}

async function hardcoverSearch(q){
  const hit=await hardcoverGraphQL('query Search($q: String!) { search(query:$q, query_type:"Book", per_page:12, page:1) { ids results } }',{q});
  let raw=hit.search?.results;
  if(typeof raw==='string'){try{raw=JSON.parse(raw)}catch{raw=null}}
  const documents=Array.isArray(raw)?raw.map(x=>x.document||x):Array.isArray(raw?.hits)?raw.hits.map(x=>x.document||x):[];
  const ids=[...new Set((hit.search?.ids||documents.map(d=>d.id)).map(Number).filter(n=>Number.isInteger(n)&&n>0))].slice(0,12);
  if(!ids.length)return [];
  const details=await hardcoverGraphQL('query Books($ids:[Int!]!) { books(where:{id:{_in:$ids}}) { id title description pages cached_image contributions { author { name } } } }',{ids});
  const byId=new Map((details.books||[]).map(b=>[Number(b.id),b]));
  return ids.map(id=>{
    const b=byId.get(id),d=documents.find(x=>Number(x.id)===id)||{};
    if(!b&&!d.title)return null;
    let image=b?.cached_image?.url||d.image?.url||d.image||'';
    if(typeof image!=='string'||!/^https?:\/\//i.test(image))image='';
    const authors=(b?.contributions||[]).map(x=>x.author?.name).filter(Boolean);
    return {hardcoverId:String(id),title:b?.title||d.title,author:(authors.length?[...new Set(authors)]:(Array.isArray(d.author_names)?d.author_names:[d.author_names].filter(Boolean))).join(', ')||'Unknown author',total:b?.pages||d.pages||0,image:image.replace(/^http:/,'https:'),description:b?.description||d.description||'',isbn:(Array.isArray(d.isbns)?d.isbns:[]).find(x=>/^\d{13}$/.test(x))||''};
  }).filter(Boolean);
}
