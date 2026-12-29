import * as T from 'three';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { Reflector } from 'three/addons/objects/Reflector.js';

function polishedFloor() {
  const base = Reflector.ReflectorShader;
  const shader = {
    ...base,
    vertexShader: 'varying vec2 floorUV;\n' + base.vertexShader.replace('vUv =', 'floorUV=uv; vUv ='),
    fragmentShader: `
      uniform sampler2D tDiffuse;
      varying vec4 vUv;
      varying vec2 floorUV;
      void main(){
        vec2 coord=vUv.xy/vUv.w;
        vec3 light=vec3(0.);
        for(int j=-2;j<=2;j++)for(int i=-1;i<=1;i++){
          light+=texture2D(tDiffuse,coord+vec2(float(i)*.003,float(j)*.005)).rgb;
        }
        light/=15.;
        float fade=1.-smoothstep(.13,.48,length(floorUV-.5));
        float mask=1.-smoothstep(.84,.97,min(light.r,min(light.g,light.b)));
        gl_FragColor=vec4(light,.115*fade*mask);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  };
  const mirror = new Reflector(new T.PlaneGeometry(6,6),{
    shader,textureWidth:512,textureHeight:512,multisample:0,clipBias:.001,
  });
  mirror.material.transparent=true;
  mirror.material.depthWrite=false;
  mirror.renderOrder=-1;
  mirror.rotation.x=-Math.PI/2;
  mirror.position.y=-.004;
  return mirror;
}

function dustMotes() {
  const geometry=new T.BufferGeometry();
  const positions=[];
  for(let i=0;i<180;i++) positions.push(Math.random()*5-2.5,Math.random()*2,Math.random()*4-2);
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  const material=new T.ShaderMaterial({
    uniforms:{seconds:{value:0}},transparent:true,depthWrite:false,
    vertexShader:`
      uniform float seconds;
      varying float opacity;
      void main(){
        vec3 p=position;
        p.y=mod(p.y+seconds*.042,2.);
        p.x+=.12*sin(seconds*.44+p.z*9.);
        opacity=.36*sin(p.y*1.5708);
        vec4 view=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*view;
        gl_PointSize=clamp(12./max(.2,-view.z),1.5,6.);
      }`,
    fragmentShader:`
      varying float opacity;
      void main(){
        float d=length(gl_PointCoord-.5);
        gl_FragColor=vec4(.79,.70,.57,opacity*(1.-smoothstep(.04,.5,d)));
      }`,
  });
  return new T.Points(geometry,material);
}

// Integrate a low layer of haze along the camera ray up to the first solid
// surface. Colour grading happens in linear light before display conversion.
function createPost(renderer,camera){
  const target=new T.WebGLRenderTarget(1,1,{
    type:renderer.extensions.has('EXT_color_buffer_float')?T.HalfFloatType:T.UnsignedByteType,
    depthTexture:new T.DepthTexture(1,1),samples:2,
  });
  const uniforms={
    source:{value:target.texture},depthMap:{value:target.depthTexture},
    invProjection:{value:camera.projectionMatrixInverse},world:{value:camera.matrixWorld},
    haze:{value:0},grade:{value:0},
  };
  const material=new T.ShaderMaterial({
    uniforms,depthTest:false,depthWrite:false,
    vertexShader:`varying vec2 coord;
      void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`
      varying vec2 coord;
      uniform mat4 invProjection,world;
      uniform sampler2D source,depthMap;
      uniform float haze,grade;
      void main(){
        vec3 rgb=texture2D(source,coord).rgb;
        if(haze>0.){
          float depth=texture2D(depthMap,coord).r;
          vec4 view=invProjection*vec4(coord*2.-1.,depth*2.-1.,1.);
          vec3 origin=world[3].xyz;
          vec3 delta=mat3(world)*(view.xyz/view.w);
          vec3 ray=normalize(delta);
          float nearT=max(0.,-dot(origin,ray)-2.7);
          float stepSize=clamp(length(delta)-nearT,0.,5.4)/16.;
          float density=0.;
          for(int i=0;i<16;i++){
            vec3 p=origin+ray*(nearT+stepSize*(float(i)+.5));
            float shape=exp(-dot(p.xz,p.xz)*.37-abs(p.y)*2.8);
            density+=shape*(.83+.17*sin(3.*p.x+5.*p.z))*stepSize;
          }
          rgb=mix(rgb,vec3(.89,.855,.8),1.-exp(-density*haze*.18));
        }
        if(grade!=0.){
          float l=dot(rgb,vec3(.2126,.7152,.0722));
          rgb=mix(vec3(l),rgb,1.055)*vec3(1.+.085*grade,1.,1.-.105*grade);
          rgb=max(vec3(0.),rgb*1.035-.005);
        }
        gl_FragColor=vec4(rgb,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),material);
  const screen=new T.OrthographicCamera(-1,1,1,-1,0,1);
  quad.frustumCulled=false;
  const size=new T.Vector2();
  return {
    render(scene,options){
      renderer.getDrawingBufferSize(size);
      target.setSize(size.x,size.y);
      uniforms.haze.value=Number(options.fog);
      uniforms.grade.value=options.grade==='Warm'?1:options.grade==='Cool'?-1:0;
      renderer.setRenderTarget(target);
      try { renderer.render(scene,camera); }
      finally { renderer.setRenderTarget(null); }
      renderer.render(quad,screen);
    },
    dispose(){target.dispose();quad.geometry.dispose();material.dispose();},
  };
}

export function studioEffects(renderer,scene,camera,redraw) {
  const fallback=scene.environment;
  const floor=polishedFloor(), dust=dustMotes();
  // Keep the optical effects out of the ground mask and the reflected scene.
  camera.layers.enable(1);
  floor.layers.set(1);
  dust.layers.set(1);
  scene.add(floor,dust);
  const reduce=window.matchMedia('(prefers-reduced-motion: reduce)');
  let options={hdr:true,reflection:true,grade:'Neutral'}, hdr,post,disposed=false;
  function lighting(){
    const useHDR=options.hdr && hdr;
    scene.environment=useHDR?hdr.texture:fallback;
    scene.environmentIntensity=useHDR ? .52 : .43;
  }
  new HDRLoader().load('/studio_small_09.hdr',texture=>{
    if(!disposed){
      const pmrem=new T.PMREMGenerator(renderer);
      hdr=pmrem.fromEquirectangular(texture);
      pmrem.dispose();
      lighting();
      redraw();
    }
    texture.dispose();
  },undefined,()=>{ /* The room lighting remains usable offline. */ });
  return {
    update(next){options=next;lighting();redraw();},
    get moving(){return options.particles && !reduce.matches;},
    render(time){
      floor.visible=Boolean(options.reflection) && camera.position.y>.01;
      dust.visible=Boolean(options.particles);
      dust.material.uniforms.seconds.value=reduce.matches?0:time*.001;
      if(options.fog || options.grade!=='Neutral'){
        post??=createPost(renderer,camera);
        post.render(scene,options);
      } else renderer.render(scene,camera);
    },
    dispose(){
      disposed=true;
      post?.dispose();hdr?.dispose();
      floor.geometry.dispose();floor.dispose();
      dust.geometry.dispose();dust.material.dispose();
    },
  };
}
