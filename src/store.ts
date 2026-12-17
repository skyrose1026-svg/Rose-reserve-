import {openDB} from 'idb'
import {evaluate,validatePlanningChange,check,UnsupportedDividend,blank,type State,stamp,today,split} from './model'
const db=()=>openDB('rose-reserve',1,{upgrade(d){d.createObjectStore('books')}})
export function demoBook(){
 const s=blank(),date=today(),notes=''
 s.demo=s.setup=true;s.name='Alex'
 s.entries.push({...stamp(),kind:'Opening',amount:180000,date,notes},{...stamp(),kind:'Income',amount:240000,date,notes,source:'IT internship',client:'',project:'',payment:''},{...stamp(),kind:'Preset',receipt:'',amount:400000,date,notes,parts:split(s,400000)},{...stamp(),kind:'Expense',amount:6350,category:'Groceries',account:s.accounts[4].id,project:'',bill:'',due:'',date,notes})
 const g={...stamp(),name:'Emergency fund',account:s.accounts[1].id,target:100000,date:'',color:'#357660'}
 s.goals.push(g);s.selected=g.id;s.entries.push({...stamp(),kind:'Fund',goal:g.id,from:g.account,amount:68000,date,notes})
 s.payments.push({...stamp(),name:'Website design',project:'',date,notes,canceled:false,amount:45000})
 s.bills.push({...stamp(),name:'Phone plan',category:'Phone',paused:false,frequency:'monthly',date,amount:4500})
 return s
}
export class BookRecovery extends Error {
 constructor(message:string,readonly raw:unknown,readonly rev:number){super(message)}
}
export async function read(demo:boolean){
 const d=await db(),key=Number(demo)
 try{
 const tx=d.transaction('books','readwrite')
 let row=await tx.store.get(key)
 if(!row){row={rev:0,s:evaluate(demo?demoBook():blank()).s};await tx.store.put(row,key)}
 await tx.done
 let s:State
 try{s=evaluate(row.s).s}
 catch(error){
  if(!(error instanceof UnsupportedDividend))throw error
  throw new BookRecovery(error.message,row.s,row.rev)
 }
 check(s.demo===demo,'Wrong book.')
 return {s,rev:row.rev as number}
 }finally{d.close()}
}
export const maxBytes=8*1024*1024
export async function commit(data:State,rev:number,{replace=false}={}){
 const after=evaluate(data),s=after.s
 check(new Blob([JSON.stringify(s)]).size<=maxBytes,'Backup limit of 8 MiB exceeded.')
 const d=await db(),key=Number(s.demo)
 try{
 const tx=d.transaction('books','readwrite')
 const row=await tx.store.get(key)
 check(row?.rev===rev,'Changed in another tab. Close this form and reopen the latest record.')
 if(!replace)validatePlanningChange(evaluate(row.s),after)
 const next={s,rev:rev+1}
 await Promise.all([tx.store.put(next,key),tx.done])
 return next
 }finally{d.close()}
}
