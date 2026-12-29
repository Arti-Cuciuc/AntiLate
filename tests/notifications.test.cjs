const test = require('node:test');
const assert = require('node:assert/strict');
const createLoader = require('./load-typescript.cjs');

function setup(events = [], templates = []) {
  let state = {departures:{},plans:{},activeAlarm:null,soundEnabled:false,bufferMinutes:0};
  const cancelled = [], scheduled = [];
  let stopped = 0, left = 0;
  const screen = {interrupts:false,opened:0};
  const api = {
    createChannel:async()=>{},getNotificationSettings:async()=>({authorizationStatus:1,android:{alarm:1}}),
    isBatteryOptimizationEnabled:async()=>false,getChannel:async()=>({vibration:true,importance:4}),
    getTriggerNotifications:async()=>[],createTriggerNotification:async(n,t)=>{scheduled.push({notification:n,trigger:t});return n.id;},
    cancelNotification:async id=>cancelled.push(id),stopForegroundService:async()=>{},getInitialNotification:async()=>null,
  };
  const native={canOpenOverApps:()=>true,leaveAlarmScreen:interrupted=>{if(interrupted) left++;},
    openAlarmScreen:()=>{screen.opened++;return screen.interrupts;},canUseFullScreenIntent:()=>true,hasVibrator:()=>true,startAlarmVibration:()=>{},stopAlarmVibration:()=>{stopped++;}};
  const pkg={default:api,EventType:{DELIVERED:1,PRESS:2,ACTION_PRESS:3},AndroidImportance:{HIGH:4},AndroidVisibility:{PUBLIC:1},AndroidCategory:{ALARM:'alarm'},
    AuthorizationStatus:{AUTHORIZED:1},AndroidNotificationSetting:{DISABLED:0},TriggerType:{TIMESTAMP:0},AlarmType:{SET_EXACT_AND_ALLOW_WHILE_IDLE:0}};
  const load = createLoader({
    'react-native':{Platform:{OS:'android'}},'../../modules/antilate-alarm/src':native,
    '../storage/templates-storage':{loadStoredTemplates:async()=>templates},
    '../storage/eventsStorage':{loadStoredEvents:async()=>events},
    '../storage/notifications-storage':{
      loadNotificationState:async()=>structuredClone(state),
      updateNotificationState:async f=>{state=await f(state);return state;},
      setStoredActiveAlarm:async alarm=>{state.activeAlarm=alarm;},setStoredDeparture:async (event,leftAt)=>{
        state.departures=load('src/utils/departures.ts').withDeparture(state.departures,event,leftAt);},
      setNotificationSoundEnabled:async enabled=>{state.soundEnabled=enabled;},
    },
    '../storage/language-storage':{ensureLanguage:async()=>{}},
    './notifee-runtime':{getNotifeePackage:()=>pkg,hasNotificationRuntime:()=>true},
  });
  return {service:load('src/notifications/notification-service.ts'),plan:load('src/utils/notification-plan.ts'),i18n:load('src/i18n/translate.ts'),api,cancelled,scheduled,screen,
    departures:load('src/utils/departures.ts'),get left(){return left;},
    get state(){return state;},get stopped(){return stopped;}};
}

test('background delivery rolls through 60 reminders without reopening the app', async () => {
  const events = Array.from({length:60}, (_,i) => ({
    kind:'reminder', id:'r'+i, place:'Test', eventDate:'2040-01-04',
    arrivalTime:'10:'+String(i).padStart(2,'0'),travelMinutes:0,preparationMinutes:0,
  }));
  const s = setup(events);
  let deliver;
  s.api.onBackgroundEvent = handler => { deliver = handler; };
  s.api.registerForegroundService = () => {};
  s.service.registerNotificationBackgroundHandlers();
  await s.service.syncMeetingNotifications(events, []);
  assert.equal(s.scheduled.length,48);
  for (let i=0;i<12;i++) {
    const notification=s.scheduled[i].notification;
    await deliver({type:1,detail:{notification}});
    assert.equal(Object.keys(s.state.plans).length,48);
    assert.equal(s.state.activeAlarm.notificationId,notification.id);
    assert.ok(!s.cancelled.includes(notification.id));
  }
  assert.equal(s.scheduled.length,60);
  assert.equal(new Set(s.scheduled.map(x=>x.notification.id)).size,60);
});

