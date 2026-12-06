'use strict';
const $=id=>document.getElementById(id);
const read=(key,fallback)=>{try{return JSON.parse(localStorage.getItem(key))??fallback}catch{return fallback}};
const save=(key,value)=>{try{localStorage.setItem(key,JSON.stringify(value))}catch{}};
const today=()=>new Date().toLocaleDateString('en-CA');
let usage=read('studygpt-usage',{});if(usage.day!==today())usage={day:today(),count:0};
let chats=read('studygpt-chat',[]),groups=read('studygpt-group',[]);
function render(id,items){const el=$(id);el.replaceChildren();for(const item of items){const p=document.createElement('div');p.className='bubble'+(item.mine?' mine':'');p.textContent=item.text;el.append(p)}el.scrollTop=el.scrollHeight}
function quota(){$('quota').textContent=`Demo answers today: ${usage.count}/10 (this browser only)`}
render('messages',chats);render('groupMessages',groups);quota();
document.querySelectorAll('nav button').forEach(b=>b.addEventListener('click',()=>{document.querySelectorAll('main section').forEach(s=>s.hidden=s.id!==b.dataset.page);document.querySelectorAll('nav button').forEach(x=>x.removeAttribute('aria-current'));b.setAttribute('aria-current','page')}));
$('ask').addEventListener('submit',e=>{e.preventDefault();const q=$('question').value.trim();if(!q)return;if(usage.day!==today())usage={day:today(),count:0};if(usage.count>=10){quota();alert('Daily demo limit reached.');return}chats.push({mine:true,text:q},{mine:false,text:$('lang').value==='ગુજરાતી'?'ડેમો: તમારો પ્રશ્ન મળ્યો છે. સાચું AI હજુ જોડાયું નથી.':'Demo: Your question was received. Live AI is not connected yet.'});usage.count++;save('studygpt-usage',usage);save('studygpt-chat',chats);$('question').value='';render('messages',chats);quota()});
$('groupForm').addEventListener('submit',e=>{e.preventDefault();const text=$('groupText').value.trim();if(!text)return;groups.push({mine:true,text});save('studygpt-group',groups);$('groupText').value='';render('groupMessages',groups)});
