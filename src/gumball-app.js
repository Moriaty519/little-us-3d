export function createGumballApp({onOpen,onClose}){
  const page=document.getElementById('gumball-page'),frame=document.getElementById('gumball-frame');
  let opened=false,listOpen=false,viewerOpen=false;
  function open(updateURL=true){
    if(updateURL){location.hash='#gumball';return;}
    if(opened)return;
    opened=true;
    if(!frame.src||frame.src==='about:blank')frame.src='gumball.html?embed=1&v=19';
    page.hidden=false;onOpen?.();
    tell({type:'gumball-selection-reset'});
  }
  async function close(updateURL=true){
    if(!opened)return true;
    opened=false;page.hidden=true;viewerOpen=false;tell({type:'gumball-list',open:false});setChrome(false);
    if(updateURL)history.replaceState(null,'',location.pathname+location.search);
    onClose?.();return true;
  }
  const listBtn=document.getElementById('gumball-list');
  const gumballHeader=page.querySelector('.gumball-topbar');
  function tell(data){frame.contentWindow?.postMessage(data,location.origin);}
  function applyChrome(){
    const hide=listOpen||viewerOpen;
    listBtn.hidden=hide;
    if(gumballHeader)gumballHeader.style.display=hide?'none':'';
  }
  function setChrome(open){listOpen=open;applyChrome();}
  document.getElementById('gumball-back').onclick=()=>close();
  listBtn.hidden=false;
  listBtn.onclick=()=>{
    if(listOpen)return;
    setChrome(true);
    tell({type:'gumball-list',open:true});
  };
  window.addEventListener('message',event=>{
    if(event.origin!==location.origin||event.source!==frame.contentWindow)return;
    if(event.data?.type==='gumball-list-state'){setChrome(!!event.data.open);return;}
    if(event.data?.type==='gumball-viewer-state'){viewerOpen=!!event.data.open;applyChrome();}
  });
  return {ready:Promise.resolve(),open,close,fit(){},isOpen:()=>opened,isReady:()=>true,isWorking:()=>false};
}