test('long preparation takes priority over later reminders and history is silent', async () => {
  const s = setup();
  const reminder = {kind:'reminder', id:'r', place:'Test', eventDate:'2040-01-04',
    arrivalTime:'10:00', travelMinutes:0, preparationMinutes:0};
  const meeting = {...reminder,kind:'meeting',id:'m',arrivalTime:'12:00',
    travelMinutes:30,preparationMinutes:120};
  const events = Array.from({length:48}, (_,i) => ({...reminder, id:'r'+i}));
  await s.service.syncMeetingNotifications([
    ...events, meeting, {...reminder,id:'past',eventDate:'2000-01-01'},
    {...meeting,id:'archived',archivedRepeat:true},
  ],[]);
  assert.equal(s.scheduled.length,48);
  assert.equal(s.scheduled[0].notification.data.stage,'preparation');
  assert.equal(s.scheduled[1].notification.data.stage,'departure');
  assert.ok(!s.state.plans.past && !s.state.plans.archived);
});

test('simultaneous deliveries replenish the same window only once', async () => {
  const events = Array.from({length:50}, (_,i) => ({
    kind:'reminder',id:'r'+i,place:'Test',eventDate:'2040-01-04',
    arrivalTime:i<2?'10:00':'11:00',travelMinutes:0,preparationMinutes:0,
  }));
  const s=setup(events);
  let deliver;
  s.api.onBackgroundEvent = handler => { deliver = handler; };
  s.api.registerForegroundService = () => {};
  s.service.registerNotificationBackgroundHandlers();
  await s.service.syncMeetingNotifications(events,[]);
  await Promise.all(s.scheduled.slice(0,2).map(({notification}) =>
    deliver({type:1,detail:{notification}})));
  assert.equal(s.scheduled.length,50);
  assert.equal(Object.keys(s.state.plans).length,48);
});

test('changing then skipping a Friday replaces both signals and restores next week',async()=>{
  const s=setup();
  const t={id:'u',place:'Uni',arrivalTime:'08:00',travelMinutes:30,preparationMinutes:20,
    recurrence:{isEnabled:true,weekdays:[5]}};
  const now=new Date(2040,0,1);
  const sync=template=>s.service.syncMeetingNotifications([], [template], now);
  await sync(t);
  assert.equal(s.scheduled.length,4); // this Friday and the next one
  const day=s.scheduled[0].notification.data.eventDate;
  const moved={...t,calendarMoves:{[day]:{eventDate:day,arrivalTime:'11:00'}}};
  await sync(moved);
  assert.equal(s.cancelled.length,2);
  assert.equal(s.scheduled[4].notification.data.arrivalTime,'11:00');
  await sync({...moved,skippedDates:{[day]:true}});
  assert.equal(s.cancelled.length,4);
  // Next week was already armed and stays untouched.
  assert.equal(s.scheduled.length,6);
  assert.equal(s.scheduled[2].trigger.timestamp-s.scheduled[0].trigger.timestamp,7*86400000);
  assert.ok(!s.cancelled.includes(s.scheduled[2].notification.id));
  assert.deepEqual(Object.keys(s.state.plans),[s.scheduled[2].notification.data.eventId]);
});

test('one-off travel and preparation replace both alarms without changing arrival',async()=>{
  const s=setup();
  const t={id:'u',place:'Uni',arrivalTime:'08:00',travelMinutes:30,preparationMinutes:20,
    recurrence:{isEnabled:true,weekdays:[5]}};
  const now=new Date(2040,0,1);
  await s.service.syncMeetingNotifications([], [t], now);
  const day=s.scheduled[0].notification.data.eventDate;
  const changed={...t,calendarMoves:{[day]:{eventDate:day,arrivalTime:'08:00',travelMinutes:10,preparationMinutes:35}}};
  await s.service.syncMeetingNotifications([], [changed], now);
  assert.equal(s.cancelled.length,2);
  assert.equal(s.scheduled[4].trigger.timestamp-s.scheduled[0].trigger.timestamp,5*60000);
  assert.equal(s.scheduled[5].trigger.timestamp-s.scheduled[1].trigger.timestamp,20*60000);
});

