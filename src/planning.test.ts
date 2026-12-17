import 'fake-indexeddb/auto'
import {expect,it} from 'vitest'
import {blank,evaluate,expenseCategory,stamp,split,splitWithInvestment,today,validatePlanningChange,type Entry} from './model'
import {commit,read} from './store'

const base=()=>({...stamp(),date:today(),notes:''})
function expense(amount:number,account=''){
 return {...base(),kind:'Expense' as const,amount,account,category:expenseCategory(''),project:'',bill:'',due:''}
}
function allocatedBook(){
 const s=blank()
 s.accounts[0].ready=true
 s.entries.push({...base(),kind:'Income',amount:10000,source:'Work',client:'',payment:'',project:''},
  {...base(),kind:'Preset',amount:10000,receipt:'',parts:split(s,10000)})
 return s
}

it('allocates a chosen investment amount and proportionally redistributes the rest',()=>{
 const s=blank(),investment=s.accounts[2]
 investment.purpose='investment'
 const parts=splitWithInvestment(s,10000,3333)
 expect(parts).toEqual([
  {account:s.accounts[0].id,amount:2667},
  {account:s.accounts[1].id,amount:1778},
  {account:investment.id,amount:3333},
  {account:s.accounts[3].id,amount:1333},
  {account:s.accounts[4].id,amount:889}
 ])
 expect(parts.reduce((sum,part)=>sum+part.amount,0)).toBe(10000)
 expect(()=>splitWithInvestment(s,100,101)).toThrow(/cannot exceed/)
})

it('tracks unassigned expenses without spending from named envelopes or releasing goal funds',()=>{
 const s=allocatedBook()
 const savings=s.accounts[1].id,goal={...stamp(),name:'Reserve',target:2000,account:savings,color:'#334455',date:''}
 s.goals.push(goal)
 s.entries.push({...base(),kind:'Fund',from:savings,goal:goal.id,amount:2000})
 const before=evaluate(s)
 s.entries.push(expense(9000))
 const after=evaluate(s)
 validatePlanningChange(before,after)
 expect(after).toMatchObject({total:1000,planningShortfall:9000,ready:null,uncoveredDesignations:1000})
 expect(after.funded[goal.id]).toBe(2000)
 expect(after.balances[savings]).toBe(2000)
 const increased=evaluate({...s,entries:[...s.entries,{...base(),kind:'Fund',from:s.accounts[0].id,goal:goal.id,amount:100}]})
 expect(()=>validatePlanningChange(after,increased)).toThrow(/\$11.00 of goal designations would exceed recorded cash/)
 expect(()=>evaluate({...s,entries:[...s.entries,expense(1001)]})).toThrow(/Cash short by \$0.01/)
 expect(()=>evaluate({...s,entries:[...s.entries,expense(1,savings)]})).toThrow(/General savings short by \$0.01/)
})

it('rejects a worsening allocation but lets release and movement repair an existing deficit',()=>{
 const s=allocatedBook(),car=s.accounts[0].id,savings=s.accounts[1].id
 const goal={...stamp(),name:'Reserve',target:2000,account:savings,color:'#334455',date:''}
 s.goals.push(goal)
 const allocation=s.entries[1] as Extract<Entry,{kind:'Preset'}>
 allocation.amount=9500
 allocation.parts=split(s,9500)
 s.entries.push({...base(),kind:'Fund',from:savings,goal:goal.id,amount:1900},expense(5000),
  {...base(),kind:'Move',from:car,to:'',amount:500})
 const before=evaluate(s)
 expect(before.planningShortfall).toBe(4000)
 const worsening=evaluate({...s,entries:[...s.entries,{...base(),kind:'Move',from:'',to:car,amount:100}]})
 expect(()=>validatePlanningChange(before,worsening)).toThrow(/increase the Unallocated shortfall by \$1.00/)
 const release={...base(),kind:'Release' as const,goal:goal.id,amount:1900}
 const repair=evaluate({...s,entries:[...s.entries,release,
  {...base(),kind:'Move',from:savings,to:'',amount:1900},
  {...base(),kind:'Move',from:car,to:'',amount:2100}]})
 validatePlanningChange(before,repair)
 expect(repair).toMatchObject({total:5000,planningShortfall:0,ready:250})
 expect(repair.funded[goal.id]).toBe(0)
})

it('keeps expense identity, bill links and independent refund attribution through edits and persistence',async()=>{
 const original=allocatedBook(),car=original.accounts[0].id
 const bill={...stamp(),name:'Internet',category:'Utilities',date:today(),amount:1000,paused:false,frequency:'monthly' as const}
 const charge={...expense(1000),bill:bill.id,due:bill.date}
 const refund={...base(),kind:'Refund' as const,original:charge.id,account:'',amount:300}
 original.bills.push(bill)
 original.entries.push(charge,refund)
 const initial=await read(false)
 const imported=await commit(JSON.parse(JSON.stringify(original)),initial.rev,{replace:true})
 expect(evaluate(imported.s)).toMatchObject({total:9300,planningShortfall:700,ready:null})
 const edited={...charge,category:'Utilities',account:car,notes:'Corrected',merchant:'ISP',tags:'home',updated:'2026-01-01T00:00:00.000Z'}
 const update=await commit({...imported.s,entries:imported.s.entries.map(e=>e.id===charge.id?edited:e)},imported.rev)
 const after=evaluate(update.s)
 expect(after).toMatchObject({total:9300,planningShortfall:0,ready:2000})
 expect(after.balances['']).toBe(300)
 expect(after.s.entries.filter(e=>e.id===charge.id)).toEqual([edited])
 expect(after.s.entries.find(e=>e.id===refund.id)).toEqual(refund)
 expect(after.due(bill)).not.toBe(bill.date)
 await expect(commit({...after.s,entries:after.s.entries.filter(e=>e.id!==charge.id)},update.rev)).rejects.toThrow(/Missing linked/)
 const deleted=await commit({...after.s,entries:after.s.entries.filter(e=>e.id!==refund.id)},update.rev)
 expect(evaluate(deleted.s).total).toBe(9000)
 expect((await read(false)).s.entries.find(e=>e.id===charge.id)).toEqual(edited)
 expect((await read(true)).s.entries.some(e=>e.id===charge.id)).toBe(false)
})
