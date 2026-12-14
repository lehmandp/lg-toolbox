export const knowledgeCategories=['Preferences','Goals','Strategy','Products','Processes','Marketing','Team','Resources','Other'] as const
export type KnowledgeEntry={id:string;kind:'memory'|'document';title:string;category:string;content:string;updated_at:string}
export function cleanKnowledge(v:any){
 if(!v||!['memory','document'].includes(v.kind)||!(knowledgeCategories as readonly string[]).includes(v.category)||typeof v.title!=='string'||!v.title.trim()||v.title.trim().length>120||typeof v.content!=='string'||!v.content.trim()||v.content.trim().length>12000)return null
 return {kind:v.kind as 'memory'|'document',category:v.category as string,title:v.title.trim(),content:v.content.trim()}
}
