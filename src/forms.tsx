import {useState,useRef,useEffect,type ReactNode} from 'react'
import {X,Plus,ArrowUp,ArrowDown} from 'lucide-react'
import {type Entry,type State,stamp,today,cents,usd,check,find,split,evaluate,designs} from './model'
export type Section='accounts'|'projects'|'payments'|'assets'|'goals'|'bills'|'entries'
export type Action=Entry['kind']|Exclude<Section,'entries'>|'Setup'|'Preferences'|'Gallery'|'Restore'
export type Request={action:Action,id?:string,link?:string,data?:State}
export const saveFile=(s:State,content=JSON.stringify(s),ext='json')=>{
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([content],{type:ext==='json'?'application/json':'text/csv'}))
 a.download='Rose-Reserve'+(s.demo?'-demo':'')+'-'+today()+'.'+ext;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
}
export function Dialog({book,request,close,save}:{book:State,request:Request,close:()=>void,save:(s:State)=>Promise<void>}){
 const ref=useRef<HTMLDialogElement>(null)
 useEffect(()=>{const d=ref.current!;const opener=document.activeElement
 d.showModal()
 d.querySelector<HTMLElement>('input:not([type=checkbox]),select')?.focus()
 return()=>{d.close();if(opener instanceof HTMLElement&&opener.isConnected)opener.focus()}},[])
 const {action:k,id='',link='',data}=request
 const m=evaluate(book),s=m.s
 const [error,err]=useState(''),[busy,setBusy]=useState(false),[deleting,del]=useState(false)
 const [accounts,setAccounts]=useState(book.accounts)
 const [inputs,set]=useState<Record<string,string>>({})
 const [corrections,correct]=useState<string[]>([])
 const section:Section=k==='projects'||k==='payments'||k==='assets'||k==='goals'||k==='bills'?k:'entries'
 const old=s[section].find(x=>x.id===id)
 const values:Record<string,unknown>={...old}
 const num=(n:number)=>(n/100).toFixed(2)
 function field(label:string,key:string,type='text',fallback='',optional=false,props:React.InputHTMLAttributes<HTMLInputElement>={}){
 const money=type==='cash'
 const v=money&&typeof values[key]==='number'?num(values[key]):String(values[key]??fallback)
 return <label>{label}<input name={key} required={!optional} defaultValue={v} maxLength={120} type={money?'text':type} inputMode={money?'decimal':undefined} placeholder={money?'0.00':undefined} {...props}/></label>
 }
 type Options={id:string,name:string}[]
 const select=(label:string,key:string,options:Options,fallback='',optional=false,disabled=false)=><label>{label}<select name={key} required={!optional} defaultValue={String(values[key]??fallback)} disabled={disabled}>{!optional&&!fallback&&!values[key]&&<option value="">Choose…</option>}{options.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
 const tick=(label:string,key:string,v=false)=><label className="tick"><input name={key} type="checkbox" defaultChecked={Boolean(values[key]??v)}/>{label}</label>
 const active=s.accounts.filter(a=>!a.archived||values.account===a.id||values.to===a.id||values.from===a.id)
 const envelopes=active.map(a=>({id:a.id,name:a.name+' · '+usd(m.free[a.id])}))
 const pools=[{id:'',name:'Unallocated · '+usd(m.free[''])},...envelopes]
 const none={id:'',name:'None'}
 const project=select('Project (optional)','project',[none,...s.projects],link,true)
 const notes=<label>Notes (optional)<textarea name="notes" maxLength={4000} defaultValue={String(values.notes??'')}/></label>
 const payment=k==='Income'&&(values.payment||link)?find(s.payments,String(values.payment||link)):null
 const bill=k==='Expense'&&(values.bill||link)?find(s.bills,String(values.bill||link)):null
 const receipt=k==='Preset'?String(values.receipt||link):''
 const source=k==='Refund'?find(s.entries,String(values.original||link)):null
 const amt=field(k==='Holding'?'Total cost basis ($)':'Amount ($)','amount','cash',payment?num(m.left[payment.id]):bill?num(bill.amount):receipt?num((find(s.entries,receipt) as {amount:number}).amount):k==='Preset'?num(m.free['']):'')
 const date=field(k==='Income'?'Date received':k==='Expense'?'Date paid':'Date','date','date',today(),false,{max:today()})
 const config=k==='Setup'||k==='accounts'
 const entry=section==='entries'&&!config&&!['Preferences','Gallery','Restore'].includes(k)
 const title=({Setup:'Set up Rose Reserve',Preferences:'Preferences',Gallery:'Savings designs',Restore:'Replace all data',accounts:'Budget presets',projects:'project',payments:'expected payment',goals:'goal',assets:'security',bills:'bill reminder',Opening:'opening cash',Move:'Move money',Preset:'Apply budget preset',Fund:'Fund goal',Release:'Withdraw designation',Refund:'refund',Holding:'opening holding',Income:'income',Expense:'expense',Buy:'purchase',Sell:'sale',Skip:'Skip occurrence'})[k]
 let body:ReactNode
 const theme=select('Theme','theme',['system','light','dark'].map(id=>({id,name:id})),s.theme)
 const name=field('Name','name')
 const client=field('Client (optional)','client','text','',true)
 const category=field('Expense category','category','text',bill?.category)
 const targetDate=field('Target date (optional)','date','date','',true)
 const goalFields=<>{field(k==='Setup'?'First savings goal (optional)':'Goal name','name','text','',k==='Setup')}{field('Target ($)','target','cash','',k==='Setup')}{targetDate}{select('Savings envelope','account',accounts.filter(a=>a.saving&&!a.archived),accounts.find(a=>a.saving&&!a.archived)?.id,k==='Setup',!!id)}{field('Goal color','color','color','#31735a')}</>
 const prefs=<>{field('Display name','display','text',s.name)}{theme}{tick('Enable animation','motion',s.motion)}</>
 switch(k){
 case 'Setup':case 'accounts':{
 const change=(i:number,changes:Partial<State['accounts'][number]>)=>setAccounts(accounts.map((a,j)=>i===j?{...a,...changes}:a))
 const move=(i:number,j:number)=>{const copy=accounts.slice();copy.splice(j,0,...copy.splice(i,1));setAccounts(copy)}
 body=<>{k==='Setup'&&<>{prefs}{field('Opening cash ($, optional)','opening','cash','',true)}</>}
 <h3>Allocation percentages · {accounts.reduce((n,a)=>n+a.rate,0)/100}%</h3><small>Use two decimal places. Changes apply to future allocations.</small>
 {accounts.map((a,i)=><div className="preset" key={a.id}><div className="line">
 <input aria-label="Envelope name" required maxLength={120} value={a.name} onChange={e=>change(i,{name:e.target.value})}/>
 <input aria-label={a.name+' percentage'} type="number" min="0" max="100" step=".01" required disabled={a.archived} defaultValue={a.rate/100} key={String(a.archived)} onChange={e=>change(i,{rate:Math.round(+e.target.value*100)})}/>%
 <button type="button" aria-label="Move up" disabled={!i} onClick={()=>move(i,i-1)}><ArrowUp/></button><button type="button" aria-label="Move down" disabled={i===accounts.length-1} onClick={()=>move(i,i+1)}><ArrowDown/></button></div>
 <div className="line"><label className="tick"><input type="checkbox" checked={a.saving} onChange={()=>change(i,{saving:!a.saving})}/>Savings</label><label className="tick"><input type="checkbox" checked={a.archived} onChange={()=>change(i,{archived:!a.archived,rate:0})}/>Archived</label></div></div>)}
 <button type="button" onClick={()=>setAccounts([...accounts,{...stamp(),name:'',rate:0,saving:false,archived:false}])}><Plus/> Add envelope</button>
 {k==='Setup'&&goalFields}</>;break}
 case 'Preferences':body=<>{prefs}<h3>Unlock thresholds ($)</h3>{designs.map((a,i)=><div key={a}>{field(a,'t'+i,'cash',num(s.thresholds[i]),false,{readOnly:!i})}</div>)}</>;break
 case 'Restore':{
 const r=evaluate(data)
 body=<><p>{r.s.entries.length} ledger entries · {r.s.accounts.length} envelopes · {r.s.goals.length} goals · {r.s.projects.length} projects · {r.s.payments.length} expected payments · {r.s.bills.length} bills · {r.s.assets.length} securities</p><b>{usd(r.total)} cash · {usd(r.savings)} savings · {usd(r.priced)} priced holdings</b><button type="button" onClick={()=>saveFile(s)}>Export current backup</button>{tick('Replace all current records and settings. This cannot be undone.','confirm')}</>;break}
 case 'Income':body=<>{payment&&<b>Outstanding {usd(m.left[payment.id])} · {payment.name}</b>}{field('Source','source','text',payment?.name,false,{list:'sources'})}<datalist id="sources">{['IT internship','Freelance websites','Rose Ridge','Other'].map(a=><option key={a}>{a}</option>)}</datalist>{client}{!payment&&project}<small>Received cash enters Unallocated. Apply a preset from Transactions.</small></>;break
 case 'Expense':body=<>{bill&&<b>{bill.name} · due {String(values.due||m.due(bill))}</b>}{category}{select('Pay from','account',pools,'',true)}{project}</>;break
 case 'Refund':body=select(source?.kind==='Income'?'Reverse from':'Return to','account',pools,'',true);break
 case 'Move':body=<>{select('From','from',pools,'',true)}{select('To','to',pools,link,true)}</>;break
 case 'Preset':{
 let preview=0
 try{preview=cents(inputs.amount??(receipt?num(amountOfReceipt()):num(m.free[''])),true)}catch{preview=0}
 function amountOfReceipt(){return (find(s.entries,receipt) as {amount:number}).amount}
 body=<><b>Preview · {usd(m.free[''])} unallocated</b>{split(s,preview).map(p=><div className="line" key={p.account}>{find(s.accounts,p.account).name}<b>{usd(p.amount)}</b></div>)}</>;break}
 case 'goals':body=goalFields;break
 case 'Fund':case 'Release':{
 const g=find(s.goals,String(values.goal||link))
 body=<><b>{g.name} · {usd(m.funded[g.id])} saved</b>{k==='Fund'?select('Fund from (available)','from',pools,g.account,true):<small>Released cash stays in {find(s.accounts,g.account).name}.</small>}</>;break}
 case 'projects':body=<>{name}{client}{field('Hours worked','hours','number','0',false,{step:'any',min:0})}{notes}</>;break
 case 'payments':body=<>{field('Client or source','name')}{amt}{field('Due date (optional)','date','date','',true)}{project}{notes}{tick('Cancel outstanding balance','canceled')}</>;break
 case 'bills':body=<>{name}{amt}{category}{select('Frequency','frequency',['weekly','monthly','yearly'].map(id=>({id,name:id})),'monthly')}{field('First scheduled date','date','date',today())}<small>Each paid or skipped date advances the schedule. Change the first date to restart future reminders.</small>{tick('Paused','paused')}</>;break
 case 'assets':body=<>{field('Symbol','symbol')}{name}{field('Manual price ($, optional)','price','text','',true)}{field('Price as of','asOf','date','',true,{max:today()})}{notes}</>;break
 case 'Holding':case 'Buy':case 'Sell':body=<>{select('Security','asset',s.assets,link)}{field('Quantity','quantity')}{k==='Holding'?amt:<>{field('Unit price ($)','price')}{field('Fees ($)','fees','cash','0')}{select(k==='Buy'?'Funding envelope':'Destination envelope','account',envelopes)}</>}</>;break
 case 'Skip':body=id?<p>Delete this skip to restore the scheduled date {String(values.due)}.</p>:<p>Skip {find(s.bills,link).name} on {m.due(find(s.bills,link))} without recording an expense?</p>;break
 }
 async function submit(form:HTMLFormElement){
 const f=new FormData(form),v=(a:string)=>String(f.get(a)??'').trim(),money=(a:string)=>cents(v(a)),meta=old?{id,created:old.created,updated:new Date().toISOString()}:stamp()
 const d=structuredClone(book)
 const common={...meta,date:v('date'),notes:v('notes')},goal={...meta,name:v('name'),date:v('date'),account:String(values.account||v('account')),color:v('color')}
 function put<T extends {id:string}>(list:T[],item:T){if(id)list[list.findIndex(a=>a.id===id)]=item;else list.push(item)}
 const record=(e:Entry)=>put(d.entries,e)
 if(deleting)d[section].splice(d[section].findIndex(x=>x.id===id),1)
 else{
 if(config)d.accounts=accounts.map(a=>({...a,updated:new Date().toISOString()}))
 if(k==='Setup'||k==='Preferences'){d.name=v('display');d.theme=v('theme') as State['theme'];d.motion=!!v('motion');d.setup=true}
 switch(k){
 case 'Restore':check(v('confirm')&&data?.demo===s.demo,'Confirm replacement using a backup from this mode.');await save(data);return
 case 'Preferences':d.thresholds=designs.map((_,i)=>cents(v('t'+i),true));break
 case 'Setup':case 'goals':
 if(k==='Setup'&&cents(v('opening'),true))d.entries.push({...stamp(),date:today(),notes:'',kind:'Opening',amount:money('opening')})
 if(k==='goals'||v('name')||v('target')){put(d.goals,{...goal,target:money('target')});if(!d.selected)d.selected=goal.id}break
 case 'Income':record({...common,kind:k,amount:money('amount'),source:v('source'),client:v('client'),project:payment?.project??v('project'),payment:payment?.id||''});break
 case 'Expense':record({...common,kind:k,amount:money('amount'),category:v('category'),account:v('account'),project:v('project'),bill:bill?.id||'',due:bill?String(values.due||m.due(bill)):''});break
 case 'Refund':record({...common,kind:k,amount:money('amount'),account:v('account'),original:source!.id});break
 case 'Opening':record({...common,kind:k,amount:money('amount')});break
 case 'Move':record({...common,kind:k,amount:money('amount'),from:v('from'),to:v('to')});break
 case 'Preset':record({...common,kind:k,amount:money('amount'),parts:split(s,money('amount')),receipt});break
 case 'Fund':record({...common,kind:k,amount:money('amount'),goal:String(values.goal||link),from:v('from')});break
 case 'Release':record({...common,kind:k,amount:money('amount'),goal:String(values.goal||link)});break
 case 'Skip':if(id)return close();record({...common,date:today(),kind:k,bill:link,due:m.due(find(s.bills,link))});break
 case 'projects':put(d.projects,{...meta,name:v('name'),notes:v('notes'),client:v('client'),hours:Number(v('hours'))});break
 case 'payments':put(d.payments,{...common,name:v('name'),project:v('project'),amount:money('amount'),canceled:!!v('canceled')})
 for(const e of d.entries)if(e.kind==='Income'&&e.payment===meta.id){e.project=v('project');e.updated=meta.updated}break
 case 'bills':put(d.bills,{...meta,name:v('name'),category:v('category'),amount:money('amount'),frequency:v('frequency') as 'weekly',date:v('date'),paused:!!v('paused')});break
 case 'assets':put(d.assets,{...meta,name:v('name'),symbol:v('symbol').toUpperCase(),price:v('price'),asOf:v('asOf'),notes:v('notes')});break
 case 'Holding':record({...common,kind:k,asset:v('asset'),quantity:v('quantity'),amount:cents(v('amount'),true)});break
 case 'Buy':case 'Sell':record({...common,kind:k,asset:v('asset'),quantity:v('quantity'),price:v('price'),fees:cents(v('fees'),true),account:v('account')});break
 }
 }
 if(deleting&&d.selected===id)d.selected=''
 for(const c of corrections){
 const item={...stamp(),notes:'Funding correction',date:today(),amount:money(c)}
 const from=v(c+'f'),to=v(c+'t')
 if(from==='opening')d.entries.push({...item,kind:'Opening'})
 else if(from.startsWith('g'))d.entries.push({...item,kind:'Release',goal:from.slice(1)})
 else if(to.startsWith('g'))d.entries.push({...item,kind:'Fund',from,goal:to.slice(1)})
 else d.entries.push({...item,kind:'Move',from,to})
 }
 await save(d)
 }
 const lock=useRef(false)
 return <dialog ref={ref} aria-labelledby="dialog-title" onCancel={e=>{e.preventDefault();if(!busy)close()}}>
 <form onChange={e=>set(Object.fromEntries(new FormData(e.currentTarget)) as Record<string,string>)} onSubmit={async e=>{e.preventDefault();if(lock.current)return;lock.current=true;setBusy(true);try{await submit(e.currentTarget)}catch(ex){err('Save failed. '+(ex as Error).message);setBusy(false);lock.current=false;setTimeout(()=>ref.current?.querySelector('[role=alert]')?.scrollIntoView({block:'nearest'}),20)}}}>
 <header className="line"><h2 id="dialog-title">{id?'Edit ':title[0]===title[0].toLowerCase()?'Add ':''}{title}</h2><button type="button" disabled={busy} aria-label="Close" onClick={close}><X/></button></header>
 {s.demo&&<small>Demo mode · Sample records</small>}<div hidden={deleting} className="stack">
 {entry&&k!=='Skip'&&<div className="pair">{!['Buy','Sell','Holding'].includes(k)&&amt}{date}</div>}
 {body}
 {entry&&k!=='Skip'&&notes}
 {['Income','Expense'].includes(k)&&<small>For future dates use Expected payments or Bills.</small>}
 </div>
 {deleting&&<b>Delete this record and reverse its effect?</b>}
 {entry&&<>{corrections.map(c=><div className="stack inset" key={c}>{field('Correction ($)',c,'cash')}{select('From or release goal',c+'f',[...pools,{id:'opening',name:'Record missing opening cash'},...s.goals.map(g=>({id:'g'+g.id,name:'Release · '+g.name}))],'',true)}{inputs[c+'f']==='opening'?<small>Adds actual opening cash to Unallocated. Only use for a missing opening balance.</small>:inputs[c+'f']?.startsWith('g')?<small>Release to parent envelope</small>:select('To',c+'t',[...pools,...s.goals.map(g=>({id:'g'+g.id,name:'Fund · '+g.name}))],'',true)}<button type="button" onClick={()=>correct(corrections.filter(x=>x!==c))}>Remove correction</button></div>)}<button type="button" className="text" onClick={()=>correct([...corrections,crypto.randomUUID()])}>+ Add funding correction</button></>}
 {error&&<p role="alert">{error}</p>}
 <footer className="line">{id&&<button type="button" className="danger" onClick={()=>del(!deleting)}>{deleting?'Keep record':'Delete'}</button>}<button className="primary" formNoValidate={deleting} disabled={busy}>{busy?'Saving…':deleting?'Confirm deletion':k==='Restore'?'Replace data':k==='Preset'?'Apply allocation':id&&k==='Skip'?'Close':'Save'}</button></footer>
 </form></dialog>
}
