import {type ReactNode} from 'react'
import {Plus} from 'lucide-react'
import Decimal from 'decimal.js'
import {type Entry,type evaluate,ticker,usd} from './model'
import {portfolio} from './portfolio'
import type {Action} from './forms'

const money=(value:Decimal)=>usd(value.round().toNumber())

export function Investments({m,open,history}:{
 m:ReturnType<typeof evaluate>
 open:(action:Action,id?:string,link?:string)=>void
 history:(entries:Entry[])=>ReactNode
}){
 const {s,holdings}=m
 const p=portfolio(m)
 function trades(id:string){
  return <div className="actions"><button onClick={()=>open('Buy','',id)}>Buy</button><button onClick={()=>open('Sell','',id)}>Sell</button><button onClick={()=>open('Holding','',id)}>Opening holding</button></div>
 }
 const records=new Map<string,Entry[]>()
 for(const e of s.entries)if('asset'in e){
  const list=records.get(e.asset)??[]
  list.push(e)
  records.set(e.asset,list)
 }
 return <>
 <article>
 <div className="line"><h2>Holdings</h2><button onClick={()=>open('assets')}><Plus/>Add security</button></div>
 <small>Manual prices · {p.valued.length} of {p.held.length} open holdings priced</small>
 <strong>{p.market===null?'Value unavailable':usd(p.market)+(p.missing.length?' · partial':'')}</strong>
 <div className="line balance">Remaining cost basis<b>{money(p.basis)}</b></div>
 <div className="line balance">Realized gain/loss<b>{money(p.realized)}</b></div>
 <div className="line balance">Unrealized gain/loss · priced holdings<b>{p.unrealized===null?'Unavailable':money(p.unrealized)}</b></div>
 <div className="line balance">Net cash contributed<b>{usd(p.contributions)}</b></div>
 <small>Portfolio value is separate from recorded cash. Corporate actions are not applied to holdings.</small>
 </article>
 {!s.assets.length&&<p>Add a security to record a trade or opening holding.</p>}
 {s.assets.map(a=>{
  const h=holdings[a.id],list=records.get(a.id)??[]
  return <article key={a.id} className="instrument">
  <div className="line"><h2>{ticker(a)}{a.name!==a.symbol&&' · '+a.name}</h2><button onClick={()=>open('assets',a.id)}>Edit security</button></div>
  <small>{a.price?'Manual price $'+a.price+' as of '+a.asOf:'No manual price'}</small>
  <strong>{h.qty.toFixed()} shares</strong>
  <p>Value {h.value===null?'unavailable':usd(h.value)} · Basis {money(h.basis)} · Realized {money(h.realized)}</p>
  {trades(a.id)}
  {list.length>0&&history(list.slice().reverse().sort((x,y)=>y.date.localeCompare(x.date)))}
  </article>
 })}
 </>
}
