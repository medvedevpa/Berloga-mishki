// One launcher, explicit routes and a single active 3D section.
(()=>{
 let loading=false;const entries={cafe:'picnicBtn',parcels:'parcelsBtn',garden:'gardenBtn',bubbles:'bubBtn',bus:'busBtn',shop:'shopBtn',visit:'visitBtn',phone:'phoneBtn',airport:'airportBtn',railway:'railwayBtn'};
 async function launch(route){if(loading||!entries[route])return;loading=true;const b=document.getElementById(entries[route]);b.disabled=true;document.getElementById('gameLoadError').hidden=true;
  try{const cafeActive=window.__picnic?.state().active,worldState=window.__worldGames?.state();if(route==='bubbles'&&window.__bubbles?.state().active||route==='cafe'&&cafeActive||worldState?.active&&worldState.kind===route)return;const direct=location.hash.slice(1)===route;
   if(cafeActive)(await import('./picnic-game.js?v=18')).close();if(worldState?.active)(await import('./world-games.js?v=18')).close();if(direct)history.replaceState(null,'',location.pathname+location.search+'#'+route);
   if(route==='airport'||route==='railway'){const available=window.MatveyGameBridge.profile.read().transportScenarios;if(available&&!available.includes(route)){window.MatveyGameBridge.home();return;}const game=await import('./transport-game.js');await game.open(route);}else if(route==='visit'||route==='phone'){const game=await import('./house-game.js');game.open(route);}else if(route==='shop'){const game=await import('./shop-game.js');game.open();}else if(route==='bus'){const game=await import('./bus-game.js');game.open();}else if(route==='bubbles'){window.__bubbles.open();}else if(route==='cafe'){const game=await import('./picnic-game.js?v=18');game.open();}else{const game=await import('./world-games.js?v=18');game.open(route);}}
  catch(e){document.getElementById('gameLoadError').hidden=false;}finally{loading=false;b.disabled=false;}
 }
 for(const [route,id]of Object.entries(entries))document.getElementById(id).addEventListener('click',()=>launch(route));
 const followRoute=()=>{const route=location.hash.slice(1);if(entries[route])launch(route);};window.addEventListener('hashchange',followRoute);followRoute();
})();
