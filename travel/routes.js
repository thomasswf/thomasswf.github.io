// Leaflet is optional. The itinerary and native links work without map tiles.
(() => {
  let loading;
  function leaflet() {
    if (window.L) return Promise.resolve(window.L);
    return loading ||= new Promise((resolve, reject) => {
      const base = 'https://unpkg.com/leaflet@1.9.4/dist/';
      const css = document.createElement('link');
      css.rel = 'stylesheet';
      css.href = base + 'leaflet.css';
      const script = document.createElement('script');
      script.src = base + 'leaflet.js';
      script.onload = () => resolve(window.L);
      script.onerror = reject;
      document.head.append(css, script);
    });
  }

  window.routeMap = function (element, groups, fallback, world=false) {
    let map, current;
    const pins = new Map();
    // Offsets are purely visual. Keep the saved coordinates and polyline unchanged.
    function separatePins(L) {
      const used=[];
      for(const marker of pins.values()){
        const anchor=map.latLngToLayerPoint(marker.getLatLng());
        const icon=marker.getElement();
        let offset=[0,0];
        for(let radius=0;radius<=128;radius+=32){
          let found=false;
          for(let step=0;step<16;step++){
            const angle=step*Math.PI/8;
            const candidate=[Math.round(radius*Math.cos(angle)),Math.round(radius*Math.sin(angle))];
            const point=anchor.add(candidate);
            const visible=map.layerPointToContainerPoint(point),size=map.getSize();
            if(visible.x<14||visible.x>size.x-14||visible.y<14||visible.y>size.y-14)continue;
            if(used.every(other=>point.distanceTo(other)>=31)){
              used.push(point);
              offset=candidate;
              found=true;
              break;
            }
          }
          if(found)break;
        }
        icon.style.left=offset[0]+'px';
        icon.style.top=offset[1]+'px';
        if(marker.guide)marker.guide.remove();
        if(offset[0]||offset[1]){
          marker.guide=L.polyline([marker.getLatLng(),map.layerPointToLatLng(anchor.add(offset))],{
            color:icon.style.getPropertyValue('--tone'),weight:1.4,interactive:false
          }).addTo(map);
        }
      }
    }
    const points = groups.flatMap(g => g.items.map(s => s.point));
    const start = async () => {
      if (!element.isConnected || !element.clientWidth) return;
      if (map) return map.invalidateSize();
      try {
        const L = await leaflet();
        if (!element.isConnected || !element.clientWidth || map) return;
        map = L.map(element, {scrollWheelZoom:false,worldCopyJump:true});
        const tiles = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{
          maxZoom:19,attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        }).addTo(map);
        let loaded = false, warned = false;
        tiles.on('tileload',()=>loaded=true);
        tiles.on('load',()=>{if(!loaded && !warned){warned=true; element.insertAdjacentElement('afterend',Object.assign(document.createElement('p'),{textContent:fallback,className:'mapnote'}));}});
        if(world) map.fitBounds(points,{padding:[48,48],maxZoom:7});
        else map.fitBounds(points,{padding:[28,28],maxZoom:15});
        groups.forEach(({color,items}) => {
          if(!world) L.polyline(items.map(s=>s.point),{color,weight:2.5,opacity:.78,dashArray:'5 5',interactive:false}).addTo(map);
          items.forEach(s => {
            const icon = L.divIcon({className:'pin',html:String(s.number),iconSize:[26,26],iconAnchor:[13,13]});
            const marker=L.marker(s.point,{icon,title:s.name,alt:s.name,riseOnHover:true}).addTo(map);
            marker.getElement().setAttribute('aria-label',s.number+' · '+s.name);
            marker.getElement().style.setProperty('--tone',color);
            const jump=()=>{
              const target=new URL(s.url,location.href);
              if(world)target.searchParams.set('lang',document.documentElement.lang.split('-')[0]);
              if(location.href===target.href)document.getElementById(target.hash.slice(1))?.scrollIntoView();
              else location.href=target.href;
            };
            marker.on('click',jump);
            marker.on('keypress',e=>{if(e.originalEvent.key==='Enter')jump()});
            marker.bindTooltip(Object.assign(document.createElement('span'),{textContent:s.name}));
            pins.set(s.url,marker);
          });
        });
        map.on('moveend resize',()=>separatePins(L));
        separatePins(L);
        focus(current);
      }catch{
        element.hidden=true;
        element.after(Object.assign(document.createElement('p'),{className:'mapnote',textContent:fallback}));
        observer.disconnect();
      }
    };
    function focus(url) {
      current=url;
      pins.forEach((m,k)=>{
        m.getElement().classList.toggle('here',k===url);
        m.setZIndexOffset(k===url?500:0);
      });
      const pin=pins.get(url);
      if(pin && element.clientWidth && !map.getBounds().contains(pin.getLatLng()))map.panTo(pin.getLatLng());
    }
    const observer=new IntersectionObserver(entries=>{if(entries[0].isIntersecting)start()});
    observer.observe(element);
    element.closest('details')?.addEventListener('toggle',start);
    return focus;
  };
})();
