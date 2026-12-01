import {F, W, H, renderer} from './scene.js';

const END = 14.5;
const PI = Math.PI;
const rad = degrees => degrees * PI / 180;
const clamp = (value, min=0, max=1) => Math.max(min,Math.min(max,value));
const lerp = (a,b,u) => a+(b-a)*u;
const ratio = (a,b,t) => clamp((t-a)/(b-a));
const smooth = (a,b,t) => {
  const u = ratio(a,b,t);
  return u*u*(3-2*u);
};
const quad = u => u<.5 ? 2*u*u : 1-2*(1-u)*(1-u);
const logLerp = (a,b,u) => a*Math.pow(b/a,u);
const bump = (a,b,c,d,t) => smooth(a,b,t)*(1-smooth(c,d,t));

const speed = [[0,0],[.6,.5],[1.25,.5],[1.6,1],[7.3,1],[8.3,.12]];

function flightIntegral(t) {
  let area = 0;
  for (let i=1;i<speed.length;i++) {
    const [start,v0] = speed[i-1], [end,v1] = speed[i];
    if (t <= start) break;
    const u = ratio(start,end,t);
    area += (end-start)*(v0*u+(v1-v0)*(u**3-.5*u**4));
  }
  return area;
}

function riseProgress(t) {
  const x = clamp(t-7.75,0,1.5);
  const area = x<.6 ? x*x/1.2 : x<=1.2 ? x-.3 : .9+(x-1.2)-(x-1.2)**2/.6;
  return area/1.05;
}

function targetFor(worldY, screenY, distance, angle) {
  const delta = screenY-H/2;
  return worldY-delta*distance/(F*Math.cos(angle)+delta*Math.sin(angle));
}

function makeCamera(t,height) {
  const start = 554;
  const cruise = (height-180-start)/flightIntegral(8);
  const flightTarget = start + cruise*flightIntegral(t);
  const flightDistance = lerp(1630,1775,smooth(0,7.75,t));
  const angle = rad(56)*(1-smooth(8.15,8.95,t));
  const overhead = F*height/(H-84);
  if (t<9.25) {
    const distance = logLerp(flightDistance,overhead,riseProgress(t));
    const pinned = targetFor(height, H-42, distance, angle);
    const target = lerp(flightTarget,pinned,smooth(8.3,8.65,t));
    const focus = distance + lerp(45,0,smooth(0,.7,t));
    return {target,distance,angle,focus};
  }
  if (t<9.47) {
    return {target:height/2,distance:overhead/(1+.035*smooth(9.25,9.47,t)),angle:0};
  }
  const held = smooth(9.97,END,t);
  const distance = t<9.97
    ? logLerp(overhead/1.035,F*W/1018,quad(ratio(9.47,9.97,t)))
    : F*W/(1018*(1+.02*held));
  const top = lerp(42-(H-84)*.035/2,0,smooth(9.47,9.59,t))
    + (283-5*held)*smooth(9.71,9.97,t);
  return {target:targetFor(0,top,distance,0),distance,angle:0};
}

function lift(id,t) {
  const flight = 1-smooth(7.5,8.55,t);
  if (id === 'phone') return {z:(20+34*bump(.1,.95,1.3,2,t))*flight,angle:rad(12)*flight};
  if (id === 'hero-button') return {z:13*flight,angle:0};
  if (id.endsWith('-chip')) {
    const feature = id === 'small-batch-chip' || id === 'brew-chip';
    const u = feature ? bump(1.45,2.15,2.5,2.88,t) : bump(.1,1.12,1.35,1.97,t);
    const shift = feature ? (id === 'brew-chip' ? 1 : -1)*320*u : 0;
    return {z:(12+(feature?183:62)*u)*flight,angle:rad((feature?54:30)*u)*flight,shift};
  }
  if (id.endsWith('-photo')) {
    const u = bump(1.3,2.1,2.38,2.75,t);
    return {z:(12+112*u)*flight,angle:rad(46*u)*flight};
  }
  if (id === 'testimonial') {
    const u = bump(5.45,5.95,6.34,6.95,t);
    return {z:(22+90*u)*flight,angle:rad(30*u)*flight,edge:34*u};
  }
  return {z:(id==='order-card'?24:14)*flight,angle:0};
}

