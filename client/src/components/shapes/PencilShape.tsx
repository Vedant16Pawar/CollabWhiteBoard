import React from 'react';
import { Line } from 'react-konva';
import Konva from 'konva';
import type { Shape } from '../../types/shapes';
import { useCanvasStore } from '../../store/useCanvasStore';

interface ShapeProps {
  shape: Shape;
  isSelected: boolean;
  onSelect: () => void;
}

const PencilShape = React.forwardRef<Konva.Line, ShapeProps>(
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

    return (
      <Line
        ref={ref}
        id={shape.id}
        x={shape.x}
        y={shape.y}
        points={shape.attrs.points ?? []}
        stroke={shape.attrs.stroke ?? '#e2e8f0'}
        strokeWidth={shape.attrs.strokeWidth ?? 2}
        tension={0.5}
        lineCap="round"
        lineJoin="round"
        globalCompositeOperation="source-over"
        draggable={isDraggable}
        listening={isInteractive}
        onClick={onSelect}
        onTap={onSelect}
        onDragMove={handleDragMove}
        onDragEnd={handleDragEnd}
      />
    );
  }
);

PencilShape.displayName = 'PencilShape';

export default PencilShape;
