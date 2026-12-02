import Phaser from 'phaser';
import {getLastInputDevice,isCoarseTouchViewport} from './controlPreferences';
import {ControlHintModel,type HintContext} from './controlHintModel';

/** One nonblocking contextual instruction. Encounter objectives own this space first. */
export class LevelOneControlHints {
  private model=new ControlHintModel();
  private container:Phaser.GameObjects.Container;
  private label:Phaser.GameObjects.Text;
  private bg:Phaser.GameObjects.Graphics;
  private current:string|null=null;
  private keyboardUsed=false;
  private onKey=()=>{this.keyboardUsed=true;};
  constructor(private scene:Phaser.Scene,private level:number){
    this.container=scene.add.container(0,0).setScrollFactor(0).setDepth(85).setAlpha(0);
    this.bg=scene.add.graphics();
    this.label=scene.add.text(0,0,'',{fontFamily:'Gochi Hand, sans-serif',fontSize:'18px',align:'center',color:'#fff8dc',stroke:'#181326',strokeThickness:3}).setOrigin(.5);
    this.container.add([this.bg,this.label]);
    window.addEventListener('keydown',this.onKey,true);
  }
  update(context:Omit<HintContext,'device'|'level'>){
    const last=getLastInputDevice(),device=last==='keyboard'&&!this.keyboardUsed&&isCoarseTouchViewport()?'touch':last;
    const hint=this.model.update({...context,device,level:this.level});
    this.current=hint?.id??null;
    const width=this.scene.cameras.main.width;
    this.container.setPosition(width/2,155);
    const text=hint?.text??'';
    if(this.label.text!==text){
      this.label.setWordWrapWidth(Math.min(width-80,660)).setText(text);
      const w=Math.min(width-50,this.label.width+28),h=this.label.height+22;
      this.bg.clear().fillStyle(0x161224,.88).fillRoundedRect(-w/2,-h/2,w,h,10)
        .lineStyle(2,0xffd166,.9).strokeRoundedRect(-w/2,-h/2,w,h,10);
    }
    this.container.setAlpha(context.objective?0:hint?.text.length ? .98 : 0);
  }
  read(){return {id:this.current,text:this.label.text,visible:this.container.alpha>0};}
  destroy(){window.removeEventListener('keydown',this.onKey,true);this.container.destroy();}
}
