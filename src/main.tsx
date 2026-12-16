import {useState,useEffect,useRef,type ReactNode} from 'react'
import {createRoot} from 'react-dom/client'
import {LayoutDashboard,ArrowLeftRight,Wallet,Target,ChartNoAxesCombined,Settings,Plus,Minus,ArrowDownLeft,ArrowUpRight,TrendingUp,ChevronRight,CalendarDays,ChevronLeft,Lock,Check,SlidersHorizontal,Flower2,Landmark,ArrowRight,Menu,X, type LucideIcon} from 'lucide-react'
import '@fontsource/dm-sans/latin-400.css'
import '@fontsource/dm-sans/latin-500.css'
import '@fontsource/dm-sans/latin-700.css'
import '@fontsource/lora/latin-500.css'
import './style.css'
import {type State,type Entry,amount,description,original,usd,today,month,find,accountName,evaluate,designs,report,csv,check} from './model'
import {commit,read,maxBytes} from './store'
import {Dialog,saveFile,type Request,type Action} from './forms'
import {Art,Rose} from './art'
const pages=['Overview','Transactions','Budget','Goals','Investments','Settings']
const icons=[LayoutDashboard,ArrowLeftRight,Wallet,Target,ChartNoAxesCombined,Settings]
const channel=typeof BroadcastChannel==='function'?new BroadcastChannel('rose-reserve'):null
type Book=Awaited<ReturnType<typeof read>>
function App(){
 const [demo,mode]=useState(false),[book,setBook]=useState<Book>(),[error,err]=useState(''),[modal,show]=useState<{request:Request,base:Book}>()
 const [page,change]=useState(0),[tab,sub]=useState(0),[mobile,toggle]=useState(false)
 const [filters,filter]=useState<Record<string,string>>({})
 const saving=useRef(false)
 const menu=useRef<HTMLButtonElement>(null)
 useEffect(()=>{if(mobile)document.querySelector<HTMLButtonElement>('nav button[aria-current]')?.focus()},[mobile])
 useEffect(()=>{
 let live=true
 async function refresh(){try{const next=await read(demo);if(live)setBook(b=>!b||b.rev<next.rev?next:b)}catch(e){if(live)err('Unable to read browser storage. '+(e as Error).message)}}
 refresh();channel?.addEventListener('message',refresh);window.addEventListener('focus',refresh)
 const interval=setInterval(refresh,15000)
 return()=>{live=false;channel?.removeEventListener('message',refresh);window.removeEventListener('focus',refresh);clearInterval(interval)}
 },[demo])
 if(!book)return <main>{error||'Opening Rose Reserve…'}{error&&<button onClick={()=>location.reload()}>Retry</button>}</main>
 const m=evaluate(book.s),s=m.s,g=s.goals.find(a=>a.id===s.selected),ratio=g?m.funded[g.id]/g.target:0
 const next=s.unlocked.indexOf(false),entries=s.entries.slice().reverse().sort((a,b)=>b.date.localeCompare(a.date))
 const monthly=entries.filter(e=>e.date.startsWith(s.month)),r=report(s,monthly)
 const active=s.accounts.filter(a=>!a.archived)
 const bills=s.bills.slice().sort((a,b)=>m.due(a).localeCompare(m.due(b)))
 function go(p:number,t=0){if(mobile)menu.current?.focus();change(p);sub(t);toggle(false);filter({});err('');window.scrollTo(0,0)}
 function open(action:Action,id='',link='',data?:State){err('');show({request:{action,id,link,data},base:book!})}
 async function save(data:State){
 if(saving.current)throw Error('Save already in progress.')
 saving.current=true
 try{const result=await commit(data,modal?.base.rev??book!.rev);setBook(result);show(undefined);err('');channel?.postMessage(true)}finally{saving.current=false}
 }
 const update=(patch:Partial<State>)=>save({...s,...patch}).catch(e=>err('Save failed. '+e.message))
 const switchMode=()=>{go(0);setBook(undefined);mode(!demo)}
 function shift(i:number){const d=new Date(s.month+'-01T12:00');d.setMonth(d.getMonth()+i);update({month:d.toLocaleDateString('sv-SE').slice(0,7)})}
 const period=<div className="period"><button aria-label="Previous month" onClick={()=>shift(-1)}><ChevronLeft/></button><button title="Return to current month" onClick={()=>update({month:month()})}><CalendarDays/>{new Date(s.month+'-01T12:00').toLocaleDateString('en-US',{month:'long',year:'numeric'})}</button><button aria-label="Next month" onClick={()=>shift(1)}><ChevronRight/></button></div>
 const actions=<div className="actions"><button className="primary" onClick={()=>open('Income')}><Plus/>Add Income</button><button onClick={()=>open('Expense')}><Minus/>Add Expense</button></div>
 function metric(Icon:LucideIcon,label:string,n:number,tone:string,hint:string){return <article className={'metric '+tone}><div className="label"><i><Icon/></i>{label}</div><strong>{usd(n)}</strong><small>{hint}</small></article>}
 const periodName=s.month===month()?'this month':new Date(s.month+'-01T12:00').toLocaleDateString('en-US',{month:'short',year:'numeric'})
 const metrics=<section className="metrics">{metric(Wallet,'Tracked cash',m.total,'gold','Current balance')}{metric(ArrowDownLeft,'Income',r.income,'green','Received '+periodName)}{metric(ArrowUpRight,'Expenses',r.expenses,'pink','Paid '+periodName)}{metric(TrendingUp,'Net cash flow',r.net,'blue','After refunds, before trades')}</section>
 const view=(p:number,t=0,label='View all')=><button className="text" onClick={()=>go(p,t)}>{label}<ArrowRight/></button>
 const empty=(title:string,detail='')=><div className="empty"><b>{title}</b><small>{detail}</small></div>
 function panel(title:string,content:ReactNode,button?:ReactNode){return <article><div className="line head"><h2>{title}</h2>{button}</div>{content}</article>}
 function history(list:Entry[],full=false){return list.length?list.map(e=>{
 const o=original(s,e),sign=e.kind==='Buy'||e.kind==='Expense'||(e.kind==='Refund'&&o.kind==='Income')?'-':e.kind==='Sell'||e.kind==='Opening'||e.kind==='Income'||e.kind==='Refund'?'+':''
 const Icon=sign==='+'?ArrowDownLeft:sign?ArrowUpRight:ArrowLeftRight
 return <div className="record" key={e.id}><button className={'row '+(sign==='+'?'green':sign?'pink':'gold')} onClick={()=>open(e.kind,e.id)}>
 <i><Icon/></i><span><b>{description(s,e)}</b><small>{e.kind} · {e.date}{'account'in e?' · '+accountName(s,e.account):''}{'quantity'in e?' · '+e.quantity+' shares':''}{'project'in o&&o.project?' · '+find(s.projects,o.project).name:''}{'bill'in e&&e.bill?' · '+find(s.bills,e.bill).name+' '+e.due:''}</small></span>
 {e.kind!=='Skip'&&<b>{sign}{usd(amount(e))}</b>}</button>
 {full&&<><small>{e.notes}</small><div className="actions">{(e.kind==='Income'||e.kind==='Expense')&&<button className="text" onClick={()=>open('Refund','',e.id)}>Record refund</button>}{e.kind==='Income'&&!m.allocated.has(e.id)&&<button className="text" onClick={()=>open('Preset','',e.id)}>Apply budget preset</button>}</div></>}</div>
 }):empty('No transactions yet','Your recorded activity will appear here.')}
 function billList(compact=false){
 const list=compact?bills.filter(b=>!b.paused).slice(0,4):bills
 return list.length?list.map(b=><div key={b.id} className="record"><button className="row gold" onClick={()=>open('bills',b.id)}><i><CalendarDays/></i><span><b>{b.name}</b><small>{b.paused?'Paused':m.due(b)<today()?'Overdue':'Due'} · {m.due(b)} · {b.frequency}</small></span><b>{usd(b.amount)}</b></button>{!compact&&!b.paused&&<div className="actions"><button onClick={()=>open('Expense','',b.id)}>Mark paid</button><button onClick={()=>open('Skip','',b.id)}>Skip occurrence</button></div>}</div>):empty('No upcoming bills','Add reminders in Budget.')
 }
 const watch=s.assets.length?s.assets.slice(0,5).map(a=><button className="row" key={a.id} onClick={()=>open('assets',a.id)}><b>{a.symbol}</b><span>{a.name}</span><small>{a.price?'$'+a.price+' · '+a.asOf:'Unpriced'}</small></button>):empty('Your watchlist is empty','Add a stock or ETF in Investments.')
 const hero=<article className="hero"><Art design={s.design} fill={ratio}/><div className="heroContent"><div className="eyebrow"><Target/>Savings goal</div>
 <h2>{g?.name||(s.goals.length?'Choose a goal':'Your first goal')}</h2>
 {g?<><div><strong>{usd(m.funded[g.id])}</strong> of {usd(g.target)}</div><progress aria-label={g.name} max={1} value={Math.min(1,ratio)}/><small>{+(ratio*100).toFixed(2)}% funded · {usd(Math.max(0,g.target-m.funded[g.id]))} remaining</small></>:<p>Set a savings target and watch your {designs[s.design].toLowerCase()} fill as you save.</p>}
 <div className="actions"><button className="primary" onClick={()=>!g&&s.goals.length?(page===3?document.querySelector('.hero + .line')?.scrollIntoView():go(3)):open(g?'Fund':'goals','',g?.id)}><Plus/>{g?'Fund goal':s.goals.length?'My goals':'Create goal'}</button><button className="text" onClick={()=>go(3,1)}>Designs <ChevronRight/></button></div></div>
 <button className="badge" onClick={()=>go(3,1)}><Flower2/>{designs[s.design]}</button></article>
 const breakdown=panel('Cash breakdown',<><div className="stackbar">{[m.free[''],m.savings,m.total-m.free['']-m.savings].map((balance,i)=><span key={i} style={{width:(m.total?balance/m.total*100:0)+'%',background:['#ccaa64','#22634c','#a0bba4'][i]}}/>)}</div>
 {[['Unallocated',m.free['']],['Savings envelopes',m.savings],['Other envelopes',m.total-m.free['']-m.savings]].map(([label,n],i)=><div className="line balance" key={label}><span><em style={{background:['#ccaa64','#22634c','#a0bba4'][i]}}/>{label}</span><b>{usd(+n)}</b></div>)}
 <div className="line balance rule"><span>Expected · unpaid</span><b>{usd(m.expected)}</b></div><small>Expected payments are excluded from cash.</small></>,view(2,0,'Budget'))
 function overview(){return <>{metrics}{hero}<section className="columns"><div className="stack">{panel('Recent transactions',history(entries.slice(0,5)),view(1))}{panel('Upcoming bills',billList(true),view(2,1))}</div><div className="stack">{breakdown}{panel('Watchlist · manual',watch,view(4))}</div></section></>}
 function transactions(){
 if(tab===1)return panel('Expected payments',s.payments.length?s.payments.map(p=>{
 const left=m.left[p.id],status=!left?'Paid':p.canceled?'Canceled':left<p.amount?'Partially paid':'Pending'
 return <div className="record" key={p.id}><div className="line"><h3>{p.name}</h3><b>{usd(left)} of {usd(p.amount)} outstanding</b></div><p>{status}{left&&!p.canceled&&p.date&&p.date<today()?' · Overdue':''} {p.date}{p.project?' · '+find(s.projects,p.project).name:''}</p><small>{p.notes}</small><div className="actions">{!!left&&!p.canceled&&<button className="primary" onClick={()=>open('Income','',p.id)}>Record receipt</button>}<button onClick={()=>open('payments',p.id)}>Edit</button></div>{history(entries.filter(e=>e.kind==='Income'&&e.payment===p.id))}</div>
 }):empty('No expected payments'),<button onClick={()=>open('payments')}><Plus/>Add payment</button>)
 if(tab===2)return <>{panel('Projects',!s.projects.length&&empty('No projects yet'),<button onClick={()=>open('projects')}><Plus/>Add project</button>)}{s.projects.map(p=>{
 const list=entries.filter(e=>{const o=original(s,e);return 'project'in o&&o.project===p.id}),profit=report(s,list).net
 return <article key={p.id}><div className="line"><h2>{p.name}</h2><button onClick={()=>open('projects',p.id)}>Edit</button></div><p>{p.client} · {p.hours} hours · {p.notes}</p><b>Cash-basis project profit {usd(profit)} · {p.hours?usd(Math.round(profit/p.hours))+'/hour':'No hours recorded'}</b>
 {s.payments.filter(a=>a.project===p.id).map(a=><button className="row" key={a.id} onClick={()=>open('payments',a.id)}>{a.name} · {a.canceled?'Canceled':usd(m.left[a.id])+' expected'}</button>)}{history(list)}</article>})}</>
 const fields=['Search','From','Through','Type','Source','Category','Project']
 const choices=[...new Set(entries.map(e=>e.kind))]
 const list=entries.filter(e=>{const o=original(s,e);return (!filters.From||e.date>=filters.From)&&(!filters.Through||e.date<=filters.Through)&&(!filters.Type||e.kind===filters.Type)&&(!filters.Source||o.kind==='Income'&&o.source.toLowerCase().includes(filters.Source.toLowerCase()))&&(!filters.Category||o.kind==='Expense'&&o.category.toLowerCase().includes(filters.Category.toLowerCase()))&&(!filters.Project||'project'in o&&o.project===filters.Project)&&[description(s,e),e.notes,o.kind==='Income'?o.client:'',e.kind].join(' ').toLowerCase().includes((filters.Search||'').toLowerCase())})
 return <>{metrics}<article><div className="line"><h2>All activity</h2><button onClick={()=>open('Opening')}>Add opening cash</button></div><p>Selected month · Purchases {usd(r.buys)} · Sales {usd(r.sales)} · Expense refunds {usd(r.returned)} · Income reversals {usd(r.reversed)}</p>
 <div className="filters">{fields.map((a,i)=><label key={a}>{a}{i===3||i===6?<select value={filters[a]||''} onChange={e=>filter({...filters,[a]:e.target.value})}><option value="">All</option>{(i===3?choices.map(id=>({id,name:id})):s.projects).map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select>:<input type={i===1||i===2?'date':'search'} value={filters[a]||''} onChange={e=>filter({...filters,[a]:e.target.value})}/>}</label>)}<button onClick={()=>filter({})}>Clear filters</button></div>{history(list,true)}</article></>
 }
 function budget(){
 if(tab)return panel('Bill reminders',billList(),<button onClick={()=>open('bills')}><Plus/>Add bill</button>)
 return <>{panel('Unallocated · '+usd(m.free['']),<><p>Envelopes carry forward. Spending beyond free cash requires a funding correction. Percentages apply to new allocations only.</p><div className="actions"><button className="primary" onClick={()=>open('Preset')}>Apply budget preset</button><button onClick={()=>open('Move')}>Move money</button><button onClick={()=>open('accounts')}><SlidersHorizontal/>Edit envelopes</button></div></>)}
 <section className="grid">{active.map(a=>{
 const list=monthly.filter(e=>'account'in e&&e.account===a.id),spent=report(s,list).expenses
 return <article key={a.id}><div className="line"><h3>{a.name}</h3><b>{a.rate/100}%</b></div><strong>{usd(m.balances[a.id])}</strong>
 <small>{usd(m.free[a.id])} {a.saving?'undesignated':'available'} · {usd(spent)} spent in {s.month}</small>
 <progress aria-label="Free share of envelope" max={m.balances[a.id]||1} value={m.free[a.id]}/>
 <details><summary>Spending & activity</summary>{history(list)}</details><button className="text" onClick={()=>open('Move','',a.id)}>Allocate funds <ArrowRight/></button></article>})}</section></>
 }
 function goals(){
 if(tab)return <>{panel('Design gallery',<><strong>{usd(m.earnings)}</strong><p>Lifetime earnings after income reversals. {next<0?'All designs unlocked':designs[next]+' unlocks at '+usd(s.thresholds[next])}.</p><small>Goal funding controls the fill. Earned designs stay unlocked.</small></>)}
 <section className="grid">{designs.map((name,i)=><article key={name}><Art design={i} fill={ratio} small/><h3>{name}</h3><button disabled={!s.unlocked[i]||i===s.design} onClick={()=>update({design:i})}>{!s.unlocked[i]?<><Lock/>{usd(s.thresholds[i])} earnings</>:i===s.design?<><Check/>Selected</>:'Select design'}</button></article>)}</section></>
 return <>{hero}<div className="line"><h2>Savings goals</h2><button onClick={()=>open('goals')}><Plus/>Add goal</button></div>
 {s.goals.map(a=>{
 const n=m.funded[a.id],left=a.target-n,periods=(+a.date.slice(0,4)-+today().slice(0,4))*12+(+a.date.slice(5,7)-+today().slice(5,7))+1
 return <article key={a.id}><div className="line"><h2><em style={{background:a.color}}/>{a.name}</h2><button onClick={()=>open('goals',a.id)}>Edit</button></div><p>{accountName(s,a.account)} · {usd(m.free[a.account])} undesignated</p>
 <strong>{usd(n)}</strong> of {usd(a.target)} · {+(100*n/a.target).toFixed(2)}% funded
 <progress max={a.target} value={Math.min(a.target,n)} aria-label={a.name}/>
 <p>{left<0?usd(-left)+' over target':usd(left)+' remaining'} {a.date&&' · '+a.date+' · '+(left<=0?'Complete':a.date<today()?'Deadline passed':'Required pace '+usd(Math.ceil(left/periods))+'/month including this month')}</p>
 <div className="actions"><button className="primary" onClick={()=>open('Fund','',a.id)}>Fund goal</button><button onClick={()=>open('Release','',a.id)}>Withdraw</button><button onClick={()=>update({selected:g===a?'':a.id})}>{g===a?'Unselect dashboard goal':'Show on overview'}</button></div>
 <details><summary>Funding history</summary>{history(entries.filter(e=>'goal'in e&&e.goal===a.id))}</details></article>})}</>
 }
 function investments(){const missing=s.assets.filter(a=>m.holdings[a.id].qty.gt(0)&&!a.price)
 return <>{panel('Priced holdings',<><strong>{usd(m.priced)}</strong><p>Manual prices only · Separate from cash</p><small>Unpriced holdings excluded · {missing.map(a=>a.symbol).join(', ')||'None'}</small><p>Stocks and ETFs only. Average cost is informational. No dividends, splits, shorts, options or tax reporting.</p></>,<button className="primary" onClick={()=>open('assets')}><Plus/>Add security</button>)}
 {!s.assets.length&&empty('Start your watchlist','Add a security before recording holdings or trades.')}
 {s.assets.map(a=>{const h=m.holdings[a.id];return <article key={a.id}><div className="line"><h2>{a.symbol} · {a.name}</h2><button onClick={()=>open('assets',a.id)}>Edit price & notes</button></div>
 <p>{a.price?'Manual $'+a.price+' as of '+a.asOf:'Price unknown'} · {a.notes}</p><strong>{h.qty.toFixed()} shares</strong><p>Value {h.value===null?'unknown':usd(h.value)} · Basis {usd(h.basis.round().toNumber())} · Realized {usd(h.realized.round().toNumber())} · Unrealized {h.value===null?'unknown':usd(h.basis.neg().plus(h.value).round().toNumber())}</p>
 <div className="actions"><button className="primary" onClick={()=>open('Buy','',a.id)}>Buy</button><button onClick={()=>open('Sell','',a.id)}>Sell</button><button onClick={()=>open('Holding','',a.id)}>Opening holding</button></div>{history(entries.filter(e=>'asset'in e&&e.asset===a.id))}</article>})}</>}
 function settings(){return <>{panel('Profile & appearance',<div className="actions"><button onClick={()=>open('Preferences')}>Preferences & milestones</button><button onClick={switchMode}>{demo?'Exit demo':'Try demo mode'}</button>{!s.setup&&<button onClick={()=>open('Setup')}>Set up profile</button>}</div>)}
 {panel('Data & backups',<><p>Your data stays in this browser and does not sync across devices. Clearing browser data can remove your records. Exports contain personal financial information.</p><div className="actions"><button onClick={()=>saveFile(s)}>Export JSON</button><button onClick={()=>saveFile(s,csv(s),'csv')}>Transaction CSV</button></div><label>Restore JSON backup (8 MiB maximum)<input type="file" accept=".json" onChange={async e=>{const f=e.target.files?.[0];e.target.value='';if(!f)return;try{check(f.size<=maxBytes,'File too large.');const data=evaluate(JSON.parse(await f.text())).s;check(data.demo===demo,'Demo and personal books must stay separate.');open('Restore','','',data)}catch(ex){err('Restore failed. '+(ex as Error).message)}}}/></label></>)}
 {panel('How balances work',<><p>Tracked cash equals unallocated cash plus all envelopes. Goals designate savings already inside envelopes.</p><p>Monthly net cash flow equals received income plus expense refunds minus expenses and income reversals. Opening cash and net trade proceeds also affect cash, separately.</p><p>Lifetime earnings equal received income less linked income refunds. Expected payments and reminders have no cash effect.</p></>)}</>}
 const tabs=page===1?['Activity','Expected payments','Projects']:page===2?['Envelopes','Bills']:page===3?['My goals','Design gallery']:[]
 return <div className={'app '+s.theme+(s.motion?'':' still')} onKeyDown={e=>{if(e.key==='Escape'&&mobile){toggle(false);menu.current?.focus()}}}>
 <aside className={mobile?'shown':''}><div className="brand"><Rose/>Rose Reserve</div><small>Track your work. Build your future.</small>
 <nav>{pages.map((p,i)=>{const Icon=icons[i];return <button key={p} onClick={()=>go(i)} aria-current={page===i?'page':undefined}><Icon/>{p}</button>})}</nav>
 <div className="sidebottom">{!s.setup&&<button onClick={switchMode}><Landmark/>Try demo mode</button>}
 <button className="profile" onClick={()=>{toggle(false);open(s.setup?'Preferences':'Setup')}}><i>{s.name[0]?.toUpperCase()||<Flower2/>}</i><span>{s.name||'Set up profile'}<small>{s.setup?'Personal workspace':'Get started'}</small></span><ChevronRight/></button></div></aside>
 <main><div className="mobile"><button ref={menu} aria-expanded={mobile} aria-label="Navigation" onClick={()=>toggle(!mobile)}>{mobile?<X/>:<Menu/>}</button><div className="brand"><Rose/>Rose Reserve</div></div>
 {demo&&<div className="line demo"><b>Demo mode · Sample records</b><button onClick={switchMode}>Exit demo</button></div>}
 <header className="top"><div className="title"><h1>{pages[page]}</h1>{page<3&&period}</div>{page<2&&actions}</header>
 {error&&<p role="alert">{error}</p>}
 {tabs.length>0&&<div className="tabs">{tabs.map((t,i)=><button key={t} aria-pressed={i===tab} onClick={()=>sub(i)}>{t}</button>)}</div>}
 {[overview,transactions,budget,goals,investments,settings][page]()}
 </main>
 {modal&&<Dialog book={modal.base.s} request={modal.request} close={()=>show(undefined)} save={save}/>}</div>
}
createRoot(document.getElementById('root')!).render(<App/>)
