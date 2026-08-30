export function samplePolygonColor(entity, context) {
    if (!entity || entity.type !== 'way') return null;
    if (typeof entity.isArea === 'function' && !entity.isArea()) return null;
    if (!entity.tags || !entity.tags.building || entity.tags.building === 'no') return null;

    const graph = context.graph();
    const nodes = graph.childNodes(entity);
    if (!nodes || nodes.length < 3) return null;

    const projection = context.projection;
    if (!projection) return null;

    const pts = nodes.map(node => projection(node.loc)).filter(Boolean);
    if (pts.length < 3) return null;

    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    pts.forEach(p => {
        if (p[0] < minX) minX = p[0];
        if (p[1] < minY) minY = p[1];
        if (p[0] > maxX) maxX = p[0];
        if (p[1] > maxY) maxY = p[1];
    });

    const width = Math.ceil(maxX - minX);
    const height = Math.ceil(maxY - minY);
    if (width <= 0 || height <= 0 || !isFinite(width) || !isFinite(height)) return null;

    const containerNode = context.container && context.container().select('.main-map').node();
    const mapRect = containerNode && typeof containerNode.getBoundingClientRect === 'function'
        ? containerNode.getBoundingClientRect()
        : { left: 0, top: 0 };

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    ctx.beginPath();
    pts.forEach((p, i) => {
        const x = p[0] - minX;
        const y = p[1] - minY;
        if (i === 0) {
            ctx.moveTo(x, y);
        } else {
            ctx.lineTo(x, y);
        }
    });
    ctx.closePath();
    ctx.clip();

    const tiles = context.container ? context.container().selectAll('.layer-background img.tile').nodes() : [];
    if (!tiles || !tiles.length) return null;

    let tileDrawn = false;
    tiles.forEach(img => {
        if (!img.complete || img.naturalWidth === 0) return;
        const rect = typeof img.getBoundingClientRect === 'function' ? img.getBoundingClientRect() : { left: 0, top: 0, width: 256, height: 256 };
        const dx = rect.left - mapRect.left - minX;
        const dy = rect.top - mapRect.top - minY;
        const dw = rect.width;
        const dh = rect.height;

        try {
            ctx.drawImage(img, dx, dy, dw, dh);
            tileDrawn = true;
        } catch {
            // ignore tainted or un-drawable images
        }
    });

    if (!tileDrawn) return null;

    try {
        const imageData = ctx.getImageData(0, 0, width, height);
        const data = imageData.data;
        let sumR = 0, sumG = 0, sumB = 0, count = 0;

        for (let i = 0; i < data.length; i += 4) {
            const a = data[i + 3];
            if (a > 128) {
                sumR += data[i];
                sumG += data[i + 1];
                sumB += data[i + 2];
                count++;
            }
        }

        if (count === 0) return null;

        const avgR = Math.round(sumR / count);
        const avgG = Math.round(sumG / count);
        const avgB = Math.round(sumB / count);

        const hexR = avgR.toString(16).padStart(2, '0');
        const hexG = avgG.toString(16).padStart(2, '0');
        const hexB = avgB.toString(16).padStart(2, '0');

        return `#${hexR}${hexG}${hexB}`;
    } catch {
        return null;
    }
}