const canvas = document.querySelector('canvas');
const screen = document.querySelector('.screen');
const composition = screen.querySelector('.composition');
const titles = document.querySelector('.titles');
const badge = titles.querySelector('.badge');
const transport = document.querySelector('.transport');
const play = transport.querySelector('button');
const range = transport.querySelector('input');
const timeText = transport.querySelector('output');
const status = transport.querySelector('[role=status]');
const stills = new URLSearchParams(location.search).has('stills');
document.body.classList.toggle('stills',stills);
new ResizeObserver(() => {
  composition.style.transform = 'scale('+screen.clientWidth/W+')';
}).observe(screen);

function wordLayers(selector) {
  const line = titles.querySelector(selector);
  const full = line.textContent;
  line.setAttribute('aria-label',full);
  line.replaceChildren();
  return full.split(' ').map((word,i) => {
    const span = document.createElement('span');
    span.textContent = word;
    span.setAttribute('aria-hidden','true');
    if (i) line.append(' ');
    line.append(span);
    return span;
  });
}

const headline = wordLayers('.line');
const tail = wordLayers('.tail');
function paintTitles(t) {
  titles.hidden = t<10.02;
  badge.style.opacity = smooth(10.02,10.25,t);
  for (const [words,start,spacing] of [[headline,10.12,.06],[tail,10.36,.05]]) {
    words.forEach((word,i) => {
      const reveal = smooth(start+i*spacing,start+i*spacing+.34,t);
      word.style.opacity = reveal;
      word.style.transform = 'translateY('+16*(1-reveal)+'px)';
      word.style.filter = 'blur('+12*(1-reveal)+'px)';
    });
  }
}

const expand = (box,pad,dy=0) => ({
  x:box.x-pad,y:box.y-pad+dy,width:box.width+2*pad,height:box.height+2*pad,
});
const square = (x,y,width) => ({x:x-width/2,y:y-width/2,width,height:width});
const logoBox = box => expand(box, box.width * .625);

function tiles(t,camera) {
  const grow = smooth(.1,1.35,t);
  const trail = smooth(1.2,2.4,t);
  const inFlight = [0,1,2,3].map(i => {
    const x = lerp(271+(i%2)*37,[88,1355,-115,1558][i],grow);
    const y = lerp(619+Math.floor(i/2)*37,[95,125,390,470][i],grow)+300*trail;
    return {
      box:square(x,y,lerp(32,[147,168,190,200][i],grow)),
      z:lerp(6,[165,188,220,252][i],grow), tilt:rad((i%2 ? 13 : -14)*grow),
      opacity:1-smooth(2.25,2.85,t),
    };
  });
  const middle = bump(4.95,5.15,5.43,5.76,t);
  if (middle) inFlight.push({
    box:square(94-255*smooth(5,5.7,t),camera.target+580,165),
    z:180,tilt:rad(20),opacity:middle,defocus:38,
  });
  return inFlight;
}

