import {useEffect,useState} from 'react'
import {QS,TOPICS,Q} from './data'

type Item={id:number;o:string[]}
type Sess={id:string;mode:'practice'|'exam';topic:string;items:Item[];ans:Record<number,number>;flag:number[];i:number;endAt:number|null;start:number;end?:number}
type D={hist:Sess[];bm:number[];wrong:number[];att:Record<number,[number,number]>;sess:Sess|null}
const EMPTY:D={hist:[],bm:[],wrong:[],att:{},sess:null}
const QM:Record<number,Q>=Object.fromEntries(QS.map(x=>[x.id,x]))
const L='ABCD'

const open=()=>new Promise<IDBDatabase>((r,j)=>{const q=indexedDB.open('anatomy201',1);q.onupgradeneeded=()=>q.result.createObjectStore('kv');q.onsuccess=()=>r(q.result);q.onerror=()=>j(q.error)})
const dbGet=async(k:string):Promise<any>=>{try{const d=await open();return await new Promise(r=>{const q=d.transaction('kv').objectStore('kv').get(k);q.onsuccess=()=>r(q.result);q.onerror=()=>r(undefined)})}catch{return undefined}}
const dbSet=async(k:string,v:any)=>{try{const d=await open();d.transaction('kv','readwrite').objectStore('kv').put(v,k)}catch{}}
const shuf=<T,>(a:T[])=>{const b=[...a];for(let i=b.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[b[i],b[j]]=[b[j],b[i]]}return b}
const fmt=(s:number)=>{s=Math.max(0,Math.round(s));return `${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`}
const isOk=(s:Sess,it:Item)=>s.ans[it.id]!==undefined&&it.o[s.ans[it.id]]===QM[it.id].o[0]
const score=(s:Sess)=>{const c=s.items.filter(it=>isOk(s,it)).length,u=s.items.filter(it=>s.ans[it.id]===undefined).length;return{c,u,w:s.items.length-c-u,pct:Math.round(100*c/Math.max(1,s.items.length)),secs:((s.end||Date.now())-s.start)/1000}}

