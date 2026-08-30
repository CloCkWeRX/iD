import { describe, it, expect } from 'vitest';
import { samplePolygonColor } from '../../../modules/util/color_sampler';
import { osmWay, osmNode } from '../../../modules/osm';
import { coreGraph } from '../../../modules/core/graph';

describe('samplePolygonColor', () => {
    it('returns null if entity is invalid or not a way', () => {
        const mockContext = {};
        expect(samplePolygonColor(null, mockContext)).toBe(null);
        expect(samplePolygonColor({ type: 'node' }, mockContext)).toBe(null);
    });

    it('returns null if entity is a way but not an area', () => {
        const way = new osmWay({ id: 'w1', nodes: ['n1', 'n2'], tags: { building: 'yes' } });
        const mockContext = {};
        expect(samplePolygonColor(way, mockContext)).toBe(null);
    });

    it('returns null if building tag is missing or "no"', () => {
        const way1 = new osmWay({ id: 'w1', nodes: ['n1', 'n2', 'n3', 'n1'], tags: {} });
        const way2 = new osmWay({ id: 'w2', nodes: ['n1', 'n2', 'n3', 'n1'], tags: { building: 'no' } });
        const mockContext = {};
        expect(samplePolygonColor(way1, mockContext)).toBe(null);
        expect(samplePolygonColor(way2, mockContext)).toBe(null);
    });

    it('samples canvas pixels and computes mean hex color', () => {
        const n1 = new osmNode({ id: 'n1', loc: [0, 0] });
        const n2 = new osmNode({ id: 'n2', loc: [10, 0] });
        const n3 = new osmNode({ id: 'n3', loc: [10, 10] });
        const n4 = new osmNode({ id: 'n4', loc: [0, 10] });
        const way = new osmWay({ id: 'w1', nodes: ['n1', 'n2', 'n3', 'n4', 'n1'], tags: { building: 'yes', area: 'yes' } });

        const graph = new coreGraph([n1, n2, n3, n4, way]);

        // Mock canvas context for JSDOM canvas image drawing
        const mockImg = {
            complete: true,
            naturalWidth: 256,
            getBoundingClientRect: () => ({ left: 0, top: 0, width: 100, height: 100 })
        };

        const mockContext = {
            graph: () => graph,
            projection: (loc) => [loc[0], loc[1]],
            container: () => ({
                select: () => ({
                    node: () => ({ getBoundingClientRect: () => ({ left: 0, top: 0 }) })
                }),
                selectAll: () => ({
                    nodes: () => [mockImg]
                })
            })
        };

        // Mock HTMLCanvasElement drawImage and getImageData
        const originalCreateElement = document.createElement;
        document.createElement = (tagName, ...args) => {
            if (tagName === 'canvas') {
                const canvas = originalCreateElement.call(document, tagName, ...args);
                canvas.getContext = (type) => {
                    if (type === '2d') {
                        return {
                            beginPath: () => {},
                            moveTo: () => {},
                            lineTo: () => {},
                            closePath: () => {},
                            clip: () => {},
                            drawImage: () => {},
                            getImageData: (x, y, w, h) => {
                                // Return ImageData filled with RGBA (100, 150, 200, 255)
                                const length = w * h * 4;
                                const data = new Uint8ClampedArray(length);
                                for (let i = 0; i < length; i += 4) {
                                    data[i] = 100;     // R
                                    data[i + 1] = 150; // G
                                    data[i + 2] = 200; // B
                                    data[i + 3] = 255; // A
                                }
                                return { data };
                            }
                        };
                    }
                    return null;
                };
                return canvas;
            }
            return originalCreateElement.call(document, tagName, ...args);
        };

        const color = samplePolygonColor(way, mockContext);
        document.createElement = originalCreateElement;

        expect(color).toBe('#6496c8'); // 100 -> 64, 150 -> 96, 200 -> c8
    });
});
