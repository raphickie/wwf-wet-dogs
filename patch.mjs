import {entries,inflate,storedZip} from './zip.mjs';
const hex = data => Array.from(new Uint8Array(data), b=>b.toString(16).padStart(2,'0')).join('');
const unhex = s => Uint8Array.from(s.match(/../g)||[], b=>parseInt(b,16));

export async function buildROM(file,manifest,loadPatch,status=()=>{}){
  let items=entries(new Uint8Array(await file.arrayBuffer()));
  const nested=items.find(f=>f.name.split('/').pop().toLowerCase()==='wwfmania.zip');
  if(nested) items=entries(await nested.read());
  const byHash=new Map(Object.entries(manifest.chips).map(([name,hash])=>[hash,name]));
  const chips={};
  for(const entry of items){
    if(!entry.size || entry.size>4194304) continue;
    const bytes=await entry.read();
    const name=byHash.get(hex(await crypto.subtle.digest('SHA-1',bytes)));
    if(name) chips[name]=bytes;
  }
  if(Object.keys(chips).length!==byHash.size) throw Error('Нужен полный аркадный ROM WWF WrestleMania версии 1.30.');
  const program=new Uint8Array(chips['wwf.54'].length*2);
  for(let p=0;p<program.length;p++) program[p]=chips[p%2?'wwf.63':'wwf.54'][p>>>1];
  function replace(offset,expected,replacement){
    if(expected.length!==replacement.length || !expected.every((b,i)=>program[offset+i]===b)) throw Error('Версия патча не совпала с игрой.');
    program.set(replacement,offset);
  }
  for(const [i,name] of manifest.patches.entries()){
    status('Применяем патчи · '+(i+1)+' / '+manifest.patches.length);
    const patch=await loadPatch(name);
    for(const [pos,old,value] of [...patch.descriptors,...(patch.programBytes||[])]) replace(pos,unhex(old),unhex(value));
    for(const [pos,old,value] of patch.swingTiming||[]) replace(pos,[old&255,old>>>8],[value&255,value>>>8]);
    for(const [offset,b64] of patch.blocks??[[patch.graphicsOffset,patch.graphics]]){
      const bytes=await inflate(Uint8Array.from(atob(b64),c=>c.charCodeAt(0)),'deflate');
      const bank=Math.floor(offset/4194304), local=offset%4194304;
      if(local+bytes.length>4194304) throw Error('Спрайт выходит за границу банка.');
      const lanes=Array.from({length:4},(_,j)=>chips['wwf.'+(133-bank*4-j)]);
      for(let j=0;j<bytes.length;j++){const pos=local+j;lanes[pos%4][pos>>>2]=bytes[j];}
    }
  }
  for(let p=0;p<program.length;p++) chips[p%2?'wwf.63':'wwf.54'][p>>>1]=program[p];
  return storedZip(chips);
}
