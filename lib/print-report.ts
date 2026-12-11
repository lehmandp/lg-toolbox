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
  style.textContent='@page{size:letter '+orientation+';margin:'+(orientation==='landscape'?'0.45in':'0.55in')+'}html,body{margin:0!important;padding:0!important;min-height:0!important;height:auto!important;overflow:visible!important;background:white!important}body *{visibility:visible!important}#'+id+'{position:static!important;width:100%!important;max-width:none!important;margin:0!important;padding:0!important;box-shadow:none!important;overflow:visible!important;print-color-adjust:exact;-webkit-print-color-adjust:exact}#'+id+' table{width:100%;border-collapse:collapse}#'+id+' thead{display:table-header-group}#'+id+' tbody tr:first-child{break-after:avoid}'
  if(id==='agent-progress-print'){
   // Use compact print-only spacing without changing the interactive preview.
   style.textContent+=`#agent-progress-print{font-size:12px!important;line-height:1.35!important}#agent-progress-print>*{margin-block:0 12px!important;break-inside:avoid}#agent-progress-print h1{font-size:24px!important;line-height:1.15!important;margin-top:4px!important}#agent-progress-print h2{font-size:17px!important;line-height:1.2!important}#agent-progress-print h3{font-size:14px!important;line-height:1.2!important}#agent-progress-print p{line-height:1.35!important}#agent-progress-print .p-5{padding:12px!important}#agent-progress-print .pt-4{padding-top:10px!important}#agent-progress-print .pb-4{padding-bottom:10px!important}#agent-progress-print .mt-3{margin-top:8px!important}#agent-progress-print .mt-2{margin-top:5px!important}#agent-progress-print svg{max-height:72px!important}#agent-progress-print img{max-height:64px!important;object-fit:contain!important}#agent-progress-print>div:first-child img{max-height:48px!important}#agent-progress-print>div:last-of-type{padding:12px!important}#agent-progress-print>p:last-child{margin-bottom:0!important;font-size:9px!important;line-height:1.2!important}`
  }
  doc.head.appendChild(style)
  const images=Array.from(doc.images).map(img=>img.complete?Promise.resolve():new Promise<void>(resolve=>{img.addEventListener('load',()=>resolve(),{once:true});img.addEventListener('error',()=>resolve(),{once:true})}))
  await Promise.race([Promise.all([...ready,...images]).then(()=>doc.fonts?.ready),new Promise(resolve=>setTimeout(resolve,4000))])
  if(id==='agent-progress-print'){
   // Letter portrait: 9.9 inches of content height after margins. Use a
   // conservative buffer for rounding, print headers and browser differences.
   // CSS zoom scales the actual layout, unlike a transform that can leave
   // oversized pagination geometry behind.
   const height=report.getBoundingClientRect().height
   if(height>pageHeight-20){
    const factor=Math.min(1,(pageHeight-32)/height)
    report.style.setProperty('zoom',String(factor),'important')
    // Zoom can change wrapping because width is 100%; remeasure once.
    const measured=report.getBoundingClientRect().height
    if(measured>pageHeight-20)report.style.setProperty('zoom',String(factor*(pageHeight-32)/measured),'important')
   }
  }
  const cleanup=()=>frame.remove()
  win.addEventListener('afterprint',cleanup,{once:true})
  win.focus();win.print()
  // Some browsers omit afterprint for embedded documents.
  setTimeout(cleanup,120000)
 }catch(error){frame.remove();throw error}
}
