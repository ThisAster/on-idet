'use strict';
// Exercise the same interactions in walking tests and focused rule tests.
// The adapter points a player at a target, optionally walking to the given approach.
const assert=require('node:assert/strict');
module.exports=function mission(core,g,p,interact){
  const act=key=>core.act(g,p,key);
  const digits=[];
  let order;
  function security(){
    interact(core.guardKey,'key',{x:-5.62,z:12.25});
    assert.equal(core.amount(p,'guard'),1);
    act('slot3');
    interact(core.barriers[core.guardGate],'door',{x:-13.5,z:8.15});
    assert(!core.locked(g,core.guardGate));
    act('slot0');
    interact(core.terminal,'monitor',{x:-13.5,z:13.9});
    assert.equal(p.cam,0);assert(g.sequenceRead);
    order=g.sequence;
    act('use');
    if(p.torch)act('flash');
  }
  function clues(){
    for(const c of g.clues){
      if(c.kind===2&&p.torch||c.kind===0&&!p.torch)act('flash');
      if(c.kind===3&&c.x===core.radio.x)interact(core.radio,'radio',{x:16.5,z:-46.34});
      else if(c.kind===3&&c.x===core.terminal.x){
        interact(core.terminal,'monitor',{x:-13.5,z:13.9});act('use');
      }else{
        const dz=c.kind===0&&c.z>-20?-1.24:1.26;
        interact(c,'clue',{x:c.x,z:c.z+dz});
      }
      const event=g.events.findLast(e=>e.type==='digit'&&e.id===p.id&&e.value.slot===c.slot);
      assert(event,JSON.stringify(c));digits[c.slot]=event.value.digit;
    }
    assert.equal(g.found.length,4);
  }
  function power(){
    interact(core.control,'panel',{x:-26,z:15.68});
    assert.equal(g.events.at(-1).type,'pin');
    act('pin'+digits.join(''));
    assert(g.unlocked&&!g.power);assert.equal(g.events.at(-1).type,'pin');
    act('pin'+order);assert(g.power);
  }
  return {security,clues,power};
};
