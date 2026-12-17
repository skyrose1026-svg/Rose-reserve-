import {original,report,today,type State,type Entry,type evaluate} from './model'

function localDate(day:string,offset=0){
 const date=new Date(day+'T12:00')
 date.setDate(date.getDate()+offset)
 return date.toLocaleDateString('sv-SE')
}

export function weeklyReview(m:ReturnType<typeof evaluate>,now=today()){
 const {s}=m
 const start=localDate(now,-((new Date(now+'T12:00').getDay()+6)%7))
 const end=localDate(start,6),through=localDate(now,6)
 const receipts=s.entries.filter(e=>e.kind==='Income'&&e.date>=start&&e.date<=end)
 const uncategorized=s.entries.filter(e=>e.kind==='Expense'&&e.category.toLowerCase()==='uncategorized')
 const overdue=s.payments.filter(p=>!p.canceled&&p.date&&p.date<now&&m.left[p.id]>0)
 const bills=s.bills.filter(b=>!b.paused).map(b=>({bill:b,due:m.due(b,now)}))
  .filter(x=>x.due<=through).sort((a,b)=>a.due.localeCompare(b.due))
 return {start,end,through,receipts,income:report(s,receipts).income,uncategorized,overdue,bills,complete:s.checkins.includes(start)}
}

function summarize(s:State,start:string,end:string){
 const records=s.entries.filter(e=>e.date>=start&&e.date<=end&&
  ['Income','Expense','Refund','Buy','Sell','Fund','Release'].includes(e.kind))
 const totals={...report(s,records),funding:0,withdrawals:0}
 const categories=new Map<string,{gross:number,refunds:number,net:number}>()
 for(const e of records){
  if(e.kind==='Fund')totals.funding+=e.amount
  if(e.kind==='Release')totals.withdrawals+=e.amount
  if(e.kind!=='Expense'&&e.kind!=='Refund')continue
  const o:Entry=original(s,e)
  if(o.kind!=='Expense')continue
  const row=categories.get(o.category)??{gross:0,refunds:0,net:0}
  if(e.kind==='Expense')row.gross+=e.amount
  else row.refunds+=e.amount
  row.net=row.gross-row.refunds
  categories.set(o.category,row)
 }
 return {start,end,records,totals,categories}
}

export function monthlyReview(s:State,now=today()){
 const current=now.slice(0,7)
 if(s.month>current)return null
 const partial=s.month===current,start=s.month+'-01'
 const previousEnd=localDate(start,-1)
 const previousStart=previousEnd.slice(0,7)+'-01'
 const next=new Date(start+'T12:00')
 next.setMonth(next.getMonth()+1)
 const end=partial?now:localDate(next.toLocaleDateString('sv-SE'),-1)
 const priorEnd=partial?previousEnd.slice(0,8)+[now.slice(-2),previousEnd.slice(-2)].sort()[0]:previousEnd
 return {partial,period:summarize(s,start,end),prior:summarize(s,previousStart,priorEnd)}
}
