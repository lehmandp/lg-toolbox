/** Isolate the printable report from mounted workspace tabs and fixed overlays.
 * The iframe lives only for the native print session; no report data is sent
 * to a remote service and the original workspace is not modified. */
export async function printReportElement(id:string,orientation:'portrait'|'landscape'){
 const source=document.getElementById(id)
 if(!source)throw new Error('Report is not available.')
 const frame=document.createElement('iframe')
 frame.title='Printable report'
 frame.setAttribute('aria-hidden','true')
 frame.style.cssText='position:fixed;left:-10000px;top:0;width:1020px;height:800px;border:0;pointer-events:none;'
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
  style.textContent='@page{size:letter '+orientation+';margin:'+(orientation==='landscape'?'0.45in':'0.55in')+'}html,body{margin:0!important;padding:0!important;min-height:0!important;height:auto!important;overflow:visible!important;background:white!important}body *{visibility:visible!important}#'+id+'{position:static!important;width:100%!important;max-width:none!important;margin:0!important;padding:0!important;box-shadow:none!important;overflow:visible!important;print-color-adjust:exact;-webkit-print-color-adjust:exact}#'+id+' table{width:100%;border-collapse:collapse}#'+id+' thead{display:table-header-group}#'+id+' tbody tr:first-child{break-after:avoid}'
  doc.head.appendChild(style)
  const images=Array.from(doc.images).map(img=>img.complete?Promise.resolve():new Promise<void>(resolve=>{img.addEventListener('load',()=>resolve(),{once:true});img.addEventListener('error',()=>resolve(),{once:true})}))
  await Promise.race([Promise.all([...ready,...images]).then(()=>doc.fonts?.ready),new Promise(resolve=>setTimeout(resolve,4000))])
  const cleanup=()=>frame.remove()
  win.addEventListener('afterprint',cleanup,{once:true})
  win.focus();win.print()
  // Some browsers omit afterprint for embedded documents.
  setTimeout(cleanup,120000)
 }catch(error){frame.remove();throw error}
}
