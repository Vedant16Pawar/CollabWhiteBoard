import React from 'react';
import { Circle } from 'react-konva';
import Konva from 'konva';
import type { Shape } from '../../types/shapes';
import { useCanvasStore } from '../../store/useCanvasStore';

interface ShapeProps {
  shape: Shape;
  isSelected: boolean;
  onSelect: () => void;
}

const CircleShape = React.forwardRef<Konva.Circle, ShapeProps>(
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
      const node = e.target as Konva.Circle;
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
      const node = e.target as Konva.Circle;
      const scaleX = node.scaleX();
      const scaleY = node.scaleY();

      // Reset scale back to 1 and bake into radius
      node.scaleX(1);
      node.scaleY(1);

      const currentRadius = shape.attrs.radius ?? 50;
      const newRadius = Math.max(5, currentRadius * Math.max(scaleX, scaleY));

      useCanvasStore.getState().updateShape(shape.id, {
        x: node.x(),
        y: node.y(),
        attrs: {
          ...shape.attrs,
          radius: newRadius,
          scaleX: 1,
          scaleY: 1,
        },
      }, true);
    };

    return (
      <Circle
        ref={ref}
        id={shape.id}
        x={shape.x}
        y={shape.y}
        radius={shape.attrs.radius ?? 50}
        scaleX={shape.attrs.scaleX ?? 1}
        scaleY={shape.attrs.scaleY ?? 1}
        stroke={shape.attrs.stroke ?? '#e2e8f0'}
        strokeWidth={shape.attrs.strokeWidth ?? 2}
        fill={shape.attrs.fill ?? 'transparent'}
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

CircleShape.displayName = 'CircleShape';

export default CircleShape;
