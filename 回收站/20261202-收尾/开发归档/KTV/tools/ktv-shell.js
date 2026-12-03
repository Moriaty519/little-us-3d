const root=document.getElementById('room');
const view=createKtvScene(root,id=>{
  if(id==='screen')view.setScreenView(!view.screenViewActive());
  if(id==='guitar')view.pluck();
});
view.setActive(true);
view.entranceProgress(1);
