import {z} from 'zod'
import Decimal from 'decimal.js'
Decimal.set({precision:60,rounding:Decimal.ROUND_HALF_UP})
export function check(ok:unknown,msg:string):asserts ok {if(!ok) throw Error(msg)}
export const today=()=>new Date().toLocaleDateString('sv-SE')
export const month=()=>today().slice(0,7)
export const usd=(n:number)=>new Decimal(n).div(100).toNumber().toLocaleString('en-US',{style:'currency',currency:'USD'})
const limit=9999999999999
const cash=z.int().min(0).max(limit),positive=cash.min(1)
export function cents(s:string,zero=false){
 check(/^\d{1,11}(\.\d{1,2})?$/.test(s||'0'),'Enter USD with up to two decimal places.')
 const n=Number(new Decimal(s||0).mul(100))
 check((zero||n>0)&&n<=limit,'Enter a positive amount within $99,999,999,999.99.')
 return n
}
const id=z.uuid(),ref=id.or(z.literal('')),date=z.iso.date().refine(s=>s>='1000-01-01'&&s<'9999-01-01'),past=date.refine(s=>s<=today(),'Use expected payments or bill reminders for future dates.'),str=z.string().max(4000),name=str.trim().min(1).max(120)
const decimal=z.string().regex(/^\d{1,12}(\.\d{1,12})?$/,'Use up to 12 digits on each side of the decimal.').refine(v=>Number(v)>0,'Enter a positive decimal.')
export const stamp=()=>({id:crypto.randomUUID(),created:new Date().toISOString(),updated:new Date().toISOString()})
const meta={id,created:z.iso.datetime(),updated:z.iso.datetime()}
const base={...meta,date:past,notes:str}
const movement={...base,amount:positive}
const trade={...base,asset:id,quantity:decimal}
const entry=z.discriminatedUnion('kind',[
z.strictObject({...movement,kind:z.literal('Opening')}),
z.strictObject({...movement,kind:z.literal('Income'),templated:z.boolean().optional(),source:name,client:str,project:ref,payment:ref}),
z.strictObject({...movement,kind:z.literal('Expense'),templated:z.boolean().optional(),merchant:str.optional(),tags:str.optional(),category:name,account:ref,project:ref,bill:ref,due:date.or(z.literal(''))}),
z.strictObject({...movement,kind:z.literal('Refund'),original:id,account:ref}),
z.strictObject({...movement,kind:z.literal('Dividend'),asset:id,gross:positive,withholding:cash,account:id}),
z.strictObject({...movement,kind:z.literal('Move'),from:ref,to:ref}),
z.strictObject({...movement,kind:z.literal('Preset'),receipt:ref,parts:z.array(z.strictObject({account:id,amount:cash}))}),
z.strictObject({...movement,kind:z.literal('Fund'),goal:id,from:ref}),
z.strictObject({...movement,kind:z.literal('Release'),goal:id}),
z.strictObject({...trade,kind:z.literal('Holding'),amount:cash}),
z.strictObject({...trade,kind:z.enum(['Buy','Sell']),price:decimal,fees:cash,account:id}),
z.strictObject({...base,kind:z.literal('Skip'),bill:id,due:date})
])
export type Entry=z.infer<typeof entry>
export const designs=['Glass jar','Classic piggy bank','Ceramic pig','Metal cashbox','Personal safe','Vault']
const templateBase={...meta,name,archived:z.boolean(),amount:positive.optional(),project:ref,notes:str}
const template=z.discriminatedUnion('kind',[
 z.strictObject({...templateBase,kind:z.literal('Income'),source:name,client:str}),
 z.strictObject({...templateBase,kind:z.literal('Expense'),category:name,account:ref,merchant:str,tags:str})
])
export type Template=z.infer<typeof template>
export const achievements={
 'first-allocation':'First budget allocation',
 'first-goal':'First completed savings goal',
 'first-backup':'First JSON backup generated'
} as const
export type Achievement=keyof typeof achievements
export function safeManagementUrl(input:string){
 if(!/^https?:\/\//i.test(input))return false
 try{
  const url=new URL(input)
  return ['http:','https:'].includes(url.protocol)&&!!url.hostname&&!url.username&&!url.password
 }catch{return false}
}
export const watchStatuses=['Watching','Researching','Interested'] as const
const journal=z.strictObject({
 why:str,risks:str,questions:str,review:date.or(z.literal('')),
 sources:z.array(str.refine(safeManagementUrl,'Use HTTP or HTTPS source links without credentials.')),
 targetPrice:decimal.or(z.literal(''))
})
const schema=z.strictObject({
 version:z.literal(7),
 groups:z.array(z.strictObject({...meta,name})),
 watchlist:z.array(z.strictObject({asset:id,group:ref,status:z.enum(watchStatuses)})),
 checkins:z.array(date.refine(d=>new Date(d+'T12:00').getDay()===1,'Use the Monday of the check-in week.')).refine(days=>new Set(days).size===days.length,'Duplicate check-in week.'),
 achievements:z.array(z.enum(Object.keys(achievements) as Achievement[])).max(3).refine(ids=>new Set(ids).size===ids.length,'Duplicate achievement.'),
 trackers:z.array(z.strictObject({...meta,field:z.enum(['Category','Merchant','Tag']),name,threshold:cash.optional()})),
 templates:z.array(template),demo:z.boolean(),name:str,setup:z.boolean(),theme:z.enum(['system','light','dark']),motion:z.boolean(),month:z.string().regex(/^[1-9]\d{3}-(0[1-9]|1[012])$/),
 selected:ref,design:z.int().min(0).max(5),thresholds:z.array(cash).length(6),unlocked:z.array(z.boolean()).length(6),
 accounts:z.array(z.strictObject({...meta,name,rate:z.int().min(0).max(10000),purpose:z.enum(['ordinary','bills','investment']).optional(),ready:z.boolean().optional(),saving:z.boolean(),archived:z.boolean()})),
 goals:z.array(z.strictObject({...meta,name,archived:z.boolean().optional(),target:positive,date:date.or(z.literal('')),color:z.string().regex(/^#[a-f\d]{6}$/i),account:id})),
 projects:z.array(z.strictObject({...meta,name,client:str,hours:z.number().min(0).max(1e7),notes:str})),
 payments:z.array(z.strictObject({...meta,name,project:ref,amount:positive,date:date.or(z.literal('')),notes:str,canceled:z.boolean()})),
 bills:z.array(z.strictObject({...meta,name,category:name,amount:positive,frequency:z.enum(['weekly','monthly','yearly']),date,paused:z.boolean(),
  subscription:z.boolean().optional(),purpose:str.optional(),preferred:ref.optional(),
  url:str.refine(v=>!v||safeManagementUrl(v),'Use an HTTP or HTTPS link without credentials.').optional(),
  decision:z.enum(['','Keep','Review','Intend to cancel']).optional()})),
 assets:z.array(z.strictObject({...meta,name,
 exchange:z.string().trim().toUpperCase().max(40).optional(),assetType:z.enum(['Unknown','Stock','ETF']).optional(),
 sector:z.string().trim().max(120).optional(),journal:journal.optional(),symbol:z.string().regex(/^[A-Z][A-Z0-9.-]{0,14}$/),notes:str,price:decimal.or(z.literal('')),asOf:past.or(z.literal(''))})),
 entries:z.array(entry),
 corporateActions:z.array(z.strictObject({...meta,asset:id,date,kind:z.enum(['Split','Merger','Other']),notes:str}))
})
export type State=z.infer<typeof schema>
export type Asset=State['assets'][number]
export const ticker=(a:Asset)=>a.exchange?a.symbol+' · '+a.exchange:a.symbol
export type Bill=State['bills'][number]
export const blank=():State=>({version:7,groups:[],watchlist:[],checkins:[],achievements:[],trackers:[],templates:[],name:'',setup:false,demo:false,theme:'system',motion:true,month:month(),selected:'',design:0,thresholds:[0,10000,50000,100000,500000,1000000],unlocked:[true,false,false,false,false,false],
accounts:['Car and transportation','General savings','Rose Ridge','Website and AI business','Personal spending'].map((name,i)=>({...stamp(),name,rate:[3000,2000,2500,1500,1000][i],saving:i===1,archived:false})),goals:[],projects:[],payments:[],bills:[],assets:[],entries:[],corporateActions:[]})
export function split(s:State,n:number){
 const items=s.accounts.filter(a=>!a.archived).map(a=>({account:a.id,amount:Math.floor(n/10000)*a.rate+Math.floor(n%10000*a.rate/10000),rem:n%10000*a.rate%10000}))
 const rest=n-items.reduce((v,x)=>v+x.amount,0)
 items.slice().sort((a,b)=>b.rem-a.rem).slice(0,rest).forEach(a=>a.amount++)
 return items.map(({account,amount})=>({account,amount}))
}
export function splitWithInvestment(s:State,total:number,investment:number){
 check(investment<=total,'Investment funding cannot exceed the allocation amount.')
 const active=s.accounts.filter(a=>!a.archived)
 const investmentAccounts=active.filter(a=>a.purpose==='investment')
 const otherAccounts=active.filter(a=>a.purpose!=='investment')
 const distribute=(accounts:typeof active,n:number)=>{
  const weight=accounts.reduce((sum,a)=>sum+a.rate,0)
  check(!n||weight>0,'Set allocation percentages for every group receiving funds.')
  const items=accounts.map((a,index)=>{
   const amount=weight?Math.floor(n/weight)*a.rate+Math.floor(n%weight*a.rate/weight):0
   return {account:a.id,amount,rem:weight?n%weight*a.rate%weight:0,index}
  })
  const rest=n-items.reduce((sum,item)=>sum+item.amount,0)
  items.slice().sort((a,b)=>b.rem-a.rem||a.index-b.index).slice(0,rest).forEach(item=>item.amount++)
  return items.map(({account,amount})=>({account,amount}))
 }
 const parts=[...distribute(investmentAccounts,investment),...distribute(otherAccounts,total-investment)]
 const byAccount=new Map(parts.map(part=>[part.account,part.amount]))
 return active.map(account=>({account:account.id,amount:byAccount.get(account.id)??0}))
}
export const annualEquivalent=(b:Bill)=>b.amount*({weekly:52,monthly:12,yearly:1}[b.frequency])
export const occurrenceId=(bill:string,due:string)=>bill+due
export function advance(b:Bill,d:string){
 const x=new Date(d+'T12:00:00')
 if(b.frequency==='weekly')x.setDate(x.getDate()+7)
 else{
 x.setDate(1);x.setMonth(x.getMonth()+(b.frequency==='monthly'?1:12))
 x.setDate(Math.min(+b.date.slice(-2),new Date(x.getFullYear(),x.getMonth()+1,0).getDate()))
 }
 return x.toLocaleDateString('sv-SE')
}
export const find=<T extends {id:string}>(items:T[],key:string)=>{const a=items.find(x=>x.id===key);check(a,'Missing linked record. Remove or reassign related records first.');return a}
export const accountName=(s:State,k:string)=>k?find(s.accounts,k).name:'Unallocated'
export function amount(e:Entry){
 if('amount'in e)return e.amount
 if(e.kind==='Skip')return 0
 const gross=new Decimal(e.quantity).mul(e.price).mul(100).round()
 return positive.parse(gross.plus(e.kind==='Buy'?e.fees:-e.fees).toNumber())
}
export const manualPrice=(a:State['assets'][number])=>a.price?new Decimal(a.price):null
export const position=()=>({qty:new Decimal(0),basis:new Decimal(0),realized:new Decimal(0),value:null as number|null})
export const expenseCategory=(value:string)=>value.trim()||'Uncategorized'
export class FundingShortfall extends Error {}
export class UnsupportedDividend extends Error {}
export const stats=()=>({income:0,expenses:0,returned:0,reversed:0,net:0,buys:0,sales:0,dividends:0})
export const original=(s:State,e:Entry)=>e.kind==='Refund'?find(s.entries,e.original):e
export function report(s:State,entries:Entry[]){
 const r=stats()
 for(const e of entries){
 const key=e.kind==='Income'?'income':e.kind==='Expense'?'expenses':e.kind==='Refund'?original(s,e).kind==='Income'?'reversed':'returned':e.kind==='Buy'?'buys':e.kind==='Sell'?'sales':e.kind==='Dividend'?'dividends':null
 if(key)r[key]+=amount(e)
 }
 r.net=r.income+r.returned-r.expenses-r.reversed
 return r
}
export function recentDefaults(s:State,kind:'Income'|'Expense'){
 const last=s.entries.findLast(e=>e.kind===kind&&!e.templated&&(e.kind==='Income'?!e.payment:!e.bill))
 if(last?.kind==='Income')return {source:last.source}
 if(last?.kind==='Expense'){
  const account=s.accounts.some(a=>a.id===last.account&&!a.archived)?last.account:''
  return {category:name.safeParse(last.category).data??'',account}
 }
 return {}
}
export function eligible(a:State['accounts'][number]){
 return !a.archived&&!a.saving&&(a.purpose??'ordinary')==='ordinary'
}

export function spending(s:State,t:State['trackers'][number]){
 const match=(value:string)=>value.trim().toLowerCase()===t.name.trim().toLowerCase()
 const records=s.entries.filter(e=>{
  if(!e.date.startsWith(s.month)||(e.kind!=='Expense'&&e.kind!=='Refund'))return false
  const o=original(s,e)
  if(o.kind!=='Expense')return false
  if(t.field==='Tag')return (o.tags??'').split(',').some(match)
  return match(t.field==='Category'?o.category:o.merchant??'')
 })
 const {expenses:gross,returned:refunds}=report(s,records)
 const net=gross-refunds
 return {records,gross,refunds,net,excess:t.threshold?Math.max(0,net-t.threshold):0,
  percent:t.threshold?Math.round(net/t.threshold*100):null}
}

export function evaluate(data:unknown,pool?:string){
 if(data && typeof data==='object' && 'version' in data && data.version===1){
  check(!('templates' in data),'Unexpected templates in version 1.')
  data={...data,version:2,templates:[]}
 }
 if(data && typeof data==='object' && 'version' in data && data.version===2){
  check(!('trackers' in data)&&(!('accounts' in data)||!Array.isArray(data.accounts)||data.accounts.every(a=>a&&typeof a==='object'&&!('ready' in a||'purpose' in a))),'Unexpected spending preferences in version 2.')
  data={...data,version:3,trackers:[]}
 }
 if(data && typeof data==='object' && 'version' in data && data.version===3){
  check(!('achievements' in data),'Unexpected achievements in version 3.')
  data={...data,version:4,achievements:[]}
 }
 if(data && typeof data==='object' && 'version' in data && data.version===4){
  check(!('checkins' in data),'Unexpected check-ins in version 4.')
  data={...data,version:5,checkins:[]}
 }
 if(data && typeof data==='object' && 'version' in data && data.version===5){
  check(!('groups' in data||'watchlist' in data)&&'assets' in data&&Array.isArray(data.assets),'Invalid version 5 watchlist.')
  data={...data,version:6,groups:[],watchlist:data.assets.map(a=>({asset:a?.id,group:'',status:'Watching'}))}
 }
 if(data && typeof data==='object' && 'version' in data && data.version===6){
  check(!('corporateActions' in data),'Unexpected investment events in version 6.')
  data={...data,version:7,corporateActions:[]}
 }
 const parsed=schema.safeParse(data)
 if(!parsed.success){const issue=parsed.error.issues[0];throw Error(issue.path.join(' → ')+' · '+issue.message)}
 const s=parsed.data
 if(s.entries.some(e=>e.kind==='Dividend'))throw new UnsupportedDividend('This book contains dividend records that this version cannot process. Export the original book to preserve those records, or restore a compatible backup.')
 const ids=new Set<string>()
 function unique(k:string){check(!ids.has(k),'Duplicate ID, symbol, allocation or bill occurrence.');ids.add(k)}
 for(const list of [s.entries,s.accounts,s.goals,s.bills,s.projects,s.assets,s.payments,s.templates,s.trackers,s.groups])for(const a of list)unique(a.id)
 for(const b of s.bills)if(b.preferred)check(s.accounts.some(a=>a.id===b.preferred&&!a.archived),'Clear or change the preferred envelope on “'+b.name+'”.')
 for(const t of s.templates){
  if(t.project)check(s.projects.some(p=>p.id===t.project),'Reassign the project on template “'+t.name+'” first.')
  if(t.kind==='Expense'&&t.account){
   const a=s.accounts.find(a=>a.id===t.account)
   check(a&&(t.archived||!a.archived),'Reassign the funding source on template “'+t.name+'” or archive the template before archiving its envelope.')
  }
 }
 check(s.thresholds.every((v,i)=>i?v>s.thresholds[i-1]:v===0)&&s.unlocked[0]&&s.unlocked[s.design],'Keep the jar at $0 and increase each milestone in order.')
 check(s.accounts.reduce((n,a)=>n+a.rate,0)===10000,'Active percentages must total 100%.')
 const selectedGoal=s.goals.find(g=>g.id===s.selected&&!g.archived)
 const balances:Record<string,number>={'':0},free={...balances},funded:Record<string,number>={},left:Record<string,number>={},refunded:Record<string,number>={},holdings:Record<string,ReturnType<typeof position>>={}
 const allocated=new Set<string>(),occurrences=new Set<string>()
 for(const a of s.accounts){check(!a.archived||!a.rate,'Archived percentages must be zero.');balances[a.id]=0}
 for(const g of s.goals){const a=find(s.accounts,g.account);check(a.saving&&!a.archived,'Keep goal envelopes active and marked as savings.');funded[g.id]=0}
 for(const p of s.payments){if(p.project)find(s.projects,p.project);left[p.id]=p.amount}
 const groupNames=new Set(['ungrouped'])
 for(const group of s.groups){
  const label=group.name.toLowerCase()
  check(!groupNames.has(label),'Use a unique watchlist group name.')
  groupNames.add(label)
 }
 const watched=new Set<string>()
 const assetIds=new Set(s.assets.map(a=>a.id))
 const groupIds=new Set(s.groups.map(g=>g.id))
 for(const item of s.watchlist){
  check(assetIds.has(item.asset)&&(!item.group||groupIds.has(item.group)),'Unknown watchlist instrument or group.')
  check(!watched.has(item.asset),'Duplicate watchlist instrument.')
  watched.add(item.asset)
 }
 for(const a of s.assets){unique(a.symbol+':'+(a.exchange??''));check(!!a.price===!!a.asOf,'Provide both price and as-of date, or leave both empty.');holdings[a.id]=position()}
 const changes=new Map<string,number>()
 let volume=0,unassignedExpenses=0,unallocatedPlanningDraw=0
 for(const e of s.entries.slice().sort((a,b)=>a.date.localeCompare(b.date))){
 const add=(k:string,n:number)=>{
  check(Object.hasOwn(balances,k),'Unknown envelope.')
  balances[k]+=n
  if(!k&&(e.kind==='Move'||e.kind==='Preset'||e.kind==='Fund'))unallocatedPlanningDraw-=n
  if(k===pool)changes.set(e.id,(changes.get(e.id)??0)+n)
 }
 const n=amount(e);volume+=n;check(volume<=limit,'Ledger volume exceeds the supported limit.')
 if('project'in e&&e.project)find(s.projects,e.project)
 if('bill'in e){
 check(!!e.bill===!!e.due,'Incomplete occurrence.')
 if(e.bill){find(s.bills,e.bill);const key=occurrenceId(e.bill,e.due);unique(key);occurrences.add(key)}
 }
 switch(e.kind){
 case 'Opening':add('',n);break
 case 'Income':
 if(e.payment){const p=find(s.payments,e.payment);check(p.project===e.project,'Keep the receipt and payment on the same project.');left[p.id]-=n;check(left[p.id]>=0,'Overpayment of '+usd(-left[p.id])+'. Edit expected amount first.')}
 add('',n);break
 case 'Expense':
 if(!e.account)unassignedExpenses+=n
 add(e.account,-n);break
 case 'Dividend':check(e.gross-e.withholding===n,'Dividend net must equal gross minus withholding.');add(e.account,n);break
 case 'Refund':{
 const o=find(s.entries,e.original)
 check(o.kind==='Expense'||o.kind==='Income','Invalid refund link.')
 check(e.date>=o.date,'Refund cannot precede the original.')
 refunded[o.id]=(refunded[o.id]||0)+n
 check(refunded[o.id]<=o.amount,'Refund exceeds original by '+usd(refunded[o.id]-o.amount))
 add(e.account,o.kind==='Income'?-n:n);break}
 case 'Move':check(e.from!==e.to,'Select two different locations.');add(e.from,-n);add(e.to,n);break
 case 'Preset':
 if(e.receipt){const o=find(s.entries,e.receipt);check(o.kind==='Income'&&n<=o.amount&&!allocated.has(o.id),'Receipt already allocated or too small.');allocated.add(o.id)}
 check(e.parts.reduce((v,p)=>v+p.amount,0)===n,'Allocation mismatch.')
 add('',-n);for(const p of e.parts){unique(e.id+p.account);add(p.account,p.amount)}break
 case 'Fund':add(e.from,-n);add(find(s.goals,e.goal).account,n);funded[e.goal]+=n;break
 case 'Release':find(s.goals,e.goal);funded[e.goal]-=n;break
 case 'Buy':case 'Sell':case 'Holding':{
 const h=holdings[e.asset];check(h,'Missing security.')
 const q=new Decimal(e.quantity)
 if(e.kind==='Sell'){
 check(h.qty.gte(q),'Insufficient shares on '+e.date+'. Short positions are unsupported.')
 const cost=h.qty.eq(q)?h.basis:h.basis.mul(q).div(h.qty)
 h.basis=h.basis.minus(cost);h.realized=h.realized.plus(n).minus(cost);h.qty=h.qty.minus(q);add(e.account,n)
 }else{h.qty=h.qty.plus(q);h.basis=h.basis.plus(n);if(e.kind==='Buy')add(e.account,-n)}
 break}
 }
 }
 let priced=0
 for(const a of s.assets){const h=holdings[a.id],p=manualPrice(a);if(p){h.value=cash.parse(p.mul(h.qty).mul(100).round().toNumber());priced+=h.value;check(priced<=limit,'Valuation exceeds supported limits.')}}
 Object.assign(free,balances)
 const total=Object.values(balances).reduce((a,b)=>a+b,0)
 if(total<0){
  const short=Object.entries(balances).filter(([,n])=>n<0).map(([key,n])=>accountName(s,key)+' short by '+usd(-n)).join(', ')
  throw new FundingShortfall('Cash short by '+usd(-total)+'. '+short+'. Record missing opening cash if applicable, or reduce the amount.')
 }
 for(const g of s.goals){if(funded[g.id]<0)throw new FundingShortfall(g.name+' designation in '+accountName(s,g.account)+' short by '+usd(-funded[g.id])+'. Add goal funding or reduce withdrawals.');free[g.account]-=funded[g.id]}
 for(const [k,n] of Object.entries(free)){
 if(k&&n<0)throw new FundingShortfall(accountName(s,k)+' short by '+usd(-n)+'. Adjust the amount or move undesignated money to this envelope.')
 if(k&&find(s.accounts,k).archived)check(!n,'Move '+usd(n)+' out before archiving.')
 }
 // Only unassigned expense debits can explain a deficit in Unallocated.
 const planningShortfall=Math.max(0,-free[''])
 if(planningShortfall>unassignedExpenses)throw new FundingShortfall(
  'Unallocated short by '+usd(planningShortfall-unassignedExpenses)+' beyond unassigned expenses. Move money back from an envelope or reduce the amount.')
 const corporate=new Set(s.corporateActions.map(a=>a.asset))
 for(const asset of corporate)check(s.assets.some(a=>a.id===asset),'Corporate action references an unknown instrument.')
 const lifetime=report(s,s.entries),earnings=lifetime.income-lifetime.reversed
 const dividendGross=s.entries.filter(e=>e.kind==='Dividend').reduce((n,e)=>n+e.gross,0)
 const dividendWithholding=s.entries.filter(e=>e.kind==='Dividend').reduce((n,e)=>n+e.withholding,0)
 const dividendNet=lifetime.dividends
 const portfolioBlocked=s.assets.filter(a=>corporate.has(a.id)).map(a=>a.symbol)
 s.thresholds.forEach((v,i)=>{if(earnings>=v)s.unlocked[i]=true})
 const savings=s.accounts.reduce((n,a)=>n+(a.saving?balances[a.id]:0),0)
 const expected=s.payments.reduce((n,p)=>n+(p.canceled?0:left[p.id]),0)
 check(expected<=limit,'Expected total exceeds supported limits.')
 function due(b:Bill,start=b.date){
 let d=b.date
 if(d<start){
  // Jump near the window without replaying years of unresolved reminders.
  const x=new Date(start+'T12:00')
  if(b.frequency==='weekly'){
   x.setDate(x.getDate()+(new Date(d+'T12:00').getDay()-x.getDay()+7)%7)
   d=x.toLocaleDateString('sv-SE')
  }else{
   const anchor=b.frequency==='monthly'?start.slice(0,7):start.slice(0,4)+b.date.slice(4,7)
   const first=new Date(anchor+'-01T12:00')
   first.setMonth(first.getMonth()-(b.frequency==='monthly'?1:12))
   d=advance(b,first.toLocaleDateString('sv-SE'))
   if(d<start)d=advance(b,d)
  }
 }
 while(occurrences.has(occurrenceId(b.id,d)))d=advance(b,d)
 return d
 }
 const included=s.accounts.filter(a=>a.ready&&eligible(a))
 const ready=planningShortfall?null:included.reduce((sum,a)=>sum+free[a.id],0)
 const designated=Object.values(funded).reduce((sum,n)=>sum+n,0)
 if(!s.achievements.includes('first-allocation')&&s.entries.some(e=>e.kind==='Preset'))s.achievements.push('first-allocation')
 if(!s.achievements.includes('first-goal')&&s.goals.some(g=>funded[g.id]>=g.target))s.achievements.push('first-goal')
 const uncoveredDesignations=Math.max(0,designated-total)
 return {planningShortfall,unallocatedPlanningDraw,uncoveredDesignations,dividendGross,dividendWithholding,dividendNet,portfolioBlocked,selectedGoal,changes,included,ready,designated,s,total,savings,balances,free,funded,earnings,holdings,priced,expected,left,allocated,due}
}
export function validatePlanningChange(before:ReturnType<typeof evaluate>,after:ReturnType<typeof evaluate>){
 if(after.planningShortfall>before.planningShortfall&&after.unallocatedPlanningDraw>before.unallocatedPlanningDraw){
  throw new FundingShortfall('This allocation would increase the Unallocated shortfall by '+usd(after.planningShortfall-before.planningShortfall)+'. Move money back from an envelope or reduce the allocation.')
 }
 if(after.uncoveredDesignations>before.uncoveredDesignations&&after.designated>before.designated){
  throw new FundingShortfall('After this change, '+usd(after.uncoveredDesignations)+' of goal designations would exceed recorded cash. Reduce the designation or release existing funds explicitly.')
 }
}
export function goalPlan(goal:Pick<State['goals'][number],'target'|'date'>,funded:number,now=today()){
 const remaining=Math.max(0,goal.target-funded)
 const status=!remaining?'complete':!goal.date?'open':goal.date<now?'overdue':goal.date===now?'today':'planned'
 const monthIndex=(date:string)=>Number(date.slice(0,4))*12+Number(date.slice(5,7))
 const months=status==='planned'?monthIndex(goal.date)-monthIndex(now)+1:0
 return {status,remaining,months,pace:months?Math.ceil(remaining/months):null,
  over:Math.max(0,funded-goal.target),percent:+(100*funded/goal.target).toFixed(2),fill:Math.min(1,funded/goal.target)}
}
export function description(s:State,e:Entry):string{
 switch(e.kind){
 case 'Income':return e.source
 case 'Expense':return e.category
 case 'Refund':return description(s,original(s,e))+' refund'
 case 'Dividend':return ticker(find(s.assets,e.asset))+' dividend'
 case 'Buy':case 'Sell':case 'Holding':return ticker(find(s.assets,e.asset))
 case 'Move':return accountName(s,e.from)+' → '+accountName(s,e.to)
 case 'Release':case 'Fund':return find(s.goals,e.goal).name
 case 'Skip':return find(s.bills,e.bill).name
 default:return e.kind==='Opening'?'Opening cash':'Budget preset'
 }
}
export function csv(s:State){
 const rows=[['Date','Type','Description','Amount USD','Envelope','Client','Project','Quantity','Unit price','Fees USD','Notes','ID','Related ID'],...s.entries.map(e=>{
 const o=original(s,e)
 return [e.date,e.kind,description(s,e),(amount(e)/100).toFixed(2),'account'in e?accountName(s,e.account):'',o.kind==='Income'?o.client:'','project'in o&&o.project?find(s.projects,o.project).name:'','quantity'in e?e.quantity:'','price'in e?e.price:'','fees'in e?(e.fees/100).toFixed(2):'',e.notes,e.id,e.kind==='Refund'?e.original:e.kind==='Income'?e.payment:'bill'in e?e.bill:'']
 })]
 return rows.map(row=>row.map(x=>'"'+(/^([\s\u0000-\u001f]*[=+@-]|[\t\r\n])/.test(x)?"'":'')+x.replaceAll('"','""')+'"').join(',')).join('\r\n')
}
