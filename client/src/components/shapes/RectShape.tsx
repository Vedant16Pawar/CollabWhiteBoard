import React from 'react';
import { Rect } from 'react-konva';
import Konva from 'konva';
import type { Shape } from '../../types/shapes';
import { useCanvasStore } from '../../store/useCanvasStore';

interface ShapeProps {
  shape: Shape;
  isSelected: boolean;
  onSelect: () => void;
}

const RectShape = React.forwardRef<Konva.Rect, ShapeProps>(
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
      const node = e.target as Konva.Rect;
      useCanvasStore.getState().updateShape(shape.id, {
        x: node.x(),
        y: node.y(),
        attrs: {
          ...shape.attrs,
          width: node.width(),
          height: node.height(),
          scaleX: node.scaleX(),
          scaleY: node.scaleY(),
        },
      }, false);
    };

    const handleTransformEnd = (e: Konva.KonvaEventObject<Event>) => {
      const node = e.target as Konva.Rect;
      const scaleX = node.scaleX();
      const scaleY = node.scaleY();

      // Reset scale back to 1 and bake it into width/height
      node.scaleX(1);
      node.scaleY(1);

      const currentWidth = shape.attrs.width ?? 100;
      const currentHeight = shape.attrs.height ?? 100;

      useCanvasStore.getState().updateShape(shape.id, {
        x: node.x(),
        y: node.y(),
        attrs: {
          ...shape.attrs,
          width: Math.max(5, currentWidth * scaleX),
          height: Math.max(5, currentHeight * scaleY),
          scaleX: 1,
          scaleY: 1,
        },
      }, true);
    };

    return (
      <Rect
        ref={ref}
        id={shape.id}
        x={shape.x}
        y={shape.y}
        width={shape.attrs.width ?? 100}
        height={shape.attrs.height ?? 100}
        scaleX={shape.attrs.scaleX ?? 1}
        scaleY={shape.attrs.scaleY ?? 1}
        stroke={shape.attrs.stroke ?? '#e2e8f0'}
        strokeWidth={shape.attrs.strokeWidth ?? 2}
        fill={shape.attrs.fill ?? 'transparent'}
        cornerRadius={shape.attrs.cornerRadius ?? 0}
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

RectShape.displayName = 'RectShape';

export default RectShape;
