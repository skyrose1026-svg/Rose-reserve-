import Decimal from 'decimal.js'
import {z} from 'zod'

export const benchmarks=[
 {symbol:'SPY',name:'S&P 500 ETF proxy'},
 {symbol:'QQQ',name:'Nasdaq-100 ETF proxy'},
 {symbol:'DIA',name:'Dow Jones Industrial Average ETF proxy'}
]
export const sectors=[
 ['XLC','Communication services'],['XLY','Consumer discretionary'],['XLP','Consumer staples'],
 ['XLE','Energy'],['XLF','Financials'],['XLV','Health care'],['XLI','Industrials'],
 ['XLB','Materials'],['XLRE','Real estate'],['XLK','Technology'],['XLU','Utilities']
].map(([symbol,name])=>({symbol,name:name+' ETF proxy'}))
const decimal=z.string().regex(/^\d{1,12}(\.\d{1,12})?$/).refine(v=>new Decimal(v).gt(0))
const quote=z.strictObject({symbol:z.string(),price:decimal,priorClose:decimal,
 timestamp:z.iso.datetime({offset:true}),priorTimestamp:z.iso.datetime({offset:true}),source:z.string().trim().min(1).max(120)})
export type Quote=z.infer<typeof quote>
export function normalizeQuote(raw:unknown,symbol:string,now=Date.now()):Quote{
 const q=quote.parse(raw)
 if(q.symbol!==symbol||Date.parse(q.timestamp)>now||Date.parse(q.priorTimestamp)>=Date.parse(q.timestamp))throw Error('Invalid instrument or quote dates.')
 return q
}
export function change(q:Quote){
 const difference=new Decimal(q.price).minus(q.priorClose)
 return {amount:difference.toFixed(2),percent:difference.div(q.priorClose).times(100).toFixed(2)}
}
export function quoteTime(q:Quote){return new Date(q.timestamp).toISOString()}
export function stale(q:Quote,now:number,maxAge:number){return now-Date.parse(q.timestamp)>maxAge}
export function factualSummary(rows:{symbol:string,quote?:Quote}[],now:number,maxAge:number){
 const present=rows.filter((r):r is {symbol:string,quote:Quote}=>!!r.quote)
 const gaps=rows.filter(r=>!r.quote).map(r=>r.symbol)
 if(!present.length)return 'No provider quotes available. Market direction and sector leaders are unavailable.'
 const periods=new Set(present.map(({quote:q})=>q.timestamp+'|'+q.priorTimestamp))
 if(periods.size>1||present.some(r=>stale(r.quote,now,maxAge)))return 'Quotes use mixed periods or contain stale data. A comparable market summary is unavailable.'
 const rose=present.filter(r=>new Decimal(r.quote.price).gt(r.quote.priorClose)).map(r=>r.symbol)
 const fell=present.filter(r=>new Decimal(r.quote.price).lt(r.quote.priorClose)).map(r=>r.symbol)
 return 'Tracked instruments rose: '+(rose.join(', ')||'none')+'. Fell: '+(fell.join(', ')||'none')+'. Data gaps: '+(gaps.join(', ')||'none')+'.'
}

export class ProviderFailure extends Error{
 constructor(public status:number,public retryAfter?:string){super('Provider unavailable')}
}
export type CachedQuote={quote?:Quote,error?:string}
// An instance is shared per approved provider. UI currently installs no transport.
export class MarketCache{
 readonly records=new Map<string,CachedQuote>()
 private pending=new Map<string,Promise<CachedQuote>>()
 private next=new Map<string,number>()
 private blocked=0
 constructor(private fetchQuote:(symbol:string)=>Promise<unknown>,private interval:number,private clock=Date.now,
  private sleep=(ms:number)=>new Promise<void>(resolve=>setTimeout(resolve,ms))){
  if(interval<1000)throw Error('A provider refresh interval is required.')
 }
 get(symbol:string):Promise<CachedQuote>{
  const inflight=this.pending.get(symbol)
  if(inflight)return inflight
  if(this.clock()<Math.max(this.blocked,this.next.get(symbol)??0))return Promise.resolve(this.records.get(symbol)??{error:'Refresh cooling down'})
  this.next.set(symbol,this.clock()+this.interval)
  const request=this.read(symbol).finally(()=>this.pending.delete(symbol))
  this.pending.set(symbol,request)
  return request
 }
 private async read(symbol:string){
  for(let attempt=0;attempt<3;attempt++){
   try{
    const q=normalizeQuote(await this.fetchQuote(symbol),symbol,this.clock())
    const record={quote:q};this.records.set(symbol,record);return record
   }catch(error){
    if(error instanceof ProviderFailure&&(error.status===429||error.retryAfter!==undefined)){
     const seconds=Number(error.retryAfter)
     const retry=error.retryAfter?(Number.isFinite(seconds)?this.clock()+Math.max(0,seconds)*1000:Date.parse(error.retryAfter)):NaN
     this.blocked=Math.max(this.blocked,Number.isFinite(retry)?retry:this.clock()+this.interval)
     break
    }
    if(!(error instanceof ProviderFailure)||error.status<500||attempt===2)break
    await this.sleep(1000*2**attempt)
   }
  }
  const record={...this.records.get(symbol),error:'Quote unavailable. Any retained quote may be stale.'}
  this.records.set(symbol,record)
  return record
 }
 async refresh(priority:string[],others:string[],hidden:()=>boolean){
  for(const symbol of new Set([...priority,...others])){
   if(hidden())break
   await this.get(symbol)
  }
 }
}
export function latestOnly<T>(apply:(value:T)=>void){
 let sequence=0
 return async (work:Promise<T>)=>{const id=++sequence;const value=await work;if(id===sequence)apply(value)}
}
