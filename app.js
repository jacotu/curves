/**
 * Main application for Bézier curve visualization
 */

class BezierVisualizer {
    constructor() {
        this.canvas = document.getElementById('canvas');
        this.ctx = this.canvas.getContext('2d');
        this.parser = new BezierParser();
        
        this.svgData = null;
        this.bezierPoints = [];
        this.viewBox = { x: 0, y: 0, width: 0, height: 0 };
        this.scale = 1;
        this.offsetX = 0;
        this.offsetY = 0;
        
        // Default settings - realistic professional look
        this.settings = {
            handleInColor: '#2563eb',
            handleOutColor: '#2563eb',
            anchorColor: '#808080',
            anchorShape: 'square',
            anchorSize: 6,
            anchorOpacity: 1,
            handleShape: 'circle',
            handleSize: 10,
            handleOpacity: 1,
            fillColor: '#ffffff',
            fillEnabled: true,
            strokeColor: '#000000',
            strokeEnabled: true,
            strokeWidth: 1,
            lineColor: '#666666',
            lineWidth: 1.2,
            lineOpacity: 0.8,
            showAnchors: true,
            showHandles: true,
            showLines: true,
            showOriginal: true,
            canvasBgColor: '#fafafa',
            showGrid: false,
            gridSize: 40,
            snapToGrid: false,
            selectionRadius: 15,
            nodeType: 'mirrored', // 'straight', 'mirrored', 'asymmetric', 'disconnected'
            handleStrokeWidth: 2,
            handleInnerDotSize: 4,
            showBoundingBox: false,
            boundingBoxColor: '#cccccc',
            gridColor: '#e5e7eb',
            gridSubdivisionColor: '#f3f4f6',
            showGridSubdivisions: false
        };
        
        this.selectedPoint = null;
        this.selectedHandle = null;
        this.hoveredPoint = null;
        this.isEditing = false;
        this.altPressed = false;
        this.coordOpacity = 0;
        this.lastHoveredPoint = null;
        
        // Variables for dragging
        this.draggedPoint = null;
        this.draggedHandle = null; // 'anchor', 'in', or 'out'
        
        this.init();
    }

    init() {
        this.setupCanvas();
        this.setupEventListeners();
        this.setupControls();
    }

    setupCanvas() {
        const dpr = window.devicePixelRatio || 1;
        
        const resizeCanvas = () => {
            const rect = this.canvas.getBoundingClientRect();
            
            // Set actual size in memory (scaled for high DPI)
            this.canvas.width = rect.width * dpr;
            this.canvas.height = rect.height * dpr;
            
            // Set CSS size
            this.canvas.style.width = rect.width + 'px';
            this.canvas.style.height = rect.height + 'px';
            
            // Scale the context back to CSS pixels
            this.ctx.scale(dpr, dpr);
            
            // Enable high quality rendering
            this.ctx.imageSmoothingEnabled = true;
            this.ctx.imageSmoothingQuality = 'high';
            
            if (this.svgData) {
                this.render();
            }
        };
        
        resizeCanvas();
        window.addEventListener('resize', resizeCanvas);
    }

    setupEventListeners() {
        const uploadArea = document.getElementById('uploadArea');
        const fileInput = document.getElementById('fileInput');
        
        uploadArea.addEventListener('click', () => fileInput.click());
        uploadArea.addEventListener('dragover', (e) => {
            e.preventDefault();
            uploadArea.style.borderColor = '#3b82f6';
        });
        uploadArea.addEventListener('dragleave', () => {
            uploadArea.style.borderColor = '#cbd5e1';
        });
        uploadArea.addEventListener('drop', (e) => {
            e.preventDefault();
            uploadArea.style.borderColor = '#cbd5e1';
            const file = e.dataTransfer.files[0];
            if (file) {
                if (file.type === 'image/svg+xml' || file.name.endsWith('.svg')) {
                    this.loadSVG(file);
                } else if (file.type.startsWith('image/')) {
                    this.traceImage(file);
                } else {
                    alert('Please select an SVG file or an image (PNG, JPG, etc.)');
                }
            }
        });
        
        fileInput.addEventListener('change', (e) => {
            const file = e.target.files[0];
            if (file) {
                if (file.type === 'image/svg+xml' || file.name.endsWith('.svg')) {
                    this.loadSVG(file);
                } else if (file.type.startsWith('image/')) {
                    this.traceImage(file);
                } else {
                    alert('Please select an SVG file or an image (PNG, JPG, etc.)');
                }
            }
        });
        
        // Mouse wheel zoom
        this.canvas.addEventListener('wheel', (e) => {
            if (!this.svgData) return;
            
            e.preventDefault();
            const delta = e.deltaY > 0 ? 0.9 : 1.1;
            const mouseX = e.offsetX;
            const mouseY = e.offsetY;
            
            // Zoom relative to mouse position
            const worldX = (mouseX - this.offsetX) / this.scale;
            const worldY = (mouseY - this.offsetY) / this.scale;
            
            this.scale *= delta;
            this.scale = Math.max(0.1, Math.min(10, this.scale));
            
            this.offsetX = mouseX - worldX * this.scale;
            this.offsetY = mouseY - worldY * this.scale;
            
            this.updateScaleDisplay();
            this.render();
        });
        
        // Panning
        let isPanning = false;
        let lastPanX = 0;
        let lastPanY = 0;
        
        // Alt key tracking
        this.altPressed = false;
        window.addEventListener('keydown', (e) => {
            if (e.key === 'Alt' || e.keyCode === 18) {
                this.altPressed = true;
            }
        });
        
        window.addEventListener('keyup', (e) => {
            if (e.key === 'Alt' || e.keyCode === 18) {
                this.altPressed = false;
            }
        });
        
        this.canvas.addEventListener('mousedown', (e) => {
            if (e.button === 1 || (e.button === 0 && e.ctrlKey)) {
                isPanning = true;
                lastPanX = e.offsetX;
                lastPanY = e.offsetY;
                this.canvas.style.cursor = 'grabbing';
                e.preventDefault();
                return;
            }
            
            // Handle point/handle selection and editing
            if (e.button === 0 && this.svgData && !e.ctrlKey) {
                this.handleMouseDown(e);
            }
        });
        
        this.canvas.addEventListener('mousemove', (e) => {
            if (isPanning) {
                const dx = e.offsetX - lastPanX;
                const dy = e.offsetY - lastPanY;
                this.offsetX += dx;
                this.offsetY += dy;
                lastPanX = e.offsetX;
                lastPanY = e.offsetY;
                this.render();
                return;
            }
            
            // Update hovered point for coordinates display
            if (this.svgData) {
                const worldX = (e.offsetX - this.offsetX) / this.scale;
                const worldY = (e.offsetY - this.offsetY) / this.scale;
                const threshold = Math.max(this.settings.selectionRadius / this.scale, 5);
                const hovered = this.getPointAt(worldX, worldY, threshold);
                const prevHovered = this.hoveredPoint;
                this.hoveredPoint = hovered.point;
                
                // Reset opacity if point changed
                if (prevHovered !== this.hoveredPoint) {
                    this.coordOpacity = 0;
                    this.lastHoveredPoint = null;
                }
                
                // Handle dragging
                if (this.isEditing && this.selectedPoint) {
                    if (this.selectedHandle) {
                        // Drag handle (with or without Alt)
                        let newX = worldX;
                        let newY = worldY;
                        
                        // Apply snap to grid
                        newX = this.applySnap(newX);
                        newY = this.applySnap(newY);
                        
                        this.selectedHandle.x = newX;
                        this.selectedHandle.y = newY;
                        
                        // Sync handles based on node type (Mirrored/Straight)
                        this.syncHandles(this.selectedPoint, this.selectedHandle.type);
                        
                        // Also apply node type constraints
                        this.applyNodeType(this.selectedPoint);
                    } else {
                        // Drag point
                        let newX = worldX;
                        let newY = worldY;
                        
                        // Apply snap to grid
                        newX = this.applySnap(newX);
                        newY = this.applySnap(newY);
                        
                        // Calculate delta to move handles with point
                        const dx = newX - this.selectedPoint.x;
                        const dy = newY - this.selectedPoint.y;
                        
                        this.selectedPoint.x = newX;
                        this.selectedPoint.y = newY;
                        
                        // Move handles together with anchor point
                        if (this.selectedPoint.handles) {
                            this.selectedPoint.handles.forEach(h => {
                                h.x += dx;
                                h.y += dy;
                            });
                        }
                        
                        // Apply node type when dragging point (handles move with point)
                        this.applyNodeType(this.selectedPoint);
                    }
                }
                
                // Always render to update coordinates and hover state
                this.render();
            } else {
                // Reset when no SVG
                this.hoveredPoint = null;
                this.coordOpacity = 0;
            }
        });
        
        // Double click to add point
        let lastClickTime = 0;
        let lastClickX = 0;
        let lastClickY = 0;
        
        this.canvas.addEventListener('dblclick', (e) => {
            if (!this.svgData || e.ctrlKey) return;
            
            const worldX = (e.offsetX - this.offsetX) / this.scale;
            const worldY = (e.offsetY - this.offsetY) / this.scale;
            
            // Check if double clicking on existing point - if so, don't add
            const clicked = this.getPointAt(worldX, worldY, 10 / this.scale);
            if (!clicked.point) {
                this.addPointOnSegment(worldX, worldY);
            }
        });
        
        this.canvas.addEventListener('mouseup', () => {
            isPanning = false;
            this.isEditing = false;
            this.draggedPoint = null;
            this.draggedHandle = null;
            this.canvas.style.cursor = 'crosshair';
        });
        
        // Add window-level mouse event listeners for dragging
        window.addEventListener('mousemove', (e) => this.handleMouseMove(e));
        window.addEventListener('mouseup', () => { 
            this.draggedPoint = null; 
            this.draggedHandle = null;
        });
        
        this.canvas.addEventListener('mouseleave', () => {
            isPanning = false;
            this.canvas.style.cursor = 'crosshair';
        });
        
        // Touch event support for mobile devices
        let touchStartDistance = 0;
        let touchStartScale = 1;
        let touchStartOffsetX = 0;
        let touchStartOffsetY = 0;
        
        this.canvas.addEventListener('touchstart', (e) => {
            if (e.touches.length === 2) {
                // Two-finger zoom
                const touch1 = e.touches[0];
                const touch2 = e.touches[1];
                touchStartDistance = Math.hypot(
                    touch2.clientX - touch1.clientX,
                    touch2.clientY - touch1.clientY
                );
                touchStartScale = this.scale;
                touchStartOffsetX = this.offsetX;
                touchStartOffsetY = this.offsetY;
            } else if (e.touches.length === 1) {
                // One-finger panning
                isPanning = true;
                lastPanX = e.touches[0].clientX - this.canvas.getBoundingClientRect().left;
                lastPanY = e.touches[0].clientY - this.canvas.getBoundingClientRect().top;
            }
            e.preventDefault();
        });
        
        this.canvas.addEventListener('touchmove', (e) => {
            if (e.touches.length === 2) {
                const touch1 = e.touches[0];
                const touch2 = e.touches[1];
                const distance = Math.hypot(
                    touch2.clientX - touch1.clientX,
                    touch2.clientY - touch1.clientY
                );
                const scale = touchStartScale * (distance / touchStartDistance);
                this.scale = Math.max(0.1, Math.min(10, scale));
                
                const centerX = (touch1.clientX + touch2.clientX) / 2 - this.canvas.getBoundingClientRect().left;
                const centerY = (touch1.clientY + touch2.clientY) / 2 - this.canvas.getBoundingClientRect().top;
                
                this.offsetX = centerX - (centerX - touchStartOffsetX) * (this.scale / touchStartScale);
                this.offsetY = centerY - (centerY - touchStartOffsetY) * (this.scale / touchStartScale);
                
                this.updateScaleDisplay();
                this.render();
            } else if (e.touches.length === 1 && isPanning) {
                const dx = (e.touches[0].clientX - this.canvas.getBoundingClientRect().left) - lastPanX;
                const dy = (e.touches[0].clientY - this.canvas.getBoundingClientRect().top) - lastPanY;
                this.offsetX += dx;
                this.offsetY += dy;
                lastPanX = e.touches[0].clientX - this.canvas.getBoundingClientRect().left;
                lastPanY = e.touches[0].clientY - this.canvas.getBoundingClientRect().top;
                this.render();
            }
            e.preventDefault();
        });
        
        this.canvas.addEventListener('touchend', () => {
            isPanning = false;
            touchStartDistance = 0;
        });
    }

