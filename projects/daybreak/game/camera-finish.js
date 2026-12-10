// Depth-aware contact shading for the game camera. The foreground rig keeps its own depth pass.
window.buildCameraFinish=function(T,renderer,camera){
  if(!renderer.capabilities.isWebGL2)return null;
  const size=new T.Vector2(),target=new T.WebGLRenderTarget(1,1,{depthBuffer:true});
  target.texture.colorSpace=T.SRGBColorSpace;
  target.depthTexture=new T.DepthTexture(1,1,T.UnsignedShortType);
  const lens=new T.Camera(),screen=new T.Scene();
  const material=new T.ShaderMaterial({
    uniforms:{picture:{value:target.texture},depthImage:{value:target.depthTexture},texel:{value:new T.Vector2(1,1)},
      clipRange:{value:new T.Vector2(camera.near,camera.far)},focal:{value:1}},
    depthWrite:false,depthTest:false,
    vertexShader:`varying vec2 uv0;
      void main(){ uv0=uv; gl_Position=vec4(position.xy,0.,1.); }`,
    fragmentShader:`varying vec2 uv0;
      uniform sampler2D picture,depthImage;
      uniform vec2 texel,clipRange;
      uniform float focal;
      float metres(vec2 uv){
        float z=texture2D(depthImage,uv).r;
        return clipRange.x*clipRange.y/(clipRange.y-z*(clipRange.y-clipRange.x));
      }
      float contact(vec2 delta,float centre){
        float a=centre-metres(uv0+delta),b=centre-metres(uv0-delta);
        // Opposed samples cancel the ordinary depth slope of a flat floor or wall.
        float lip=max(0.,max(a,b)-abs(min(a,b))*.85);
        return smoothstep(.018,.16,lip)*(1.-smoothstep(.20,.65,max(a,b)));
      }
      float luma(vec3 x){return dot(x,vec3(.2126,.7152,.0722));}
      void main(){
        vec3 c=texture2D(picture,uv0).rgb;
        float z=metres(uv0);
        vec2 radius=texel*clamp(focal*.13/max(z,.4),1.25,19.);
        float occ=.25*(contact(radius*vec2(1.,0.),z)+contact(radius*vec2(0.,1.),z)
          +contact(radius*vec2(.71,.71),z)+contact(radius*vec2(-.71,.71),z));
        vec3 n=texture2D(picture,uv0+texel*vec2(0.,1.)).rgb;
        vec3 s=texture2D(picture,uv0-texel*vec2(0.,1.)).rgb;
        vec3 e=texture2D(picture,uv0+texel*vec2(1.,0.)).rgb;
        vec3 w=texture2D(picture,uv0-texel*vec2(1.,0.)).rgb;
        float contrast=abs(luma(n)-luma(s))+abs(luma(e)-luma(w));
        c=mix(c,(n+s+e+w)*.25,smoothstep(.04,.40,contrast)*.22);
        c*=1.-occ*.42;
        // Preserve the torch-lit centre and let the peripheral field fall off gently.
        vec2 film=(uv0-.5)*vec2(1.,.82);
        c*=1.-.17*smoothstep(.028,.44,dot(film,film));
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`
  });
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),material);quad.frustumCulled=false;screen.add(quad);
  return {
    render(scene){
      renderer.getDrawingBufferSize(size);
      if(size.x!==target.width||size.y!==target.height){
        target.setSize(size.x,size.y);material.uniforms.texel.value.set(1/size.x,1/size.y);
      }
      material.uniforms.focal.value=size.y*.5*camera.projectionMatrix.elements[5];
      renderer.setRenderTarget(target);renderer.render(scene,camera);
      renderer.setRenderTarget(null);renderer.render(screen,lens);
    }
  };
};
