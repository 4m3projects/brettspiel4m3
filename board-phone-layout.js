(()=>{
'use strict';
const media=matchMedia('(max-width:599px), (orientation:landscape) and (max-width:1050px) and (max-height:499px)');
globalThis.BoardPhoneLayout={media,create(play,board,tray,onChange){
 const rail=document.createElement('div');
 rail.className='compact-board-rail';
 let original=null;
 return on=>{
  if(on===Boolean(original))return;
  const focused=document.activeElement;
  if(on){
   original=[...[...play.children].filter(node=>node!==board),tray].map(node=>{
    const anchor=document.createComment('compact board position');
    node.before(anchor);return [node,anchor];
   });
   rail.append(tray,...original.filter(([node])=>node!==tray).map(([node])=>node));
   play.append(rail);play.classList.add('compact-board-play');
  }else{
   play.classList.remove('compact-board-play');
   for(const [node,anchor] of original)anchor.replaceWith(node);
   rail.remove();original=null;
  }
  if(focused?.isConnected&&document.activeElement!==focused)focused.focus?.({preventScroll:true});
  onChange?.();
 };
}};
})();
