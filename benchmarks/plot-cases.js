// Graph coordinates used by the CPU truth checks and the browser review.
// "clear" means no curve should pass through the center of that neighborhood.
// "focus" is the center of the visual crop, not necessarily a point on the curve.
const plotCases = [
    {key:"reciprocal", source:"y=1/x", focus:[0,0],
        ink:[[-1,-1],[1,1],[-0.5,-2],[0.5,2]], clear:[[0,0],[0,2],[0,-2]]},
    {key:"tangent", source:"y=tan(x)", focus:[Math.PI/2,0],
        ink:[[-Math.PI,0],[0,0],[Math.PI,0],[Math.PI/4,1]],
        clear:[[-Math.PI/2,0],[Math.PI/2,0],[Math.PI/2,2],[Math.PI/2,-2]]},
    {key:"floor", source:"y=floor(x)", focus:[0,-0.5],
        ink:[[-1.5,-2],[-0.5,-1],[0.5,0],[1.5,1]], clear:[[-1,-1.5],[0,-0.5],[1,0.5]]},
    {key:"step", source:"step(0,x)", focus:[0,0.5],
        ink:[[-1,0],[1,1]], clear:[[0,0.25],[0,0.5],[0,0.75]]},
    {key:"conditional", source:"x < 0 ? -1 : 1", focus:[0,0],
        ink:[[-1,-1],[1,1]], clear:[[0,-0.5],[0,0],[0,0.5]]},
    {key:"sqrt", source:"y=sqrt(x)", focus:[0,0],
        ink:[[0,0],[0.25,0.5],[1,1]], clear:[[-0.25,0],[-1,1],[1,-1]]},
    {key:"log", source:"y=log(x)", focus:[0,-2],
        ink:[[1,0],[Math.E,1],[Math.exp(-2),-2]], clear:[[-1,0],[-0.5,-2]]},
    {key:"quotient", source:"y=(x^2-1)/(x-1)", focus:[1,2],
        ink:[[0,1],[0.75,1.75],[1.25,2.25]], clear:[[1,2]]},
    {key:"solid line", source:"y=x+1", focus:[1,2],
        ink:[[0.75,1.75],[1,2],[1.25,2.25]], clear:[], control:true},
    {key:"steep line", source:"y=100*x", focus:[0,0],
        ink:[[-0.02,-2],[0,0],[0.02,2]], clear:[], control:true}
];
if (typeof module !== "undefined") module.exports = plotCases;
