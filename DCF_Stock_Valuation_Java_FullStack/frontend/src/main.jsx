import React, {useState, useEffect} from 'react'
import {createRoot} from 'react-dom/client'
import './style.css'

const sample = {company:'Meridian Motors', fcf:840, growth:9, terminal:3,
  equityCost:13, debtCost:8, tax:25, debtWeight:30, cash:950, debt:2100, shares:48, price:235}
const groups = [
  ['Cash flow', ['fcf','Base FCFF','₹ cr'], ['growth','Annual growth','%'], ['terminal','Terminal growth','%']],
  ['Cost of capital', ['equityCost','Cost of equity','%'], ['debtCost','Cost of debt','%'],
    ['tax','Tax rate','%'], ['debtWeight','Debt weight','%']],
  ['Equity bridge', ['cash','Excess cash','₹ cr'], ['debt','Total debt','₹ cr'],
    ['shares','Diluted shares','cr'], ['price','Market price','₹']]
]
const fmt = (x,n=2) => x.toLocaleString('en-IN',{minimumFractionDigits:n,maximumFractionDigits:n})
async function api(path, data) {
  const res = await fetch('/api/'+path, data ? {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)} : {})
  if (res.status >= 500) throw Error('Check that the Java backend is running on port 8080.')
  const body = await res.json()
  if (!res.ok) throw Error(body.message || 'Please check all inputs.')
  return body
}

function download(r) {
  const rows = [['Company',"'"+r.inputs.company],['Units','INR crore except per-share prices in INR and shares in crore'],
    ...groups.flatMap(([, ...fields])=>fields.map(([key,label,unit])=>[label+' ('+unit+')',r.inputs[key]])),
    ['WACC %',r.wacc],['Year','FCFF','Present value'],...r.years.map(y=>[y.year,y.flow,y.pv]),
    ...['forecastPV','terminalValue','terminalPV','enterprise','equity','perShare','upside'].map(k=>[k,r[k]]),
    ['WACC %','Terminal growth %','Value per share'],...r.grid.map(s=>[s.rate,s.growth,s.value ?? 'N/A'])]
  const csv = rows.map(row=>row.map(x=>'"'+String(x).replaceAll('"','""')+'"').join(',')).join('\r\n')
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob(['\ufeff',csv],{type:'text/csv;charset=utf-8'}))
  a.download='valuation.csv'
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}

function Report({r}) {
  const [tab,setTab] = useState('Forecast')
  const peak = Math.max(...r.years.map(y=>y.flow))
  return <section>
    <div className="summary">
      <small>MODEL VALUE / SHARE</small>
      <div className="big">₹{fmt(r.perShare)} <span className={r.upside<0?'loss':''}>{r.upside>=0?'+':''}{fmt(r.upside)}%</span></div>
      <div>Compared with ₹{fmt(r.inputs.price)} market price</div>
      <article>{[['WACC',fmt(r.wacc)+'%'],['Enterprise value','₹'+fmt(r.enterprise,0)+' cr'],['Equity value','₹'+fmt(r.equity,0)+' cr']].map(([k,v])=><div key={k}>{k}<strong>{v}</strong></div>)}</article>
    </div>
    <div className="panel">
      <nav>{['Forecast','Sensitivity','Breakdown'].map(t=><button key={t} className={tab===t?'active':''} onClick={()=>setTab(t)}>{t}</button>)}</nav>
      {tab==='Forecast' && <>
        <h2>Five-year cash flow</h2><p>₹ crore　 <i/> FCFF　<i className="pv"/> Present value</p>
        <div className="chart">{r.years.map(y=><div key={y.year}>
          <b style={{height:y.flow/peak*100+'%'}}/><b className="pv" style={{height:y.pv/peak*100+'%'}}/>
          <label>Y{y.year}</label></div>)}</div>
        <table><thead><tr><th>Year</th><th>FCFF</th><th>Present value</th></tr></thead>
        <tbody>{r.years.map(y=><tr key={y.year}><td>Year {y.year}</td><td>{fmt(y.flow)}</td><td>{fmt(y.pv)}</td></tr>)}</tbody></table>
      </>}
      {tab==='Sensitivity' && <>
        <h2>Value per share (₹)</h2><p>Rows vary WACC. Columns vary terminal growth. The outlined cell is the base case.</p>
        <div className="scroll"><table className="matrix"><thead><tr><th>WACC</th>{r.grid.slice(0,5).map(s=><th key={s.growth}>{fmt(s.growth,1)}%</th>)}</tr></thead>
        <tbody>{[0,5,10,15,20].map(j=><tr key={j}><th>{fmt(r.grid[j].rate)}%</th>{r.grid.slice(j,j+5).map((s,k)=>
          <td key={k} className={j+k===12?'base':''} style={{background:s.value==null?'#eee':s.value>=r.inputs.price?'#d6f4ea':'#ffe9dc'}}>{s.value==null?'—':fmt(s.value)}</td>)}</tr>)}</tbody></table></div>
        <p>Green values meet or exceed the market price. A dash indicates an invalid discount rate or spread.</p>
      </>}
      {tab==='Breakdown' && <>
        <h2>Enterprise to equity</h2><p>Amounts in ₹ crore</p>
        <table><tbody>{[['PV of forecast cash flows',r.forecastPV],['Terminal value at year 5',r.terminalValue],
          ['PV of terminal value',r.terminalPV],['Enterprise value',r.enterprise],['Add excess cash',r.inputs.cash],
          ['Subtract debt',-r.inputs.debt],['Equity value',r.equity]].map(([label,x])=><tr key={label}><td>{label}</td><td>{fmt(x)}</td></tr>)}</tbody></table>
        <p>Discounted terminal value accounts for {fmt(100*r.terminalPV/r.enterprise,1)}% of enterprise value.</p>
      </>}
    </div>
  </section>
}

