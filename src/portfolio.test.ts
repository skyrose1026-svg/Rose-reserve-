import {it,expect} from 'vitest'
import {blank,stamp,today,evaluate,type Asset,type State} from './model'
import {portfolio,removeGroup,reorder} from './portfolio'

const date=today()
const base=()=>({...stamp(),date,notes:''})
const asset=(symbol:string,price=''):Asset=>({...stamp(),name:symbol,symbol,notes:'',price,asOf:price?date:''})
function holding(s:State,a:Asset,amount:number){
 s.assets.push(a)
 s.entries.push({...base(),asset:a.id,kind:'Holding',amount,quantity:'1'})
}
it('limits unrealized gains and weights to priced positions and preserves Unknown classifications',()=>{
 const s=blank()
 holding(s,{...asset('A','50'),assetType:'ETF'},3000)
 holding(s,{...asset('B','10'),sector:'Energy'},1200)
 holding(s,asset('C','25'),2000)
 holding(s,asset('D','15'),1000)
 holding(s,asset('E'),80000)
 const m=evaluate(s),p=portfolio(m)
 expect(p.market).toBe(10000)
 expect(p.missing.map(a=>a.symbol)).toEqual(['E'])
 expect(p.basis.toNumber()).toBe(87200)
 expect(p.pricedBasis.toNumber()).toBe(7200)
 expect(p.excludedBasis.toNumber()).toBe(80000)
 expect(p.unrealized?.toNumber()).toBe(2800)
 expect(p.top.map(x=>x.asset.symbol)).toEqual(['A','C','D'])
 expect(p.weight(p.topValue)).toBe('90.00%')
 expect(Object.fromEntries(p.types)).toEqual({ETF:5000,Unknown:5000})
 expect(Object.fromEntries(p.sectors)).toEqual({Energy:1000,Unknown:9000})
 expect(p.contributions).toBe(0)
 expect(m.total).toBe(0)
})
it('distinguishes unavailable valuations from rounded zero without dividing by zero',()=>{
 const s=blank()
 expect(portfolio(evaluate(s)).market).toBeNull()
 holding(s,asset('A'),100)
 const missing=portfolio(evaluate(s))
 expect(missing.unrealized).toBeNull()
 expect(missing.weight(0)).toBeNull()
 Object.assign(s.assets[0],{price:'0.000001',asOf:date})
 const zero=portfolio(evaluate(s))
 expect(zero.market).toBe(0)
 expect(zero.weight(0)).toBeNull()
 expect(zero.unrealized?.toNumber()).toBe(-100)
})
it('reconciles external contributions with cash and realizes average cost including fees',()=>{
 const s=blank(),a=asset('A','30'),account=s.accounts[0].id
 holding(s,a,1000)
 const trade={asset:a.id,account,quantity:'1',fees:10}
 s.entries.push({...base(),kind:'Opening',amount:5000},{...base(),kind:'Move',from:'',to:account,amount:5000},
 {...base(),...trade,kind:'Buy',price:'20'},{...base(),...trade,kind:'Sell',price:'25'})
 const m=evaluate(s),p=portfolio(m)
 expect(p.contributions).toBe(-480)
 expect(m.total).toBe(5000-p.contributions)
 expect(m.earnings).toBe(0)
 expect(p.basis.toNumber()).toBe(1505)
 expect(p.unrealized?.toNumber()).toBe(1495)
 expect(p.realized.toNumber()).toBe(985)
 s.entries.push({...base(),...trade,kind:'Sell',price:'30'})
 const closed=portfolio(evaluate(s))
 expect(closed.held).toHaveLength(0)
 expect(closed.realized.toNumber()).toBe(2470)
 expect(closed.contributions).toBe(-3470)
})
it('migrates v5 in place by UUID and isolates group and journal changes from trades',()=>{
 const account={...stamp(),name:'Cash',rate:10000,saving:false,archived:false}
 const assets=[asset('ABC','1.5'),asset('XYZ','2.25')]
 const entries=assets.map((a,i)=>({...stamp(),kind:'Holding' as const,asset:a.id,date,notes:'Opening position',quantity:'2',amount:100+50*i}))
 const legacy={
  version:5,name:'Existing personal book',setup:true,demo:false,theme:'dark',motion:false,month:date.slice(0,7),
  design:1,thresholds:[0,10000,50000,100000,500000,1000000],unlocked:[true,true,false,false,false,false],
  selected:'',accounts:[account],goals:[],projects:[],payments:[],bills:[],templates:[],trackers:[],
  checkins:['2025-01-06'],achievements:['first-backup'],assets,entries
 }
 const m=evaluate(legacy)
 expect(m.s.watchlist.map(w=>w.asset)).toEqual(assets.map(a=>a.id))
 expect(m.s.corporateActions).toEqual([])
 expect(m.s.checkins).toEqual(legacy.checkins)
 expect(m.s.achievements).toEqual(legacy.achievements)
 expect(m.s.unlocked).toEqual(legacy.unlocked)
 expect(m.s.accounts).toEqual(legacy.accounts)
 expect(m.holdings[assets[0].id].basis.toNumber()).toBe(100)
 expect(()=>evaluate({...legacy,corporateActions:null})).toThrow()
 const a=m.s.assets[0],group={...stamp(),name:'Review'}
 m.s.groups.push(group)
 m.s.watchlist[0].group=group.id
 m.s.watchlist=reorder(m.s.watchlist,0,1)
 a.journal={why:'<img src=x>',risks:'',questions:'',targetPrice:'0.000000000001',sources:['https://example.org'],review:date}
 const moved=removeGroup(m.s,group.id)
 expect(moved.watchlist[1]).toEqual({asset:a.id,group:'',status:'Watching'})
 moved.watchlist.pop()
 const restored=evaluate(JSON.parse(JSON.stringify(moved)))
 expect(restored.s.entries).toEqual(entries)
 expect(restored.s.assets[0].journal).toEqual(a.journal)
 expect(restored.balances).toEqual(m.balances)
 expect(restored.holdings).toEqual(m.holdings)
 expect(restored.priced).toBe(750)
})
it('checks journal text, precision, links, watchlist references and exchange identity',()=>{
 const s=blank(),a=asset('ABC')
 s.assets.push(a,{...asset('ABC'),exchange:'NYSE'})
 s.watchlist.push({asset:a.id,group:'',status:'Interested'})
 expect(evaluate(s).s.assets).toHaveLength(2)
 expect(()=>evaluate({...s,watchlist:[...s.watchlist,...s.watchlist]})).toThrow(/Duplicate/)
 for(const patch of [{asset:stamp().id},{group:stamp().id},{status:'Bought'}])
  expect(()=>evaluate({...s,watchlist:[{...s.watchlist[0],...patch}]})).toThrow()
 for(const patch of [{sources:['javascript:alert(1)']},{targetPrice:'0'},{targetPrice:'0.0000000000001'},{review:'2025-02-29'},{why:42}]){
  const journal={why:'',risks:'',questions:'',sources:[],targetPrice:'',review:'',...patch}
  expect(()=>evaluate({...s,assets:[{...a,journal}]})).toThrow()
 }
})
