/** The sandbox has an opaque origin; additionally block network access by default.
 * Insert our CSP ahead of any user content. No same-origin, forms, popups or top navigation.
 */
export function usesProfessionalBranding(html:string){return /<meta\s+name=["']toolbox-professional-branding["']\s+content=["']v1["']\s*\/?\s*>/i.test(html)}
export function isolatedDocument(html:string,branding?:Record<string,string>){
 const policy="default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval'; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; media-src data: blob:; connect-src 'none'; frame-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'"
 const head='<meta http-equiv="Content-Security-Policy" content="'+policy+'"><meta name="referrer" content="no-referrer">'
 const data=branding?JSON.stringify(branding).replace(/</g,'\\u003c').replace(/>/g,'\\u003e').replace(/&/g,'\\u0026').replace(/\u2028/g,'\\u2028').replace(/\u2029/g,'\\u2029'):''
 const bootstrap=data?'<script>Object.defineProperty(window,"ToolboxProfessionalBranding",{value:Object.freeze('+data+'),writable:false,configurable:false});</script>':''
 return '<!doctype html>'+head+bootstrap+html.replace(/^\s*<!doctype[^>]*>/i,'')
}
