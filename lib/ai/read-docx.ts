// Read only the main document text, locally in the browser. No external services.
export async function readDocx(file:File){
 if(file.size>5*1024*1024)throw Error('Word file exceeds 5 MB.')
 const bytes=new Uint8Array(await file.arrayBuffer()),v=new DataView(bytes.buffer)
 let end=-1
 for(let i=bytes.length-22;i>=Math.max(0,bytes.length-65557);i--){if(v.getUint32(i,true)===0x06054b50&&i+22+v.getUint16(i+20,true)===bytes.length){end=i;break}}
 if(end<0)throw Error('Invalid Word document.')
 let p=v.getUint32(end+16,true)
 const entries=v.getUint16(end+10,true)
 for(let i=0;i<entries;i++){
 if(p+46>bytes.length||v.getUint32(p,true)!==0x02014b50)throw Error('Invalid Word archive.')
 const flags=v.getUint16(p+8,true),method=v.getUint16(p+10,true),size=v.getUint32(p+20,true),expanded=v.getUint32(p+24,true),nameLen=v.getUint16(p+28,true),extra=v.getUint16(p+30,true),comment=v.getUint16(p+32,true),offset=v.getUint32(p+42,true)
 if(p+46+nameLen+extra+comment>bytes.length)throw Error('Invalid archive entry.')
 const name=new TextDecoder().decode(bytes.subarray(p+46,p+46+nameLen))
 p+=46+nameLen+extra+comment
 if(name!=='word/document.xml')continue
 if(flags&1||expanded>2*1024*1024||size>5*1024*1024||offset+30>bytes.length||v.getUint32(offset,true)!==0x04034b50)throw Error('Unsupported or oversized Word document.')
 const start=offset+30+v.getUint16(offset+26,true)+v.getUint16(offset+28,true)
 if(start+size>bytes.length)throw Error('Invalid Word document data.')
 const raw=bytes.slice(start,start+size)
 let xml:string
 if(method===0){if(raw.length>2*1024*1024)throw Error('Document too large.');xml=new TextDecoder().decode(raw)}
 else if(method===8){
 const reader=new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader()
 const decoder=new TextDecoder();let total=0;xml=''
 try{while(true){const {done,value}=await reader.read();if(done)break;total+=value.byteLength;if(total>2*1024*1024)throw Error('Document too large.');xml+=decoder.decode(value,{stream:true})}xml+=decoder.decode()}finally{await reader.cancel().catch(()=>{})}
 }else throw Error('Unsupported Word compression.')
 const parsed=new DOMParser().parseFromString(xml,'application/xml')
 if(parsed.getElementsByTagName('parsererror').length)throw Error('Invalid Word XML.')
 const ns='http://schemas.openxmlformats.org/wordprocessingml/2006/main'
 const text=Array.from(parsed.getElementsByTagNameNS(ns,'p')).map(par=>Array.from(par.getElementsByTagNameNS(ns,'t')).map(t=>t.textContent??'').join('')).join('\n').trim()
 if(!text)throw Error('No readable body text found. Images and scanned documents are not supported.')
 return text
 }
 throw Error('Word document body not found.')
}
