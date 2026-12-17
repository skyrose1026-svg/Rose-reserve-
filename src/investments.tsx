import {MarketOverview} from './market-overview'
import {useState,type ReactNode} from 'react'
import {ArrowDown,ArrowUp,Plus} from 'lucide-react'
import Decimal from 'decimal.js'
import {type State,type Asset,type Entry,type evaluate,ticker,usd,watchStatuses} from './model'
import {portfolio,reorder} from './portfolio'
import type {Action} from './forms'

type Props={
 m:ReturnType<typeof evaluate>
 explorer:boolean
 open:(action:Action,id?:string,link?:string)=>void
 update:(patch:Partial<State>)=>Promise<void>
 history:(entries:Entry[])=>ReactNode
}
const money=(value:Decimal)=>usd(value.round().toNumber())
function Summary({data:p}:{data:ReturnType<typeof portfolio>}){
 const partial=p.missing.length>0
 const coverage=p.valued.length+' of '+p.held.length+' open holdings priced'
 const allocation=(label:string,rows:[string,number][])=> <div><h3>{label}</h3>
 {rows.map(([key,value])=><div key={key} className="line balance"><span>{key}</span><b>{usd(value)} · {p.weight(value)}</b></div>)}</div>
 return <>
 <article>
 <div className="line head"><h2>Market value {partial&&'· Partial'}</h2><small>Manual prices · {coverage}</small></div>
 <strong>{p.market===null?'Unavailable':usd(p.market)}</strong>
 <div className="line balance">Cost basis of priced holdings<b>{money(p.pricedBasis)}</b></div>
 <div className="line balance">Unrealized gain/loss · priced only<b>{p.unrealized===null?'Unavailable':money(p.unrealized)}</b></div>
 {partial&&<div className="inset"><b>Excluded from valuation · {money(p.excludedBasis)} cost basis</b>
 {p.missing.map(a=><div className="line balance" key={a.id}>{ticker(a)}<span>Missing price</span></div>)}</div>}
 <div className="line balance rule">Remaining cost basis · all holdings<b>{money(p.basis)}</b></div>
 <div className="line balance">Realized gain/loss · including closed positions<b>{money(p.realized)}</b></div>
 <div className="line balance">Net external contributions<b>{usd(p.contributions)}</b></div>
 <details><summary>How these amounts are calculated</summary>
 <p>Contributions are tracked purchases including fees minus sales after fees. Opening holdings add cost basis without moving tracked cash. Sale proceeds are excluded from earned income.</p>
 <p>Sales use average cost. Unrealized gain compares priced positions with their own remaining basis. Values are rounded to cents for display. Stocks and ETFs only. Dividends, splits and tax reporting are outside this calculation.</p></details>
 </article>
 <article><h2>Concentration {partial&&'· Partial'}</h2>
 <p>{coverage}. Weights use the combined market value of priced holdings only. Classifications are manually entered.</p>
 {p.market!==null&&p.market>0?<><div className="line balance"><b>Top {p.top.length} combined</b><b>{p.weight(p.topValue)} of {usd(p.market)}</b></div>
 {p.top.map(({asset,value},i)=><div key={asset.id} className="line balance"><span>{i===0?'Largest':String(i+1)} · {ticker(asset)}</span><b>{usd(value)} · {p.weight(value)}</b></div>)}
 <div className="pair rule">{allocation('Asset type',p.types)}{allocation('Sector',p.sectors)}</div></>:
 <small>{!p.held.length?'No open positions.':p.market===null?'Add a price to see concentration.':'Priced value rounds to zero. Weights are unavailable.'}</small>}
 </article>
 </>
}

