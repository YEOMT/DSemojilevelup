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

export function sentenceDrop(rows,x,y,{cross=false,previous=null}={}){
  const nearest=rows.reduce((best,r)=>{
    const distance=Math.max(r.top-y,0,y-r.bottom);
    return best&&best.distance<=distance?best:{distance,row:r};
  },null);
  if(!nearest)return {mode:'INSERT',index:0};
  const {cards}=nearest.row;
  let pos=cards.length;
  for(const [i,c] of cards.entries()){
    const mid=(c.left+c.right)/2;
    // Keep the active boundary for minor pointer jitter. A swap only begins
    // inside the central band and only on the face, never in the row gutter.
    const margin=Math.min(5,(c.right-c.left)*.09);
    if(cross&&y>=c.top&&y<=c.bottom){
      const extra=previous?.mode==='SWAP'&&previous.targetCardId===c.id?margin:0;
      if(Math.abs(x-mid)<=(c.right-c.left)*.15+extra){
        return {mode:'SWAP',index:c.index,card:c.node,targetCardId:c.id};
      }
    }
    const bias=previous?.mode==='INSERT'?(previous.index===c.index?margin:previous.index===c.index+1?-margin:0):0;
    if(x<mid+bias){pos=i;break;}
  }
  const left=cards[pos-1],right=cards[pos];
  const after=!right||!!left&&x<=left.right;
  const anchor=after?left:right;
  return {mode:'INSERT',index:right?.index??left.index+1,card:anchor.node,targetCardId:anchor.id,after,left,right};
}
