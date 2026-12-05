#ifdef GL_ES
precision highp float;
#endif

varying vec2 pos;

uniform float minx;
uniform float maxx;
uniform float miny;
uniform float maxy;

const float MAX_ITERATIONS = 2000.0;

vec3 hsv2rgb(vec3 c)
{
    vec4 K = vec4(1.0, 2.0 / 3.0, 1.0 / 3.0, 3.0);
    vec3 p = abs(fract(c.xxx + K.xyz) * 6.0 - K.www);
    return c.z * mix(K.xxx, clamp(p - K.xxx, 0.0, 1.0), c.y);
}

float iterateMandelbrot(vec2 coord) {
    float x = 0.0;
    float y = 0.0;

    for (float i = 0.0; i < MAX_ITERATIONS; i++) {
        if (x * x + y * y > 4.0) {
            return i * 0.01;
        }

        float xtemp = x * x - y * y + coord.x;
        y = 2.0 * x * y + coord.y;
        x = xtemp;
    } 
    return 0.0;
}

void main() {
  // lerp between the min and max coordinates
  float x = ((maxx - minx) * pos.x) + minx;
  float y = ((maxy - miny) * pos.y) + miny;

  float i = iterateMandelbrot(vec2(x, y));

  vec3 c = hsv2rgb(vec3(i + 0.5, 1.0, i));

  gl_FragColor = vec4(c, 1.0);
}