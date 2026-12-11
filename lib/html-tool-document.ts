/** The sandbox has an opaque origin; additionally block network access by default.
 * Insert our CSP ahead of any user content. No same-origin, forms, popups or top navigation.
 */
export function isolatedDocument(html:string){
 const policy="default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval'; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; media-src data: blob:; connect-src 'none'; frame-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'"
 const head='<meta http-equiv="Content-Security-Policy" content="'+policy+'"><meta name="referrer" content="no-referrer">'
 return '<!doctype html>'+head+html.replace(/^\s*<!doctype[^>]*>/i,'')
}
