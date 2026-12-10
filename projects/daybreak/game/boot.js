// Classic scripts also work when launched offline from an extracted Windows archive.
(() => {
  const requested=new URLSearchParams(location.search).get('chapter');
  let last;
  try {last=JSON.parse(localStorage.getItem('daybreak-stories-progress'))?.last;}catch{}
  const chapter=window.daybreakChapter=[requested,last].find(key=>['rail','palace','school'].includes(key))||'rail';
  const scenes=chapter==='palace'?['palace-materials','palace']:chapter==='school'?['school-art','school']:['world','props','rail-annex','rail-photo'];
  for(const name of [...scenes,'sound-assets','sound','camera-finish','field-notes','main']){
    const tag=document.createElement('script');tag.async=false;tag.src=name+'.js';
    tag.onerror=()=>{const info=document.getElementById('systemNotice');info.hidden=false;info.textContent='载入 '+name+'.js 失败，请完整解压游戏后重新打开。';};
    document.head.appendChild(tag);
  }
})();
