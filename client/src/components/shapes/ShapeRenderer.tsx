import React, { useRef, useEffect, useCallback } from 'react';
import { Transformer } from 'react-konva';
import Konva from 'konva';
import type { Shape } from '../../types/shapes';
import { useCanvasStore } from '../../store/useCanvasStore';
import RectShape from './RectShape';
import CircleShape from './CircleShape';
import PencilShape from './PencilShape';
import ArrowShape from './ArrowShape';
import TextShape from './TextShape';

const ShapeRenderer: React.FC = () => {
  const shapes = useCanvasStore((s) => s.shapes);
  const selectedShapeId = useCanvasStore((s) => s.selectedShapeId);
  const setSelectedShapeId = useCanvasStore((s) => s.setSelectedShapeId);

  const shapeRefs = useRef<Map<string, Konva.Node>>(new Map());
  const transformerRef = useRef<Konva.Transformer>(null);

  // Attach transformer to the selected node whenever selection changes
  useEffect(() => {
    const tr = transformerRef.current;
    if (!tr) return;

    if (selectedShapeId) {
      const selectedNode = shapeRefs.current.get(selectedShapeId);
      if (selectedNode) {
        tr.nodes([selectedNode]);
        tr.getLayer()?.batchDraw();
        return;
      }
    }

    // Nothing selected — detach
    tr.nodes([]);
    tr.getLayer()?.batchDraw();
  }, [selectedShapeId, shapes]);

  // Ref callback factory — stores/removes refs in the Map
  const setShapeRef = useCallback(
    (id: string) => (node: Konva.Node | null) => {
      if (node) {
        shapeRefs.current.set(id, node);
      } else {
        shapeRefs.current.delete(id);
      }
    },
    []
  );

  const handleSelect = useCallback(
    (id: string) => () => {
      setSelectedShapeId(id);
    },
    [setSelectedShapeId]
  );

  const renderShape = (shape: Shape) => {
    const isSelected = shape.id === selectedShapeId;
    const props = {
      key: shape.id,
      shape,
      isSelected,
      onSelect: handleSelect(shape.id),
    };

    switch (shape.type) {
      case 'rect':
        return <RectShape {...props} ref={setShapeRef(shape.id)} />;
      case 'circle':
        return <CircleShape {...props} ref={setShapeRef(shape.id)} />;
      case 'pencil':
        return <PencilShape {...props} ref={setShapeRef(shape.id)} />;
      case 'arrow':
        return <ArrowShape {...props} ref={setShapeRef(shape.id)} />;
      case 'text':
        return <TextShape {...props} ref={setShapeRef(shape.id)} />;
      default:
        return null;
    }
  };

  return (
    <>
      {shapes.map(renderShape)}

      <Transformer
        ref={transformerRef}
        anchorSize={8}
        anchorCornerRadius={2}
        anchorStroke="#8b5cf6"
        anchorFill="#1e1e2e"
        borderStroke="#8b5cf6"
        borderStrokeWidth={1.5}
        boundBoxFunc={(oldBox, newBox) => {
          // Enforce minimum 10×10 size
          if (Math.abs(newBox.width) < 10 || Math.abs(newBox.height) < 10) {
            return oldBox;
          }
          return newBox;
        }}
        enabledAnchors={[
          'top-left',
          'top-center',
          'top-right',
          'middle-left',
          'middle-right',
          'bottom-left',
          'bottom-center',
          'bottom-right',
        ]}
      />
    </>
  );
};

ShapeRenderer.displayName = 'ShapeRenderer';

export default ShapeRenderer;
