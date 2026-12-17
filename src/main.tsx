import {useState,useEffect,useLayoutEffect,useRef,useId,type ReactNode} from 'react'
import {createRoot} from 'react-dom/client'
import {LayoutDashboard,ArrowLeftRight,Wallet,Briefcase,ChartNoAxesCombined,Settings,Plus,Minus,ArrowDownLeft,ArrowUpRight,TrendingUp,ChevronRight,CalendarDays,ChevronLeft,SlidersHorizontal,Flower2,Landmark,ArrowRight,Menu,X, type LucideIcon} from 'lucide-react'
import '@fontsource/dm-sans/latin-400.css'
import '@fontsource/dm-sans/latin-500.css'
import '@fontsource/dm-sans/latin-700.css'
import '@fontsource/lora/latin-500.css'
import './style.css'
import {type State,type Entry,annualEquivalent,amount,description,original,usd,today,month,find,accountName,evaluate,goalPlan,report,spending,csv,check} from './model'
import {commit,read,maxBytes,BookRecovery} from './store'
import {Dialog,saveFile,type Request,type Action} from './forms'
import {weeklyReview,monthlyReview} from './reviews'
import {Investments} from './investments'
import {Rose} from './art'
const destinations={
 overview:{label:'Overview',Icon:LayoutDashboard,secondary:false,sections:[]},
 transactions:{label:'Transactions',Icon:ArrowLeftRight,secondary:false,sections:[['activity','Activity'],['templates','Templates']]},
 settings:{label:'Settings',Icon:Settings,secondary:false,sections:[]},
 planning:{label:'Planning',Icon:Wallet,secondary:true,sections:[['envelopes','Envelopes'],['bills','Bills'],['trackers','Spending trackers'],['goals','Goals'],['weekly','Weekly review'],['monthly','Monthly review']]},
 business:{label:'Business',Icon:Briefcase,secondary:true,sections:[['payments','Expected payments'],['projects','Projects']]},
 portfolio:{label:'Portfolio',Icon:ChartNoAxesCombined,secondary:true,sections:[]}
} as const
type Destination=keyof typeof destinations
type Subsection<P extends Destination=Destination>=(typeof destinations)[P]['sections'][number][0]
const destinationIds=Object.keys(destinations) as Destination[]
const channel=typeof BroadcastChannel==='function'?new BroadcastChannel('rose-reserve'):null
type Book=Awaited<ReturnType<typeof read>>
function App(){
 const [demo,mode]=useState(false),[book,setBook]=useState<Book>(),[error,err]=useState(''),[modal,show]=useState<{request:Request,base:Book}>()
 const [route,setRoute]=useState<{page:Destination,tab?:Subsection}>({page:'overview'}),[mobile,toggle]=useState(false)
 const {page,tab}=route
 const destination=destinations[page]
 const [detail,inspect]=useState('')
 const [filters,filter]=useState<Record<string,string>>({})
 const [more,setMore]=useState(false)
 const [recovery,setRecovery]=useState<BookRecovery>()
 const [replacement,setReplacement]=useState<State>()
 const [restoring,setRestoring]=useState(false)
 const [notice,announce]=useState('')
 const saving=useRef(false)
 useEffect(()=>{
  if(!notice)return
  const timer=setTimeout(()=>announce(''),6500)
  return ()=>clearTimeout(timer)
 },[notice])
 const menu=useRef<HTMLButtonElement>(null)
 const moreButton=useRef<HTMLButtonElement>(null)
 const heading=useRef<HTMLHeadingElement>(null)
 const main=useRef<HTMLElement>(null)
 const navigationId=useId(),moreId=useId(),mainId=useId()
 const focusDestination=useRef(false)
 const modeEpoch=useRef(0)
 const bookOpen=!!book&&!recovery
 useLayoutEffect(()=>{
  if(!focusDestination.current||!heading.current)return
  focusDestination.current=false
  heading.current.focus({preventScroll:true})
 },[route,bookOpen])
 useEffect(()=>{
 let live=true
 async function refresh(){try{const next=await read(demo);if(live){setRecovery(undefined);setBook(b=>!b||b.rev<next.rev?next:b)}}catch(e){if(live){if(e instanceof BookRecovery){setBook(undefined);setRecovery(e)}else err('Unable to read browser storage. '+(e as Error).message)}}}
 refresh();channel?.addEventListener('message',refresh);window.addEventListener('focus',refresh)
 const interval=setInterval(refresh,15000)
 return()=>{live=false;channel?.removeEventListener('message',refresh);window.removeEventListener('focus',refresh);clearInterval(interval)}
 },[demo])
 if(recovery)return <main className="app recovery">
 <h1>Book recovery</h1>
 <p role="alert">{recovery.message}</p>
 <button onClick={()=>{saveFile({demo},JSON.stringify(recovery.raw));announce('Original backup download requested.')}}>Export original book</button>
 <button disabled={restoring} onClick={switchMode}>{demo?'Open personal book':'Open demo book'}</button>
 <label>Choose a compatible JSON backup<input type="file" accept=".json" disabled={restoring} onChange={async e=>{
 const epoch=modeEpoch.current
 const file=e.target.files?.[0]
 e.target.value=''
 setReplacement(undefined)
 err('')
 if(!file)return
 try{
  check(file.size<=maxBytes,'File too large.')
  const data=evaluate(JSON.parse(await file.text())).s
  check(data.demo===demo,'Demo and personal books must stay separate.')
  if(epoch===modeEpoch.current)setReplacement(data)
 }catch(error){if(epoch===modeEpoch.current)err('Restore failed. '+(error as Error).message)}
 }}/></label>
 {replacement&&<button disabled={restoring} onClick={async()=>{
  if(saving.current||!window.confirm('Replace this book with the selected backup? Export the original book first if you need to keep it.'))return
  saving.current=true
  setRestoring(true)
  try{
   const result=await commit(replacement,recovery.rev,{replace:true})
   setBook(result);setRecovery(undefined);setReplacement(undefined);err('');announce('Data restored.');channel?.postMessage(true)
  }catch(error){err('Restore failed. '+(error as Error).message)}
  finally{saving.current=false;setRestoring(false)}
 }}>{restoring?'Restoring…':'Replace book with selected backup'}</button>}
 {error&&<p role="alert">{error}</p>}
 <p role="status">{notice}</p>
 </main>
 if(!book)return <main>{error||'Opening Rose Reserve…'}{error&&<button onClick={()=>location.reload()}>Retry</button>}</main>
 const pool=detail.startsWith('pool:')?detail.slice(5):undefined
 const m=evaluate(book.s,pool),s=m.s,g=m.selectedGoal,plan=g?goalPlan(g,m.funded[g.id]):null
 const entries=s.entries.slice().reverse().sort((a,b)=>b.date.localeCompare(a.date))
 const monthly=entries.filter(e=>e.date.startsWith(s.month)),r=report(s,monthly)
 const active=s.accounts.filter(a=>!a.archived)
 const bills=s.bills.slice().sort((a,b)=>m.due(a).localeCompare(m.due(b)))
 function go<P extends Destination>(page:P,tab?:Subsection<P>){
  const next=destinations[page]
  focusDestination.current=true
  setRoute({page,tab:tab??next.sections[0]?.[0]})
  if(next.secondary)setMore(true)
  toggle(false)
  inspect('');announce('');filter({});err('')
  window.scrollTo(0,0)
 }
 function closeMobile(){
  toggle(false)
  menu.current?.focus({preventScroll:true})
 }
 function open(action:Action,id='',link='',data?:State){err('');show({request:{action,id,link,data},base:book!})}
 async function save(data:State,message?:string){
 if(saving.current)throw Error('Save already in progress.')
 saving.current=true
 try{
 const base=modal?.base??book!
 const result=await commit(data,base.rev,{replace:modal?.request.action==='Restore'})
 announce(message??'Settings saved.')
 setBook(result);show(undefined);err('');channel?.postMessage(true)
 }finally{saving.current=false}
 }
 async function backup(){
 const data=(modal?.base??book!).s
 const content=JSON.stringify(data)
 check(new Blob([content]).size<=maxBytes,'Backup limit of 8 MiB exceeded.')
 saveFile(data,content)
 announce('JSON backup download requested.')
 err('')
 }
 const update=(patch:Partial<State>)=>save({...s,...patch}).catch(e=>err('Save failed. '+e.message))
 function switchMode(){
  modeEpoch.current++
  go('overview')
  setMore(false)
  show(undefined)
  setReplacement(undefined)
  setRecovery(undefined)
  setBook(undefined)
  mode(!demo)
 }
 function shift(i:number){const d=new Date(s.month+'-01T12:00');d.setMonth(d.getMonth()+i);update({month:d.toLocaleDateString('sv-SE').slice(0,7)})}
 const period=<div className="period"><button aria-label="Previous month" onClick={()=>shift(-1)}><ChevronLeft/></button><button title="Return to current month" onClick={()=>update({month:month()})}><CalendarDays/>{new Date(s.month+'-01T12:00').toLocaleDateString('en-US',{month:'long',year:'numeric'})}</button><button aria-label="Next month" onClick={()=>shift(1)}><ChevronRight/></button></div>
 const actions=<div className="actions"><button className="primary" onClick={()=>open('Income')}><Plus/>Add Income</button><button onClick={()=>open('Expense')}><Minus/>Add Expense</button></div>
 function metric(Icon:LucideIcon,label:string,n:number,tone:string,hint:string){return <article className={'metric '+tone}><div className="label"><i><Icon/></i>{label}</div><strong>{usd(n)}</strong><small>{hint}</small><button className="text" aria-label={'View '+label+' records'} aria-expanded={detail===label} onClick={()=>inspect(detail===label?'':label)}>Records <ChevronRight/></button></article>}
 const periodName=new Date(s.month+'-01T12:00').toLocaleDateString('en-US',{month:'short',year:'numeric'})
 const recordedCash=metric(Wallet,'Recorded cash',m.total,'gold','All recorded cash, including cash in envelopes. Expected payments and investment values are separate.')
 const metrics=<><section className="metrics monthly-metrics">{metric(ArrowDownLeft,'Income',r.income,'green','Received '+periodName)}{metric(ArrowUpRight,'Expenses',r.expenses,'pink','Paid '+periodName)}{metric(TrendingUp,'Net cash flow',r.net,'blue','After refunds, before trades')}</section>{detail&&pool===undefined&&metricRecords()}</>
 const view=<P extends Destination,>(page:P,tab:Subsection<P>|undefined,label='View all')=><button className="text" onClick={()=>go(page,tab)}>{label}<ArrowRight/></button>
 const empty=(title:string,detail='')=><div className="empty"><b>{title}</b><small>{detail}</small></div>
 function panel(title:string,content:ReactNode,button?:ReactNode){return <article><div className="line head"><h2>{title}</h2>{button}</div>{content}</article>}
 function metricRecords(){
 const cash=detail==='Recorded cash'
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
 <i><Icon/></i><span><b>{description(s,e)}</b><small>{e.kind} · {e.date}{'account'in e?' · '+(e.kind==='Expense'&&!e.account?'No envelope':accountName(s,e.account)):''}{'quantity'in e?' · '+e.quantity+' shares':''}{'project'in o&&o.project?' · '+find(s.projects,o.project).name:''}{'bill'in e&&e.bill?' · '+find(s.bills,e.bill).name+' '+e.due:''}</small></span>
 {e.kind!=='Skip'&&<b>{sign}{usd(delta===undefined?amount(e):Math.abs(delta))}</b>}</button>
 {full&&<><small>{e.kind==='Expense'&&[e.merchant,e.tags].filter(Boolean).join(' · ')}</small><small>{e.notes}</small><div className="actions">{(e.kind==='Income'||e.kind==='Expense')&&<button className="text" onClick={()=>open('Refund','',e.id)}>Record refund</button>}{e.kind==='Income'&&!m.allocated.has(e.id)&&m.free['']>0&&<button className="text" onClick={()=>open('Preset','',e.id)}>Apply budget preset</button>}</div></>}</div>
 }):empty('No transactions yet','Your recorded activity will appear here.')}
 function billList(compact=false){
 const list=compact?bills.filter(b=>!b.paused&&m.due(b)<=weeklyReview(m).through).slice(0,4):bills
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
 }):empty('No upcoming bills','Add reminders in Planning.')
 }
 function renewals(){
 const list=bills.filter(b=>b.subscription&&!b.paused).map(b=>({b,date:m.due(b,today())})).sort((a,b)=>a.date.localeCompare(b.date))
 return panel('Upcoming renewals',<>
 <small>Next unpaid renewal per active subscription. Pausing reminders leaves external services unchanged.</small>
 {list.length?list.map(({b,date})=><button className="row" key={b.id} onClick={()=>open('bills',b.id)}>
 <span>{b.name}<small>{date} · {b.frequency}{b.decision&&' · '+b.decision}</small></span><b>{usd(b.amount)}</b></button>):empty('No active subscriptions')}
 </>)
 }
 function poolRecords(id:string){
 return <><button className="text" aria-expanded={pool===id} onClick={()=>inspect(pool===id?'':'pool:'+id)}>Balance activity <ChevronRight/></button>
 {pool===id&&<><small>All dates · amounts entering or leaving this pool</small>{history(entries.filter(e=>m.changes.get(e.id)),false,m.changes)}</>}</>
 }
 const ready=panel('Ready to Spend',m.ready===null
 ?<><strong>Unavailable</strong><small>Resolve the Unallocated shortfall to see how much is ready to spend.</small></>
 :<><details className="ready"><summary><strong>{usd(m.ready)}</strong> · {m.included.length} selected</summary>
 {m.included.length?m.included.map(a=><div className="line balance" key={a.id}><span>{a.name}</span><b>{usd(m.free[a.id])}</b></div>):<p>Choose ordinary spending envelopes to get started.</p>}</details>
 <small>Current recorded allocations only. Unallocated cash, savings, bill reserves and investment funding are excluded.</small></>,
 <button className="text" onClick={()=>open('accounts')}>Choose envelopes</button>)
 const planningNotice=m.planningShortfall>0&&panel('Planning imbalance',<>
 <p>Some spending hasn’t been assigned to an envelope. Assignments exceed recorded cash by <b>{usd(m.planningShortfall)}</b>.</p>
 {m.uncoveredDesignations>0&&<p>Goal designations alone exceed recorded cash by {usd(m.uncoveredDesignations)}.</p>}
 <p>Move undesignated money from an envelope to Unallocated, or edit an expense to assign it to an envelope with room. To use designated money, release it from the goal first.</p>
 <div className="actions"><button onClick={()=>open('Move')}>Move to Unallocated</button>
 {tab!=='envelopes'&&<button onClick={()=>go('planning','envelopes')}>View envelopes</button>}</div>
 <details><summary>Review unassigned expenses</summary>{history(entries.filter(e=>e.kind==='Expense'&&!e.account))}</details>
 </>)
 function overview(){return <>
 <section className="stack">{recordedCash}{actions}
 {m.planningShortfall>0&&<div className="line planning-link"><small>Some spending hasn’t been assigned to an envelope.</small>{view('planning','envelopes','Review Planning')}</div>}
 </section>
 {panel('Recent transactions',history(entries.slice(0,5)),view('transactions','activity','View transactions'))}
 <div className="line head"><h2>Monthly cash flow · {periodName}</h2>{period}</div>
 {metrics}
 {panel('Upcoming bills',billList(true),view('planning','bills','View bills'))}
 </>}
 function transactions(){
 if(tab==='templates'){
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
 const fields=['Search','From','Through','Type','Source','Category','Project']
 const choices=[...new Set(entries.map(e=>e.kind))]
 const list=entries.filter(e=>{const o=original(s,e);return (!filters.From||e.date>=filters.From)&&(!filters.Through||e.date<=filters.Through)&&(!filters.Type||e.kind===filters.Type)&&(!filters.Source||o.kind==='Income'&&o.source.toLowerCase().includes(filters.Source.toLowerCase()))&&(!filters.Category||o.kind==='Expense'&&o.category.toLowerCase().includes(filters.Category.toLowerCase()))&&(!filters.Project||'project'in o&&o.project===filters.Project)&&[description(s,e),e.notes,o.kind==='Expense'?[o.merchant,o.tags].join(' '):'',o.kind==='Income'?o.client:'',e.kind].join(' ').toLowerCase().includes((filters.Search||'').toLowerCase())})
 return <><article><div className="line"><h2>All activity</h2><button onClick={()=>open('Opening')}>Add opening cash</button></div>
 <div className="filters">{fields.map((a,i)=><label key={a}>{a}{i===3||i===6?<select value={filters[a]||''} onChange={e=>filter({...filters,[a]:e.target.value})}><option value="">All</option>{(i===3?choices.map(id=>({id,name:id})):s.projects).map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select>:<input type={i===1||i===2?'date':'search'} value={filters[a]||''} onChange={e=>filter({...filters,[a]:e.target.value})}/>}</label>)}<button onClick={()=>filter({})}>Clear filters</button></div>{history(list,true)}</article></>
 }
 function business(){
 if(tab==='payments')return panel('Expected payments',s.payments.length?s.payments.map(p=>{
 const left=m.left[p.id],status=!left?'Paid':p.canceled?'Canceled':left<p.amount?'Partially paid':'Pending'
 return <div className="record" key={p.id}><div className="line"><h3>{p.name}</h3><b>{usd(left)} of {usd(p.amount)} outstanding</b></div><p>{status}{left&&!p.canceled&&p.date&&p.date<today()?' · Overdue':''} {p.date}{p.project?' · '+find(s.projects,p.project).name:''}</p><small>{p.notes}</small><div className="actions">{!!left&&!p.canceled&&<button className="primary" onClick={()=>open('Income','',p.id)}>Record receipt</button>}<button onClick={()=>open('payments',p.id)}>Edit</button></div>{history(entries.filter(e=>e.kind==='Income'&&e.payment===p.id))}</div>
 }):empty('No expected payments'),<button onClick={()=>open('payments')}><Plus/>Add payment</button>)
 return <>{panel('Projects',!s.projects.length&&empty('No projects yet'),<button onClick={()=>open('projects')}><Plus/>Add project</button>)}{s.projects.map(p=>{
 const list=entries.filter(e=>{const o=original(s,e);return 'project'in o&&o.project===p.id}),profit=report(s,list).net
 return <article key={p.id}><div className="line"><h2>{p.name}</h2><button onClick={()=>open('projects',p.id)}>Edit</button></div><p>{p.client} · {p.hours} hours · {p.notes}</p><b>Cash-basis project profit {usd(profit)} · {p.hours?usd(Math.round(profit/p.hours))+'/hour':'No hours recorded'}</b>
 {s.payments.filter(a=>a.project===p.id).map(a=><button className="row" key={a.id} onClick={()=>open('payments',a.id)}>{a.name} · {a.canceled?'Canceled':usd(m.left[a.id])+' expected'}</button>)}{history(list)}</article>})}</>
 }
 function planning(){
 if(tab==='goals')return goals()
 if(tab==='weekly')return weekly()
 if(tab==='monthly')return monthlySummary()
 if(tab==='trackers')return <>{panel('Spending trackers',<p>Monitor {s.month} without reserving money. Refunds count in the month recorded. Trackers can overlap, so their totals cannot be added together.</p>,<button onClick={()=>open('trackers')}><Plus/>Add tracker</button>)}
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
 if(tab==='bills')return <>{renewals()}{panel('Bill reminders',<>
 <p>Annual equivalents normalize weekly × 52, monthly × 12 or yearly × 1 for comparison. Actual calendar-year spending may differ.</p>
 {billList()}</>,<button onClick={()=>open('bills')}><Plus/>Add bill</button>)}</>
 return <>{ready}{panel('Unallocated · '+(m.planningShortfall?usd(m.planningShortfall)+' short':usd(m.free[''])),<><p>Envelopes carry forward. Percentages apply to new allocations only.</p>{poolRecords('')}<div className="actions"><button className="primary" disabled={m.free['']<=0} onClick={()=>open('Preset')}>Apply budget preset</button><button onClick={()=>open('Move')}>Move between envelopes</button><button onClick={()=>open('accounts')}><SlidersHorizontal/>Edit envelopes</button></div></>)}
 <section className="grid">{active.map(a=>{
 const list=monthly.filter(e=>'account'in e&&e.account===a.id),spent=report(s,list).expenses
 return <article key={a.id}><div className="line"><h3>{a.name}</h3><b>{a.rate/100}%</b></div><strong>{usd(m.balances[a.id])}</strong>{m.planningShortfall>0&&<small>Assigned balance · see Planning imbalance</small>}
 <small>{a.saving?usd(m.balances[a.id]-m.free[a.id])+' designated to goals':a.purpose==='bills'?'Reserved for bills':a.purpose==='investment'?'Investment funding':a.ready?'Ready to Spend':'Ordinary spending'}</small>
 <small>{usd(m.free[a.id])} {m.planningShortfall?'undesignated assignment':a.saving?'undesignated':a.purpose==='bills'||a.purpose==='investment'?'reserved':'available'} · {usd(spent)} spent in {s.month}</small>
 {m.planningShortfall===0&&<progress aria-label="Free share of envelope" max={m.balances[a.id]||1} value={m.free[a.id]}/>}
 {poolRecords(a.id)}<details><summary>Spending & activity</summary>{history(list)}</details><button className="text" disabled={m.free['']<=0} onClick={()=>open('Move','',a.id)}>Allocate funds <ArrowRight/></button></article>})}</section></>
 }
 function goals(){
 return <><div className="line"><h2>Savings goals</h2><button onClick={()=>open('goals')}><Plus/>Add goal</button></div>
 {!s.goals.length&&empty('No savings goals yet')}
 {s.goals.map(a=>{
 const n=m.funded[a.id],p=goalPlan(a,n)
 return <article key={a.id}><div className="line"><h2><em style={{background:a.color}}/>{a.name}{a.archived?' · Archived':''}</h2><button onClick={()=>open('goals',a.id)}>Edit</button></div>
 <p>{accountName(s,a.account)} · {usd(m.free[a.account])} undesignated{m.planningShortfall?' assignment':''}</p>
 <strong>{usd(n)}</strong> of {usd(a.target)} · {p.percent}% {m.planningShortfall?'designated':'funded'}
 <progress max={a.target} value={Math.min(a.target,n)} aria-label={a.name} aria-valuetext={p.percent+(m.planningShortfall?'% designated':'% funded')}/>
 <p>{usd(p.remaining)} remaining{p.over>0&&' · '+usd(p.over)+' over target'}{a.date&&' · Deadline '+a.date}</p>
 {a.archived?<p>Archived funds stay designated until released.</p>:m.uncoveredDesignations>0?<p>Resolve the planning imbalance to confirm how much cash covers your goals.</p>:p.status==='complete'?<p>Complete · No further contribution required.</p>:
 p.status==='overdue'?<div className="actions"><b>Overdue</b><button onClick={()=>open('goals',a.id)}>Reschedule</button></div>:
 p.status==='today'?<b>{usd(p.remaining)} due today</b>:
 p.pace!==null&&<details><summary>Required per month, including this month. <b>{usd(p.pace)}</b></summary>
 <p>{usd(p.remaining)} remaining ÷ {p.months} calendar {p.months===1?'month':'months'} from this month through the deadline, rounded up to the next cent when needed. This planning amount does not predict income.</p></details>}
 <div className="actions">
 {!a.archived&&<><button className="primary" onClick={()=>open('Fund','',a.id)}>Fund goal</button>
</>}
 {n>0&&<button onClick={()=>open('Release','',a.id)}>Release funds</button>}
 <button onClick={()=>update({goals:s.goals.map(x=>x===a?{...a,archived:!a.archived,updated:new Date().toISOString()}:x),selected:a.id===s.selected?'':s.selected})}>{a.archived?'Unarchive goal':'Archive goal'}</button></div>
 <details><summary>Funding history</summary>{history(entries.filter(e=>'goal'in e&&e.goal===a.id))}</details></article>})}</>
 }
 function portfolio(){
 return <Investments m={m} open={open} history={history}/>
 }
 function weekly(){
 const w=weeklyReview(m)
 return <>
 {panel('Monday–Sunday · '+w.start+' to '+w.end,<>
 <small>Income received this week</small><strong>{usd(w.income)}</strong>
 {history(w.receipts)}
 </>,<button onClick={()=>open('Income')}>Add Income</button>)}
 <h2>Current balances · {today()}</h2>
 <section className="pair">
 {panel('Unallocated cash',<><strong>{m.planningShortfall?usd(m.planningShortfall)+' short':usd(m.free[''])}</strong><small>All recorded dates</small></>,<button className="text" disabled={m.free['']<=0} onClick={()=>open('Preset')}>Allocate</button>)}
 {panel(g?.name??'Selected goal',g&&plan?<><strong>{usd(m.funded[g.id])}</strong> of {usd(g.target)}<small>{plan.percent}% {m.planningShortfall?'designated':'funded'}</small>
 <button className="text" onClick={()=>open('Fund','',g.id)}>Fund goal</button></>:<small>No active goal selected</small>,view('planning','goals','Goals'))}
 </section>
 <h2>Open items · all dates</h2>
 {panel('Needs categorization',w.uncategorized.length?history(w.uncategorized):<small>No expenses marked Uncategorized.</small>,view('transactions','activity','Activity'))}
 {panel('Overdue expected payments',w.overdue.length?w.overdue.map(p=><div key={p.id} className="record">
 <b>{p.name} · {usd(m.left[p.id])} outstanding</b><small>Due {p.date}</small>
 <div className="actions"><button onClick={()=>open('Income','',p.id)}>Record receipt</button><button onClick={()=>open('payments',p.id)}>Edit</button></div>
 </div>):<small>No overdue payments.</small>,view('business','payments','All payments'))}
 {panel('Bills due in seven days',<><small>{today()} through {w.through} · including today</small>
 {w.bills.length?w.bills.map(({bill,due})=><div className="record" key={bill.id}><b>{bill.name} · {usd(bill.amount)}</b><small>Due {due}</small>
 <div className="actions"><button onClick={()=>show({base:book!,request:{action:'Expense',link:bill.id,due}})}>Mark paid</button>
 <button onClick={()=>open('bills',bill.id)}>Edit reminder</button></div></div>):<p>No bills due in this window.</p>}</>,view('planning','bills','All bills'))}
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
 function settings(){return <>{panel('Profile & appearance',<div className="actions"><button onClick={()=>open('Preferences')}>Preferences</button><button onClick={switchMode}>{demo?'Exit demo':'Try demo mode'}</button>{!s.setup&&<button onClick={()=>open('Setup')}>Set up profile</button>}</div>)}
 {panel('Data & backups',<><p>Your data stays in this browser and does not sync across devices. Clearing browser data can remove your records. Exports contain personal financial information.</p><div className="actions"><button onClick={()=>backup().catch(e=>err('Backup failed. '+e.message))}>Export JSON</button><button onClick={()=>{saveFile(s,csv(s),'csv');announce('Transaction CSV download requested.')}}>Transaction CSV</button></div><label>Restore JSON backup (8 MiB maximum)<input type="file" accept=".json" onChange={async e=>{const epoch=modeEpoch.current;const f=e.target.files?.[0];e.target.value='';if(!f)return;try{check(f.size<=maxBytes,'File too large.');const data=evaluate(JSON.parse(await f.text())).s;check(data.demo===demo,'Demo and personal books must stay separate.');if(epoch===modeEpoch.current)open('Restore','','',data)}catch(ex){if(epoch===modeEpoch.current)err('Restore failed. '+(ex as Error).message)}}}/></label></>)}
 {panel('How balances work',<><p>Tracked cash equals unallocated cash plus all envelopes. Goals designate savings inside envelopes. Spending without an envelope reduces Unallocated, which can be short when cash is already assigned.</p><p>Monthly net cash flow equals received income plus expense refunds minus expenses and income reversals. Opening cash and net trade proceeds also affect cash, separately.</p><p>Expected payments and reminders have no cash effect.</p></>)}</>}
 const screens={overview,transactions,settings,planning,business,portfolio}
 function navButton(id:Destination){
  const {label,Icon}=destinations[id]
  return <button key={id} onClick={()=>go(id)} aria-current={page===id?'page':undefined}><Icon aria-hidden="true"/>{label}</button>
 }
 return <div className={'app '+s.theme+(s.motion?'':' still')} onKeyDown={e=>{
  if(e.key!=='Escape'||modal||!mobile||!menu.current?.getClientRects().length)return
  e.preventDefault()
  closeMobile()
 }}>
 <a className="skip-link" href={'#'+mainId} onClick={e=>{
  e.preventDefault()
  toggle(false)
  main.current?.focus({preventScroll:true})
  window.scrollTo(0,0)
 }}>Skip to main content</a>
 <div className="mobile"><button ref={menu} aria-expanded={mobile} aria-controls={navigationId} aria-label="Navigation" onClick={()=>mobile?closeMobile():toggle(true)}>{mobile?<X/>:<Menu/>}</button><div className="brand"><Rose/>Rose Reserve</div></div>
 <aside id={navigationId} className={mobile?'shown':''}><div className="brand"><Rose/>Rose Reserve</div><small>Track your work. Build your future.</small>
 <nav aria-label="Main navigation">{destinationIds.filter(id=>!destinations[id].secondary).map(navButton)}
 <div onKeyDown={e=>{
  if(e.key!=='Escape'||!more||modal)return
  e.preventDefault()
  e.stopPropagation()
  setMore(false)
  moreButton.current?.focus({preventScroll:true})
 }}>
 <button ref={moreButton} aria-expanded={more} aria-controls={moreId} onClick={()=>setMore(!more)}><ChevronRight aria-hidden="true" className={more?'expanded':''}/>More tools</button>
 {!more&&destination.secondary&&<small className="current-tool">Current section: {destination.label}</small>}
 <div id={moreId} className="more-tools" hidden={!more}>{destinationIds.filter(id=>destinations[id].secondary).map(navButton)}</div>
 </div></nav>
 <div className="sidebottom">{!s.setup&&<button onClick={switchMode}><Landmark/>Try demo mode</button>}
 <button className="profile" onClick={()=>open(s.setup?'Preferences':'Setup')}><i>{s.name[0]?.toUpperCase()||<Flower2/>}</i><span>{s.name||'Set up profile'}<small>{s.setup?'Profile':'Get started'}</small></span><ChevronRight/></button></div></aside>
 <main id={mainId} ref={main} tabIndex={-1}>
 {demo?<div className="line demo"><b>Demo mode · Sample records</b><button onClick={switchMode}>Exit demo</button></div>:<small className="book-mode">Personal book</small>}
 <header className="top"><div className="title"><h1 ref={heading} tabIndex={-1}>{destination.label}</h1>{page==='planning'&&(tab==='envelopes'||tab==='trackers'||tab==='monthly')&&period}</div>{page==='transactions'&&actions}</header>
 <div role="status" aria-atomic="true" className={notice?'save-notice':''}>{notice}</div>
 {error&&<p role="alert">{error}</p>}
 {destination.sections.length>0&&<div className="tabs" role="group" aria-label={destination.label+' sections'}>{destination.sections.map(([id,label])=><button key={id} aria-pressed={id===tab} onClick={()=>{inspect('');setRoute({page,tab:id})}}>{label}</button>)}</div>}
 {page==='planning'&&planningNotice}
 {screens[page]()}
 </main>
 {modal&&<Dialog backup={backup} key={modal.request.templateId} loadTemplate={templateId=>show({...modal,request:{...modal.request,templateId}})} restoreFocusFallback={()=>heading.current?.focus({preventScroll:true})} book={modal.base.s} request={modal.request} close={()=>show(undefined)} save={save}/>}</div>
}
createRoot(document.getElementById('root')!).render(<App/>)