test('moving a reminder cancels its old signal and schedules the new time',async()=>{
  const s=setup();
  const e={kind:'reminder',id:'r',place:'Test',eventDate:'2040-01-04',arrivalTime:'10:00',travelMinutes:0,preparationMinutes:0};
  await s.service.syncMeetingNotifications([e],[]);
  await s.service.syncMeetingNotifications([{...e,eventDate:'2040-01-05',arrivalTime:'12:30'}],[]);
  assert.deepEqual(s.cancelled,[s.scheduled[0].notification.id]);
  assert.equal(s.scheduled.length,2);
  assert.equal(s.scheduled[1].trigger.timestamp,new Date(2040,0,5,12,30).getTime());
});

test('stale notification action cannot stop current alarm', async()=>{
  const s=setup();
  s.state.activeAlarm=s.plan.createTestAlarmPayload(Date.now());
  await s.service.performAlarmAction({...s.state.activeAlarm,notificationId:'old'},'acknowledge');
  assert.equal(s.stopped,0);
  assert.ok(s.state.activeAlarm);
  assert.deepEqual(s.cancelled,['old']);
});
test('expired stored alarm is cleared on launch', async()=>{
  const s=setup();
  s.state.activeAlarm=s.plan.createTestAlarmPayload(Date.now()-7200000);
  assert.equal(await s.service.restoreActiveAlarmFromLaunch(),null);
  assert.equal(s.state.activeAlarm,null);
});
test('concurrent sync is idempotent and sound migration preserves midpoint trigger',async()=>{
  const s=setup();
  const date=new Date(Date.now()+86400000);
  const event={id:'one',place:'Тест',eventDate:`${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`,arrivalTime:'13:15',leaveTime:'13:00',travelMinutes:15,preparationMinutes:10,state:'planned',groupId:null};
  await Promise.all([s.service.syncMeetingNotifications([event],[]),s.service.syncMeetingNotifications([event],[])]);
  assert.equal(s.scheduled.length,2);
  const payload=s.plan.createAlarmPayload(event,'midpoint');
  const trigger={type:0,timestamp:payload.midpointTimestamp};
  s.api.getTriggerNotifications=async()=>[{notification:{id:payload.notificationId,data:s.plan.serializeAlarmPayload(payload)},trigger}];
  s.state.plans.one.midpointNotificationId=payload.notificationId;
  s.state.soundEnabled=true;
  await s.service.syncMeetingNotifications([event],[]);
  assert.equal(s.scheduled.length,3);
  assert.deepEqual(s.scheduled[2].trigger,trigger);
  assert.equal(s.cancelled.length,0);
  assert.equal(s.state.plans.one.midpointNotificationId,payload.notificationId);
});

const meeting = {id:'m',place:'Test',eventDate:'2040-01-05',arrivalTime:'11:30',
  travelMinutes:17,preparationMinutes:20,state:'planned',groupId:null};

test('time zone change moves both signals to the new local time once', async t => {
  const zone = process.env.TZ;
  t.after(() => { if (zone === undefined) delete process.env.TZ; else process.env.TZ = zone; });
  for (const next of ['Europe/London','Asia/Tokyo']) {
    process.env.TZ = 'Europe/Chisinau';
    const s = setup();
    await s.service.syncMeetingNotifications([meeting],[]);
    process.env.TZ = next;
    await s.service.syncMeetingNotifications([meeting],[]);
    await s.service.syncMeetingNotifications([meeting],[]);
    assert.equal(s.scheduled.length,4);
    assert.deepEqual(s.cancelled,s.scheduled.slice(0,2).map(x=>x.notification.id));
    assert.deepEqual(s.scheduled.slice(2).map(x=>x.trigger.timestamp),
      [new Date(2040,0,5,10,53).getTime(),new Date(2040,0,5,11,13).getTime()]);
  }
});

test('a new process arms stored signals again once, including a snoozed one', async () => {
  const before = setup();
  await before.service.syncMeetingNotifications([meeting],[]);
  const s = setup();
  s.state.plans = structuredClone(before.state.plans);
  s.state.plans.m.midpointNotificationId = 'antilate_midpoint_m';
  await s.service.syncMeetingNotifications([meeting],[]);
  await s.service.syncMeetingNotifications([meeting],[]);
  assert.deepEqual(s.scheduled.map(x=>x.notification.id),
    ['antilate_preparation_m','antilate_midpoint_m','antilate_departure_m']);
  assert.equal(s.cancelled.length,0);
  assert.equal(s.state.plans.m.midpointNotificationId,'antilate_midpoint_m');
});

