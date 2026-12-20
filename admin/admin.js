'use strict'
const $=id=>document.getElementById(id),p={},fields=['name','email','telegram','ru','en'],files=new Map()
let editing=null,dir,dirty=false

function change(){dirty=true;$('save').disabled=false;$('status').textContent='Есть несохранённые изменения.'}
$('controls').oninput=change
window.onbeforeunload=e=>{if(dirty){e.preventDefault();e.returnValue=true}}
function reset(){editing=null;$('add').reset();$('cancel').hidden=false;$('formTitle').textContent='Новое видео';$('submit').textContent='Добавить в список';$('notice').textContent=''}
$('cancel').onclick=reset
function draw(){
 $('list').replaceChildren()
 p.items.forEach((item,i)=>{
 const row=document.createElement('article'),title=document.createElement('strong')
 const path=item.poster||(item.demo?item.src.replace('.mp4','.webp'):resolveMedia(item.src).poster)
 if(path){
 const img=document.createElement('img')
 img.alt=''
 const temp=files.get(path)
 img.src=temp?URL.createObjectURL(temp):new URL(path,siteURL).href+(path.startsWith('media/')?'?preview=2':'')
 if(temp)img.onload=()=>URL.revokeObjectURL(img.src)
 img.onerror=()=>img.remove();row.append(img)
 }
 title.textContent=(i+1)+'. '+item.title+(item.demo?' · DEMO':'');row.append(title,document.createElement('br'))
 function button(label,fn,disabled=false){const b=document.createElement('button');b.textContent=label;b.onclick=fn;b.disabled=disabled;row.append(b)}
 function move(j){p.items.splice(i,1);p.items.splice(j,0,item);change();draw()}
 button('↑',()=>move(i-1),!i);button('↓',()=>move(i+1),i===p.items.length-1)
 if(!item.demo)button('Изменить',()=>{reset();editing=item;$('title').value=item.title;$('tag').value=item.tag||'';$('url').value=item.src;$('cancel').hidden=false;$('formTitle').textContent='Изменить видео';$('submit').textContent='Применить';$('title').focus()})
 button('Убрать',()=>{if(!confirm('Убрать «'+item.title+'» из списка?'))return;if(editing===item)reset();p.items.splice(i,1);change();draw()})
 $('list').append(row)
 })
}
function local(file,re){
 if(!file.size||!re.test(file.name))throw Error('Проверьте формат файла.')
 if(file.size>95*1024*1024)throw Error('Для такого большого файла используйте YouTube или Vimeo.')
 const name='media/'+crypto.randomUUID()+'.'+file.name.split('.').pop().toLowerCase()
 files.set(name,file);return name
}
async function thumbnail(f){
 const url=URL.createObjectURL(f),v=document.createElement('video')
 let timer
 try{
 v.muted=true;v.playsInline=true;v.preload="auto"
 await new Promise((resolve,reject)=>{
 timer=setTimeout(reject,8000)
 v.onerror=reject;v.onloadeddata=()=>v.currentTime=v.duration*.3
 v.onseeked=resolve;v.src=url
 })
 const c=document.createElement('canvas'),scale=Math.min(1,850/Math.max(v.videoWidth,v.videoHeight))
 c.width=v.videoWidth*scale;c.height=v.videoHeight*scale
 const ctx=c.getContext('2d')
 ctx.drawImage(v,0,0,c.width,c.height)
 const pixels=ctx.getImageData(0,0,c.width,c.height).data
 if(!pixels.some((val,i)=>i%4!==3&&val>30))return
 const blob=await new Promise(r=>c.toBlob(r,'image/webp',.82))
 if(blob)return local(new File([blob],blob.type==='image/webp'?'preview.webp':'preview.png',{type:blob.type}),/\.(webp|png)$/)
 }catch{}finally{clearTimeout(timer);URL.revokeObjectURL(url)}
}
$('add').onsubmit=async e=>{
 e.preventDefault()
 try{
 const f=$('file').files[0],img=$('poster').files[0],src=f?local(f,/\.(mp4|webm)$/i):$('url').value.trim()
 if(src.startsWith('media/')&&!files.has(src)&&!existing.has(src))throw Error('Выберите файл на устройстве.')
 resolveMedia(src)
 const item={title:$('title').value.trim(),tag:$('tag').value.trim(),src,poster:img?local(img,/\.(jpe?g|webp|png)$/i):(src===editing?.src?editing.poster:undefined)}
 if(!item.title)throw Error('Введите название.')
 if(f&&!img){
 $('controls').disabled=true;$('save').disabled=true;
 $('submit').disabled=true;$('notice').textContent='Создаю превью…'
 try{item.poster=await thumbnail(f)}finally{$('submit').disabled=false;$('controls').disabled=false;$('save').disabled=false}
 }
 if(editing)Object.assign(editing,item)
 else{p.items=p.items.filter(x=>!x.demo);p.items.push(item)}
 reset();draw();change();$('notice').textContent=f&&!item.poster?'Не удалось создать превью. Нажмите «Изменить» и выберите обложку вручную.':'Список обновлён. Нажмите «Опубликовать», чтобы обновить сайт.'
 }catch(err){$('notice').textContent=err.message}
}
const siteURL='https://rkateev.github.io/portfolio/',mac=location.hostname==='127.0.0.1'
const root=mac?'/api':'https://api.github.com/repos/rkateev/portfolio'
let key='',head='',existing=new Set(),busy=false
if(self!==top)throw Error('Open in new tab')
async function api(path,body,method=body?'POST':'GET'){
 const response=await fetch(root+path,{method,cache:'no-store',redirect:'error',credentials:'omit',
 headers:{Authorization:'Bearer '+key,Accept:'application/vnd.github+json',...(body?{'Content-Type':'application/json'}:{})},
 body:body?JSON.stringify(body):undefined})
 if(!response.ok)throw Error(({401:'Проверьте ключ доступа.',403:'Недостаточно прав или превышен лимит GitHub. Проверьте Contents → Read and write.',404:'Нет доступа к портфолио.',409:'Конфликт версий. Обновите страницу.',422:'GitHub отклонил изменения. Проверьте, не обновился ли сайт в другой вкладке.'})[response.status]||'Ошибка связи с GitHub ('+response.status+'). Повторите попытку.')
 return response.json()
}
async function current(){return (await api('/git/ref/heads/main')).object.sha}
async function login(){
 $('error').textContent='Загружаю портфолио…'
 try{
 if(!mac){
 const r=await fetch('https://api.github.com/user',{headers:{Authorization:'Bearer '+key},redirect:'error',cache:'no-store'})
 if(!r.ok||(await r.json()).login!=='rkateev')throw Error('Нужен действующий ключ владельца портфолио.')
 }
 head=await current()
 const file=await api('/contents/data.js?ref='+head)
 const text=new TextDecoder().decode(Uint8Array.from(atob(file.content),x=>x.charCodeAt(0)))
 Object.assign(p,JSON.parse(text.replace(/^window\.portfolio\s*=\s*/,'').trim().replace(/;$/,'')))
 pOriginal=new Set(p.items.flatMap(i=>[i.src,i.poster]))
 fields.forEach(k=>$(k).value=p[k]||'')
 const tree=await api('/git/trees/'+head+'?recursive=1')
 if(tree.truncated)throw Error('Не удалось загрузить полный список файлов.')
 existing=new Set(tree.tree.map(f=>f.path))
 draw();$('state').textContent='rkateev / portfolio   ·   '+(mac?'Вход с Mac':'Вход по ключу')
 $('auth').hidden=true;$('panel').hidden=$('exit').hidden=false
 $('status').textContent='Загружена актуальная версия'
 }catch(e){key='';$('error').textContent=e.message+(mac?' Закройте окно и запустите «Портфолио.command» заново.':'')}
}
$('login').onsubmit=e=>{
 e.preventDefault();key=$('key').value.trim();$('key').value=''
 if(!key.startsWith('github_pat_')){$('error').textContent='Используйте fine-grained token только для portfolio.';key='';return}
 login()
}
$('exit').onclick=()=>{
 if(busy||dirty&&!confirm('Выйти без сохранения изменений?'))return
 dirty=false;key='';location.replace(mac?siteURL:location.pathname)
}
function base64(file){
 return new Promise((res,rej)=>{const reader=new FileReader()
 reader.onerror=()=>rej(Error('Не удалось прочитать файл. Выберите его ещё раз.'))
 reader.onload=()=>res(reader.result.split(',')[1]);reader.readAsDataURL(file)})
}
$('save').onclick=async()=>{
 if(busy)return
 try{
 if(editing||['title','url','tag','file','poster'].some(id=>$(id).value))throw Error('Сначала нажмите «Добавить в список» или «Применить».')
 if(!$('email').reportValidity())throw Error('Проверьте почту.')
 fields.forEach(k=>p[k]=$(k).value.trim())
 p.telegram=p.telegram.replace(/^(https?:\/\/)?t\.me\//,'').replace(/^@/,'')
 if(p.telegram&&!/^[a-zA-Z0-9_]+$/.test(p.telegram))throw Error('Проверьте имя пользователя Telegram.')
 const paths=new Set(p.items.flatMap(i=>[i.src,i.poster]).filter(x=>x?.startsWith('media/')))
 for(const path of paths)if(!existing.has(path)&&!files.has(path))throw Error('Отсутствует файл '+path)
 if(!confirm('Опубликовать профиль и работы для всех посетителей? Работ в списке — '+p.items.length+'.'))return
 busy=true;$('save').disabled=$('controls').disabled=$('exit').disabled=true
 const status=t=>$('status').textContent=t
 status('Проверяю версию…')
 if(await current()!==head)throw Error('Сайт изменился с момента входа. Скопируйте свои правки и обновите страницу.')
 const base=await api('/git/commits/'+head)
 const tree=[],newPaths=[...paths].filter(path=>files.has(path))
 for(const [i,path] of newPaths.entries()){
 const file=files.get(path)
 status('Загрузка '+(i+1)+' из '+newPaths.length+' · '+(file.size/1048576).toFixed(1)+' МиБ')
 const blob=await api('/git/blobs',{encoding:'base64',content:await base64(file)})
 tree.push({path,mode:'100644',type:'blob',sha:blob.sha})
 }
 for(const path of existing)if(/^media\/[a-f0-9-]{36}\.(mp4|webm|webp|jpe?g|png)$/.test(path)&&!paths.has(path)&&pOriginal.has(path))tree.push({path,mode:'100644',type:'blob',sha:null})
 tree.push({path:'data.js',mode:'100644',type:'blob',content:'window.portfolio='+JSON.stringify(p,null,2)+';\n'})
 status('Сохраняю изменения…')
 const next=await api('/git/trees',{base_tree:base.tree.sha,tree})
 if(next.sha===base.tree.sha){dirty=false;status('На сайте уже эта версия.');return}
 const commit=await api('/git/commits',{message:'Update portfolio from editor',tree:next.sha,parents:[head]})
 await api('/git/refs/heads/main',{sha:commit.sha,force:false},'PATCH')
 head=commit.sha;dirty=false;files.clear();pOriginal=new Set(paths)
 for(const entry of tree)if(entry.sha===null)existing.delete(entry.path);else existing.add(entry.path)
 $('site').href=siteURL+'?v='+head.slice(0,8)
 status('Сохранено. Жду обновления сайта…')
 checkPublished(head,tree[tree.length-1].content)
 }catch(e){$('status').textContent=e.message}
 finally{busy=false;$('controls').disabled=$('exit').disabled=false;$('save').disabled=!dirty}
}
let pOriginal=new Set()
if(mac){
 key=location.hash.slice(1);history.replaceState(null,'',location.pathname)
 $('login').hidden=true;login()
}

async function checkPublished(version,expected){
 for(let n=0;n<18;n++){
  await new Promise(r=>setTimeout(r,10000))
  if(version!==head||dirty||busy)return
  try{
   const r=await fetch(siteURL+'data.js?check='+Date.now(),{cache:'no-store',credentials:'omit'})
   if(r.ok&&(await r.text()).trim()===expected.trim()){
    if(version===head&&!dirty&&!busy)$('status').textContent='Опубликовано. Нажмите «Открыть сайт» для просмотра.'
    return
   }
  }catch{}
 }
 if(version===head&&!dirty&&!busy)$('status').textContent='Сохранено. Публикация пока не подтверждена. Проверьте сайт через несколько минут.'
}
