import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Text } from 'react-konva';
import { createPortal } from 'react-dom';
import Konva from 'konva';
import type { Shape } from '../../types/shapes';
import { useCanvasStore } from '../../store/useCanvasStore';

interface ShapeProps {
  shape: Shape;
  isSelected: boolean;
  onSelect: () => void;
}

const TextShape = React.forwardRef<Konva.Text, ShapeProps>(
  ({ shape, isSelected: _isSelected, onSelect }, ref) => {
    const tool = useCanvasStore((s) => s.tool);
    const isInteractive = tool === 'select' || tool === 'eraser';
    const isDraggable = tool === 'select';

    const [isEditing, setIsEditing] = useState(false);
    const [editValue, setEditValue] = useState('');
    const [textareaStyle, setTextareaStyle] = useState<React.CSSProperties>({});
    const textareaRef = useRef<HTMLTextAreaElement>(null);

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

    const handleDblClick = (e: Konva.KonvaEventObject<MouseEvent | TouchEvent>) => {
      const textNode = e.target as Konva.Text;
      const stage = textNode.getStage();
      if (!stage) return;

      // Get the absolute transform to compute screen position
      const absTransform = textNode.getAbsoluteTransform().copy();
      const absPos = absTransform.point({ x: 0, y: 0 });

      // Get stage container bounding rect for offset
      const stageContainer = stage.container();
      const stageRect = stageContainer.getBoundingClientRect();

      const stageScale = stage.scaleX();
      const fontSize = shape.attrs.fontSize ?? 18;

      setTextareaStyle({
        position: 'fixed',
        top: `${stageRect.top + absPos.y}px`,
        left: `${stageRect.left + absPos.x}px`,
        fontSize: `${fontSize * stageScale}px`,
        fontFamily: shape.attrs.fontFamily ?? 'sans-serif',
        color: shape.attrs.fill ?? '#e2e8f0',
        background: 'rgba(30, 30, 46, 0.9)',
        border: '1px solid rgba(139, 92, 246, 0.5)',
        borderRadius: '4px',
        padding: '2px 4px',
        margin: '0',
        outline: 'none',
        resize: 'none',
        overflow: 'hidden',
        transformOrigin: 'left top',
        lineHeight: `${fontSize * stageScale}px`,
        minWidth: '60px',
        minHeight: `${fontSize * stageScale + 8}px`,
        zIndex: 9999,
      });

      setEditValue(shape.attrs.text ?? '');
      setIsEditing(true);
    };

    // Auto-focus the textarea when editing begins
    useEffect(() => {
      if (isEditing && textareaRef.current) {
        textareaRef.current.focus();
        textareaRef.current.select();
      }
    }, [isEditing]);

    const commitEdit = useCallback(() => {
      useCanvasStore.getState().updateShape(shape.id, {
        attrs: {
          ...shape.attrs,
          text: editValue,
        },
      }, true);
      setIsEditing(false);
    }, [editValue, shape.id, shape.attrs]);

    const handleTextareaKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
      // Enter without Shift commits the edit
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        commitEdit();
      }
      // Escape cancels
      if (e.key === 'Escape') {
        setIsEditing(false);
      }
    };

    return (
      <>
        <Text
          ref={ref}
          id={shape.id}
          x={shape.x}
          y={shape.y}
          text={shape.attrs.text ?? 'Text'}
          fontSize={shape.attrs.fontSize ?? 18}
          fontFamily={shape.attrs.fontFamily ?? 'sans-serif'}
          fill={shape.attrs.fill ?? '#e2e8f0'}
          draggable={isDraggable}
          listening={isInteractive}
          visible={!isEditing}
          onClick={onSelect}
          onTap={onSelect}
          onDragMove={handleDragMove}
          onDragEnd={handleDragEnd}
          onDblClick={handleDblClick}
          onDblTap={handleDblClick}
        />

        {isEditing &&
          createPortal(
            <textarea
              ref={textareaRef}
              value={editValue}
              onChange={(e) => setEditValue(e.target.value)}
              onBlur={commitEdit}
              onKeyDown={handleTextareaKeyDown}
              style={textareaStyle}
            />,
            document.body
          )}
      </>
    );
  }
);

TextShape.displayName = 'TextShape';

export default TextShape;
