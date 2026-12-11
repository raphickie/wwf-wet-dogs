const decoder = new TextDecoder();
const encoder = new TextEncoder();
const view = data => new DataView(data.buffer, data.byteOffset, data.byteLength);

export async function inflate(data, format) {
  const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream(format));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

export function entries(data) {
  const d = view(data);
  let end = data.length - 22;
  const min = Math.max(0, end - 65535);
  while (end >= min && !(d.getUint32(end,true) === 0x06054b50 && end+22+d.getUint16(end+20,true) === data.length)) end--;
  if (end < min) throw Error('Выбери ZIP-архив игры.');
  let pos = d.getUint32(end+16,true);
  const items = [];
  for (let i=0; i<d.getUint16(end+10,true); i++) {
    if (d.getUint32(pos,true)!==0x02014b50) throw Error('Повреждён каталог ZIP.');
    const length=d.getUint16(pos+28,true), method=d.getUint16(pos+10,true);
    const name=decoder.decode(data.subarray(pos+46,pos+46+length));
    const local=d.getUint32(pos+42,true), size=d.getUint32(pos+20,true);
    const start=local+30+d.getUint16(local+26,true)+d.getUint16(local+28,true);
    if(start+size>data.length) throw Error('ZIP загружен не полностью.');
    const bytes=data.subarray(start,start+size);
    items.push({name, size:d.getUint32(pos+24,true), async read(){
      if(method===0) return bytes.slice();
      if(method===8) return inflate(bytes,'deflate-raw');
      throw Error('Неподдерживаемое сжатие ZIP.');
    }});
    pos+=46+length+d.getUint16(pos+30,true)+d.getUint16(pos+32,true);
  }
  return items;
}

const crcTable = Uint32Array.from({length:256},(_,i)=>{
  let c=i;
  for(let bit=0;bit<8;bit++) c=(c>>>1)^((c&1)?0xedb88320:0);
  return c;
});
export function storedZip(files) {
  const parts=[], directory=[];
  let offset=0, dirSize=0;
  for(const [name,bytes] of Object.entries(files)){
    const label=encoder.encode(name);
    let crc=0xffffffff;
    for(const b of bytes) crc=(crc>>>8)^crcTable[(crc^b)&255];
    const header=new Uint8Array(30), h=view(header);
    h.setUint32(0,0x04034b50,true); h.setUint16(4,20,true);
    h.setUint32(14,~crc,true); h.setUint32(18,bytes.length,true); h.setUint32(22,bytes.length,true); h.setUint16(26,label.length,true);
    const central=new Uint8Array(46), c=view(central);
    c.setUint32(0,0x02014b50,true); c.setUint16(4,20,true);
    central.set(header.subarray(4),6); c.setUint32(42,offset,true);
    parts.push(header,label,bytes); directory.push(central,label);
    offset+=30+label.length+bytes.length; dirSize+=46+label.length;
  }
  const end=new Uint8Array(22), e=view(end);
  e.setUint32(0,0x06054b50,true); e.setUint16(8,directory.length/2,true); e.setUint16(10,directory.length/2,true);
  e.setUint32(12,dirSize,true); e.setUint32(16,offset,true);
  return new Blob([...parts,...directory,end],{type:'application/zip'});
}
