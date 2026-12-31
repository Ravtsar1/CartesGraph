// Kept inline for file:// and the portable build. Tests compare each entry with Examples/.
const CartesProjectExamples = [
    {
        "format": "CartesGraph",
        "version": 1,
        "title": "Beats",
        "view": {
            "x": 0,
            "y": 0,
            "span": 6.4,
            "grid": true,
            "markers": true
        },
        "layers": [
            {
                "name": "Upper envelope",
                "source": "y = 2*abs(cos(x/2))",
                "color": "#59d9ff",
                "visible": true,
                "lineWidth": 1.5,
                "opacity": 72,
                "glow": 5,
                "radius": 9
            },
            {
                "name": "Lower envelope",
                "source": "y = -2*abs(cos(x/2))",
                "color": "#59d9ff",
                "visible": true,
                "lineWidth": 1.5,
                "opacity": 72,
                "glow": 5,
                "radius": 9
            },
            {
                "name": "Combined wave",
                "source": "y = sin(4*x) + sin(5*x)",
                "color": "#ffe633",
                "visible": true,
                "lineWidth": 2.25,
                "opacity": 100,
                "glow": 70,
                "radius": 10
            }
        ]
    },
    {
        "format": "CartesGraph",
        "version": 1,
        "title": "Circle study",
        "view": {
            "x": 0,
            "y": 0,
            "span": 6.4,
            "grid": true,
            "markers": true
        },
        "layers": [
            {
                "name": "Circle",
                "source": "x^2 + y^2 = 4",
                "color": "#ffe633",
                "visible": true,
                "lineWidth": 2,
                "opacity": 100,
                "glow": 65,
                "radius": 9
            },
            {
                "name": "Secant",
                "source": "y = 0.5*x + 0.5",
                "color": "#59d9ff",
                "visible": true,
                "lineWidth": 2,
                "opacity": 100,
                "glow": 35,
                "radius": 9
            },
            {
                "name": "Tangent",
                "source": "y = 2",
                "color": "#ff7acd",
                "visible": false,
                "lineWidth": 1.5,
                "opacity": 97,
                "glow": 20,
                "radius": 8
            }
        ]
    },
    {
        "format": "CartesGraph",
        "version": 1,
        "title": "Standing waves",
        "view": {
            "x": 0,
            "y": 0,
            "span": 4.6,
            "grid": true,
            "markers": true
        },
        "layers": [
            {
                "name": "Positive contours",
                "source": "sin(pi*x)*sin(pi*y) = 0.45",
                "color": "#ffe633",
                "visible": true,
                "lineWidth": 1.75,
                "opacity": 100,
                "glow": 50,
                "radius": 9
            },
            {
                "name": "Negative contours",
                "source": "sin(pi*x)*sin(pi*y) = -0.45",
                "color": "#59d9ff",
                "visible": true,
                "lineWidth": 1.75,
                "opacity": 100,
                "glow": 55,
                "radius": 9
            }
        ]
    }
];
