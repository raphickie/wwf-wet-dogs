const bindings = {Digit5:2,KeyV:2,Digit1:3,Enter:3,NumpadEnter:3,ArrowUp:4,ArrowDown:5,ArrowLeft:6,ArrowRight:7,KeyZ:0,KeyX:8,KeyC:10,KeyA:1,KeyS:9,KeyD:11};
const held = new Map();
const send = (index, value) => window.EJS_emulator.gameManager.simulateInput(0,index,value);
function press(key,index) {
    if (held.has(key)) return;
    if (![...held.values()].includes(index)) send(index,1);
    held.set(key,index);
}
function release(key) {
    if (!held.has(key)) return;
    const index=held.get(key);
    held.delete(key);
    if (![...held.values()].includes(index)) send(index,0);
}
function keyboard(e) {
    const index=bindings[e.code], emu=window.EJS_emulator;
    if (index===undefined || !emu?.started) return;
    if (e.type==='keyup' && held.has(e.code)) {
        release(e.code);
    } else {
        if (e.metaKey || e.ctrlKey || e.altKey || emu.frontend?.isSettingsMenuOpen?.() || emu.frontend?.isPopupOpen?.() || e.target.closest?.('input,textarea,select,[contenteditable=true]')) return;
        if (e.type==='keydown') press(e.code,index);
    }
    e.preventDefault();
    e.stopImmediatePropagation();
}
for (const type of ['keydown','keyup']) window.addEventListener(type,keyboard,true);
window.addEventListener('blur',()=>[...held.keys()].forEach(release));
window.EJS_onGameStart=()=>{
    document.querySelector('#status').textContent='После заставки нажми 5, затем 1.';
    for (const [id,index] of [['coin',2],['start',3]]) {
        const button=document.getElementById(id);
        button.disabled=false;
        button.onclick=()=>{press(id,index);setTimeout(()=>release(id),150);button.blur();};
    }
};
