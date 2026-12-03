import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { TextToSpeech } from '@capacitor-community/text-to-speech';
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap } from 'react-leaflet';
import L from 'leaflet';
import { Compass, Map as MapIcon, GraduationCap, Trophy, UserRound, Search, LocateFixed, Navigation, BookOpen, MapPin, ArrowUpRight, LogOut, Plus, CheckCircle2, LockKeyhole, Sparkles, Menu, X, ChevronRight, Target, Award, Clock3 } from 'lucide-react';
import { supabase, isSupabaseConfigured } from './lib/supabase.js';

const defaultCenter = [8.84316, 7.90663]; // Publicly mapped NSUK campus-level reference point; not a faculty building.
const seedFaculties = [
  { id:'admin', name:'Faculty of Administration', short:'ADM', image:null, description:'Business and management programmes.', status:'Public map pin', campus:'Keffi Main Campus' },
  { id:'agri', name:'Faculty of Agriculture', short:'AGR', image:null, description:'Agricultural programmes based at the Shabu-Lafia campus.', status:'Campus location listed', campus:'Shabu-Lafia Campus' },
  { id:'eng', name:'Faculty of Engineering', short:'ENG', image:null, description:'Engineering programmes based at the Gudi campus.', status:'Campus location listed', campus:'Gudi Campus' },
  { id:'arts', name:'Faculty of Arts', short:'ART', image:'https://lms.nsuk.edu.ng/pluginfile.php/4442/coursecat/description/Arts.jpg', imageCredit:'NSUK LMS', description:'Arts and humanities programmes including languages, history and theatre studies.', status:'Approximate public map listing', campus:'Keffi Main Campus' }, 
  { id:'edu', name:'Faculty of Education', short:'EDU', image:'https://lms.nsuk.edu.ng/pluginfile.php/4447/coursecat/description/edu.jpg', imageCredit:'NSUK LMS', description:'Teacher education, educational foundations, management and guidance and counselling.', status:'Public map pin', campus:'Keffi Main Campus' }, 
  { id:'env', name:'Faculty of Environmental Sciences', short:'ENV', image:'https://lms.nsuk.edu.ng/pluginfile.php/4449/coursecat/description/environmental.jpg', imageCredit:'NSUK LMS', description:'Environmental management, geography and urban and regional planning programmes.', status:'Public map listing', campus:'Keffi Main Campus' }, 
  { id:'law', name:'Faculty of Law', short:'LAW', image:'https://lms.nsuk.edu.ng/pluginfile.php/4450/coursecat/description/law.jpg', imageCredit:'NSUK LMS', description:'Legal studies including public, private, business and Islamic law.', status:'Public map pin', campus:'Keffi Main Campus' }, 
  { id:'nas', name:'Faculty of Natural and Applied Sciences', short:'NAS', image:'https://socialplusafrica.com/wp-content/uploads/2021/09/WhatsApp-Image-2021-09-10-at-9.31.10-AM-15-1.jpeg', imageCredit:'Social Plus Africa (2021)', description:'Science and technology programmes.', status:'Campus-level approximate pin', campus:'Keffi Main Campus' }, 
  { id:'social', name:'Faculty of Social Sciences', short:'SOC', image:null, description:'Economics, sociology, psychology, political science and related social science programmes.', status:'Public map pin', campus:'Keffi Main Campus' }
];
const read = (key, fallback) => { try { const v=localStorage.getItem(key); return v ? JSON.parse(v) : fallback; } catch { return fallback; } };
const publicFacultyPins = [
  { id:'public-agriculture', name:'Faculty of Agriculture', lat:8.56147, lng:8.54885, category:'Faculty', source:'Published Shabu-Lafia campus field-study coordinate range (centre point)', coordinateStatus:'Campus research coordinate; approximate campus reference, not an individual building pin' },
  { id:'public-engineering', name:'Faculty of Engineering', lat:8.879706, lng:8.262388, category:'Faculty', source:'Published NSUK Gudi campus field-trip GPS record', coordinateStatus:'Published GPS record; not recently field-verified' },
  { id:'public-arts', name:'Faculty of Arts', lat:8.84316, lng:7.90663, category:'Faculty', source:'NSUK main-campus public map reference used as a temporary campus-level proxy', coordinateStatus:'Approximate campus-level pin only; not the Arts faculty building' },
  { id:'public-environment', name:'Faculty of Environmental Sciences', lat:8.8404375, lng:7.8991875, category:'Faculty', source:'Public place listing — Plus Code RVRX+4JH', coordinateStatus:'Approximate coordinate decoded from public place listing; not field-verified' },
  { id:'public-natural', name:'Faculty of Natural and Applied Sciences', lat:8.84316, lng:7.90663, category:'Faculty', source:'NSUK main-campus public map reference used as a temporary campus-level proxy', coordinateStatus:'Approximate campus-level pin only; not the faculty building' },
  { id:'public-admin', name:'Faculty of Administration', lat:8.8412275, lng:7.9012227, category:'Faculty', source:'Public place listing — Plus Code RWR2+FFX', coordinateStatus:'Public map listing; not field-verified' },
  { id:'public-education', name:'Faculty of Education', lat:8.8419525, lng:7.9045977, category:'Faculty', source:'Public place listing — Plus Code RWR3+QRQ', coordinateStatus:'Public map listing; not field-verified' },
  { id:'public-law', name:'Faculty of Law', lat:8.8406525, lng:7.8884727, category:'Faculty', source:'Public place listing — Plus Code VVRQ+799', coordinateStatus:'Public map listing; not field-verified' },
  { id:'public-social', name:'Faculty of Social Sciences', lat:8.8396025, lng:7.9014727, category:'Faculty', source:'Public place listing — Plus Code RWQ2+RHX', coordinateStatus:'Public map listing; not field-verified' }
];
const publicCampusPins = [
  { id:'public-admin-block', name:'Administrative Block', lat:8.842625, lng:7.907125, category:'Administrative', source:'Public map listing — Plus Code RWV4+3V3 (cell centre)', coordinateStatus:'Approximate centre of the published Plus Code cell; not field-verified' },
  { id:'public-school-clinic', name:'School Clinic', lat:8.842, lng:7.8995, category:'Clinic', source:'Public map listing — Plus Code RVRX+RRJ (cell centre)', coordinateStatus:'Approximate centre of the published Plus Code cell; not field-verified' }
];
const loadCampusPins = () => {
  const saved=read('nsuk_landmarks',[]);
  // Ignore old copies of bundled public pins so stale browser data cannot
  // overwrite newer coordinates shipped with the app.
  const userSaved=(Array.isArray(saved)?saved:[]).filter(p=>{
    const id=String(p.id||'');
    const source=String(p.source||'');
    return !id.startsWith('public-') &&
      !source.startsWith('NSUK main-campus public map reference') &&
      !source.startsWith('Public place listing') &&
      !source.startsWith('Published ');
  });
  const merged=[...publicFacultyPins,...publicCampusPins,...userSaved];
  return merged.reduce((all,p)=>{const key=String(p.name||'').toLowerCase();const i=all.findIndex(x=>String(x.name||'').toLowerCase()===key);if(i>=0)all[i]=p;else all.push(p);return all;},[]);
};
const write = (key, value) => localStorage.setItem(key, JSON.stringify(value));
const pinIcon = L.divIcon({ className:'custom-pin', html:'<span></span>', iconSize:[22,22], iconAnchor:[11,11] });
const selectedPinIcon = L.divIcon({ className:'custom-pin selected', html:'<span></span>', iconSize:[30,30], iconAnchor:[15,15] });
const userLocationIcon = L.divIcon({ className:'user-location-marker', html:'<span></span>', iconSize:[26,26], iconAnchor:[13,13] });
const explorerIcon = L.divIcon({ className:'explorer-marker', html:'<span>🧑‍🚶</span>', iconSize:[42,42], iconAnchor:[21,21] });
const haversine = (a,b) => { const rad=v=>v*Math.PI/180; const dLat=rad(b[0]-a[0]),dLng=rad(b[1]-a[1]); const x=Math.sin(dLat/2)**2+Math.cos(rad(a[0]))*Math.cos(rad(b[0]))*Math.sin(dLng/2)**2; return 6371000*2*Math.atan2(Math.sqrt(x),Math.sqrt(1-x)); };
function formatRouteInstruction(step){
  const maneuver=step.maneuver||{};
  const type=String(maneuver.type||'continue').replaceAll('_',' ');
  const modifier=String(maneuver.modifier||'').replaceAll('_',' ');
  const street=String(step.name||'').trim();
  const onto=street?' onto '+street:'';
  const on=street?' on '+street:'';
  if(type==='arrive') return 'You have arrived at your destination.';
  if(type==='depart') return 'Start '+(modifier||'straight')+on+'.';
  if(type==='turn') return 'Turn '+(modifier||'as indicated')+onto+'.';
  if(type==='continue') return 'Continue '+(modifier||'straight')+on+'.';
  if(type==='merge') return 'Merge '+(modifier||'with the road ahead')+onto+'.';
  if(type==='fork') return 'Keep '+(modifier||'straight')+onto+'.';
  if(type==='end of road') return 'At the end of the road, turn '+(modifier||'as indicated')+onto+'.';
  if(type==='roundabout'||type==='rotary') return 'Enter the roundabout'+(modifier?', then take the '+modifier+' exit':'')+onto+'.';
  if(type==='exit roundabout'||type==='exit rotary') return 'Exit the roundabout'+onto+'.';
  if(type==='on ramp'||type==='off ramp') return (type==='on ramp'?'Take the ramp':'Leave the ramp')+(modifier?' '+modifier:'')+onto+'.';
  return type.charAt(0).toUpperCase()+type.slice(1)+(modifier?' '+modifier:'')+onto+'.';
}
async function getWalkingRoute(from,to){
  const url='https://routing.openstreetmap.de/routed-foot/route/v1/driving/'+from[1]+','+from[0]+';'+to[1]+','+to[0]+'?overview=full&geometries=geojson&steps=true';
  const response=await fetch(url);
  if(!response.ok) throw new Error('The walking route service is unavailable right now. Please try again.');
  const data=await response.json();
  if(data.code!=='Ok'||!data.routes?.[0]) throw new Error('No mapped walking route was found between these points. The campus paths may not yet be mapped.');
  const r=data.routes[0];
  const coordinates=(r.geometry?.coordinates||[]).map(([lng,lat])=>[lat,lng]);
  const steps=(r.legs||[]).flatMap(l=>l.steps||[]).map(st=>{
    const maneuver=st.maneuver||{};
    const rawLocation=Array.isArray(maneuver.location)?maneuver.location:[coordinates[0]?.[1],coordinates[0]?.[0]];
    const location=[Number(rawLocation[1]),Number(rawLocation[0])];
    let routeIndex=0,best=Infinity;
    coordinates.forEach((point,index)=>{
      const distance=haversine(location,point);
      if(distance<best){best=distance;routeIndex=index;}
    });
    return {instruction:formatRouteInstruction(st),distance:Number(st.distance)||0,location,routeIndex,type:String(maneuver.type||'continue')};
  });
  return {coordinates,distance:r.distance,duration:r.duration,steps};
}

