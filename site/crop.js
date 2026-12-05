/* Non-destructive 16:9 cover framing. The original image remains available. */
function normalizeCoverCrop(value={}) {
 const bounded=(n,min,max,fallback)=>Number.isFinite(Number(n))?Math.min(max,Math.max(min,Number(n))):fallback;
 return {x:bounded(value?.x,0,100,50),y:bounded(value?.y,0,100,50),zoom:bounded(value?.zoom,1,3,1)};
}
function coverCropStyle(value){const c=normalizeCoverCrop(value);return `--crop-x:${c.x}%;--crop-y:${c.y}%;--crop-zoom:${c.zoom}`}
function newsCover(item){
 if(item.textOnly)return '';
 if(!item.img){const recruitment=item.coverKind==='recruitment';return `<div class="news-text-cover" role="img" aria-label="${recruitment?'加入我们':'研究资助'}"><span>${recruitment?'JOIN OUR LAB':'RESEARCH SUPPORT'}</span><strong>${recruitment?'加入我们':'研究资助'}</strong><span>DANNI LAB</span></div>`}
 return img(item.img,item.title,'news-cover').replace(' loading=',` style="${coverCropStyle(item.coverCrop)}" loading=`);
}
function createCoverCropEditor(parent,draft,onChange){
 const root=document.createElement('section');root.className='cover-crop-editor';
 root.innerHTML='<h3>新闻封面裁剪 · 16∶9</h3><p class="hint">拖动图片调整取景，或使用下方滑块调整位置和缩放。封面保留原图；首页点击图片可查看完整内容。保存并发布后生效。</p><div class="crop-stage"><img class="news-cover" alt="新闻封面裁剪预览" draggable="false"></div><p class="crop-error error" role="status"></p><div class="crop-sliders"></div>';
 const stage=root.querySelector('.crop-stage'),preview=stage.querySelector('img'),sliders=root.querySelector('.crop-sliders');
 let crop=normalizeCoverCrop(draft.coverCrop),drag=null;
 const inputs={};
 function draw(){preview.style.cssText=coverCropStyle(crop);for(const key of Object.keys(inputs)){inputs[key].value=crop[key];inputs[key].nextElementSibling.textContent=key==='zoom'?crop[key].toFixed(2)+'×':Math.round(crop[key])+'%'}}
 function changed(){draft.coverCrop={...crop};draw();onChange()}
 for(const [key,label,min,max,step] of [['x','水平位置',0,100,1],['y','垂直位置',0,100,1],['zoom','缩放',1,3,.01]]){
  const labelEl=document.createElement('label');labelEl.textContent=label;
  const input=document.createElement('input');input.type='range';input.min=min;input.max=max;input.step=step;input.setAttribute('aria-label','封面'+label);
  const output=document.createElement('output');input.oninput=()=>{crop[key]=Number(input.value);changed()};labelEl.append(input,output);inputs[key]=input;sliders.append(labelEl);
 }
 const reset=document.createElement('button');reset.type='button';reset.className='secondary';reset.textContent='重置为居中取景';reset.onclick=()=>{crop={x:50,y:50,zoom:1};changed()};root.append(reset);
 stage.addEventListener('pointerdown',e=>{if(e.button!==0||!preview.naturalWidth)return;const rect=stage.getBoundingClientRect();const scale=Math.max(rect.width/preview.naturalWidth,rect.height/preview.naturalHeight)*crop.zoom;drag={id:e.pointerId,x:e.clientX,y:e.clientY,crop:{...crop},overX:preview.naturalWidth*scale-rect.width,overY:preview.naturalHeight*scale-rect.height};stage.setPointerCapture(e.pointerId);stage.classList.add('dragging');e.preventDefault()});
 stage.addEventListener('pointermove',e=>{if(!drag||e.pointerId!==drag.id)return;crop=normalizeCoverCrop({...crop,x:drag.overX>1?drag.crop.x-(e.clientX-drag.x)*100/drag.overX:crop.x,y:drag.overY>1?drag.crop.y-(e.clientY-drag.y)*100/drag.overY:crop.y});changed()});
 const stop=()=>{drag=null;stage.classList.remove('dragging')};stage.addEventListener('pointerup',stop);stage.addEventListener('pointercancel',stop);stage.addEventListener('lostpointercapture',stop);
 preview.onerror=()=>{root.querySelector('.crop-error').textContent='图片暂时无法加载，请检查图片或重新上传。'};
 function setImage(src){root.hidden=!src;root.querySelector('.crop-error').textContent='';if(src)preview.src=src.startsWith('img/')?src:safeLink(src);else preview.removeAttribute('src');crop=normalizeCoverCrop(draft.coverCrop);draw()}
 parent.append(root);setImage(draft.img);return {setImage};
}