    setupControls() {
        // Handle colors
        document.getElementById('handleInColor').addEventListener('input', (e) => {
            this.settings.handleInColor = e.target.value;
            this.render();
        });
        
        document.getElementById('handleOutColor').addEventListener('input', (e) => {
            this.settings.handleOutColor = e.target.value;
            this.render();
        });
        
        // Anchor points
        document.getElementById('anchorColor').addEventListener('input', (e) => {
            this.settings.anchorColor = e.target.value;
            this.render();
        });
        
        document.getElementById('anchorShape').addEventListener('change', (e) => {
            this.settings.anchorShape = e.target.value;
            this.render();
        });
        
        const anchorSizeSlider = document.getElementById('anchorSize');
        const anchorSizeValue = document.getElementById('anchorSizeValue');
        anchorSizeSlider.addEventListener('input', (e) => {
            this.settings.anchorSize = parseInt(e.target.value);
            anchorSizeValue.textContent = this.settings.anchorSize;
            this.render();
        });
        
        const anchorOpacitySlider = document.getElementById('anchorOpacity');
        const anchorOpacityValue = document.getElementById('anchorOpacityValue');
        if (anchorOpacitySlider && anchorOpacityValue) {
            anchorOpacitySlider.addEventListener('input', (e) => {
                this.settings.anchorOpacity = parseInt(e.target.value) / 100;
                anchorOpacityValue.textContent = parseInt(e.target.value) + '%';
                this.render();
            });
        }
        
        // Bézier handles
        document.getElementById('handleShape').addEventListener('change', (e) => {
            this.settings.handleShape = e.target.value;
            this.render();
        });
        
        const handleSizeSlider = document.getElementById('handleSize');
        const handleSizeValue = document.getElementById('handleSizeValue');
        handleSizeSlider.addEventListener('input', (e) => {
            this.settings.handleSize = parseInt(e.target.value);
            handleSizeValue.textContent = this.settings.handleSize;
            this.render();
        });
        
        const handleOpacitySlider = document.getElementById('handleOpacity');
        const handleOpacityValue = document.getElementById('handleOpacityValue');
        if (handleOpacitySlider && handleOpacityValue) {
            handleOpacitySlider.addEventListener('input', (e) => {
                this.settings.handleOpacity = parseInt(e.target.value) / 100;
                handleOpacityValue.textContent = parseInt(e.target.value) + '%';
                this.render();
            });
        }
        
        // Vector object
        document.getElementById('fillColor').addEventListener('input', (e) => {
            this.settings.fillColor = e.target.value;
            this.render();
        });
        
        document.getElementById('fillEnabled').addEventListener('change', (e) => {
            this.settings.fillEnabled = e.target.checked;
            this.render();
        });
        
        document.getElementById('strokeColor').addEventListener('input', (e) => {
            this.settings.strokeColor = e.target.value;
            this.render();
        });
        
        document.getElementById('strokeEnabled').addEventListener('change', (e) => {
            this.settings.strokeEnabled = e.target.checked;
            this.render();
        });
        
        const strokeWidthSlider = document.getElementById('strokeWidth');
        const strokeWidthValue = document.getElementById('strokeWidthValue');
        strokeWidthSlider.addEventListener('input', (e) => {
            this.settings.strokeWidth = parseFloat(e.target.value);
            strokeWidthValue.textContent = this.settings.strokeWidth;
            this.render();
        });
        
        // Connection lines
        document.getElementById('lineColor').addEventListener('input', (e) => {
            this.settings.lineColor = e.target.value;
            this.render();
        });
        
        const lineWidthSlider = document.getElementById('lineWidth');
        const lineWidthValue = document.getElementById('lineWidthValue');
        lineWidthSlider.addEventListener('input', (e) => {
            this.settings.lineWidth = parseFloat(e.target.value);
            lineWidthValue.textContent = this.settings.lineWidth;
            this.render();
        });
        
        const lineOpacitySlider = document.getElementById('lineOpacity');
        const lineOpacityValue = document.getElementById('lineOpacityValue');
        lineOpacitySlider.addEventListener('input', (e) => {
            this.settings.lineOpacity = parseInt(e.target.value) / 100;
            lineOpacityValue.textContent = parseInt(e.target.value) + '%';
            this.render();
        });
        
        // Buttons
        document.getElementById('exportBtn').addEventListener('click', () => {
            this.exportSVG();
        });
        
        document.getElementById('clearBtn').addEventListener('click', () => {
            this.clear();
        });
        
        // Load new SVG button
        const loadNewBtn = document.getElementById('loadNewBtn');
        if (loadNewBtn) {
            loadNewBtn.addEventListener('click', () => {
                const fileInput = document.getElementById('fileInput');
                fileInput.value = ''; // Reset input to allow selecting same file again
                fileInput.click();
            });
        }
        
        document.getElementById('resetViewBtn').addEventListener('click', () => {
            this.resetView();
        });
        
        const fitToViewBtn = document.getElementById('fitToViewBtn');
        if (fitToViewBtn) {
            fitToViewBtn.addEventListener('click', () => {
                this.fitToView();
            });
        }
        
        // Display options
        const showAnchors = document.getElementById('showAnchors');
        if (showAnchors) {
            showAnchors.addEventListener('change', (e) => {
                this.settings.showAnchors = e.target.checked;
                this.render();
            });
        }
        
        const showHandles = document.getElementById('showHandles');
        if (showHandles) {
            showHandles.addEventListener('change', (e) => {
                this.settings.showHandles = e.target.checked;
                this.render();
            });
        }
        
        const showLines = document.getElementById('showLines');
        if (showLines) {
            showLines.addEventListener('change', (e) => {
                this.settings.showLines = e.target.checked;
                this.render();
            });
        }
        
        const showOriginal = document.getElementById('showOriginal');
        if (showOriginal) {
            showOriginal.addEventListener('change', (e) => {
                this.settings.showOriginal = e.target.checked;
                this.render();
            });
        }
        
        // Canvas background
        const canvasBgColor = document.getElementById('canvasBgColor');
        if (canvasBgColor) {
            canvasBgColor.addEventListener('input', (e) => {
                this.settings.canvasBgColor = e.target.value;
                this.updateCanvasBackground();
            });
        }
        
        const showGrid = document.getElementById('showGrid');
        if (showGrid) {
            showGrid.addEventListener('change', (e) => {
                this.settings.showGrid = e.target.checked;
                this.render();
            });
        }
        
        document.getElementById('closeBtn').addEventListener('click', () => {
            document.getElementById('controlPanel').classList.remove('visible');
            document.getElementById('panelToggleBtn').classList.add('visible');
        });
        
        document.getElementById('panelToggleBtn').addEventListener('click', () => {
            document.getElementById('controlPanel').classList.add('visible');
            document.getElementById('panelToggleBtn').classList.remove('visible');
        });
        
        // Grid settings
        const snapToGridCheckbox = document.getElementById('snapToGrid');
        if (snapToGridCheckbox) {
            snapToGridCheckbox.addEventListener('change', (e) => {
                this.settings.snapToGrid = e.target.checked;
                this.render();
            });
        }
        
        const gridSizeSlider = document.getElementById('gridSize');
        const gridSizeValue = document.getElementById('gridSizeValue');
        if (gridSizeSlider && gridSizeValue) {
            gridSizeSlider.addEventListener('input', (e) => {
                this.settings.gridSize = parseInt(e.target.value);
                gridSizeValue.textContent = this.settings.gridSize;
                this.render();
            });
        }
        
        // Selection radius
        const selectionRadiusSlider = document.getElementById('selectionRadius');
        const selectionRadiusValue = document.getElementById('selectionRadiusValue');
        if (selectionRadiusSlider && selectionRadiusValue) {
            selectionRadiusSlider.addEventListener('input', (e) => {
                this.settings.selectionRadius = parseInt(e.target.value);
                selectionRadiusValue.textContent = this.settings.selectionRadius;
                this.render();
            });
        }
        
        // Handle stroke width
        const handleStrokeWidthSlider = document.getElementById('handleStrokeWidth');
        const handleStrokeWidthValue = document.getElementById('handleStrokeWidthValue');
        if (handleStrokeWidthSlider && handleStrokeWidthValue) {
            handleStrokeWidthSlider.addEventListener('input', (e) => {
                this.settings.handleStrokeWidth = parseInt(e.target.value);
                handleStrokeWidthValue.textContent = this.settings.handleStrokeWidth;
                this.render();
            });
        }
        
        // Handle inner dot size
        const handleInnerDotSizeSlider = document.getElementById('handleInnerDotSize');
        const handleInnerDotSizeValue = document.getElementById('handleInnerDotSizeValue');
        if (handleInnerDotSizeSlider && handleInnerDotSizeValue) {
            handleInnerDotSizeSlider.addEventListener('input', (e) => {
                this.settings.handleInnerDotSize = parseInt(e.target.value);
                handleInnerDotSizeValue.textContent = this.settings.handleInnerDotSize;
                this.render();
            });
        }
        
        // Bounding box
        const showBoundingBox = document.getElementById('showBoundingBox');
        if (showBoundingBox) {
            showBoundingBox.addEventListener('change', (e) => {
                this.settings.showBoundingBox = e.target.checked;
                this.render();
            });
        }
        
        const boundingBoxColor = document.getElementById('boundingBoxColor');
        if (boundingBoxColor) {
            boundingBoxColor.addEventListener('input', (e) => {
                this.settings.boundingBoxColor = e.target.value;
                this.render();
            });
        }
        
        // Grid subdivisions
        const showGridSubdivisions = document.getElementById('showGridSubdivisions');
        if (showGridSubdivisions) {
            showGridSubdivisions.addEventListener('change', (e) => {
                this.settings.showGridSubdivisions = e.target.checked;
                this.render();
            });
        }
        
        const gridColor = document.getElementById('gridColor');
        if (gridColor) {
            gridColor.addEventListener('input', (e) => {
                this.settings.gridColor = e.target.value;
                this.render();
            });
        }
        
        const gridSubdivisionColor = document.getElementById('gridSubdivisionColor');
        if (gridSubdivisionColor) {
            gridSubdivisionColor.addEventListener('input', (e) => {
                this.settings.gridSubdivisionColor = e.target.value;
                this.render();
            });
        }
        
        // Node type selector
        const nodeTypeOptions = document.querySelectorAll('.node-type-option');
        if (nodeTypeOptions.length > 0) {
            nodeTypeOptions.forEach(option => {
                option.addEventListener('click', (e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    const nodeType = option.getAttribute('data-type');
                    
                    // Update settings
                    this.settings.nodeType = nodeType;
                    
                    // Update active state
                    nodeTypeOptions.forEach(opt => opt.classList.remove('active'));
                    option.classList.add('active');
                    
                    // Apply to all points with handles, or just selected if one is selected
                    if (this.selectedPoint) {
                        this.applyNodeType(this.selectedPoint);
                    } else {
                        // Apply to all points
                        this.bezierPoints.forEach(point => {
                            if (point.handles && point.handles.length > 0) {
                                this.applyNodeType(point);
                            }
                        });
                    }
                    this.render();
                });
            });
            
            // Initialize node type previews
            this.setupNodeTypePreviews();
        }
    }

