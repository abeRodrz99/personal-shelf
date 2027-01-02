import { createClient } from '@neon/neon-js';

const authUrl = import.meta.env.VITE_NEON_AUTH_URL;
const dataUrl = import.meta.env.VITE_NEON_DATA_API_URL;
export const configured = Boolean(authUrl && dataUrl);
let currentBearer=null;
export let metadataAvailable=false;
export const client = configured ? createClient({auth:{url:authUrl},dataApi:{url:dataUrl,options:{global:{fetch:async (input,init)=>{
  const headers=new Headers(input instanceof Request?input.headers:undefined);
  new Headers(init?.headers).forEach((value,key)=>headers.set(key,value));
  const bearer=headers.get('authorization');if(bearer)currentBearer=bearer;
  return fetch(input,init);
}}}}}) : null;
export async function searchBooks(q,source='google',signal){
  // A fresh authenticated Data API request provides the SDK's current JWT.
  if(signal?.aborted)throw new DOMException('Aborted','AbortError');
  if(!currentBearer)check(await client.from('books').select('id').limit(1));
  if(!currentBearer)throw Error('Sign in again to search books');
  const url='/api/books?source='+encodeURIComponent(source)+'&q='+encodeURIComponent(q);
  const request=()=>fetch(url,{headers:{Authorization:currentBearer},signal});
  let response=await request();
  if(response.status===401&&!signal?.aborted){check(await client.from('books').select('id').limit(1));response=await request()}
  return response;
}
export const emptyLibrary = () => ({books:[],updates:[],notes:[],words:[],lists:[],baselines:{}});
const nullable = v => v === '' || v == null ? null : v;
// Keep existing vocabulary schema compatible; decode legacy context as plain text.
const vocabLocationPrefix='SHELF_VOCAB_LOCATION_V1\n';
export function encodeVocabContext(word) {
  const page=Number(word.page);
  if(!Number.isSafeInteger(page)||page<1)return nullable(word.context);
  return vocabLocationPrefix+JSON.stringify({page,context:String(word.context||'')});
}
export function decodeVocabContext(value) {
  const raw=typeof value==='string'?value:'';
  if(raw.startsWith(vocabLocationPrefix)){try{const item=JSON.parse(raw.slice(vocabLocationPrefix.length));if(Number.isSafeInteger(item.page)&&item.page>0&&typeof item.context==='string')return {page:item.page,context:item.context}}catch{}}
  return {context:raw};
}
const date = v => /^\d{4}-\d{2}-\d{2}$/.test(v || '') ? v : null;
const stamp = v => Number.isFinite(Number(v)) && v != null ? new Date(Number(v)).toISOString() : null;
const tables = ['books','reading_updates','notes','vocabulary','lists','list_books','user_settings'];
const keys = {books:['id'],reading_updates:['id'],notes:['id'],vocabulary:['id'],lists:['id'],list_books:['list_id','book_id'],user_settings:['user_id']};
const rowKey = (t,r) => JSON.stringify(keys[t].map(k=>r[k]));
const check = ({data,error}) => {if(error) throw new Error(error.message || 'Database request failed');return data;};

