export function createGumballApp({onOpen,onClose}){
  const page=document.getElementById('gumball-page'),frame=document.getElementById('gumball-frame');
  let opened=false,listOpen=false;
  function open(updateURL=true){
    if(updateURL){location.hash='#gumball';return;}
    if(opened)return;
    opened=true;
    if(!frame.src||frame.src==='about:blank')frame.src='gumball.html?embed=1&v=7';
    page.hidden=false;onOpen?.();
    tell({type:'gumball-selection-reset'});
  }
  async function close(updateURL=true){
    if(!opened)return true;
    opened=false;page.hidden=true;tell({type:'gumball-list',open:false});setChrome(false);
    if(updateURL)history.replaceState(null,'',location.pathname+location.search);
    onClose?.();return true;
  }
  const listBtn=document.getElementById('gumball-list');
  const gumballHeader=page.querySelector('.gumball-topbar');
  function tell(data){frame.contentWindow?.postMessage(data,location.origin);}
  function setChrome(open){
    listOpen=open;
    listBtn.hidden=open;
    if(gumballHeader)gumballHeader.style.display=open?'none':'';
  }
  document.getElementById('gumball-back').onclick=()=>close();
  listBtn.hidden=false;
  listBtn.onclick=()=>{
    if(listOpen)return;
    setChrome(true);
    tell({type:'gumball-list',open:true});
  };
  window.addEventListener('message',event=>{
    if(event.origin!==location.origin||event.source!==frame.contentWindow||event.data?.type!=='gumball-list-state')return;
    setChrome(!!event.data.open);
  });
  return {ready:Promise.resolve(),open,close,fit(){},isOpen:()=>opened,isReady:()=>true,isWorking:()=>false};
}