    async traceImage(file) {
        
        // Show loading indicator
        const loadingIndicator = document.getElementById('loadingIndicator');
        if (loadingIndicator) {
            loadingIndicator.classList.add('active');
        }
        
        try {
            const url = URL.createObjectURL(file);
            const img = new Image();
            
            img.onload = () => {
                try {
                    // Create a canvas to process the image
                    let tempCanvas = document.createElement('canvas');
                    tempCanvas.width = img.width;
                    tempCanvas.height = img.height;
                    let tempCtx = tempCanvas.getContext('2d');
                    
                    // Draw image to canvas
                    tempCtx.drawImage(img, 0, 0);
                    
                    // Use ImageTracer for tracing
                    if (typeof ImageTracer === 'undefined') {
                        throw new Error('ImageTracer library not loaded. Please check that imagetracer.js is available.');
                    }
                    
                    try {
                        // Preprocess image for better tracing - resize if too large
                        let processWidth = img.width;
                        let processHeight = img.height;
                        const maxSize = 600; // Limit size for better performance and smoother results
                        
                        if (processWidth > maxSize || processHeight > maxSize) {
                            const scale = Math.min(maxSize / processWidth, maxSize / processHeight);
                            processWidth = Math.floor(processWidth * scale);
                            processHeight = Math.floor(processHeight * scale);
                            
                            const resizeCanvas = document.createElement('canvas');
                            resizeCanvas.width = processWidth;
                            resizeCanvas.height = processHeight;
                            const resizeCtx = resizeCanvas.getContext('2d');
                            resizeCtx.drawImage(img, 0, 0, processWidth, processHeight);
                            tempCanvas = resizeCanvas;
                            tempCtx = resizeCtx;
                        }
                        
                        // Apply slight blur for smoother tracing
                        tempCtx.filter = 'blur(0.5px)';
                        tempCtx.drawImage(tempCanvas, 0, 0);
                        tempCtx.filter = 'none';
                        
                        // Get image data
                        const imageData = tempCtx.getImageData(0, 0, tempCanvas.width, tempCanvas.height);
                        
                        // Trace image with ImageTracer - optimized for smooth curves
                        const options = {
                            ltres: 2,              // Line threshold - higher = smoother
                            qtres: 2,              // Quadratic threshold - higher = smoother
                            pathomit: 4,           // Path omit - lower = more detail
                            colorsampling: 1,      // Color sampling method
                            numberofcolors: 8,     // Number of colors - fewer = simpler
                            mincolorratio: 0.05,   // Min color ratio
                            colorquantcycles: 3,   // Color quantization cycles
                            blurradius: 1,         // Blur radius for smoothing
                            blurdelta: 20,         // Blur delta
                            strokewidth: 0,        // Stroke width (0 = fill only)
                            linefilter: true,      // Line filter for smoothing
                            scale: 1,              // Scale
                            roundcoords: 2,        // Round coordinates - higher = smoother
                            viewbox: false,        // ViewBox
                            desc: false,           // Description
                            lcpr: 0,               // Line control point radius
                            qcpr: 0,               // Quadratic control point radius
                            reverse: false         // Reverse
                        };
                        
                        const svgString = ImageTracer.imagedataToSVG(imageData, options);
                        
                        if (svgString) {
                            // Parse SVG string
                            const parser = new DOMParser();
                            const svgDoc = parser.parseFromString(svgString, 'image/svg+xml');
                            
                            // Extract all path elements
                            const paths = svgDoc.querySelectorAll('path');
                            let combinedPath = '';
                            paths.forEach(path => {
                                const d = path.getAttribute('d');
                                if (d) combinedPath += d + ' ';
                            });
                            
                            if (combinedPath) {
                                // Parse the SVG path
                                this.bezierPoints = this.parser.parsePath(combinedPath);
                                
                                // Calculate viewBox from traced points
                                if (this.bezierPoints.length > 0) {
                                    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
                                    
                                    this.bezierPoints.forEach(point => {
                                        if (point.x < minX) minX = point.x;
                                        if (point.x > maxX) maxX = point.x;
                                        if (point.y < minY) minY = point.y;
                                        if (point.y > maxY) maxY = point.y;
                                        
                                        if (point.handles && point.handles.length > 0) {
                                            point.handles.forEach(handle => {
                                                if (handle.x < minX) minX = handle.x;
                                                if (handle.x > maxX) maxX = handle.x;
                                                if (handle.y < minY) minY = handle.y;
                                                if (handle.y > maxY) maxY = handle.y;
                                            });
                                        }
                                    });
                                    
                                    const padding = Math.max(maxX - minX, maxY - minY) * 0.1;
                                    this.viewBox = { 
                                        x: minX - padding, 
                                        y: minY - padding, 
                                        width: (maxX - minX) + padding * 2, 
                                        height: (maxY - minY) + padding * 2
                                    };
                                } else {
                                    this.viewBox = { x: 0, y: 0, width: img.width, height: img.height };
                                }
                                
                                // Create a dummy SVG data for compatibility
                                this.svgData = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
                                this.svgData.setAttribute('width', img.width);
                                this.svgData.setAttribute('height', img.height);
                                
                                // Initialize canvas background
                                this.updateCanvasBackground();
                                
                                // Hide upload area and show controls
                                document.getElementById('uploadArea').classList.add('hidden');
                                document.getElementById('controlPanel').classList.add('visible');
                                document.getElementById('panelToggleBtn').classList.remove('visible');
                                
                                // Calculate scale and fit to view
                                this.calculateScale();
                                this.fitToView();
                                this.updateScaleDisplay();
                                this.render();
                                
                                // Hide loading indicator
                                if (loadingIndicator) {
                                    loadingIndicator.classList.remove('active');
                                }
                                
                                URL.revokeObjectURL(url);
                            } else {
                                throw new Error('ImageTracer returned empty SVG');
                            }
                        } else {
                            throw new Error('ImageTracer failed to generate SVG');
                        }
                    } catch (error) {
                        console.error('Error in ImageTracer processing:', error);
                        if (loadingIndicator) {
                            loadingIndicator.classList.remove('active');
                        }
                        alert('Failed to trace image: ' + error.message);
                        URL.revokeObjectURL(url);
                    }
                } catch (error) {
                    console.error('Error tracing image:', error);
                    alert('Failed to trace image: ' + error.message);
                    if (loadingIndicator) {
                        loadingIndicator.classList.remove('active');
                    }
                    URL.revokeObjectURL(url);
                }
            };
            
            img.onerror = () => {
                alert('Failed to load image');
                if (loadingIndicator) {
                    loadingIndicator.classList.remove('active');
                }
                URL.revokeObjectURL(url);
            };
            
            img.src = url;
        } catch (error) {
            console.error('Error tracing image:', error);
            alert('Failed to trace image: ' + error.message);
            const loadingIndicator = document.getElementById('loadingIndicator');
            if (loadingIndicator) {
                loadingIndicator.classList.remove('active');
            }
        }
    }
    