async function init() {
  const scene = renderer(canvas);
  const [layout, page, hero, logo] = await Promise.all([
    fetch('art/layout.json').then(response => {
      if (!response.ok) throw new Error('Run the asset capture before opening the film.');
      return response.json();
    }),
    scene.texture('art/page.png'),scene.texture('art/hero.png'),
    scene.texture('/work/kiln/logo.svg',{vectorSize:384,transparentMargin:240}),
    document.fonts.load('500 74px Geist'),document.fonts.load('italic 82px "Instrument Serif"'),
  ]);
  const layers = await Promise.all(layout.layers.map(async layer => ({
    ...layer,tex:await scene.texture('art/'+layer.id+'.png')
  })));
  const paper = {x:0,y:0,width:layout.width,height:layout.height};
  const heroBox = {...paper,height:layout.heroHeight};
  let current = 0;
  let animation = 0;
  function seek(value) {
    const t = clamp(value,0,END);
    current = t;
    const camera = makeCamera(t,layout.height);
    scene.clear();
    scene.camera(camera);
    const dive = smooth(9.47,9.97,t);
    const trim = smooth(9.56,9.95,t);
    const box = {...paper,height:lerp(paper.height,heroBox.height,trim)};
    const radius = lerp(24,38*W/1018,dive);
    scene.draw(page,expand(box,110,16),{mode:2,margin:110,blur:39,radius,opacity:.19});
    if (t < 9.97) {
      scene.draw(page,paper,{
        radius:lerp(24,0,dive),paintHeight:lerp(paper.height,heroBox.height,dive),
        lowerFade:smooth(9.52,9.93,t),opacity:1-smooth(9.92,9.97,t),
      });
    }
    if (dive > 0) scene.draw(hero,heroBox,{radius:radius*dive,opacity:smooth(9.48,9.72,t)});
    if (t<9.97) {
      const raised = layers.map(layer => ({layer,...lift(layer.id,t)})).sort((a,b)=>a.z-b.z);
      for (const {layer,z,shift=0} of raised) {
        const fade = 1-(layer.cy<heroBox.height ? smooth(9.48,9.72,t) : smooth(9.52,9.93,t));
        if (z>1) scene.draw(layer.tex,{...layer,x:layer.x+shift+.10*z,y:layer.y+4+.36*z}, {
          mode:1,opacity:.26*fade*smooth(0,8,z),blur:7+.5*z,
        });
      }
      for (const {layer,z,angle,shift=0,edge=0} of raised) {
        const fade = 1-(layer.cy<heroBox.height ? smooth(9.48,9.72,t) : smooth(9.52,9.93,t));
        const positioned = {...layer,x:layer.x+shift};
        if (edge>1) {
          for (let dz=edge;dz>0;dz-=5) {
            scene.draw(layer.tex,positioned,{z:z-dz,tilt:angle,pivot:layer.cy,opacity:.43*fade,mode:3});
          }
        }
        scene.draw(layer.tex,positioned,{z,tilt:angle,pivot:layer.cy,opacity:fade});
      }
    }
    for (const {box,z,tilt,opacity,defocus=0} of tiles(t,camera)) {
      scene.draw(logo,logoBox(box),{z,tilt,opacity,defocus});
    }
    if (t>9.47) {
      const end = smooth(9.47,9.97,t), drift = 4*Math.sin((t-9.97)*.8);
      const scale = F/camera.distance;
      const left = (W-W*scale)/2, top = H/2-camera.target*scale;
      const desktopTiles = [
        [left+9,top+30,132,4], [W-left-11,top+31,147,0],
        [W-54,top+280,125,1], [-7,H-62,270,45], [W-11,H-15,340,59],
      ];
      scene.camera({target:H/2,distance:F,angle:0});
      for (const [x,y,size,blur] of desktopTiles) scene.draw(logo,
        logoBox(square(lerp(W/2,x,end)+drift,lerp(H/2,y,end),size*end)),
        {opacity:end,defocus:blur});
    }
    paintTitles(t);
    range.value = t;
    timeText.textContent = t.toFixed(2)+' s';
    return t;
  }
  window.seek = seek;
  seek(0);
  window.filmReady = true;
  status.textContent = '';
  play.disabled = range.disabled = false;
  const pause = () => {
    cancelAnimationFrame(animation);
    animation = 0;
    play.textContent = 'Play';
  };
  play.addEventListener('click', () => {
    if (animation) return pause();
    const start = performance.now()-(current===END?0:current*1000);
    play.textContent = 'Pause';
    const frame = now => {
      if (seek((now-start)/1000)===END) pause();
      else animation = requestAnimationFrame(frame);
    };
    animation = requestAnimationFrame(frame);
  });
  range.addEventListener('input', () => {
    pause();
    seek(Number(range.value));
  });
}

init().catch(error => {
  status.textContent = error.message;
  console.error(error);
});
