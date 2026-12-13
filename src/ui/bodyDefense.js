// Coordinates are fractions of each actual PNG, including its transparent margin.
// Only the monster renderer chooses the visible pose and maps it onto the stage.
const svg=(name,attrs={},...children)=>{
 const node=document.createElementNS('http://www.w3.org/2000/svg',name);
 for(const [k,v] of Object.entries(attrs))node.setAttribute(k,v);
 node.append(...children);
 return node;
};
const path=(d,attrs)=>svg('path',{d,...attrs});
function shield(){
 const shape='M 50 27 Q 70 27 81 21 L 81 43 Q 81 76 50 94 Q 19 76 19 43 L 19 21 Q 30 27 50 27 Z';
 const panel=svg('g',{fill:'none',stroke:'#72f6e2','stroke-linejoin':'round','stroke-width':.85},
   path(shape,{fill:'#16caba','fill-opacity':.19,'stroke-opacity':.65}),
   path('M22 25 Q50 35 78 25 V44 Q78 74 50 90 Q22 74 22 44 Z',{stroke:'#c9ffec','stroke-opacity':.53,'stroke-width':.4}));
 for(const dir of [-1,1]){
   panel.append(svg('g',{transform:'translate(50 0) scale('+dir+' 1)','stroke-opacity':.57},
     path('M19 74 V42 Q19 35 8 31 V81 M14 78 V44 Q14 40 8 37 M27 53 V35 L23 33 V66 M1.1 30 V89',{class:'guard-gate'}),
     path('M3 47 V88 M1 58 V49 M1 41 V29',{class:'guard-joint',stroke:'#dbfff1','stroke-width':.8})));
 }
 panel.append(path('M50 40 L55 47 50 54 45 47 Z',{fill:'#096e6e','fill-opacity':.76,stroke:'#ebdd98'}),
   path('M50 43 L52.5 47 50 51 47.5 47 Z',{fill:'#b5ffe6','fill-opacity':.82,stroke:'none'}));
 return panel;
}
function scales(hit){
 // Independent patches on the wings, flank, chest and forelegs leave the eyes and muzzle clear.
 const group=svg('g',{fill:'#4c0613','fill-opacity':.2,stroke:'#450e18','stroke-opacity':.39,'stroke-width':.42});
 const patches=hit?[[49,16,5,6],[69,24,3,4],[27,48,6,5],[17,61,5,4],[7,73,3,3],[37,70,3,4],[60,59,3,4]]:
   [[48,19,5,6],[69,28,3,4],[27,53,6,4],[18,65,5,3],[8,74,3,3],[39,71,3,4],[63,59,3,4]];
 for(const [x,y,cols,rows] of patches){
   const plates=[],lips=[];
   for(let row=0;row<rows;row++)for(let col=0;col<cols;col++){
     const cx=x+col*6.5+(row%2)*3.25,cy=y+row*5.2;
     plates.push('M'+cx+' '+cy+'l-3.25 1.6v3l3.25 2.5 3.25-2.5v-3Z');
     lips.push('M'+(cx-2.9)+' '+(cy+4.75)+'l2.9 2.25 2.9-2.25');
   }
   group.append(path(plates.join(' ')),path(lips.join(' '),{fill:'none',stroke:'#ff8a34','stroke-opacity':.62,'stroke-width':.52}));
 }
 group.append(path('M26 60l3 2 3-2 M29 65l3 2 3-2 M34 60l3 2 3-2',{class:'ember-tips',fill:'none',stroke:'#ffb048'}),
   path('M28 60l9-4-1-4 14-5 3-8 10-3 6-9 M28 60l6 7-2 3 6 10 M28 60l-8 5-6-1-5 7',{class:'ember-cracks',pathLength:1,fill:'none',stroke:'#ffd184','stroke-opacity':1,'stroke-width':.9,opacity:0}));
 return group;
}

export function createBodyDefense(reaction,key,animate){
 const dragon=key==='ember_scale';
 const layer=document.createElement('div');
 layer.className='boss-mantle '+(dragon?'ember-mantle':'gate-mantle');
 layer.setAttribute('aria-hidden','true');
 for(const pose of ['idle','hit']){
   const art=dragon?scales(pose==='hit'):shield();
   if(!dragon)art.setAttribute('transform',pose==='hit'?'translate(2 2) rotate(-6 50 57) scale(.99 .96)':'translate(4 0)');
   layer.append(svg('svg',{'data-pose':pose,viewBox:'0 0 100 100',preserveAspectRatio:'none'},art));
 }
 return {
  paint(active){
    if(!active)layer.remove();
    else if(!layer.parentNode)reaction.append(layer);
  },
  impact(r,release){
    if(!layer.isConnected)return;
    if(!release){
      if(dragon?r.actualHpLoss>0:r.preventedDamage>0&&r.enemyHpAfter===1){
        for(const edge of layer.querySelectorAll(dragon?'.ember-tips':'.guard-joint'))
          animate(edge,[{strokeOpacity:1,strokeWidth:1.8,filter:'brightness(1.55)'},{strokeWidth:.5,filter:'none'}],135);
      }
      return;
    }
    // Temporary copies are cancelled together with the small object on skip or resize.
    for(const side of dragon?[0]:[-1,1]){
      const copy=layer.cloneNode(true);
      copy.classList.add('mantle-release');
      layer.after(copy);
      if(dragon){
        for(const crack of copy.querySelectorAll('.ember-cracks'))
          animate(crack,[{opacity:1,strokeDasharray:'1',strokeDashoffset:1},{opacity:1,strokeDashoffset:0},{opacity:0}],190);
        for(const art of copy.children)animate(art,[{translate:'0 0'},{translate:'0 0',offset:.32},{translate:'0 13%'}],290);
        animate(copy,[{opacity:1},{opacity:1,offset:.42},{opacity:0}],290,0,true);
      }else{
        copy.style.clipPath=side<0?'inset(0 46% 0 0)':'inset(0 0 0 54%)';
        animate(copy,[{opacity:1},{translate:side*3+'% 0',opacity:.92},{translate:side*15+'% 1%',opacity:0}],290,0,true);
      }
    }
  },
  cleanup(){layer.remove();}
 };
}