function playBuddyVoice(message,onStatus=()=>{}){
  let stopped=false;
  let utterance=null;
  let startTimer=null;
  const isNative=Capacitor.isNativePlatform();
  const stop=()=>{
    stopped=true;
    if(startTimer)clearTimeout(startTimer);
    if(isNative){
      TextToSpeech.stop().catch(()=>{});
    }else{
      try{window.speechSynthesis?.cancel();}catch(e){}
    }
  };

  if(isNative){
    // Use Android's native TextToSpeech engine instead of an unofficial
    // remote audio URL, so spoken guidance does not depend on a TTS website.
    TextToSpeech.stop().catch(()=>{});
    onStatus('playing');
    TextToSpeech.speak({
      text:message,
      lang:'en-US',
      rate:0.92,
      pitch:1.05,
      volume:1,
      queueStrategy:0
    }).then(()=>{
      if(!stopped)onStatus('ready');
    }).catch(()=>{
      if(!stopped)onStatus('error');
    });
    return {pause:stop};
  }

  try{
    if(!('speechSynthesis' in window)||typeof SpeechSynthesisUtterance==='undefined'){
      onStatus('error');
      return {pause:stop};
    }
    const synth=window.speechSynthesis;
    synth.cancel();
    utterance=new SpeechSynthesisUtterance(message);
    utterance.lang='en-US';
    utterance.rate=0.92;
    utterance.pitch=1.05;
    utterance.volume=1;
    const voices=synth.getVoices();
    const preferred=voices.find(v=>/female|woman|zira|samantha|google.*female/i.test(v.name+' '+v.voiceURI))||voices.find(v=>/^en(-|$)/i.test(v.lang));
    if(preferred)utterance.voice=preferred;
    utterance.onstart=()=>{
      if(startTimer)clearTimeout(startTimer);
      if(!stopped)onStatus('playing');
    };
    utterance.onend=()=>{
      if(startTimer)clearTimeout(startTimer);
      if(!stopped)onStatus('ready');
    };
    utterance.onerror=()=>{
      if(startTimer)clearTimeout(startTimer);
      if(!stopped)onStatus('error');
    };
    synth.resume();
    synth.speak(utterance);
    startTimer=setTimeout(()=>{
      if(!stopped&&!synth.speaking&&!synth.pending)onStatus('error');
    },10000);
  }catch(e){
    onStatus('error');
  }
  return {pause:stop};
}
function CampusBuddy({explorerName}){
  const [line,setLine]=useState(0);
  const [showBubble,setShowBubble]=useState(false);
  const [voiceStatus,setVoiceStatus]=useState('idle');
  const audioRef=useRef(null);
  const firstName=(explorerName||"explorer").split(" ")[0];
  const lines=[`Hello ${firstName}. Welcome to NSUK Campus Explorer. I’m happy you’re here. 🌸`,"There are faculties to discover and little campus stories waiting for you. ⭐","Whenever you’re ready, let’s explore the campus together. 💗","Take your time. Every new place is something lovely to learn. ✨"];
  function tapBuddy(){
    const next=showBubble?(line+1)%lines.length:0;
    setLine(next);
    setShowBubble(true);
    if(audioRef.current){audioRef.current.pause();audioRef.current.currentTime=0;}
    setVoiceStatus('loading');
    audioRef.current=playBuddyVoice(lines[next],setVoiceStatus);
  }
  useEffect(()=>()=>{if(audioRef.current)audioRef.current.pause();},[]);
  return <div className="campus-buddy" aria-label="Campus guide">
    {showBubble&&<div className="buddy-speech" aria-live="polite">{lines[line]}<span>{voiceStatus==='error'?'Voice could not connect. Check internet and tap to retry.':voiceStatus==='playing'?'Speaking…':voiceStatus==='loading'?'Connecting to voice…':'Tap me to hear this again'}</span></div>}
    <button className="buddy-character" onClick={tapBuddy} aria-label="Tap to hear your campus guide">
      <span className="buddy-sparkle sparkle-a">✦</span><span className="buddy-sparkle sparkle-b">♡</span>
      <span className="buddy-hair"><i></i></span><span className="buddy-face"><i className="buddy-eye eye-left"></i><i className="buddy-eye eye-right"></i><i className="buddy-blush blush-left"></i><i className="buddy-blush blush-right"></i><i className="buddy-mouth"></i></span>
      <span className="buddy-body"><i className="buddy-bow">🎀</i></span>
    </button>
  </div>;
}
function Recenter({ center }) { const map=useMap(); useEffect(()=>{ if(center) map.flyTo(center, 17, {duration:1.2}); },[center,map]); return null; }
function FollowUser({ position, active }) { const map=useMap(); useEffect(()=>{ if(active&&position) map.panTo(position,{animate:true,duration:.45}); },[position,active,map]); return null; }

