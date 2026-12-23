const KEY='saveinfo-items';
const $=s=>document.querySelector(s);
const TYPES={info:'معلومة',task:'مهمة',data:'بيانات'};
const TABS={all:'الكل',info:'المعلومات',task:'المهام',data:'البيانات',pin:'المثبّتة'};
let items=[],tab='all',editing=null,timer;
try{items=JSON.parse(localStorage.getItem(KEY))||[]}catch{}

function save(){
  try{localStorage.setItem(KEY,JSON.stringify(items));return true}
  catch{toast('تعذّر الحفظ: التخزين ممتلئ أو محظور في المتصفح');return false}
}
function toast(msg,undo){
  const t=$('#toast'),b=t.querySelector('button');
  t.querySelector('span').textContent=msg;
  b.hidden=!undo;b.onclick=()=>{undo();t.classList.remove('show')};
  t.classList.add('show');clearTimeout(timer);
  timer=setTimeout(()=>t.classList.remove('show'),undo?6000:2500);
}
function el(tag,text,cls){const e=document.createElement(tag);if(text)e.textContent=text;if(cls)e.className=cls;return e}
function btn(text,fn){const b=el('button',text);b.type='button';b.onclick=fn;return b}

function render(){
  $('#tabs').replaceChildren(...Object.entries(TABS).map(([k,v])=>{
    const b=btn(v,()=>{tab=k;render()});b.setAttribute('aria-pressed',k===tab);return b;
  }));
  const q=$('#search').value.trim().toLowerCase();
  const shown=items
    .filter(i=>tab==='all'||(tab==='pin'?i.pin:i.type===tab))
    .filter(i=>(i.title+' '+i.body).toLowerCase().includes(q))
    .sort((a,b)=>b.pin-a.pin||b.time-a.time);
  $('#list').replaceChildren(...shown.map(card));
  if(!shown.length)$('#list').append(el('p',q?'لا توجد نتائج لهذا البحث.':'لا يوجد شيء هنا بعد. اضغط + للإضافة أو الصق من الحافظة.','empty'));
}
function card(i){
  const a=el('article','',(i.pin?'pinned ':'')+(i.done?'done':''));
  const head=el('div','','check');
  if(i.type==='task'){
    const c=el('input');c.type='checkbox';c.checked=i.done;c.setAttribute('aria-label','تمت المهمة');
    c.onchange=()=>{i.done=c.checked;save();render()};head.append(c);
  }
  const h=el('h3',i.title||TYPES[i.type]);h.dir='auto';head.append(h);
  const p=el('p',i.body);p.dir='auto';
  const row=el('div','','row');
  row.append(
    btn('نسخ',()=>navigator.clipboard.writeText(i.body).then(()=>toast('تم النسخ'),()=>toast('تعذّر النسخ'))),
    btn(i.pin?'إلغاء التثبيت':'تثبيت',()=>{i.pin=!i.pin;save();render()}),
    btn('تعديل',()=>open(i)),
    btn('حذف',()=>{
      items=items.filter(x=>x!==i);save();render();
      toast('تم الحذف',()=>{items.push(i);save();render()});
    })
  );
  a.append(head,p,el('small',TYPES[i.type]+'، '+new Date(i.time).toLocaleString('ar-DZ')),row);
  return a;
}
function open(i,text=''){
  editing=i;
  $('#heading').textContent=i?'تعديل العنصر':'عنصر جديد';
  $('#type').value=i?i.type:(TYPES[tab]?tab:'info');
  $('#title').value=i?i.title:'';
  $('#body').value=i?i.body:text;
  $('#editor').returnValue='';
  $('#editor').showModal();
}
function create(type,title,body){
  return {id:Date.now()+'-'+Math.random().toString(36).slice(2),type,title,body,pin:false,done:false,time:Date.now()};
}
$('#editor').onclose=()=>{
  const body=$('#body').value.trim();
  if($('#editor').returnValue!=='save'||!body)return;
  const data={type:$('#type').value,title:$('#title').value.trim(),body};
  if(editing)Object.assign(editing,data);else items.push(create(data.type,data.title,body));
  if(save())toast('تم الحفظ');
  render();
};
$('#add').onclick=()=>open(null);
$('#search').oninput=render;
$('#paste').onclick=async()=>{
  try{
    const text=(await navigator.clipboard.readText()).trim();
    if(!text)return toast('الحافظة فارغة');
    if(items.some(i=>i.body===text))return toast('هذا النص محفوظ من قبل');
    items.push(create('info','',text));if(save())toast('تم حفظ النص الملصق');render();
  }catch{open(null);toast('الصق النص يدويًا في خانة المحتوى')}
};
$('#export').onclick=()=>{
  const a=el('a');
  a.href=URL.createObjectURL(new Blob([JSON.stringify(items,null,2)],{type:'application/json'}));
  a.download='save-info-backup.json';a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),1000);
};
$('#import').onclick=()=>$('#file').click();
$('#file').onchange=async e=>{
  try{
    const data=JSON.parse(await e.target.files[0].text());
    const have=new Set(items.map(i=>i.id));
    const fresh=data.filter(i=>i&&typeof i.body==='string'&&!have.has(i.id)).map(i=>({
      ...create(TYPES[i.type]?i.type:'info',String(i.title||''),i.body),
      id:String(i.id),pin:!!i.pin,done:!!i.done,time:Number(i.time)||Date.now()
    }));
    items.push(...fresh);if(save())toast('تم استيراد العناصر: '+fresh.length);render();
  }catch{toast('الملف ليس نسخة احتياطية صالحة')}
  e.target.value='';
};
addEventListener('storage',e=>{if(e.key===KEY){items=JSON.parse(e.newValue)||[];render()}});
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});
render();
