import React, { useRef, useCallback } from 'react';
import { Stage, Layer, Group, Line, Rect, Text } from 'react-konva';
import Konva from 'konva';
import { useCanvasStore } from '../../store/useCanvasStore';
import { socketService } from '../../services/socket';
import type { Shape } from '../../types/shapes';
import ShapeRenderer from '../shapes/ShapeRenderer';

/** Transform screen-space pointer to canvas-space coordinates (accounts for pan + zoom) */
function getRelativePointerPosition(stage: Konva.Stage): { x: number; y: number } {
  const transform = stage.getAbsoluteTransform().copy();
  transform.invert();
  const pos = stage.getPointerPosition()!;
  return transform.point(pos);
}

export const Canvas: React.FC = () => {
  const tool = useCanvasStore((s) => s.tool);
  const stageConfig = useCanvasStore((s) => s.stageConfig);
  const setStageConfig = useCanvasStore((s) => s.setStageConfig);
  const addShape = useCanvasStore((s) => s.addShape);
  const updateShape = useCanvasStore((s) => s.updateShape);
  const deleteShape = useCanvasStore((s) => s.deleteShape);
  const setSelectedShapeId = useCanvasStore((s) => s.setSelectedShapeId);
  const strokeColor = useCanvasStore((s) => s.strokeColor);
  const fillColor = useCanvasStore((s) => s.fillColor);
  const strokeWidth = useCanvasStore((s) => s.strokeWidth);
  const fontSize = useCanvasStore((s) => s.fontSize);
  const userId = useCanvasStore((s) => s.userId);
  const userColor = useCanvasStore((s) => s.userColor);
  const userName = useCanvasStore((s) => s.userName);
  const cursors = useCanvasStore((s) => s.cursors);

  const isDrawingRef = useRef(false);
  const currentShapeIdRef = useRef<string | null>(null);
  const drawStartRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const lastCursorSentRef = useRef<number>(0);
  const stageRef = useRef<Konva.Stage>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [dimensions, setDimensions] = React.useState({
    width: window.innerWidth - 64,
    height: window.innerHeight,
  });

  // Keep canvas dimensions responsive
  React.useEffect(() => {
    const updateDimensions = () => {
      setDimensions({
        width: window.innerWidth - 64,
        height: window.innerHeight,
      });
    };
    window.addEventListener('resize', updateDimensions);
    return () => window.removeEventListener('resize', updateDimensions);
  }, []);

  // ── Wheel Zoom (zoom-to-pointer) ──────────────────────────────────────
  const handleWheel = useCallback(
    (e: Konva.KonvaEventObject<WheelEvent>) => {
      e.evt.preventDefault();
      const stage = e.target.getStage()!;
      const oldScale = stage.scaleX();
      const pointer = stage.getPointerPosition()!;

      const scaleBy = 1.08;
      const direction = e.evt.deltaY > 0 ? -1 : 1;
      const newScale = direction > 0 ? oldScale * scaleBy : oldScale / scaleBy;
      const clampedScale = Math.min(Math.max(newScale, 0.1), 5);

      const mousePointTo = {
        x: (pointer.x - stage.x()) / oldScale,
        y: (pointer.y - stage.y()) / oldScale,
      };

      setStageConfig({
        scale: clampedScale,
        x: pointer.x - mousePointTo.x * clampedScale,
        y: pointer.y - mousePointTo.y * clampedScale,
      });
    },
    [setStageConfig],
  );

  // ── Mouse Down: Start drawing ─────────────────────────────────────────
  const handleMouseDown = useCallback(
    (e: Konva.KonvaEventObject<MouseEvent>) => {
      // In select mode, clicking on empty canvas deselects
      if (tool === 'select') {
        // Only deselect when clicking on the Stage itself (not on a shape)
        const clickedOnEmpty = e.target === e.target.getStage();
        if (clickedOnEmpty) {
          setSelectedShapeId(null);
        }
        return;
      }

      // Eraser logic
      if (tool === 'eraser') {
        isDrawingRef.current = true;
        const clickedOnShape = e.target !== e.target.getStage();
        const shapeId = e.target.id();
        if (clickedOnShape && shapeId) {
          deleteShape(shapeId);
        }
        return;
      }

      // Don't start drawing if we're clicking on an existing shape
      if (e.target !== e.target.getStage()) return;

      const stage = e.target.getStage()!;
      const pos = getRelativePointerPosition(stage);
      isDrawingRef.current = true;
      drawStartRef.current = pos;

      const id = crypto.randomUUID();
      currentShapeIdRef.current = id;

      const baseShape: Shape = {
        id,
        type: tool as Shape['type'],
        x: pos.x,
        y: pos.y,
        attrs: {},
        createdBy: userId,
      };

      switch (tool) {
        case 'rect':
          baseShape.attrs = {
            width: 0,
            height: 0,
            stroke: strokeColor,
            strokeWidth,
            fill: fillColor,
          };
          break;
        case 'circle':
          baseShape.attrs = {
            radius: 0,
            stroke: strokeColor,
            strokeWidth,
            fill: fillColor,
          };
          break;
        case 'pencil':
          baseShape.attrs = {
            points: [0, 0],
            stroke: strokeColor,
            strokeWidth,
          };
          break;
        case 'arrow':
          baseShape.attrs = {
            points: [0, 0, 0, 0],
            stroke: strokeColor,
            strokeWidth,
            fill: strokeColor,
          };
          break;
        case 'text':
          baseShape.attrs = {
            text: 'Text',
            fontSize,
            fill: strokeColor,
            width: 200,
          };
          // Text is placed immediately on click, no drag needed
          isDrawingRef.current = false;
          currentShapeIdRef.current = null;
          break;
      }

      addShape(baseShape);

      // Auto-select text for immediate editing
      if (tool === 'text') {
        setSelectedShapeId(id);
      }
    },
    [tool, strokeColor, fillColor, strokeWidth, fontSize, addShape, setSelectedShapeId, userId],
  );

  // ── Mouse Move: Update shape while drawing & broadcast cursor ──────────
  const handleMouseMove = useCallback(
    (e: Konva.KonvaEventObject<MouseEvent>) => {
      const stage = e.target.getStage();
      if (!stage) return;

      // 1. Throttled cursor broadcast (30fps)
      const now = Date.now();
      if (now - lastCursorSentRef.current > 33) {
        const pos = getRelativePointerPosition(stage);
        socketService.send('CURSOR_MOVE', {
          x: pos.x,
          y: pos.y,
          color: userColor,
          name: userName,
        });
        lastCursorSentRef.current = now;
      }

      // 2. Eraser drag logic
      if (tool === 'eraser') {
        if (isDrawingRef.current) {
          const pointerPos = stage.getPointerPosition();
          if (pointerPos) {
            const shape = stage.getIntersection(pointerPos);
            if (shape && shape.id()) {
              deleteShape(shape.id());
            }
          }
        }
        return;
      }

      // 3. Drawing updates (local only to avoid flood)
      if (!isDrawingRef.current || !currentShapeIdRef.current) return;

      const pos = getRelativePointerPosition(stage);
      const start = drawStartRef.current;
      const id = currentShapeIdRef.current;

      switch (tool) {
        case 'rect': {
          const width = pos.x - start.x;
          const height = pos.y - start.y;
          updateShape(id, {
            // Support drawing in any direction
            x: width < 0 ? pos.x : start.x,
            y: height < 0 ? pos.y : start.y,
            attrs: {
              width: Math.abs(width),
              height: Math.abs(height),
              stroke: strokeColor,
              strokeWidth,
              fill: fillColor,
            },
          }, false);
          break;
        }
        case 'circle': {
          const dx = pos.x - start.x;
          const dy = pos.y - start.y;
          const radius = Math.sqrt(dx * dx + dy * dy);
          updateShape(id, {
            attrs: {
              radius,
              stroke: strokeColor,
              strokeWidth,
              fill: fillColor,
            },
          }, false);
          break;
        }
        case 'pencil': {
          // Append point relative to shape origin
          const shapes = useCanvasStore.getState().shapes;
          const shape = shapes.find((s) => s.id === id);
          if (!shape) break;
          const relX = pos.x - shape.x;
          const relY = pos.y - shape.y;
          const newPoints = [...(shape.attrs.points || []), relX, relY];
          updateShape(id, {
            attrs: {
              points: newPoints,
              stroke: strokeColor,
              strokeWidth,
            },
          }, false);
          break;
        }
        case 'arrow': {
          const dx = pos.x - start.x;
          const dy = pos.y - start.y;
          updateShape(id, {
            attrs: {
              points: [0, 0, dx, dy],
              stroke: strokeColor,
              strokeWidth,
              fill: strokeColor,
            },
          }, false);
          break;
        }
      }
    },
    [tool, strokeColor, fillColor, strokeWidth, updateShape, userColor, userName],
  );

  // ── Mouse Up: Finish drawing ──────────────────────────────────────────
  const handleMouseUp = useCallback(() => {
    if (!isDrawingRef.current) return;
    isDrawingRef.current = false;

    if (tool === 'eraser') return;

    // Remove shapes that are too small (accidental clicks)
    if (currentShapeIdRef.current) {
      const shapes = useCanvasStore.getState().shapes;
      const shape = shapes.find((s) => s.id === currentShapeIdRef.current);
      if (shape) {
        const isTooSmall =
          (shape.type === 'rect' &&
            (shape.attrs.width ?? 0) < 3 &&
            (shape.attrs.height ?? 0) < 3) ||
          (shape.type === 'circle' && (shape.attrs.radius ?? 0) < 3) ||
          (shape.type === 'arrow' &&
            shape.attrs.points &&
            Math.abs(shape.attrs.points[2]) < 3 &&
            Math.abs(shape.attrs.points[3]) < 3);
        if (isTooSmall) {
          deleteShape(shape.id);
        } else {
          updateShape(shape.id, {}, true);
        }
      }
    }
    currentShapeIdRef.current = null;
  }, [deleteShape, updateShape, tool]);

  // ── Stage Drag End (pan) ──────────────────────────────────────────────
  const handleDragEnd = useCallback(
    (e: Konva.KonvaEventObject<DragEvent>) => {
      // Only update if the Stage itself was dragged (not a shape)
      if (e.target !== e.target.getStage()) return;
      setStageConfig({
        x: e.target.x(),
        y: e.target.y(),
      });
    },
    [setStageConfig],
  );

  return (
    <div ref={containerRef} style={{ width: '100%', height: '100%' }}>
    <Stage
      ref={stageRef}
      width={dimensions.width}
      height={dimensions.height}
      draggable={tool === 'select'}
      scaleX={stageConfig.scale}
      scaleY={stageConfig.scale}
      x={stageConfig.x}
      y={stageConfig.y}
      onWheel={handleWheel}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onDragEnd={handleDragEnd}
      style={{ cursor: tool === 'select' ? 'default' : 'crosshair' }}
    >
      <Layer>
        <ShapeRenderer />
        {/* Remote participant cursors (drawn on top, scaled dynamically, ignore interactions) */}
        {Object.entries(cursors).map(([cid, cursor]) => (
          <Group
            key={cid}
            x={cursor.x}
            y={cursor.y}
            scaleX={1 / stageConfig.scale}
            scaleY={1 / stageConfig.scale}
            listening={false}
          >
            <Line
              points={[0, 0, 12, 12, 5, 12, 0, 17]}
              closed
              fill={cursor.color}
              stroke="#ffffff"
              strokeWidth={1.5}
            />
            <Group x={10} y={10}>
              <Rect
                fill="rgba(15, 15, 30, 0.85)"
                cornerRadius={3}
                stroke={cursor.color}
                strokeWidth={1}
                width={cursor.name.length * 6 + 12}
                height={16}
              />
              <Text
                text={cursor.name}
                fill="#e2e8f0"
                fontSize={9}
                fontStyle="bold"
                x={6}
                y={4}
              />
            </Group>
          </Group>
        ))}
      </Layer>
    </Stage>
    </div>
  );
};
