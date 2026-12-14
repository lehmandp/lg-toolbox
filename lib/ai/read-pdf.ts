// PDF.js extracts selectable text in a same-origin browser worker. No upload or AI call.
export async function readPdf(file:File){
 if(file.size>5*1024*1024)throw Error('PDF exceeds 5 MB.')
 const bytes=new Uint8Array(await file.arrayBuffer())
 if(!new TextDecoder().decode(bytes.subarray(0,1024)).includes('%PDF-'))throw Error('Invalid PDF file.')
 const pdfjs=await import('pdfjs-dist')
 pdfjs.GlobalWorkerOptions.workerSrc=new URL('pdfjs-dist/build/pdf.worker.min.mjs',import.meta.url).toString()
 const loading=pdfjs.getDocument({data:bytes,isEvalSupported:false,useWasm:false,disableFontFace:true,stopAtErrors:true})
 const timeout=setTimeout(()=>{void loading.destroy().catch(()=>{})},45000)
 try{
  const pdf=await loading.promise
  if(pdf.numPages>100)throw Error('Split PDFs longer than 100 pages before importing.')
  const pages:string[]=[]
  let count=0,empty=0
  for(let pageNo=1;pageNo<=pdf.numPages;pageNo++){
   const page=await pdf.getPage(pageNo)
   try{
    const content=await page.getTextContent()
    const text=content.items.map(item=>'str' in item?item.str+(item.hasEOL?'\n':' '):'').join('').trim()
    if(!text){empty++;continue}
    const section='[Page '+pageNo+']\n'+text
    count+=section.length+2
    if(count>12000)throw Error('PDF text exceeds 12,000 characters. Split it into smaller documents; nothing was imported.')
    pages.push(section)
   }finally{page.cleanup()}
  }
  if(!pages.length)throw Error('No selectable text found. Scanned or image-only PDFs require OCR before importing.')
  return {text:pages.join('\n\n'),emptyPages:empty}
 }finally{clearTimeout(timeout);await loading.destroy().catch(()=>{})}
}