    traceImageToPath(canvas, ctx) {
        // Improved contour tracing using marching squares algorithm
        const width = canvas.width;
        const height = canvas.height;
        const imageData = ctx.getImageData(0, 0, width, height);
        const data = imageData.data;
        const threshold = 128;
        
        // Create binary map
        const binaryMap = new Array(width * height);
        for (let y = 0; y < height; y++) {
            for (let x = 0; x < width; x++) {
                const idx = (y * width + x) * 4;
                const gray = data[idx] * 0.299 + data[idx + 1] * 0.587 + data[idx + 2] * 0.114;
                binaryMap[y * width + x] = gray < threshold;
            }
        }
        
        // Find contours using improved algorithm
        const contours = this.findContours(binaryMap, width, height);
        
        if (contours.length === 0) {
            return null;
        }
        
        // Convert largest contour to SVG path
        const largestContour = contours.reduce((max, c) => c.length > max.length ? c : max, contours[0]);
        const simplified = this.simplifyPath(largestContour, 2);
        
        if (simplified.length < 3) {
            return null;
        }
        
        // Convert to SVG path with smooth cubic Bezier curves
        let path = `M ${simplified[0].x} ${simplified[0].y} `;
        
        // Use cubic Bezier curves for smoother paths
        for (let i = 1; i < simplified.length; i++) {
            const prev = simplified[i - 1];
            const curr = simplified[i];
            const next = simplified[i + 1] || simplified[0];
            
            if (i === 1) {
                path += `L ${curr.x} ${curr.y} `;
            } else {
                // Calculate control points for smooth curve
                const dx1 = (curr.x - prev.x) * 0.5;
                const dy1 = (curr.y - prev.y) * 0.5;
                const dx2 = next ? (next.x - curr.x) * 0.5 : 0;
                const dy2 = next ? (next.y - curr.y) * 0.5 : 0;
                
                const cp1x = prev.x + dx1;
                const cp1y = prev.y + dy1;
                const cp2x = curr.x - dx2;
                const cp2y = curr.y - dy2;
                
                path += `C ${cp1x} ${cp1y}, ${cp2x} ${cp2y}, ${curr.x} ${curr.y} `;
            }
        }
        
        path += `Z`;
        return path;
    }
    
    findContours(binaryMap, width, height) {
        const contours = [];
        const visited = new Set();
        
        // Find starting point (first black pixel)
        for (let y = 0; y < height; y++) {
            for (let x = 0; x < width; x++) {
                const key = `${x},${y}`;
                if (binaryMap[y * width + x] && !visited.has(key)) {
                    // Trace contour starting from this point
                    const contour = this.traceContour(binaryMap, width, height, x, y, visited);
                    if (contour.length > 10) { // Filter small noise
                        contours.push(contour);
                    }
                }
            }
        }
        
        return contours;
    }
    
    traceContour(binaryMap, width, height, startX, startY, visited) {
        const contour = [];
        const directions = [
            [1, 0], [1, 1], [0, 1], [-1, 1],
            [-1, 0], [-1, -1], [0, -1], [1, -1]
        ];
        
        let x = startX;
        let y = startY;
        let dir = 0; // Start direction
        
        while (true) {
            const key = `${x},${y}`;
            if (visited.has(key)) break;
            
            visited.add(key);
            contour.push({ x, y });
            
            // Find next edge pixel
            let found = false;
            for (let i = 0; i < 8; i++) {
                const checkDir = (dir + i) % 8;
                const [dx, dy] = directions[checkDir];
                const nx = x + dx;
                const ny = y + dy;
                
                if (nx >= 0 && nx < width && ny >= 0 && ny < height) {
                    if (binaryMap[ny * width + nx]) {
                        x = nx;
                        y = ny;
                        dir = (checkDir + 6) % 8; // Turn left
                        found = true;
                        break;
                    }
                }
            }
            
            if (!found || (x === startX && y === startY && contour.length > 2)) {
                break;
            }
            
            // Limit contour size
            if (contour.length > 5000) break;
        }
        
        return contour;
    }
    
    simplifyPath(points, tolerance) {
        if (points.length <= 2) return points;
        
        // Douglas-Peucker algorithm for path simplification
        const step = Math.max(1, Math.floor(points.length / 300)); // Max 300 points
        const simplified = [];
        
        for (let i = 0; i < points.length; i += step) {
            simplified.push(points[i]);
        }
        
        // Always include the last point
        if (simplified[simplified.length - 1] !== points[points.length - 1]) {
            simplified.push(points[points.length - 1]);
        }
        
        return simplified;
    }
    
    async loadSVG(file) {
        try {
            const loadingIndicator = document.getElementById('loadingIndicator');
            if (loadingIndicator) {
                loadingIndicator.classList.add('active');
            }
            
            const text = await file.text();
            const parser = new DOMParser();
            const svgDoc = parser.parseFromString(text, 'image/svg+xml');
            
            // Check for parsing errors
            const parserError = svgDoc.querySelector('parsererror');
            if (parserError) {
                throw new Error('Error parsing SVG file');
            }
            
            const svgElement = svgDoc.querySelector('svg');
            
            if (!svgElement) {
                throw new Error('SVG element not found in file');
            }
            
            this.svgData = svgElement;
            this.parseSVG();
            
            // Initialize canvas background
            this.updateCanvasBackground();
            
            document.getElementById('uploadArea').classList.add('hidden');
            document.getElementById('controlPanel').classList.add('visible');
            document.getElementById('panelToggleBtn').classList.remove('visible');
            
            if (loadingIndicator) {
                loadingIndicator.classList.remove('active');
            }
        } catch (error) {
            alert('Error loading SVG file: ' + error.message);
            console.error(error);
            const loadingIndicator = document.getElementById('loadingIndicator');
            if (loadingIndicator) {
                loadingIndicator.classList.remove('active');
            }
        }
    }

    parseSVG() {
        this.bezierPoints = [];
        
        // Parse all path elements first to get points
        const paths = this.svgData.querySelectorAll('path');
        paths.forEach(path => {
            const pathData = path.getAttribute('d');
            if (pathData) {
                const points = this.parser.parsePath(pathData);
                this.bezierPoints.push(...points);
            }
        });
        
        // Get viewBox or calculate from parsed points
        const viewBox = this.svgData.getAttribute('viewBox');
        if (viewBox) {
            const [x, y, width, height] = viewBox.split(/\s+/).map(parseFloat);
            this.viewBox = { x, y, width, height };
        } else {
            // Calculate bounding box from parsed points
            if (this.bezierPoints.length > 0) {
                let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
                
                this.bezierPoints.forEach(point => {
                    // Check anchor point
                    if (point.x < minX) minX = point.x;
                    if (point.x > maxX) maxX = point.x;
                    if (point.y < minY) minY = point.y;
                    if (point.y > maxY) maxY = point.y;
                    
                    // Check handles
                    if (point.handles && point.handles.length > 0) {
                        point.handles.forEach(handle => {
                            if (handle.x < minX) minX = handle.x;
                            if (handle.x > maxX) maxX = handle.x;
                            if (handle.y < minY) minY = handle.y;
                            if (handle.y > maxY) maxY = handle.y;
                        });
                    }
                });
                
                if (minX !== Infinity && maxX !== -Infinity) {
                    // Add padding to bounding box
                    const padding = Math.max(maxX - minX, maxY - minY) * 0.1;
                    this.viewBox = { 
                        x: minX - padding, 
                        y: minY - padding, 
                        width: (maxX - minX) + padding * 2, 
                        height: (maxY - minY) + padding * 2
                    };
                } else {
                    const width = parseFloat(this.svgData.getAttribute('width')) || 100;
                    const height = parseFloat(this.svgData.getAttribute('height')) || 100;
                    this.viewBox = { x: 0, y: 0, width, height };
                }
            } else {
                const width = parseFloat(this.svgData.getAttribute('width')) || 100;
                const height = parseFloat(this.svgData.getAttribute('height')) || 100;
                this.viewBox = { x: 0, y: 0, width, height };
            }
        }
        
        // Calculate scale for display with better fitting
        this.calculateScale();
        this.fitToView();
        this.updateScaleDisplay();
        this.render();
    }

