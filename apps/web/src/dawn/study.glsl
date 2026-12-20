// Optional ride studies. Injected only in development builds, after the opening.
if (chapterT>=.946 && surface==0.){
 vec3 rgb=physical.rgb;
 float l=dot(rgb,vec3(.24,.65,.11));
 vec2 point=sheetPoint.xz+sheetPoint.y*vec2(.3,.9);
 float brush=stipple(floor(point*vec2(4.,25.))) - .5;
 float mass=.5+.5*sin(3.2*sheetPoint.x+sin(sheetPoint.z*4.5)+sheetPoint.y*7.);
 vec3 cool=vec3(.07,.23,.32), gold=vec3(1.,.72,.33);
 float warmth=smoothstep(.32,.88,l);
 vec3 wash=mix(cool,gold,warmth)*.36+rgb*.72;
 wash+=.02*brush+.027*mass;
 if(treatment==3.)return vec4(mix(rgb,wash,.38),physical.a);
 if(treatment==4.){
    vec3 shape=wash*mix(.74,1.1,smoothstep(.28,.33,l+.075*mass));
    return vec4(mix(rgb,shape,.83),physical.a);
 }
 if(treatment==5. && isLeaf>.5){
    vec3 leaf=mix(vec3(.06,.22,.25),vec3(.92,.78,.29),smoothstep(.19,.76,l+mass*.13));
    return vec4(rgb*.65+leaf*.36,physical.a);
 }
}
