import Decimal from 'decimal.js'
import {amount,ticker,type Asset,type State,type evaluate} from './model'

export function portfolio({s,holdings,priced}:ReturnType<typeof evaluate>){
 const held=s.assets.filter(a=>holdings[a.id].qty.gt(0))
 const missing=held.filter(a=>holdings[a.id].value===null)
 const valued=held.flatMap(asset=>{
  const value=holdings[asset.id].value
  return value===null?[]:[{asset,value}]
 }).sort((a,b)=>b.value-a.value||ticker(a.asset).localeCompare(ticker(b.asset)))
 const sum=(assets:Asset[],field:'basis'|'realized')=>assets.reduce((n,a)=>n.plus(holdings[a.id][field]),new Decimal(0))
 const pricedBasis=sum(valued.map(x=>x.asset),'basis')
 const excludedBasis=sum(missing,'basis')
 const market=valued.length?priced:null
 const contributions=s.entries.reduce((n,e)=>e.kind==='Buy'?n+amount(e):e.kind==='Sell'?n-amount(e):n,0)
 function allocation(field:'assetType'|'sector'){
  const groups=new Map<string,number>()
  for(const {asset,value} of valued){
   const key=asset[field]||'Unknown'
   groups.set(key,(groups.get(key)??0)+value)
  }
  return [...groups].sort((a,b)=>b[1]-a[1])
 }
 const top=valued.slice(0,3)
 return {held,missing,valued,market,contributions,pricedBasis,excludedBasis,
  basis:pricedBasis.plus(excludedBasis),realized:sum(s.assets,'realized'),
  unrealized:market===null?null:new Decimal(market).minus(pricedBasis),
  top,topValue:top.reduce((n,item)=>n+item.value,0),
  types:allocation('assetType'),sectors:allocation('sector'),
  weight:(value:number)=>priced?new Decimal(value).times(100).div(priced).toFixed(2)+'%':null}
}

export function removeGroup(s:State,id:string){
 return {...s,groups:s.groups.filter(g=>g.id!==id),
  watchlist:s.watchlist.map(w=>w.group===id?{...w,group:''}:w)}
}

export function reorder<T>(items:T[],index:number,target:number){
 const result=items.slice()
 if(index>=0&&index<items.length&&target>=0&&target<items.length)
  result.splice(target,0,...result.splice(index,1))
 return result
}
