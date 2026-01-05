/**
 * SVG path parser for extracting Bézier curves
 * Based on accurate path parsing algorithm
 */

class BezierParser {
    constructor() {
        // No need for command handlers - we'll parse directly
    }

    tokenizePath(d) {
        const tokens = [];
        const re = /([a-zA-Z])|([+-]?(?:[0-9]+[.]?[0-9]*|[.][0-9]+)(?:[eE][+-]?[0-9]+)?)/g;
        let m;
        while ((m = re.exec(d)) !== null) {
            if (m[1]) tokens.push({ type: 'cmd', value: m[1] });
            else tokens.push({ type: 'num', value: Number(m[2]) });
        }
        return tokens;
    }

    reflectPoint(p, around) {
        return { x: 2 * around.x - p.x, y: 2 * around.y - p.y };
    }

    parsePath(pathData) {
        const tokens = this.tokenizePath(pathData);
        let i = 0;

        let cmd = null;
        let cur = { x: 0, y: 0 };
        let start = { x: 0, y: 0 };

        let prevCmd = null;
        let prevCubicCtrl2 = null;
        let prevQuadCtrl = null;

        const points = [];
        const pointMap = new Map();

        function nextNum() {
            if (i >= tokens.length || tokens[i].type !== 'num') return null;
            return tokens[i++].value;
        }

        function hasNum() {
            return i < tokens.length && tokens[i].type === 'num';
        }

        function addPoint(x, y, handles = []) {
            const keyX = Math.round(x * 1000) / 1000;
            const keyY = Math.round(y * 1000) / 1000;
            const key = `${keyX},${keyY}`;
            
            let point = pointMap.get(key);
            if (!point) {
                point = {
                    type: 'anchor',
                    x: x,
                    y: y,
                    handles: []
                };
                points.push(point);
                pointMap.set(key, point);
            }
            
            // Add handles to point
            handles.forEach(handle => {
                const handleExists = point.handles.some(h => 
                    Math.abs(h.x - handle.x) < 0.01 && 
                    Math.abs(h.y - handle.y) < 0.01 &&
                    h.type === handle.type
                );
                if (!handleExists) {
                    point.handles.push(handle);
                }
            });
        }

        function readPoint(isRel) {
            const x = nextNum();
            const y = nextNum();
            if (x === null || y === null) return null;
            return isRel ? { x: cur.x + x, y: cur.y + y } : { x, y };
        }

        while (i < tokens.length) {
            if (tokens[i].type === 'cmd') cmd = tokens[i++].value;
            else if (!cmd) break;

            const isRel = (cmd === cmd.toLowerCase());
            const C = cmd.toUpperCase();

            if (C === 'M') {
                const p = readPoint(isRel);
                if (!p) break;
                cur = p;
                start = { ...p };
                addPoint(cur.x, cur.y);
                prevCubicCtrl2 = null;
                prevQuadCtrl = null;

                while (hasNum()) {
                    const lp = readPoint(isRel);
                    if (!lp) break;
                    addPoint(cur.x, cur.y);
                    addPoint(lp.x, lp.y);
                    cur = lp;
                    prevCubicCtrl2 = null;
                    prevQuadCtrl = null;
                    prevCmd = 'L';
                }
                prevCmd = 'M';
            }
            else if (C === 'Z') {
                addPoint(cur.x, cur.y);
                addPoint(start.x, start.y);
                cur = { ...start };
                prevCubicCtrl2 = null;
                prevQuadCtrl = null;
                prevCmd = 'Z';
            }
            else if (C === 'L') {
                while (hasNum()) {
                    const p1 = readPoint(isRel);
                    if (!p1) break;
                    addPoint(cur.x, cur.y);
                    addPoint(p1.x, p1.y);
                    cur = p1;
                    prevCubicCtrl2 = null;
                    prevQuadCtrl = null;
                    prevCmd = 'L';
                }
            }
            else if (C === 'H') {
                while (hasNum()) {
                    const x = nextNum();
                    if (x === null) break;
                    const p1 = isRel ? { x: cur.x + x, y: cur.y } : { x, y: cur.y };
                    addPoint(cur.x, cur.y);
                    addPoint(p1.x, p1.y);
                    cur = p1;
                    prevCubicCtrl2 = null;
                    prevQuadCtrl = null;
                    prevCmd = 'H';
                }
            }
            else if (C === 'V') {
                while (hasNum()) {
                    const y = nextNum();
                    if (y === null) break;
                    const p1 = isRel ? { x: cur.x, y: cur.y + y } : { x: cur.x, y };
                    addPoint(cur.x, cur.y);
                    addPoint(p1.x, p1.y);
                    cur = p1;
                    prevCubicCtrl2 = null;
                    prevQuadCtrl = null;
                    prevCmd = 'V';
                }
            }
            else if (C === 'C') {
                while (hasNum()) {
                    const c1 = readPoint(isRel);
                    const c2 = readPoint(isRel);
                    const p1 = readPoint(isRel);
                    if (!c1 || !c2 || !p1) break;
                    
                    // Add anchor at start
                    addPoint(cur.x, cur.y, [{
                        type: 'out',
                        x: c1.x,
                        y: c1.y
                    }]);
                    
                    // Add anchor at end with incoming handle
                    addPoint(p1.x, p1.y, [{
                        type: 'in',
                        x: c2.x,
                        y: c2.y
                    }]);
                    
                    cur = p1;
                    prevCubicCtrl2 = { ...c2 };
                    prevQuadCtrl = null;
                    prevCmd = 'C';
                }
            }
            else if (C === 'S') {
                while (hasNum()) {
                    let c1;
                    if (prevCmd === 'C' || prevCmd === 'S') {
                        c1 = this.reflectPoint(prevCubicCtrl2 ?? cur, cur);
                    } else {
                        c1 = { ...cur };
                    }

                    const c2 = readPoint(isRel);
                    const p1 = readPoint(isRel);
                    if (!c2 || !p1) break;
                    
                    // Add anchor at start with outgoing handle
                    addPoint(cur.x, cur.y, [{
                        type: 'out',
                        x: c1.x,
                        y: c1.y
                    }]);
                    
                    // Add anchor at end with incoming handle
                    addPoint(p1.x, p1.y, [{
                        type: 'in',
                        x: c2.x,
                        y: c2.y
                    }]);
                    
                    cur = p1;
                    prevCubicCtrl2 = { ...c2 };
                    prevQuadCtrl = null;
                    prevCmd = 'S';
                }
            }
            else if (C === 'Q') {
                while (hasNum()) {
                    const c = readPoint(isRel);
                    const p1 = readPoint(isRel);
                    if (!c || !p1) break;
                    
                    // Convert quadratic to cubic for visualization
                    // Q uses one control point, we show it as a single handle
                    const cp1x = cur.x + (2/3) * (c.x - cur.x);
                    const cp1y = cur.y + (2/3) * (c.y - cur.y);
                    const cp2x = p1.x + (2/3) * (c.x - p1.x);
                    const cp2y = p1.y + (2/3) * (c.y - p1.y);
                    
                    // Add anchor at start with outgoing handle
                    addPoint(cur.x, cur.y, [{
                        type: 'out',
                        x: cp1x,
                        y: cp1y
                    }]);
                    
                    // Add anchor at end with incoming handle
                    addPoint(p1.x, p1.y, [{
                        type: 'in',
                        x: cp2x,
                        y: cp2y
                    }]);
                    
                    cur = p1;
                    prevQuadCtrl = { ...c };
                    prevCubicCtrl2 = null;
                    prevCmd = 'Q';
                }
            }
            else if (C === 'T') {
                while (hasNum()) {
                    let c;
                    if (prevCmd === 'Q' || prevCmd === 'T') {
                        c = this.reflectPoint(prevQuadCtrl ?? cur, cur);
                    } else {
                        c = { ...cur };
                    }

                    const p1 = readPoint(isRel);
                    if (!p1) break;
                    
                    // Convert quadratic to cubic
                    const cp1x = cur.x + (2/3) * (c.x - cur.x);
                    const cp1y = cur.y + (2/3) * (c.y - cur.y);
                    const cp2x = p1.x + (2/3) * (c.x - p1.x);
                    const cp2y = p1.y + (2/3) * (c.y - p1.y);
                    
                    // Add anchor at start with outgoing handle
                    addPoint(cur.x, cur.y, [{
                        type: 'out',
                        x: cp1x,
                        y: cp1y
                    }]);
                    
                    // Add anchor at end with incoming handle
                    addPoint(p1.x, p1.y, [{
                        type: 'in',
                        x: cp2x,
                        y: cp2y
                    }]);
                    
                    cur = p1;
                    prevQuadCtrl = { ...c };
                    prevCubicCtrl2 = null;
                    prevCmd = 'T';
                }
            }
            else {
                // Skip unknown commands
                while (i < tokens.length && tokens[i].type !== 'cmd') i++;
                prevCubicCtrl2 = null;
                prevQuadCtrl = null;
                prevCmd = C;
            }
        }

        return points;
    }
}
