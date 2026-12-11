/** Isolate the printable report from mounted workspace tabs and fixed overlays.
 * The iframe lives only for the native print session; no report data is sent
 * to a remote service and the original workspace is not modified. */
export async function printReportElement(id:string,orientation:'portrait'|'landscape'){
 const source=document.getElementById(id)
 if(!source)throw new Error('Report is not available.')
 const frame=document.createElement('iframe')
 frame.title='Printable report'
 frame.setAttribute('aria-hidden','true')
 const pageWidth=orientation==='portrait'?710:969
 const pageHeight=orientation==='portrait'?950:729
 frame.style.cssText='position:fixed;left:-10000px;top:0;width:'+pageWidth+'px;height:'+pageHeight+'px;border:0;pointer-events:none;'
 document.body.appendChild(frame)
 const doc=frame.contentDocument,win=frame.contentWindow
 if(!doc||!win){frame.remove();throw new Error('Unable to open print preview.')}
 try{
  doc.open();doc.write('<!doctype html><html><head><meta charset="utf-8"><title>LG Loan Toolbox Report</title></head><body></body></html>');doc.close()
  const base=doc.createElement('base');base.href=document.baseURI;doc.head.appendChild(base)
  const sheets=Array.from(document.querySelectorAll<HTMLLinkElement|HTMLStyleElement>('link[rel="stylesheet"],style'))
  const ready=sheets.map(sheet=>new Promise<void>(resolve=>{
   const copy=sheet.cloneNode(true) as HTMLLinkElement|HTMLStyleElement
   if(sheet.tagName==='LINK'){copy.addEventListener('load',()=>resolve(),{once:true});copy.addEventListener('error',()=>resolve(),{once:true})}else resolve()
   doc.head.appendChild(copy)
  }))
  doc.documentElement.className=document.documentElement.className
  doc.body.className=document.body.className
  const report=source.cloneNode(true) as HTMLElement
  doc.body.appendChild(report)
  const style=doc.createElement('style')
  style.textContent='@page{size:letter '+orientation+';margin:'+(orientation==='landscape'?'0.45in':'0.55in')+'}html,body{margin:0!important;padding:0!important;min-height:0!important;height:auto!important;overflow:visible!important;background:white!important}body *{visibility:visible!important}#'+id+'{position:static!important;width:100%;max-width:none!important;margin:0!important;padding:0!important;box-shadow:none!important;overflow:visible!important;print-color-adjust:exact;-webkit-print-color-adjust:exact}#'+id+' table{width:100%;border-collapse:collapse}#'+id+' thead{display:table-header-group}#'+id+' tbody tr:first-child{break-after:avoid}'
  if(id==='agent-progress-print'){
   // Keep the approved layout's proportions. Only adjust the vertical spacing
   // slightly, and use flexible space above the signature to fill the page.
   style.textContent+=`#agent-progress-print{display:flex!important;flex-direction:column!important;gap:19px!important;box-sizing:border-box!important}#agent-progress-print>*{margin-block:0!important;flex-shrink:0;break-inside:avoid}#agent-progress-print .agent-signature{margin-top:auto!important}#agent-progress-print .agent-disclosure{margin:0!important}#agent-progress-print svg{display:block;max-height:100px!important}#agent-progress-print>div:first-child img{max-height:64px!important}#agent-progress-print .agent-signature img{max-height:96px!important}`
  }
  if(id==='pipeline-print-report'){
   style.textContent+=`#pipeline-print-report .meeting-loan{break-inside:avoid;page-break-inside:avoid}#pipeline-print-report .meeting-line{height:23px;border-bottom:1px solid #cfc6bb}#pipeline-print-report .meeting-loan+ .meeting-loan{margin-top:12px}`
  }
  doc.head.appendChild(style)
  const images=Array.from(doc.images).map(img=>img.complete?Promise.resolve():new Promise<void>(resolve=>{img.addEventListener('load',()=>resolve(),{once:true});img.addEventListener('error',()=>resolve(),{once:true})}))
  await Promise.race([Promise.all([...ready,...images]).then(()=>doc.fonts?.ready),new Promise(resolve=>setTimeout(resolve,4000))])
  if(id==='agent-progress-print'){
   // Measure the unscaled natural report first at the actual portrait width.
   // Use the full printable page; only shrink if the content genuinely needs it.
   const target=pageHeight-12
   const natural=report.getBoundingClientRect().height
   if(natural>target){
    const scale=target/natural
    report.style.width=(pageWidth/scale)+'px'
    report.style.setProperty('zoom',String(scale),'important')
    const measured=report.getBoundingClientRect().height
    if(measured>target){const adjusted=scale*target/measured;report.style.width=(pageWidth/adjusted)+'px';report.style.setProperty('zoom',String(adjusted),'important')}
   }
   const scale=Number(report.style.zoom)||1
   report.style.setProperty('min-height',(target/scale)+'px','important')
  }
  const cleanup=()=>frame.remove()
  win.addEventListener('afterprint',cleanup,{once:true})
  win.focus();win.print()
  // Some browsers omit afterprint for embedded documents.
  setTimeout(cleanup,120000)
 }catch(error){frame.remove();throw error}
}
