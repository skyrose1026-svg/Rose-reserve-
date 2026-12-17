import {useState,useEffect,useRef,type ReactNode} from 'react'
import {createRoot} from 'react-dom/client'
import {LayoutDashboard,ArrowLeftRight,Wallet,Target,ChartNoAxesCombined,Settings,Plus,Minus,ArrowDownLeft,ArrowUpRight,TrendingUp,ChevronRight,CalendarDays,ChevronLeft,Lock,Check,SlidersHorizontal,Flower2,Landmark,ArrowRight,Menu,X, type LucideIcon} from 'lucide-react'
import '@fontsource/dm-sans/latin-400.css'
import '@fontsource/dm-sans/latin-500.css'
import '@fontsource/dm-sans/latin-700.css'
import '@fontsource/lora/latin-500.css'
import './style.css'
import {type State,type Entry,annualEquivalent,amount,ticker,description,original,usd,today,month,find,accountName,evaluate,goalPlan,achievements,type Achievement,designs,report,spending,csv,check} from './model'
import {commit,read,maxBytes} from './store'
import {Dialog,saveFile,type Request,type Action} from './forms'
import {weeklyReview,monthlyReview} from './reviews'
import {Investments} from './investments'
import {portfolio} from './portfolio'
import {Art,Rose} from './art'
const pages=['Overview','Transactions','Budget','Goals','Investments','Settings','Reviews']
const icons=[LayoutDashboard,ArrowLeftRight,Wallet,Target,ChartNoAxesCombined,Settings,CalendarDays]
const channel=typeof BroadcastChannel==='function'?new BroadcastChannel('rose-reserve'):null
type Book=Awaited<ReturnType<typeof read>>
function App(){
 const [demo,mode]=useState(false),[book,setBook]=useState<Book>(),[error,err]=useState(''),[modal,show]=useState<{request:Request,base:Book}>()
 const [page,change]=useState(0),[tab,sub]=useState(0),[mobile,toggle]=useState(false)
 const [detail,inspect]=useState('')
 const [filters,filter]=useState<Record<string,string>>({})
 const [receipt,offer]=useState('')
 const [notice,announce]=useState('')
 const saving=useRef(false)
 useEffect(()=>{
  if(!notice)return
  const timer=setTimeout(()=>announce(''),6500)
  return ()=>clearTimeout(timer)
 },[notice])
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
 const pool=detail.startsWith('pool:')?detail.slice(5):undefined
 const m=evaluate(book.s,pool),s=m.s,g=m.selectedGoal,plan=g?goalPlan(g,m.funded[g.id]):null,ratio=plan?.fill??0
 const activeGoals=s.goals.filter(a=>!a.archived)
 const next=s.unlocked.indexOf(false),entries=s.entries.slice().reverse().sort((a,b)=>b.date.localeCompare(a.date))
 const monthly=entries.filter(e=>e.date.startsWith(s.month)),r=report(s,monthly)
 const active=s.accounts.filter(a=>!a.archived)
 const bills=s.bills.slice().sort((a,b)=>m.due(a).localeCompare(m.due(b)))
 function go(p:number,t=0){inspect('');offer('');announce('');if(mobile)menu.current?.focus();change(p);sub(t);toggle(false);filter({});err('');window.scrollTo(0,0)}
 function open(action:Action,id='',link='',data?:State){err('');show({request:{action,id,link,data},base:book!})}
 function celebrate(before:State,after:State){
 const awards=after.achievements.filter(id=>!before.achievements.includes(id)).map(id=>achievements[id])
 const unlocked=designs.filter((_,i)=>after.unlocked[i]&&!before.unlocked[i])
 announce([...awards,...unlocked.map(name=>name+' unlocked')].join(' · '))
 }
 async function save(data:State){
 if(saving.current)throw Error('Save already in progress.')
 saving.current=true
 try{
 const base=modal?.base??book!
 const result=await commit(data,base.rev)
 const added=result.s.entries[base.s.entries.length]
 const action=modal?.request.action
 offer(action==='Income'&&!modal?.request.id&&added?.kind==='Income'?added.id:
  action==='Preset'&&!modal?.request.id&&added?.kind==='Preset'?added.receipt:
  action==='goals'&&modal?.request.fromIncome?receipt:'')
 if(action==='Restore'||!action)announce('')
 else celebrate(base.s,result.s)
 setBook(result);show(undefined);err('');channel?.postMessage(true)
 }finally{saving.current=false}
 }
 async function backup(){
 if(saving.current)throw Error('Save already in progress.')
 saving.current=true
 try{
 const base=modal?.base??book!
 const data=structuredClone(base.s)
 const first=!data.achievements.includes('first-backup')
 if(first)data.achievements.push('first-backup')
 const content=JSON.stringify(data)
 check(new Blob([content]).size<=maxBytes,'Backup limit of 8 MiB exceeded.')
 saveFile(data,content)
 if(first){
 const result=await commit(data,base.rev)
 setBook(result)
 if(modal)show({...modal,base:result})
 else celebrate(base.s,result.s)
 channel?.postMessage(true)
 }
 err('')
 }finally{saving.current=false}
 }
 const update=(patch:Partial<State>)=>save({...s,...patch}).catch(e=>err('Save failed. '+e.message))
 const switchMode=()=>{go(0);setBook(undefined);mode(!demo)}
 function shift(i:number){const d=new Date(s.month+'-01T12:00');d.setMonth(d.getMonth()+i);update({month:d.toLocaleDateString('sv-SE').slice(0,7)})}
 const period=<div className="period"><button aria-label="Previous month" onClick={()=>shift(-1)}><ChevronLeft/></button><button title="Return to current month" onClick={()=>update({month:month()})}><CalendarDays/>{new Date(s.month+'-01T12:00').toLocaleDateString('en-US',{month:'long',year:'numeric'})}</button><button aria-label="Next month" onClick={()=>shift(1)}><ChevronRight/></button></div>
 const actions=<div className="actions"><button className="primary" onClick={()=>open('Income')}><Plus/>Add Income</button><button onClick={()=>open('Expense')}><Minus/>Add Expense</button></div>
 function metric(Icon:LucideIcon,label:string,n:number,tone:string,hint:string){return <article className={'metric '+tone}><div className="label"><i><Icon/></i>{label}</div><strong>{usd(n)}</strong><small>{hint}</small><button className="text" aria-label={'View '+label+' records'} aria-expanded={detail===label} onClick={()=>inspect(detail===label?'':label)}>Records <ChevronRight/></button></article>}
 const periodName=s.month===month()?'this month':new Date(s.month+'-01T12:00').toLocaleDateString('en-US',{month:'short',year:'numeric'})
 const metrics=<><section className="metrics">{metric(Wallet,'Tracked cash',m.total,'gold','Current balance')}{metric(ArrowDownLeft,'Income',r.income,'green','Received '+periodName)}{metric(ArrowUpRight,'Expenses',r.expenses,'pink','Paid '+periodName)}{metric(TrendingUp,'Net cash flow',r.net,'blue','After refunds, before trades')}</section>{detail&&pool===undefined&&metricRecords()}</>
 const view=(p:number,t=0,label='View all')=><button className="text" onClick={()=>go(p,t)}>{label}<ArrowRight/></button>
 const empty=(title:string,detail='')=><div className="empty"><b>{title}</b><small>{detail}</small></div>
 function panel(title:string,content:ReactNode,button?:ReactNode){return <article><div className="line head"><h2>{title}</h2>{button}</div>{content}</article>}
 function metricRecords(){
 const cash=detail==='Tracked cash'
 const list=cash?entries.filter(e=>['Opening','Income','Expense','Refund','Buy','Sell'].includes(e.kind)):
 monthly.filter(e=>detail==='Net cash flow'?['Income','Expense','Refund'].includes(e.kind):detail==='Income'?e.kind==='Income':e.kind==='Expense')
 const note=cash?'All dates. Opening cash, receipts, spending, refunds and trades change total cash. Internal transfers leave it unchanged.':
 detail==='Net cash flow'?'Income plus expense refunds less expenses and income reversals. Trades are excluded.':'Gross amounts before refunds and reversals.'
 return panel(detail+' · '+(cash?'All dates':s.month),<><p>{note}</p>{history(list)}</>,<button onClick={()=>inspect('')}>Close</button>)
 }
 function history(list:Entry[],full=false,changes?:Map<string,number>){return list.length?list.map(e=>{
 const delta=changes?.get(e.id)
 const o=original(s,e),sign=delta!==undefined?(delta<0?'-':'+'):e.kind==='Buy'||e.kind==='Expense'||(e.kind==='Refund'&&o.kind==='Income')?'-':e.kind==='Sell'||e.kind==='Opening'||e.kind==='Income'||e.kind==='Refund'?'+':''
 const Icon=sign==='+'?ArrowDownLeft:sign?ArrowUpRight:ArrowLeftRight
 return <div className="record" key={e.id}><button className={'row '+(sign==='+'?'green':sign?'pink':'gold')} onClick={()=>open(e.kind,e.id)}>
 <i><Icon/></i><span><b>{description(s,e)}</b><small>{e.kind} · {e.date}{'account'in e?' · '+accountName(s,e.account):''}{'quantity'in e?' · '+e.quantity+' shares':''}{'project'in o&&o.project?' · '+find(s.projects,o.project).name:''}{'bill'in e&&e.bill?' · '+find(s.bills,e.bill).name+' '+e.due:''}</small></span>
 {e.kind!=='Skip'&&<b>{sign}{usd(delta===undefined?amount(e):Math.abs(delta))}</b>}</button>
 {full&&<><small>{e.kind==='Expense'&&[e.merchant,e.tags].filter(Boolean).join(' · ')}</small><small>{e.notes}</small><div className="actions">{(e.kind==='Income'||e.kind==='Expense')&&<button className="text" onClick={()=>open('Refund','',e.id)}>Record refund</button>}{e.kind==='Income'&&!m.allocated.has(e.id)&&<button className="text" onClick={()=>open('Preset','',e.id)}>Apply budget preset</button>}</div></>}</div>
 }):empty('No transactions yet','Your recorded activity will appear here.')}
 function billList(compact=false){
 const list=compact?bills.filter(b=>!b.paused).slice(0,4):bills
 return list.length?list.map(b=>{
 const due=m.due(b)
 const past=compact?[]:entries.filter(e=>'bill'in e&&e.bill===b.id)
 return <div key={b.id} className="record">
 <button className="row gold" onClick={()=>open('bills',b.id)}><i><CalendarDays/></i><span><b>{b.name}</b>
 <small>{b.subscription?'Subscription · ':''}{b.paused?'Paused':due<today()?'Overdue':'Unpaid'} · {due} · {b.frequency}</small></span><b>{usd(b.amount)}</b></button>
 {!compact&&<>
 <p>{b.purpose}{b.purpose&&' · '}{b.decision&&b.decision+' · '}{usd(annualEquivalent(b))} annual equivalent</p>
 {b.preferred&&<small>Preferred · {accountName(s,b.preferred)} · No reservation</small>}
 <div className="actions">
 {!b.paused&&<><button onClick={()=>open('Expense','',b.id)}>Mark paid</button><button onClick={()=>open('Skip','',b.id)}>Skip occurrence</button></>}
 <button onClick={()=>open('bills',b.id)}>Edit reminder</button>
 <button onClick={()=>update({bills:s.bills.map(x=>x===b?{...b,paused:!b.paused,updated:new Date().toISOString()}:x)})}>{b.paused?'Resume reminders':'Pause reminders'}</button>
 {b.url&&<a className="manage" href={b.url} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer">Manage externally ↗</a>}
 </div>
 {past.length>0&&<details><summary>Occurrence history ({past.length})</summary>
 {past.map(e=>'bill'in e&&<button key={e.id} className="row" onClick={()=>open(e.kind,e.id)}>
 <span>{e.due} · {e.kind==='Skip'?'Skipped':'Paid'}<small>Recorded {e.date}</small></span>{e.kind==='Expense'&&usd(e.amount)}</button>)}</details>}
 </>}
 </div>
 }):empty('No upcoming bills','Add reminders in Budget.')
 }
 function renewals(){
 const list=bills.filter(b=>b.subscription&&!b.paused).map(b=>({b,date:m.due(b,today())})).sort((a,b)=>a.date.localeCompare(b.date))
 return panel('Upcoming renewals',<>
 <small>Next unpaid renewal per active subscription. Pausing reminders leaves external services unchanged.</small>
 {list.length?list.map(({b,date})=><button className="row" key={b.id} onClick={()=>open('bills',b.id)}>
 <span>{b.name}<small>{date} · {b.frequency}{b.decision&&' · '+b.decision}</small></span><b>{usd(b.amount)}</b></button>):empty('No active subscriptions')}
 </>)
 }
 const valuation=portfolio(m)
 const watch=s.watchlist.length?s.watchlist.slice(0,5).map(w=>find(s.assets,w.asset)).map(a=><button className="row" key={a.id} onClick={()=>open('assets',a.id)}><b>{ticker(a)}</b><span>{a.name}</span><small>{a.price?'$'+a.price+' · '+a.asOf:'Unpriced'}</small></button>):empty('Your watchlist is empty','Add a stock or ETF in Investments.')
 const hero=<article className="hero"><Art design={s.design} fill={ratio}/><div className="heroContent"><div className="eyebrow"><Target/>Savings goal</div>
 <h2>{g?.name||(activeGoals.length?'Choose a goal':s.goals.length?'No active goal':'Your first goal')}</h2>
 {g&&plan?<><div><strong>{usd(m.funded[g.id])}</strong> of {usd(g.target)}</div><progress aria-label={g.name} aria-valuetext={plan.percent+'% funded'} max={1} value={Math.min(1,ratio)}/><small>{plan.percent}% funded · {plan.over?usd(plan.over)+' over target':usd(plan.remaining)+' remaining'}</small></>:<p>{activeGoals.length?'Select an active goal to show its progress here.':'Set a savings target to start filling your '+designs[s.design].toLowerCase()+'.'}</p>}
 <small>{next<0?'All designs unlocked':'Next design · '+designs[next]+' at '+usd(s.thresholds[next])+' lifetime earnings'}</small>
 <div className="actions"><button className="primary" onClick={()=>!g&&activeGoals.length?(page===3?document.querySelector('.hero + .line')?.scrollIntoView():go(3)):open(g?'Fund':'goals','',g?.id)}><Plus/>{g?'Fund goal':activeGoals.length?'My goals':'Create goal'}</button><button className="text" onClick={()=>go(3,1)}>Designs <ChevronRight/></button></div></div>
 <button className="badge" onClick={()=>go(3,1)}><Flower2/>{designs[s.design]}</button></article>
 function poolRecords(id:string){
 return <><button className="text" aria-expanded={pool===id} onClick={()=>inspect(pool===id?'':'pool:'+id)}>Balance activity <ChevronRight/></button>
 {pool===id&&<><small>All dates · amounts entering or leaving this pool</small>{history(entries.filter(e=>m.changes.get(e.id)),false,m.changes)}</>}</>
 }
 const ready=panel('Ready to Spend',<>
 <details className="ready"><summary><strong>{usd(m.ready)}</strong> · {m.included.length} selected</summary>
 {m.included.length?m.included.map(a=><div className="line balance" key={a.id}><span>{a.name}</span><b>{usd(m.free[a.id])}</b></div>):<p>Choose ordinary spending envelopes to get started.</p>}</details>
 <small>Current recorded allocations only. Affordability isn’t guaranteed. Unallocated cash, savings, bill reserves and investment funding are excluded. Reminders alone reserve nothing.</small>
 </>,<button className="text" onClick={()=>open('accounts')}>Choose envelopes</button>)
 const breakdown=panel('Cash breakdown',<><div className="stackbar">{[m.free[''],m.savings,m.total-m.free['']-m.savings].map((balance,i)=><span key={i} style={{width:(m.total?balance/m.total*100:0)+'%',background:['#ccaa64','#22634c','#a0bba4'][i]}}/>)}</div>
 {[['Unallocated',m.free['']],['Savings envelopes',m.savings],['Other envelopes',m.total-m.free['']-m.savings]].map(([label,n],i)=><div className="line balance" key={label}><span><em style={{background:['#ccaa64','#22634c','#a0bba4'][i]}}/>{label}</span><b>{usd(+n)}</b></div>)}
 <small>{usd(m.designated)} of savings is designated to goals. This money stays inside savings.</small>
 {view(3,0,'View goals')}
 <div className="line balance rule"><span>Priced investments{valuation.missing.length?' · Partial':''}</span><b>{valuation.market===null?'Unavailable':usd(valuation.market)}</b></div>
 <small>Separate from cash. {valuation.missing.length?'Excluded · '+valuation.missing.map(ticker).join(', '):'Manual prices only.'}</small>{view(4,0,'View holdings')}
 <div className="line balance rule"><span>Expected · unpaid</span><b>{usd(m.expected)}</b></div><small>Expected payments are excluded from cash.</small>{view(1,1,'View payments')}</>,view(2,0,'Budget'))
 function overview(){return <>{metrics}{hero}<section className="columns"><div className="stack">{panel('Recent transactions',history(entries.slice(0,5)),view(1))}{panel('Upcoming bills',billList(true),view(2,1))}</div><div className="stack">{ready}{breakdown}{panel('Watchlist · manual',watch,view(4,1))}</div></section></>}
 function transactions(){
 if(tab===3){
 const editor=(action:'Income'|'Expense',templateId?:string)=>show({request:{action,editingTemplate:true,templateId},base:book!})
 return panel('Transaction templates',<>
 <div className="actions"><button onClick={()=>editor('Expense')}>New expense template</button><button onClick={()=>editor('Income')}>New income template</button></div>
 <p>Use a template to start an editable entry. Review it before saving.</p>
 {s.templates.map(t=><div className="record" key={t.id}>
 <h3>{t.name}</h3><p>{t.archived?'Archived · ':''}{t.kind} · {t.kind==='Income'?t.source:t.category}{t.amount?' · '+usd(t.amount):''}</p>
 <div className="actions">
 {!t.archived&&<button className="primary" onClick={()=>show({request:{action:t.kind,templateId:t.id},base:book!})}>Use template</button>}
 <button onClick={()=>editor(t.kind,t.id)}>Edit</button>
 <button onClick={()=>update({templates:s.templates.map(x=>x===t?{...t,archived:!t.archived,updated:new Date().toISOString()}:x)})}>{t.archived?'Unarchive':'Archive'}</button>
 </div></div>)}</>)
 }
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
 const list=entries.filter(e=>{const o=original(s,e);return (!filters.From||e.date>=filters.From)&&(!filters.Through||e.date<=filters.Through)&&(!filters.Type||e.kind===filters.Type)&&(!filters.Source||o.kind==='Income'&&o.source.toLowerCase().includes(filters.Source.toLowerCase()))&&(!filters.Category||o.kind==='Expense'&&o.category.toLowerCase().includes(filters.Category.toLowerCase()))&&(!filters.Project||'project'in o&&o.project===filters.Project)&&[description(s,e),e.notes,o.kind==='Expense'?[o.merchant,o.tags].join(' '):'',o.kind==='Income'?o.client:'',e.kind].join(' ').toLowerCase().includes((filters.Search||'').toLowerCase())})
 return <>{metrics}<article><div className="line"><h2>All activity</h2><button onClick={()=>open('Opening')}>Add opening cash</button></div><p>Selected month · Purchases {usd(r.buys)} · Sales {usd(r.sales)} · Expense refunds {usd(r.returned)} · Income reversals {usd(r.reversed)}</p>
 <div className="filters">{fields.map((a,i)=><label key={a}>{a}{i===3||i===6?<select value={filters[a]||''} onChange={e=>filter({...filters,[a]:e.target.value})}><option value="">All</option>{(i===3?choices.map(id=>({id,name:id})):s.projects).map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select>:<input type={i===1||i===2?'date':'search'} value={filters[a]||''} onChange={e=>filter({...filters,[a]:e.target.value})}/>}</label>)}<button onClick={()=>filter({})}>Clear filters</button></div>{history(list,true)}</article></>
 }
 function budget(){
 if(tab===2)return <>{panel('Spending trackers',<p>Monitor {s.month} without reserving money. Refunds count in the month recorded. Trackers can overlap, so their totals cannot be added together.</p>,<button onClick={()=>open('trackers')}><Plus/>Add tracker</button>)}
 <section className="grid">{s.trackers.map(t=>{
 const data=spending(s,t)
 return <article key={t.id}>
 <div className="line"><h3>{t.field} · {t.name}</h3><button onClick={()=>open('trackers',t.id)}>Edit</button></div>
 <small>Net spending</small><strong>{usd(data.net)}</strong>
 <div className="line balance">Gross expenses<b>{usd(data.gross)}</b></div>
 <div className="line balance">Linked refunds<b>{usd(data.refunds)}</b></div>
 {t.threshold?<p>{data.percent}% of {usd(t.threshold)}{data.excess>0&&<b> · {usd(data.excess)} over</b>}</p>:<p>No monthly threshold</p>}
 <details><summary>Matching records</summary>{history(data.records)}</details>
 </article>
 })}</section></>
 if(tab)return <>{renewals()}{panel('Bill reminders',<>
 <p>Annual equivalents normalize weekly × 52, monthly × 12 or yearly × 1 for comparison. Actual calendar-year spending may differ.</p>
 {billList()}</>,<button onClick={()=>open('bills')}><Plus/>Add bill</button>)}</>
 return <>{ready}{panel('Unallocated · '+usd(m.free['']),<><p>Envelopes carry forward. Spending beyond free cash requires a funding correction. Percentages apply to new allocations only.</p>{poolRecords('')}<div className="actions"><button className="primary" onClick={()=>open('Preset')}>Apply budget preset</button><button onClick={()=>open('Move')}>Move money</button><button onClick={()=>open('accounts')}><SlidersHorizontal/>Edit envelopes</button></div></>)}
 <section className="grid">{active.map(a=>{
 const list=monthly.filter(e=>'account'in e&&e.account===a.id),spent=report(s,list).expenses
 return <article key={a.id}><div className="line"><h3>{a.name}</h3><b>{a.rate/100}%</b></div><strong>{usd(m.balances[a.id])}</strong>
 <small>{a.saving?usd(m.balances[a.id]-m.free[a.id])+' designated to goals':a.purpose==='bills'?'Reserved for bills':a.purpose==='investment'?'Investment funding':a.ready?'Ready to Spend':'Ordinary spending'}</small>
 <small>{usd(m.free[a.id])} {a.saving?'undesignated':a.purpose==='bills'||a.purpose==='investment'?'reserved':'available'} · {usd(spent)} spent in {s.month}</small>
 <progress aria-label="Free share of envelope" max={m.balances[a.id]||1} value={m.free[a.id]}/>
 {poolRecords(a.id)}<details><summary>Spending & activity</summary>{history(list)}</details><button className="text" onClick={()=>open('Move','',a.id)}>Allocate funds <ArrowRight/></button></article>})}</section></>
 }
 function goals(){
 if(tab)return <>{panel('Design gallery',<><strong>{usd(m.earnings)}</strong><p>Lifetime earnings after income reversals. {next<0?'All designs unlocked':designs[next]+' unlocks at '+usd(s.thresholds[next])}.</p><small>Goal funding controls the fill. Earned designs stay unlocked.</small></>)}
 <section className="grid">{designs.map((name,i)=><article key={name}><Art design={i} fill={ratio} small/><h3>{name}</h3><button disabled={!s.unlocked[i]||i===s.design} onClick={()=>update({design:i})}>{!s.unlocked[i]?<><Lock/>{usd(s.thresholds[i])} earnings</>:i===s.design?<><Check/>Selected</>:'Select design'}</button></article>)}</section></>
 return <>{hero}<div className="line"><h2>Savings goals</h2><button onClick={()=>open('goals')}><Plus/>Add goal</button></div>
 {s.goals.map(a=>{
 const n=m.funded[a.id],p=goalPlan(a,n)
 return <article key={a.id}><div className="line"><h2><em style={{background:a.color}}/>{a.name}{a.archived?' · Archived':''}</h2><button onClick={()=>open('goals',a.id)}>Edit</button></div>
 <p>{accountName(s,a.account)} · {usd(m.free[a.account])} undesignated</p>
 <strong>{usd(n)}</strong> of {usd(a.target)} · {p.percent}% funded
 <progress max={a.target} value={Math.min(a.target,n)} aria-label={a.name} aria-valuetext={p.percent+'% funded'}/>
 <p>{usd(p.remaining)} remaining{p.over>0&&' · '+usd(p.over)+' over target'}{a.date&&' · Deadline '+a.date}</p>
 {a.archived?<p>Archived funds stay designated until released.</p>:p.status==='complete'?<p>Complete · No further contribution required.</p>:
 p.status==='overdue'?<div className="actions"><b>Overdue</b><button onClick={()=>open('goals',a.id)}>Reschedule</button></div>:
 p.status==='today'?<b>{usd(p.remaining)} due today</b>:
 p.pace!==null&&<details><summary>Required per month, including this month. <b>{usd(p.pace)}</b></summary>
 <p>{usd(p.remaining)} remaining ÷ {p.months} calendar {p.months===1?'month':'months'} from this month through the deadline, rounded up to the next cent when needed. This planning amount does not predict income.</p></details>}
 <div className="actions">
 {!a.archived&&<><button className="primary" onClick={()=>open('Fund','',a.id)}>Fund goal</button>
 <button onClick={()=>update({selected:g===a?'':a.id})}>{g===a?'Unselect dashboard goal':'Show on overview'}</button></>}
 {n>0&&<button onClick={()=>open('Release','',a.id)}>Release funds</button>}
 <button onClick={()=>update({goals:s.goals.map(x=>x===a?{...a,archived:!a.archived,updated:new Date().toISOString()}:x),selected:a.id===s.selected?'':s.selected})}>{a.archived?'Unarchive goal':'Archive goal'}</button></div>
 <details><summary>Funding history</summary>{history(entries.filter(e=>'goal'in e&&e.goal===a.id))}</details></article>})}</>
 }
 function investments(){
 return <Investments m={m} explorer={tab===1} open={open} update={update} history={history}/>
 }
 function weekly(){
 const w=weeklyReview(m)
 return <>
 {panel('Monday–Sunday · '+w.start+' to '+w.end,<>
 <small>Income received this week</small><strong>{usd(w.income)}</strong>
 {history(w.receipts)}
 <p>Completing your check-in leaves every open item visible.</p>
 {w.complete?<b role="status">Check-in complete for this week</b>:<button className="primary" onClick={()=>update({checkins:[...s.checkins,w.start]})}>Complete check-in</button>}
 </>,<button onClick={()=>open('Income')}>Add Income</button>)}
 <h2>Current balances · {today()}</h2>
 <section className="pair">
 {panel('Unallocated cash',<><strong>{usd(m.free[''])}</strong><small>All dates · available now</small></>,<button className="text" onClick={()=>open('Preset')}>Allocate</button>)}
 {panel(g?.name??'Selected goal',g&&plan?<><strong>{usd(m.funded[g.id])}</strong> of {usd(g.target)}<small>{plan.percent}% funded</small>
 <button className="text" onClick={()=>open('Fund','',g.id)}>Fund goal</button></>:<small>No active goal selected</small>,view(3,0,'Goals'))}
 </section>
 <h2>Open items · all dates</h2>
 {panel('Needs categorization',w.uncategorized.length?history(w.uncategorized):<small>No expenses marked Uncategorized.</small>,view(1,0,'Activity'))}
 {panel('Overdue expected payments',w.overdue.length?w.overdue.map(p=><div key={p.id} className="record">
 <b>{p.name} · {usd(m.left[p.id])} outstanding</b><small>Due {p.date}</small>
 <div className="actions"><button onClick={()=>open('Income','',p.id)}>Record receipt</button><button onClick={()=>open('payments',p.id)}>Edit</button></div>
 </div>):<small>No overdue payments.</small>,view(1,1,'All payments'))}
 {panel('Bills due in seven days',<><small>{today()} through {w.through} · including today</small>
 {w.bills.length?w.bills.map(({bill,due})=><div className="record" key={bill.id}><b>{bill.name} · {usd(bill.amount)}</b><small>Due {due}</small>
 <div className="actions"><button onClick={()=>show({base:book!,request:{action:'Expense',link:bill.id,due}})}>Mark paid</button>
 <button onClick={()=>open('bills',bill.id)}>Edit reminder</button></div></div>):<p>No bills due in this window.</p>}</>,view(2,1,'All bills'))}
 </>
 }
 function monthlySummary(){
 const review=monthlyReview(s)
 if(!review)return panel('Monthly review',empty('Choose the current month or an earlier month.'))
 const {period:now,prior,partial}=review
 const compare=prior.records.length>0
 const dates=<><b>{partial?'Month to date':'Completed month'} · {now.start} to {now.end}</b>
 <p>{partial?'Prior month through the equivalent day, capped at month end':'Previous completed month'} · {prior.start} to {prior.end}</p></>
 if(!now.records.length)return panel('Monthly review',<>{dates}{empty('No recorded activity in this interval.')}</>)
 function delta(n:number){return (n>0?'+':'')+usd(n)}
 function line(label:string,key:keyof typeof now.totals){
 const value=now.totals[key],before=prior.totals[key]
 return <div className="line balance"><span>{label}</span><span className="amount"><b>{usd(value)}</b>
 {compare&&<small>Prior {usd(before)} · Change {delta(value-before)}</small>}</span></div>
 }
 const categories=Array.from(new Set([...now.categories.keys(),...prior.categories.keys()])).sort()
 return <>
 {panel('Monthly review',<>{dates}
 {!compare&&<p>No recorded activity in the prior interval. Comparison unavailable.</p>}
 {line('Received income','income')}{line('Income refunds','reversed')}{line('Gross expenses','expenses')}{line('Expense refunds','returned')}
 <div className="rule">{line('Net cash flow','net')}</div>
 <small>Income less income refunds and expenses, plus expense refunds. Opening balances, trades and internal transfers are excluded.</small>
 </>)}
 <section className="pair">
 {panel('Investment cash movements',<>{line('Purchases including fees','buys')}{line('Sales after fees','sales')}</>)}
 {panel('Goal designations',<>{line('Funding','funding')}{line('Withdrawals','withdrawals')}<small>Releases leave cash in savings.</small></>)}
 </section>
 {panel('Spending by category',categories.length?categories.map(name=>{
 const c=now.categories.get(name)??{gross:0,refunds:0,net:0},before=prior.categories.get(name)?.net??0
 return <div className="record" key={name}><div className="line"><b>{name}</b><b>{usd(c.net)} net</b></div>
 <small>Gross {usd(c.gross)} · Refunds {usd(c.refunds)}{compare&&' · Prior net '+usd(before)+' · Change '+delta(c.net-before)}</small></div>
 }):<small>No recorded expenses or expense refunds.</small>)}
 {panel('Review transactions',history(now.records))}
 </>
 }
 function settings(){return <>{panel('Profile & appearance',<div className="actions"><button onClick={()=>open('Preferences')}>Preferences & milestones</button><button onClick={switchMode}>{demo?'Exit demo':'Try demo mode'}</button>{!s.setup&&<button onClick={()=>open('Setup')}>Set up profile</button>}</div>)}
 {panel('Achievements',<>{(Object.keys(achievements) as Achievement[]).map(id=><div className="line balance" key={id}>{achievements[id]}<b>{s.achievements.includes(id)?'Earned':'Pending'}</b></div>)}
 <small>Generating a JSON backup requests a download. Check the file yourself and keep a secure copy.</small></>)}
 {panel('Data & backups',<><p>Your data stays in this browser and does not sync across devices. Clearing browser data can remove your records. Exports contain personal financial information.</p><div className="actions"><button onClick={()=>backup().catch(e=>err('Backup or achievement failed. '+e.message))}>Export JSON</button><button onClick={()=>saveFile(s,csv(s),'csv')}>Transaction CSV</button></div><label>Restore JSON backup (8 MiB maximum)<input type="file" accept=".json" onChange={async e=>{const f=e.target.files?.[0];e.target.value='';if(!f)return;try{check(f.size<=maxBytes,'File too large.');const data=evaluate(JSON.parse(await f.text())).s;check(data.demo===demo,'Demo and personal books must stay separate.');open('Restore','','',data)}catch(ex){err('Restore failed. '+(ex as Error).message)}}}/></label></>)}
 {panel('How balances work',<><p>Tracked cash equals unallocated cash plus all envelopes. Goals designate savings already inside envelopes.</p><p>Monthly net cash flow equals received income plus expense refunds minus expenses and income reversals. Opening cash and net trade proceeds also affect cash, separately.</p><p>Lifetime earnings equal received income less linked income refunds. Expected payments and reminders have no cash effect.</p></>)}</>}
 const tabs=page===1?['Activity','Expected payments','Projects','Templates']:page===2?['Envelopes','Bills','Spending trackers']:page===3?['My goals','Design gallery']:page===4?['My Portfolio','Market Explorer']:page===6?['Weekly check-in','Monthly review']:[]
 return <div className={'app '+s.theme+(s.motion?'':' still')} onKeyDown={e=>{if(e.key==='Escape'&&mobile){toggle(false);menu.current?.focus()}}}>
 <aside className={mobile?'shown':''}><div className="brand"><Rose/>Rose Reserve</div><small>Track your work. Build your future.</small>
 <nav>{pages.map((p,i)=>{const Icon=icons[i];return <button key={p} onClick={()=>go(i)} aria-current={page===i?'page':undefined}><Icon/>{p}</button>})}</nav>
 <div className="sidebottom">{!s.setup&&<button onClick={switchMode}><Landmark/>Try demo mode</button>}
 <button className="profile" onClick={()=>{toggle(false);open(s.setup?'Preferences':'Setup')}}><i>{s.name[0]?.toUpperCase()||<Flower2/>}</i><span>{s.name||'Set up profile'}<small>{s.setup?'Personal workspace':'Get started'}</small></span><ChevronRight/></button></div></aside>
 <main><div className="mobile"><button ref={menu} aria-expanded={mobile} aria-label="Navigation" onClick={()=>toggle(!mobile)}>{mobile?<X/>:<Menu/>}</button><div className="brand"><Rose/>Rose Reserve</div></div>
 {demo&&<div className="line demo"><b>Demo mode · Sample records</b><button onClick={switchMode}>Exit demo</button></div>}
 <header className="top"><div className="title"><h1>{pages[page]}</h1>{(page<3||page===6&&tab===1)&&period}</div>{page<2&&actions}</header>
 {notice&&<div role="status" className="demo actions celebration"><Flower2/>{notice}<button onClick={()=>announce('')}>Close celebration</button></div>}
 {receipt&&s.entries.some(e=>e.id===receipt&&e.kind==='Income')&&<div className="demo actions">
 <b role="status">{m.allocated.has(receipt)?'Allocation saved.':'Income saved to Unallocated.'}</b>
 {!m.allocated.has(receipt)&&<button onClick={()=>open('Preset','',receipt)}>Allocate income</button>}
 {activeGoals.length?<label>Optional goal funding<select value="" onChange={e=>{
 if(e.target.value)show({base:book!,request:{action:'Fund',link:e.target.value,fromIncome:!m.allocated.has(receipt)}})
 }}><option value="">Choose a goal…</option>{activeGoals.map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select></label>:<button onClick={()=>show({base:book!,request:{action:'goals',fromIncome:true}})}>Add goal</button>}
 <button onClick={()=>offer('')}>Dismiss</button></div>}
 {error&&<p role="alert">{error}</p>}
 {tabs.length>0&&<div className="tabs">{tabs.map((t,i)=><button key={t} aria-pressed={i===tab} onClick={()=>{inspect('');sub(i)}}>{t}</button>)}</div>}
 {[overview,transactions,budget,goals,investments,settings,tab?monthlySummary:weekly][page]()}
 </main>
 {modal&&<Dialog backup={backup} key={modal.request.templateId} loadTemplate={templateId=>show({...modal,request:{...modal.request,templateId}})} book={modal.base.s} request={modal.request} close={()=>show(undefined)} save={save}/>}</div>
}
createRoot(document.getElementById('root')!).render(<App/>)
