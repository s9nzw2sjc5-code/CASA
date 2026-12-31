/* Descarga privada de datos y documentos. ZIP sin compresión, sin red externa.
   No accede a otro dispositivo ni cambia el estado de la casa. */
(function(root){
 'use strict';
 const MAX_BYTES=80*1024*1024,MAX_FILES=3000,MAX_READ_BYTES=24*1024*1024,enc=new TextEncoder();
 const hashOK=h=>typeof h==='string'&&/^[a-f0-9]{64}$/.test(h);
 const extensions={'application/pdf':'pdf','image/jpeg':'jpg','image/png':'png','image/webp':'webp','image/heic':'heic','image/heif':'heif','image/gif':'gif','text/plain':'txt'};
 const tbl=Uint32Array.from({length:256},(_,i)=>{for(let k=0;k<8;k++)i=i&1?0xedb88320^(i>>>1):i>>>1;return i>>>0});
 function crc32(bytes){let crc=0xffffffff;for(const b of bytes)crc=tbl[(crc^b)&255]^(crc>>>8);return (crc^0xffffffff)>>>0}
 const sha=async b=>Array.from(new Uint8Array(await root.crypto.subtle.digest('SHA-256',b)),n=>n.toString(16).padStart(2,'0')).join('');
 const json=x=>enc.encode(JSON.stringify(x,null,1));
 const safeName=n=>typeof n==='string'&&n.length<=250&&/^[a-zA-Z0-9/_\-.]+$/.test(n)&&!n.startsWith('/')&&!n.split('/').some(s=>!s||s==='.'||s==='..');
 function buffer(size){const bytes=new Uint8Array(size);return{bytes,view:new DataView(bytes.buffer)}}
 function zip(entries){
  if(!Array.isArray(entries)||!entries.length||entries.length>MAX_FILES)throw Error('Demasiados archivos para una copia móvil.');
  const chunks=[],central=[],names=new Set();let offset=0,centralSize=0;
  for(const {name,bytes} of entries){
   if(!(bytes instanceof Uint8Array)||!safeName(name)||names.has(name))throw Error('Nombre o datos de archivo no válidos.');names.add(name);
   const path=enc.encode(name),len=bytes.length,crc=crc32(bytes),h=buffer(30),v=h.view,z=buffer(46),d=z.view;
   if(offset+len+30+path.length+centralSize+46+path.length+22>MAX_BYTES)throw Error('La copia supera el límite de 80 MB de este dispositivo.');
   v.setUint32(0,0x04034b50,true);v.setUint16(4,20,true);v.setUint16(6,0x800,true);v.setUint32(14,crc,true);v.setUint32(18,len,true);v.setUint32(22,len,true);v.setUint16(26,path.length,true);
   d.setUint32(0,0x02014b50,true);d.setUint16(4,20,true);d.setUint16(6,20,true);d.setUint16(8,0x800,true);d.setUint32(16,crc,true);d.setUint32(20,len,true);d.setUint32(24,len,true);d.setUint16(28,path.length,true);d.setUint32(42,offset,true);
   chunks.push(h.bytes,path,bytes);central.push(z.bytes,path);offset+=30+path.length+len;centralSize+=46+path.length;
  }
  const e=buffer(22);e.view.setUint32(0,0x06054b50,true);e.view.setUint16(8,entries.length,true);e.view.setUint16(10,entries.length,true);e.view.setUint32(12,centralSize,true);e.view.setUint32(16,offset,true);
  return new Blob([...chunks,...central,e.bytes],{type:'application/zip'});
 }
 async function collect(data,{readDocument,readTicket,progress=()=>{},timestamp=new Date().toISOString(),sync='local',confirmAt=null}={}){
  const missing=[],files=[],entries=[{name:'casa.json',bytes:json(data)}];let total=entries[0].bytes.length;const known=new Map();
  const refs=[...(data.documents||[]).map(d=>({kind:'documento',id:d.id,hash:d.fileHash||null,mime:d.mime||'application/pdf',label:d.title||'Documento'})),...(data.buys||[]).filter(b=>b.imageHash||b.ticket).map(b=>({kind:'ticket',id:b.id,hash:b.imageHash||null,label:[b.store,b.date].filter(Boolean).join(' · ')||'Ticket'}))];
  let done=0;
  for(const ref of refs){
   try{
    if(!hashOK(ref.hash))throw Error('Sin referencia al archivo original.');
    const key=ref.kind+':'+ref.hash;
    if(known.has(key)){files.push({...ref,...known.get(key)});continue}
    if(entries.length>=MAX_FILES-2)throw Error('Límite de archivos de la copia móvil.');
    const reader=ref.kind==='documento'?readDocument:readTicket;if(typeof reader!=='function')throw Error('Archivo no accesible en este dispositivo.');
    const blob=await reader(ref.hash);if(!blob)throw Error('No guardado en este dispositivo.');
    if(!blob.size||blob.size>MAX_READ_BYTES||total+blob.size>MAX_BYTES-3*1024*1024)throw Error('Límite de tamaño de la copia móvil.');
    const bytes=new Uint8Array(await blob.arrayBuffer());if(bytes.length!==blob.size||await sha(bytes)!==ref.hash)throw Error('El contenido no coincide con la referencia.');
    const mime=blob.type||'application/octet-stream';if(ref.mime&&mime!==ref.mime)throw Error('El formato no coincide con la referencia.');
    const path=(ref.kind==='documento'?'documentos/':'tickets/')+ref.hash+'.'+(extensions[mime]||'bin'), info={path,mime,size:bytes.length,sha256:ref.hash};
    entries.push({name:path,bytes});known.set(key,info);files.push({...ref,...info});total+=bytes.length;
   }catch(e){missing.push({...ref,reason:e?.message||'No se pudo leer.'})}finally{progress(++done,refs.length)}
  }
  const manifest={format:'casa-archivo',version:1,createdAt:timestamp,sync,confirmAt,data:{path:'casa.json',size:entries[0].bytes.length,sha256:await sha(entries[0].bytes)},files,missing};
  entries.push({name:'manifest.json',bytes:json(manifest)});
  entries.push({name:'LEEME.txt',bytes:enc.encode('Copia de CASA: datos en casa.json (restauración JSON habitual). Los PDF, garantías y fotos disponibles se incluyen por referencia y se pueden abrir directamente. manifest.json enumera los incluidos y los faltantes. Las fotos de tickets están guardadas solo en el dispositivo donde se capturaron. La restauración automática del ZIP no está disponible. Conserve este archivo privado: contiene datos de la casa.\n')});
  return {blob:zip(entries),manifest};
 }
 const api={zip,crc32,collect};root.CasaBackupArchive=api;if(typeof module!=='undefined')module.exports=api;
})(globalThis);