    calculateScale() {
        const padding = 60;
        const rect = this.canvas.getBoundingClientRect();
        const canvasWidth = rect.width;
        const canvasHeight = rect.height;
        
        const scaleX = (canvasWidth - padding * 2) / this.viewBox.width;
        const scaleY = (canvasHeight - padding * 2) / this.viewBox.height;
        this.scale = Math.min(scaleX, scaleY, 1);
        
        // Save initial scale for reset
        this.initialScale = this.scale;
    }
    
    fitToView() {
        const padding = 60;
        const rect = this.canvas.getBoundingClientRect();
        const canvasWidth = rect.width;
        const canvasHeight = rect.height;
        
        const scaleX = (canvasWidth - padding * 2) / this.viewBox.width;
        const scaleY = (canvasHeight - padding * 2) / this.viewBox.height;
        this.scale = Math.min(scaleX, scaleY, 1);
        
        this.offsetX = (canvasWidth - this.viewBox.width * this.scale) / 2 - this.viewBox.x * this.scale;
        this.offsetY = (canvasHeight - this.viewBox.height * this.scale) / 2 - this.viewBox.y * this.scale;
        
        this.updateScaleDisplay();
        this.render();
    }

    transformPoint(x, y) {
        return {
            x: x * this.scale + this.offsetX,
            y: y * this.scale + this.offsetY
        };
    }

    updateCanvasBackground() {
        const canvasWrapper = document.querySelector('.canvas-wrapper');
        if (canvasWrapper) {
            canvasWrapper.style.background = this.settings.canvasBgColor;
        }
    }

    render() {
        const startTime = this.settings.showFPS ? performance.now() : 0;
        
        // Clear and draw background
        const rect = this.canvas.getBoundingClientRect();
        this.ctx.clearRect(0, 0, rect.width, rect.height);
        
        // Draw grid if enabled
        if (this.settings.showGrid) {
            this.drawGrid();
        }
        
        if (!this.svgData || this.bezierPoints.length === 0) {
            if (this.settings.showFPS) {
                this.drawFPS(performance.now() - startTime);
            }
            return;
        }
        
        // Draw original SVG path
        if (this.settings.showOriginal) {
            this.drawSVGPath();
        }
        
        // Draw Bézier handles
        if (this.settings.showAnchors || this.settings.showHandles || this.settings.showLines) {
            this.drawBezierHandles();
        }
        
        // Draw coordinates
        this.drawCoordinates();
        
        // Draw Bézier math
        this.drawBezierMath();
        
        // Highlight selected point
        if (this.selectedPoint) {
            const pos = this.transformPoint(this.selectedPoint.x, this.selectedPoint.y);
            this.ctx.save();
            this.ctx.strokeStyle = '#ff0000';
            this.ctx.lineWidth = 2;
            this.ctx.beginPath();
            this.ctx.arc(pos.x, pos.y, 8, 0, Math.PI * 2);
            this.ctx.stroke();
            this.ctx.restore();
        }
        
        // Draw bounding box if enabled
        if (this.settings.showBoundingBox && this.viewBox) {
            this.drawBoundingBox();
        }
    }
    
    drawGrid() {
        if (!this.svgData) return;
        
        const rect = this.canvas.getBoundingClientRect();
        const gridSize = this.settings.gridSize; // Grid size in world coordinates
        
        this.ctx.save();
        this.ctx.strokeStyle = 'rgba(0, 0, 0, 0.08)';
        this.ctx.lineWidth = 0.5;
        
        // Calculate visible area in world coordinates
        const worldLeft = (-this.offsetX) / this.scale;
        const worldRight = (rect.width - this.offsetX) / this.scale;
        const worldTop = (-this.offsetY) / this.scale;
        const worldBottom = (rect.height - this.offsetY) / this.scale;
        
        // Calculate grid start positions
        const startX = Math.floor(worldLeft / gridSize) * gridSize;
        const endX = Math.ceil(worldRight / gridSize) * gridSize;
        const startY = Math.floor(worldTop / gridSize) * gridSize;
        const endY = Math.ceil(worldBottom / gridSize) * gridSize;
        
        // Draw vertical lines
        for (let x = startX; x <= endX; x += gridSize) {
            const screenX = x * this.scale + this.offsetX;
            this.ctx.beginPath();
            this.ctx.moveTo(screenX, 0);
            this.ctx.lineTo(screenX, rect.height);
            this.ctx.stroke();
        }
        
        // Draw horizontal lines
        for (let y = startY; y <= endY; y += gridSize) {
            const screenY = y * this.scale + this.offsetY;
            this.ctx.beginPath();
            this.ctx.moveTo(0, screenY);
            this.ctx.lineTo(rect.width, screenY);
            this.ctx.stroke();
        }
        
        this.ctx.restore();
    }

    drawSVGPath() {
        if (!this.svgData) return;
        
        this.ctx.save();
        this.ctx.scale(this.scale, this.scale);
        this.ctx.translate(this.offsetX / this.scale, this.offsetY / this.scale);
        
        const paths = this.svgData.querySelectorAll('path');
        
        this.ctx.imageSmoothingEnabled = true;
        this.ctx.imageSmoothingQuality = 'high';
        
        paths.forEach(path => {
            const pathData = path.getAttribute('d');
            if (!pathData) return;
            
            this.ctx.save();
            const path2d = new Path2D(pathData);
            
            if (this.settings.fillEnabled) {
                this.ctx.fillStyle = this.settings.fillColor;
                this.ctx.fill(path2d);
            }
            
            if (this.settings.strokeEnabled) {
                this.ctx.strokeStyle = this.settings.strokeColor;
                this.ctx.lineWidth = this.settings.strokeWidth / this.scale;
                this.ctx.lineCap = 'round';
                this.ctx.lineJoin = 'round';
                this.ctx.stroke(path2d);
            }
            
            this.ctx.restore();
        });
        
        this.ctx.restore();
    }
    
    drawBoundingBox() {
        if (!this.viewBox) return;
        
        this.ctx.save();
        this.ctx.strokeStyle = this.settings.boundingBoxColor;
        this.ctx.lineWidth = 1;
        this.ctx.setLineDash([5, 5]);
        
        const x = this.viewBox.x * this.scale + this.offsetX;
        const y = this.viewBox.y * this.scale + this.offsetY;
        const width = this.viewBox.width * this.scale;
        const height = this.viewBox.height * this.scale;
        
        this.ctx.strokeRect(x, y, width, height);
        this.ctx.restore();
    }

    drawBezierHandles() {
        this.bezierPoints.forEach(point => {
            const anchor = this.transformPoint(point.x, point.y);
            
            if (point.handles && point.handles.length > 0) {
                point.handles.forEach(handle => {
                    const handlePos = this.transformPoint(handle.x, handle.y);
                    
                    // Draw connection lines (solid lines, not dashed)
                    if (this.settings.showLines) {
                        this.ctx.save();
                        this.ctx.globalAlpha = this.settings.lineOpacity;
                        this.ctx.strokeStyle = this.settings.lineColor;
                        this.ctx.lineWidth = this.settings.lineWidth;
                        this.ctx.lineCap = 'round';
                        this.ctx.lineJoin = 'round';
                        this.ctx.beginPath();
                        this.ctx.moveTo(anchor.x, anchor.y);
                        this.ctx.lineTo(handlePos.x, handlePos.y);
                        this.ctx.stroke();
                        this.ctx.restore();
                    }
                    
                    // Draw handle (independent of lines)
                    if (this.settings.showHandles) {
                        this.drawHandle(handlePos, handle.type === 'in' ? this.settings.handleInColor : this.settings.handleOutColor);
                    }
                });
            }
            
            // Draw anchor point
            if (this.settings.showAnchors) {
                this.drawAnchor(anchor);
            }
        });
    }

    drawAnchor(pos) {
        this.ctx.save();
        
        // Enable high quality rendering for anchors
        this.ctx.imageSmoothingEnabled = true;
        this.ctx.imageSmoothingQuality = 'high';
        this.ctx.globalAlpha = this.settings.anchorOpacity;
        
        // Realistic anchor point - small square like in professional tools
        const size = this.settings.anchorSize;
        const halfSize = size / 2;
        
        if (this.settings.anchorShape === 'circle') {
            // Small filled circle with thin stroke
            this.ctx.fillStyle = this.settings.anchorColor;
            this.ctx.strokeStyle = '#ffffff';
            this.ctx.lineWidth = 1.5;
            this.ctx.beginPath();
            this.ctx.arc(pos.x, pos.y, halfSize, 0, Math.PI * 2);
            this.ctx.fill();
            this.ctx.stroke();
        } else {
            // Small square anchor point (default for professional look)
            this.ctx.fillStyle = this.settings.anchorColor;
            this.ctx.strokeStyle = '#ffffff';
            this.ctx.lineWidth = 1.5;
            this.ctx.fillRect(pos.x - halfSize, pos.y - halfSize, size, size);
            this.ctx.strokeRect(pos.x - halfSize, pos.y - halfSize, size, size);
        }
        
        this.ctx.restore();
    }

