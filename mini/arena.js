/* Fixed-step simulation, identical on WeChat and the web. Coordinates are world units. */
function createArena(skins, name, random = Math.random) {
  const size = 3000
  // Ease into the arena limit so a heavy cell and its halves stay distinct.
  // Match both the value and slope of the square-root curve at half the limit.
  const limit=size/12
  function radius(mass) {
    const raw=Math.sqrt(mass)*4.5
    if (raw<=limit/2) return raw
    const remaining=Math.max(0,1-.5*Math.log(raw/(limit/2)))
    return limit-limit/2*remaining*remaining
  }
  const clamp = (v, pad) => Math.min(size - pad, Math.max(pad, v))
  const position = () => 75 + random() * (size - 150)
  const distance = (a,b) => Math.hypot(a.x - b.x, a.y - b.y)
  function within(a,b,range) {
    if (range<0) return false
    const dx=a.x-b.x, dy=a.y-b.y
    return Math.abs(dx)<=range && Math.abs(dy)<=range && dx*dx+dy*dy<=range*range
  }
  const pilots = []
  const food = []
  const feedback = []
  const spikes=[],effects=[]
  const spikeThreshold=150
  const spikeRadius=58
  const snap = o => {o.px=o.x;o.py=o.y;return o}
  // Keep two landmarks close to the spawn and distribute the rest across lanes.
  function placeSpike(x,y) {
    spikes.push({x,y,px:x,py:y,r:spikeRadius,cooldown:0,vx:0,vy:0,phase:y})
  }
  placeSpike(1320,1450)
  placeSpike(1750,1340)
  for(let row=0;row<7;row++) for(let col=0;col<7;col++) {
    const x=210+col*427+Math.sin(row*7+col*23)*77
    const y=210+row*427+Math.cos(row*17+col*3)*71
    if(Math.hypot(x-1500,y-1500)>330 && spikes.every(s=>Math.hypot(x-s.x,y-s.y)>290)) placeSpike(x,y)
  }
  // Index once per fixed tick instead of scanning every token for each cell.
  // Reuse buckets and their backing arrays. Moving a token updates its bucket
  // immediately so the next pilot can collect it in this same tick.
  const bucketSize = 120
  const bucketWidth = Math.ceil(size/bucketSize)
  const foodBuckets = Array.from(
    {length:bucketWidth*bucketWidth},()=>({items:[],count:0})
  )
  function bucketCoord(v) {
    return v<=0 ? 0 : v>=size ? bucketWidth-1 : (v/bucketSize)|0
  }
  function bucketKey(x,y) {
    return bucketCoord(y)*bucketWidth+bucketCoord(x)
  }
  function indexFood(f,index,key=bucketKey(f.x,f.y)) {
    const bucket=foodBuckets[key]
    bucket.items[bucket.count++]=f
    f._spatialCell=key
    f._spatialIndex=index
  }
  function rebuildFoodIndex() {
    for (let i=0;i<foodBuckets.length;i++) foodBuckets[i].count=0
    for (let i=0;i<food.length;i++) {
      const f=food[i]
      const key=bucketCoord(f.y)*bucketWidth+bucketCoord(f.x)
      const bucket=foodBuckets[key]
      bucket.items[bucket.count++]=f
      f._spatialCell=key
      f._spatialIndex=i
    }
  }
  function removeFood(f) {
    const bucket=foodBuckets[f._spatialCell]
    for (let i=0;i<bucket.count;i++) {
      if (bucket.items[i]!==f) continue
      bucket.items[i]=bucket.items[--bucket.count]
      break
    }
  }
  function moveFood(f,x,y) {
    const key=f._spatialCell
    const next=bucketKey(x,y)
    f.x=x;f.y=y
    if (key===next) return
    removeFood(f)
    indexFood(f,f._spatialIndex,next)
  }
  // Process each cell's candidates before reusing this buffer for the next cell.
  const found=[]
  const reverseIndex=(a,b)=>b._spatialIndex-a._spatialIndex
  function nearbyFood(x,y,range) {
    found.length=0
    const left=Math.floor((x-range)/bucketSize), right=Math.floor((x+range)/bucketSize)
    const top=Math.floor((y-range)/bucketSize), bottom=Math.floor((y+range)/bucketSize)
    for(let ix=left;ix<=right;ix++) for(let iy=top;iy<=bottom;iy++) {
      if (ix<0 || iy<0 || ix>=bucketWidth || iy>=bucketWidth) continue
      const bucket=foodBuckets[iy*bucketWidth+ix]
      for (let i=0;i<bucket.count;i++) {
        const f=bucket.items[i]
        if (Math.abs(f.x-x)<=range && Math.abs(f.y-y)<=range) found.push(f)
      }
    }
    // Preserve reverse pickup order and seeded respawns across grid boundaries.
    if (found.length>1) found.sort(reverseIndex)
    return found
  }
  const duration = 10 * 60
  const ejectInterval=.2
  // A packet needs to catch a moving lead cell even during its split impulse.
  const ejectSpeed=1400
  const maxCells=16
  const splitThreshold=80
  const game = {
    pilots, food, size, radius, feedback, step, split, eject, maxCells, splitThreshold,
    ejectInterval, rearCell, ejectSource, planEject, steer:(dx,dy)=>steer(me,dx,dy),
    spikes,effects,spikeThreshold,
    collected:0, spent:0, stolen:0,
    duration, time: duration, kills: 0, peak: 45, rank: 1, end: '', order: []
  }

  function spawn(p, first) {
    let x = size/2, y = size/2
    if (p.bot) {
      for (let tries = 0; tries < 40; tries++) {
        x = position()
        y = position()
        if (!pilots.some(q => q !== p && q.cells.some(c =>
          distance(c,{x,y}) < radius(c.mass) + (q.bot ? 140 : 320)))) break
      }
    }
    const mass = !p.bot ? 45 : Math.round(25 + random() * (first ? 65 : 50))
    Object.assign(p, {
      x, y, px:x, py:y, mass, cells:[{x,y,px:x,py:y,mass,vx:0,vy:0,merge:0}],
      shield: p.bot ? (first ? 3 : 2) : 7,
      dx:0, dy:0, aimX:1, aimY:0, merge:0, spikeGuard:0,
      think: random() * .25, haste:0, ejectWait:0
    })
  }

  for (const skin of skins.slice(0,24)) {
    const bot = pilots.length > 0
    const pilot = {skin, bot, name:bot ? skin.name : name || skin.name}
    spawn(pilot,true)
    pilots.push(pilot)
  }
  const me = game.me = pilots[0]
  for (let i=0;i<1050;i++) {
    const kind = i < 22 ? 'gold' : i < 34 ? 'bolt' : 'token'
    const x=position(),y=position()
    food.push({x,y,px:x,py:y,vx:0,vy:0,kind,color:i%6,owner:null,source:null,age:0,_pulled:0,_spatialCell:0,_spatialIndex:i})
  }
  snap(Object.assign(food[0], {x:1680,y:1410}))
  snap(Object.assign(food[22], {x:1250,y:1610}))
  rank()

  function rank() {
    // Start in pilot order each time so ties never depend on the previous rank.
    for (let i=0;i<pilots.length;i++) game.order[i]=pilots[i]
    game.order.length=pilots.length
    game.order.sort((a,b)=>b.mass-a.mass)
    game.rank = game.order.indexOf(me)+1
    game.peak = Math.max(game.peak, Math.round(me.mass))
  }

  function emit(c,label,kind) {
    feedback.push({cell:c,x:c.x,y:c.y-radius(c.mass),label,kind,life:.75})
  }

  function steer(p,dx,dy) {
    const len = Math.hypot(dx,dy)
    p.dx = dx/Math.max(1,len)
    p.dy = dy/Math.max(1,len)
    if (len>0) {
      p.aimX = dx/len
      p.aimY = dy/len
    }
  }

  // Project onto the current aim. Never switch to draining the receiver
  // just because the trailing cell is too small to send another packet.
  function rearCell(p=me) {
    let rear, back=Infinity
    for (const c of p.cells) {
      const along=(c.x-p.x)*p.aimX+(c.y-p.y)*p.aimY
      if (along<back || (along===back && c.mass>rear.mass)) {
        rear=c
        back=along
      }
    }
    return rear
  }
  function ejectSource(p=me) {
    const rear=rearCell(p)
    return rear && rear.mass>=32 ? rear : null
  }
  function pickupLocked(f,p,c) {
    return f.owner===p && f.age<.8 && (!f.source || f.source===c)
  }
  // Preview and fire use the same snapshot. Never retarget halfway through a volley.
  function planEject(p=me,mode='aim') {
    const shots=[]
    if (mode==='aim' || p.cells.length<2) {
      const cell=rearCell(p)
      if (cell) shots.push({cell,dx:p.aimX,dy:p.aimY})
      return {mode:'aim',shots}
    }
    let receiver, best=-Infinity
    if (mode==='feed') {
      for (const c of p.cells) {
        const score=(c.x-p.x)*p.aimX+(c.y-p.y)*p.aimY
        if (score>best) {best=score;receiver=c}
      }
    }
    const target=receiver || p
    for (const cell of p.cells) {
      if (cell===receiver) continue
      const dx=target.x-cell.x,dy=target.y-cell.y,len=Math.hypot(dx,dy)
      if (len<1 || (!receiver && p.cells.length>2 && len<radius(cell.mass))) continue
      shots.push({cell,dx:dx/len,dy:dy/len})
    }
    return {mode,shots,receiver}
  }
  function eject(p=me,mode='aim') {
    if (p.ejectWait>0 || game.end || !p.cells.length) return false
    const {shots}=planEject(p,mode)
    let fired=false
    for (const {cell,dx,dy} of shots) {
      if (cell.mass<32) continue
      shoot(p,cell,dx,dy)
      fired=true
    }
    if (!fired) return false
    p.ejectWait=ejectInterval
    center(p)
    return true
  }
  function shoot(p,c,dx,dy) {
    c.mass-=10
    const offset=radius(c.mass)+16
    const x=clamp(c.x+dx*offset,12), y=clamp(c.y+dy*offset,12)
    food.push({x,y,px:x,py:y,vx:dx*ejectSpeed,vy:dy*ejectSpeed,
      kind:'packet',color:0,owner:p,source:c,age:0,_pulled:0,_spatialCell:0,_spatialIndex:food.length})
    indexFood(food[food.length-1],food.length-1)
    // Successive ejections should barely slow a moving cell.
    const recoil=48*Math.min(1,Math.sqrt(100/c.mass))
    c.vx-=dx*recoil
    c.vy-=dy*recoil
    if (p===me) {
      game.spent+=10
      emit(c,'−10 Token','eject')
    }
  }

  function split(p=me) {
    if (game.end || p.cells.length>=maxCells) return false
    // Only the cells present at the start of this press may split.
    const count=p.cells.length
    const splitCells=[]
    for (let i=0;i<count && p.cells.length<maxCells;i++) {
      const c=p.cells[i]
      if (c.mass<splitThreshold) continue
      c.mass/=2
      const r=radius(c.mass)
      c.vx=-p.aimX*125
      c.vy=-p.aimY*125
      // Break perfect alignment on repeat splits. Otherwise collision resolution
      // can only push a whole row of cells along the same axis, even at a wall.
      const side=count===1?0:(i%2?1:-1)*r*.08
      const cx=clamp(c.x+p.aimX*r-p.aimY*side,r), cy=clamp(c.y+p.aimY*r+p.aimX*side,r)
      const child={x:cx,y:cy,px:cx,py:cy,
        mass:c.mass,vx:p.aimX*1260,vy:p.aimY*1260,merge:0}
      c.x=clamp(c.x+p.aimY*side,r)
      c.y=clamp(c.y-p.aimX*side,r)
      snap(c)
      p.cells.push(child)
      splitCells.push(c,child)
    }
    if (p.cells.length===count) return false
    // More split cells require a longer cooldown before recombining.
    const cooldown=6+Math.max(0,p.cells.length-2)*.35
    for (const c of splitCells) c.merge=Math.max(c.merge||0,cooldown)
    let top=0
    for (const c of p.cells) if (c.merge>top) top=c.merge
    p.merge=top
    center(p)
    snap(p)
    return true
  }

  // Short-sighted steering lets a human player lead a chase or cut across it.
  function plan(p) {
    p.think = .18 + random() * .21
    let target, best=0, danger=false
    const lead=p.cells[0]
    for (const q of pilots) {
      if (q===p || q.shield>0) continue
      for (const c of q.cells) {
        if (Math.abs(c.x-p.x)>420 || Math.abs(c.y-p.y)>420) continue
        const run = c.mass > lead.mass*1.18
        const hunt = c.mass*1.22 < lead.mass
        const weight = run ? 3.1 : hunt ? 1.4 : 0
        if (!weight) continue
        const score = weight * (420-distance(c,p))
        if (score>best) {target=c; best=score; danger=run}
      }
    }
    if (!target && food.length) {
      const single=p.cells.length===1
      const bx=bucketCoord(p.x), by=bucketCoord(p.y)
      const left=Math.max(0,bx-3), right=Math.min(bucketWidth-1,bx+3)
      const top=Math.max(0,by-3), bottom=Math.min(bucketWidth-1,by+3)
      for (let iy=top;iy<=bottom;iy++) for (let ix=left;ix<=right;ix++) {
        const bucket=foodBuckets[iy*bucketWidth+ix]
        for (let i=0;i<bucket.count;i++) {
          const f=bucket.items[i]
          if (single && pickupLocked(f,p,lead)) continue
          const dx=f.x-p.x, dy=f.y-p.y
          const score=(f.kind==='token'?1:f.owner?14:10)/(dx*dx+dy*dy+1)
          if (score>best || (score===best && target && f._spatialIndex<target._spatialIndex)) {
            target=f; best=score
          }
        }
      }
      const minOut=Math.min(
        left>0 ? p.x-left*bucketSize : Infinity,
        right<bucketWidth-1 ? (right+1)*bucketSize-p.x : Infinity,
        top>0 ? p.y-top*bucketSize : Infinity,
        bottom<bucketWidth-1 ? (bottom+1)*bucketSize-p.y : Infinity
      )
      const outBound=minOut*minOut+1
      if (best < 1/outBound || food.length<=64) {
        target=undefined; best=0
        for (const f of food) {
          const dx=f.x-p.x, dy=f.y-p.y
          if (single && pickupLocked(f,p,lead)) continue
          const score = (f.kind==='token' ? 1 : f.owner ? 14 : 10)/(dx*dx+dy*dy+1)
          if (score>best) {target=f; best=score}
        }
      } else if (best < 14/outBound) {
        for (let i=0;i<34;i++) {
          const f=food[i]
          if (f.kind==='token') break
          const dx=f.x-p.x, dy=f.y-p.y
          const score=10/(dx*dx+dy*dy+1)
          if (score>best || (score===best && target && i<target._spatialIndex)) {target=f; best=score}
        }
        for (let i=food.length-1;i>=0;i--) {
          const f=food[i]
          if (!f.owner) break
          if (single && pickupLocked(f,p,lead)) continue
          const dx=f.x-p.x, dy=f.y-p.y
          const score=14/(dx*dx+dy*dy+1)
          if (score>best || (score===best && target && i<target._spatialIndex)) {target=f; best=score}
        }
      }
    }
    if (!target) return
    const dir = danger ? -1 : 1
    let dx=(target.x-p.x)*dir, dy=(target.y-p.y)*dir
    if (danger && (p.x<150 || p.x>size-150)) dx=(size/2-p.x)*.15
    if (danger && (p.y<150 || p.y>size-150)) dy=(size/2-p.y)*.15
    steer(p,dx,dy)
    if (p.mass>145 && !danger && !target.mass && random()<.013) eject(p)
    if (!danger && target.mass && lead.mass>target.mass*2.8 && random()<.08) split(p)
  }

  function center(p) {
    let x=0,y=0,mass=0
    for (const c of p.cells) {mass+=c.mass; x+=c.mass*c.x; y+=c.mass*c.y}
    p.mass=mass
    if (mass) {p.x=x/mass; p.y=y/mass}
  }

  function pushSpike(f) {
    const speed=Math.hypot(f.vx,f.vy)
    if (speed<1) return false
    for (const s of spikes) {
      if (s.cooldown || !within(f,s,s.r+12)) continue
      // Grow on contact, bounded so repeated feeding cannot block a lane.
      s.r=Math.min(spikeRadius+12,s.r+2)
      s.x=clamp(s.x,s.r)
      s.y=clamp(s.y,s.r)
      // A hit transfers one impulse along the shot, even for a glancing hit.
      s.vx=(s.vx||0)+f.vx/speed*820
      s.vy=(s.vy||0)+f.vy/speed*820
      return true
    }
    return false
  }

  function moveSpikes(dt,drag) {
    for (const s of spikes) {
      if (s.cooldown || (!s.vx && !s.vy)) continue
      const x=s.x+s.vx*dt,y=s.y+s.vy*dt
      s.x=clamp(x,s.r)
      s.y=clamp(y,s.r)
      s.vx=s.x===x && Math.abs(s.vx)>1?s.vx*drag:0
      s.vy=s.y===y && Math.abs(s.vy)>1?s.vy*drag:0
    }
  }

  function touchSpike(p) {
    if (p.spikeGuard || p.cells.length>=maxCells) return
    for (const c of p.cells) {
      if (c.mass<spikeThreshold) continue
      const cellRadius=radius(c.mass)
      for (const spike of spikes) {
        if (spike.cooldown || !within(c,spike,cellRadius+spike.r*.82)) continue
        const pieces=Math.min(4,maxCells-p.cells.length+1)
        const mass=c.mass/pieces,r=radius(mass)
        const direction=Math.atan2(p.aimY,p.aimX)+Math.PI/pieces
        const parts=[]
        const cooldown=8+Math.max(0,p.cells.length+pieces-1-4)*.35
        for(let i=0;i<pieces;i++){
          const angle=direction+i*Math.PI*2/pieces
          const dx=Math.cos(angle),dy=Math.sin(angle)
          const px=clamp(c.x+r*dx,r),py=clamp(c.y+r*dy,r)
          parts.push({x:px,y:py,px,py,mass,vx:dx*725,vy:dy*725,merge:cooldown})
        }
        p.cells.splice(p.cells.indexOf(c),1,...parts)
        let top=0
        for (const cell of p.cells) if (cell.merge>top) top=cell.merge
        p.merge=top
        p.spikeGuard=1
        spike.cooldown=12
        spike.r=spikeRadius
        spike.vx=spike.vy=0
        effects.push({x:spike.x,y:spike.y,life:.65})
        center(p)
        snap(p)
        if (p===me) emit(c,'触刺 · 分裂 ×'+pieces,'spike')
        return
      }
    }
  }

  function syncMerge(p,dt) {
    if (p.cells.length<2) {
      p.merge=0
      if (p.cells[0]) p.cells[0].merge=0
      return
    }
    let top=0
    for (const c of p.cells) {
      if (c.merge===undefined || c.merge>p.merge) c.merge=p.merge
      c.merge=Math.max(0,c.merge-dt)
      if (c.merge<1e-7) c.merge=0
      if (c.merge>top) top=c.merge
    }
    p.merge=top
  }

  function resolveCells(p) {
    const cells=p.cells
    // Only merge pairs whose individual merge cooldowns have both expired.
    for (let i=0;i<cells.length;i++) {
      for (let j=i+1;j<cells.length;j++) {
        const a=cells[i],b=cells[j]
        if (a.merge>0 || b.merge>0) continue
        const big=a.mass>=b.mass?a:b, small=big===a?b:a
        const r=radius(big.mass),sr=radius(small.mass)
        if (!within(big,small,r+sr*.35)) continue
        const share=small.mass/(big.mass+small.mass)
        big.mass+=small.mass
        const pad=radius(big.mass)
        big.x=clamp(big.x+(small.x-big.x)*share,pad)
        big.y=clamp(big.y+(small.y-big.y)*share,pad)
        snap(big)
        big.vx+=(small.vx-big.vx)*share
        big.vy+=(small.vy-big.vy)*share
        big.merge=0
        cells[i]=big
        cells.splice(j,1)
        if (p===me && cells.length===1) {
          emit(big,'合体！','merge')
          effects.push({kind:'merge',x:big.x,y:big.y,r:pad,life:.36})
        }
        break
      }
    }
    for (let i=0;i<cells.length;i++) {
      for (let j=i+1;j<cells.length;j++) {
        const a=cells[i],b=cells[j]
        const wait=Math.max(a.merge||0,b.merge||0)
        if (wait<=0) continue
        const r=radius(a.mass),sr=radius(b.mass),d=distance(a,b)
        const offset=(r+sr)*Math.min(1,wait*2)-d
        if (offset<=0) continue
        const dx=(d?(b.x-a.x)/d:1)*offset/2,dy=(d?(b.y-a.y)/d:0)*offset/2
        a.x=clamp(a.x-dx,r); a.y=clamp(a.y-dy,r)
        b.x=clamp(b.x+dx,sr); b.y=clamp(b.y+dy,sr)
      }
    }
    let top=0
    if (cells.length>1) for (const c of cells) if (c.merge>top) top=c.merge
    else if (cells[0]) cells[0].merge=0
    p.merge=top
    center(p)
  }

  // Let cells travel together, gather faster when stationary, then close in before merging.
  function cellPull(p) {
    if (p.cells.length===1) return 0
    const idle=!p.dx && !p.dy
    const base=idle?.92:.42
    const t=Math.max(0,1-p.merge/1.5)
    return base+(4-base)*t*t*(3-2*t)
  }
  const timers=['shield','haste','ejectWait','spikeGuard']
  function move(p,dt,drag) {
    for (const k of timers) p[k]=Math.max(0,p[k]-dt)
    syncMerge(p,dt)
    if (p.ejectWait<1e-8) p.ejectWait=0
    if (p.bot && (p.think-=dt)<=0) plan(p)
    const base=p.bot?135*Math.pow(45/p.mass,.16):Math.max(165,215*Math.pow(45/p.mass,.12))
    const speed=base*(p.haste?1.45:1)
    const pull=cellPull(p)
    for (const c of p.cells) {
      const r = radius(c.mass)
      c.x = clamp(c.x+dt*(c.vx+(p.x-c.x)*pull+speed*p.dx),r)
      c.y = clamp(c.y+dt*(c.vy+(p.y-c.y)*pull+speed*p.dy),r)
      c.vx *= drag
      c.vy *= drag
      if (c.mass>180) c.mass -= (c.mass-180)*.028*dt
      const reach=r+(p.haste ? 90 : 24)
      for (const f of nearbyFood(c.x,c.y,reach)) {
        if (pickupLocked(f,p,c)) continue
        const dx=c.x-f.x,dy=c.y-f.y,d2=dx*dx+dy*dy
        if (d2>reach*reach) continue
        const eatR=r+4
        if (d2>eatR*eatR) {
          if (!f.owner && f._pulled!==game.time) {f.px=f.x;f.py=f.y;f._pulled=game.time}
          const pull=Math.min(1,dt*330/Math.sqrt(d2))
          moveFood(f,f.x+dx*pull,f.y+dy*pull)
          continue
        }
        const value=f.owner?10:f.kind==='gold'?20:2
        if (f.kind==='bolt') p.haste=4
        c.mass+=value
        const steal=f.owner && f.owner!==p
        if (p===me) {
          game.collected+=value
          if (steal) game.stolen+=value
          const label=f.kind==='bolt'?'+2 Token · 极速 4s':steal?'截获 +10 Token':'+'+value+' Token'
          // Coalesce simultaneous pickups into a readable total.
          const last=feedback[feedback.length-1]
          if (last && last.cell===c && last.kind==='token' && f.kind==='token' && last.life>.53) {
            last.total+=value
            last.label='+'+last.total+' Token'
            last.life=.75
            last.x=c.x;last.y=c.y-r
          } else {
            emit(c,label,f.kind)
            feedback[feedback.length-1].total=value
          }
        }
        if (f.owner) {
          removeFood(f)
          // Only the short tail of packets after this one changes position.
          food.splice(f._spatialIndex,1)
          for (let i=f._spatialIndex;i<food.length;i++) food[i]._spatialIndex=i
        } else {
          f._pulled=0
          moveFood(f,position(),position())
          snap(f)
        }
      }
    }
    center(p)
    if (p.cells.length>1) resolveCells(p)
    touchSpike(p)
  }

  function collide() {
    const meMass=me.mass
    for (const p of pilots) {
      if (p.shield) continue
      for (const c of p.cells) {
        let cr=radius(c.mass)
        for (const q of pilots) {
          if (p===q || q.shield) continue
          for (let i=q.cells.length-1;i>=0;i--) {
            const other=q.cells[i]
            if (c.mass<other.mass*1.2) continue
            const dx=c.x-other.x, dy=c.y-other.y
            if (Math.abs(dx)>cr || Math.abs(dy)>cr) continue
            const range=cr-radius(other.mass)*.22
            if (range<0 || dx*dx+dy*dy>range*range) continue
            effects.push({kind:'eat',x:other.x,y:other.y,r:radius(other.mass),color:p.skin?.color,life:.38})
            c.mass+=other.mass*.8
            cr=radius(c.mass)
            q.cells.splice(i,1)
            if (q.cells.length<2) {
              q.merge=0
              if (q.cells[0]) q.cells[0].merge=0
            } else {
              let top=0
              for (const cell of q.cells) if (cell.merge>top) top=cell.merge
              q.merge=top
            }
            center(p)
            center(q)
            if (p===me) {
              if (!q.cells.length) game.kills++
              emit(c,'吞噬 '+q.name+' +'+Math.round(other.mass*.8)+' Token','eat')
            }
            if (!q.cells.length) {
              if (q===me) {
                // Rank the player by their standing entering the fatal collision, not 0 mass.
                q.mass=meMass
                rank()
                q.mass=0
                game.end=p.name+' 吞噬了你'
                return
              }
              spawn(q,false)
            } else if (q===me) emit(q,'损失分身','loss')
          }
        }
      }
    }
  }

  function step(dt,dx=0,dy=0) {
    if (game.end) return
    game.time=Math.max(0,game.time-dt)
    for(const spike of spikes) {
      spike.px=spike.x;spike.py=spike.y
      spike.cooldown=Math.max(0,spike.cooldown-dt)
    }
    for (const p of pilots) {
      p.px=p.x;p.py=p.y
      for (const c of p.cells) {c.px=c.x;c.py=c.y}
    }
    for(let i=effects.length-1;i>=0;i--) if((effects[i].life-=dt)<=0) effects.splice(i,1)
    for (let i=feedback.length-1;i>=0;i--) {
      if ((feedback[i].life-=dt)<=0) feedback.splice(i,1)
    }
    steer(me,dx,dy)
    const packetDrag=Math.exp(-3.8*dt)
    for (let i=food.length-1;i>=0;i--) {
      const f=food[i]
      if (!f.owner) break // ejected packets are appended after permanent tokens
      f.px=f.x;f.py=f.y
      f.age+=dt
      if (f.age>=12) {food.splice(i,1);continue}
      f.x=clamp(f.x+f.vx*dt,12)
      f.y=clamp(f.y+f.vy*dt,12)
      if (pushSpike(f)) {food.splice(i,1);continue}
      f.vx*=packetDrag
      f.vy*=packetDrag
    }
    rebuildFoodIndex()
    const drag=Math.exp(-5*dt)
    moveSpikes(dt,drag)
    for (const p of pilots) move(p,dt,drag)
    collide()
    if (!game.end) rank()
    if (game.time<1e-7 && !game.end) {
      game.time=0
      game.end=game.rank===1?'登顶成功！':'时间到！'
    }
  }
  return game
}
if (typeof module !== 'undefined') module.exports = createArena
