import {useId} from 'react'
export function Rose(){return <svg width="42" height="52" viewBox="0 0 48 58" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.9"><path d="M24 54V36C11 35 4 26 5 12Q12 12 18 16Q24 19 28 30M24 36C41 34 44 17 43 10Q27 10 23 22M10 12Q11 5 23 3Q34 2 39 10M15 14Q22 6 32 13M21 18Q25 13 28 16M24 53Q21 40 3 39Q8 52 24 53M24 46Q29 34 45 34Q41 46 24 46"/></svg>}
export function Art({design:d,fill,small=false}:{design:number,fill:number,small?:boolean}){
 const uid=useId().replaceAll(':',''),url=(n:string)=>'url(#'+uid+n+')'
 const pig=d===1||d===2,box=d>=3
 const shape=pig?'M-77 -16Q-70 -49 -32 -50L-24 -72L-2 -54Q59 -57 72 -13Q90 25 58 50L58 77H36L30 61H-32L-37 77H-57L-61 48Q-78 40 -80 22H-96V-10Z':box?d===3?'M-88 -38H88V70H-88Z':'M-75 -72H75V75H-75Z':'M-52 -68V-55Q-74 -44 -74 -23V61Q-74 86 -47 86H47Q74 86 74 61V-23Q74 -44 52 -55V-68Z'
 const colors=['#c4e0cf','#ec9990','#f9eddb','#668c7c','#537567','#9fbaad']
 function branch(x:number,y:number,angle:number,scale:number,c:string){
 return <g transform={`translate(${x} ${y}) rotate(${angle}) scale(${scale})`} fill={c}><path d="M0 0Q-4 -85 12 -148" stroke={c} strokeWidth="2" fill="none"/>{Array.from({length:9},(_,i)=><path key={i} transform={`translate(${i*i*.16-1} ${-18-i*15}) scale(${i%2?1:-1} 1) rotate(${i*2})`} d="M0 0Q-39 -5 -38 -42Q-10 -36 0 0"/>)}</g>
 }
 return <svg className={small?'mini':'scene'} viewBox={small?'310 0 280 265':'0 0 820 270'} preserveAspectRatio="xMidYMid meet" aria-hidden="true">
 <defs>
 {Object.entries({sky:['#f8f5e7','#e9edda','#cadfcf'],glass:['#96bfad','#f9fff8','#b8d7c6','#f6fff5','#87b39f'],gold:['#b47728','#ffdf85','#e7a83c','#fff3b5','#ba7928'],hill:['#d4e4cb','#81af92','#467f66']}).map(([k,v])=><linearGradient key={k} id={uid+k}>{v.map((color,i)=><stop key={i} offset={i/(v.length-1)} stopColor={color}/>)}</linearGradient>)}
 <clipPath id={uid+'mask'}><path d={shape}/></clipPath>
 <g id={uid+'coin'} stroke="#ac7027"><ellipse rx="23" ry="6" fill="#bd8129"/><rect x="-23" y="-5" width="46" height="6" fill={url('gold')}/><ellipse cy="-5" rx="23" ry="6" fill="#ffe292"/><ellipse cy="-5" rx="18" ry="4" fill="#ebbc56"/></g>
 </defs>
 {!small&&<>
 <circle cx="556" cy="100" r="78" fill="#fff6ce"/>
 <path fill="#c6dbc2" d="M50 253Q192 168 255 172T380 154Q471 80 550 129T680 89T860 66V270H50Z"/>
 <path fill="#a1c5ac" d="M80 275Q203 162 309 199T550 157T700 116L900 40V300H80Z"/>
 <path fill={url('hill')} d="M0 270Q178 175 320 216T640 162T860 114V280H0Z"/>
 {[600,628,670,696,718,745,778,801].map((x,i)=><path key={x} fill="#527e66" transform={`translate(${x} ${193-i*6}) scale(${.6+i%3*.22})`} d="M0 0L-22 0L-10 -18H-18L-7 -38H-13L0 -76L13 -38H7L18 -18H10L22 0Z"/>)}
 <path fill="#52846c" d="M80 290Q150 221 364 232T660 180T830 156V290Z"/>
 {branch(365,242,-32,.75,'#709b71')}{branch(344,248,-62,.56,'#31694e')}{branch(563,243,26,.94,'#477957')}{branch(576,254,63,.86,'#235c46')}{branch(703,288,42,1.3,'#164f41')}
 <ellipse cx="451" cy="287" rx="260" ry="66" fill="#91b492"/>
 {[[307,62],[367,101],[532,50],[587,110],[504,20],[335,137]].map(([x,y],i)=><path key={i} transform={`translate(${x} ${y}) scale(${i%2?.65:1})`} fill="#d49d36" d="M0 -11Q1 0 9 0Q1 1 0 11Q-1 1 -9 0Q-1 0 0 -11"/>)}</>}
 <g transform="translate(450 144)">
 <ellipse cy="88" rx="115" ry="12" fill="#244e36" opacity=".23"/>
 <path d={shape} stroke="#456f5f" strokeWidth="3" fill={d?colors[d]:url('glass')} fillOpacity={d?1:.69}/>
 <g clipPath={url('mask')}>
 <g className="water" style={{transform:'translateY('+(86-166*Math.min(1,fill))+ 'px)'}}><path d="M-105 0Q-55 -7 0 0T105 0V195H-105Z" fill="#d59a36"/>{Array.from({length:48},(_,i)=><use href={'#'+uid+'coin'} key={i} x={i%4*46-68} y={Math.floor(i/4)*15+9}/>)}</g>
 <path stroke="white" opacity=".73" strokeLinecap="round" strokeWidth="7" d="M-49 -42Q-62 -33 -62 -19V36M-62 49V56M62 -12V52Q64 72 48 74" fill="none"/></g>
 {!d&&<>
 <rect x="-62" y="-84" width="124" height="22" rx="7" fill={url('gold')} stroke="#946730" strokeWidth="2"/>
 <ellipse cy="-84" rx="60" ry="7" fill="#ffe3a0" stroke="#b27c36" strokeWidth="2"/>
 {Array.from({length:22},(_,i)=><path key={i} stroke="#9e6f32" d={'M'+(i*5-52)+' -76v10'}/>)}
 <path d="M-53 -55Q0 -45 53 -55M-54 -50Q0 -40 54 -50" fill="none" stroke="#927440" strokeWidth="3"/>
 <path d="M25 -51C62 -86 73 -37 25 -51C-7 -74 -19 -39 25 -51L10 -23M25 -51L45 -22" fill="none" stroke="#ac7840" strokeWidth="3"/>
 <circle cy="13" r="31" fill="#fffdf1" opacity=".68"/><g transform="translate(-18 -10) scale(.88)" color="#426855"><Rose/></g>
 {!small&&<g transform="translate(-7 -118) rotate(18)" fill="#f3c459" stroke="#ab7525" strokeWidth="2"><circle r="22"/><circle r="17" fill="#ffdd83"/><text y="9" textAnchor="middle" fontSize="26" fill="#a47423" stroke="none">$</text></g>}</>}
 {pig&&<g stroke="#714e44" fill="none" strokeWidth="4"><path d="M-56 -3q6 -8 12 0M-12 -42H22M74 0q25 4 20 -18t-10 3t23 -12"/><circle cx="-87" cy="6" r="2"/>{d===2&&<g transform="translate(-6 -21)" color="#538d6e"><Rose/></g>}</g>}
 {box&&<g stroke="#253e39" strokeWidth="5" fill="none">{d===3?<path d="M-32 -38V-54H32V-38M-88 -10H88M-10 -16H10V7H-10Z"/>:<><rect x="-60" y="-57" width="120" height="117" rx="8"/><circle r={d===5?46:26} fill={url('gold')}/>{Array.from({length:d===5?6:3},(_,i)=><path key={i} transform={'rotate('+i*60+')'} d={d===5?'M0 0V-40':'M0 0V-19'}/>)}</>}</g>}
 {!small&&[-90,81,109].map((x,j)=><g key={x}>{Array.from({length:[4,2,5][j]},(_,i)=><use key={i} href={'#'+uid+'coin'} x={x} y={91-i*8+j*4}/>)}</g>)}
 </g></svg>
}
