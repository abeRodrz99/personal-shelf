import { neon } from '@neondatabase/serverless';
import { createHash, timingSafeEqual } from 'node:crypto';

const BOOKS_LINK = 'https://shelf.abelrodrz.com/';
const ZONE = 'America/Chicago';

export function localDay(now = new Date()) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', {
    timeZone: ZONE, year: 'numeric', month: '2-digit', day: '2-digit'
  }).formatToParts(now).map(p => [p.type,p.value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
}

export async function dueLoans(sql, email, today) {
  // Bind only the specific configured Shelf account; never accept a recipient or date from HTTP.
  // The aggregate also prevents sending if the login email unexpectedly matches multiple users.
  return sql`
    WITH account AS (
      SELECT min(id::text) AS user_id FROM neon_auth."user"
      WHERE lower(email) = lower(${email}) HAVING count(*) = 1
    ), candidates AS (
      SELECT b.user_id, b.id AS book_id, b.title, b.return_date AS due_date,
             CASE WHEN b.return_date = ${today}::date THEN 0 ELSE 2 END AS days_before
      FROM public.books b JOIN account a USING (user_id)
      WHERE b.is_library AND b.return_date IN (${today}::date, ${today}::date + 2)
    )
    SELECT c.user_id, c.book_id, c.title, c.due_date::text AS due_date, c.days_before
    FROM candidates c
    WHERE NOT EXISTS (
      SELECT 1 FROM shelf_private.loan_reminder_deliveries d
      WHERE d.user_id = c.user_id AND d.book_id = c.book_id
        AND d.due_date = c.due_date AND d.days_before = c.days_before
    )
    ORDER BY c.days_before, c.book_id
    LIMIT 100
  `;
}

function keyFor(loan) {
  return 'shelf-loan/' + createHash('sha256').update(JSON.stringify([
    loan.user_id,loan.book_id,loan.due_date,Number(loan.days_before)
  ])).digest('hex');
}

export function reminderEmail(loan, from, to) {
  const title = String(loan.title).replace(/[\r\n\x00-\x1f\x7f]+/g,' ').trim().slice(0,250);
  const when = Number(loan.days_before) === 0 ? 'today' : 'in 2 days';
  const date = new Intl.DateTimeFormat('en-US',{ timeZone:ZONE, weekday:'long', month:'long', day:'numeric', year:'numeric' })
    .format(new Date(loan.due_date+'T12:00:00Z'));
  return {
    from, to:[to],
    subject: `Shelf: ${title} is due ${when}`,
    text: `Your library book is due ${when}.\n\n${title}\nReturn by ${date}.\n\nReturn or renew it with your library. Update the return date in Shelf if you renew it.\n\nOpen Shelf: ${BOOKS_LINK}`
  };
}
const wait = ms => new Promise(resolve=>setTimeout(resolve,ms));

export async function sendReminder(loan, config, fetcher = fetch) {
  const body = JSON.stringify(reminderEmail(loan, config.from, config.email));
  for (let attempt=0; attempt<3; attempt++) {
    try {
      const response = await fetcher('https://api.resend.com/emails', {
        method:'POST', headers:{
          Authorization:'Bearer '+config.apiKey, 'Content-Type':'application/json',
          'Idempotency-Key':keyFor(loan)
        }, body, signal:AbortSignal.timeout(10000)
      });
      if (response.ok) {
        const result = await response.json();
        if (typeof result.id === 'string' && result.id) return result.id;
        throw Error('Missing email ID');
      }
      if (response.status !== 429 && response.status < 500) throw Object.assign(Error('Email rejected'),{permanent:true});
      if (response.status === 429) {
        const result = await response.json().catch(()=>({}));
        if (['daily_quota_exceeded','monthly_quota_exceeded'].includes(result.name)) throw Object.assign(Error('Email quota exceeded'),{permanent:true});
      }
    } catch (error) {
      if (error.permanent || attempt===2) throw error;
    }
    if (attempt<2) await wait(600*(attempt+1));
  }
  throw Error('Email service unavailable');
}

export async function runReminders({sql,config,now=new Date(),fetcher=fetch}) {
  const loans = await dueLoans(sql,config.email,localDay(now));
  let sent=0, failed=0;
  for (const loan of loans) {
    try {
      const providerId = await sendReminder(loan,config,fetcher);
      // Provider idempotency prevents duplicates if a send succeeds but the database write fails.
      await sql`
        INSERT INTO shelf_private.loan_reminder_deliveries (user_id,book_id,due_date,days_before,provider_id)
        VALUES (${loan.user_id},${loan.book_id},${loan.due_date}::date,${loan.days_before},${providerId})
        ON CONFLICT (user_id,book_id,due_date,days_before) DO NOTHING
      `;
      sent++;
    } catch {
      failed++;
      // Never log a book title, recipient address, connection string, API key, or provider response.
      console.error('Shelf loan reminder failed.');
    }
    if (loans.length>1) await wait(550);
  }
  return {matched:loans.length,sent,failed};
}

function authorized(header, secret) {
  if (!secret || typeof header!=='string') return false;
  const a=Buffer.from(header),b=Buffer.from('Bearer '+secret);
  return a.length===b.length && timingSafeEqual(a,b);
}
export default async function handler(req,res) {
  res.setHeader('Cache-Control','no-store');
  if (req.method!=='GET') {res.setHeader('Allow','GET');return res.status(405).end();}
  if (!authorized(req.headers.authorization,process.env.CRON_SECRET)) return res.status(401).end();
  const config={
    email:process.env.SHELF_REMINDER_EMAIL?.trim(),
    from:process.env.SHELF_REMINDER_FROM?.trim(),
    apiKey:process.env.RESEND_API_KEY,
    databaseUrl:process.env.SHELF_DATABASE_URL
  };
  if (!config.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(config.email) || !config.from || !config.apiKey || !config.databaseUrl) {
    return res.status(503).json({error:'Reminder configuration required'});
  }
  try {
    const result=await runReminders({sql:neon(config.databaseUrl),config});
    return res.status(result.failed?502:200).json(result);
  } catch {
    console.error('Shelf reminder database or configuration error.');
    return res.status(500).json({error:'Reminder job failed'});
  }
}