function App(){
  const [form,setForm]=useState(sample)
  const [report,setReport]=useState(null)
  const [history,setHistory]=useState([])
  const [busy,setBusy]=useState(true)
  const [message,setMessage]=useState('')
  async function run(inputs,save=false){
    setBusy(true)
    setMessage('')
    try {
      const result = await api(save?'reports':'calculate',inputs)
      setReport(result)
      if(save) setMessage('Saved to recent reports.')
      try { setHistory(await api('reports')) }
      catch { setMessage('Report calculated. Could not load recent reports.') }
    } catch(e){setMessage(e.message)}
    finally{setBusy(false)}
  }
  useEffect(()=>{run(sample)},[])
  function load(data){setForm(data);setReport(null);run(data)}
  function edit(k,v){setForm({...form,[k]:v});setReport(null);setMessage('')}
  function submit(e){
    e.preventDefault()
    run(Object.fromEntries(Object.entries(form).map(([k,v])=>[k,k==='company'?v.trim():Number(v)])))
  }
  return <>
    <header><div><strong>◩　Ledger</strong><select disabled={busy} aria-label="Recent reports" value="" onChange={e=>load(history.find(h=>String(h.id)===e.target.value).inputs)}>
      <option value="" disabled>Recent reports ({history.length})</option>{history.map(h=><option key={h.id} value={h.id}>#{h.id} · {h.inputs.company}</option>)}</select></div></header>
    <main><div className="top"><div><small>DISCOUNTED CASH FLOW　 /　 INR</small><h1>Stock valuation</h1></div>
      <div><button disabled={!report||busy} onClick={()=>download(report)}>↓ Export CSV</button> <button className="primary" disabled={!report||busy} onClick={()=>run(report.inputs,true)}>Save report</button></div></div>
      {message && <div role="status">{message}</div>}
      <div className="layout">
        <form className="panel" onSubmit={submit}><fieldset disabled={busy}>
          <div className="top"><h2>Assumptions</h2><button type="button" onClick={()=>load(sample)}>Load demo</button></div>
          <input aria-label="Company" required maxLength="80" value={form.company} onChange={e=>edit('company',e.target.value)}/>
          {groups.map(([title,...fields])=><div key={title}><h3>{title}</h3>{fields.map(([k,label,unit])=>
            <label key={k}>{label}<span><input type="number" required step="any" value={form[k]} onChange={e=>edit(k,e.target.value)}/>{unit}</span></label>)}</div>)}
          <button className="primary calculate">{busy?'Working…':'Calculate valuation →'}</button>
        </fieldset></form>
        {report?<Report r={report}/>:<div className="panel"><h2>{busy?'Calculating…':'Calculate to refresh the report'}</h2><p>Use positive free cash flow to the firm (FCFF). Enter 9 for 9%.</p></div>}
      </div>
      <footer>Meridian Motors is fictional. All inputs are manual. Educational model only.</footer>
    </main>
  </>
}
createRoot(document.getElementById('root')).render(<App/>)