export function rowsFor(data, settings, user) {
  const own = r => ({user_id:user,...r});
  const books = data.books.map(b => {
    const base = data.baselines[b.id];
    return own({id:b.id,title:b.title,author:b.author,format:b.format,status:b.status,total:Number(b.total),progress:Number(b.progress),google_id:nullable(b.googleId),isbn:nullable(b.isbn),image:nullable(b.image),color:nullable(b.color),added_on:date(b.addedAt),...(metadataAvailable?{is_library:!!b.isLibrary,return_date:b.isLibrary?date(b.returnDate):null,description:nullable(b.description),cover_source:nullable(b.coverSource),description_source:nullable(b.descriptionSource),hardcover_id:nullable(b.hardcoverId)}:{}),baseline_date:date(base?.date),baseline_progress:base?.progress??null,baseline_status:base?.status??null,baseline_format:base?.format??null});
  });
  return {
    books,
    reading_updates:data.updates.map(u=>own({id:u.id,book_id:u.bookId,logged_on:u.date,format:u.format,progress:Number(u.progress),created_at:stamp(u.createdAt)||new Date(u.date+'T12:00:00Z').toISOString()})),
    notes:data.notes.map(n=>own({id:n.id,book_id:nullable(n.bookId),note_text:n.text,location:nullable(n.location),noted_on:n.date})),
    vocabulary:data.words.map(w=>own({id:w.id,book_id:nullable(w.bookId),word:w.word,definition:w.definition,context:encodeVocabContext(w),added_on:w.date})),
    lists:data.lists.map((l,i)=>own({id:l.id,name:l.name,sort_order:i})),
    list_books:data.lists.flatMap(l=>l.bookIds.map((id,i)=>own({list_id:l.id,book_id:id,sort_order:i}))),
    user_settings:[own({theme:settings.theme||'system',accent_color:nullable(settings.accent)})]
  };
}
export function libraryFrom(r) {
  const data=emptyLibrary();
  data.books=r.books.map(b=>({id:b.id,title:b.title,author:b.author,format:b.format,status:b.status,total:b.total,progress:b.progress,googleId:b.google_id,isbn:b.isbn,image:b.image,color:b.color,addedAt:b.added_on,isLibrary:!!b.is_library,returnDate:b.return_date,description:b.description,coverSource:b.cover_source,descriptionSource:b.description_source,hardcoverId:b.hardcover_id}));
  for(const b of r.books) if(b.baseline_date) data.baselines[b.id]={date:b.baseline_date,progress:b.baseline_progress,status:b.baseline_status,format:b.baseline_format};
  data.updates=r.reading_updates.map(u=>({id:u.id,bookId:u.book_id,date:u.logged_on,format:u.format,progress:u.progress,createdAt:Date.parse(u.created_at)}));
  data.notes=r.notes.map(n=>({id:n.id,bookId:n.book_id||'',text:n.note_text,location:n.location||'',date:n.noted_on}));
  data.words=r.vocabulary.map(w=>({id:w.id,bookId:w.book_id||'',word:w.word,definition:w.definition,...decodeVocabContext(w.context),date:w.added_on}));
  data.lists=r.lists.sort((a,b)=>a.sort_order-b.sort_order).map(l=>({id:l.id,name:l.name,bookIds:r.list_books.filter(x=>x.list_id===l.id).sort((a,b)=>a.sort_order-b.sort_order).map(x=>x.book_id)}));
  return {data,settings:{theme:r.user_settings[0]?.theme||'system',accent:r.user_settings[0]?.accent_color||null}};
}
async function readTable(table,user) {
  const result=[];
  for(let offset=0;;offset+=500){
    const rows=check(await client.from(table).select('*').eq('user_id',user).order('created_at',{ascending:false}).order(keys[table][0],{ascending:true}).range(offset,offset+499));
    result.push(...rows);
    if(rows.length<500) return result;
  }
}
export async function loadLibrary(user) {
  const rows=Object.fromEntries(await Promise.all(tables.map(async t=>[t,await readTable(t,user)])));
  // Existing libraries remain writable if the optional catalog migration has not run yet.
  // Check explicitly even for a new account without any books.
  const probe=await client.from('books').select('is_library,return_date,description,cover_source,description_source,hardcover_id').limit(1);
  metadataAvailable=!probe.error;
  if(probe.error&&!/column|schema cache/i.test(probe.error.message||'')&&!['42703','PGRST204'].includes(probe.error.code))check(probe);
  const result=libraryFrom(rows);
  return {...result,baseline:rowsFor(result.data,result.settings,user),hasSettings:rows.user_settings.length>0};
}
export async function saveDiff(user,before,after) {
  // Only changed rows are written; never replace the entire remote library.
  // Parents are upserted first; children deleted first to respect foreign keys.
  for(const t of tables){
    const old=new Map(before[t].map(r=>[rowKey(t,r),r]));
    const changed=after[t].filter(r=>JSON.stringify(old.get(rowKey(t,r)))!==JSON.stringify(r));
    const size=t==='books'?10:100;for(let i=0;i<changed.length;i+=size){
      check(await client.from(t).upsert(changed.slice(i,i+size),{onConflict:[...new Set(['user_id',...keys[t]])].join(',')}));
    }
  }
  for(const t of [...tables].reverse()){
    const keep=new Set(after[t].map(r=>rowKey(t,r)));
    for(const row of before[t]) if(!keep.has(rowKey(t,row))){
      let q=client.from(t).delete().eq('user_id',user);
      for(const k of keys[t]) if(k!=='user_id') q=q.eq(k,row[k]);
      check(await q);
    }
  }
}
