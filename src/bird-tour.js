export const BIRD_TOUR_STOPS=[
  {id:'bird',name:'小木屋',text:'这里是 Lumi 的小木屋，记着 Lumi 从小到大的变化。欢迎随时来找 Lumi 玩～'},
  {id:'photos',name:'照片墙',text:'照片墙上挂着一些美丽的照片，旁边这本绿色手帐，记着我们日常的点点滴滴。'},
  {id:'studio',name:'录音台',text:'录音台里的视频，能听到我们一起录过的歌。'},
  {id:'screen',name:'投影',text:'这块幕布上放映着许多大合照，都是我们的好朋友！'},
  {id:'map',name:'地图',text:'地图上标着我们一起去过的每一座城市，点开城市，就能看到那时的回忆哦～'}
];
const HOME_STOP={title:'回到小木屋',text:'导览结束啦。这间小屋虽然不大，却还有很多小彩蛋等着你来探索～'};
const ENTER_LABELS={bird:'看看 Lumi',photos:'进入相册',studio:'进入录音台',screen:'进入投影',map:'进入足迹'};
const ENTER_ARIA={bird:'打开 Lumi 的成长照片',photos:'进入相册',studio:'进入录音台',screen:'进入投影',map:'进入足迹地图'};

export function createBirdTour({room,home,onEnter}){
  const get=id=>document.getElementById(id),cue=get('bird-tour-cue'),panel=get('bird-tour-panel'),hit=get('bird-tour-hit'),hitLabel=hit?.querySelector('.bird-tour-hit-label'),hitSvg=hit?.querySelector('.bird-tour-hit-outline'),hitLine=hit?.querySelector('.bird-tour-hit-line'),hitShine=hit?.querySelector('.bird-tour-hit-shine'),hitHalo=hit?.querySelector('.bird-tour-hit-halo');
  const title=get('bird-tour-title'),copy=get('bird-tour-copy'),progress=get('bird-tour-progress'),next=get('bird-tour-next'),prev=get('bird-tour-prev'),skip=get('bird-tour-skip'),startBtn=get('bird-tour-start'),exploreBtn=get('bird-tour-explore');
  let state='hidden',index=-1,frame=0,token=0,previousFocus=null,direction=1,hitOutline=null;
  function highlight(id){document.querySelectorAll('[data-object]').forEach(el=>el.classList.toggle('tour-target',el.dataset.object===id));}
  function hideHit(){hitOutline=null;if(hit)hit.hidden=true;}
  function insideOutline(x,y){
    if(!hitOutline||hitOutline.length<3)return true;
    let inside=false;
    for(let i=0,j=hitOutline.length-1;i<hitOutline.length;j=i++){
      const a=hitOutline[i],b=hitOutline[j];
      if(((a.y>y)!==(b.y>y))&&(x<(b.x-a.x)*(y-a.y)/(b.y-a.y)+a.x))inside=!inside;
    }
    return inside;
  }
  function layout(){
    frame=0;if(state==='hidden'||home.hidden){hideHit();return;}
    if(state==='flying'){hideHit();frame=requestAnimationFrame(layout);return;}
    const w=home.clientWidth,h=home.clientHeight,stop=BIRD_TOUR_STOPS[index];
    const a=room.birdTourAnchor(state==='stop'?stop?.id:null,w,h);if(!a){hideHit();return;}
    const x=Math.max(22,Math.min(w-22,a.bird.x)),y=Math.max(90,Math.min(h-100,a.bird.y));
    if(state==='cue'){
      hideHit();
      const cw=cue.offsetWidth,ch=cue.offsetHeight;cue.style.left=Math.max(12,Math.min(w-cw-12,x-cw/2))+'px';cue.style.top=Math.max(95,y-ch-18)+'px';cue.style.visibility='visible';
    }else{
      const pw=panel.offsetWidth,ph=panel.offsetHeight;
      let px,py;
      if(w<=700){px=(w-pw)/2;py=h-ph-90;}
      else{
        const right=Math.max(x+45,(a.target?.right??x)+32),left=Math.min(x-45,(a.target?.left??x)-32)-pw;
        px=right+pw<=w-28?right:left>=28?left:Math.max(28,Math.min(w-pw-28,x+45));
        py=Math.max(100,Math.min(h-ph-96,y-ph/2));
      }
      panel.style.left=px+'px';panel.style.top=py+'px';panel.style.visibility='visible';
      if(a.target){
        const raw=a.outline?.length>=3?a.outline:[{x:a.target.left,y:a.target.top},{x:a.target.right,y:a.target.top},{x:a.target.right,y:a.target.bottom},{x:a.target.left,y:a.target.bottom}];
        const xs=raw.map(p=>p.x),ys=raw.map(p=>p.y);
        const left=Math.max(0,Math.min(...xs)-2),top=Math.max(0,Math.min(...ys)-2);
        const right=Math.min(w,Math.max(...xs)+2),bottom=Math.min(h,Math.max(...ys)+2);
        if(right-left>=24&&bottom-top>=24){
          const width=right-left,height=bottom-top;
          hit.style.left=left+'px';hit.style.top=top+'px';hit.style.width=width+'px';hit.style.height=height+'px';
          hitSvg.setAttribute('viewBox',`0 0 ${width} ${height}`);
          const points=raw.map(p=>`${(p.x-left).toFixed(1)},${(p.y-top).toFixed(1)}`).join(' ');
          hitLine.setAttribute('points',points);hitShine.setAttribute('points',points);hitHalo.setAttribute('points',points);
          hitOutline=raw;hit.style.visibility='visible';hit.hidden=false;
        }else hideHit();
      }else hideHit();
    }
    frame=requestAnimationFrame(layout);
  }
  function animateLayout(){if(!frame)frame=requestAnimationFrame(layout);}
  function setNextLabel(label){next.textContent=label;next.setAttribute('aria-label',label);}
  function showCue(){if(state!=='hidden'||!room||home.hidden)return;state='cue';cue.style.visibility='hidden';cue.hidden=false;home.classList.add('bird-tour-visible');room.birdTourCue(true);animateLayout();}
  function dismissCue(){
    if(state!=='cue')return;
    ++token;state='hidden';index=-1;cancelAnimationFrame(frame);frame=0;
    cue.hidden=true;hideHit();home.classList.remove('bird-tour-visible');highlight(null);room?.birdTourCue(false);
    get('opening-replay')?.focus({preventScroll:true});
  }
  function cancel({focus=false}={}){
    ++token;state='hidden';index=-1;cancelAnimationFrame(frame);frame=0;
    cue.hidden=true;panel.hidden=true;hit.hidden=true;skip.hidden=true;home.classList.remove('bird-tour-visible','bird-tour-open');highlight(null);setNextLabel('下一步');
    room?.endBirdTour();room?.birdTourCue(false);
    if(focus&&previousFocus?.isConnected&&!previousFocus.closest('[hidden]'))previousFocus.focus({preventScroll:true});
  }
  function travel(destination,{skipTour=false}={}){
    const current=++token;state='flying';panel.dataset.state=state;panel.hidden=true;hideHit();highlight(null);next.disabled=true;prev.disabled=true;
    if(skipTour){skip.hidden=true;get('opening-replay')?.focus({preventScroll:true});}else skip.focus({preventScroll:true});
    const started=room.flyBirdTour(destination,()=>{
      if(current!==token)return;
      if(skipTour){cancel({focus:true});return;}
      if(panel.hidden)panel.style.visibility='hidden';
      panel.hidden=false;next.disabled=false;
      if(destination==='home'){
        state='done';panel.dataset.state=state;title.textContent=HOME_STOP.title;copy.textContent=HOME_STOP.text;progress.textContent=`${BIRD_TOUR_STOPS.length+1} / ${BIRD_TOUR_STOPS.length+1}`;prev.disabled=false;setNextLabel('完成');
      }else{
        state='stop';panel.dataset.state=state;const stop=BIRD_TOUR_STOPS[index];
        title.textContent=stop.name;copy.textContent=stop.text;progress.textContent=`${index+1} / ${BIRD_TOUR_STOPS.length}`;
        if(hitLabel)hitLabel.textContent=ENTER_LABELS[stop.id]||'进入';
        hit.setAttribute('aria-label',ENTER_ARIA[stop.id]||`进入${stop.name}`);
        prev.disabled=index===0;highlight(stop.id);setNextLabel(index===BIRD_TOUR_STOPS.length-1?'回到小木屋':'下一步');
      }
      (direction<0&&!prev.disabled?prev:next).focus({preventScroll:true});
    },skipTour);
    if(!started)cancel();
  }
  function start(){
    if(!['cue','hidden'].includes(state)||home.hidden||home.inert||!room)return false;
    if(!room.beginBirdTour())return false;
    previousFocus=get('opening-replay');room.birdTourCue(false);setNextLabel('下一步');
    cue.hidden=true;skip.hidden=false;home.classList.add('bird-tour-open','bird-tour-visible');index=0;direction=1;travel(BIRD_TOUR_STOPS[index].id);animateLayout();return true;
  }
  next.onclick=()=>{if(state==='done'){cancel({focus:true});return;}if(state!=='stop')return;direction=1;index++;travel(index===BIRD_TOUR_STOPS.length?'home':BIRD_TOUR_STOPS[index].id);};
  hit.onclick=event=>{if(state!=='stop')return;if(event.detail!==0&&!hitLabel?.contains(event.target)&&!insideOutline(event.clientX,event.clientY))return;const stop=BIRD_TOUR_STOPS[index];if(stop)onEnter?.(stop.id);};
  prev.onclick=()=>{if(!['stop','done'].includes(state)||index<=0)return;direction=-1;index--;travel(BIRD_TOUR_STOPS[index].id);};
  startBtn.onclick=start;exploreBtn.onclick=dismissCue;skip.onclick=()=>{if(state==='done'||state==='cue'||state==='hidden'){cancel({focus:true});return;}if(state==='stop'||state==='flying')travel('home',{skipTour:true});};
  document.addEventListener('keydown',event=>{if(state==='hidden'||home.hidden||home.inert||document.querySelector('dialog[open]'))return;if(event.key==='Escape'){event.preventDefault();cancel({focus:true});}});
  return {start,showCue,cancel,dismissCue,isActive:()=>['flying','stop','done'].includes(state),getState:()=>({state,index,id:BIRD_TOUR_STOPS[index]?.id})};
}
