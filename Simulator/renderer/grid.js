// Local-file copy of the original grid shader pair. The editor test checks
// these strings against Simulator/Coordinate-Handler/default.{vert,frag}.
const CartesGrid = {
    vertex: `attribute vec3 aPosition;
attribute vec2 aTexCoord;

varying vec2 pos;

void main() {
  pos = aTexCoord;

  vec4 position = vec4(aPosition, 1.0);
  position.xy = position.xy * 2.0;
  position.y = -position.y;

  gl_Position = position;
}`,
    fragment: `#ifdef GL_ES
precision highp float;
#endif

varying vec2 pos;

uniform sampler2D tex0;
uniform float minx;
uniform float maxx;
uniform float miny;
uniform float maxy;

uniform float canvasWidth;
uniform float canvasHeight;

uniform float unitLenght;
uniform float majorThick;
uniform float minorThick;
uniform vec4 gridColor;

vec4 drawMajorGrid(vec2 coord, vec4 colorBefore, float aspect){
    bool isXmajor = (mod(coord.x + majorThick * aspect, unitLenght) <= majorThick * aspect);
    bool isYmajor = (mod(coord.y + majorThick, unitLenght) <= majorThick);
    float isMajorGrid = float(isXmajor || isYmajor);

    return mix(colorBefore, gridColor, isMajorGrid); // gridColor if isMajorGrid == 1.0, colorBefore if isMajorGrid == 0.0
}

vec4 drawMinorGrid(vec2 coord, vec4 colorBefore, float aspect){
    bool isXMinor = (mod(coord.x + minorThick * aspect, unitLenght / 5.0) <= minorThick * aspect);
    bool isYMinor = (mod(coord.y + minorThick, unitLenght / 5.0) <= minorThick);
    float isMinorGrid = float(isXMinor || isYMinor);

    return mix(colorBefore, gridColor, isMinorGrid * 0.33); // gridColor if isMinorGrid == 1.0, colorBefore if isMinorGrid == 0.0
}

void main() {
  vec4 c = texture2D(tex0, pos);

  // lerp between the min and max coordinates
  float x = ((maxx - minx) * pos.x) + minx;
  float y = ((maxy - miny) * pos.y) + miny;

  float aspect = (maxx - minx) / (maxy - miny);
  c = drawMinorGrid(vec2(x, y), c, aspect);
  c = drawMajorGrid(vec2(x, y), c, aspect);

  gl_FragColor = c;
}`
};
