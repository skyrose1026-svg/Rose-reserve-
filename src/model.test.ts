import 'fake-indexeddb/auto'
import {it,expect} from 'vitest'
import {expenseCategory,FundingShortfall,goalPlan,spending,recentDefaults,blank,stamp,today,advance,evaluate,report,split,cents,csv,type Entry,type Bill} from './model'
import {commit,read,demoBook} from './store'
const date=today(),base=()=>({...stamp(),date,notes:''})
const income=(amount:number,payment='')=>({...base(),kind:'Income',amount,payment,project:'',client:'',source:'Job'} as const)
const opening=(amount:number)=>({...base(),kind:'Opening',amount} as const)
it('rejects unsafe and subcent values',()=>{
 for(const v of ['-1','0','1.234','NaN','Infinity','1e3','100000000000'])expect(()=>cents(v)).toThrow()
 expect(cents('2.01')).toBe(201)
})
it('excludes opening and expected, recomputes partial receipts and rejects duplicates',()=>{
 const s=blank(),p={...base(),name:'Client',project:'',amount:500,canceled:false}
 s.payments.push(p);s.entries.push(opening(900))
 expect(evaluate(s)).toMatchObject({earnings:0,total:900,expected:500})
 const e=income(250,p.id);s.entries.push(e)
 expect(evaluate(s)).toMatchObject({earnings:250,total:1150,expected:250})
 s.entries.push(e);expect(()=>evaluate(s)).toThrow(/Duplicate/)
 s.entries.pop();s.entries.push(income(251,p.id));expect(()=>evaluate(s)).toThrow(/Overpayment/)
 s.entries.splice(1);expect(evaluate(s).expected).toBe(500)
})
it('rounds exactly and guards receipt reuse',()=>{
 const s=blank(),e=income(103)
 for(let n=1;n<300;n++)expect(split(s,n).reduce((v,p)=>v+p.amount,0)).toBe(n)
 expect(split(s,1)[0].amount).toBe(1)
 const a={...base(),kind:'Preset',receipt:e.id,parts:split(s,e.amount),amount:e.amount} as const
 s.entries.push(e,opening(103),a)
 expect(evaluate(s).free['']).toBe(103)
 s.entries.push({...a,...stamp()});expect(()=>evaluate(s)).toThrow(/already allocated/)
})
it('keeps savings independent and requires explicit release',()=>{
 const s=demoBook(),m=evaluate(s),g=s.goals[0]
 expect(m.savings).toBe(80000);expect(m.free[g.account]).toBe(12000)
 const expense:Entry={...base(),kind:'Expense',amount:13000,account:g.account,project:'',category:'Food',bill:'',due:''}
 s.entries.push(expense);expect(()=>evaluate(s)).toThrow(/\$10.00/)
 s.entries.push({...base(),kind:'Release',amount:1000,goal:g.id})
 expect(evaluate(s).total).toBe(m.total-13000)
 s.entries.push({...base(),kind:'Refund',original:expense.id,amount:13000,account:''})
 expect(evaluate(s).total).toBe(m.total)
})
it('enforces cash corrections and keeps unlocks after reversals',()=>{
 const a=blank(),e=income(50000),account=a.accounts[1].id
 a.entries.push(e,{...base(),kind:'Move',from:'',to:account,amount:50000})
 const s=evaluate(a).s
 s.entries[0]= {...e,amount:49999}
 expect(()=>evaluate(s)).toThrow(/short by \$0.01/)
 s.entries[0]=e
 s.entries.push({...base(),kind:'Refund',original:e.id,account:'',amount:50000})
 expect(()=>evaluate(s)).toThrow(/short/)
 s.entries.push({...base(),kind:'Move',from:account,to:'',amount:50000})
 expect(evaluate(s).s.unlocked[2]).toBe(true)
 expect(evaluate(s).earnings).toBe(0)
 s.entries.push({...base(),kind:'Refund',original:e.id,account:'',amount:1})
 expect(()=>evaluate(s)).toThrow(/exceeds/)
})
it('tracks decimal trades, fees and chronology without changing net flow',()=>{
 const s=blank(),asset=crypto.randomUUID(),account=s.accounts[0].id
 s.assets.push({...stamp(),id:asset,symbol:'ABC',name:'Stock',notes:'',price:'',asOf:''})
 const buy={...base(),kind:'Buy',asset,account,quantity:'1.25',price:'10.004',fees:99} as const
 const sell={...buy,...stamp(),kind:'Sell',quantity:'0.25',price:'20',fees:10} as const
 s.entries.push(opening(2000),{...base(),kind:'Move',from:'',to:account,amount:2000},buy,sell)
 const m=evaluate(s),h=m.holdings[asset]
 expect(m.total).toBe(1140);expect(h.qty.toFixed()).toBe('1');expect(h.basis.toNumber()).toBe(1080);expect(h.value).toBeNull();expect(h.realized.toNumber()).toBe(220)
 expect(report(s,s.entries).net).toBe(0)
 s.entries[3]={...sell,date:'2000-01-01'};expect(()=>evaluate(s)).toThrow(/Insufficient/)
 s.entries[3]={...sell,quantity:'1.250000000001'};expect(()=>evaluate(s)).toThrow(/Insufficient/)
})
it('retains scheduled days through short months and leap years',()=>{
 const b:Bill={...stamp(),name:'Rent',category:'Rent',paused:false,amount:10,frequency:'monthly',date:'2024-01-31'}
 expect(advance(b,b.date)).toBe('2024-02-29');expect(advance(b,'2024-02-29')).toBe('2024-03-31')
 b.date='2024-02-29';b.frequency='yearly';expect(advance(b,b.date)).toBe('2025-02-28');expect(advance(b,'2027-02-28')).toBe('2028-02-29')
})
it('escapes CSV formulas',()=>{const s=blank();s.entries.push({...income(5),notes:' =SUM("x")'});expect(csv(s)).toContain("' =SUM(\"\"x\"\"")})
it('protects committed data against malformed restore, concurrent and failed writes, permits retry',async()=>{
 const {s,rev}=await read(false)
 s.entries.push(opening(500))
 await commit(s,rev)
 await expect(commit({...s,entries:[]},rev)).rejects.toThrow(/another tab/)
 await expect(commit({...s,version:99} as unknown as typeof s,rev+1)).rejects.toThrow()
 const saved=IDBObjectStore.prototype.put
 IDBObjectStore.prototype.put=()=>{throw Error('Quota exhausted')}
 s.entries.push(income(30))
 try{await expect(commit(s,rev+1)).rejects.toThrow(/Quota/)}finally{IDBObjectStore.prototype.put=saved}
 expect(evaluate((await read(false)).s).total).toBe(500)
 await commit(s,rev+1);expect(evaluate((await read(false)).s).total).toBe(530)
 expect((await read(true)).s.demo).toBe(true)
})
it('marks an occurrence once and reopens it after removing a payment',()=>{
 const s=blank(),b:Bill={...stamp(),name:'Gym',category:'Fitness',paused:false,amount:500,frequency:'monthly',date:'2023-01-31'}
 s.bills.push(b)
 const paid:Entry={...base(),kind:'Expense',account:'',project:'',bill:b.id,due:b.date,category:b.category,amount:500}
 s.entries.push(opening(1000),paid)
 expect(evaluate(s).due(b)).toBe('2023-02-28')
 s.entries.push({...base(),kind:'Skip',bill:b.id,due:b.date})
 expect(()=>evaluate(s)).toThrow(/Duplicate/)
 s.entries.splice(1);expect(evaluate(s).due(b)).toBe(b.date)
})
it('separates opening holdings, rejects future cash and prevents overspending',()=>{
 const s=blank(),asset=crypto.randomUUID()
 s.assets.push({...stamp(),id:asset,symbol:'ETF',name:'Fund',notes:'',price:'3.01',asOf:date})
 s.entries.push({...base(),kind:'Holding',quantity:'0.5',amount:100,asset})
 expect(evaluate(s)).toMatchObject({total:0,earnings:0,priced:151})
 s.entries.push({...income(100),date:'9998-01-01'})
 expect(()=>evaluate(s)).toThrow(/future/)
 s.entries.pop()
 s.entries.push({...base(),kind:'Expense',amount:200,category:'Rent',account:'',bill:'',due:'',project:''})
 expect(()=>evaluate(s)).toThrow(/Cash short by \$2.00/)
})
it('rejects invalid links and thresholds and retains earned designs after thresholds increase',()=>{
 const s=blank()
 s.entries.push(income(50));s.thresholds[1]=50
 const lowered=evaluate(s).s
 lowered.thresholds[1]=10000
 expect(evaluate(lowered).s.unlocked[1]).toBe(true)
 lowered.thresholds[2]=999
 expect(()=>evaluate(lowered)).toThrow(/milestone/)
 s.entries.push(income(25,crypto.randomUUID()))
 expect(()=>evaluate(s)).toThrow(/Missing linked/)
})
it('migrates v1 without changing the ledger or settings',()=>{
 const s=demoBook()
 const legacy=JSON.parse(JSON.stringify(s))
 delete legacy.corporateActions
 delete legacy.groups
 delete legacy.watchlist
 delete legacy.checkins
 delete legacy.achievements
 delete legacy.trackers
 delete legacy.templates
 legacy.version=1
 expect(evaluate(legacy).s).toEqual(evaluate(s).s)
 expect(legacy.version).toBe(1)
 expect(()=>evaluate({...legacy,version:2})).toThrow()
})
it('checks template links, IDs and cents without affecting balances',()=>{
 const s=blank()
 const t={...stamp(),kind:'Expense' as const,category:'Food',name:'Lunch',amount:100,merchant:'Cafe',tags:'',notes:'',account:s.accounts[0].id,project:'',archived:false}
 s.templates.push(t)
 const restored=evaluate(JSON.parse(JSON.stringify(s)))
 expect(restored.s.templates).toEqual([t])
 expect(restored.total).toBe(0)
 for(const change of [{account:stamp().id},{project:stamp().id},{id:s.accounts[0].id},{amount:1.5}]){
  expect(()=>evaluate({...s,templates:[{...t,...change}]})).toThrow()
 }
 s.accounts[1].rate+=s.accounts[0].rate
 Object.assign(s.accounts[0],{archived:true,rate:0})
 expect(()=>evaluate(s)).toThrow(/Lunch/)
 t.archived=true
 expect(evaluate(s).total).toBe(0)
})
it('keeps recent defaults independent of template entries and archived pools',()=>{
 const s=blank()
 s.entries.push({...base(),kind:'Expense',account:s.accounts[0].id,category:'Food',amount:123,bill:'',due:'',project:''},income(10),{...income(5),source:'Template',templated:true})
 s.accounts[0].archived=true
 expect(recentDefaults(s,'Expense')).toEqual({category:'Food',account:''})
 expect(recentDefaults(s,'Income')).toEqual({source:'Job'})
})
it('commits one copy of simultaneous identical submissions',async()=>{
 const {s,rev}=await read(false)
 const e=income(123)
 s.entries.push(e)
 const writes=await Promise.allSettled([commit(s,rev),commit(s,rev)])
 expect(writes.filter(w=>w.status==='fulfilled')).toHaveLength(1)
 expect((await read(false)).s.entries.filter(x=>x.id===e.id)).toHaveLength(1)
})
it('reconciles pool activity, savings designations and selected spending across months',()=>{
 const s=demoBook()
 const [car,savings,bills,investment,personal]=s.accounts
 for(const a of s.accounts)a.ready=true
 bills.purpose='bills'
 investment.purpose='investment'
 const before=evaluate(s)
 expect(before.ready).toBe(120000+40000-6350)
 expect(before.included.map(a=>a.id)).toEqual([car.id,personal.id])
 expect(before.designated).toBe(68000)
 expect(before.savings).toBe(80000)
 expect(before.total).toBe(420000-6350)
 expect(Object.values(before.free).reduce((n,v)=>n+v,0)+before.designated).toBe(before.total)
 for(const [pool,n] of Object.entries(before.balances)){
  const {changes}=evaluate(s,pool)
  expect([...changes.values()].reduce((a,b)=>a+b,0)).toBe(n)
 }
 s.entries.push({...base(),kind:'Expense',category:'Fuel',account:car.id,project:'',bill:'',due:'',amount:109})
 s.month='2001-01'
 expect(evaluate(s).ready).toBe(120000+40000-6350-109)
 expect(evaluate(s).total).toBe(before.total-109)
 s.entries.push({...base(),kind:'Move',from:personal.id,to:'',amount:before.free[personal.id]})
 car.rate+=personal.rate
 Object.assign(personal,{archived:true,rate:0})
 expect(evaluate(s).included.map(a=>a.id)).toEqual([car.id])
 expect(evaluate(s).ready).toBe(119891)
 expect(s.accounts[1].saving).toBe(true)
 expect(savings.ready).toBe(true)
})
it('matches whole tags and posts linked refunds to their own month without changing the ledger',()=>{
 const s=blank(),o={...base(),date:'2020-01-02',kind:'Expense' as const,category:'Meals',merchant:'Cafe',tags:'work, Food,food',account:'',project:'',bill:'',due:'',amount:525}
 s.entries.push({...opening(600),date:'2020-01-01'},o,...['2020-01-03','2020-02-01'].map(date=>({...base(),date,kind:'Refund' as const,original:o.id,account:'',amount:100})))
 const before=evaluate(s)
 const t={...stamp(),field:'Tag' as const,name:'food',threshold:300}
 s.trackers.push(t)
 s.month='2020-01'
 expect(spending(s,t)).toMatchObject({gross:525,refunds:100,net:425,excess:125,percent:142})
 expect(spending(s,{...t,name:'foo'}).gross).toBe(0)
 expect(spending(s,{...t,threshold:0}).percent).toBeNull()
 expect(spending(s,{...t,threshold:undefined}).percent).toBeNull()
 s.month='2020-02'
 for(const filter of [t,{...t,field:'Merchant' as const,name:'cafe'},{...t,field:'Category' as const,name:'MEALS'}])
  expect(spending(s,filter)).toMatchObject({gross:0,refunds:100,net:-100,excess:0})
 expect(s.entries).toEqual(before.s.entries)
 expect(evaluate(s).balances).toEqual(before.balances)
})
it('upgrades v2 with no opt-in and validates v3 backup preferences',()=>{
 const legacy=JSON.parse(JSON.stringify(demoBook()))
 delete legacy.corporateActions
 delete legacy.groups
 delete legacy.watchlist
 delete legacy.checkins
 delete legacy.achievements
 delete legacy.trackers
 legacy.version=2
 const {s,ready}=evaluate(legacy)
 expect(ready).toBe(0)
 expect(s.entries).toEqual(legacy.entries)
 s.accounts[0].ready=true
 s.accounts[2].purpose='investment'
 const t={...stamp(),field:'Merchant' as const,name:'Cafe',threshold:500}
 s.trackers.push(t)
 expect(evaluate(JSON.parse(JSON.stringify(s))).s).toEqual(s)
 for(const change of [{id:s.accounts[0].id},{threshold:-1},{threshold:1.5},{field:'Stock'},{name:' '}])
  expect(()=>evaluate({...s,trackers:[{...t,...change}]})).toThrow()
 expect(()=>evaluate({...s,accounts:[{...s.accounts[0],ready:'yes'},...s.accounts.slice(1)]})).toThrow()
})
it('plans inclusive local months, exact deadline boundaries and overfunding',()=>{
 const plan=(date:string,n=0)=>goalPlan({date,target:1001},n,'2024-12-31')
 expect(plan('2025-02-01')).toMatchObject({months:3,pace:334,remaining:1001})
 expect(plan('2025-01-01',1)).toMatchObject({months:2,pace:500})
 expect(goalPlan({date:'2024-02-29',target:151},51,'2024-02-01')).toMatchObject({months:1,pace:100})
 expect(plan('2024-12-31')).toMatchObject({status:'today',pace:null})
 expect(plan('2024-12-30')).toMatchObject({status:'overdue',pace:null})
 expect(plan('')).toMatchObject({status:'open',pace:null})
 expect(plan('2024-12-30',2002)).toMatchObject({status:'complete',over:1001,remaining:0,fill:1,percent:200,pace:null})
 const s=demoBook()
 s.goals[0].target=0
 expect(()=>evaluate(s)).toThrow()
})
it('transfers and designates once, protecting shared envelopes through archive and release',()=>{
 const s=demoBook(),g=s.goals[0],other={...g,...stamp()}
 s.goals.push(other)
 const before=evaluate(s)
 s.entries.push({...base(),kind:'Fund',from:'',amount:10000,goal:other.id})
 const moved=evaluate(s)
 expect(moved.total).toBe(before.total)
 expect(moved.savings).toBe(before.savings+10000)
 expect(moved.free['']).toBe(before.free['']-10000)
 expect(moved.free[g.account]).toBe(before.free[g.account])
 s.entries.push({...base(),kind:'Fund',from:g.account,amount:12000,goal:other.id})
 expect(evaluate(s).savings).toBe(moved.savings)
 g.archived=true
 expect(evaluate(s).selectedGoal).toBeUndefined()
 expect(evaluate(s).free[g.account]).toBe(0)
 s.selected=stamp().id
 expect(evaluate(s).selectedGoal).toBeUndefined()
 s.entries.push({...base(),kind:'Fund',from:g.account,amount:1,goal:other.id})
 expect(()=>evaluate(s)).toThrow(/short/)
 s.entries.push({...base(),kind:'Release',amount:1,goal:g.id})
 expect(evaluate(s).free[g.account]).toBe(0)
 s.entries.push({...base(),kind:'Release',amount:68000,goal:g.id})
 expect(()=>evaluate(s)).toThrow(/short/)
})
it('migrates v3 silently and retains unique awards and selected designs after withdrawals',()=>{
 const legacy=JSON.parse(JSON.stringify(evaluate(demoBook()).s))
 legacy.version=3
 delete legacy.corporateActions
 delete legacy.groups
 delete legacy.watchlist
 delete legacy.checkins
 delete legacy.achievements
 legacy.design=2
 const {s}=evaluate(legacy)
 expect(s.achievements).toEqual(['first-allocation'])
 s.goals[0].target=68000
 const earned=evaluate(s).s
 earned.entries.push({...base(),kind:'Release',goal:s.goals[0].id,amount:1000})
 earned.achievements.push('first-backup')
 const restored=evaluate(JSON.parse(JSON.stringify(earned))).s
 expect(restored.design).toBe(2)
 expect(restored.unlocked).toEqual(legacy.unlocked)
 expect(restored.achievements).toEqual(['first-allocation','first-goal','first-backup'])
 expect(()=>evaluate({...earned,achievements:['first-goal','first-goal']})).toThrow()
 expect(()=>evaluate({...earned,achievements:['first-trade']})).toThrow()
})

it('records uncategorized spending and keeps envelope movements out of cash flow',()=>{
 const s=blank(),account=s.accounts[0].id
 s.entries.push(opening(1000),income(2000),
  {...base(),kind:'Move',amount:900,from:'',to:account},
  {...base(),kind:'Expense',amount:700,category:expenseCategory('  '),account,project:'',bill:'',due:''})
 const m=evaluate(s)
 expect(m.total).toBe(2300)
 expect(m.free[account]).toBe(200)
 expect(report(s,s.entries)).toMatchObject({income:2000,expenses:700,net:1300})
 expect(m.s.entries.at(-1)).toMatchObject({category:'Uncategorized'})
 expect(expenseCategory('  Groceries  ')).toBe('Groceries')
 s.entries.push({...base(),kind:'Expense',amount:201,category:'Groceries',account,project:'',bill:'',due:''})
 expect(()=>evaluate(s)).toThrow(FundingShortfall)
 expect(()=>evaluate(s)).toThrow(/Car and transportation short by \$0.01/)
})
