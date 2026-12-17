import {it,expect,vi} from 'vitest'
import {MarketCache,ProviderFailure,normalizeQuote,change,quoteTime,stale,factualSummary,latestOnly} from './market'
const now=Date.parse('2026-12-16T22:00:00Z')
const quote=(symbol='SPY')=>({symbol,price:'100.25',priorClose:'100',timestamp:'2026-12-16T21:00:00Z',priorTimestamp:'2026-12-15T21:00:00Z',source:'Mock provider'})
it('requires instrument identity, complete prices and trustworthy timestamps',()=>{
 expect(change(normalizeQuote(quote(),'SPY',now))).toEqual({amount:'0.25',percent:'0.25'})
 expect(quoteTime(quote())).toBe('2026-12-16T21:00:00.000Z')
 for(const patch of [{price:undefined},{priorClose:'0'},{timestamp:'bad'},{timestamp:'2027-01-01T00:00:00Z'},{source:''},{symbol:'UNKNOWN'}])
 expect(()=>normalizeQuote({...quote(),...patch},'SPY',now)).toThrow()
 expect(stale(quote(),now,100)).toBe(true)
 expect(stale(quote(),now,7200000)).toBe(false)
})
it('deduplicates requests and bounds retries, retaining last data after partial failure',async()=>{
 let clock=now
 const fetch=vi.fn().mockResolvedValueOnce(quote()).mockRejectedValue(new ProviderFailure(503))
 const wait=vi.fn().mockResolvedValue(undefined)
 const cache=new MarketCache(fetch,1000,()=>clock,wait)
 const [a,b]=await Promise.all([cache.get('SPY'),cache.get('SPY')])
 expect(a).toEqual(b);expect(fetch).toHaveBeenCalledTimes(1)
 await cache.get('SPY');expect(fetch).toHaveBeenCalledTimes(1)
 clock+=1001
 const failed=await cache.get('SPY')
 expect(fetch).toHaveBeenCalledTimes(4)
 expect(wait.mock.calls).toEqual([[1000],[2000]])
 expect(failed.quote).toEqual(quote());expect(failed.error).toBeTruthy()
})
it('respects Retry-After across symbols and prevents repeated refresh requests',async()=>{
 let clock=now
 const fetch=vi.fn().mockRejectedValueOnce(new ProviderFailure(429,'60')).mockImplementation(async symbol=>quote(symbol))
 const cache=new MarketCache(fetch,1000,()=>clock)
 await cache.get('SPY');await cache.get('QQQ');await cache.get('SPY')
 expect(fetch).toHaveBeenCalledTimes(1)
 clock+=60001;await cache.get('QQQ');expect(fetch).toHaveBeenCalledTimes(2)
 const dated=vi.fn().mockRejectedValue(new ProviderFailure(429,new Date(clock+120000).toUTCString()))
 const dateCache=new MarketCache(dated,1000,()=>clock)
 await dateCache.get('SPY');clock+=1001;await dateCache.get('DIA')
 expect(dated).toHaveBeenCalledTimes(1)
})
it('prioritizes holdings and watchlist symbols and stops scheduling when hidden',async()=>{
 let hidden=false
 const fetch=vi.fn(async symbol=>{hidden=symbol==='QQQ';return quote(symbol)})
 const cache=new MarketCache(fetch,1000,()=>now)
 await cache.refresh(['SPY','QQQ'],['DIA','SPY'],()=>hidden)
 expect(fetch.mock.calls.map(c=>c[0])).toEqual(['SPY','QQQ'])
 expect(cache.records.has('DIA')).toBe(false)
})
it('limits conclusions with gaps, stale or mixed quote periods',()=>{
 expect(factualSummary([{symbol:'SPY'}],now,7200000)).toContain('No provider quotes')
 expect(factualSummary([{symbol:'SPY',quote:quote()},{symbol:'QQQ'}],now,7200000)).toContain('Data gaps: QQQ')
 expect(factualSummary([{symbol:'SPY',quote:quote()}],now,0)).toContain('stale')
 expect(factualSummary([{symbol:'SPY',quote:quote()},{symbol:'QQQ',quote:{...quote('QQQ'),timestamp:'2026-12-15T21:00:00Z'}}],now,7200000)).toContain('mixed')
})
it('ignores obsolete responses arriving after a newer search',async()=>{
 const apply=vi.fn(),latest=latestOnly(apply)
 let resolve!:(v:string)=>void
 const first=latest(new Promise<string>(r=>{resolve=r}))
 await latest(Promise.resolve('new'));resolve('old');await first
 expect(apply.mock.calls).toEqual([['new']])
})
it('isolates failures across instruments without inventing an unknown quote',async()=>{
 const cache=new MarketCache(async symbol=>symbol==='SPY'?quote():{},1000,()=>now)
 await cache.refresh(['SPY'],['UNKNOWN'],()=>false)
 expect(cache.records.get('SPY')?.quote?.price).toBe('100.25')
 expect(cache.records.get('UNKNOWN')?.quote).toBeUndefined()
 expect(cache.records.get('UNKNOWN')?.error).toBeTruthy()
})
it('also honors a service-unavailable Retry-After without retrying early',async()=>{
 const fetch=vi.fn().mockRejectedValue(new ProviderFailure(503,'120'))
 const cache=new MarketCache(fetch,1000,()=>now)
 await cache.get('SPY');await cache.get('QQQ')
 expect(fetch).toHaveBeenCalledTimes(1)
})
