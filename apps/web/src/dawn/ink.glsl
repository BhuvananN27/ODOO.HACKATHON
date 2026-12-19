// Runs in display space, after the ACES + sRGB transform and physical fog.
// The plates are display-referred and read without another colour conversion.
varying vec3 sheetPoint;
uniform mat4 illustrator;
uniform sampler2D paperA,paperB,paperC,coachwork;
uniform float hasCoach;
uniform vec3 lightHours;
uniform float chapterT, pigment, surface, treatment, airTime;

float stipple(vec2 st){
  vec3 p=fract(vec3(st.xyx)*.1031);
  p+=dot(p,p.yzx+33.33);
  return fract((p.x+p.y)*p.z);
}
float stroke(float x,float w){return 1.-smoothstep(w,w+.006,abs(x));}

vec4 printFrame(vec4 physical,vec3 n) {
  if(chapterT>=.946) return physical;
  vec3 p=sheetPoint;
  vec4 lens=illustrator*vec4(p,1.);
  vec2 uv=lens.xy/lens.w*.5+.5;
  vec3 v=normalize(cameraPosition-p);
  float grazing=1.-abs(dot(v,n));
  float grain=stipple(floor(uv*vec2(1730.,1080.)))-.5;
  float cut=sin(p.y*36.+p.z*13.)*sin(p.x*16.-p.y*7.);
  float rough=.006*cut+.002*grain;
  float sky=step(16.,length(p));
  float hue=lightHours.z, dusk=lightHours.y;
  float sunlit=max(0.,dot(n,normalize(vec3(-.42,.89,-.25))));
  float y=p.y;
  // A sloping light plane. Eaves are first, then windshield, door,
  // tyre footprints, asphalt. The lamp cones reverse the sweep at night.
  float env=.44-.051*p.x+.01*p.z-.062*y;
  float motor=.641-.112*y-.089*p.x+.066*p.z;
  float arrival=surface<.5 ? mix(clamp(env,.16,.625),.22,sky) : motor;
  if(surface==1.)arrival-=.018;
  if(surface==2.)arrival-=.084;
  if(surface==3.)arrival+=.035;
  if(surface==0. && y<.075)arrival=clamp(.52+.044*p.z-.04*p.x,.37,.72);
  float beam=length(vec2(abs(abs(p.x)-.56),y-.64));
  arrival=mix(arrival,clamp(.26+beam*.13+(1.75-p.z)*.052,.22,.72),hue*.78);
  float f=chapterT-arrival+rough+.024*sunlit;
  float real=smoothstep(-.056,.061,f);
  if(treatment==1.)real=smoothstep(-.065,.12,chapterT-.49+.056*y-.04*p.z);
  if(treatment==2.)real=smoothstep(.15,.62,chapterT+.038*y-.026*p.z);
  real=max(real,smoothstep(.78,.945,chapterT));
  float band=1.-smoothstep(.0,.072,abs(f+.008));
  vec3 ink=vec3(.037,.067,.145);
  vec3 pearl=mix(vec3(1.,.93,.67),vec3(.98,.63,.43),dusk);
  vec3 lit=physical.rgb;
  float lum=dot(lit,vec3(.25,.64,.11));
  float line=clamp(length(fwidth(n))*.66,0.,.79);
  vec3 sketch=mix(ink,vec3(.21,.33,.46),smoothstep(.08,.35,lum));
  sketch=mix(sketch,vec3(.66,.68,.64),smoothstep(.37,.39,lum));
  sketch=mix(sketch,pearl,smoothstep(.67,.7,lum));
  sketch+=.42*(lit-lum);
  sketch=mix(sketch,ink,line*.73);
  if(surface<.5){
    float useArt=pigment;
    // Steep changes in perspective expose pavement behind the cones. Hand the
    // near ground to its own pigment earlier than the vertical architecture.
    float slope=1.-smoothstep(.001,.09,y);
    useArt*=1.-smoothstep(.37,.59,chapterT+slope*.065);
    useArt*=smoothstep(-.07,.008,uv.x)*smoothstep(-.07,.008,1.-uv.x);
    if(treatment==1.)useArt=0.;
    if(useArt>.0){
      // Disocclusion behind the row of three cones. A ray through them must
      // never stamp a second set of cones onto the shutter or pavement.
      vec2 samplePoint=uv;
      if(uv.y<.335 && uv.y>.17 && uv.x>.265 && uv.x<.45){
        float row=clamp(round((uv.x-.31)/.053),0.,2.);
        float centre=.31+.053*row;
        float depth=1.67-.61*row;
        float width=.017+.011*smoothstep(.0,.1,.31-uv.y);
        if(abs(p.z-depth)>.22 && abs(uv.x-centre)<width && uv.y<.324){
          float sideMix=smoothstep(.0,.009,width-abs(uv.x-centre));
          float endMix=smoothstep(.17,.2,uv.y)*(1.-smoothstep(.315,.324,uv.y));
          samplePoint.x=mix(uv.x,.467+(uv.x-centre)*.53,sideMix*endMix);
        }
      }
      vec3 plate=texture2D(paperA,samplePoint).rgb*lightHours.x;
      if(dusk>.0)plate+=texture2D(paperB,samplePoint).rgb*dusk;
      if(hue>.0)plate+=texture2D(paperC,samplePoint).rgb*hue;
      vec2 ray=uv-vec2(.534,.88);
      float sunlight=exp(-length(ray*vec2(1.6,1.))*7.);
      float shimmer=sin(airTime*.75)*.05+.095;
      float shaft=pow(max(0.,cos(atan(ray.y,ray.x)*32.+sin(airTime*.51)*.8)),4.);
      plate+=pearl*sunlight*shimmer*(1.+shaft)*(1.-hue);
      vec3 high=mix(vec3(.11,.54,.79),vec3(.55,.2,.42),dusk);
      high=mix(high,ink*.45,hue);
      plate=mix(plate,high,smoothstep(.922,1.005,uv.y));
      plate=mix(plate,ink,1.-smoothstep(-.005,.084,uv.y));
      sketch=mix(sketch,plate,useArt);
    }
  }else{
    vec3 w=reflect(-v,n);
    float side=abs(n.x);
    float shine=smoothstep(.1,.14,w.y)+.6*smoothstep(.74,.76,w.y);
    float crosshatch=step(.76,fract(dot(uv,vec2(306.,-172.))));
    vec3 skyTint=mix(vec3(.49,.79,.96),vec3(.96,.57,.48),dusk);
    skyTint=mix(skyTint,vec3(.2,.32,.52),hue);
    if(surface==1.){
      float top=smoothstep(.23,.245,n.y);
      float plane=smoothstep(-.17,.05,n.y)*.43+.29*side+.28*top;
      vec3 red=mix(vec3(.27,.028,.086),vec3(.94,.097,.048),plane);
      red+=vec3(.19,.152,.072)*(top+smoothstep(.83,.84,y)*.58);
      float doorY=y-.035*p.z;
      red+=vec3(.095,.008,.02)*step(.44,doorY);
      red+=vec3(.31,.103,.023)*stroke(doorY-.793,.008);
      red=mix(red,vec3(.22,.025,.069),.49*(1.-smoothstep(.18,.5,doorY)));
      red+=vec3(.2,.07,.019)*max(0.,cos(p.z*3.+y*6.))*.39;
      red*=1.-.42*hue;
      float gleam=stroke(w.y-.36+.076*w.z,.021)+.62*stroke(w.y-.51,.01);
      red+=vec3(.23,.08,.043)*shine;
      red=mix(red,pearl,clamp(gleam*.66+.78*smoothstep(.69,.74,grazing),0.,1.));
      red=mix(red,ink,smoothstep(.88,.94,grazing)+.17*crosshatch*(1.-top));
      sketch=mix(red,ink,line*.65);
      sketch+=lit*step(.82,lum)*.35;
    }else if(surface==2.){
      float pane=smoothstep(.5,.8,side);
      float stripe=mix(p.x+1.36*y,p.z+.58*y,pane)-chapterT*1.48;
      float streak=stroke(stripe-.69,.025)+stroke(stripe-.64,.006)+stroke(stripe-1.52,.012);
      float gradient=smoothstep(.78,1.46,y);
      sketch=mix(ink,skyTint,.14+.33*gradient+.17*grazing);
      sketch+=skyTint*.23*step(.75,stripe)*step(stripe,1.);
      sketch+=skyTint*.1*step(.07,stripe)*step(stripe,.59);
      sketch=mix(sketch,pearl,min(1.,streak*.84));
      sketch+=skyTint*.18*smoothstep(.01,.08,abs(w.z))*(1.-gradient);
      sketch*=.85-.35*hue;
      physical.a=mix(.81,physical.a,real);
    }else if(surface==3.){
      sketch=mix(ink*.61,vec3(.21,.25,.33),step(.12,lum));
      sketch=mix(sketch,mix(skyTint,pearl,step(.66,lum)),smoothstep(.34,.38,lum));
      sketch*=1.-line*.6;
    }else{
      sketch=mix(sketch,lit,.56);
    }
    sketch+=.012*grain;
    // The plate projector has the parked car's transform. Confine the second
    // texture to the real car's fragments, and release it before it moves.
    vec2 panel=(uv*vec2(1440.,900.)-vec2(560.,118.))/vec2(768.,432.);
    float lay=hasCoach*(1.-smoothstep(.34,.61,chapterT+(.025*side)));
    if(surface==4.)lay*=1.-smoothstep(.25,.41,chapterT);
    if(lay>.0){
      vec3 paint=texture2D(coachwork,panel).rgb;
      if(surface==2.){
        paint=mix(paint,paint.bgr*vec3(1.2,.68,.68),dusk*.68);
        paint=mix(paint,paint*vec3(.23,.33,.48),hue);
        physical.a=mix(physical.a,.98,lay*(1.-real));
      }else{
        paint*=1.-.18*hue-.04*dusk;
      }
      if(surface==5.)physical.a*=1.-lay;
      sketch=mix(sketch,paint,lay*.98);
    }
  }
  vec3 lightColor=mix(vec3(1.,.56,.15),vec3(1.,.72,.38),hue);
  vec3 result=mix(sketch,lit,real);
  float bounce=exp(-abs(f)*12.)*(1.-smoothstep(.7,.89,chapterT));
  result+=vec3(.19,.067,.012)*bounce*(1.3-hue);

  if(treatment==0.) result+=lightColor*band*(.17+.39*sunlit+.19*grazing)*(1.-smoothstep(.76,.91,chapterT));
  return vec4(result,physical.a);
}