    drawHandle(pos, color) {
        this.ctx.save();
        
        // Enable high quality rendering for handles
        this.ctx.imageSmoothingEnabled = true;
        this.ctx.imageSmoothingQuality = 'high';
        
        const size = this.settings.handleSize;
        const radius = size / 2;
        
        if (this.settings.handleShape === 'circle') {
            // Draw outer stroke first for better visibility
            this.ctx.strokeStyle = '#ffffff';
            this.ctx.lineWidth = this.settings.handleStrokeWidth + 1; // Slightly thicker for visibility
            this.ctx.beginPath();
            this.ctx.arc(pos.x, pos.y, radius + 1, 0, Math.PI * 2);
            this.ctx.stroke();
            
            // Draw filled circle with opacity
            this.ctx.globalAlpha = this.settings.handleOpacity;
            this.ctx.fillStyle = color;
            this.ctx.beginPath();
            this.ctx.arc(pos.x, pos.y, radius, 0, Math.PI * 2);
            this.ctx.fill();
            
            // Draw inner stroke
            this.ctx.globalAlpha = 1;
            this.ctx.strokeStyle = '#ffffff';
            this.ctx.lineWidth = this.settings.handleStrokeWidth;
            this.ctx.beginPath();
            this.ctx.arc(pos.x, pos.y, radius, 0, Math.PI * 2);
            this.ctx.stroke();
            
            // Inner white dot for better contrast
            if (this.settings.handleInnerDotSize > 0) {
                this.ctx.fillStyle = '#ffffff';
                this.ctx.beginPath();
                this.ctx.arc(pos.x, pos.y, this.settings.handleInnerDotSize / 2, 0, Math.PI * 2);
                this.ctx.fill();
            }
        } else {
            // Draw outer stroke first for better visibility
            this.ctx.strokeStyle = '#ffffff';
            this.ctx.lineWidth = this.settings.handleStrokeWidth + 1;
            this.ctx.strokeRect(pos.x - radius - 1, pos.y - radius - 1, size + 2, size + 2);
            
            // Draw filled square with opacity
            this.ctx.globalAlpha = this.settings.handleOpacity;
            this.ctx.fillStyle = color;
            this.ctx.fillRect(pos.x - radius, pos.y - radius, size, size);
            
            // Draw inner stroke
            this.ctx.globalAlpha = 1;
            this.ctx.strokeStyle = '#ffffff';
            this.ctx.lineWidth = this.settings.handleStrokeWidth;
            this.ctx.strokeRect(pos.x - radius, pos.y - radius, size, size);
            
            // Inner white square
            if (this.settings.handleInnerDotSize > 0) {
                const innerSize = this.settings.handleInnerDotSize;
                this.ctx.fillStyle = '#ffffff';
                this.ctx.fillRect(pos.x - innerSize/2, pos.y - innerSize/2, innerSize, innerSize);
            }
        }
        
        this.ctx.restore();
    }

    exportSVG() {
        if (!this.svgData) {
            alert('No data to export');
            return;
        }
        
        // Create new SVG with handle visualization
        const newSVG = this.svgData.cloneNode(true);
        const svgNS = 'http://www.w3.org/2000/svg';
        
        // Ensure SVG has proper attributes for high quality export
        if (!newSVG.hasAttribute('xmlns')) {
            newSVG.setAttribute('xmlns', svgNS);
        }
        if (!newSVG.hasAttribute('xmlns:xlink')) {
            newSVG.setAttribute('xmlns:xlink', 'http://www.w3.org/1999/xlink');
        }
        
        // Set high quality rendering attributes
        newSVG.setAttribute('shape-rendering', 'geometricPrecision');
        newSVG.setAttribute('text-rendering', 'geometricPrecision');
        newSVG.setAttribute('color-rendering', 'optimizeQuality');
        newSVG.setAttribute('image-rendering', 'optimizeQuality');
        
        // Create group for Bézier handles
        const handlesGroup = document.createElementNS(svgNS, 'g');
        handlesGroup.setAttribute('id', 'bezier-handles');
        handlesGroup.setAttribute('data-name', 'Bézier Handles');
        
        // Create group for connection lines
        const linesGroup = document.createElementNS(svgNS, 'g');
        linesGroup.setAttribute('id', 'bezier-lines');
        linesGroup.setAttribute('data-name', 'Connection Lines');
        
        // Create group for handles
        const handlesOnlyGroup = document.createElementNS(svgNS, 'g');
        handlesOnlyGroup.setAttribute('id', 'bezier-handles-only');
        handlesOnlyGroup.setAttribute('data-name', 'Handles');
        
        // Create group for anchor points
        const anchorsGroup = document.createElementNS(svgNS, 'g');
        anchorsGroup.setAttribute('id', 'bezier-anchors');
        anchorsGroup.setAttribute('data-name', 'Anchor Points');
        
        this.bezierPoints.forEach(point => {
            const anchor = this.createAnchorElement(point, svgNS);
            anchorsGroup.appendChild(anchor);
            
            if (point.handles && point.handles.length > 0) {
                point.handles.forEach(handle => {
                    const line = this.createLineElement(point, handle, svgNS);
                    const handleElement = this.createHandleElement(handle, svgNS);
                    linesGroup.appendChild(line);
                    handlesOnlyGroup.appendChild(handleElement);
                });
            }
        });
        
        // Set rendering attributes for high quality
        linesGroup.setAttribute('shape-rendering', 'geometricPrecision');
        anchorsGroup.setAttribute('shape-rendering', 'geometricPrecision');
        handlesOnlyGroup.setAttribute('shape-rendering', 'geometricPrecision');
        
        // Add groups in correct order (lines first, then elements)
        handlesGroup.appendChild(linesGroup);
        handlesGroup.appendChild(anchorsGroup);
        handlesGroup.appendChild(handlesOnlyGroup);
        
        newSVG.appendChild(handlesGroup);
        
        // Apply settings to original paths
        const paths = newSVG.querySelectorAll('path');
        paths.forEach(path => {
            if (this.settings.fillEnabled) {
                path.setAttribute('fill', this.settings.fillColor);
            } else {
                path.setAttribute('fill', 'none');
            }
            
            if (this.settings.strokeEnabled) {
                path.setAttribute('stroke', this.settings.strokeColor);
                path.setAttribute('stroke-width', this.settings.strokeWidth);
            } else {
                path.removeAttribute('stroke');
            }
        });
        
        // Convert to string with proper formatting for high quality
        const serializer = new XMLSerializer();
        let svgString = serializer.serializeToString(newSVG);
        
        // Add XML header with proper encoding for Adobe Illustrator compatibility
        svgString = '<?xml version="1.0" encoding="UTF-8" standalone="no"?>\n' + 
                    '<!DOCTYPE svg PUBLIC "-//W3C//DTD SVG 1.1//EN" "http://www.w3.org/Graphics/SVG/1.1/DTD/svg11.dtd">\n' + 
                    svgString;
        
        // Create blob and download
        const blob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = 'bezier-handles.svg';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
    }
    
    // Mouse event handlers
    handleMouseDown(e) {
        const rect = this.canvas.getBoundingClientRect();
        const worldX = (e.offsetX - this.offsetX) / this.scale;
        const worldY = (e.offsetY - this.offsetY) / this.scale;
        
        // Check if clicking on point or handle
        const clicked = this.getPointAt(worldX, worldY, 10 / this.scale);
        if (clicked.point) {
            this.selectedPoint = clicked.point;
            this.selectedHandle = clicked.handle;
            this.isEditing = true;
            
            // Set dragged point and handle for dragging
            this.draggedPoint = clicked.point;
            if (clicked.handle) {
                this.draggedHandle = clicked.handle.type; // 'in' or 'out'
            } else {
                this.draggedHandle = 'anchor';
            }
            
            this.render();
        } else if (this.altPressed) {
            // Alt + click: create new handle (only if point selected)
            if (this.selectedPoint) {
                this.createHandleAt(worldX, worldY);
            }
        }
    }
    
    handleMouseMove(e) {
        if (!this.draggedPoint) return;
        
        const rect = this.canvas.getBoundingClientRect();
        let mouseX = (e.clientX - rect.left - this.offsetX) / this.scale;
        let mouseY = (e.clientY - rect.top - this.offsetY) / this.scale;
        
        // ПРИМЕНЯЕМ SNAP TO GRID
        mouseX = this.applySnap(mouseX);
        mouseY = this.applySnap(mouseY);
        
        if (this.draggedHandle === 'anchor') {
            const dx = mouseX - this.draggedPoint.x;
            const dy = mouseY - this.draggedPoint.y;
            this.draggedPoint.x = mouseX;
            this.draggedPoint.y = mouseY;
            // Двигаем ручки вслед за точкой
            if (this.draggedPoint.handles) {
                this.draggedPoint.handles.forEach(h => { 
                    h.x += dx; 
                    h.y += dy; 
                });
            }
        } else {
            const handle = this.draggedPoint.handles.find(h => h.type === this.draggedHandle);
            if (handle) {
                handle.x = mouseX;
                handle.y = mouseY;
                // Применяем синхронизацию ручек (Mirrored/Straight)
                this.syncHandles(this.draggedPoint, this.draggedHandle);
            }
        }
        
        this.render(); // Сразу перерисовываем Canvas
    }
    
    // Curve editing methods
    getPointAt(x, y, threshold) {
        let closestPoint = null;
        let closestHandle = null;
        let minDist = threshold;
        
        this.bezierPoints.forEach(point => {
            const dist = Math.hypot(point.x - x, point.y - y);
            if (dist < minDist) {
                minDist = dist;
                closestPoint = point;
                closestHandle = null;
            }
            
            if (point.handles && point.handles.length > 0) {
                point.handles.forEach(handle => {
                    const handleDist = Math.hypot(handle.x - x, handle.y - y);
                    if (handleDist < minDist) {
                        minDist = handleDist;
                        closestPoint = point;
                        closestHandle = handle;
                    }
                });
            }
        });
        
        return { point: closestPoint, handle: closestHandle };
    }
    
