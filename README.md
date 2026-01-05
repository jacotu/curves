# Curves - Bézier Handles Visualizer

Professional web-based tool for visualizing and editing Bézier curves from SVG files. Built with a clean, modern UI and powerful features for vector graphics professionals.

## Features

- 📤 **SVG & Image Support** - Drag and drop SVG files or images (PNG, JPG) with auto-trace
- 🎨 **Customizable Colors** - Adjustable colors for incoming and outgoing Bézier handles
- 🔵 **Element Shapes** - Choose between circle and square for anchor points and handles
- 🎯 **Adjustable Sizes** - Control handle size, stroke width, and inner dot size
- 🖌️ **Vector Styling** - Customize fill and stroke with enable/disable options
- 📏 **Stroke Width** - Adjustable stroke width for vector objects
- 🔗 **Connection Lines** - Customizable colors, width, and opacity for handle connection lines
- 📐 **Grid System** - Show grid with subdivisions, snap to grid, customizable colors
- 🎯 **Selection Radius** - Adjustable point selection sensitivity
- 📦 **Bounding Box** - Visualize object boundaries
- 💾 **Export SVG** - Export result as fully editable SVG file, compatible with Adobe Illustrator

## Usage

1. Open `index.html` in a modern web browser
2. Drag and drop an SVG file or image into the upload area, or click to select
3. Use the control panel on the right to customize Bézier handle appearance
4. Click "Export SVG" to save the result

## Technical Details

- SVG path parsing with support for all Bézier curve types (cubic, quadratic, smooth)
- Automatic scaling for optimal display
- Merging of duplicate anchor points
- Full support for relative and absolute SVG commands
- Image tracing using ImageTracer.js for converting raster images to vectors
- High-DPI canvas rendering for crisp display

## Supported SVG Commands

- `M`, `m` - Move to
- `L`, `l` - Line to
- `H`, `h` - Horizontal line
- `V`, `v` - Vertical line
- `C`, `c` - Cubic Bezier curve
- `S`, `s` - Smooth cubic Bezier curve
- `Q`, `q` - Quadratic Bezier curve
- `T`, `t` - Smooth quadratic Bezier curve
- `A`, `a` - Arc
- `Z`, `z` - Close path

## Project Structure

```
bezier/
├── index.html              # Main HTML file
├── styles.css              # Interface styles
├── bezier-parser.js        # SVG path parser
├── app.js                  # Main application logic
├── imagetracer.js          # Image tracing library
├── fonts/                  # Custom fonts
└── README.md               # Documentation
```

## Compatibility

Works in all modern browsers supporting:
- Canvas API
- File API
- SVG DOM API
- ES6+ JavaScript

## License

MIT
