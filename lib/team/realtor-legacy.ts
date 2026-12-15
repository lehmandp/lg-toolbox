type Store = { prospects:any[]; secondary:any[]; primary:any[] }
export function fromRows(rows:any[]):Store{
  const store:Store={prospects:[],secondary:[],primary:[]}
  for(const row of rows){
    if(row.relationship_level==='prospect')store.prospects.push({id:row.client_id,name:row.name??'',company:row.company??'',phone:row.phone??'',email:row.email??'',production:row.production==null?null:Number(row.production),notes:row.notes??'',callNotes:row.call_notes??'',stage:Number(row.prospect_stage??0)})
    else if(row.relationship_level==='secondary')store.secondary.push({id:row.client_id,group:row.secondary_group??'BU',name:row.name??'',company:row.company??'',phone:row.phone??'',email:row.email??'',count:row.production==null?null:Number(row.production),notes:row.notes??'',callNotes:row.call_notes??'',lastTouch:row.last_touch??'',nextAction:''})
    else if(row.relationship_level==='primary')store.primary.push({id:row.client_id,tier:row.primary_tier??'C',name:row.name??'',company:row.company??'',phone:row.phone??'',email:row.email??'',birthday:row.birthday??'',tie:row.partnership_tie??'',families:row.production==null?null:Number(row.production),notes:row.notes??'',callNotes:row.call_notes??'',lastTouch:row.last_touch??'',nextAction:''})
  }
  return store
}