    addPointOnSegment(x, y) {
        // Find closest segment and add point
        // This is a simplified version - in real implementation would need to find actual curve segment
        const newPoint = {
            x: x,
            y: y,
            handles: []
        };
        this.bezierPoints.push(newPoint);
        this.render();
    }
    
    createHandleAt(x, y) {
        if (this.selectedPoint) {
            if (!this.selectedPoint.handles) {
                this.selectedPoint.handles = [];
            }
            this.selectedPoint.handles.push({
                x: x,
                y: y,
                type: 'out'
            });
            this.applyNodeType(this.selectedPoint);
            this.render();
        }
    }
    
    // Округляет координаты до ближайшего узла сетки
    applySnap(val) {
        if (!this.settings.snapToGrid) return val;
        return Math.round(val / this.settings.gridSize) * this.settings.gridSize;
    }
    
    // Sync handles based on node type (Mirrored/Straight)
    syncHandles(point, activeHandleType) {
        if (!point || !point.handles || point.handles.length === 0) return;
        
        const hIn = point.handles.find(h => h.type === 'in');
        const hOut = point.handles.find(h => h.type === 'out');
        
        // If no typed handles, use first two
        if (!hIn && !hOut) {
            if (point.handles.length >= 2) {
                const first = point.handles[0];
                const second = point.handles[1];
                if (!first.type) first.type = 'in';
                if (!second.type) second.type = 'out';
                return this.syncHandles(point, activeHandleType);
            } else {
                return; // Need at least 2 handles for sync
            }
        }
        
        if (!hIn || !hOut) return;
        
        // Use nodeType from settings instead of point.handleMode
        const nodeType = this.settings.nodeType;
        
        // For disconnected and asymmetric, don't modify handles
        if (nodeType === 'disconnected' || nodeType === 'asymmetric') {
            return;
        }
        
        if (nodeType === 'mirrored') {
            const active = (activeHandleType === 'in') ? hIn : hOut;
            const target = (activeHandleType === 'in') ? hOut : hIn;
            // Mirror reflection relative to anchor point
            target.x = point.x - (active.x - point.x);
            target.y = point.y - (active.y - point.y);
        } 
        else if (nodeType === 'straight') {
            const active = (activeHandleType === 'in') ? hIn : hOut;
            const target = (activeHandleType === 'in') ? hOut : hIn;
            // Align by angle, preserving distance
            const angle = Math.atan2(active.y - point.y, active.x - point.x);
            const dist = Math.hypot(target.x - point.x, target.y - point.y);
            if (dist > 0.001) {
                target.x = point.x - Math.cos(angle) * dist;
                target.y = point.y - Math.sin(angle) * dist;
            }
        }
    }
    
    applyNodeType(point) {
        if (!point || !point.handles || point.handles.length === 0) return;
        
        const handles = point.handles;
        const type = this.settings.nodeType;
        
        // For disconnected, don't modify handles - they are free
        if (type === 'disconnected') {
            return;
        }
        
        // Find handles by type
        let inHandle = handles.find(h => h.type === 'in');
        let outHandle = handles.find(h => h.type === 'out');
        
        // If no typed handles, use first two
        if (!inHandle && !outHandle) {
            if (handles.length >= 2) {
                inHandle = handles[0];
                outHandle = handles[1];
                if (!inHandle.type) inHandle.type = 'in';
                if (!outHandle.type) outHandle.type = 'out';
            } else if (handles.length === 1) {
                outHandle = handles[0];
                if (!outHandle.type) outHandle.type = 'out';
            } else {
                return; // No handles to work with
            }
        }
        
        // For asymmetric, don't modify handles - they are independent
        if (type === 'asymmetric') {
            return;
        }
        
        // For straight and mirrored, we need both handles
        if (!inHandle && outHandle) {
            // Create incoming handle if missing
            inHandle = {
                x: point.x,
                y: point.y,
                type: 'in'
            };
            handles.push(inHandle);
        }
        
        if (!inHandle || !outHandle) return;
        
        // Apply the node type transformation
        switch (type) {
            case 'straight':
                // Both handles aligned (opposite directions, same distance)
                // Use the handle that was last moved (selectedHandle) or outHandle as lead
                let leadHandleStraight = null;
                if (this.selectedHandle === inHandle) {
                    leadHandleStraight = inHandle;
                } else if (this.selectedHandle === outHandle) {
                    leadHandleStraight = outHandle;
                } else {
                    // Default to outHandle if no handle is being dragged
                    leadHandleStraight = outHandle;
                }
                
                const straightDist = Math.hypot(leadHandleStraight.x - point.x, leadHandleStraight.y - point.y);
                const straightAngle = Math.atan2(leadHandleStraight.y - point.y, leadHandleStraight.x - point.x);
                
                if (straightDist > 0.001) {
                    // Align the follower handle opposite to the lead handle
                    if (leadHandleStraight === outHandle) {
                        inHandle.x = point.x - Math.cos(straightAngle) * straightDist;
                        inHandle.y = point.y - Math.sin(straightAngle) * straightDist;
                    } else {
                        outHandle.x = point.x - Math.cos(straightAngle) * straightDist;
                        outHandle.y = point.y - Math.sin(straightAngle) * straightDist;
                    }
                } else {
                    // Default position if handle is at point
                    if (leadHandleStraight === outHandle) {
                        inHandle.x = point.x - 10;
                        inHandle.y = point.y;
                    } else {
                        outHandle.x = point.x + 10;
                        outHandle.y = point.y;
                    }
                }
                
                // Apply snap to grid if enabled (after calculation)
                if (this.settings.snapToGrid && this.settings.showGrid) {
                    // Snap lead handle first
                    leadHandleStraight.x = this.applySnap(leadHandleStraight.x);
                    leadHandleStraight.y = this.applySnap(leadHandleStraight.y);
                    
                    // Recalculate follower handle after snapping lead
                    const newStraightDist = Math.hypot(leadHandleStraight.x - point.x, leadHandleStraight.y - point.y);
                    const newStraightAngle = Math.atan2(leadHandleStraight.y - point.y, leadHandleStraight.x - point.x);
                    
                    if (newStraightDist > 0.001) {
                        if (leadHandleStraight === outHandle) {
                            inHandle.x = point.x - Math.cos(newStraightAngle) * newStraightDist;
                            inHandle.y = point.y - Math.sin(newStraightAngle) * newStraightDist;
                        } else {
                            outHandle.x = point.x - Math.cos(newStraightAngle) * newStraightDist;
                            outHandle.y = point.y - Math.sin(newStraightAngle) * newStraightDist;
                        }
                    }
                    
                    // Snap follower handle
                    if (leadHandleStraight === outHandle) {
                        inHandle.x = this.applySnap(inHandle.x);
                        inHandle.y = this.applySnap(inHandle.y);
                    } else {
                        outHandle.x = this.applySnap(outHandle.x);
                        outHandle.y = this.applySnap(outHandle.y);
                    }
                }
                break;
                
            case 'mirrored':
                // Mirrored: same angle and same length
                // Use the handle that was last moved (selectedHandle) or the one further from point
                const inDist = Math.hypot(inHandle.x - point.x, inHandle.y - point.y);
                const outDist = Math.hypot(outHandle.x - point.x, outHandle.y - point.y);
                
                // Check if we have a selected handle (being dragged)
                let leadHandle = null;
                if (this.selectedHandle === inHandle) {
                    leadHandle = inHandle;
                } else if (this.selectedHandle === outHandle) {
                    leadHandle = outHandle;
                } else {
                    // If no handle is being dragged, use the one further from point as lead
                    leadHandle = (inDist >= outDist) ? inHandle : outHandle;
                }
                
                // Mirror the lead handle to the follower
                if (leadHandle === inHandle) {
                    const dx = point.x - inHandle.x;
                    const dy = point.y - inHandle.y;
                    outHandle.x = point.x + dx;
                    outHandle.y = point.y + dy;
                } else {
                    const dx = point.x - outHandle.x;
                    const dy = point.y - outHandle.y;
                    inHandle.x = point.x + dx;
                    inHandle.y = point.y + dy;
                }
                
                // Apply snap to grid if enabled
                inHandle.x = this.applySnap(inHandle.x);
                inHandle.y = this.applySnap(inHandle.y);
                outHandle.x = this.applySnap(outHandle.x);
                outHandle.y = this.applySnap(outHandle.y);
                break;
        }
    }
    
    drawCoordinates() {
        if (!this.hoveredPoint) {
            this.coordOpacity = 0;
            return;
        }

        // Smooth fade-in animation
        if (this.coordOpacity < 1) {
            this.coordOpacity = Math.min(1, this.coordOpacity + 0.15);
            requestAnimationFrame(() => this.render());
        }

        const pos = this.transformPoint(this.hoveredPoint.x, this.hoveredPoint.y);
        const xVal = this.hoveredPoint.x.toFixed(1);
        const yVal = this.hoveredPoint.y.toFixed(1);
        const label = `${xVal}, ${yVal}`;

        this.ctx.save();
        this.ctx.globalAlpha = this.coordOpacity;
        this.ctx.font = '10px Schflooze, monospace';
        this.ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
        this.ctx.textAlign = 'left';
        this.ctx.textBaseline = 'bottom';
        
        // Draw text with subtle shadow for better visibility
        this.ctx.shadowColor = 'rgba(255, 255, 255, 0.8)';
        this.ctx.shadowBlur = 3;
        this.ctx.fillText(label, pos.x + 12, pos.y - 8);
        
        this.ctx.restore();
    }
    
