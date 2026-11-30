/* Shard — deterministic planner; no game account connection. */
(function(root){
const DAY=86400000, SHIFT=3*3600000; // UTC+9 minus reset 06:00
const n=(x,max=1000000)=>Math.max(0,Math.min(max,Math.floor(Number(x)||0)));
const dayKey=(t=Date.now())=>new Date(t+SHIFT).toISOString().slice(0,10);
const addDay=(d,i)=>new Date(Date.parse(d+'T00:00:00Z')+i*DAY).toISOString().slice(0,10);
const weekKey=d=>addDay(d,-((new Date(d+'T00:00:00Z').getUTCDay()+3)%7));
const dailyNames=['엔케팔린 모듈 제작 1회','경험치 채광 1회 클리어','끈 채광 1회 클리어','임의의 스테이지 2회 클리어','전투 중 적 누적 10명 섬멸'];
const weeklyNames=['경험치 채광 5회 클리어','끈 채광 5회 클리어','임의의 스테이지 10회 클리어','전투 중 적 누적 100명 섬멸','거울 던전 1회 도전'];
const sinners=['이상','파우스트','돈키호테','료슈','뫼르소','홍루','히스클리프','이스마엘','로쟈','싱클레어','오티스','그레고르'];
const defaults=()=>({version:1,level:120,xp:0,cap:120,paid:true,boxes:0,shards:Object.fromEntries(sinners.map(x=>[x,0])),goals:[],catalog:[],daily:[false,false,false,false,false],weekly:[false,false,false,false,false],day:dayKey(),week:weekKey(dayKey()),bonus:3,runs:1,mode:'hard',dailyPlan:true,weeklyPlan:true,minutes:25,hardMinutes:40,deadline:addDay(dayKey(),6),seasonEnd:'',modules:0,track:'',yield:2});
function roll(s,d=dayKey()){if(s.day!==d){s.daily=[false,false,false,false,false];s.day=d;}if(s.week!==weekKey(d)){s.weekly=[false,false,false,false,false];s.bonus=3;s.week=weekKey(d);}return s;}
function allocate(s,boxes=s.boxes,y=s.yield){let stock={...s.shards},pool=n(boxes),result=[];for(const g of s.goals){let cost=n(g.cost),own=Math.min(cost,n(stock[g.sinner])),b=Math.min(pool,Math.ceil((cost-own)/y)),covered=Math.min(cost,own+b*y);stock[g.sinner]=n(stock[g.sinner])-own+Math.max(0,own+b*y-cost);pool-=b;result.push({id:g.id,cost,covered,boxes:b,missing:cost-covered,available:covered>=cost});}return {result,pool,done:result.every(x=>x.available),missing:result.reduce((a,x)=>a+x.missing,0)};}
function trackMap(s){let m={};for(const row of String(s.track||'').split(/[,\n]+/)){let [l,b]=row.split(':').map(Number);if(Number.isInteger(l)&&l>0&&Number.isInteger(b)&&b>=0)m[l]=b;}return m;}
function simulate(s,{runs=s.runs,days=365,start=dayKey(),yield:y=s.yield}={}){let level=n(s.level),xp=n(s.xp,9),boxes=n(s.boxes),bonus=n(s.bonus,3),modules=0,normal=0,hard=0,mins=0,rows=[],eta={},completed=null,track=trackMap(s),lastWeek=weekKey(start);let a=allocate(s,boxes,y);a.result.forEach(x=>{if(x.available)eta[x.id]='now'});if(a.done)completed='now';
function gain(amount){let old=level;xp+=amount;level+=Math.floor(xp/10);xp%=10;boxes+=Math.max(0,level-Math.max(old,n(s.cap)))*(s.paid?3:1);for(let [l,b] of Object.entries(track)){if(+l>old&&+l<=level&&+l<=n(s.cap))boxes+=b;}}
for(let i=0;i<days;i++){let d=addDay(start,i),wk=weekKey(d),exp=0,h=0,nr=n(runs,100);if(wk!==lastWeek){bonus=3;lastWeek=wk;}if(s.seasonEnd&&d>=s.seasonEnd)break;
if(s.dailyPlan)exp+=i===0?s.daily.filter(x=>!x).length*2:10;
if(s.weeklyPlan&&(i===0||wk!==weekKey(addDay(d,-1))))exp+=i===0?s.weekly.filter(x=>!x).length*4:20;
if(bonus&&s.mode!=='none'){if(s.mode==='hard'){exp+=({1:95,2:160,3:225})[bonus];modules+=bonus*6;h=1;bonus=0;}else if(s.mode==='split'){exp+=({1:95,2:80,3:75})[bonus];bonus--;modules+=6;h=1;}else if(s.mode==='normal'){exp+=45;bonus--;modules+=5;h=1;}}
exp+=nr*30;normal+=nr;hard+=h;modules+=nr*5;mins+=nr*n(s.minutes)+(h*(s.mode==='normal'?n(s.minutes):n(s.hardMinutes)));gain(exp);a=allocate(s,boxes,y);a.result.forEach(x=>{if(x.available&&!eta[x.id])eta[x.id]=d;});if(a.done&&!completed)completed=d;rows.push({date:d,exp,level,xp,boxes,modules,normal,hard,mins,missing:a.missing,done:a.done,bonus});}
return {rows,eta,completed,initial:allocate(s,n(s.boxes),y),final:rows.at(-1)||{level,xp,boxes,modules,normal,hard,mins,missing:a.missing,done:a.done}};}
function deadlinePlan(s,date,y=s.yield,start=dayKey()){const days=Math.floor((Date.parse(date+'T00:00:00Z')-Date.parse(start+'T00:00:00Z'))/DAY)+1;if(!Number.isFinite(days)||days<1||days>365)return null;for(let i=0;i<=100;i++){let r=simulate(s,{runs:i,days,start,yield:y});if(r.final.done)return {runs:i,...r};}return null;}
function reward(s,exp){let old=n(s.level);let total=n(s.xp,9)+n(exp);s.level=old+Math.floor(total/10);s.xp=total%10;s.boxes=n(s.boxes)+Math.max(0,s.level-Math.max(old,n(s.cap)))*(s.paid?3:1);let m=trackMap(s);for(let [l,b] of Object.entries(m))if(+l>old&&+l<=s.level&&+l<=s.cap)s.boxes+=b;}
const api={n,dayKey,addDay,weekKey,dailyNames,weeklyNames,sinners,defaults,roll,allocate,simulate,deadlinePlan,reward};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.Engine=api;
})(globalThis);
