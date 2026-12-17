import {useState,useRef,useLayoutEffect,type ReactNode} from 'react'
import {portfolio} from './portfolio'
import {X,Plus,ArrowUp,ArrowDown} from 'lucide-react'
import {type Entry,type State,stamp,today,cents,usd,check,find,split,evaluate,validatePlanningChange,expenseCategory,FundingShortfall,eligible,accountName,ticker,recentDefaults} from './model'
import {splitWithInvestment} from './model'
export type Section='trackers'|'accounts'|'projects'|'payments'|'assets'|'goals'|'bills'|'entries'
export type Action=Entry['kind']|Exclude<Section,'entries'>|'Setup'|'Preferences'|'Restore'
export type Request={action:Action,id?:string,link?:string,data?:State,editingTemplate?:boolean,templateId?:string,due?:string}
export const saveFile=(s:Pick<State,'demo'>,content=JSON.stringify(s),ext='json')=>{
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([content],{type:ext==='json'?'application/json':'text/csv'}))
 a.download='Rose-Reserve'+(s.demo?'-demo':'')+'-'+today()+'.'+ext;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
}
export function Dialog({book,request,close,save,loadTemplate,backup,restoreFocusFallback}:{restoreFocusFallback:()=>void,backup:()=>Promise<void>,loadTemplate:(id:string)=>void,book:State,request:Request,close:()=>void,save:(s:State,message:string)=>Promise<void>}){
 const ref=useRef<HTMLDialogElement>(null)
 const {action:k,id='',link='',data}=request
 const m=evaluate(book),s=m.s
 const [error,err]=useState(''),[busy,setBusy]=useState(false),[deleting,del]=useState(false)
 const [accounts,setAccounts]=useState(book.accounts)
 const [inputs,set]=useState<Record<string,string>>({})
 const [fundingError,allowCorrection]=useState(false)
 const [discard,setDiscard]=useState(false)
 const formRef=useRef<HTMLFormElement>(null)
 const keepButton=useRef<HTMLButtonElement>(null)
 const previousFocus=useRef<HTMLElement|null>(null)
 const initial=useRef('')
 const [corrections,correct]=useState<string[]>([])
 const section:Section=k==='trackers'||k==='projects'||k==='payments'||k==='assets'||k==='goals'||k==='bills'?k:'entries'
 const old=s[section].find(x=>x.id===id)
 const quick=k==='Income'||k==='Expense'
 const editing=request.editingTemplate
 const template=request.templateId?find(s.templates,request.templateId):undefined
 const defaults=k==='Income'&&!editing&&!link&&!old?recentDefaults(s,k):{}
 const values:Record<string,unknown>={...(old??template??defaults)}
 const [localDate]=useState(today)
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
 const envelopes=active.map(a=>({id:a.id,name:a.name+' · '+usd(m.free[a.id])+(m.planningShortfall?' undesignated':' available')}))
 const pools=[{id:'',name:'Unallocated · '+(m.planningShortfall?usd(m.planningShortfall)+' short':usd(m.free['']))},...envelopes]
 const none={id:'',name:'None'}
 const project=select('Project (optional)','project',[none,...s.projects],link,true)
 const notes=<label>Notes (optional)<textarea name="notes" maxLength={4000} defaultValue={String(values.notes??'')}/></label>
 const payment=k==='Income'&&(values.payment||link)?find(s.payments,String(values.payment||link)):null
 const bill=k==='Expense'&&(values.bill||link)?find(s.bills,String(values.bill||link)):null
 const receipt=k==='Preset'?String(values.receipt||link):''
 const source=k==='Refund'?find(s.entries,String(values.original||link)):null
 const unallocated=Math.max(0,m.free[''])
 const allocationDefault=receipt?Math.min(unallocated,(find(s.entries,receipt) as {amount:number}).amount):unallocated
 const investmentEnvelopes=s.accounts.filter(a=>!a.archived&&a.purpose==='investment')
 const investmentDefault=old&&'kind'in old&&old.kind==='Preset'
  ?old.parts.filter(part=>investmentEnvelopes.some(a=>a.id===part.account)).reduce((sum,part)=>sum+part.amount,0)
  :split(s,allocationDefault).filter(part=>investmentEnvelopes.some(a=>a.id===part.account)).reduce((sum,part)=>sum+part.amount,0)
 const amt=field(k==='Holding'?'Total cost basis ($)':'Amount ($)','amount','cash',payment?num(m.left[payment.id]):bill?num(bill.amount):k==='Preset'?num(allocationDefault):'')
 const date=field(k==='Income'?'Date received':k==='Expense'?'Date paid':'Date','date','date',localDate,false,{max:today()})
 const config=k==='accounts'
 const entry=!editing&&section==='entries'&&!config&&!['Setup','Preferences','Restore'].includes(k)
 const title=({trackers:'spending tracker',Setup:'Set up Rose Reserve',Preferences:'Preferences',Restore:'Replace all data',accounts:'Budget presets',projects:'project',payments:'expected payment',goals:'goal',assets:'security',bills:'bill reminder',Opening:'opening cash',Move:'Move between envelopes',Preset:'Apply budget preset',Fund:'Fund goal',Release:'Withdraw designation',Refund:'refund',Holding:'opening holding',Income:'income',Expense:'expense',Buy:'purchase',Sell:'sale',Skip:'Skip occurrence',Dividend:'dividend'})[k]
 let body:ReactNode
 const theme=select('Theme','theme',['system','light','dark'].map(id=>({id,name:id})),s.theme)
 const name=field('Name','name')
 const client=field('Client (optional)','client','text','',true)
 const category=<>{field(k==='Expense'?'Expense category (optional)':'Expense category','category','text',bill?.category,k==='Expense',{list:'category-options'})}<datalist id="category-options"><option value="Uncategorized"/></datalist></>
 const targetDate=field('Target date (optional)','date','date','',true)
 const goalFields=<>{field('Goal name','name')}{field('Target ($)','target','cash')}{targetDate}{select('Savings envelope','account',accounts.filter(a=>a.saving&&!a.archived),accounts.find(a=>a.saving&&!a.archived)?.id,false,!!id)}{field('Goal color','color','color','#31735a')}</>
 const prefs=<>{field('Display name (optional)','display','text',s.name,true)}{theme}{tick('Enable animation','motion',s.motion)}</>
 switch(k){
 case 'trackers':
 body=<>{select('Match by','field',['Category','Merchant','Tag'].map(id=>({id,name:id})),'Category')}
 {field('Exact value','name')}
 <small>Enter a single category, merchant or tag. Matching ignores capitalization and surrounding spaces.</small>
 {field('Monthly threshold ($, optional)','threshold','cash','',true)}
 <small>Blank or zero disables the threshold. Trackers never reserve cash.</small></>
 break
 case 'Setup':body=<>{prefs}{field('Opening cash ($, optional)','opening','cash','',true)}</>;break
 case 'accounts':{
 const change=(i:number,changes:Partial<State['accounts'][number]>)=>setAccounts(accounts.map((a,j)=>{
 if(i!==j)return a
 const next={...a,...changes}
 if(!eligible(next))next.ready=false
 return next
 }))
 const move=(i:number,j:number)=>{const copy=accounts.slice();copy.splice(j,0,...copy.splice(i,1));setAccounts(copy)}
 body=<>
 <h3>Allocation percentages · {accounts.reduce((n,a)=>n+a.rate,0)/100}%</h3><small>Use two decimal places. Changes apply to future allocations. Mark bill and investment envelopes here. Only ordinary spending envelopes can count toward Ready to Spend.</small>
 {accounts.map((a,i)=><div className="preset" key={a.id}><div className="line">
 <input aria-label="Envelope name" required maxLength={120} value={a.name} onChange={e=>change(i,{name:e.target.value})}/>
 <input aria-label={a.name+' percentage'} type="number" min="0" max="100" step=".01" required disabled={a.archived} defaultValue={a.rate/100} key={String(a.archived)} onChange={e=>change(i,{rate:Math.round(+e.target.value*100)})}/>%
 <button type="button" aria-label="Move up" disabled={!i} onClick={()=>move(i,i-1)}><ArrowUp/></button><button type="button" aria-label="Move down" disabled={i===accounts.length-1} onClick={()=>move(i,i+1)}><ArrowDown/></button></div>
 <div className="line"><label className="tick"><input type="checkbox" checked={a.saving} onChange={()=>change(i,{saving:!a.saving,purpose:'ordinary'})}/>Savings</label><label className="tick"><input type="checkbox" checked={a.archived} onChange={()=>change(i,{archived:!a.archived,rate:0})}/>Archived</label></div>
 {!a.saving&&!a.archived&&<><label>Purpose<select aria-label={a.name+' purpose'} value={a.purpose??'ordinary'} onChange={e=>change(i,{purpose:e.target.value as typeof a.purpose})}>
 <option value="ordinary">Ordinary spending</option><option value="bills">Reserved for bills</option><option value="investment">Investment funding</option>
 </select></label>
 <label className="tick"><input type="checkbox" aria-label={'Include '+a.name+' in Ready to Spend'} disabled={!eligible(a)} checked={eligible(a)&&!!a.ready} onChange={()=>change(i,{ready:!a.ready})}/>Include in Ready to Spend</label></>}
 </div>)}
 <button type="button" onClick={()=>setAccounts([...accounts,{...stamp(),name:'',rate:0,saving:false,archived:false}])}><Plus/> Add envelope</button>
 </>;break}
 case 'Preferences':body=prefs;break
 case 'Restore':{
 const r=evaluate(data),valuation=portfolio(r)
 body=<><p>{r.s.trackers.length} spending trackers · {r.included.length} selected envelopes · {r.s.templates.length} templates · {r.s.entries.length} ledger entries · {r.s.accounts.length} envelopes · {r.s.goals.length} goals · {r.s.projects.length} projects · {r.s.payments.length} expected payments · {r.s.bills.length} bills · {r.s.assets.length} securities</p><b>{usd(r.total)} cash · {usd(r.savings)} assigned to savings envelopes · Priced holdings {valuation.market===null?'unavailable':usd(valuation.market)}{valuation.missing.length?' · Partial · Excludes '+valuation.missing.map(ticker).join(', '):''}</b>{r.planningShortfall>0&&<small>Unallocated is {usd(r.planningShortfall)} short in this backup.</small>}<button type="button" disabled={busy} onClick={async()=>{
 setBusy(true)
 try{await backup();err('')}catch(e){err((e as Error).message)}finally{setBusy(false)}
 }}>Export current backup</button>{tick('Replace all current records and settings. This cannot be undone.','confirm')}</>;break}
 case 'Income':case 'Expense':{
 const income=k==='Income'
 const envelope=String(inputs.account??values.account??bill?.preferred??'')
 body=<>{editing?<>{field('Template name','name')}{field('Default amount ($, optional)','amount','cash','',true)}</>:amt}
 {!editing&&date}
 {income?<>{payment&&<b>Outstanding {usd(m.left[payment.id])} · {payment.name}</b>}{field('Source','source','text',payment?.name,false,{list:'sources'})}<datalist id="sources">{['IT internship','Freelance websites','Rose Ridge','Other'].map(a=><option key={a}>{a}</option>)}</datalist></>:<>{bill&&<b>{bill.name} · due {String(values.due||request.due||m.due(bill))}</b>}{category}</>}
 <details><summary>More details{!income&&envelope?' · '+accountName(s,envelope):''}</summary><div className="stack">
 {!income&&<>{select('Budget envelope (optional)','account',[{id:'',name:'No envelope (Unallocated)'},...envelopes],bill?.preferred,true)}
 <small>This choice assigns spending in Planning. It does not identify the bank account or payment method used.</small></>}
 {income?client:<>{field('Merchant (optional)','merchant','text','',true)}{field('Tags (optional, comma separated)','tags','text','',true)}</>}
 {payment&&payment.project&&<small>Project from expected payment · {find(s.projects,payment.project).name}</small>}{!payment&&project}{notes}
 </div></details>
 {editing&&<small>Saving a template leaves your balances unchanged.</small>}
 </>;break}
 case 'Refund':body=select(source?.kind==='Income'?'Reverse from':'Return to','account',pools,'',true);break
 case 'Move':body=<>{select('From','from',pools,'',true)}{select('To','to',pools,link,true)}</>;break
 case 'Preset':body=<>{investmentEnvelopes.length>0&&<>{field('Investment funding ($)','investmentAmount','cash',num(investmentDefault),true)}
 <small>This allocates cash to investment funding envelopes; it does not place a trade. The remainder follows current percentages for all other active envelopes.</small></>}
 <small>{m.planningShortfall?'Resolve the Unallocated shortfall before adding an allocation.':<>Distribute {usd(unallocated)} available in Unallocated. Investment funding is set separately; other envelopes follow their current percentages.</>}</small></>;break
 case 'goals':body=<>{goalFields}{id&&<small>Changing the target or deadline leaves existing funding in place.</small>}</>;break
 case 'Fund':case 'Release':{
 const g=find(s.goals,String(values.goal||link))
 body=<><b>{g.name} · {usd(m.funded[g.id])} designated</b>{k==='Fund'?select('Fund from','from',pools,g.account,true):<small>Released cash stays in {find(s.accounts,g.account).name}.</small>}</>;break}
 case 'projects':body=<>{name}{client}{field('Hours worked','hours','number','0',false,{step:'any',min:0})}{notes}</>;break
 case 'payments':body=<>{field('Client or source','name')}{amt}{field('Due date (optional)','date','date','',true)}{project}{notes}{tick('Cancel outstanding balance','canceled')}</>;break
 case 'bills':body=<>{name}{amt}{category}{select('Frequency','frequency',['weekly','monthly','yearly'].map(id=>({id,name:id})),'monthly')}{field('First scheduled date','date','date',today())}<small>Each paid or skipped date advances the schedule. Change the first date to restart future reminders. Previously paid and skipped dates stay recorded.</small>
 {tick('Subscription','subscription')}
 {field('Purpose (optional)','purpose','text','',true,{maxLength:4000})}
 {select('Preferred funding envelope','preferred',[none,...envelopes],'',true)}
 <small>Preselects an envelope when paying. No cash is reserved.</small>
 {field('Management URL (optional)','url','url','',true,{maxLength:4000,placeholder:'https://…'})}
 {select('Decision (optional)','decision',[none,...['Keep','Review','Intend to cancel'].map(id=>({id,name:id}))],'',true)}
 <small>Intend to cancel keeps reminders active. Pausing only affects Rose Reserve.</small>{tick('Paused','paused')}</>;break
 case 'assets':body=<>{field('Symbol','symbol')}{field('Name (optional)','name','text','',true)}
 {field('Exchange (optional)','exchange','text','',true,{maxLength:40})}
 {!id&&<small>Only the symbol is required. </small>}
 {field('Manual price ($, optional)','price','text','',true)}{field('Price as of','asOf','date','',true,{max:today()})}
 {select('Asset type','assetType',['Unknown','Stock','ETF'].map(id=>({id,name:id})),'Unknown')}
 {field('Sector (optional)','sector','text','',true)}<small>Use verified classifications only. Leave uncertain sectors blank.</small>{notes}</>;break
 case 'Holding':case 'Buy':case 'Sell':body=<>{select('Security','asset',s.assets.map(a=>({id:a.id,name:ticker(a)+' · '+a.name})),link)}{field('Quantity','quantity')}{k==='Holding'?amt:<>{field('Unit price ($)','price')}{field('Fees ($)','fees','cash','0')}{select(k==='Buy'?'Funding envelope':'Destination envelope','account',envelopes)}</>}</>;break
 case 'Dividend':body=null;break
 case 'Skip':body=id?<p>Delete this skip to restore the scheduled date {String(values.due)}.</p>:<p>Skip {find(s.bills,link).name} on {m.due(find(s.bills,link))} without recording an expense?</p>;break
 }
 function draft(fields:Record<string,string>){
 const v=(a:string)=>(fields[a]??'').trim(),money=(a:string)=>cents(v(a)),meta=old?{id,created:old.created,updated:new Date().toISOString()}:stamp()
 const d=structuredClone(book)
 const common={...meta,date:v('date'),notes:v('notes')},goal={...meta,name:v('name'),date:v('date'),account:String(values.account||v('account')),color:v('color')}
 function put<T extends {id:string}>(list:T[],item:T){if(id)list[list.findIndex(a=>a.id===id)]=item;else list.push(item)}
 const record=(e:Entry)=>put(d.entries,e)
 if(editing&&quick){
 const base={...(template?{id:template.id,created:template.created,updated:meta.updated}:meta),
 name:v('name'),amount:v('amount')?money('amount'):undefined,archived:template?.archived??false,project:v('project'),notes:v('notes')}
 const item=k==='Income'?{...base,kind:k,source:v('source'),client:v('client')} as const:
 {...base,kind:k,category:expenseCategory(v('category')),account:v('account'),merchant:v('merchant'),tags:v('tags')} as const
 if(template)d.templates[d.templates.findIndex(t=>t.id===template.id)]=item
 else d.templates.push(item)
 return d
 }
 const templated=!!template||values.templated===true
 if(deleting){
 if(k==='assets')check(!find(s.assets,id).journal&&!s.watchlist.some(w=>w.asset===id),'This security has legacy data and must be kept.')
 d[section].splice(d[section].findIndex(x=>x.id===id),1)
 }
 else{
 if(config)d.accounts=accounts.map(a=>({...a,updated:new Date().toISOString()}))
 if(k==='Setup'||k==='Preferences'){d.name=v('display');d.theme=v('theme') as State['theme'];d.motion=!!v('motion');d.setup=true}
 switch(k){
 case 'Restore':check(v('confirm')&&data?.demo===s.demo,'Confirm replacement using a backup from this mode.');return data
 case 'Preferences':break
 case 'Setup':
 if(cents(v('opening'),true))d.entries.push({...stamp(),date:today(),notes:'',kind:'Opening',amount:money('opening')})
 break
 case 'goals':put(d.goals,{...goal,archived:values.archived===true,target:money('target')});if(!id&&!m.selectedGoal)d.selected=goal.id;break
 case 'Income':record({...common,templated,kind:k,amount:money('amount'),source:v('source'),client:v('client'),project:payment?.project??v('project'),payment:payment?.id||''});break
 case 'Expense':record({...common,templated,merchant:v('merchant'),tags:v('tags'),kind:k,amount:money('amount'),category:expenseCategory(v('category')),account:v('account'),project:v('project'),bill:bill?.id||'',due:bill?String(values.due||request.due||m.due(bill)):''});break
 case 'Refund':record({...common,kind:k,amount:money('amount'),account:v('account'),original:source!.id});break
 case 'Opening':record({...common,kind:k,amount:money('amount')});break
 case 'Move':record({...common,kind:k,amount:money('amount'),from:v('from'),to:v('to')});break
 case 'Preset':{
 const amount=money('amount'),investment=investmentEnvelopes.length?money('investmentAmount',true):0
 if(investment>amount)throw new FieldIssue('investmentAmount','Investment funding cannot exceed the allocation amount.')
 const keepParts=old&&'kind'in old&&old.kind==='Preset'&&old.amount===amount&&
  old.parts.filter(part=>investmentEnvelopes.some(a=>a.id===part.account)).reduce((sum,part)=>sum+part.amount,0)===investment
 record({...common,kind:k,amount,parts:keepParts?old.parts:investmentEnvelopes.length?splitWithInvestment(s,amount,investment):split(s,amount),receipt})
 break}
 case 'Fund':check(id||!find(s.goals,link).archived,'Unarchive this goal before funding.');record({...common,kind:k,amount:money('amount'),goal:String(values.goal||link),from:v('from')});break
 case 'Release':record({...common,kind:k,amount:money('amount'),goal:String(values.goal||link)});break
 case 'Skip':record({...common,date:today(),kind:k,bill:link,due:m.due(find(s.bills,link))});break
 case 'trackers':put(d.trackers,{...meta,name:v('name'),field:v('field') as State['trackers'][number]['field'],threshold:v('threshold')?cents(v('threshold'),true):undefined});break
 case 'projects':put(d.projects,{...meta,name:v('name'),notes:v('notes'),client:v('client'),hours:Number(v('hours'))});break
 case 'payments':put(d.payments,{...common,name:v('name'),project:v('project'),amount:money('amount'),canceled:!!v('canceled')})
 for(const e of d.entries)if(e.kind==='Income'&&e.payment===meta.id){e.project=v('project');e.updated=meta.updated}break
 case 'bills':put(d.bills,{...meta,name:v('name'),category:v('category'),amount:money('amount'),frequency:v('frequency') as 'weekly',date:v('date'),paused:!!v('paused'),
 subscription:!!v('subscription'),purpose:v('purpose'),preferred:v('preferred'),url:v('url'),decision:v('decision') as State['bills'][number]['decision']});break
 case 'assets':{
 const symbol=v('symbol').toUpperCase()
 put(d.assets,{...(id?find(s.assets,id):{}),...meta,name:v('name')||symbol,symbol,exchange:v('exchange'),assetType:v('assetType') as State['assets'][number]['assetType'],sector:v('sector'),price:v('price'),asOf:v('asOf'),notes:v('notes')})
 break}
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
 return d
 }
 const fieldsOf=(form:HTMLFormElement)=>Object.fromEntries(new FormData(form)) as Record<string,string>
 function snapshot(form:HTMLFormElement){
  // Envelope settings include controlled fields without names.
  const fields=Object.entries(fieldsOf(form)).map(([key,value])=>[key,value.trim()])
  const envelopeControls=Array.from(form.querySelectorAll<HTMLInputElement>('.preset input')).map(input=>
   input.type==='checkbox'?input.checked:input.type==='number'?input.valueAsNumber:input.value.trim())
  return JSON.stringify([fields,config?accounts:[],envelopeControls,corrections])
 }
 function changed(){
  return formRef.current&&initial.current!==snapshot(formRef.current)
 }
 useLayoutEffect(()=>{
  const d=ref.current!,form=formRef.current!,opener=document.activeElement
  initial.current=snapshot(form)
  set(fieldsOf(form))
  d.showModal()
  form.querySelector<HTMLElement>('input:not([type=checkbox]),select')?.focus()
  return()=>{
   d.close()
   if(opener instanceof HTMLElement&&opener.isConnected)opener.focus({preventScroll:true})
   const restored=document.activeElement
   requestAnimationFrame(()=>{
    const active=document.activeElement
    if(document.querySelector('dialog[open]')||active===opener&&opener?.isConnected)return
    if(active===restored||active===document.body)restoreFocusFallback()
   })
  }
 // Each dialog starts with its original fields. Templates mount a fresh dialog.
 },[])
 useLayoutEffect(()=>{
  if(discard)keepButton.current?.focus()
  else if(previousFocus.current){
   previousFocus.current.focus()
   previousFocus.current=null
  }
 },[discard])
 function dismiss(){
  if(busy||lock.current)return
  if(!changed()){close();return}
  previousFocus.current=document.activeElement instanceof HTMLElement?document.activeElement:null
  setDiscard(true)
 }
 function keepEditing(){setDiscard(false)}
 async function submit(form:HTMLFormElement){
  if(k==='Skip'&&id&&!deleting)return close()
  const message=deleting?'Record deleted.':k==='Restore'?'Data restored.':editing?'Template saved.':
   entry&&id?'Transaction updated.':k==='Income'?'Income saved.':k==='Expense'?'Expense saved.':
   entry?'Transaction saved.':config||k==='Preferences'||k==='Setup'?'Settings saved.':'Record saved.'
  await save(draft(fieldsOf(form)),message)
 }
 function preview(){
 if(k!=='Preset'&&k!=='Fund'&&k!=='Release')return null
 const amount=inputs.amount
 if(!amount&&!deleting)return <small>Enter an amount to preview the movement.</small>
 try{
 const after=evaluate(draft(inputs))
 validatePlanningChange(m,after)
 const row=(label:string,before:number,next:number)=><div className="line balance">{label}<b>{usd(before)} → {usd(next)}</b></div>
 return <section className="inset" aria-live="polite"><b>Preview · before → after</b>
 {['',...s.accounts.map(a=>a.id)].map(key=>{
 const balance=m.balances[key],free=m.free[key]
 if(balance===after.balances[key]&&free===after.free[key])return null
 return <div key={key}>{row(accountName(s,key),balance,after.balances[key])}
 {(free!==balance||after.free[key]!==after.balances[key])&&row('Undesignated',free,after.free[key])}</div>
 })}
 {s.goals.filter(g=>m.funded[g.id]!==after.funded[g.id]).map(g=><div key={g.id}>{row(g.name+' · designated',m.funded[g.id],after.funded[g.id])}</div>)}
 {row('Savings envelope assignments',m.savings,after.savings)}
 {row('Tracked cash',m.total,after.total)}
 <small>Designated cash stays inside its savings envelope. Release it before spending.</small></section>
 }catch(e){return <small aria-live="polite">{(e as Error).message}</small>}
 }
 const lock=useRef(false)
 return <dialog ref={ref} aria-labelledby="dialog-title" onCancel={e=>{e.preventDefault();if(discard)keepEditing();else dismiss()}}>
 <header className="line"><h2 id="dialog-title">{editing?(template?'Edit ':'New '):id?'Edit ':title?.[0]===title?.[0].toLowerCase()?'Add ':''}{title}{editing?' template':''}</h2><button type="button" disabled={busy||discard} aria-label="Close" onClick={dismiss}><X/></button></header>
 {discard&&<section className="stack"><p>Discard your unsaved changes?</p><div className="actions"><button type="button" ref={keepButton} onClick={keepEditing}>Keep editing</button><button type="button" className="danger" onClick={close}>Discard changes</button></div></section>}
 <form ref={formRef} hidden={discard} noValidate onChange={e=>set(fieldsOf(e.currentTarget))} onSubmit={async e=>{
  e.preventDefault()
  if(lock.current||discard)return
  const form=e.currentTarget
  const invalid=form.querySelector<HTMLInputElement|HTMLSelectElement|HTMLTextAreaElement>('input:invalid,select:invalid,textarea:invalid')
  if(!deleting&&invalid){
   for(let node=invalid.parentElement;node&&node!==form;node=node.parentElement)if(node instanceof HTMLDetailsElement)node.open=true
   invalid.focus()
   invalid.reportValidity()
   return
  }
  lock.current=true
  setBusy(true)
  err('')
  try{await submit(form)}catch(ex){
   allowCorrection(ex instanceof FundingShortfall)
   const account=form.elements.namedItem('account')
   if(ex instanceof FundingShortfall&&k==='Expense'&&account instanceof HTMLSelectElement&&account.value){
    const details=account.closest('details')
    if(details)details.open=true
   }
   err('Save failed. '+(ex as Error).message)
   setBusy(false)
   lock.current=false
   requestAnimationFrame(()=>ref.current?.querySelector<HTMLElement>('[role=alert]')?.focus())
  }
 }}>
 {s.demo&&<small>Demo mode · Sample records</small>}<div hidden={deleting} className="stack">
 {entry&&!quick&&k!=='Skip'&&<div className="pair">{!['Buy','Sell','Holding'].includes(k)&&amt}{date}</div>}
 {body}
 {quick&&!editing&&!id&&!link&&s.templates.some(t=>t.kind===k&&!t.archived)&&
 <label>Use template<select aria-label="Use template" value="" onChange={e=>{
 const next=e.target.value
 if(next&&next!==template?.id&&(!changed()&&!template||window.confirm('Replace this draft and any corrections with the template?')))loadTemplate(next)
 }}><option value="">{template?.name??'Choose…'}</option>{s.templates.filter(t=>t.kind===k&&!t.archived).map(t=><option key={t.id} value={t.id}>{t.name}</option>)}</select></label>}
 {entry&&!quick&&k!=='Skip'&&notes}

 </div>
 {deleting&&<b>{k==='assets'?'Delete this security? Securities with linked records must be kept.':k==='trackers'?'Delete this tracker? Transactions will stay unchanged.':'Delete this record and reverse its effect?'}</b>}
 {entry&&(fundingError||corrections.length>0)&&<>{corrections.map(c=><div className="stack inset" key={c}>{field('Correction ($)',c,'cash')}{select('From or release goal',c+'f',[...pools,{id:'opening',name:'Record missing opening cash'},...s.goals.map(g=>({id:'g'+g.id,name:'Release · '+g.name}))],'',true)}{inputs[c+'f']==='opening'?<small>Adds actual opening cash to Unallocated. Only use for a missing opening balance.</small>:inputs[c+'f']?.startsWith('g')?<small>Release to parent envelope</small>:select('To',c+'t',[...pools,...s.goals.filter(g=>!g.archived).map(g=>({id:'g'+g.id,name:'Fund · '+g.name}))],'',true)}<button type="button" onClick={()=>correct(corrections.filter(x=>x!==c))}>Remove correction</button></div>)}{fundingError&&<button type="button" disabled={busy} className="text" onClick={()=>correct([...corrections,crypto.randomUUID()])}>+ Add funding correction</button>}</>}
 {preview()}
 {error&&<p role="alert" tabIndex={-1}>{error}</p>}
 <footer className="line"><button type="button" disabled={busy} onClick={dismiss}>Cancel</button>{id&&<button type="button" className="danger" disabled={busy} onClick={()=>del(!deleting)}>{deleting?'Keep record':'Delete'}</button>}<button className="primary" formNoValidate={deleting} disabled={busy}>{busy?'Saving…':deleting?'Confirm deletion':editing?'Save template':k==='Restore'?'Replace data':k==='Preset'?'Apply allocation':id&&k==='Skip'?'Close':'Save'}</button></footer>
 </form></dialog>
}
