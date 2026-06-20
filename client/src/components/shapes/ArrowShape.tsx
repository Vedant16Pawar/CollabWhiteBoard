import React from 'react';
import { Arrow } from 'react-konva';
import Konva from 'konva';
import type { Shape } from '../../types/shapes';
import { useCanvasStore } from '../../store/useCanvasStore';

interface ShapeProps {
  shape: Shape;
  isSelected: boolean;
  onSelect: () => void;
}

const ArrowShape = React.forwardRef<Konva.Arrow, ShapeProps>(
  ({ shape, isSelected: _isSelected, onSelect }, ref) => {
    const tool = useCanvasStore((s) => s.tool);
    const isInteractive = tool === 'select' || tool === 'eraser';
    const isDraggable = tool === 'select';

    const handleDragMove = (e: Konva.KonvaEventObject<DragEvent>) => {
      const node = e.target;
      useCanvasStore.getState().updateShape(shape.id, {
        x: node.x(),
        y: node.y(),
      }, false);
    };

    const handleDragEnd = (e: Konva.KonvaEventObject<DragEvent>) => {
      const node = e.target;
      useCanvasStore.getState().updateShape(shape.id, {
        x: node.x(),
        y: node.y(),
      }, true);
    };

    const handleTransform = (e: Konva.KonvaEventObject<Event>) => {
      const node = e.target as Konva.Arrow;
      useCanvasStore.getState().updateShape(shape.id, {
        x: node.x(),
        y: node.y(),
        attrs: {
          ...shape.attrs,
          scaleX: node.scaleX(),
          scaleY: node.scaleY(),
        },
      }, false);
    };

    const handleTransformEnd = (e: Konva.KonvaEventObject<Event>) => {
      const node = e.target as Konva.Arrow;
      const scaleX = node.scaleX();
      const scaleY = node.scaleY();

      node.scaleX(1);
      node.scaleY(1);

      useCanvasStore.getState().updateShape(shape.id, {
        x: node.x(),
        y: node.y(),
        attrs: {
          ...shape.attrs,
          points: shape.attrs.points?.map((p: number, idx: number) => {
            if (idx % 2 === 0) return p * scaleX;
            return p * scaleY;
          }) ?? [0, 0, 100, 0],
          scaleX: 1,
          scaleY: 1,
        },
      }, true);
    };

    return (
      <Arrow
        ref={ref}
        id={shape.id}
        x={shape.x}
        y={shape.y}
        points={shape.attrs.points ?? [0, 0, 100, 0]}
        scaleX={shape.attrs.scaleX ?? 1}
        scaleY={shape.attrs.scaleY ?? 1}
        stroke={shape.attrs.stroke ?? '#e2e8f0'}
        strokeWidth={shape.attrs.strokeWidth ?? 2}
        fill={shape.attrs.stroke ?? '#e2e8f0'}
        pointerLength={shape.attrs.pointerLength ?? 10}
        pointerWidth={shape.attrs.pointerWidth ?? 10}
        lineCap="round"
        lineJoin="round"
        draggable={isDraggable}
        listening={isInteractive}
        onClick={onSelect}
        onTap={onSelect}
        onDragMove={handleDragMove}
        onDragEnd={handleDragEnd}
        onTransform={handleTransform}
        onTransformEnd={handleTransformEnd}
      />
    );
  }
);

ArrowShape.displayName = 'ArrowShape';

export default ArrowShape;