    drawBezierMath() {
        if (!this.selectedPoint) return;

        this.ctx.save();
        this.ctx.strokeStyle = 'rgba(249, 115, 22, 0.5)'; // Orange
        this.ctx.setLineDash([4, 4]);
        this.ctx.lineWidth = 1.5;
        
        const pos = this.transformPoint(this.selectedPoint.x, this.selectedPoint.y);
        
        // Draw handle influence circles
        if (this.selectedPoint.handles && this.selectedPoint.handles.length > 0) {
            this.selectedPoint.handles.forEach(h => {
                const hPos = this.transformPoint(h.x, h.y);
                const dist = Math.hypot(hPos.x - pos.x, hPos.y - pos.y);
                this.ctx.beginPath();
                this.ctx.arc(pos.x, pos.y, dist, 0, Math.PI * 2);
                this.ctx.stroke();
            });
        }
        this.ctx.restore();
    }
    
    setupNodeTypePreviews() {
        const previews = document.querySelectorAll('.node-type-preview');
        previews.forEach(canvas => {
            const nodeType = canvas.getAttribute('data-type');
            this.drawNodeTypePreview(canvas, nodeType);
        });
    }
    
    drawNodeTypePreview(canvas, nodeType) {
        const ctx = canvas.getContext('2d');
        const dpr = window.devicePixelRatio || 1;
        const width = 50;
        const height = 32;
        
        canvas.width = width * dpr;
        canvas.height = height * dpr;
        canvas.style.width = width + 'px';
        canvas.style.height = height + 'px';
        ctx.scale(dpr, dpr);
        
        ctx.clearRect(0, 0, width, height);
        
        // Center point
        const centerX = width / 2;
        const centerY = height / 2;
        const pointSize = 2.5;
        
        // Create demo handles based on node type
        let inHandleX, inHandleY, outHandleX, outHandleY;
        const handleDist = 12;
        
        switch (nodeType) {
            case 'straight':
                const angle = Math.PI / 4;
                outHandleX = centerX + Math.cos(angle) * handleDist;
                outHandleY = centerY + Math.sin(angle) * handleDist;
                inHandleX = centerX - Math.cos(angle) * handleDist;
                inHandleY = centerY - Math.sin(angle) * handleDist;
                break;
            case 'mirrored':
                outHandleX = centerX + handleDist * 0.7;
                outHandleY = centerY - handleDist * 0.5;
                inHandleX = centerX - handleDist * 0.7;
                inHandleY = centerY + handleDist * 0.5;
                break;
            case 'asymmetric':
                outHandleX = centerX + handleDist * 0.8;
                outHandleY = centerY - handleDist * 0.3;
                inHandleX = centerX - handleDist * 0.5;
                inHandleY = centerY + handleDist * 0.6;
                break;
            case 'disconnected':
                outHandleX = centerX + handleDist * 0.9;
                outHandleY = centerY - handleDist * 0.2;
                inHandleX = centerX - handleDist * 0.4;
                inHandleY = centerY + handleDist * 0.7;
                break;
        }
        
        ctx.save();
        
        // Draw connection lines
        ctx.strokeStyle = 'rgba(102, 102, 102, 0.5)';
        ctx.lineWidth = 0.8;
        ctx.setLineDash([1.5, 1.5]);
        
        ctx.beginPath();
        ctx.moveTo(centerX, centerY);
        ctx.lineTo(inHandleX, inHandleY);
        ctx.stroke();
        
        ctx.beginPath();
        ctx.moveTo(centerX, centerY);
        ctx.lineTo(outHandleX, outHandleY);
        ctx.stroke();
        
        ctx.setLineDash([]);
        
        // Draw curve preview
        ctx.strokeStyle = 'rgba(37, 99, 235, 0.7)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(centerX - 15, centerY);
        ctx.bezierCurveTo(inHandleX, inHandleY, outHandleX, outHandleY, centerX + 15, centerY);
        ctx.stroke();
        
        // Draw handles
        ctx.fillStyle = '#2563eb';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.5;
        
        // Incoming handle
        ctx.beginPath();
        ctx.arc(inHandleX, inHandleY, 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        
        // Outgoing handle
        ctx.beginPath();
        ctx.arc(outHandleX, outHandleY, 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        
        // Draw center point
        ctx.fillStyle = '#808080';
        ctx.beginPath();
        ctx.arc(centerX, centerY, pointSize, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1;
        ctx.stroke();
        
        ctx.restore();
    }

    createAnchorElement(point, svgNS) {
        const anchor = document.createElementNS(svgNS, this.settings.anchorShape === 'circle' ? 'circle' : 'rect');
        const size = this.settings.anchorSize;
        const halfSize = size / 2;
        
        if (this.settings.anchorShape === 'circle') {
            anchor.setAttribute('cx', point.x);
            anchor.setAttribute('cy', point.y);
            anchor.setAttribute('r', String(halfSize));
        } else {
            anchor.setAttribute('x', point.x - halfSize);
            anchor.setAttribute('y', point.y - halfSize);
            anchor.setAttribute('width', String(size));
            anchor.setAttribute('height', String(size));
        }
        
        anchor.setAttribute('fill', this.settings.anchorColor);
        anchor.setAttribute('stroke', '#ffffff');
        anchor.setAttribute('stroke-width', '1.5');
        anchor.setAttribute('shape-rendering', 'geometricPrecision');
        anchor.setAttribute('class', 'bezier-anchor');
        
        return anchor;
    }

    createLineElement(point, handle, svgNS) {
        const line = document.createElementNS(svgNS, 'line');
        line.setAttribute('x1', point.x);
        line.setAttribute('y1', point.y);
        line.setAttribute('x2', handle.x);
        line.setAttribute('y2', handle.y);
        line.setAttribute('stroke', this.settings.lineColor);
        line.setAttribute('stroke-width', String(this.settings.lineWidth));
        line.setAttribute('stroke-linecap', 'round');
        line.setAttribute('stroke-linejoin', 'round');
        line.setAttribute('opacity', this.settings.lineOpacity);
        line.setAttribute('shape-rendering', 'geometricPrecision');
        line.setAttribute('class', 'bezier-line');
        
        return line;
    }

    createHandleElement(handle, svgNS) {
        // Create group for handle with inner element
        const handleGroup = document.createElementNS(svgNS, 'g');
        handleGroup.setAttribute('class', 'bezier-handle');
        
        const color = handle.type === 'in' ? this.settings.handleInColor : this.settings.handleOutColor;
        const size = this.settings.handleSize;
        const radius = size / 2;
        
        if (this.settings.handleShape === 'circle') {
            // Outer circle
            const outerCircle = document.createElementNS(svgNS, 'circle');
            outerCircle.setAttribute('cx', handle.x);
            outerCircle.setAttribute('cy', handle.y);
            outerCircle.setAttribute('r', radius);
            outerCircle.setAttribute('fill', color);
            outerCircle.setAttribute('stroke', '#ffffff');
            outerCircle.setAttribute('stroke-width', '2.5');
            outerCircle.setAttribute('shape-rendering', 'geometricPrecision');
            handleGroup.appendChild(outerCircle);
            
            // Inner white circle for better visibility
            const innerCircle = document.createElementNS(svgNS, 'circle');
            innerCircle.setAttribute('cx', handle.x);
            innerCircle.setAttribute('cy', handle.y);
            innerCircle.setAttribute('r', radius * 0.4);
            innerCircle.setAttribute('fill', '#ffffff');
            innerCircle.setAttribute('shape-rendering', 'geometricPrecision');
            handleGroup.appendChild(innerCircle);
        } else {
            // Outer square
            const outerSquare = document.createElementNS(svgNS, 'rect');
            outerSquare.setAttribute('x', handle.x - radius);
            outerSquare.setAttribute('y', handle.y - radius);
            outerSquare.setAttribute('width', size);
            outerSquare.setAttribute('height', size);
            outerSquare.setAttribute('fill', color);
            outerSquare.setAttribute('stroke', '#ffffff');
            outerSquare.setAttribute('stroke-width', '2.5');
            outerSquare.setAttribute('shape-rendering', 'geometricPrecision');
            handleGroup.appendChild(outerSquare);
            
            // Inner white square
            const innerSquare = document.createElementNS(svgNS, 'rect');
            const innerSize = size * 0.4;
            innerSquare.setAttribute('x', handle.x - innerSize/2);
            innerSquare.setAttribute('y', handle.y - innerSize/2);
            innerSquare.setAttribute('width', innerSize);
            innerSquare.setAttribute('height', innerSize);
            innerSquare.setAttribute('fill', '#ffffff');
            innerSquare.setAttribute('shape-rendering', 'geometricPrecision');
            handleGroup.appendChild(innerSquare);
        }
        
        return handleGroup;
    }

    updateScaleDisplay() {
        const scaleElement = document.getElementById('scaleValue');
        if (scaleElement) {
            const percentage = Math.round(this.scale * 100);
            scaleElement.textContent = percentage + '%';
        }
    }

    resetView() {
        if (this.svgData) {
            this.fitToView();
        }
    }

    clear() {
        this.svgData = null;
        this.bezierPoints = [];
        this.scale = 1;
        this.offsetX = 0;
        this.offsetY = 0;
        document.getElementById('uploadArea').classList.remove('hidden');
        document.getElementById('controlPanel').classList.remove('visible');
        document.getElementById('fileInput').value = '';
        this.render();
    }
    
}

// Initialize application
document.addEventListener('DOMContentLoaded', () => {
    new BezierVisualizer();
});