test('arming again never replays a preparation signal that was already due', async () => {
  const before = setup();
  await before.service.syncMeetingNotifications([meeting],[]);
  const s = setup();
  s.state.plans = structuredClone(before.state.plans);
  await s.service.syncMeetingNotifications([meeting],[],new Date(2040,0,5,11,0));
  assert.deepEqual(s.scheduled.map(x=>x.notification.data.stage),['departure']);
});

test('restored notification access arms signals again', async () => {
  const s = setup();
  await s.service.syncMeetingNotifications([meeting],[]);
  const settings = s.api.getNotificationSettings;
  s.api.getNotificationSettings = async () => ({authorizationStatus:1,android:{alarm:0}});
  await s.service.syncMeetingNotifications([meeting],[]);
  assert.equal(s.scheduled.length,2);
  s.api.getNotificationSettings = settings;
  await s.service.syncMeetingNotifications([meeting],[]);
  assert.equal(s.scheduled.length,4);
});

test('a signal ringing at the old zone time is not dismissed by its rescheduling', async t => {
  const zone = process.env.TZ;
  t.after(() => { if (zone === undefined) delete process.env.TZ; else process.env.TZ = zone; });
  process.env.TZ = 'Europe/Chisinau';
  const s = setup([meeting]);
  let deliver;
  s.api.onBackgroundEvent = handler => { deliver = handler; };
  s.api.registerForegroundService = () => {};
  s.service.registerNotificationBackgroundHandlers();
  await s.service.syncMeetingNotifications([meeting],[]);
  const {notification} = s.scheduled[1];
  process.env.TZ = 'Europe/London';
  await deliver({type:1,detail:{notification}});
  assert.ok(!s.cancelled.includes(notification.id));
  assert.equal(s.scheduled.at(-1).trigger.timestamp,new Date(2040,0,5,11,13).getTime());
});

test('daily series stay armed two weeks ahead and share the trigger budget fairly', async () => {
  const daily=id=>({id,place:id,arrivalTime:'08:00',travelMinutes:30,preparationMinutes:20,
    recurrence:{isEnabled:true,weekdays:[1,2,3,4,5,6,7]}});
  const now=new Date(2040,0,1);
  const one=setup();
  await one.service.syncMeetingNotifications([], [daily('a')], now);
  assert.equal(one.scheduled.length,30);
  const many=setup();
  await many.service.syncMeetingNotifications([], ['a','b','c'].map(daily), now);
  assert.equal(many.scheduled.length,48);
  const days=Object.keys(many.state.plans).map(id=>id.slice(-10));
  assert.equal(new Set(days).size,8);
  // Rare series still get their only occurrence beyond the window.
  const far=setup();
  const skipped=Object.fromEntries(['06','13'].map(d=>['2040-01-'+d,true]));
  await far.service.syncMeetingNotifications([], [{...daily('f'),skippedDates:skipped,
    recurrence:{isEnabled:true,weekdays:[5]}}], now);
  assert.equal(far.scheduled[0].notification.data.eventDate,'2040-01-20');
});

test('leaving early cancels signals; undo restores only future ones', async () => {
  const s=setup();
  await s.service.syncMeetingNotifications([meeting],[]);
  s.state.departures=s.departures.withDeparture({},meeting,Date.now());
  const during=new Date(2040,0,5,11,0);
  await s.service.syncMeetingNotifications([meeting],[],during);
  await s.service.syncMeetingNotifications([meeting],[],during);
  assert.deepEqual(s.cancelled,['antilate_preparation_m','antilate_departure_m']);
  assert.equal(s.scheduled.length,2);
  s.state.departures=s.departures.withDeparture(s.state.departures,meeting,null);
  await s.service.syncMeetingNotifications([meeting],[],during);
  await s.service.syncMeetingNotifications([meeting],[],during);
  assert.deepEqual(s.scheduled.slice(2).map(x=>x.notification.data.stage),['departure']);
});

test('moving a meeting after leaving arms it again', async () => {
  const s=setup();
  await s.service.syncMeetingNotifications([meeting],[]);
  s.state.departures=s.departures.withDeparture({},meeting,Date.now());
  await s.service.syncMeetingNotifications([meeting],[]);
  await s.service.syncMeetingNotifications([{...meeting,arrivalTime:'15:00'}],[]);
  assert.equal(s.scheduled.length,4);
  assert.equal(s.scheduled[3].notification.data.arrivalTime,'15:00');
});