function Research({asset:a,edit}:{asset:Asset,edit:()=>void}){
 const j=a.journal
 return <div className="journal">
 <div className="line"><h3>Personal research</h3><button className="text" onClick={edit}>{j?'Edit journal':'Add research'}</button></div>
 {a.notes&&<p>{a.notes}</p>}
 {j&&<>
 {j.why&&<p><b>Why I’m watching</b> · {j.why}</p>}
 {j.risks&&<p><b>Main risks</b> · {j.risks}</p>}
 {j.questions&&<p><b>Questions</b> · {j.questions}</p>}
 {j.review&&<small>Review on {j.review}</small>}
 {j.targetPrice&&<small>Personal target ${j.targetPrice} · No order or alert</small>}
 {j.sources.map((url,i)=><a key={i} className="manage" href={url} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer">{url} ↗</a>)}
 </>}
 </div>
}

export function Investments({m,explorer,open,update,history}:Props){
 const {s,holdings}=m
 const [query,search]=useState(''),[group,filter]=useState('all'),[sort,order]=useState('Manual')
 const activeGroup=s.groups.some(g=>g.id===group)||['all','watched',''].includes(group)?group:'all'
 const byId=new Map(s.assets.map(a=>[a.id,a]))
 const membership=new Map(s.watchlist.map(w=>[w.asset,w]))
 const records=new Map<string,Entry[]>()
 for(const e of s.entries)if('asset'in e){
  if(!records.has(e.asset))records.set(e.asset,[])
  records.get(e.asset)!.push(e)
 }
 const positions=s.assets.filter(a=>records.has(a.id))
 const watched=s.watchlist.map(w=>byId.get(w.asset)!)
 const list=explorer?[...watched,...s.assets.filter(a=>!membership.has(a.id))].filter(a=>{
  const item=membership.get(a.id)
  return (activeGroup==='all'||(activeGroup==='watched'?!!item:item?.group===activeGroup))&&
   [ticker(a),a.name,a.assetType,a.sector,item?.status].join(' ').toLowerCase().includes(query.trim().toLowerCase())
 }):positions
 if(explorer&&sort!=='Manual')list.sort((a,b)=>{
  if(sort==='Price high to low')return a.price&&b.price?new Decimal(b.price).cmp(a.price):Number(!!b.price)-Number(!!a.price)
  if(sort==='Status')return (membership.get(a.id)?.status??'Z').localeCompare(membership.get(b.id)?.status??'Z')
  return (sort==='Name'?a.name:ticker(a)).localeCompare(sort==='Name'?b.name:ticker(b))
 })
 const move=(a:Asset,other:Asset)=>update({watchlist:reorder(s.watchlist,watched.indexOf(a),watched.indexOf(other))})
 function controls(a:Asset,index:number){
  const item=membership.get(a.id)
  if(!item)return <button onClick={()=>update({watchlist:[...s.watchlist,{asset:a.id,group:'',status:'Watching'}]})}>Add to watchlist</button>
  function change(patch:Partial<State['watchlist'][number]>){
   update({watchlist:s.watchlist.map(w=>w===item?{...w,...patch}:w)})
  }
  return <>
  <div className="pair">
  <label>Group<select value={item.group} onChange={e=>change({group:e.target.value})}><option value="">Ungrouped</option>{s.groups.map(g=><option key={g.id} value={g.id}>{g.name}</option>)}</select></label>
  <label>Status<select value={item.status} onChange={e=>change({status:e.target.value as typeof item.status})}>{watchStatuses.map(status=><option key={status}>{status}</option>)}</select></label>
  </div>
  <div className="actions">
  {sort==='Manual'&&<>
  <button aria-label={'Move '+ticker(a)+' up'} disabled={index===0} onClick={()=>move(a,list[index-1])}><ArrowUp/></button>
  <button aria-label={'Move '+ticker(a)+' down'} disabled={!list[index+1]||!membership.has(list[index+1].id)} onClick={()=>move(a,list[index+1])}><ArrowDown/></button></>}
  <button className="text" onClick={()=>update({watchlist:s.watchlist.filter(w=>w!==item)})}>Remove from watchlist</button>
  </div></>
 }
 function trades(id:string){
  return <div className="actions"><button className="primary" onClick={()=>open('Buy','',id)}>Buy</button><button onClick={()=>open('Sell','',id)}>Sell</button><button onClick={()=>open('Holding','',id)}>Opening holding</button></div>
 }
 return <>
 <article><h2>Investment features in progress</h2>
 <p>Dividend posting, dividend calendar, historical valuation, and portfolio returns are unavailable until their complete workflows and data requirements are ready. You can continue viewing and recording existing holdings and trades.</p>
 <ul><li>Dividends are not accepted in imports or posted to cash.</li><li>Historical prices and benchmark history are not available, so no historical portfolio chart or return comparison is shown.</li><li>Corporate actions are not processed. Affected performance calculations remain unavailable.</li></ul></article>
 {explorer&&<MarketOverview/>}
 <div className="line"><h2>{explorer?'Watchlists & saved securities':'Portfolio overview'}</h2>
 <button className="primary" onClick={()=>open('assets')}><Plus/>Add security</button></div>
 {explorer?<article>
 <p>Search locally saved symbols, exchanges and names. Removing a watchlist entry keeps the security, trades and research in All securities.</p>
 <div className="grid">
 <label>Search securities<input type="search" value={query} onChange={e=>search(e.target.value)}/></label>
 <label>Show<select value={activeGroup} onChange={e=>filter(e.target.value)}>
 <option value="all">All securities</option><option value="watched">Watchlist only</option><option value="">Ungrouped</option>
 {s.groups.map(g=><option key={g.id} value={g.id}>{g.name}</option>)}</select></label>
 <label>Sort by<select value={sort} onChange={e=>order(e.target.value)}>{['Manual','Symbol','Name','Price high to low','Status'].map(x=><option key={x}>{x}</option>)}</select></label>
 </div>
 <div className="actions"><button onClick={()=>open('groups')}>New group</button>
 {s.groups.map((g,i)=><div className="actions" key={g.id}><button className="text" onClick={()=>open('groups',g.id)}>Edit {g.name}</button>
 <button aria-label={'Move group '+g.name+' up'} disabled={!i} onClick={()=>update({groups:reorder(s.groups,i,i-1)})}><ArrowUp/></button>
 <button aria-label={'Move group '+g.name+' down'} disabled={i===s.groups.length-1} onClick={()=>update({groups:reorder(s.groups,i,i+1)})}><ArrowDown/></button></div>)}</div>
 {sort!=='Manual'&&<small>Choose Manual to reorder your watchlist.</small>}
 </article>:<><Summary data={portfolio(m)}/>{s.assets.length>0&&<article><h3>Record a trade or opening position</h3>{trades(s.assets.length===1?s.assets[0].id:'')}</article>}</>}
 {!list.length&&<article>{explorer?'No matching securities. Add a symbol or adjust the filters.':'No recorded positions. Add a security or use a saved symbol to record a trade.'}</article>}
 {list.map((a,index)=>{
  const h=holdings[a.id]
  return <article key={a.id} className="instrument">
  <div className="line"><h2>{ticker(a)}{a.name!==a.symbol&&' · '+a.name}</h2><button onClick={()=>open('assets',a.id)}>Edit price & notes</button></div>
  <small>{a.price?'Manual price $'+a.price+' as of '+a.asOf:'Unpriced · no manual quote'} · Type {a.assetType||'Unknown'} · Sector {a.sector||'Unknown'}</small>
  {explorer?controls(a,index):<>
  <strong>{h.qty.toFixed()} shares</strong>
  <p>Value {h.value===null?'unavailable':usd(h.value)} · Basis {money(h.basis)} · Realized {money(h.realized)} · Unrealized {h.value===null?'unavailable':money(h.basis.neg().plus(h.value))}</p>
  </>}
  {trades(a.id)}
  <Research asset={a} edit={()=>open('Research','',a.id)}/>
  {!explorer&&history(records.get(a.id)!.slice().reverse().sort((x,y)=>y.date.localeCompare(x.date)))}
  </article>
 })}
 </>
}
