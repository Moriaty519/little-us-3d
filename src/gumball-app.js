export function createGumballApp({onOpen,onClose}){
  const page=document.getElementById('gumball-page'),frame=document.getElementById('gumball-frame');
  let opened=false;
  function open(updateURL=true){
    if(updateURL){location.hash='#gumball';return;}
    if(opened)return;
    opened=true;
    if(!frame.src||frame.src==='about:blank')frame.src='gumball.html?embed=1&v=2';
    page.hidden=false;onOpen?.();
  }
  async function close(updateURL=true){
    if(!opened)return true;
    opened=false;page.hidden=true;tell({type:'gumball-list',open:false});setChrome(false);
    if(updateURL)history.replaceState(null,'',location.pathname+location.search);
    onClose?.();return true;
  }
  const resetBtn=document.getElementById('gumball-reset'),listBtn=document.getElementById('gumball-list');
  let listOpen=false;
  function tell(data){frame.contentWindow?.postMessage(data,location.origin);}
  function setChrome(open,root=true){
    listOpen=open;resetBtn.hidden=!open||!root;
    listBtn.textContent=open?'关闭':'内容清单';
    listBtn.setAttribute('aria-label',open?'关闭清单':'内容清单');
  }
  document.getElementById('gumball-back').onclick=()=>close();
  listBtn.onclick=()=>{const open=!listOpen;setChrome(open,true);tell({type:'gumball-list',open});};
  resetBtn.onclick=()=>tell({type:'gumball-reset'});
  window.addEventListener('message',event=>{
    if(event.origin!==location.origin||event.source!==frame.contentWindow||event.data?.type!=='gumball-list-state')return;
    setChrome(!!event.data.open,event.data.root!==false);
  });
  return {ready:Promise.resolve(),open,close,fit(){},isOpen:()=>opened,isReady:()=>true,isWorking:()=>false};
}
