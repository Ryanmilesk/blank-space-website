import {stack,line,h,txt,pill,btn,field,form,details,progress,notify} from './ui.js';
const pick=(...args)=>{const f=field(...args);f.lastChild.setAttribute('aria-label',args[1]);return f};
const action=(ctx,project)=>async(a,p)=>{await ctx.call('project_plan',a,{project,...p});notify('Project updated');await ctx.render()};
export function roadmap(ctx,project,plan,tasks,entry){
 const save=action(ctx,project),root=stack(),list=stack();
 root.classList.add('project-roadmap');
 const filter=pick('scope','Tasks',['All tasks','My assignments & unassigned']);
 function draw(){
  const phases=plan.phases;
  const current=phases.find(p=>{const rows=tasks.filter(t=>(t.plan_phase||1)===p.number);return !rows.length||rows.some(t=>t.state!=='Done')})||phases.at(-1);
  list.replaceChildren(...phases.map(p=>{
   const all=tasks.filter(t=>(t.plan_phase||1)===p.number),done=all.filter(t=>t.state==='Done').length;
   const visible=all.filter(t=>filter.lastChild.value==='All tasks'||!t.assigned||t.assigned===ctx.state.member.id);
   const phase=details(p.name+' · '+done+'/'+all.length+' completed',all.length&&progress(done,all.length,p.name+' completed tasks'),
    ...visible.map(entry),!visible.length&&txt(all.length?'No matching assignments.':'No tasks in this phase yet.'));
   phase.classList.add('project-phase');phase.dataset.current=String(p.number===current.number);
   phase.open=p.number===current.number||all.some(t=>t.id===location.hash.split('/')[3]);
   if(plan.can_manage)phase.append(details('Manage '+p.name,form([
    field('name','Phase name','text',p.name),field('position','Phase order','number',p.position)
   ],'Save phase',v=>save('phase',{...v,number:p.number}))));
   return phase;
  }));
 }
 filter.onchange=draw;draw();root.append(filter,list);
 if(plan.can_manage)root.append(details('Roadmap settings',form([
  field('name','New phase name'),field('position','New phase order','number',Math.min(20,plan.phases.length+1))
 ],'Add phase',p=>save('phase',p))));
 return root;
}
export function decisionPolls(ctx,project,plan){
 const save=action(ctx,project),root=stack(h('Team decisions'));
 for(const poll of plan.polls){
  const rows=poll.options.map((text,i)=>[String(i+1),text]);
  const result=stack(...poll.options.map((text,i)=>line(txt(text),pill(poll.counts[i]+' vote'+(poll.counts[i]===1?'':'s')))));
  root.append(details(poll.question,result,...(!plan.readonly?[form([
   pick('choice','Your choice',rows,poll.mine?String(poll.mine):'1')
  ],poll.mine?'Update vote':'Vote',p=>save('vote',{...p,id:poll.id}))]:[txt('Archived · voting closed')])));
 }
 if(!plan.polls.length)root.append(txt('No decision polls yet.'));
 if(!plan.readonly){
  const options=field('options','Options · one per line, 2–6','textarea');options.lastChild.maxLength=485;
  root.append(details('Ask the team',form([field('question','Decision question'),options],'Create poll',p=>save('poll',{question:p.question,options:p.options.split('\n').map(v=>v.trim()).filter(Boolean)}))));
 }
 return root;
}
