/** One immutable layout per gesture. Coordinates are in scroll-content space,
 * so opening a preview cannot move its hit targets or reorder a second time. */
export function dropRows(items, movingId) {
  const rows=[];
  let index=0;
  for(const item of items){
    if(item.id===movingId)continue;
    const {top,bottom}=item, last=rows.at(-1);
    if(!last || top >= last.bottom)rows.push({top,bottom,cards:[]});
    const row=rows.at(-1);
    row.bottom=Math.max(row.bottom,bottom);
    row.cards.push({...item,index:index++});
  }
  return rows;
}

// Insertion is the default, including quick drops on the face. Only the
// gesture owner can arm a swap, after keeping its pointer on the same copy.
export function sentenceDrop(rows,x,y,{cross=false,previous=null,touch=false,armedId=null}={}){
  if(!rows.length)return {mode:'INSERT',index:0};
  let ri=0;
  const buffer=touch?6:3;
  while(ri+1<rows.length){
    const mid=(rows[ri].bottom+rows[ri+1].top)/2;
    const bias=previous?.row===ri?buffer:previous?.row===ri+1?-buffer:0;
    if(y<=mid+bias)break;
    ri++;
  }
  const {cards}=rows[ri];
  let pos=cards.length,hover;
  for(const [i,c] of cards.entries()){
    const mid=(c.left+c.right)/2,w=c.right-c.left,h=c.bottom-c.top;
    if(cross&&Math.abs(x-mid)<=w*.12&&Math.abs(y-(c.top+c.bottom)/2)<=h*.30){
      if(armedId===c.id)return {mode:'SWAP',index:c.index,card:c.node,targetCardId:c.id,row:ri,hover:c};
      hover=c;
    }
    const margin=Math.min(touch?12:6,w*(touch?.18:.1));
    const bias=previous?.mode==='INSERT'?(previous.index===c.index?margin:previous.index===c.index+1?-margin:0):0;
    if(x<mid+bias){pos=i;break;}
  }
  const left=cards[pos-1],right=cards[pos];
  const after=!right||!!left&&x<=left.right;
  const anchor=after?left:right;
  return {mode:'INSERT',index:right?.index??left.index+1,card:anchor.node,targetCardId:anchor.id,after,left,right,row:ri,hover};
}
