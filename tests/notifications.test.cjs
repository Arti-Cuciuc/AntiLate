const test = require('node:test');
const assert = require('node:assert/strict');
const createLoader = require('./load-typescript.cjs');

function setup(events = [], templates = []) {
  let state = {plans:{},activeAlarm:null,soundEnabled:false};
  const cancelled = [], scheduled = [];
  let stopped = 0;
  const api = {
    createChannel:async()=>{},getNotificationSettings:async()=>({authorizationStatus:1,android:{alarm:1}}),
    isBatteryOptimizationEnabled:async()=>false,getChannel:async()=>({vibration:true,importance:4}),
    getTriggerNotifications:async()=>[],createTriggerNotification:async(n,t)=>{scheduled.push({notification:n,trigger:t});return n.id;},
    cancelNotification:async id=>cancelled.push(id),stopForegroundService:async()=>{},getInitialNotification:async()=>null,
  };
  const native={canUseFullScreenIntent:()=>true,hasVibrator:()=>true,startAlarmVibration:()=>{},stopAlarmVibration:()=>{stopped++;}};
  const pkg={default:api,EventType:{DELIVERED:1},AndroidImportance:{HIGH:4},AndroidVisibility:{PUBLIC:1},AndroidCategory:{ALARM:'alarm'},
    AuthorizationStatus:{AUTHORIZED:1},AndroidNotificationSetting:{DISABLED:0},TriggerType:{TIMESTAMP:0},AlarmType:{SET_EXACT_AND_ALLOW_WHILE_IDLE:0}};
  const load = createLoader({
    'react-native':{Platform:{OS:'android'}},'../../modules/antilate-alarm/src':native,
    '../storage/templates-storage':{loadStoredTemplates:async()=>templates},
    '../storage/eventsStorage':{loadStoredEvents:async()=>events},
    '../storage/notifications-storage':{
      loadNotificationState:async()=>structuredClone(state),
      updateNotificationState:async f=>{state=await f(state);return state;},
      setStoredActiveAlarm:async alarm=>{state.activeAlarm=alarm;},setNotificationSoundEnabled:async enabled=>{state.soundEnabled=enabled;},
    },
    './notifee-runtime':{getNotifeePackage:()=>pkg,hasNotificationRuntime:()=>true},
  });
  return {service:load('src/notifications/notification-service.ts'),plan:load('src/utils/notification-plan.ts'),api,cancelled,scheduled,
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
  const day=s.scheduled[0].notification.data.eventDate;
  const moved={...t,calendarMoves:{[day]:{eventDate:day,arrivalTime:'11:00'}}};
  await sync(moved);
  assert.equal(s.cancelled.length,2);
  assert.equal(s.scheduled[2].notification.data.arrivalTime,'11:00');
  await sync({...moved,skippedDates:{[day]:true}});
  assert.equal(s.cancelled.length,4);
  assert.equal(s.scheduled[4].notification.data.arrivalTime,'08:00');
  assert.equal(s.scheduled[4].trigger.timestamp-s.scheduled[0].trigger.timestamp,7*86400000);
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
  assert.equal(s.scheduled[2].trigger.timestamp-s.scheduled[0].trigger.timestamp,5*60000);
  assert.equal(s.scheduled[3].trigger.timestamp-s.scheduled[1].trigger.timestamp,20*60000);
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