test('alarm opens its screen, then every button answers and returns to the previous app', async () => {
  for (const [stage,action] of [['preparation','acknowledge'],['preparation','snooze'],['departure','left']]) {
    const s=setup([meeting]);
    let deliver;
    s.api.onBackgroundEvent=handler=>{deliver=handler;};
    s.api.registerForegroundService=()=>{};
    s.service.registerNotificationBackgroundHandlers();
    await s.service.syncMeetingNotifications([meeting],[]);
    const payload=s.plan.createAlarmPayload(meeting,stage);
    s.screen.interrupts=true;
    await deliver({type:1,detail:{notification:{data:s.plan.serializeAlarmPayload(payload)}}});
    assert.equal(s.screen.opened,1);
    assert.equal(s.state.activeAlarm.stage,stage);
    await s.service.performAlarmAction(payload,action);
    assert.equal(s.state.activeAlarm,null);
    assert.equal(s.stopped,1);
    assert.equal(s.left,1);
    assert.ok(s.cancelled.includes(payload.notificationId));
    assert.equal(Boolean(s.departures.getDeparture(s.state.departures,meeting)),action==='left');
    assert.equal(s.scheduled.some(x=>x.notification.data.stage==='midpoint'),action==='snooze');
  }
});

test('an alarm answered inside AntiLate does not close the app', async () => {
  const s=setup();
  s.state.activeAlarm=s.plan.createTestAlarmPayload(Date.now());
  await s.service.performAlarmAction(s.state.activeAlarm,'acknowledge');
  assert.equal(s.left,0);
});

test('changing the buffer moves pending signals once', async () => {
  const s=setup();
  await s.service.syncMeetingNotifications([meeting],[]);
  s.state.bufferMinutes=10;
  await s.service.syncMeetingNotifications([meeting],[]);
  await s.service.syncMeetingNotifications([meeting],[]);
  assert.deepEqual(s.scheduled.slice(2).map(x=>x.trigger.timestamp),
    [new Date(2040,0,5,10,43).getTime(),new Date(2040,0,5,11,3).getTime()]);
});

test('changing the buffer during preparation moves departure without ringing preparation again', async () => {
  const date=new Date(Date.now()+60*60_000);
  const pad=n=>String(n).padStart(2,'0');
  const soon={...meeting,travelMinutes:20,preparationMinutes:60,
    eventDate:`${date.getFullYear()}-${pad(date.getMonth()+1)}-${pad(date.getDate())}`,
    arrivalTime:`${pad(date.getHours())}:${pad(date.getMinutes())}`};
  const s=setup();
  await s.service.syncMeetingNotifications([soon],[]);
  assert.deepEqual(s.scheduled.map(x=>x.notification.data.stage),['preparation','departure']);
  s.state.bufferMinutes=10;
  await s.service.syncMeetingNotifications([soon],[]);
  assert.deepEqual(s.scheduled.slice(2).map(x=>x.notification.data.stage),['departure']);
});

test('a new language rewrites waiting signals once and keeps their time', async () => {
  const event = {kind:'meeting', id:'m', place:'Gym', eventDate:'2040-01-04',
    arrivalTime:'12:00', travelMinutes:30, preparationMinutes:20};
  const s = setup([event]);
  await s.service.syncMeetingNotifications([event], []);
  assert.deepEqual(s.scheduled.map(x => x.notification.title), ['Пора собираться', 'Пора выходить']);
  const waiting = s.scheduled.splice(0);
  s.api.getTriggerNotifications = async () => waiting;
  s.i18n.setLanguage('en');
  await s.service.syncMeetingNotifications([event], []);
  assert.deepEqual(s.scheduled.map(x => x.notification.title), ['Time to get ready', 'Time to leave']);
  assert.equal(s.scheduled[1].notification.body, 'Gym · meeting at 12:00');
  assert.deepEqual(s.scheduled.map(x => x.trigger), waiting.map(x => x.trigger));
  assert.deepEqual(s.scheduled.map(x => x.notification.id), waiting.map(x => x.notification.id));
  assert.deepEqual(s.cancelled, []);
  s.scheduled.length = 0;
  await s.service.syncMeetingNotifications([event], []);
  assert.equal(s.scheduled.length, 0);
});
