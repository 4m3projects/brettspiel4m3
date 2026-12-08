(function(root){
'use strict';
// Fixed vector artwork: mobile dark mode and fallback glyph fonts must not determine a side's paint.
const silhouettes={
 p:'M14 13a4 4 0 1 1 4 4c.5 3 2 6 4 8l2 1v3H8v-3l2-1c2-2 3.5-5 4-8a4 4 0 0 1 0-4z',
 r:'M8 5h4v4h2V5h4v4h2V5h4v8l-3 3v7l3 3v3H8v-3l3-3v-7l-3-3z',
 n:'M8 29v-4h3c0-6 3-9 5-12l-6 3-4-2 4-6 5-2 2-3 1 4c6 0 8 5 8 11v7h-3l2 1v3z',
 b:'M16 3c3 2 7 6 7 10 0 3-2 5-5 6l3 5 4 2v3H7v-3l4-2 3-5c-3-1-5-3-5-6 0-4 4-8 7-10z',
 q:'M5 8l6 5 1-8 4 7 4-7 1 8 6-5-4 14H9z M9 22h14v2l2 2v3H7v-3l2-2z',
 k:'M15 2h2v3h3v2h-3v3c4-3 9-1 9 3 0 3-3 6-5 8v3l4 2v3H7v-3l4-2v-3c-2-2-5-5-5-8 0-4 5-6 9-3V7h-3V5h3z'
};
function art(type,side){
  const fill=side==='w'?'#fffcf0':'#182437', stroke=side==='w'?'#182437':'#f1f5fb';
 const details=type==='b'?'M15 13l4-5':type==='n'?'M13 10h.3':(['k','q','r'].includes(type)?'M11 23h10':'');
 return 'data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><path d="'+silhouettes[type]+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="1.45" stroke-linejoin="round"/><path d="'+details+'" fill="none" stroke="'+stroke+'" stroke-width="1.5" stroke-linecap="round"/></svg>');
}
root.ChessPieceArt=Object.freeze({art});
})(globalThis);
