import {benchmarks,sectors,factualSummary} from './market'

export function MarketOverview(){
 function table(title:string,items:{name:string,symbol:string}[]){
  return <article><h2>{title}</h2><div className="market-table" tabIndex={0} role="region" aria-label={title+' table'}>
  <table><thead><tr><th scope="col">Instrument</th><th scope="col">Symbol</th><th scope="col">Price (USD)</th><th scope="col">Daily change</th><th scope="col">Quote time</th><th scope="col">Source / status</th></tr></thead>
  <tbody>{items.map(item=><tr key={item.symbol}><th scope="row">{item.name}</th><td>{item.symbol}</td><td>Unavailable</td><td>Unavailable</td><td>Unavailable</td><td>No provider connected</td></tr>)}</tbody></table></div></article>
 }
 return <>
 <article><h2>Market data connection</h2><p role="status">Not connected · Manual tracking available</p>
 <p>Prices and daily changes require a market data connection. Your saved manual quotes remain available below and in My Portfolio.</p>
 <details><summary>Connection requirements and available capabilities</summary>
 <p>This installation has no market data service. A connection needs a server that can protect provider credentials, approved data access, and confirmed display permissions. There is no credential entry form in this browser.</p>
 <p>Live quotes, historical comparisons, sector performance and market-wide rankings are unavailable. Search below covers your saved securities.</p>
 <a className="manage" href="https://www.alphavantage.co/support/" target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer">Reviewed provider documentation ↗</a>
 </details></article>
 {table('Market overview',benchmarks)}
 <small>Prospective coverage · three US equity benchmark ETF proxies. QQQ tracks the Nasdaq-100. All quotes and prior trading closes are missing.</small>
 {table('Sector overview',sectors)}
 <small>Prospective coverage · eleven US sector ETF proxies. No comparable reporting period is available until quotes and prior trading closes are supplied. These funds do not cover every global sector or market.</small>
 <article><h2>Factual summary</h2><p>{factualSummary([...benchmarks,...sectors],Date.now(),0)}</p>
 <small>Data gaps · 3 benchmark proxies and 11 sector proxies. No price records are displayed, so leaders and laggards cannot be determined.</small></article>
 </>
}
