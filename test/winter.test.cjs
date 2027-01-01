'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const core=require('../src/core.js')();
const source=fs.readFileSync(require.resolve('../src/winter.js'),'utf8');
const first=Date.UTC(2026,11,30,21),end=Date.UTC(2027,0,10,21);

function fixture(initial){
  let time=initial;
  const calls=[];
  class Clock extends Date{static now(){return time;}}
  const {schoolWinter,syncWinterTime}=Function('core','Date','location','fetch',source+
    '\nreturn {schoolWinter,syncWinterTime}')(core,Clock,{protocol:'file:'},()=>assert.fail('offline request'));
  const event=schoolWinter(()=>{
    calls.push('install');
    return {remove:()=>calls.push('remove')};
  });
  return {event,calls,at(ms){time=ms;event.tick();},sync:()=>syncWinterTime(event)};
}

test('one-off event uses the Moscow cutoff, including a tab left open over midnight',()=>{
  const {event,calls,at}=fixture(first-1);
  at(first-1);assert.equal(event.art,null);
  at(first);assert(event.art);
  const original=event.art;
  at(Date.UTC(2027,0,1,21));assert.equal(event.art,original);
  at(end-1);assert.equal(event.art,original);
  at(end);assert.equal(event.art,null);
  at(end+1);at(Date.UTC(2027,11,31,16));
  assert.deepEqual(calls,['install','remove']);
});

test('new sessions outside the holiday skip all special assets, even offline',()=>{
  for(const time of [first-1,end,end+60*60*1000]){
    const {calls,at,sync}=fixture(time);
    at(time);sync();
    assert.deepEqual(calls,[]);
  }
});

test('host time can correct a slow client and resume after a suspended frame',()=>{
  const {event,calls,at}=fixture(end-3600000);
  event.tick();event.sync(NaN);assert(event.art);
  event.sync(end-100);assert(event.art);
  at(end-3599900);assert.equal(event.art,null);
  at(end+86400000);
  assert.deepEqual(calls,['install','remove']);
});
