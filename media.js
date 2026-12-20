function resolveMedia(src){
 if(/^media\/[\w.-]+\.(mp4|webm)$/i.test(src))return {type:'Video'}
 let u
 try{u=new URL(src)}catch{}
 if(!u||u.protocol!=='https:')throw Error('Вставьте ссылку https:// или выберите видеофайл.')
 const host=u.hostname.replace(/^(www|m)\./,''),path=u.pathname.split('/')
 const id=host==='youtu.be'?path[1]:host==='youtube.com'?(u.searchParams.get('v')||(['embed','shorts','live'].includes(path[1])&&path[2])):''
 if(id&&/^[\w-]{11}$/.test(id))return {type:'YouTube',embed:'https://www.youtube-nocookie.com/embed/'+id+'?autoplay=1',poster:'https://i.ytimg.com/vi/'+id+'/hqdefault.jpg'}
 if(['vimeo.com','player.vimeo.com'].includes(host)){
 const n=path[1]==='video'?2:1,h=u.searchParams.get('h')||path[n+1]
 if(/^\d+$/.test(path[n]))return {type:'Vimeo',embed:'https://player.vimeo.com/video/'+path[n]+'?autoplay=1'+(h?'&h='+encodeURIComponent(h):'')}
 }
 if(/\.(mp4|webm)$/i.test(u.pathname))return {type:'Video'}
 throw Error('Нужна ссылка на видео YouTube, Vimeo или напрямую на MP4/WebM.')
}
