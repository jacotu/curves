# Curves - Bézier Handles Visualizer

Professional web-based tool for visualizing and editing Bézier curves from SVG files. Built with a clean, modern UI and powerful features for vector graphics professionals.

![Curves Screenshot](Curves.jpeg)

## Overview

Curves is a comprehensive SVG path visualization tool that allows designers and developers to inspect, analyze, and understand Bézier curve structures in vector graphics. The tool provides an intuitive interface for examining handle positions, anchor points, and curve relationships.

## Features

### File Support
- **SVG Import** - Direct SVG file loading with full path parsing
- **Image Tracing** - Automatic vectorization of raster images (PNG, JPG) using advanced tracing algorithms
- **Drag & Drop** - Intuitive file upload interface

### Visualization
- **Bézier Handles** - Visualize incoming and outgoing control handles
- **Anchor Points** - Display and customize anchor point appearance
- **Connection Lines** - Show relationships between anchors and handles
- **Bounding Box** - Visualize object boundaries
- **Grid System** - Optional grid overlay with subdivisions and snap-to-grid functionality

### Customization
- **Color Control** - Separate colors for incoming and outgoing handles
- **Shape Options** - Circle or square handles and anchors
- **Size Controls** - Adjustable handle size, stroke width, and inner dot size
- **Opacity Settings** - Fine-tune transparency for handles, anchors, and lines
- **Vector Styling** - Customize fill and stroke properties with enable/disable toggles

### Interaction
- **Zoom & Pan** - Mouse wheel zoom and Ctrl+drag panning
- **Touch Support** - Full touch gesture support for mobile devices
- **Selection Radius** - Adjustable point selection sensitivity
- **Node Editing** - Interactive handle and anchor point manipulation

### Export
- **SVG Export** - Export visualization as fully editable SVG compatible with Adobe Illustrator
- **High Quality** - Geometric precision rendering for professional output

## Usage

1. Open `index.html` in a modern web browser
2. Drag and drop an SVG file or image into the upload area, or click to select
3. Use the control panel on the right to customize Bézier handle appearance
4. Adjust visualization settings to match your workflow
5. Click "Export SVG" to save the result

## Technical Details

### SVG Path Parsing
- Full support for all SVG path commands
- Automatic merging of duplicate anchor points
- Relative and absolute coordinate handling
- Complex path decomposition into individual Bézier segments

### Rendering
- High-DPI canvas rendering for crisp display on all devices
- Optimized rendering pipeline for smooth performance
- Real-time visualization updates

### Image Tracing
- Advanced edge detection algorithms
- Adaptive path simplification
- Smooth curve generation using quadratic Bézier curves
- Configurable tracing parameters for quality vs. performance

## Supported SVG Commands

- `M`, `m` - Move to
- `L`, `l` - Line to
- `H`, `h` - Horizontal line
- `V`, `v` - Vertical line
- `C`, `c` - Cubic Bézier curve
- `S`, `s` - Smooth cubic Bézier curve
- `Q`, `q` - Quadratic Bézier curve
- `T`, `t` - Smooth quadratic Bézier curve
- `A`, `a` - Arc
- `Z`, `z` - Close path

## Project Structure

```
curves/
├── index.html              # Main HTML file
├── styles.css              # Interface styles
├── bezier-parser.js        # SVG path parser
├── app.js                  # Main application logic
├── imagetracer.js          # Image tracing library
├── fonts/                  # Custom fonts
│   └── Schflooze-Regular.otf
├── Curves.jpeg             # Screenshot
└── README.md               # Documentation
```

## Browser Compatibility

Works in all modern browsers supporting:
- Canvas API
- File API
- SVG DOM API
- ES6+ JavaScript

Tested on:
- Chrome 90+
- Firefox 88+
- Safari 14+
- Edge 90+

## Development

This is a client-side application requiring no build process or dependencies. Simply open `index.html` in a browser to use.

## License

MIT License - feel free to use this tool in your projects.

## Contributing

Contributions are welcome. Please ensure code follows the existing style and includes appropriate comments.
