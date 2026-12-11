import {buildROM} from './patch.mjs';
const $=id=>document.getElementById(id);
const status=message=>{$('status').textContent=message;};
let saved, db;
const opened=new Promise(resolve=>{
  try{
    const req=indexedDB.open('ring-friends',1);
    req.onupgradeneeded=()=>req.result.createObjectStore('files');
    req.onerror=()=>resolve();
    req.onsuccess=()=>{
      db=req.result;
      const read=db.transaction('files').objectStore('files').get('original');
      read.onsuccess=()=>{saved=read.result;resolve();};
      read.onerror=()=>resolve();
    };
  }catch{resolve();}
});
function remember(file){
  if(!db) return;
  const tx=db.transaction('files','readwrite');
  tx.objectStore('files').put(file,'original');
}
async function json(path){
  const res=await fetch(path,{cache:'no-cache'});
  if(!res.ok) throw Error('Не удалось загрузить '+path);
  return res.json();
}
await opened;
$('first-run').hidden=Boolean(saved);
$('play').disabled=false;
$('play').onclick=()=>{
  if(saved) start(saved);
  else $('rom').click();
};
$('rom').onchange=()=>{
  const file=$('rom').files[0];
  $('rom').value='';
  if(file) start(file);
};
async function start(file){
  $('play').disabled=$('rom').disabled=true;
  try{
    status('Проверяем архив…');
    const blob=await buildROM(file,await json('./manifest.json'),name=>json('./patches/'+name),status);
    if(file!==saved){saved=file;try{remember(file);}catch{}}
    $('first-run').hidden=true;
    window.EJS_player='#game';
    window.EJS_core='mame2003_plus';
    window.EJS_gameName='wwfmania';
    window.EJS_gameUrl=new File([blob],'wwfmania.zip',{type:'application/zip'});
    window.EJS_pathtodata='https://cdn.emulatorjs.org/stable/data/';
    window.EJS_startOnLoaded=true;
    $('arena').hidden=false;
    $('setup').hidden=true;
    status('Загрузка эмулятора…');
    const script=document.createElement('script');
    script.src=window.EJS_pathtodata+'loader.js';
    script.onerror=()=>{status('Не удалось скачать эмулятор. Проверь подключение и повтори запуск.');$('setup').hidden=false;$('arena').hidden=true;$('play').disabled=$('rom').disabled=false;script.remove();};
    document.body.append(script);
  }catch(error){saved=undefined;$('first-run').hidden=false;status(error.message);$('play').disabled=$('rom').disabled=false;}
}
