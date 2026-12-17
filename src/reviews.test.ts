import {expect,it} from 'vitest'
import {advance,annualEquivalent,blank,evaluate,occurrenceId,safeManagementUrl,stamp,type Bill,type Entry} from './model'
import {monthlyReview,weeklyReview} from './reviews'

const base=(date:string)=>({...stamp(),date,notes:''})
const bill=():Bill=>({...stamp(),name:'Music',category:'Media',amount:999,subscription:true,decision:'Intend to cancel',frequency:'weekly',date:'2024-03-04',paused:false})
const expense=(date:string,amount:number)=>({...base(date),kind:'Expense' as const,amount,account:'',bill:'',due:'',project:'',category:'Uncategorized'})
const income=(date:string,amount:number)=>({...base(date),kind:'Income' as const,amount,source:'Work',project:'',payment:'',client:''})

it('validates management links, preferences and normalized annual equivalents',()=>{
 const b=bill(),s=blank()
 expect(annualEquivalent(b)).toBe(51948)
 expect(annualEquivalent({...b,frequency:'monthly'})).toBe(11988)
 expect(annualEquivalent({...b,frequency:'yearly'})).toBe(999)
 for(const url of ['javascript:alert(0)','data:text/html,bad','//example.org','ftp://example.org','https://','https://user:pass@example.org']){
  expect(safeManagementUrl(url)).toBe(false)
  expect(()=>evaluate({...s,bills:[{...b,url}]})).toThrow()
 }
 for(const url of ['HTTP://example.org','https://example.org/manage?q=1'])expect(safeManagementUrl(url)).toBe(true)
 expect(()=>evaluate({...s,bills:[{...b,preferred:stamp().id}]})).toThrow()
 s.bills.push({...b,preferred:s.accounts[0].id})
 expect(evaluate(s).total).toBe(0)
})
it('keeps linked occurrences stable across edits and skips without charging twice',()=>{
 const s=blank(),b=bill()
 b.frequency='monthly';b.date='2024-01-31'
 s.bills.push(b)
 const paid={...expense('2024-01-31',999),bill:b.id,due:b.date}
 s.entries.push(income('2024-01-01',5000),paid,{...base('2024-02-29'),kind:'Skip',bill:b.id,due:'2024-02-29'})
 const id=occurrenceId(b.id,paid.due)
 b.amount=1400;b.name='New name';b.category='New category'
 const m=evaluate(s)
 expect(m.total).toBe(4001)
 expect(m.s.entries[1]).toEqual(paid)
 expect(m.due(b)).toBe('2024-03-31')
 expect(m.due(b,'2025-02-01')).toBe('2025-02-28')
 expect(m.due({...b,date:'2024-02-29',frequency:'yearly'},'2028-01-01')).toBe('2028-02-29')
 expect(occurrenceId(b.id,paid.due)).toBe(id)
 s.entries.push({...paid,...stamp()})
 expect(()=>evaluate(s)).toThrow(/Duplicate/)
})
it('includes today through day six even with arrears and keeps open items after weekly completion',()=>{
 const b=bill(),s=blank()
 expect(advance(b,b.date)).toBe('2024-03-11')
 s.bills.push(b,{...b,...stamp(),date:'2024-03-17'},{...b,...stamp(),date:'2024-03-16'}, {...b,...stamp(),date:'2024-03-10',paused:true})
 s.entries.push(income('2024-03-03',200),income('2024-03-04',100),income('2024-03-10',300),expense('2024-03-08',5))
 s.payments.push({...base('2024-03-09'),project:'',amount:100,name:'Late',canceled:false})
 const m=evaluate(s),w=weeklyReview(m,'2024-03-10')
 expect(w).toMatchObject({start:'2024-03-04',end:'2024-03-10',income:400,through:'2024-03-16',complete:false})
 expect(w.bills.map(x=>x.due)).toEqual(['2024-03-11','2024-03-16'])
 s.checkins.push(w.start)
 const after=evaluate(JSON.parse(JSON.stringify(s)))
 expect(after.balances).toEqual(m.balances)
 expect(after.s.entries).toEqual(m.s.entries)
 expect(weeklyReview(after,'2024-03-10')).toEqual({...w,complete:true})
 expect(w.uncategorized).toHaveLength(1)
 expect(w.overdue).toHaveLength(1)
 expect(weeklyReview(after,'2024-03-11').complete).toBe(false)
 expect(weeklyReview(after,'2025-01-01').start).toBe('2024-12-30')
 for(const checkins of [[w.start,w.start],['2024-03-10']])expect(()=>evaluate({...s,checkins})).toThrow()
})
it('clamps elapsed months, compares completed months in full and handles missing history',()=>{
 const s=blank()
 s.month='2024-03'
 expect(monthlyReview(s,'2024-03-31')?.prior.end).toBe('2024-02-29')
 expect(monthlyReview(s,'2024-03-05')?.prior.end).toBe('2024-02-05')
 expect(monthlyReview(s,'2024-04-01')?.period.end).toBe('2024-03-31')
 expect(monthlyReview(s,'2024-03-01')?.prior.records).toEqual([])
 expect(monthlyReview(s,'2023-03-01')).toBeNull()
 s.month='2023-03'
 expect(monthlyReview(s,'2023-03-30')?.prior.end).toBe('2023-02-28')
 s.month='2024-01'
 expect(monthlyReview(s,'2024-02-01')?.prior.start).toBe('2023-12-01')
})
it('reconciles review totals, category refunds and separate cash movements with the book',()=>{
 const s=blank(),account=s.accounts[1].id,day='2024-04-02'
 s.month='2024-04'
 const old=expense('2024-03-30',200),pay=income(day,5000)
 const asset={...stamp(),name:'Fund',symbol:'ABC',price:'',asOf:'',notes:''}
 const goal={...stamp(),name:'Fund',target:2000,account,date:'',color:'#333333'}
 s.assets.push(asset);s.goals.push(goal)
 const trade={price:'1.25',fees:1,quantity:'1',asset:asset.id,account}
 const records:Entry[]=[income('2024-03-01',1000),old,pay,expense(day,500),
  {...base(day),kind:'Refund',amount:100,account:'',original:old.id},
  {...base(day),kind:'Refund',amount:50,account:'',original:pay.id},
  {...base(day),kind:'Fund',goal:goal.id,from:'',amount:500},
  {...base(day),kind:'Release',goal:goal.id,amount:200},
  {...base(day),kind:'Buy',...trade},{...base(day),kind:'Sell',...trade}]
 s.entries.push(...records)
 const m=evaluate(s)
 const {period,prior}=monthlyReview(m.s,'2024-04-03')!
 expect(prior.totals.expenses).toBe(0)
 expect(period.totals).toEqual({income:5000,expenses:500,returned:100,reversed:50,net:4550,buys:126,sales:124,dividends:0,funding:500,withdrawals:200})
 expect(period.categories.get('Uncategorized')).toEqual({gross:500,refunds:100,net:400})
 expect(m.total).toBe(800+period.totals.net-period.totals.buys+period.totals.sales)
})
it('migrates v4 reminders without modifying linked settings or ledger',()=>{
 const legacy=JSON.parse(JSON.stringify(blank()))
 legacy.version=4
 delete legacy.corporateActions
 delete legacy.groups
 delete legacy.watchlist
 delete legacy.checkins
 legacy.bills=[{...bill(),subscription:undefined,decision:undefined}]
 const {s}=evaluate(legacy)
 expect(s.checkins).toEqual([])
 expect(s.bills).toEqual(legacy.bills)
 expect(s.version).toBe(7)
})