function MapView({ landmarks, selected, onSelect, userPosition, mapCenter, routeCoordinates, navigating }) {
  return <MapContainer center={mapCenter || defaultCenter} zoom={15} scrollWheelZoom className="leaflet-map">
    <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
    <Recenter center={mapCenter} />
    <FollowUser position={userPosition} active={navigating} />
    {landmarks.filter(p=>Number.isFinite(Number(p.lat)) && Number.isFinite(Number(p.lng))).map(p=><Marker key={p.id} position={[Number(p.lat),Number(p.lng)]} icon={selected?.name===p.name?selectedPinIcon:pinIcon} eventHandlers={{click:()=>onSelect(p)}}><Popup><b>{p.name}</b><br/>{p.category || 'Campus point'}</Popup></Marker>)}
    {routeCoordinates?.length>1 && <Polyline positions={routeCoordinates} pathOptions={{color:'#1d7454',weight:6,opacity:.88}}/>}
    {userPosition && <Marker position={userPosition} icon={navigating?explorerIcon:userLocationIcon}><Popup>{navigating?'You are here — explorer moving with your GPS':'Your current location'}</Popup></Marker>}
  </MapContainer>;
}

export default function App() {
  const [profile,setProfile]=useState(()=>isSupabaseConfigured?null:read('nsuk_profile',null));
  const [name,setName]=useState('');
  const [email,setEmail]=useState('');
  const [password,setPassword]=useState('');
  const [authMode,setAuthMode]=useState('signup');
  const [authLoading,setAuthLoading]=useState(false);
  const [cloudUserId,setCloudUserId]=useState(null);
  const [cloudReady,setCloudReady]=useState(false);
  const [tab,setTab]=useState('Explore');
  const [query,setQuery]=useState('');
  const [faculties]=useState(seedFaculties);
  const [landmarks,setLandmarks]=useState(loadCampusPins);
  const [selected,setSelected]=useState(null);
  const [expandedFaculty,setExpandedFaculty]=useState(null);
  const [userPosition,setUserPosition]=useState(null);
  const [mapCenter,setMapCenter]=useState(defaultCenter);
  const [notice,setNotice]=useState('');
  const [showAdd,setShowAdd]=useState(false);
  const [pointName,setPointName]=useState('');
  const [pointLat,setPointLat]=useState('');
  const [pointLng,setPointLng]=useState('');
  const [placeSearch,setPlaceSearch]=useState('');
  const [placeResults,setPlaceResults]=useState([]);
  const [searchingPlaces,setSearchingPlaces]=useState(false);
  const [placeSearchError,setPlaceSearchError]=useState('');
  const [selectedPlace,setSelectedPlace]=useState(null);
  const [pointCategory,setPointCategory]=useState('Faculty');
  const [points,setPoints]=useState(()=>read('nsuk_points',0));
  const [completed,setCompleted]=useState(()=>read('nsuk_completed',[]));
  const [mobileMenu,setMobileMenu]=useState(false);
  const [route,setRoute]=useState(null);
  const [routeLoading,setRouteLoading]=useState(false);
  const [navigating,setNavigating]=useState(false);
  const [navPosition,setNavPosition]=useState(null);
  const [nextInstruction,setNextInstruction]=useState('');
  const [remainingDistance,setRemainingDistance]=useState(0);
  const [remainingTime,setRemainingTime]=useState(0);
  const [speedKmh,setSpeedKmh]=useState(0);
  const [offRoute,setOffRoute]=useState(false);
  const [routeProgress,setRouteProgress]=useState(0);
  const rerouteAt=useRef(0);
  const spokenInstruction=useRef('');
  const guidanceVoice=useRef(null);

  useEffect(()=>{ write('nsuk_landmarks',landmarks); },[landmarks]);
  useEffect(()=>{ write('nsuk_points',points); },[points]);
  useEffect(()=>{ write('nsuk_completed',completed); },[completed]);

  async function loadCloudAccount(user){
    if(!user||!supabase)return;
    setCloudReady(false);
    const metadataName=user.user_metadata?.display_name||user.user_metadata?.full_name||'';
    const [{data:profileRow,error:profileError},{data:progressRow,error:progressError}]=await Promise.all([
      supabase.from('profiles').select('display_name,email').eq('id',user.id).maybeSingle(),
      supabase.from('explorer_progress').select('points,completed_challenges,saved_map_points').eq('user_id',user.id).maybeSingle()
    ]);
    if(profileError||progressError){setNotice('Your account is signed in, but cloud data could not be loaded. Check that the Supabase database setup has been run.');return;}
    const localProfile=read('nsuk_profile',null);
    const cloudProfile={name:profileRow?.display_name||metadataName||user.email?.split('@')[0]||'Explorer',email:user.email||profileRow?.email||''};
    setProfile(cloudProfile);write('nsuk_profile',cloudProfile);
    let cloudPoints=Number(progressRow?.points)||0;
    let cloudCompleted=Array.isArray(progressRow?.completed_challenges)?progressRow.completed_challenges:[];
    let cloudMapPoints=Array.isArray(progressRow?.saved_map_points)?progressRow.saved_map_points:[];
    const belongsToSameEmail=localProfile?.email?.toLowerCase()===String(user.email||'').toLowerCase();
    const localPoints=Number(read('nsuk_points',0))||0;
    const localCompleted=read('nsuk_completed',[]);
    const localMapPoints=read('nsuk_landmarks',[]);
    const cloudIsEmpty=cloudPoints===0&&cloudCompleted.length===0&&cloudMapPoints.length===0;
    if(cloudIsEmpty&&belongsToSameEmail&&(localPoints>0||localCompleted.length>0||localMapPoints.length>0)){
      cloudPoints=localPoints;cloudCompleted=localCompleted;cloudMapPoints=localMapPoints;
      const {error}=await supabase.from('explorer_progress').upsert({user_id:user.id,points:cloudPoints,completed_challenges:cloudCompleted,saved_map_points:cloudMapPoints,updated_at:new Date().toISOString()},{onConflict:'user_id'});
      if(error){setNotice('Signed in, but your existing device progress could not be transferred yet.');return;}
      setNotice('Your existing progress has been transferred to your account.');
    }
    setPoints(cloudPoints);setCompleted(cloudCompleted);
    const bundled=loadCampusPins();
    const merged=[...bundled,...cloudMapPoints].reduce((all,p)=>{const key=String(p.name||'').toLowerCase();const i=all.findIndex(x=>String(x.name||'').toLowerCase()===key);if(i>=0)all[i]=p;else all.push(p);return all;},[]);
    setLandmarks(merged);
    setCloudUserId(user.id);setCloudReady(true);
  }

  useEffect(()=>{
    if(!isSupabaseConfigured||!supabase)return;
    let active=true;
    supabase.auth.getSession().then(({data,error})=>{
      if(!active)return;
      if(error){setNotice('Could not restore your account session. Please sign in again.');return;}
      if(data.session?.user)loadCloudAccount(data.session.user);
      else{setProfile(null);setCloudUserId(null);setCloudReady(false);}
    });
    const {data:{subscription}}=supabase.auth.onAuthStateChange((_event,session)=>{
      if(!active)return;
      if(session?.user)loadCloudAccount(session.user);
      else{setProfile(null);setCloudUserId(null);setCloudReady(false);}
    });
    return()=>{active=false;subscription.unsubscribe();};
  },[]);

  useEffect(()=>{
    if(!isSupabaseConfigured||!supabase||!cloudUserId||!cloudReady)return;
    const timer=setTimeout(async()=>{
      const {error}=await supabase.from('explorer_progress').upsert({user_id:cloudUserId,points,completed_challenges:completed,saved_map_points:landmarks,updated_at:new Date().toISOString()},{onConflict:'user_id'});
      if(error)setNotice('Cloud sync is temporarily unavailable. Your progress remains saved on this device for now.');
    },450);
    return()=>clearTimeout(timer);
  },[points,completed,landmarks,cloudUserId,cloudReady]);
  const filtered=useMemo(()=>faculties.filter(f=>f.name.toLowerCase().includes(query.toLowerCase())),[faculties,query]);
  const filteredLandmarks=useMemo(()=>landmarks.filter(p=>p.name.toLowerCase().includes(query.toLowerCase())),[landmarks,query]);

  async function login(e){
    e.preventDefault();
    if(!isSupabaseConfigured||!supabase){setNotice('Online accounts are not configured yet. Please try again after the app update is deployed.');return;}
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||!password){setNotice('Enter a valid email address and password.');return;}
    if(authMode==='signup'&&!name.trim()){setNotice('Enter your name to create an account.');return;}
    setAuthLoading(true);setNotice('');
    try{
      if(authMode==='signup'){
        const {data,error}=await supabase.auth.signUp({email:email.trim().toLowerCase(),password,options:{data:{display_name:name.trim()},emailRedirectTo:'https://learningnikki.github.io/NSUK-AR-Campus-Explorer/'}});
        if(error)throw error;
        if(!data.session){setNotice('Account created. Check your email for the confirmation link, then return here and sign in.');setAuthMode('signin');}
        else setNotice('Account created successfully. Welcome to NSUK Campus Explorer!');
      }else{
        const {error}=await supabase.auth.signInWithPassword({email:email.trim().toLowerCase(),password});
        if(error)throw error;
        setNotice('Signed in successfully. Loading your saved progress…');
      }
    }catch(error){setNotice(error.message||'Could not complete sign in. Please try again.');}
    finally{setAuthLoading(false);}
  }
  function locate(){ if(!navigator.geolocation){setNotice('Location is not supported on this device.');return;} setNotice('Requesting your location…'); navigator.geolocation.getCurrentPosition(pos=>{const c=[pos.coords.latitude,pos.coords.longitude];setUserPosition(c);setMapCenter(c);setNotice('Your current location is shown on the map. You completed the GPS discovery task!');awardQuest('map');},()=>setNotice('Location permission was not granted. You can still explore the map.'),{enableHighAccuracy:true,timeout:12000}); }
  async function searchCampusPlace(e){e.preventDefault();const term=placeSearch.trim();if(!term){setPlaceSearchError('Enter a building or place name to search.');return;}setSearchingPlaces(true);setPlaceSearchError('');setPlaceResults([]);setSelectedPlace(null);try{const q=encodeURIComponent(term+', Nasarawa State University, Keffi, Nigeria');const url='https://photon.komoot.io/api/?lang=en&limit=8&lat=8.84&lon=7.90&q='+q;const response=await fetch(url,{headers:{Accept:'application/geo+json'}});if(!response.ok)throw new Error('Map search is temporarily unavailable.');const data=await response.json();const local=(data.features||[]).filter(feature=>{const coords=feature.geometry?.coordinates||[];const lng=Number(coords[0]),lat=Number(coords[1]);return Number.isFinite(lat)&&Number.isFinite(lng)&&lat>=8.70&&lat<=8.95&&lng>=7.75&&lng<=8.02;}).map(feature=>{const props=feature.properties||{};const coords=feature.geometry.coordinates;const name=props.name||props.street||props.locality||term;const area=[props.street,props.district,props.city,props.state,props.country].filter(Boolean).join(', ');return {place_id:String(props.osm_type||'place')+'-'+String(props.osm_id||name),name,display_name:[name,area].filter(Boolean).join(', '),lat:String(coords[1]),lon:String(coords[0])};});setPlaceResults(local);if(!local.length)setPlaceSearchError('No matching mapped place was found around Keffi. Try a shorter name, or use a confirmed pin on the map.');}catch(err){setPlaceSearchError(err.message||'Could not search the map. Check your internet connection and try again.');}finally{setSearchingPlaces(false);}}
  function choosePlace(item){setSelectedPlace(item);setPointName(item.name||placeSearch.trim());setPointLat(String(Number(item.lat)));setPointLng(String(Number(item.lon)));setPlaceSearchError('');}
  function addPoint(e){e.preventDefault();const lat=Number(pointLat),lng=Number(pointLng);if(!pointName.trim()||!Number.isFinite(lat)||!Number.isFinite(lng)||lat < -90||lat>90||lng < -180||lng>180){setNotice('Choose a map search result or enter valid coordinates.');return;}const p={id:crypto.randomUUID(),name:pointName.trim(),lat,lng,category:pointCategory,source:selectedPlace?.display_name||'Coordinates entered locally',coordinateStatus:selectedPlace?'OpenStreetMap search result — requires on-site confirmation':'Manually entered — requires confirmation'};setLandmarks(v=>[...v,p]);setSelected(p);setMapCenter([lat,lng]);setShowAdd(false);setPointName('');setPointLat('');setPointLng('');setPlaceSearch('');setPlaceResults([]);setSelectedPlace(null);setNotice('Map point saved on this device. Search result source: Photon / OpenStreetMap. Confirm the pin is on the correct building before relying on directions.');}
  async function findFacultyOnline(f){
    const existing=landmarks.find(p=>p.name.toLowerCase()===f.name.toLowerCase()&&Number.isFinite(Number(p.lat))&&Number.isFinite(Number(p.lng)));
    if(existing){await previewDirections(existing);return;}
    setNotice('Searching OpenStreetMap for '+f.name+'…');
    try{
      const q=encodeURIComponent(f.name+', Nasarawa State University, Keffi, Nigeria');
      const response=await fetch('https://photon.komoot.io/api/?lang=en&limit=10&lat=8.84&lon=7.90&q='+q,{headers:{Accept:'application/geo+json'}});
      if(!response.ok)throw new Error('The online map search is temporarily unavailable.');
      const data=await response.json();
      const tokens=f.name.toLowerCase().replace(/^faculty of /,'').split(/\\s+/).filter(t=>t.length>2);
      const candidates=(data.features||[]).map(feature=>{
        const coords=feature.geometry?.coordinates||[];
        const lng=Number(coords[0]),lat=Number(coords[1]),props=feature.properties||{};
        const title=String(props.name||'').toLowerCase();
        const inKeffi=lat>=8.70&&lat<=8.95&&lng>=7.75&&lng<=8.02;
        const matches=tokens.every(token=>title.includes(token));
        return {feature,lat,lng,props,title,inKeffi,matches};
      }).filter(x=>x.inKeffi&&x.matches);
      if(candidates.length){
        const hit=candidates[0],coords=hit.feature.geometry.coordinates;
        const p={id:crypto.randomUUID(),name:f.name,lat:Number(coords[1]),lng:Number(coords[0]),category:'Faculty',source:'Photon / OpenStreetMap online map result',coordinateStatus:'Online map candidate — not independently field-verified'};
        setLandmarks(v=>[...v.filter(item=>item.name.toLowerCase()!==f.name.toLowerCase()),p]);
        setNotice('Found an online map location for '+f.name+'. It is marked as an unverified map candidate.');
        await previewDirections(p);
        return;
      }
      setPointName(f.name);setPointCategory('Faculty');setPlaceSearch(f.name);setPlaceResults([]);setSelectedPlace(null);setPointLat('');setPointLng('');setShowAdd(true);
      setNotice('No exact faculty pin was returned by the online map. Choose the matching search result; you will not need to type coordinates.');
    }catch(err){
      setPointName(f.name);setPointCategory('Faculty');setPlaceSearch(f.name);setShowAdd(true);
      setNotice(err.message||'Could not look up this faculty online. Try the map search instead.');
    }
  }
  async function previewDirections(p){if(!p)return;setTab('Explore');if(!Number.isFinite(Number(p.lat))||!Number.isFinite(Number(p.lng))){setNotice('This destination does not have verified map coordinates yet.');return;}setSelected(p);setRouteLoading(true);setNavigating(false);setRoute(null);setOffRoute(false);try{let start=userPosition;if(!start&&navigator.geolocation){start=await new Promise((resolve,reject)=>navigator.geolocation.getCurrentPosition(pos=>resolve([pos.coords.latitude,pos.coords.longitude]),reject,{enableHighAccuracy:true,timeout:12000}));setUserPosition(start);}if(!start)throw new Error('Allow location access so the app can calculate a route from where you are.');const result=await getWalkingRoute(start,[Number(p.lat),Number(p.lng)]);setRoute({...result,destination:p,origin:start});setMapCenter(start);setRemainingDistance(result.distance);setRemainingTime(result.duration);setRouteProgress(0);setNextInstruction(result.steps[0]?.instruction||'Start walking');}catch(err){setNotice(err.message||'Could not calculate the route.');}finally{setRouteLoading(false);}}
  function stopGuidanceVoice(){if(guidanceVoice.current){try{guidanceVoice.current.pause?.();}catch(e){}try{guidanceVoice.current.currentTime=0;}catch(e){}guidanceVoice.current=null;}if('speechSynthesis' in window){try{window.speechSynthesis.cancel();}catch(e){}}}
  function sayGuidance(message){if(!message||spokenInstruction.current===message)return;spokenInstruction.current=message;stopGuidanceVoice();guidanceVoice.current=playBuddyVoice(message);}
  function startJourney(){if(!route)return;spokenInstruction.current='';stopGuidanceVoice();setNavigating(true);setNavPosition(userPosition||route.origin);setMapCenter(userPosition||route.origin);setNotice('Journey started. Follow the green route and keep your location enabled.');sayGuidance(route.steps[0]?.instruction||'Start walking');}
  function stopJourney(){setNavigating(false);setOffRoute(false);stopGuidanceVoice();spokenInstruction.current='';setNotice('Journey paused.');}
  async function recalculateRoute(position){if(!route||Date.now()-rerouteAt.current<15000)return;rerouteAt.current=Date.now();try{const updated=await getWalkingRoute(position,[Number(route.destination.lat),Number(route.destination.lng)]);setRoute({...updated,destination:route.destination,origin:position});setRemainingDistance(updated.distance);setRemainingTime(updated.duration);setRouteProgress(0);setOffRoute(false);setNextInstruction(updated.steps[0]?.instruction||'Continue walking');sayGuidance('Route updated. '+(updated.steps[0]?.instruction||'Continue walking'));}catch{setNotice('You are off route. Please return to the green path; route recalculation is unavailable.');}}
  useEffect(()=>{if(!navigating||!route||!navigator.geolocation)return;const watch=navigator.geolocation.watchPosition(pos=>{const c=[pos.coords.latitude,pos.coords.longitude];setNavPosition(c);setUserPosition(c);const speed=Math.max(0,(pos.coords.speed||0)*3.6);setSpeedKmh(speed);let best=Infinity,bestIndex=0;route.coordinates.forEach((pt,i)=>{const d=haversine(c,pt);if(d<best){best=d;bestIndex=i;}});const progress=route.coordinates.length>1?bestIndex/(route.coordinates.length-1):0;setRouteProgress(progress);const remaining=route.distance*(1-progress);setRemainingDistance(remaining);const seconds=speed>0.5?remaining/(speed/3.6):remaining/1.2;setRemainingTime(seconds);const wrong=best>45;setOffRoute(wrong);if(wrong){sayGuidance('You are moving away from the route. Please turn back toward the green path.');recalculateRoute(c);return;}const steps=route.steps||[];const upcoming=steps.find(st=>st.type!=='arrive'&&st.routeIndex>=bestIndex&&haversine(c,st.location)>18);if(upcoming){setNextInstruction(upcoming.instruction);if(haversine(c,upcoming.location)<35)sayGuidance(upcoming.instruction);}else if(remaining<35){const arrival=steps.find(st=>st.type==='arrive');const message=arrival?.instruction||'You are almost at your destination.';setNextInstruction(message);if(arrival&&haversine(c,arrival.location)<35)sayGuidance(message);}else{setNextInstruction('Continue along the mapped route');}if(remaining<18){setNavigating(false);setRouteProgress(1);setRemainingDistance(0);setRemainingTime(0);sayGuidance('You have arrived at '+route.destination.name+'.');setNotice('You have arrived at '+route.destination.name+'. You earned journey achievement points!');awardQuest('journey');}},()=>setNotice('GPS signal lost. Check that location permission is enabled.'),{enableHighAccuracy:true,maximumAge:1500,timeout:12000});return()=>navigator.geolocation.clearWatch(watch);},[navigating,route]);
  const quests=[{id:'profile',title:'Campus Ready',detail:'Create your explorer profile to begin your campus adventure.',reward:20,requirement:'Complete your profile'},{id:'map',title:'GPS Explorer',detail:'Use the Locate Me button and allow your device to find your real GPS position.',reward:20,requirement:'Successfully get a GPS location'},{id:'journey',title:'Journey Finisher',detail:'Choose a faculty, start a route and physically reach the destination with GPS tracking.',reward:40,requirement:'Arrive at a selected destination'}];
  function awardQuest(id){const quest=quests.find(q=>q.id===id);if(!quest||completed.includes(id))return;setCompleted(v=>v.includes(id)?v:[...v,id]);setPoints(v=>v+quest.reward);setNotice('Achievement unlocked: '+quest.title+'! +'+quest.reward+' points ⭐');}
   // Existing explorers also receive the one-time profile achievement after this update.
   useEffect(()=>{if(profile)awardQuest('profile');},[profile]);
  const badges=[{name:'Little Explorer',emoji:'🌱',threshold:20,description:'Earn your first 20 points'},{name:'Campus Adventurer',emoji:'🧭',threshold:40,description:'Earn 40 points'},{name:'NSUK Star',emoji:'🌟',threshold:60,description:'Earn 60 points'},{name:'Campus Legend',emoji:'👑',threshold:80,description:'Earn 80 points'}];
  const unlockedBadges=badges.filter(b=>points>=b.threshold);
  const nav=[['Explore',Compass],['Faculties',GraduationCap],['Challenges',Trophy],['My Profile',UserRound]];
  if(!profile)return <main className="login-screen"><div className="login-card"><div className="brand-mark"><Compass size={27}/></div><div className="eyebrow">NASARAWA STATE UNIVERSITY, KEFFI</div><h1>Your campus.<br/><em>Your adventure.</em></h1><p className="muted">Discover places, explore faculties and learn the story of your university.</p><form onSubmit={login} className="login-form">{authMode==='signup'&&<label>Your name<input value={name} onChange={e=>setName(e.target.value)} placeholder="Enter your name" required /></label>}<label>Email address<input value={email} onChange={e=>setEmail(e.target.value)} type="email" placeholder="you@example.com" autoComplete="email" required /></label><label>Password<input value={password} onChange={e=>setPassword(e.target.value)} type="password" autoComplete={authMode==='signup'?'new-password':'current-password'} placeholder="At least 6 characters" minLength={6} required /></label><button className="primary full" type="submit" disabled={authLoading}>{authLoading?(authMode==='signup'?'Creating account…':'Signing in…'):(authMode==='signup'?'Create account':'Sign in')} <ArrowUpRight size={17}/></button></form><button className="text-link auth-switch" type="button" onClick={()=>{setAuthMode(authMode==='signup'?'signin':'signup');setNotice('');}}>{authMode==='signup'?'Already have an account? Sign in':'New here? Create an account'}</button><div className="privacy-note"><LockKeyhole size={14}/> Your account and progress are securely saved online and can be accessed on another device.</div>{notice&&<div className="notice">{notice}</div>}</div><div className="login-art"><div className="orbit orbit-one"/><div className="orbit orbit-two"/><div className="art-label">DISCOVER <span>•</span> LEARN <span>•</span> EXPLORE</div><div className="art-compass"><Compass size={130} strokeWidth={0.8}/></div><div className="art-caption">A new way to experience campus.</div></div></main>;

  return <div className="app-shell">
    <aside className={'sidebar '+(mobileMenu?'open':'')}><div className="side-brand"><div className="brand-mark small"><Compass size={21}/></div><div><b>NSUK</b><span>CAMPUS EXPLORER</span></div><button className="icon-btn close-menu" onClick={()=>setMobileMenu(false)}><X size={19}/></button></div><div className="side-label">MENU</div><nav>{nav.map(([label,Icon])=><button key={label} className={'nav-link '+(tab===label?'active':'')} onClick={()=>{setTab(label);setMobileMenu(false);}}><Icon size={18}/>{label}{label==='Challenges'&&<span className="nav-count">{completed.length}</span>}</button>)}</nav><div className="sidebar-bottom"><div className="mini-profile"><div className="avatar">{profile.name.charAt(0).toUpperCase()}</div><div><b>{profile.name}</b><span>Campus explorer</span></div></div><div className="side-foot">NSUK • KEFFI, NIGERIA</div></div></aside>
    <main className="main-area"><header className="topbar"><button className="icon-btn menu-toggle" onClick={()=>setMobileMenu(true)}><Menu size={20}/></button><div className="crumb">NSUK <span>/</span> {tab.toUpperCase()}</div><div className="top-actions"><div className="points-pill"><Trophy size={15}/>{points} pts</div><button className="avatar top-avatar" onClick={()=>setTab('My Profile')}>{profile.name.charAt(0).toUpperCase()}</button></div></header>
      <div className="page-content">
      {tab==='Explore'&&<><section className="welcome-row"><div><div className="eyebrow">WELCOME BACK, {profile.name.split(' ')[0].toUpperCase()}</div><h1>Where to <em>next?</em></h1><p className="muted">Explore the campus, find your way and uncover new stories.</p></div><button className="outline" onClick={locate}><LocateFixed size={17}/> Locate me</button></section>
        <section className="stats-grid"><div className="stat-card"><div className="stat-icon green"><MapPin size={18}/></div><div><strong>{landmarks.length}</strong><span>Saved map points</span></div></div><div className="stat-card"><div className="stat-icon gold"><Trophy size={18}/></div><div><strong>{points}</strong><span>Explorer points</span></div></div><div className="stat-card"><div className="stat-icon lilac"><CheckCircle2 size={18}/></div><div><strong>{completed.length}/{quests.length}</strong><span>Challenges done</span></div></div></section>
        <section className="map-section"><div className="section-heading"><div><div className="eyebrow">LIVE CAMPUS MAP</div><h2>Explore the grounds</h2></div><button className="outline small-btn" onClick={()=>setShowAdd(true)}><Plus size={16}/> Add map point</button></div><div className="map-wrap"><MapView landmarks={landmarks} selected={selected} onSelect={setSelected} userPosition={navigating?navPosition:userPosition} mapCenter={mapCenter} routeCoordinates={route?.coordinates} navigating={navigating}/><div className="map-overlay"><span className="live-dot"/> OPENSTREETMAP</div><button className="map-locate" onClick={locate}><LocateFixed size={18}/></button></div><div className="map-footnote"><span><MapPin size={14}/> {landmarks.length} locally saved points</span><span>Public map pins are preloaded where listings are available; some still need on-site confirmation.</span></div>{selected&&<div className="destination-card"><div className="destination-heading"><div><span className="eyebrow">SELECTED DESTINATION</span><h3>{selected.name}</h3><span className="destination-campus">{faculties.find(f=>f.name===selected.name)?.campus||selected.category||'Campus location'}</span></div><button className="icon-btn" onClick={()=>setSelected(null)} aria-label="Close destination details"><X size={18}/></button></div><p>{faculties.find(f=>f.name===selected.name)?.description||'Explore this saved campus location.'}</p><div className="destination-meta"><MapPin size={14}/><span><b>{Number(selected.lat).toFixed(6)}, {Number(selected.lng).toFixed(6)}</b><br/>{selected.coordinateStatus||'Map location; confirm the exact building position on site.'}</span></div><button className="primary full" onClick={()=>previewDirections(selected)} disabled={routeLoading}>{routeLoading?'Preparing route…':'Preview route to this destination'} <Navigation size={16}/></button></div>}{route&&<div className="navigation-panel"><div className="navigation-top"><div><span className="eyebrow">{navigating?'LIVE WALKING NAVIGATION':'YOUR WALKING ROUTE'}</span><h3>{route.destination.name}</h3></div><button className="icon-btn" onClick={()=>{stopJourney();setRoute(null);}}><X size={18}/></button></div><div className="navigation-stats"><div><b>{(remainingDistance/1000).toFixed(2)} km</b><span>Distance left</span></div><div><b>{Math.max(1,Math.ceil(remainingTime/60))} min</b><span>Estimated time</span></div><div><b>{speedKmh.toFixed(1)} km/h</b><span>Your pace</span></div></div><div className="route-progress"><span style={{width:(routeProgress*100)+'%'}}/></div><div className={'next-direction '+(offRoute?'wrong-way':'')}><Navigation size={19}/><div><b>{offRoute?'You are off the route':nextInstruction||'Follow the green route'}</b><span>{offRoute?'Turn back toward the green line. We are trying to recalculate.':'Keep your phone location enabled for live guidance.'}</span></div></div>{!navigating?<button className="primary full" disabled={routeLoading} onClick={startJourney}>Start journey <Navigation size={16}/></button>:<button className="outline full" onClick={stopJourney}>Pause journey</button>}</div>}</section>
        <section className="bottom-grid"><div className="panel"><div className="section-heading compact"><div><div className="eyebrow">QUICK ACCESS</div><h2>Find a faculty</h2></div><button className="text-link" onClick={()=>setTab('Faculties')}>View all <ChevronRight size={15}/></button></div><div className="quick-faculties">{faculties.slice(0,4).map(f=><button className="quick-faculty" key={f.id} onClick={()=>{setTab('Faculties');setQuery(f.name);}}><span className="faculty-monogram">{f.short}</span><span>{f.name}</span><ChevronRight size={15}/></button>)}</div></div><div className="panel quest-panel"><div className="eyebrow">YOUR NEXT MISSION</div><div className="quest-title"><div className="quest-icon"><Target size={22}/></div><div><h2>Campus Ready</h2><p className="muted">Complete your explorer profile and start your journey.</p></div></div><button className="primary" onClick={()=>setTab('Challenges')}>View challenges <ArrowUpRight size={16}/></button></div></section>
      </>}
      {tab==='Faculties'&&<><section className="welcome-row"><div><div className="eyebrow">CAMPUS DIRECTORY</div><h1>Explore <em>faculties.</em></h1><p className="muted">Browse faculty profiles and use public map listings or online place search to preview directions.</p></div></section><div className="search-box"><Search size={18}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search faculties or saved map points…"/></div><div className="faculty-grid">{filtered.map((f,i)=><article className="faculty-card faculty-card-clickable" key={f.id} role="button" tabIndex={0} onClick={()=>findFacultyOnline(f)} onKeyDown={e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();findFacultyOnline(f);}}}><div className="faculty-photo">{f.image?<><div className="faculty-photo-fallback"><GraduationCap size={34}/><span>{f.short}</span></div><img src={f.image} alt={f.name+' building at Nasarawa State University, Keffi'} loading="lazy" onError={e=>{e.currentTarget.style.display='none';}}/><span className="photo-credit">Photo: {f.imageCredit}</span></>:<div className="faculty-photo-fallback no-photo"><GraduationCap size={34}/><b>{f.short}</b><span>Faculty photo coming soon</span></div>}</div><div className="faculty-card-content"><div className="faculty-card-top"><span className="faculty-monogram large">{f.short}</span><span className="status-tag">{f.campus}</span></div><h3>{f.name}</h3><p>{f.description}</p><div className="card-bottom"><span><Navigation size={14}/> Tap to get directions</span></div></div></article>)}</div><div className="panel campus-places-panel"><div className="eyebrow">CAMPUS LIFE & LANDMARKS</div><h2>Find places around campus</h2><p className="muted">Tap a place to search OpenStreetMap for its location. Only a returned map result can be saved as a pin; unverified locations are clearly labelled.</p><div className="campus-place-grid">{['Girls Hostel','Boys Hostel','Sports Complex','School Field','Convocation Square','Main Library','School Clinic','Administrative Block','Extension Area'].map(place=><button className="quick-faculty" key={place} onClick={()=>{const pin=landmarks.find(p=>p.name.toLowerCase()===place.toLowerCase());if(pin){setSelected(pin);setMapCenter([Number(pin.lat),Number(pin.lng)]);setTab('Explore');setNotice(place+' location loaded from a public map listing. Please treat approximate pins as provisional until checked on site.');return;}setPointName(place);setPointCategory(place.toLowerCase().includes('hostel')?'Hostel':place.toLowerCase().includes('field')||place.toLowerCase().includes('sports')?'Sports':'Landmark');setPlaceSearch(place+' NSUK Keffi');setPlaceResults([]);setSelectedPlace(null);setPointLat('');setPointLng('');setShowAdd(true);}}><MapPin size={16}/><span>{place}</span><ChevronRight size={15}/></button>)}</div></div><div className="panel directory-note"><Sparkles size={19}/><div><b>Help complete the campus directory</b><p className="muted">Official faculty descriptions, photos and building coordinates should be confirmed from NSUK sources before publication.</p></div></div>{filteredLandmarks.length>0&&<div className="panel"><h2>Saved map points</h2>{filteredLandmarks.map(p=><div className="saved-row" key={p.id}><MapPin size={17}/><div><b>{p.name}</b><span>{p.category} · {p.lat}, {p.lng}</span></div><button className="text-link" onClick={()=>{setSelected(p);setMapCenter([p.lat,p.lng]);setTab('Explore');previewDirections(p);}}>Directions</button></div>)}</div>}</>}
      {tab==='Challenges'&&<><section className="welcome-row"><div><div className="eyebrow">LEARN AS YOU EXPLORE</div><h1>Campus <em>challenges.</em></h1><p className="muted">Points are earned automatically when you complete real activities. No claiming or collecting rewards manually!</p></div><div className="points-large"><Trophy size={22}/><b>{points}</b><span>TOTAL POINTS</span></div></section><div className="challenge-list">{quests.map((q,i)=><article className="challenge-card" key={q.id}><div className="challenge-number">0{i+1}</div><div className="challenge-info"><span className="eyebrow">{completed.includes(q.id)?'ACHIEVEMENT COMPLETE':'HOW TO UNLOCK'}</span><h3>{q.title}</h3><p>{q.detail}</p><span className="reward"><Award size={14}/> +{q.reward} points</span></div><span className={completed.includes(q.id)?'completed-btn':'quest-locked'}>{completed.includes(q.id)?<><CheckCircle2 size={16}/> Completed</>:<><LockKeyhole size={15}/> Not yet earned</>}</span></article>)}</div><div className="panel directory-note"><Trophy size={19}/><div><b>Badges are automatic achievements</b><p className="muted">Your badges unlock as soon as your total points reach each milestone. Keep exploring to earn them!</p></div></div></>}
      {tab==='My Profile'&&<><section className="welcome-row"><div><div className="eyebrow">EXPLORER ACCOUNT</div><h1>Your <em>profile.</em></h1><p className="muted">Your progress is saved to your account and syncs across devices.</p></div></section><div className="profile-layout"><div className="panel profile-card"><div className="profile-avatar">{profile.name.charAt(0).toUpperCase()}</div><h2>{profile.name}</h2><p className="muted">{profile.email}</p><span className="status-tag">CLOUD ACCOUNT</span><div className="profile-stats"><div><b>{points}</b><span>Points</span></div><div><b>{completed.length}</b><span>Challenges</span></div><div><b>{landmarks.length}</b><span>Map points</span></div></div><button className="outline full" onClick={async()=>{if(supabase)await supabase.auth.signOut();localStorage.removeItem('nsuk_profile');setCloudUserId(null);setCloudReady(false);setProfile(null);}}> <LogOut size={16}/> Sign out</button></div><div className="panel badge-panel"><div className="eyebrow">YOUR TROPHY SHELF</div><h2>Achievements & badges</h2><p className="muted">Badges unlock automatically when you reach the required points. No manual collection.</p><div className="badge-grid">{badges.map(b=><div className={'achievement-badge '+(points>=b.threshold?'unlocked':'locked')} key={b.name}><span className="achievement-emoji">{b.emoji}</span><b>{b.name}</b><small>{b.description}</small><span className="badge-threshold">{points>=b.threshold?'UNLOCKED':'🔒 '+b.threshold+' pts'}</span></div>)}</div><p className="badge-progress">{unlockedBadges.length} of {badges.length} badges unlocked · {Math.max(0,(badges.find(b=>points<b.threshold)?.threshold||badges[badges.length-1].threshold)-points)} points to next badge</p></div><div className="panel profile-info"><div className="eyebrow">ABOUT YOUR DATA</div><h2>Private by design.</h2><p className="muted">Your account is managed by Supabase Authentication. Your points, completed challenges and saved map points are stored in a private cloud database and sync when you sign in on another device.</p><div className="privacy-row"><LockKeyhole size={17}/><span>Each account can access only its own progress</span></div><div className="privacy-row"><MapIcon size={17}/><span>Map tiles require an internet connection</span></div><div className="privacy-row"><Navigation size={17}/><span>GPS access requires your permission</span></div></div></div></>}
      <CampusBuddy explorerName={profile.name} />
      {notice&&<div className="toast" role="status">{notice}<button onClick={()=>setNotice('')}><X size={15}/></button></div>}
      </div><footer className="footer">NSUK CAMPUS EXPLORER <span>Built for learning, discovery and campus navigation.</span></footer>
    </main>
    {showAdd&&<div className="modal-backdrop" onClick={()=>setShowAdd(false)}><div className="modal" onClick={e=>e.stopPropagation()}><div className="modal-head"><div><div className="eyebrow">CAMPUS MAP</div><h2>Add a map point</h2></div><button className="icon-btn" onClick={()=>setShowAdd(false)}><X size={18}/></button></div><p className="muted">Search OpenStreetMap for a named place near NSUK. Select the correct result to fill its coordinates automatically. Search results still need checking against the actual building.</p><form onSubmit={searchCampusPlace} className="login-form"><label>Search campus place<input value={placeSearch} onChange={e=>setPlaceSearch(e.target.value)} placeholder="e.g. Main Library or Faculty of Law" /></label><button className="outline full" type="submit" disabled={searchingPlaces}>{searchingPlaces?'Searching map…':'Search map for this place'}</button></form>{placeSearchError&&<p className="muted" role="status">{placeSearchError}</p>}{placeResults.length>0&&<div className="place-results"><b>Choose the matching map result</b>{placeResults.map((item,index)=><button type="button" className="quick-faculty" key={item.place_id} onClick={()=>choosePlace(item)}><span>{item.name||item.display_name}</span><small>{item.display_name}</small></button>)}</div>}{selectedPlace&&<p className="muted">Selected map result: {selectedPlace.display_name}</p>}<form onSubmit={addPoint} className="login-form"><label>Building or place name<input value={pointName} onChange={e=>setPointName(e.target.value)} placeholder="Choose a result above" required/></label><label>Point category<select value={pointCategory} onChange={e=>setPointCategory(e.target.value)}><option>Faculty</option><option>Library</option><option>Administrative</option><option>Landmark</option><option>Other</option></select></label><div className="two-inputs"><label>Latitude<input type="number" step="any" value={pointLat} onChange={e=>setPointLat(e.target.value)} placeholder="Latitude" required/></label><label>Longitude<input type="number" step="any" value={pointLng} onChange={e=>setPointLng(e.target.value)} placeholder="Longitude" required/></label></div><button className="primary full" type="submit">Save map point <CheckCircle2 size={16}/></button></form></div></div>}
  </div>;
}