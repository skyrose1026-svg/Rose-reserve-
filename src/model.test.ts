import 'fake-indexeddb/auto'
import {it,expect} from 'vitest'
import {blank,stamp,today,advance,evaluate,report,split,cents,csv,type Entry,type Bill} from './model'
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
 await expect(commit({...s,version:2} as unknown as typeof s,rev+1)).rejects.toThrow()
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