export default function App(){
  const [D,setD]=useState<D>(EMPTY),[ready,setReady]=useState(false)
  const [view,setView]=useState('home'),[theme,setTheme]=useState(localStorage.getItem('theme')||'light')
  const [cfg,setCfg]=useState(()=>({topic:'All',n:20,diff:'mixed',mode:'practice',timed:false,...JSON.parse(localStorage.getItem('cfg')||'{}')}))
  const [now,setNow]=useState(Date.now()),[rev,setRev]=useState<Sess|null>(null),[conf,setConf]=useState(false)
  const [srch,setSrch]=useState(''),[msg,setMsg]=useState('')
  useEffect(()=>{dbGet('data').then(v=>{if(v)setD({...EMPTY,...v});setReady(true)})},[])
  useEffect(()=>{if(ready)dbSet('data',D)},[D,ready])
  useEffect(()=>{document.documentElement.dataset.theme=theme;localStorage.setItem('theme',theme)},[theme])
  useEffect(()=>{localStorage.setItem('cfg',JSON.stringify(cfg))},[cfg])
  useEffect(()=>{const t=setInterval(()=>setNow(Date.now()),1000);return()=>clearInterval(t)},[])
  const s=D.sess
  useEffect(()=>{if(s&&s.endAt&&now>=s.endAt)submit()},[now])

  const upd=(f:(s:Sess)=>Sess)=>setD(d=>d.sess?{...d,sess:f(d.sess)}:d)
  const start=(ids?:number[],topic?:string)=>{
    let pool=ids?QS.filter(x=>ids.includes(x.id)):QS.filter(x=>(cfg.topic==='All'||x.t===cfg.topic)&&(cfg.diff==='mixed'||x.d===cfg.diff))
    if(!pool.length){setMsg('No questions match these settings.');return}
    pool=shuf(pool).slice(0,ids?pool.length:Math.min(cfg.n,pool.length))
    const mode=ids?'practice':cfg.mode as 'practice'|'exam'
    const ss:Sess={id:String(Date.now()),mode,topic:topic||cfg.topic,items:pool.map(x=>({id:x.id,o:shuf(x.o)})),ans:{},flag:[],i:0,start:Date.now(),endAt:cfg.timed&&!ids?Date.now()+pool.length*72000:null}
    setD(d=>({...d,sess:ss}));setMsg('');setConf(false);setView('quiz')
  }
  const submit=()=>{
    if(!s)return;const f={...s,end:Date.now()};const r=score(f)
    setD(d=>{const att={...d.att},wr=new Set(d.wrong)
      f.items.forEach(it=>{if(f.ans[it.id]===undefined)return;const a=att[it.id]||[0,0];const ok=isOk(f,it);att[it.id]=[a[0]+(ok?1:0),a[1]+(ok?0:1)];ok?wr.delete(it.id):wr.add(it.id)})
      return{...d,att,wrong:[...wr],hist:[f,...d.hist].slice(0,100),sess:null}})
    setRev(f);setConf(false);setView('results');void r
  }
  const toggleBm=(id:number)=>setD(d=>({...d,bm:d.bm.includes(id)?d.bm.filter(x=>x!==id):[...d.bm,id]}))
  const backup=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(D)],{type:'application/json'}));a.download='anatomy201_backup.json';a.click()}
  const restore=(f?:File)=>f?.text().then(t=>{try{const v=JSON.parse(t);if(!Array.isArray(v.hist))throw 0;setD({...EMPTY,...v});setMsg('Backup restored.')}catch{setMsg('Invalid backup file.')}})

  const nav=(v:string,l:string)=><button className={view===v?'on':''} onClick={()=>{setView(v);setMsg('')}}>{l}</button>
  const head=<header><div className="brand" onClick={()=>setView('home')}><b>CYGNA</b><span>anatomy201_exam</span></div>
    <button className="ghost" aria-label="Toggle theme" onClick={()=>setTheme(theme==='dark'?'light':'dark')}>{theme==='dark'?'☀':'☾'}</button></header>
  if(!ready)return <div className="wrap">{head}<p>Loading…</p></div>

  const hist=D.hist,avg=hist.length?Math.round(hist.reduce((a,h)=>a+score(h).pct,0)/hist.length):0

  const Card=({k,s2}:{k:string;s2:Sess})=>null
  void Card

  const home=<>
    {s&&<div className="card resume"><div><b>Quiz in progress</b><br/><small>{s.mode==='exam'?'Examination':'Practice'} · question {s.i+1} of {s.items.length}</small></div><button className="btn" onClick={()=>setView('quiz')}>Resume</button></div>}
    <div className="stats">
      <div><b>{QS.length}</b><small>Total questions</small></div>
      <div><b>{Object.keys(D.att).length}</b><small>Attempted</small></div>
      <div><b>{hist.length?avg+'%':'–'}</b><small>Average score</small></div></div>
    <div className="card"><small>Recent performance</small><div className="bars">{hist.length?hist.slice(0,8).reverse().map(h=><i key={h.id} style={{height:Math.max(6,score(h).pct)+'%'}} title={score(h).pct+'%'}/>):<small>No quizzes yet.</small>}</div></div>
    <div className="grid">
      <button className="tile" onClick={()=>{setCfg({...cfg,mode:'exam',timed:true});setView('setup')}}><b>Start Quiz</b><small>Timed exam simulation</small></button>
      <button className="tile" onClick={()=>{setCfg({...cfg,mode:'practice',timed:false});setView('setup')}}><b>Practice Mode</b><small>Instant explanations</small></button>
      <button className="tile" onClick={()=>setView('my')}><b>My Results</b><small>History, saved, backup</small></button>
      <button className="tile" onClick={()=>setView('topics')}><b>Topics &amp; Notes</b><small>Search all questions</small></button></div></>

  const setup=<div className="card"><h2>Quiz setup</h2>
    <label>Topic<select value={cfg.topic} onChange={e=>setCfg({...cfg,topic:e.target.value})}>{TOPICS.map(t=><option key={t} value={t}>{t} ({t==='All'?QS.length:QS.filter(x=>x.t===t).length})</option>)}</select></label>
    <label>Number of questions<select value={cfg.n} onChange={e=>setCfg({...cfg,n:+e.target.value})}>{[10,20,30,50,100,9999].map(n=><option key={n} value={n}>{n===9999?'All questions in selection':n}</option>)}</select></label>
    <label>Difficulty<select value={cfg.diff} onChange={e=>setCfg({...cfg,diff:e.target.value})}><option value="mixed">Mixed</option><option value="easy">Easy</option><option value="medium">Medium</option><option value="hard">Difficult</option></select></label>
    <div className="seg">{['practice','exam'].map(m=><button key={m} className={cfg.mode===m?'on':''} onClick={()=>setCfg({...cfg,mode:m,timed:m==='exam'})}>{m==='exam'?'Examination Mode':'Practice Mode'}</button>)}</div>
    <label className="chk"><input type="checkbox" checked={cfg.timed} onChange={e=>setCfg({...cfg,timed:e.target.checked})}/> Timed (72 seconds per question)</label>
    {msg&&<p className="err">{msg}</p>}
    <button className="btn big" onClick={()=>{if(s&&!window.confirm('This replaces your quiz in progress. Continue?'))return;start()}}>Start</button></div>

  const quiz=(()=>{
    if(!s)return <div className="card"><p>No quiz in progress.</p><button className="btn" onClick={()=>setView('setup')}>Set up a quiz</button></div>
    const it=s.items[s.i],qq=QM[it.id],sel=s.ans[it.id],ex=s.mode==='exam',shown=!ex&&sel!==undefined
    const left=s.endAt?(s.endAt-now)/1000:null
    const go=(i:number)=>upd(x=>({...x,i}))
    if(view==='preview')return <div className="card"><h2>Review before submitting</h2>
      <p>{s.items.filter(i=>s.ans[i.id]!==undefined).length} answered · {s.items.filter(i=>s.ans[i.id]===undefined).length} unanswered · {s.flag.length} flagged</p>
      <div className="navgrid">{s.items.map((x,i)=><button key={x.id} className={(s.ans[x.id]!==undefined?'ans ':'')+(s.flag.includes(x.id)?'flag':'')} onClick={()=>{go(i);setView('quiz')}}>{i+1}</button>)}</div>
      {conf?<div className="confirm"><p><b>Submit now? You cannot change answers afterwards.</b></p><button className="btn" onClick={submit}>Yes, submit</button><button className="btn alt" onClick={()=>setConf(false)}>Cancel</button></div>
      :<div className="row"><button className="btn alt" onClick={()=>setView('quiz')}>Back to questions</button><button className="btn" onClick={()=>setConf(true)}>Submit examination</button></div>}</div>
    return <div>
      <div className="qbar"><span>Q {s.i+1}/{s.items.length}</span>{left!==null&&<span className={'timer'+(left<60?' low':'')}>⏱ {fmt(left)}</span>}</div>
      <div className="card"><small className="tag">{qq.t} · {qq.d}</small><h2 className="q">{qq.q}</h2>
        {it.o.map((o,i)=>{const right=o===qq.o[0];let c='opt';if(ex){if(sel===i)c+=' sel'}else if(shown){if(right)c+=' good';else if(sel===i)c+=' bad'}
          return <button key={i} className={c} disabled={shown} onClick={()=>upd(x=>({...x,ans:{...x.ans,[it.id]:i}}))}><b>{L[i]}</b><span>{o}</span></button>})}
        {shown&&<div className={'fb '+(it.o[sel!]===qq.o[0]?'ok':'no')}><b>{it.o[sel!]===qq.o[0]?'✔ CORRECT':'✘ INCORRECT'}</b>{it.o[sel!]!==qq.o[0]&&<p>Correct answer: <b>{qq.o[0]}</b></p>}
          <p>{qq.e}</p><small>Source: lecturer notes {qq.s}</small></div>}
        <div className="row"><button className="btn alt" onClick={()=>toggleBm(qq.id)}>{D.bm.includes(qq.id)?'★ Bookmarked':'☆ Bookmark'}</button>
          {ex&&<button className="btn alt" onClick={()=>upd(x=>({...x,flag:x.flag.includes(qq.id)?x.flag.filter(f=>f!==qq.id):[...x.flag,qq.id]}))}>{s.flag.includes(qq.id)?'⚑ Flagged':'⚐ Flag'}</button>}</div></div>
      {ex&&<div className="navgrid">{s.items.map((x,i)=><button key={x.id} className={(i===s.i?'cur ':'')+(s.ans[x.id]!==undefined?'ans ':'')+(s.flag.includes(x.id)?'flag':'')} onClick={()=>go(i)}>{i+1}</button>)}</div>}
      <div className="row sticky">
        {ex&&<button className="btn alt" disabled={s.i===0} onClick={()=>go(s.i-1)}>Previous</button>}
        {ex?(s.i<s.items.length-1?<button className="btn" onClick={()=>go(s.i+1)}>Next</button>:<button className="btn" onClick={()=>setView('preview')}>Preview &amp; submit</button>)
          :(s.i<s.items.length-1?<button className="btn" disabled={!shown} onClick={()=>go(s.i+1)}>Next Question</button>:<button className="btn" disabled={!shown} onClick={submit}>Finish</button>)}
        {ex&&s.i<s.items.length-1&&<button className="btn alt" onClick={()=>setView('preview')}>Preview</button>}
        {!ex&&<button className="btn alt" onClick={()=>window.confirm('End practice now?')&&submit()}>End</button>}</div></div>
  })()

  const reviewList=(r:Sess)=>r.items.map((it,i)=>{const qq=QM[it.id],a=r.ans[it.id];return <div className="card" key={it.id}>
    <small className="tag">{i+1}. {qq.t} · {a===undefined?'Unanswered':isOk(r,it)?'Correct':'Incorrect'}</small><p className="q">{qq.q}</p>
    <p>Your answer: <b className={a===undefined?'':isOk(r,it)?'g':'r'}>{a===undefined?'—':it.o[a]}</b></p>
    <p>Correct answer: <b className="g">{qq.o[0]}</b></p><p>{qq.e}</p><small>Source: lecturer notes {qq.s}</small></div>})
  const results=!rev?<p>No result to show.</p>:(()=>{const r=score(rev);return <><div className="card center"><h2>{r.pct}%</h2><p>{rev.mode==='exam'?'Examination':'Practice'} · {rev.topic}</p>
    <div className="stats"><div><b>{rev.items.length}</b><small>Total</small></div><div><b className="g">{r.c}</b><small>Correct</small></div><div><b className="r">{r.w}</b><small>Incorrect</small></div><div><b>{r.u}</b><small>Unanswered</small></div><div><b>{fmt(r.secs)}</b><small>Time used</small></div></div>
    <div className="row">{r.w+r.u>0&&<button className="btn" onClick={()=>start(rev.items.filter(i=>!isOk(rev,i)).map(i=>i.id),'Retry incorrect')}>Retry Incorrect Questions</button>}<button className="btn alt" onClick={()=>setView('home')}>Home</button></div></div><h3>Answer review</h3>{reviewList(rev)}</>})()

  const my=<><div className="card"><h2>My Results</h2>
    <div className="row"><button className="btn" disabled={!D.wrong.length} onClick={()=>start(D.wrong,'Saved incorrect')}>Practice saved incorrect ({D.wrong.length})</button>
    <button className="btn" disabled={!D.bm.length} onClick={()=>start(D.bm,'Bookmarked')}>Practice bookmarks ({D.bm.length})</button></div>
    <div className="row"><button className="btn alt" onClick={backup}>Download backup</button><label className="btn alt file">Restore backup<input type="file" accept=".json" hidden onChange={e=>restore(e.target.files?.[0])}/></label></div>
    {msg&&<p className="ok2">{msg}</p>}</div>
    <div className="card"><h3>Topic analytics</h3>{TOPICS.slice(1).map(t=>{const ids=QS.filter(x=>x.t===t).map(x=>x.id);const c=ids.reduce((a,i)=>a+(D.att[i]?.[0]||0),0),w=ids.reduce((a,i)=>a+(D.att[i]?.[1]||0),0);const p=c+w?Math.round(100*c/(c+w)):0
      return <div className="trow" key={t}><span>{t}</span><div className="meter"><i style={{width:p+'%'}}/></div><small>{c+w?p+'%':'–'}</small></div>})}</div>
    <h3>History</h3>{!hist.length&&<p>No quizzes taken yet.</p>}
    {hist.map(h=>{const r=score(h);return <button key={h.id} className="card hrow" onClick={()=>{setRev(h);setView('results')}}><b>{r.pct}%</b><span>{h.mode==='exam'?'Exam':'Practice'} · {h.topic}<br/><small>{new Date(h.start).toLocaleString()} · {r.c}/{h.items.length} · {fmt(r.secs)}</small></span></button>})}</>

  const f=srch.trim().toLowerCase(),list=QS.filter(x=>!f||(x.q+x.e+x.t+x.o[0]).toLowerCase().includes(f))
  const topics=<><input className="search" placeholder="Search topics, questions and notes…" value={srch} onChange={e=>setSrch(e.target.value)}/>
    {TOPICS.slice(1).map(t=>{const l=list.filter(x=>x.t===t);if(!l.length)return null;return <details className="card" key={t} open={!!f}><summary><b>{t}</b> <small>({l.length})</small></summary>
      {l.map(x=><div className="note" key={x.id}><p className="q">{x.q}</p><p><b className="g">{x.o[0]}</b></p><p>{x.e}</p><small>{x.s} · {x.d}</small>{' '}<button className="link" onClick={()=>toggleBm(x.id)}>{D.bm.includes(x.id)?'★':'☆'}</button></div>)}
      <button className="btn alt" onClick={()=>{setCfg({...cfg,topic:t,mode:'practice',timed:false,diff:'mixed'});setView('setup')}}>Practise this topic</button></details>})}
    {!list.length&&<p>No matches.</p>}</>

  return <div className="wrap">{head}
    <main>{view==='home'&&home}{view==='setup'&&setup}{(view==='quiz'||view==='preview')&&quiz}{view==='results'&&results}{view==='my'&&my}{view==='topics'&&topics}</main>
    <nav>{nav('home','Home')}{nav('setup','Quiz')}{nav('my','Results')}{nav('topics','Notes')}</nav></div>
}
