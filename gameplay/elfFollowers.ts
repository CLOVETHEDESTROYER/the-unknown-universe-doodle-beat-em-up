export interface ElfFollowInput {now:number;delta:number;x:number;feet:number;vy:number;airborne:boolean;facing:number;cameraLeft:number;cameraWidth:number}
type TrailPoint={at:number;feet:number;vy:number;airborne:boolean};
export interface ElfPose {x:number;feet:number;facing:number;phase:'idle'|'run'|'air'|'land';frame:number;stride:number}
/** Presentation only. The combat runtime retains its original logical anchors. */
export class ElfFollowers {
  private trail:TrailPoint[]=[];
  private poses:ElfPose[]=[];
  private phases=[{air:false,at:0,land:-9999,fall:-9999},{air:false,at:0,land:-9999,fall:-9999}];
  private previousX=0;
  reset(){this.trail=[];this.poses=[];this.phases=[{air:false,at:0,land:-9999,fall:-9999},{air:false,at:0,land:-9999,fall:-9999}];this.previousX=0;}
  update(s:ElfFollowInput):ElfPose[]{
    if(this.poses.length&&Math.abs(s.x-this.previousX)>550)this.reset();
    this.previousX=s.x;
    if(!this.trail.length||this.trail[this.trail.length-1].at!==s.now)this.trail.push({at:s.now,feet:s.feet,vy:s.vy,airborne:s.airborne});
    this.trail=this.trail.filter(p=>p.at>=s.now-600);
    const targets=[s.x-s.facing*105,s.x-s.facing*187];
    const min=s.cameraLeft+72,max=s.cameraLeft+s.cameraWidth-72;
    const correction=Math.max(0,min-Math.min(...targets))-Math.max(0,Math.max(...targets)-max);
    for(let i=0;i<2;i++){
      const target=targets[i]+correction;
      const delayed=s.now-[90,160][i];
      const sample=[...this.trail].reverse().find(p=>p.at<=delayed)??this.trail[0];
      const old=this.poses[i],phase=this.phases[i];
      const x=old?old.x+(target-old.x)*(1-Math.exp(-Math.max(0,s.delta)/120)):target;
      const dx=old?x-old.x:0,stride=(old?.stride??0)+Math.abs(dx);
      if(sample.airborne&&!phase.air){phase.at=s.now;phase.fall=-9999;}
      if(!sample.airborne&&phase.air)phase.land=s.now;
      if(sample.airborne&&sample.vy>=60&&phase.fall<0)phase.fall=s.now;
      phase.air=sample.airborne;
      const moving=Math.abs(dx)>0.3;
      const kind=sample.airborne?'air':s.now-phase.land<180?'land':moving?'run':'idle';
      const frame=kind==='air'?(s.now-phase.at<100?Math.min(1,Math.floor((s.now-phase.at)/50)):sample.vy< -180?2:sample.vy<60?3:s.now-phase.fall<80?4:5)
        :kind==='land'?(s.now-phase.land<90?6:7):kind==='run'?Math.floor(stride/20)%8:Math.floor(s.now/480+i)%2;
      this.poses[i]={x,feet:sample.feet,facing:Math.abs(dx)>1?Math.sign(dx):s.facing,phase:kind,frame,stride};
    }
    // Shift the pair together at an edge, retaining its visual separation.
    const edgeShift=Math.max(0,min-Math.min(...this.poses.map(p=>p.x)))-Math.max(0,Math.max(...this.poses.map(p=>p.x))-max);
    return this.poses.map(p=>({...p,x:p.x+edgeShift}));
  }
}
