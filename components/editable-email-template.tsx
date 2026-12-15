'use client'
import {useModuleFetch} from '@/components/team-module-context'
import {useEffect,useRef,useState} from 'react'
type Template={subject:string;html:string}
type Props={templateKey:string;original:Template;links?:Record<string,string>;ready?:boolean;title?:string}
const small='border border-[#d8cec4] bg-white px-3 py-2 text-xs font-medium hover:border-[#a26028] disabled:opacity-40'
const allowed=new Set(['P','DIV','BR','STRONG','B','EM','I','U','S','STRIKE','UL','OL','LI','H1','H2','H3','H4','BLOCKQUOTE','SPAN','A'])
const discard=new Set(['SCRIPT','STYLE','IFRAME','OBJECT','EMBED','SVG','MATH','TEMPLATE','FORM','INPUT','BUTTON','META','LINK','IMG','VIDEO','AUDIO'])
function validLink(v:string){try{const u=new URL(v);return ['http:','https:'].includes(u.protocol)&&!u.username&&!u.password?u.href:''}catch{return ''}}
function cleanHtml(html:string,links:Record<string,string>,mode:'render'|'save'|'copy'){
 const source=document.createElement('template');source.innerHTML=html
 const target=document.createElement('div')
 function walk(node:Node,parent:Node){
  if(node.nodeType===3){parent.appendChild(document.createTextNode(node.textContent||''));return}
  if(node.nodeType!==1)return
  const input=node as HTMLElement,tag=input.tagName.toUpperCase()
  if(discard.has(tag))return
  if(!allowed.has(tag)){Array.from(input.childNodes).forEach(n=>walk(n,parent));return}
  const out=document.createElement(tag.toLowerCase())
  if(tag==='A'){
   const raw=input.getAttribute('href')||'', marker=input.getAttribute('data-template-link')|| (raw==='__REVIEW_LINK__'?'review':raw==='__QUESTIONNAIRE_LINK__'?'questionnaire':'')
   if(marker&&Object.prototype.hasOwnProperty.call(links,marker)){
    if(mode!=='copy')out.setAttribute('data-template-link',marker)
    const href=mode==='save'?'':validLink(links[marker]||'')
    if(href)out.setAttribute('href',href)
   }else{const href=validLink(raw);if(href)out.setAttribute('href',href)}
   out.style.color='#96591e';out.style.textDecoration='underline'
  }
  const weight=input.style.fontWeight,dec=input.style.textDecorationLine||input.style.textDecoration
  if(weight==='bold'||Number(weight)>=600)out.style.fontWeight='bold'
  if(input.style.fontStyle==='italic')out.style.fontStyle='italic'
  if(dec.includes('underline'))out.style.textDecoration='underline'
  if(dec.includes('line-through'))out.style.textDecoration=(out.style.textDecoration+' line-through').trim()
  if(tag==='P')out.style.margin='0 0 15px'
  if(tag==='UL'||tag==='OL')out.style.paddingLeft='24px'
  if(tag==='SPAN'&&input.style.fontSize==='11px')out.style.fontSize='11px'
  Array.from(input.childNodes).forEach(n=>walk(n,out));parent.appendChild(out)
 }
 Array.from(source.content.childNodes).forEach(n=>walk(n,target))
 return target.innerHTML
}
function plainText(html:string){
 const t=document.createElement('template');t.innerHTML=html
 function walk(n:Node):string{
  if(n.nodeType===3)return n.textContent||''
  if(n.nodeType!==1)return ''
  const el=n as HTMLElement,body=Array.from(el.childNodes).map(walk).join('')
  if(el.tagName==='BR')return '\n'
  if(el.tagName==='A'){const href=el.getAttribute('href');return body+(href?' ('+href+')':'')}
  if(el.tagName==='LI')return '• '+body+'\n'
  if(['P','DIV','H1','H2','H3','H4','BLOCKQUOTE','UL','OL'].includes(el.tagName))return body+'\n\n'
  return body
 }
 return Array.from(t.content.childNodes).map(walk).join('').trim()
}
export default function EditableEmailTemplate({templateKey,original,links={},ready=true,title='Editable Email Template'}:Props){
 const moduleFetch=useModuleFetch()
 const editor=useRef<HTMLDivElement>(null),selection=useRef<Range|null>(null)
 const latest=useRef({original,links});latest.current={original,links}
 const [subject,setSubject]=useState(original.subject),[notice,setNotice]=useState(''),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[saved,setSaved]=useState(false),[dirty,setDirty]=useState(false),[failed,setFailed]=useState(false)
 const activeKey=useRef(templateKey);activeKey.current=templateKey
 const linkKey=JSON.stringify(links)
 function apply(t:Template){if(editor.current)editor.current.innerHTML=cleanHtml(t.html,latest.current.links,'render');setSubject(t.subject);selection.current=null;setDirty(false)}
 useEffect(()=>{
  let alive=true
  setLoading(true);setFailed(false);setNotice('');setSaved(false);setDirty(false)
  if(!ready)return
  moduleFetch('/api/email-templates?key='+encodeURIComponent(templateKey),{cache:'no-store'}).then(async r=>{
   const d=await r.json();if(!r.ok)throw Error(d.error||'Could not load template')
   if(!alive)return
   apply(d.template||latest.current.original);setSaved(!!d.template)
  }).catch(e=>{if(alive){setFailed(true);setNotice(e.message||'Could not load saved template. Reload before editing.')}}).finally(()=>{if(alive)setLoading(false)})
  return()=>{alive=false}
 },[templateKey,ready])
 useEffect(()=>{
  if(loading||failed||!editor.current)return
  for(const a of Array.from(editor.current.querySelectorAll('a[data-template-link]'))){
   const href=validLink(latest.current.links[a.getAttribute('data-template-link')||'']||'')
   if(href)a.setAttribute('href',href);else a.removeAttribute('href')
  }
 },[linkKey,loading,failed])
 function remember(){const sel=window.getSelection();if(sel?.rangeCount&&editor.current?.contains(sel.getRangeAt(0).commonAncestorContainer))selection.current=sel.getRangeAt(0).cloneRange()}
 function restoreSelection(){const el=editor.current;if(!el)return false;const range=selection.current;if(!range||!el.contains(range.commonAncestorContainer)){el.focus();return false}el.focus();const sel=window.getSelection();sel?.removeAllRanges();sel?.addRange(range);return true}
 function command(cmd:string){if(loading||busy||failed)return;restoreSelection();document.execCommand(cmd,false);remember();setDirty(true)}
 function hyperlink(){
  if(loading||busy||failed)return
  if(!restoreSelection()){setNotice('Highlight the text you want to turn into a link first.');return}
  const sel=window.getSelection(),range=sel?.rangeCount?sel.getRangeAt(0):null
  if(!range)return
  const node=range.commonAncestorContainer,ancestor=node.nodeType===1?node as Element:node.parentElement
  const existing=ancestor?.closest('a')
  if(range.collapsed&&!existing){setNotice('Highlight the text you want to turn into a link first.');return}
  const raw=window.prompt('Enter the website URL (https://...)',existing?.getAttribute('href')||'https://')
  if(raw===null)return
  const href=validLink(raw.trim());if(!href){setNotice('Please enter a valid HTTP or HTTPS link.');return}
  restoreSelection()
  if(existing&&editor.current?.contains(existing)){existing.removeAttribute('data-template-link');existing.setAttribute('href',href)}
  else document.execCommand('createLink',false,href)
  remember();setDirty(true);setNotice('Link added.')
 }
 async function persist(action:'save'|'revert'){
  if(!editor.current||loading||busy||failed)return
  if(action==='revert'&&!window.confirm('Restore the original template? This replaces your saved customization and any unsaved edits.'))return
  const key=templateKey
  const html=cleanHtml(editor.current.innerHTML,latest.current.links,'save')
  if(action==='save'&&(!subject.trim()||!plainText(html))){setNotice('Enter a subject and email body before saving.');return}
  setBusy(true);setNotice('')
  try{const r=await moduleFetch('/api/email-templates',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,key,subject,html})});const d=await r.json();if(!r.ok)throw Error(d.error||'Could not save')
   if(activeKey.current!==key)return
   if(action==='revert'){apply(latest.current.original);setSaved(false);setNotice('Original template restored.')}
   else{setSaved(true);setDirty(false);setNotice('Your version has been saved.')}
  }catch(e){setNotice(e instanceof Error?e.message:'Unable to save template.')}finally{setBusy(false)}
 }
 async function copy(){
  if(!editor.current||loading||failed||!ready)return
  const html=cleanHtml(editor.current.innerHTML,latest.current.links,'copy'),plain=plainText(html)
  try{if(typeof ClipboardItem==='undefined'||!navigator.clipboard.write)throw Error('Rich clipboard unavailable')
   await navigator.clipboard.write([new ClipboardItem({'text/html':new Blob([html],{type:'text/html'}),'text/plain':new Blob([plain],{type:'text/plain'})})]);setNotice('Formatted template copied.')
  }catch{try{await navigator.clipboard.writeText(plain);setNotice('Plain text copied, including link URLs.')}catch{setNotice('Copy unavailable. Select and copy manually.')}}
 }
 const disabled=loading||busy||failed||!ready
 return <section className="border border-[#e2dcd4] bg-white p-5 space-y-3">
  <div className="flex justify-between gap-3 items-start"><div><h3 className="font-semibold">{title}</h3><p className="mt-1 text-xs text-[#81776b]">{loading?'Loading template…':failed?'Saved template unavailable':dirty?'Unsaved edits':saved?'Your saved version':'Original template'}</p></div><div className="flex flex-col items-end gap-2"><button type="button" className={small+' text-[#a26028]'} disabled={disabled||!dirty} onClick={()=>void persist('save')}>Save This Version</button><button type="button" className="text-xs underline text-[#74685b] disabled:opacity-40" disabled={disabled} onClick={()=>void persist('revert')}>Restore Original</button></div></div>
  <label className="block text-xs font-semibold">Subject</label><div className="flex gap-2"><input aria-label="Email subject" disabled={disabled} className="min-w-0 flex-1 border border-[#ddd5ca] p-2 text-sm" value={subject} maxLength={300} onChange={e=>{setSubject(e.target.value);setDirty(true)}}/><button className={small} disabled={disabled} onClick={()=>navigator.clipboard.writeText(subject).then(()=>setNotice('Subject copied.')).catch(()=>setNotice('Copy unavailable.'))}>Copy Subject</button></div>
  <div><p className="mb-2 text-xs text-[#81776b]">Highlight text to format it. Copy for a one-time edit, or save changes for future use.</p><div className="flex flex-wrap items-center gap-1 border border-[#e2dcd4] border-b-0 bg-[#f8f6f3] p-2" role="toolbar" aria-label="Email formatting">{[['bold','B','Bold'],['italic','I','Italic'],['underline','U','Underline'],['insertUnorderedList','• List','Bulleted list'],['insertOrderedList','1. List','Numbered list']].map(([cmd,label,tip])=><button key={cmd} type="button" disabled={disabled} title={tip} aria-label={tip} onMouseDown={e=>e.preventDefault()} onClick={()=>command(cmd)} className={small+' '+(cmd==='bold'?'font-bold':cmd==='italic'?'italic':cmd==='underline'?'underline':'')}>{label}</button>)}<button type="button" disabled={disabled} className={small} onMouseDown={e=>e.preventDefault()} onClick={hyperlink}>Link</button><button type="button" disabled={disabled} className={small} onMouseDown={e=>e.preventDefault()} onClick={()=>command('unlink')}>Unlink</button></div>
  <div ref={editor} role="textbox" aria-label="Editable email body" aria-multiline="true" contentEditable={!disabled} suppressContentEditableWarning onInput={()=>{remember();setDirty(true)}} onMouseUp={remember} onKeyUp={remember} onPaste={e=>{e.preventDefault();const raw=e.clipboardData.getData('text/html');if(raw)document.execCommand('insertHTML',false,cleanHtml(raw,{},'copy'));else document.execCommand('insertText',false,e.clipboardData.getData('text/plain'));setDirty(true);remember()}} onDrop={e=>e.preventDefault()} onClick={e=>{if((e.target as Element).closest('a'))e.preventDefault()}} className="min-h-[240px] border border-[#e2dcd4] p-5 text-sm leading-7 outline-none focus:border-[#a26028] [&_h3]:font-bold [&_h3]:mt-5 [&_p]:mb-3 [&_ul]:pl-6 [&_ul]:list-disc [&_ol]:pl-6 [&_ol]:list-decimal [&_li]:mb-1 [&_a]:text-[#96591e] [&_a]:underline"/></div>
  <div className="flex flex-wrap items-center gap-3"><button type="button" disabled={disabled} className="bg-[#a26028] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-40" onClick={()=>void copy()}>Copy Template</button><span className="text-xs text-[#74685b]" role="status">{notice}</span></div>
 </section>
}
