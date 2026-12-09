/* Shared on-demand QR controls for the board games' player-invitation dialogs. */
'use strict';
(function(root){
 function controls(t,draw){
  const button=document.createElement('button'),panel=document.createElement('div'),image=document.createElement('div'),hint=document.createElement('p');
  panel.id='online-join-qr';
  panel.hidden=true;
  image.className='online-join-qr-image';
  image.setAttribute('aria-live','polite');
  hint.textContent=t('Mit der Handykamera scannen, den Link öffnen und den Beitritt bestätigen.');
  panel.append(image,hint);
  button.type='button';
  button.className='primary';
  button.textContent=t('Einladung als QR-Code zeigen');
  button.setAttribute('aria-expanded','false');
  button.setAttribute('aria-controls',panel.id);
  button.onclick=()=>{
   const show=panel.hidden;
   panel.hidden=!show;
   button.textContent=t(show?'Einladungs-QR-Code ausblenden':'Einladung als QR-Code zeigen');
   button.setAttribute('aria-expanded',String(show));
   if(show&&!image.querySelector('svg')&&!image.dataset.loading)draw(image,t('QR-Code zum Mitspielen'));
  };
  return [button,panel];
 }
 root.BrettspielJoinQr=Object.freeze({controls});
})(globalThis);
